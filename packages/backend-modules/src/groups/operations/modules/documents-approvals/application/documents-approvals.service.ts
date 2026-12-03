import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { hashContent } from "../domain/documents-approvals";
import type {
    ApprovalStep,
    ApprovalWorkflow,
    DocumentRecord,
    DocumentStatus,
    DocumentVersion,
    SignatureRecord,
} from "../domain/documents-approvals";
import type { DocumentsApprovalsStore } from "./documents-approvals-store";

export interface DocumentsApprovalsServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

export interface ApprovalStepInput {
    approverId?: string;
    role?: string;
}

function normalizeTenant(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/**
 * Documents & approvals application service (DMS). Owns document
 * records and their versions, sequential approval workflows, and the
 * signature records written when a workflow completes. Decisions are
 * strictly ordered: only the current step can be decided, only by its
 * named approver when the step names one, and a decided step is
 * final. A rejection stops the workflow and rejects the document; the
 * final approval approves the document, records the signature
 * (signer + timestamp + SHA-256 of the approved content) and publishes
 * `dms.approval-approved` / `dms.approval-rejected`.
 */
export class DocumentsApprovalsService {
    constructor(
        private readonly store: DocumentsApprovalsStore,
        private readonly deps: DocumentsApprovalsServiceDeps = {},
    ) {}

    // ── Documents & versions ────────────────────────────────────────────

    createDocument(
        tenantId: string,
        input: {
            title: string;
            documentType: string;
            sourceType?: string;
            sourceId?: string;
            content: string;
            storageRef?: string;
        },
        options: CallOptions = {},
    ): DocumentRecord {
        const now = Date.now();
        const document: DocumentRecord = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            title: assertNonEmptyString(input.title, "title"),
            documentType: assertNonEmptyString(
                input.documentType,
                "documentType",
            ),
            sourceType: input.sourceType,
            sourceId: input.sourceId,
            currentVersion: 1,
            status: "draft",
            createdBy: options.actorId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertDocument(document);
        this.store.insertVersion({
            id: randomUUID(),
            tenantId: document.tenantId,
            documentId: document.id,
            version: 1,
            content: input.content,
            contentHash: hashContent(input.content),
            storageRef: input.storageRef,
            createdBy: options.actorId,
            createdAt: now,
        });
        this.audit(
            options,
            document.tenantId,
            "documents.document-created",
            "document",
            document.id,
            {
                title: document.title,
                documentType: document.documentType,
                sourceType: document.sourceType,
                sourceId: document.sourceId,
            },
        );
        return document;
    }

    getDocument(tenantId: string, documentId: string): DocumentRecord {
        const document = this.store.findDocument(tenantId, documentId);
        if (!document)
            throw new ApiError("DOCUMENT_NOT_FOUND", "Document not found", 404);
        return document;
    }

    listDocuments(
        tenantId: string,
        filter: {
            sourceType?: string;
            sourceId?: string;
            status?: DocumentStatus;
            documentType?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<DocumentRecord> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listDocuments(tenantId)
            .filter((document) => {
                if (
                    filter.sourceType !== undefined &&
                    document.sourceType !== filter.sourceType
                )
                    return false;
                if (
                    filter.sourceId !== undefined &&
                    document.sourceId !== filter.sourceId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    document.status !== filter.status
                )
                    return false;
                if (
                    filter.documentType !== undefined &&
                    document.documentType !== filter.documentType
                )
                    return false;
                return true;
            })
            .sort((a, b) => b.createdAt - a.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /** Adds a new version; frozen while an approval workflow is running. */
    addVersion(
        tenantId: string,
        documentId: string,
        input: { content: string; storageRef?: string },
        options: CallOptions = {},
    ): DocumentVersion {
        const document = this.getDocument(tenantId, documentId);
        if (document.status === "in-approval") {
            throw new ApiError(
                "DOCUMENT_IN_APPROVAL",
                "Versions are frozen while an approval workflow is running",
                409,
            );
        }
        const version: DocumentVersion = {
            id: randomUUID(),
            tenantId: document.tenantId,
            documentId: document.id,
            version: document.currentVersion + 1,
            content: input.content,
            contentHash: hashContent(input.content),
            storageRef: input.storageRef,
            createdBy: options.actorId,
            createdAt: Date.now(),
        };
        this.store.insertVersion(version);
        this.store.updateDocument({
            ...document,
            currentVersion: version.version,
            updatedAt: Date.now(),
        });
        this.audit(
            options,
            document.tenantId,
            "documents.version-added",
            "document",
            document.id,
            {
                version: version.version,
                contentHash: version.contentHash,
            },
        );
        return version;
    }

    listVersions(tenantId: string, documentId: string): DocumentVersion[] {
        this.getDocument(tenantId, documentId);
        return this.store
            .listVersions(tenantId)
            .filter((version) => version.documentId === documentId)
            .sort((a, b) => a.version - b.version);
    }

    getVersion(
        tenantId: string,
        documentId: string,
        version: number,
    ): DocumentVersion {
        const found = this.store.findVersion(tenantId, documentId, version);
        if (!found)
            throw new ApiError(
                "DOCUMENT_VERSION_NOT_FOUND",
                "Document version not found",
                404,
            );
        return found;
    }

    // ── Approval workflows ──────────────────────────────────────────────

    startApproval(
        tenantId: string,
        documentId: string,
        input: { steps: ApprovalStepInput[] },
        options: CallOptions = {},
    ): ApprovalWorkflow {
        const document = this.getDocument(tenantId, documentId);
        if (document.status === "in-approval") {
            throw new ApiError(
                "APPROVAL_ALREADY_RUNNING",
                "An approval workflow is already running for this document",
                409,
            );
        }
        if (document.status === "approved") {
            throw new ApiError(
                "DOCUMENT_ALREADY_APPROVED",
                "An approved document cannot be approved again",
                409,
            );
        }
        if (!Array.isArray(input.steps) || input.steps.length === 0) {
            throw new ApiError(
                "APPROVAL_STEPS_REQUIRED",
                "An approval workflow needs at least one step",
                400,
            );
        }
        const steps: ApprovalStep[] = input.steps.map((step, index) => {
            if (!step.approverId && !step.role) {
                throw new ApiError(
                    "APPROVAL_STEP_APPROVER_REQUIRED",
                    "Every step needs an approverId or a role",
                    400,
                );
            }
            return {
                stepOrder: index + 1,
                approverId: step.approverId,
                role: step.role,
                status: "pending" as const,
            };
        });
        const now = Date.now();
        const workflow: ApprovalWorkflow = {
            id: randomUUID(),
            tenantId: document.tenantId,
            documentId: document.id,
            status: "in-progress",
            currentStep: 1,
            steps,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertWorkflow(workflow);
        this.store.updateDocument({
            ...document,
            status: "in-approval",
            updatedAt: now,
        });
        this.audit(
            options,
            document.tenantId,
            "documents.approval-started",
            "approval-workflow",
            workflow.id,
            {
                documentId: document.id,
                stepCount: steps.length,
            },
        );
        return workflow;
    }

    getWorkflow(tenantId: string, workflowId: string): ApprovalWorkflow {
        const workflow = this.store.findWorkflow(tenantId, workflowId);
        if (!workflow)
            throw new ApiError(
                "APPROVAL_WORKFLOW_NOT_FOUND",
                "Approval workflow not found",
                404,
            );
        return workflow;
    }

    listWorkflows(
        tenantId: string,
        filter: { documentId?: string } = {},
    ): ApprovalWorkflow[] {
        return this.store
            .listWorkflows(tenantId)
            .filter(
                (workflow) =>
                    filter.documentId === undefined ||
                    workflow.documentId === filter.documentId,
            )
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    /**
     * Decides the workflow's current step. Deciding an already-decided
     * step, or deciding after the workflow finished, is rejected; a step
     * that names an approver can only be decided by that approver.
     */
    decide(
        tenantId: string,
        workflowId: string,
        input: { decision: "approved" | "rejected"; note?: string },
        options: CallOptions = {},
    ): ApprovalWorkflow {
        const workflow = this.getWorkflow(tenantId, workflowId);
        if (workflow.status !== "in-progress") {
            throw new ApiError(
                "APPROVAL_ALREADY_DECIDED",
                `Workflow already finished: ${workflow.status}`,
                409,
            );
        }
        const step = workflow.steps.find(
            (entry) => entry.stepOrder === workflow.currentStep,
        );
        if (!step || step.status !== "pending") {
            throw new ApiError(
                "APPROVAL_STEP_ALREADY_DECIDED",
                "The current step was already decided",
                409,
            );
        }
        const decider = options.actorId ?? "system";
        if (step.approverId && step.approverId !== decider) {
            throw new ApiError(
                "NOT_STEP_APPROVER",
                "Only the named approver can decide this step",
                403,
                {
                    stepOrder: step.stepOrder,
                },
            );
        }
        const decidedStep: ApprovalStep = {
            ...step,
            status: input.decision,
            decidedBy: decider,
            decidedAt: Date.now(),
            note: input.note,
        };
        const steps = workflow.steps.map((entry) =>
            entry.stepOrder === step.stepOrder ? decidedStep : entry,
        );
        const document = this.getDocument(tenantId, workflow.documentId);
        const correlationId = options.correlationId ?? createCorrelationId();

        if (input.decision === "rejected") {
            const updated: ApprovalWorkflow = {
                ...workflow,
                steps,
                status: "rejected",
                currentStep: 0,
                updatedAt: Date.now(),
            };
            this.store.updateWorkflow(updated);
            this.store.updateDocument({
                ...document,
                status: "rejected",
                updatedAt: Date.now(),
            });
            this.emitDecision(
                options,
                updated,
                document,
                "dms.approval-rejected",
                decider,
                correlationId,
            );
            return updated;
        }

        const isLastStep = step.stepOrder === workflow.steps.length;
        if (!isLastStep) {
            const updated: ApprovalWorkflow = {
                ...workflow,
                steps,
                currentStep: step.stepOrder + 1,
                updatedAt: Date.now(),
            };
            this.store.updateWorkflow(updated);
            this.audit(
                options,
                updated.tenantId,
                "documents.approval-step-approved",
                "approval-workflow",
                updated.id,
                {
                    documentId: document.id,
                    stepOrder: step.stepOrder,
                },
            );
            return updated;
        }

        const updated: ApprovalWorkflow = {
            ...workflow,
            steps,
            status: "approved",
            currentStep: 0,
            updatedAt: Date.now(),
        };
        this.store.updateWorkflow(updated);
        this.store.updateDocument({
            ...document,
            status: "approved",
            updatedAt: Date.now(),
        });
        const version = this.getVersion(
            tenantId,
            document.id,
            document.currentVersion,
        );
        this.store.insertSignature({
            id: randomUUID(),
            tenantId: document.tenantId,
            documentId: document.id,
            workflowId: updated.id,
            signerId: decider,
            contentHash: version.contentHash,
            version: version.version,
            algorithm: "SHA-256",
            signedAt: Date.now(),
        });
        this.emitDecision(
            options,
            updated,
            document,
            "dms.approval-approved",
            decider,
            correlationId,
        );
        return updated;
    }

    listSignatures(tenantId: string, documentId: string): SignatureRecord[] {
        this.getDocument(tenantId, documentId);
        return this.store
            .listSignatures(tenantId)
            .filter((signature) => signature.documentId === documentId)
            .sort((a, b) => a.signedAt - b.signedAt);
    }

    // ── Internals ───────────────────────────────────────────────────────

    private emitDecision(
        options: CallOptions,
        workflow: ApprovalWorkflow,
        document: DocumentRecord,
        type: "dms.approval-approved" | "dms.approval-rejected",
        decider: string,
        correlationId: string,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: workflow.tenantId,
            actorId: decider,
            action: type,
            objectType: "document",
            objectId: document.id,
            correlationId,
            after: {
                workflowId: workflow.id,
                sourceType: document.sourceType,
                sourceId: document.sourceId,
                stepCount: workflow.steps.length,
            },
        });
        this.deps.outbox?.append({
            eventId: `${type}:${workflow.id}`,
            type,
            tenantId: workflow.tenantId,
            correlationId,
            actorId: decider,
            payload: {
                documentId: document.id,
                workflowId: workflow.id,
                sourceType: document.sourceType,
                sourceId: document.sourceId,
                decidedBy: decider,
                stepCount: workflow.steps.length,
            },
        });
    }

    private audit(
        options: CallOptions,
        tenantId: string,
        action: string,
        objectType: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId,
            actorId: options.actorId ?? "system",
            action,
            objectType,
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
