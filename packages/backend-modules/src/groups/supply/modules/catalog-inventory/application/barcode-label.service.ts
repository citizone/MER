import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	getAuditContext,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	internalBarcode,
	type BarcodeAssignment,
	type BarcodeLabelTemplate,
	type LabelPrintJob,
} from "../domain/barcode";
import type { LabelStore } from "./label-store";

/** Catalog facts the label payloads resolve through (name + price). */
export interface LabelCatalogLookup {
	resolveSkuCatalogInfo?(
		tenantId: string,
		sku: string,
	): Promise<
		| {
				productId: string;
				variantId?: string;
				name: string;
				categoryId?: string;
				price?: number;
		  }
		| undefined
	>;
}

export interface BarcodeLabelServiceDeps {
	audit?: AuditStore;
	catalog?: LabelCatalogLookup;
}

export interface BarcodeLookupResult {
	barcode: string;
	sku: string;
	name: string;
	price?: number;
	productId?: string;
	variantId?: string;
}

function normalizeSku(value: unknown): string {
	return assertNonEmptyString(value, "sku").toUpperCase();
}

function assertCopies(value: unknown): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_COPIES",
			"copies must be a positive integer",
			400,
		);
	}
	return value;
}

function assertDimension(value: unknown, field: string): number {
	if (
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		value <= 0 ||
		value > 500
	) {
		throw new ApiError(
			"INVALID_LABEL_SIZE",
			`${field} must be a number of millimetres between 1 and 500`,
			400,
		);
	}
	return value;
}

/** Escape a value for a ZPL ^FD field (control chars are stripped). */
function zplText(value: string): string {
	return value.replace(/[\^~]/g, "").replace(/[\r\n]+/g, " ");
}

/**
 * Barcode label service (INV-BARCODE-01). Owns label templates, the
 * per-tenant SKU → barcode registry and print jobs. Rendering is a
 * pure function of (template, items), so a job's payload is stable
 * and reviewable before anything reaches a printer.
 */
export class BarcodeLabelService {
	constructor(
		private readonly store: LabelStore,
		private readonly deps: BarcodeLabelServiceDeps = {},
	) {}

	private audit(
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
		objectName?: string,
	): void {
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: getAuditContext()?.actorId ?? "system",
			action,
			module: "catalog-inventory",
			objectType,
			objectId,
			objectName,
			result: "allowed",
			before,
			after,
		});
	}

	private templateSnapshot(
		template: BarcodeLabelTemplate,
	): Record<string, unknown> {
		return {
			name: template.name,
			widthMm: template.widthMm,
			heightMm: template.heightMm,
			showName: template.showName,
			showPrice: template.showPrice,
			showSku: template.showSku,
			showExpiry: template.showExpiry,
			defaultCopies: template.defaultCopies,
		};
	}

	// ── Templates ───────────────────────────────────────────────────────

	createTemplate(
		tenantId: string,
		input: {
			name: string;
			widthMm: number;
			heightMm: number;
			showName?: boolean;
			showPrice?: boolean;
			showSku?: boolean;
			showExpiry?: boolean;
			defaultCopies?: number;
			actorId?: string;
		},
	): BarcodeLabelTemplate {
		const now = Date.now();
		const template: BarcodeLabelTemplate = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name"),
			widthMm: assertDimension(input.widthMm, "widthMm"),
			heightMm: assertDimension(input.heightMm, "heightMm"),
			showName: input.showName ?? true,
			showPrice: input.showPrice ?? true,
			showSku: input.showSku ?? true,
			showExpiry: input.showExpiry ?? false,
			defaultCopies:
				input.defaultCopies === undefined
					? 1
					: assertCopies(input.defaultCopies),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTemplate(template);
		this.deps.audit?.append({
			tenantId: template.tenantId,
			actorId: input.actorId ?? "system",
			action: "inventory.label-template-created",
			module: "catalog-inventory",
			objectType: "label-template",
			objectId: template.id,
			after: { name: template.name },
		});
		return template;
	}

	listTemplates(tenantId: string): BarcodeLabelTemplate[] {
		return this.store
			.listTemplates(tenantId)
			.map((template, index) => ({ template, index }))
			.sort(
				(a, b) =>
					b.template.createdAt - a.template.createdAt || b.index - a.index,
			)
			.map(({ template }) => template);
	}

	getTemplate(tenantId: string, templateId: string): BarcodeLabelTemplate {
		const template = this.store.findTemplate(tenantId, templateId);
		if (!template)
			throw new ApiError(
				"LABEL_TEMPLATE_NOT_FOUND",
				"Label template not found",
				404,
			);
		return template;
	}

	updateTemplate(
		tenantId: string,
		templateId: string,
		input: Partial<{
			name: string;
			widthMm: number;
			heightMm: number;
			showName: boolean;
			showPrice: boolean;
			showSku: boolean;
			showExpiry: boolean;
			defaultCopies: number;
		}>,
	): BarcodeLabelTemplate {
		const current = this.getTemplate(tenantId, templateId);
		const updated: BarcodeLabelTemplate = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			widthMm:
				input.widthMm === undefined
					? current.widthMm
					: assertDimension(input.widthMm, "widthMm"),
			heightMm:
				input.heightMm === undefined
					? current.heightMm
					: assertDimension(input.heightMm, "heightMm"),
			showName: input.showName ?? current.showName,
			showPrice: input.showPrice ?? current.showPrice,
			showSku: input.showSku ?? current.showSku,
			showExpiry: input.showExpiry ?? current.showExpiry,
			defaultCopies:
				input.defaultCopies === undefined
					? current.defaultCopies
					: assertCopies(input.defaultCopies),
			updatedAt: Date.now(),
		};
		this.store.updateTemplate(updated);
		this.audit(
			tenantId,
			"inventory.label-template-updated",
			"label-template",
			updated.id,
			this.templateSnapshot(updated),
			this.templateSnapshot(current),
			updated.name,
		);
		return updated;
	}

	deleteTemplate(tenantId: string, templateId: string): void {
		const current = this.getTemplate(tenantId, templateId);
		if (!this.store.deleteTemplate(tenantId, templateId))
			throw new ApiError(
				"LABEL_TEMPLATE_NOT_FOUND",
				"Label template not found",
				404,
			);
		this.audit(
			tenantId,
			"inventory.label-template-deleted",
			"label-template",
			current.id,
			undefined,
			this.templateSnapshot(current),
			current.name,
		);
	}

	// ── Barcode registry ────────────────────────────────────────────────

	/**
	 * The SKU's one barcode: the existing assignment when there is
	 * one (reprints never mint a second code), otherwise the next
	 * internal EAN-13, recorded before it is returned.
	 */
	ensureBarcode(tenantId: string, sku: string): BarcodeAssignment {
		const normalized = normalizeSku(sku);
		const existing = this.store.findAssignment(tenantId, normalized);
		if (existing) return existing;
		let barcode = internalBarcode(this.store.nextBarcodeSequence(tenantId));
		while (this.store.findAssignmentByBarcode(tenantId, barcode)) {
			barcode = internalBarcode(this.store.nextBarcodeSequence(tenantId));
		}
		const assignment: BarcodeAssignment = {
			tenantId: tenantId.trim().toLowerCase(),
			sku: normalized,
			barcode,
			createdAt: Date.now(),
		};
		this.store.insertAssignment(assignment);
		this.audit(
			tenantId,
			"inventory.barcode-assigned",
			"barcode-assignment",
			assignment.sku,
			{ sku: assignment.sku, ean13Last4: assignment.barcode.slice(-4), internal: true },
			undefined,
			assignment.sku,
		);
		return assignment;
	}

	/**
	 * PIM-01: records a merchant-supplied code for a SKU — the path
	 * the catalog master record's barcode field registers through, so
	 * the registry stays the one assignment authority. One SKU owns
	 * one code and one code belongs to one SKU: re-registering the
	 * same pair is a no-op, either half conflicting is BARCODE_TAKEN.
	 */
	registerBarcode(
		tenantId: string,
		sku: string,
		barcode: string,
	): BarcodeAssignment {
		const normalized = normalizeSku(sku);
		const code = assertNonEmptyString(barcode, "barcode");
		const forSku = this.store.findAssignment(tenantId, normalized);
		if (forSku) {
			if (forSku.barcode === code) return forSku;
			throw new ApiError(
				"BARCODE_TAKEN",
				`SKU ${normalized} already owns barcode ${forSku.barcode}`,
				409,
				{ sku: normalized, barcode: forSku.barcode },
			);
		}
		const forCode = this.store.findAssignmentByBarcode(tenantId, code);
		if (forCode) {
			throw new ApiError(
				"BARCODE_TAKEN",
				`Barcode ${code} already belongs to SKU ${forCode.sku}`,
				409,
				{ sku: forCode.sku, barcode: code },
			);
		}
		const assignment: BarcodeAssignment = {
			tenantId: tenantId.trim().toLowerCase(),
			sku: normalized,
			barcode: code,
			createdAt: Date.now(),
		};
		this.store.insertAssignment(assignment);
		this.audit(
			tenantId,
			"inventory.barcode-registered",
			"barcode-assignment",
			assignment.sku,
			{ sku: assignment.sku, ean13Last4: assignment.barcode.slice(-4), internal: false },
			undefined,
			assignment.sku,
		);
		return assignment;
	}

	/**
	 * PIM-01 recovery: the registry's code for this SKU turned out to
	 * already sit on another catalog record (a partial seed/restore
	 * persisted the catalog row but not this registry, so the sequence
	 * restarted into occupied codes). Mint the next unassigned internal
	 * code and move this SKU's assignment to it; the catalog record
	 * that legitimately carries the rejected code is untouched.
	 */
	replaceBarcode(
		tenantId: string,
		sku: string,
		rejectedCode: string,
	): BarcodeAssignment {
		const normalized = normalizeSku(sku);
		let barcode = internalBarcode(this.store.nextBarcodeSequence(tenantId));
		while (
			barcode === rejectedCode ||
			this.store.findAssignmentByBarcode(tenantId, barcode)
		) {
			barcode = internalBarcode(this.store.nextBarcodeSequence(tenantId));
		}
		const previous = this.store.findAssignment(tenantId, normalized);
		const assignment: BarcodeAssignment = {
			tenantId: tenantId.trim().toLowerCase(),
			sku: normalized,
			barcode,
			createdAt: previous?.createdAt ?? Date.now(),
		};
		this.store.updateAssignment(assignment);
		this.audit(
			tenantId,
			"inventory.barcode-replaced",
			"barcode-assignment",
			assignment.sku,
			{ sku: assignment.sku, ean13Last4: assignment.barcode.slice(-4) },
			previous
				? { sku: previous.sku, ean13Last4: previous.barcode.slice(-4) }
				: { sku: normalized, ean13Last4: rejectedCode.slice(-4) },
			assignment.sku,
		);
		return assignment;
	}

	/** PIM-01: the SKU a code belongs to, when the registry assigned it. */
	findSkuByBarcode(tenantId: string, barcode: string): string | undefined {
		return this.store.findAssignmentByBarcode(tenantId, barcode)?.sku;
	}

	/** Scan resolution: code → SKU → catalog product/variant. */
	async lookupBarcode(
		tenantId: string,
		barcode: string,
	): Promise<BarcodeLookupResult> {
		const code = assertNonEmptyString(barcode, "barcode");
		const assignment = this.store.findAssignmentByBarcode(tenantId, code);
		if (!assignment)
			throw new ApiError(
				"BARCODE_NOT_FOUND",
				`No product is registered under barcode ${code}`,
				404,
			);
		const info = await this.deps.catalog?.resolveSkuCatalogInfo?.(
			tenantId,
			assignment.sku,
		);
		return {
			barcode: assignment.barcode,
			sku: assignment.sku,
			name: info?.name ?? assignment.sku,
			price: info?.price,
			productId: info?.productId,
			variantId: info?.variantId,
		};
	}

	// ── Print jobs ──────────────────────────────────────────────────────

	/**
	 * Build a print job for a set of SKUs (typically the lines of one
	 * goods receipt). Every item resolves its barcode through the
	 * registry first, so a job for goods that already have codes
	 * reprints those codes instead of creating new ones.
	 */
	async createPrintJob(
		tenantId: string,
		input: {
			templateId: string;
			goodsReceiptId?: string;
			items: { sku: string; copies?: number }[];
			actorId?: string;
			correlationId?: string;
		},
	): Promise<LabelPrintJob> {
		const template = this.getTemplate(tenantId, input.templateId);
		if (!Array.isArray(input.items) || input.items.length === 0)
			throw new ApiError(
				"EMPTY_PRINT_JOB",
				"A print job needs at least one item",
				400,
			);
		const items: LabelPrintJob["items"] = [];
		for (const item of input.items) {
			const sku = normalizeSku(item.sku);
			const assignment = this.ensureBarcode(tenantId, sku);
			const info = await this.deps.catalog?.resolveSkuCatalogInfo?.(
				tenantId,
				sku,
			);
			items.push({
				sku,
				barcode: assignment.barcode,
				name: info?.name ?? sku,
				price: info?.price,
				copies:
					item.copies === undefined
						? template.defaultCopies
						: assertCopies(item.copies),
			});
		}
		const sequence = this.store.nextPrintJobSequence(tenantId);
		const job: LabelPrintJob = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			number: `LBL-${String(sequence).padStart(4, "0")}`,
			templateId: template.id,
			goodsReceiptId: input.goodsReceiptId,
			items,
			totalLabels: items.reduce((sum, item) => sum + item.copies, 0),
			payload: renderZpl(template, items),
			status: "queued",
			createdAt: Date.now(),
		};
		this.store.insertPrintJob(job);
		this.deps.audit?.append({
			tenantId: job.tenantId,
			actorId: input.actorId ?? "system",
			action: "inventory.label-print-job-created",
			module: "catalog-inventory",
			objectType: "label-print-job",
			objectId: job.id,
			correlationId: input.correlationId,
			after: {
				number: job.number,
				templateId: job.templateId,
				goodsReceiptId: job.goodsReceiptId,
				totalLabels: job.totalLabels,
			},
		});
		return job;
	}

	listPrintJobs(
		tenantId: string,
		filter: { status?: LabelPrintJob["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<LabelPrintJob> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPrintJobs(tenantId)
			.filter(
				(job) =>
					filter.status === undefined || job.status === filter.status,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getPrintJob(tenantId: string, jobId: string): LabelPrintJob {
		const job = this.store.findPrintJob(tenantId, jobId);
		if (!job)
			throw new ApiError(
				"PRINT_JOB_NOT_FOUND",
				"Label print job not found",
				404,
			);
		return job;
	}

	markPrintJobPrinted(tenantId: string, jobId: string): LabelPrintJob {
		const job = this.getPrintJob(tenantId, jobId);
		if (job.status === "printed") return job;
		const updated: LabelPrintJob = {
			...job,
			status: "printed",
			printedAt: Date.now(),
		};
		this.store.updatePrintJob(updated);
		this.audit(
			tenantId,
			"inventory.label-print-job-printed",
			"label-print-job",
			updated.id,
			{
				number: updated.number,
				status: updated.status,
				totalLabels: updated.totalLabels,
				printedAt: updated.printedAt,
			},
			{ number: job.number, status: job.status, totalLabels: job.totalLabels },
			updated.number,
		);
		return updated;
	}
}

/**
 * Render one job to ZPL: one ^XA…^XZ block per item, ^PQ carrying
 * the copy count. 203 dpi ≈ 8 dots per millimetre. Pure and
 * deterministic — the same template + items always render the same
 * payload.
 */
export function renderZpl(
	template: BarcodeLabelTemplate,
	items: LabelPrintJob["items"],
): string {
	const widthDots = Math.round(template.widthMm * 8);
	const heightDots = Math.round(template.heightMm * 8);
	const blocks: string[] = [];
	for (const item of items) {
		const lines = ["^XA", `^PW${widthDots}`, `^LL${heightDots}`];
		let y = 16;
		if (template.showName) {
			lines.push(`^FO16,${y}^A0N,26,26^FD${zplText(item.name)}^FS`);
			y += 36;
		}
		lines.push(`^FO16,${y}^BY2^BCN,56,Y,N,N^FD${item.barcode}^FS`);
		y += 76;
		const footer: string[] = [];
		if (template.showSku) footer.push(item.sku);
		if (template.showPrice && item.price !== undefined)
			footer.push(`${item.price} VND`);
		if (footer.length > 0)
			lines.push(
				`^FO16,${y}^A0N,22,22^FD${zplText(footer.join(" · "))}^FS`,
			);
		lines.push(`^PQ${item.copies}`, "^XZ");
		blocks.push(lines.join("\n"));
	}
	return blocks.join("\n");
}
