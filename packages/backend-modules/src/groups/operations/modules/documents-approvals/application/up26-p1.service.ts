import { randomUUID } from "node:crypto";
import { ApiError, assertEnum, assertString } from "@mer/backend-platform";
import type { DocumentsApprovalsService } from "./documents-approvals.service";
import type { Up26Store } from "../../../../system/modules/industry-packs/application/up26-p1.service";

/**
 * UP26 P1 (DMS): one-tap approval inbox with numeric context, remote
 * bulk digital signing and document-image OCR. Signing/OCR providers
 * are explicit seams: requests are queued with status
 * "awaiting-provider" and only a provider callback (recordProviderResult)
 * can complete them — no signature or extracted field is fabricated.
 */
interface SigningBatch {
	id: string;
	tenantId: string;
	provider: string;
	status: "awaiting-provider" | "completed" | "failed";
	items: {
		documentId: string;
		contentHash: string;
		version: number;
		status: "awaiting-provider" | "signed" | "failed";
		providerRef?: string;
	}[];
	createdBy?: string;
	createdAt: number;
	completedAt?: number;
}

interface OcrJob {
	id: string;
	tenantId: string;
	documentType: string;
	imageRef: string;
	status: "awaiting-provider" | "completed" | "failed";
	/** Fields the provider extracted, once its callback lands. */
	extractedFields?: Record<string, unknown>;
	createdAt: number;
	completedAt?: number;
}

export class DocumentsUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly documents: DocumentsApprovalsService,
	) {}

	/**
	 * Approval inbox for one approver: every pending step they own, with
	 * the document context and the numbers extracted from the current
	 * version content (amounts/dates mentioned in the text) so the
	 * decision can be made in one tap without opening the document.
	 */
	approvalInbox(tenantId: string, approverId: string, role?: string) {
		const actor = assertString(approverId, "approverId");
		const items = this.documents
			.listWorkflows(tenantId)
			.filter((workflow) => workflow.status === "in-progress")
			.flatMap((workflow) => {
				const step = workflow.steps.find(
					(entry) => entry.stepOrder === workflow.currentStep,
				);
				if (!step) return [];
				const mine =
					step.approverId === actor ||
					(role !== undefined && step.role === role);
				if (!mine) return [];
				const document = this.documents.getDocument(
					tenantId,
					workflow.documentId,
				);
				const version = this.documents.getVersion(
					tenantId,
					document.id,
					document.currentVersion,
				);
				return [
					{
						workflowId: workflow.id,
						documentId: document.id,
						title: document.title,
						documentType: document.documentType,
						sourceType: document.sourceType,
						sourceId: document.sourceId,
						currentStep: workflow.currentStep,
						totalSteps: workflow.steps.length,
						waitingSince: workflow.updatedAt,
						context: numericContext(version.content),
					},
				];
			})
			.sort((a, b) => a.waitingSince - b.waitingSince);
		return { approverId: actor, pendingCount: items.length, items };
	}

	/** One-tap decision over the existing sequential workflow. */
	decideOneTap(
		tenantId: string,
		workflowId: string,
		input: { decision: string; note?: string; actorId: string },
	) {
		const decision = assertEnum(input?.decision, "decision", [
			"approved",
			"rejected",
		] as const);
		const actorId = assertString(input?.actorId, "actorId");
		return this.documents.decide(
			tenantId,
			workflowId,
			{ decision, note: input.note },
			{ actorId },
		);
	}

	/**
	 * Queues approved documents for remote bulk signing. Only approved
	 * documents with a signature record (content hash) may be queued.
	 */
	requestBulkSigning(
		tenantId: string,
		input: { documentIds: unknown; provider?: string; actorId?: string },
	) {
		if (!Array.isArray(input?.documentIds) || input.documentIds.length === 0)
			throw new ApiError(
				"SIGNING_DOCUMENTS_REQUIRED",
				"Required: at least one document for batch signing",
				400,
			);
		const items = input.documentIds.map((raw) => {
			const documentId = assertString(raw, "documentIds[]");
			const document = this.documents.getDocument(tenantId, documentId);
			if (document.status !== "approved")
				throw new ApiError(
					"DOCUMENT_NOT_APPROVED",
					`Document ${document.title} has not been approved and cannot be signed`,
					409,
					{ documentId },
				);
			const version = this.documents.getVersion(
				tenantId,
				document.id,
				document.currentVersion,
			);
			return {
				documentId: document.id,
				contentHash: version.contentHash,
				version: version.version,
				status: "awaiting-provider" as const,
			};
		});
		const batch: SigningBatch = {
			id: randomUUID(),
			tenantId,
			provider:
				typeof input.provider === "string" && input.provider.trim()
					? input.provider.trim()
					: "unconfigured",
			status: "awaiting-provider",
			items,
			createdBy: input.actorId,
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "signing-batches", batch);
		return batch;
	}

	listSigningBatches(tenantId: string) {
		return this.store.up26List<SigningBatch>(tenantId, "signing-batches");
	}

	/** Provider callback seam: the only way a signing batch completes. */
	recordSigningResult(
		tenantId: string,
		batchId: string,
		input: {
			results: {
				documentId: string;
				signed: boolean;
				providerRef?: string;
			}[];
		},
	) {
		const batch = this.listSigningBatches(tenantId).find(
			(entry) => entry.id === batchId,
		);
		if (!batch)
			throw new ApiError(
				"SIGNING_BATCH_NOT_FOUND",
				"Not found: signing batch",
				404,
			);
		if (batch.status !== "awaiting-provider")
			throw new ApiError(
				"SIGNING_BATCH_FINISHED",
				"The signing batch has ended",
				409,
			);
		if (input?.results !== undefined && !Array.isArray(input.results)) {
			throw new ApiError(
				"SIGNING_RESULTS_INVALID",
				"Signing results must be a list",
				400,
			);
		}
		for (const result of input?.results ?? []) {
			if (!result || typeof result !== "object") continue;
			const item = batch.items.find(
				(entry) => entry.documentId === result.documentId,
			);
			if (!item) continue;
			item.status = result.signed ? "signed" : "failed";
			item.providerRef = result.providerRef;
		}
		if (batch.items.every((item) => item.status !== "awaiting-provider")) {
			batch.status = batch.items.every((item) => item.status === "signed")
				? "completed"
				: "failed";
			batch.completedAt = Date.now();
		}
		this.store.up26Update(tenantId, "signing-batches", batch);
		return batch;
	}

	/** Queues a document image for OCR auto-fill (provider seam). */
	requestOcr(
		tenantId: string,
		input: { documentType: string; imageRef: string },
	) {
		const job: OcrJob = {
			id: randomUUID(),
			tenantId,
			documentType: assertString(input?.documentType, "documentType"),
			imageRef: assertString(input?.imageRef, "imageRef"),
			status: "awaiting-provider",
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "ocr-jobs", job);
		return job;
	}

	listOcrJobs(tenantId: string) {
		return this.store.up26List<OcrJob>(tenantId, "ocr-jobs");
	}

	/** Provider callback seam: stores extracted fields for form auto-fill. */
	recordOcrResult(
		tenantId: string,
		jobId: string,
		input: { extractedFields?: Record<string, unknown>; failed?: boolean },
	) {
		const job = this.listOcrJobs(tenantId).find(
			(entry) => entry.id === jobId,
		);
		if (!job)
			throw new ApiError(
				"OCR_JOB_NOT_FOUND",
				"Not found: OCR request",
				404,
			);
		if (job.status !== "awaiting-provider")
			throw new ApiError(
				"OCR_JOB_FINISHED",
				"The OCR request has ended",
				409,
			);
		job.status = input?.failed ? "failed" : "completed";
		job.extractedFields = input?.failed
			? undefined
			: (input?.extractedFields ?? {});
		job.completedAt = Date.now();
		this.store.up26Update(tenantId, "ocr-jobs", job);
		return job;
	}
}

/** Amounts and dates mentioned in document text, for approval context. */
function numericContext(content: string) {
	const amounts = [...content.matchAll(/(\d{1,3}(?:[.,]\d{3})+|\d{6,})/g)]
		.map((match) => Number((match[1] as string).replace(/[.,]/g, "")))
		.filter((value) => Number.isFinite(value) && value > 0);
	const dates = [...content.matchAll(/\b\d{2}\/\d{2}\/\d{4}\b/g)].map(
		(match) => match[0],
	);
	return {
		amounts: [...new Set(amounts)].slice(0, 10),
		maxAmount: amounts.length > 0 ? Math.max(...amounts) : undefined,
		dates: [...new Set(dates)].slice(0, 10),
		excerpt: content.slice(0, 280),
	};
}
