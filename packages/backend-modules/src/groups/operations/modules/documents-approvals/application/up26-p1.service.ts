import type { AuditStore } from "@mer/backend-platform";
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
		private readonly auditStore?: AuditStore,
	) {}
	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"address",
					"name",
					"message",
					"text",
					"body",
					"bodyLines",
					"subject",
					"subjectParams",
					"recipients",
					"content",
					"caption",
					"note",
					"reason",
					"description",
					"secret",
					"token",
					"password",
					"apiKey",
					"keyHash",
					"webhookUrl",
					"qrPayload",
					"imageRef",
					"extractedFields",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			if (key === "validRows" && Array.isArray(entry)) {
				out.validRowCount = entry.length;
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
	): void {
		this.auditStore?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: actorId ?? "",
			action,
			objectType: "documents-approvals",
			objectId,
			module: "documents-approvals",
			result,
			before,
			after,
		});
	}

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
		if (
			!Array.isArray(input?.documentIds) ||
			input.documentIds.length === 0
		)
			throw new ApiError(
				"SIGNING_DOCUMENTS_REQUIRED",
				"Required: at least one document for batch signing",
				400,
			);
		const items = input.documentIds.map((raw) => {
			const documentId = assertString(raw, "documentIds[]");
			const document = this.documents.getDocument(tenantId, documentId);
			if (document.status !== "approved") {
				this.audit(
					tenantId,
					"documents-approvals.signing-requested",
					document.id,
					{
						documentId: document.id,
						status: document.status,
						provider: input.provider,
						reasonCode: "DOCUMENT_NOT_APPROVED",
					},
					{
						documentId: document.id,
						status: document.status,
						documentType: document.documentType,
						currentVersion: document.currentVersion,
					},
					"denied",
					input.actorId,
				);
				throw new ApiError(
					"DOCUMENT_NOT_APPROVED",
					`Document ${document.title} has not been approved and cannot be signed`,
					409,
					{ documentId },
				);
			}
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
		this.audit(
			tenantId,
			"documents-approvals.signing-requested",
			batch.id,
			{
				...this.snapshot(batch),
				items: batch.items.map((item) => ({
					documentId: item.documentId,
					version: item.version,
					status: item.status,
					hasProviderRef: Boolean(item.providerRef),
				})),
			},
			undefined,
			"allowed",
			input.actorId,
		);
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
		if (batch.status !== "awaiting-provider") {
			this.audit(
				tenantId,
				"documents-approvals.signing-result-recorded",
				batch.id,
				{
					resultCount: input?.results?.length ?? 0,
					reasonCode: "SIGNING_BATCH_FINISHED",
				},
				{
					...this.snapshot(batch),
					items: batch.items.map((item) => ({
						documentId: item.documentId,
						version: item.version,
						status: item.status,
						hasProviderRef: Boolean(item.providerRef),
					})),
				},
				"denied",
			);
			throw new ApiError(
				"SIGNING_BATCH_FINISHED",
				"The signing batch has ended",
				409,
			);
		}
		if (input?.results !== undefined && !Array.isArray(input.results)) {
			throw new ApiError(
				"SIGNING_RESULTS_INVALID",
				"Signing results must be a list",
				400,
			);
		}
		const beforeBatch = {
			...this.snapshot(batch),
			items: batch.items.map((item) => ({
				documentId: item.documentId,
				version: item.version,
				status: item.status,
				hasProviderRef: Boolean(item.providerRef),
			})),
		};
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
		this.audit(
			tenantId,
			"documents-approvals.signing-result-recorded",
			batch.id,
			{
				...this.snapshot(batch),
				items: batch.items.map((item) => ({
					documentId: item.documentId,
					version: item.version,
					status: item.status,
					hasProviderRef: Boolean(item.providerRef),
				})),
			},
			beforeBatch,
		);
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
		this.audit(tenantId, "documents-approvals.ocr-requested", job.id, {
			...this.snapshot(job),
			hasImageRef: Boolean(job.imageRef),
		});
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
		if (job.status !== "awaiting-provider") {
			this.audit(
				tenantId,
				"documents-approvals.ocr-result-recorded",
				job.id,
				{
					failed: Boolean(input?.failed),
					extractedFieldKeys: Object.keys(
						input?.extractedFields ?? {},
					),
					reasonCode: "OCR_JOB_FINISHED",
				},
				{
					...this.snapshot(job),
					hasImageRef: Boolean(job.imageRef),
					extractedFieldKeys: Object.keys(job.extractedFields ?? {}),
				},
				"denied",
			);
			throw new ApiError(
				"OCR_JOB_FINISHED",
				"The OCR request has ended",
				409,
			);
		}
		const beforeJob = {
			...this.snapshot(job),
			hasImageRef: Boolean(job.imageRef),
			extractedFieldKeys: Object.keys(job.extractedFields ?? {}),
		};
		job.status = input?.failed ? "failed" : "completed";
		job.extractedFields = input?.failed
			? undefined
			: (input?.extractedFields ?? {});
		job.completedAt = Date.now();
		this.store.up26Update(tenantId, "ocr-jobs", job);
		this.audit(
			tenantId,
			"documents-approvals.ocr-result-recorded",
			job.id,
			{
				...this.snapshot(job),
				hasImageRef: Boolean(job.imageRef),
				extractedFieldKeys: Object.keys(job.extractedFields ?? {}),
			},
			beforeJob,
		);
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
