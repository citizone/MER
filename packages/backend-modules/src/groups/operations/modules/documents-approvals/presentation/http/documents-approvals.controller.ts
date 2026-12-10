import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { DocumentsApprovalsService } from "../../application/documents-approvals.service";
import { DocumentsUp26Service } from "../../application/up26-p1.service";
import type { ApprovalStepInput } from "../../application/documents-approvals.service";
import type { DocumentStatus } from "../../domain/documents-approvals";
import { DOCUMENTS_APPROVALS_PERMISSION } from "./permission";
import { requireSessionActor } from "../../../../../../shared/session-actor";

interface DocumentBody {
	title: string;
	documentType: string;
	sourceType?: string;
	sourceId?: string;
	content: string;
	storageRef?: string;
	actorId?: string;
}

/**
 * Documents & approvals API (DMS): document records and versions,
 * sequential approval workflows, decisions and signature records.
 * Writes declare the documents-approvals.manage permission.
 */
@Controller({ path: "orgs/:orgId/documents", version: "1" })
export class DocumentsApprovalsController {
	constructor(
		@Inject(DocumentsApprovalsService)
		private readonly documents: DocumentsApprovalsService,
		@Inject(DocumentsUp26Service)
		private readonly up26: DocumentsUp26Service,
	) {}

	@Get("approval-inbox")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async up26ApprovalInbox(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Query("approverId") approverId: string,
		@Query("role") role?: string,
	) {
		// The stamped session identity wins over the query value so a
		// reader cannot enumerate another approver's inbox.
		return {
			data: this.up26.approvalInbox(
				orgId,
				actorHeader?.trim() || approverId,
				role,
			),
		};
	}

	@Post("approvals/:workflowId/decide-one-tap")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async up26DecideOneTap(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("workflowId") workflowId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { decision: string; note?: string; actorId: string },
	) {
		return {
			data: this.up26.decideOneTap(orgId, workflowId, {
				...body,
				actorId: requireSessionActor(actorHeader),
			}),
		};
	}

	@Post("signing-batches")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async up26BulkSigning(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body()
		body: { documentIds: unknown; provider?: string; actorId?: string },
	) {
		return {
			data: this.up26.requestBulkSigning(orgId, {
				...body,
				actorId: requireSessionActor(actorHeader),
			}),
		};
	}

	@Get("signing-batches")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async up26ListSigning(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listSigningBatches(orgId) };
	}

	@Post("signing-batches/:batchId/provider-result")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async up26SigningResult(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("batchId") batchId: string,
		@Body()
		body: {
			results: {
				documentId: string;
				signed: boolean;
				providerRef?: string;
			}[];
		},
	) {
		return { data: this.up26.recordSigningResult(orgId, batchId, body) };
	}

	@Post("ocr-jobs")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async up26RequestOcr(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { documentType: string; imageRef: string },
	) {
		return { data: this.up26.requestOcr(orgId, body) };
	}

	@Get("ocr-jobs")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async up26ListOcr(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listOcrJobs(orgId) };
	}

	@Post("ocr-jobs/:jobId/provider-result")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async up26OcrResult(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("jobId") jobId: string,
		@Body()
		body: { extractedFields?: Record<string, unknown>; failed?: boolean },
	) {
		return { data: this.up26.recordOcrResult(orgId, jobId, body) };
	}

	@Post()
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async createDocument(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: DocumentBody,
	) {
		return {
			data: this.documents.createDocument(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get()
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async listDocuments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sourceType") sourceType?: string,
		@Query("sourceId") sourceId?: string,
		@Query("status") status?: DocumentStatus,
		@Query("documentType") documentType?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.documents.listDocuments(
				orgId,
				{ sourceType, sourceId, status, documentType },
				{ page, pageSize },
			),
		};
	}

	@Get("approvals")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async listWorkflows(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("documentId") documentId?: string,
	) {
		return { data: this.documents.listWorkflows(orgId, { documentId }) };
	}

	@Get("approvals/:workflowId")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async getWorkflow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("workflowId", new ParseUUIDPipe()) workflowId: string,
	) {
		return { data: this.documents.getWorkflow(orgId, workflowId) };
	}

	@Post("approvals/:workflowId/decide")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async decide(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("workflowId", new ParseUUIDPipe()) workflowId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body()
		body: {
			decision: "approved" | "rejected";
			note?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.documents.decide(
				orgId,
				workflowId,
				{ decision: body?.decision, note: body?.note },
				{
					actorId: requireSessionActor(actorHeader),
					correlationId: body?.correlationId,
				},
			),
		};
	}

	@Get(":documentId")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async getDocument(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("documentId", new ParseUUIDPipe()) documentId: string,
	) {
		return { data: this.documents.getDocument(orgId, documentId) };
	}

	@Post(":documentId/versions")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async addVersion(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("documentId", new ParseUUIDPipe()) documentId: string,
		@Body()
		body: { content: string; storageRef?: string; actorId?: string },
	) {
		return {
			data: this.documents.addVersion(orgId, documentId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get(":documentId/versions")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async listVersions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("documentId", new ParseUUIDPipe()) documentId: string,
	) {
		return { data: this.documents.listVersions(orgId, documentId) };
	}

	@Get(":documentId/versions/:versionNumber")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async getVersion(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("documentId", new ParseUUIDPipe()) documentId: string,
		@Param("versionNumber") versionNumber: string,
	) {
		return {
			data: this.documents.getVersion(
				orgId,
				documentId,
				Number(versionNumber),
			),
		};
	}

	@Post(":documentId/approvals")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.manage")
	async startApproval(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("documentId", new ParseUUIDPipe()) documentId: string,
		@Body() body: { steps: ApprovalStepInput[]; actorId?: string },
	) {
		return {
			data: this.documents.startApproval(
				orgId,
				documentId,
				{ steps: body?.steps },
				{ actorId: body?.actorId },
			),
		};
	}

	@Get(":documentId/signatures")
	@SetMetadata(DOCUMENTS_APPROVALS_PERMISSION, "documents-approvals.read")
	async listSignatures(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("documentId", new ParseUUIDPipe()) documentId: string,
	) {
		return { data: this.documents.listSignatures(orgId, documentId) };
	}
}
