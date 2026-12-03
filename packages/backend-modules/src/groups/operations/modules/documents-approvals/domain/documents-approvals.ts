import { createHash } from "node:crypto";

/**
 * Documents & approvals domain model (DMS): document records with
 * versions, sequential multi-step approval workflows, and record-based
 * electronic signatures.
 *
 * A document may reference its source object (sourceType + sourceId,
 * e.g. a purchase order or an invoice) without owning it. An approval
 * workflow is a strictly sequential list of steps; each step names an
 * approver by user id and/or role. Approving the final step approves
 * the document; any rejection stops the workflow immediately.
 *
 * The "electronic signature" here is a RECORD, not PKI: when a
 * workflow completes, the module stores the signer, the timestamp and
 * the SHA-256 hash of the approved version's content. It proves what
 * content was approved inside MER; it is not a qualified digital
 * signature (no certificates, no CA, no legal e-signature standing) —
 * see the README.
 */

export type DocumentStatus = "draft" | "in-approval" | "approved" | "rejected";

export interface DocumentRecord {
    id: string;
    tenantId: string;
    title: string;
    /** Free-form document type, e.g. 'contract', 'purchase-order', 'policy'. */
    documentType: string;
    /** Source object this document belongs to (referenced, not owned). */
    sourceType?: string;
    sourceId?: string;
    currentVersion: number;
    status: DocumentStatus;
    createdBy?: string;
    createdAt: number;
    updatedAt: number;
}

export interface DocumentVersion {
    id: string;
    tenantId: string;
    documentId: string;
    version: number;
    /** Text content the hash is computed over (or a summary of it). */
    content: string;
    /** SHA-256 hex of `content`. */
    contentHash: string;
    /** External storage reference (e.g. object key), when the file lives outside. */
    storageRef?: string;
    createdBy?: string;
    createdAt: number;
}

export type ApprovalStepStatus = "pending" | "approved" | "rejected";

export interface ApprovalStep {
    /** 1-based position in the workflow. */
    stepOrder: number;
    /** Specific approver (user id), when the step names a person. */
    approverId?: string;
    /** Approver role, when the step names a role instead. */
    role?: string;
    status: ApprovalStepStatus;
    decidedBy?: string;
    decidedAt?: number;
    note?: string;
}

export type ApprovalWorkflowStatus = "in-progress" | "approved" | "rejected";

export interface ApprovalWorkflow {
    id: string;
    tenantId: string;
    documentId: string;
    status: ApprovalWorkflowStatus;
    /** stepOrder of the step awaiting a decision; 0 once finished. */
    currentStep: number;
    steps: ApprovalStep[];
    createdAt: number;
    updatedAt: number;
}

export interface SignatureRecord {
    id: string;
    tenantId: string;
    documentId: string;
    workflowId: string;
    /** The final approver, recorded as the signer. */
    signerId: string;
    /** SHA-256 hex of the approved version's content. */
    contentHash: string;
    /** Version that was approved. */
    version: number;
    algorithm: "SHA-256";
    signedAt: number;
}

/** SHA-256 hex digest of a document version's content. */
export function hashContent(content: string): string {
    return createHash("sha256").update(content, "utf8").digest("hex");
}
