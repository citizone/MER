import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertNonEmptyString,
	assertNumber,
	FieldValidator,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { PaginatedResult } from "@mer/backend-platform";
import type { AccountingService } from "../../../../finance/modules/accounting/application/accounting.service";
import type { PurchasingService } from "../../../../supply/modules/purchasing/application/purchasing.service";
import type { AiCopilotService } from "../../ai-copilot/application/ai-copilot.service";
import type { OcrDocumentPayload } from "../../ai-copilot/application/ocr-adapter";
import {
	BENCHMARK_MIN_COHORT,
	type BankStatementLineInput,
	type BenchmarkReport,
	type GrowthDocumentDraft,
	type InstallmentQuote,
	type OfflineConflict,
	type OfflineSyncBatch,
	type OfflineTransactionInput,
	type OwnerAlert,
	type OwnerAlertRule,
	type OwnerMetric,
	type OwnerOverview,
	type PartnerAccessLog,
	type PartnerApp,
	type PaymentIntent,
	type PaymentReconciliation,
	type PricingSimulation,
	type ReconciliationRun,
	type TaxAlert,
} from "../domain/commerce";
import type {
	RoutePlan,
	RouteStopInput,
	TransferRecommendation,
} from "../domain/forecast";
import type {
	SocialContentVariant,
	SocialListing,
	SocialPerformanceRow,
} from "../domain/engagement";
import type { GrowthAiStore } from "./growth-ai-store";
import type { GrowthAiService, GrowthCallOptions } from "./growth-ai.service";
import {
	DeterministicMockContentAdapter,
	DeterministicMockPaymentAdapter,
	type ContentAdapter,
	type PaymentAdapter,
} from "./providers";

export interface GrowthCommerceServiceDeps {
	/** The core frame: policy, actions, usage, audit, shared reads. */
	core: GrowthAiService;
	/** OCR/extraction foundation (GRW-04 builds on ai-copilot). */
	aiCopilot?: AiCopilotService;
	/** Journal reads for reconciliation (GRW-08). */
	accounting?: AccountingService;
	/** Supplier matching by tax code (GRW-04). */
	purchasing?: PurchasingService;
	/** Content variant seam (GRW-13). */
	content?: ContentAdapter;
	/** Payment seam (GRW-14). */
	payments?: PaymentAdapter;
}

const DAY_MS = 86_400_000;
/** Default per-unit inter-branch transfer cost, VND (GRW-07). */
const DEFAULT_TRANSFER_COST_PER_UNIT = 2000;
/** Default delivery cost per km, VND (GRW-07). */
const DEFAULT_COST_PER_KM = 5000;

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function dayKey(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

function assertMoney(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function median(values: number[]): number {
	if (values.length === 0) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 1
		? sorted[mid]!
		: Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

/**
 * Growth commerce features (GRW-04..08, GRW-10..14). Every feature
 * here drafts through the core service's approval frame and reads
 * business data through the owning modules' services; provider
 * calls (content, payments) go over the labelled deterministic
 * seams and are metered by the core usage ledger.
 */
export class GrowthCommerceService {
	private readonly content: ContentAdapter;
	private readonly payments: PaymentAdapter;

	constructor(
		private readonly store: GrowthAiStore,
		private readonly deps: GrowthCommerceServiceDeps,
	) {
		this.content = deps.content ?? new DeterministicMockContentAdapter();
		this.payments = deps.payments ?? new DeterministicMockPaymentAdapter();
	}

	private get core(): GrowthAiService {
		return this.deps.core;
	}

	// ── GRW-04: document intake ─────────────────────────────────────────

	/**
	 * Intakes one document over the ai-copilot extraction foundation
	 * and turns the extraction into a bookable draft. Fields the
	 * extractor was unsure about are listed on the draft; the draft
	 * books nothing until its pending action is approved.
	 */
	intakeDocument(
		tenantId: string,
		input: { document: OcrDocumentPayload; warehouseId?: string },
		options: GrowthCallOptions = {},
	): GrowthDocumentDraft {
		if (!this.deps.aiCopilot) {
			this.core.audit(
				tenantId,
				options,
				"growth.document-drafted",
				"",
				{
					warehouseId: input.warehouseId,
					reasonCode: "HOST_UNAVAILABLE",
				},
				{ documentType: input.document?.documentType },
				"denied",
			);
			throw new ApiError(
				"HOST_UNAVAILABLE",
				"ai-copilot service is not wired",
				503,
			);
		}
		const extraction = this.deps.aiCopilot.extractDocument(
			tenantId,
			input.document,
			{ actorId: options.actorId, correlationId: options.correlationId },
		);
		let supplierId: string | undefined;
		if (extraction.supplierTaxCode && this.deps.purchasing) {
			const suppliers = this.collectSuppliers(tenantId);
			supplierId = suppliers.find(
				(s) => s.taxCode === extraction.supplierTaxCode,
			)?.id;
		}
		const lowConfidenceFields: string[] = [];
		extraction.lines.forEach((line, index) => {
			if (line.confidence < 0.8) {
				lowConfidenceFields.push(
					`line ${index + 1} confidence ${line.confidence.toFixed(2)}`,
				);
			}
			if (!line.sku) {
				lowConfidenceFields.push(`line ${index + 1} unmatched SKU`);
			}
		});
		if (!extraction.supplierTaxCode) {
			lowConfidenceFields.push("supplierTaxCode missing");
		}
		for (const issue of extraction.issues) {
			lowConfidenceFields.push(`issue: ${issue.code}`);
		}
		const draft: GrowthDocumentDraft = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			extractionId: extraction.id,
			documentType: extraction.documentType,
			supplierName: extraction.supplierName,
			supplierTaxCode: extraction.supplierTaxCode,
			invoiceNumber: extraction.invoiceNumber,
			supplierId,
			warehouseId: input.warehouseId,
			lines: extraction.lines.map((line) => ({
				description: line.description,
				sku: line.sku,
				quantity: line.quantity,
				unitPrice: line.unitPrice,
				amount: line.amount,
				confidence: line.confidence,
			})),
			totalAmount: extraction.totalAmount,
			lowConfidenceFields,
			status: "draft",
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.insertDocumentDraft(draft);
		const action = this.core.createAction(
			tenantId,
			{
				kind: "document.book",
				source: "document",
				title: `Post draft document ${draft.invoiceNumber ?? draft.id}`,
				titleKey: "mer.system.growth.postDraftDocument",
				titleParams: { v0: draft.invoiceNumber ?? draft.id },
				explanation:
					lowConfidenceFields.length === 0
						? "Clean extraction; no low-confidence fields."
						: `Needs review: ${lowConfidenceFields.join("; ")}`,
				payload: { draftId: draft.id },
				confidence: extraction.confidence,
			},
			options,
		);
		const withAction = { ...draft, actionId: action.id };
		this.store.updateDocumentDraft(withAction);
		this.core.audit(
			tenantId,
			options,
			"growth.document-drafted",
			draft.id,
			{
				...this.core.auditSnapshot(withAction),
				lowConfidenceFieldCount: lowConfidenceFields.length,
			},
			{
				extractionId: extraction.id,
				documentType: extraction.documentType,
				totalAmount: extraction.totalAmount,
				status: extraction.status,
				issueCodes: extraction.issues.map((issue) => issue.code),
			},
		);
		return withAction;
	}

	listDocumentDrafts(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<GrowthDocumentDraft> {
		const query = parsePageQuery(pageInput ?? {});
		const all = this.store
			.listDocumentDrafts(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			all.slice(start, start + query.pageSize),
			all.length,
			query,
		);
	}

	getDocumentDraft(tenantId: string, draftId: string): GrowthDocumentDraft {
		const draft = this.store.findDocumentDraft(tenantId, draftId);
		if (!draft) {
			throw new ApiError(
				"DOCUMENT_DRAFT_NOT_FOUND",
				"Document draft not found",
				404,
			);
		}
		return draft;
	}

	// ── GRW-05: smart pricing ───────────────────────────────────────────

	/**
	 * Simulates a candidate price under a constant-elasticity demand
	 * model. A candidate below cost is reported as loss-blocked and
	 * can never become an action (the "chặn KM làm lỗ" guard).
	 */
	simulatePricing(
		tenantId: string,
		input: {
			sku: string;
			currentPrice: number;
			costPrice: number;
			candidatePrice?: number;
			discountPercent?: number;
			elasticity?: number;
			monthlyVolume?: number;
		},
		options: GrowthCallOptions = {},
	): PricingSimulation {
		const currentPrice = assertMoney(input.currentPrice, "currentPrice");
		const costPrice = assertMoney(input.costPrice, "costPrice");
		if (currentPrice <= 0) {
			throw new ApiError(
				"INVALID_PRICE",
				"currentPrice must be positive",
				400,
			);
		}
		let candidatePrice: number;
		if (input.candidatePrice !== undefined) {
			candidatePrice = assertMoney(
				input.candidatePrice,
				"candidatePrice",
			);
		} else if (input.discountPercent !== undefined) {
			if (input.discountPercent < 0 || input.discountPercent >= 100) {
				throw new ApiError(
					"INVALID_DISCOUNT",
					"discountPercent must be in [0, 100)",
					400,
				);
			}
			candidatePrice = Math.round(
				currentPrice * (1 - input.discountPercent / 100),
			);
		} else {
			throw new ApiError(
				"INVALID_PRICE",
				"candidatePrice or discountPercent is required",
				400,
			);
		}
		const elasticity = input.elasticity ?? -1.2;
		if (elasticity >= 0) {
			throw new ApiError(
				"INVALID_ELASTICITY",
				"elasticity must be negative (demand falls as price rises)",
				400,
			);
		}
		const monthlyVolume =
			input.monthlyVolume ??
			Math.round(this.monthlyVolumeFor(tenantId, input.sku));
		const priceChangePct = (candidatePrice - currentPrice) / currentPrice;
		const demandChangePct = elasticity * priceChangePct;
		const projectedMonthlyVolume = Math.max(
			0,
			Math.round(monthlyVolume * (1 + demandChangePct)),
		);
		const marginNowPct =
			currentPrice > 0 ? (currentPrice - costPrice) / currentPrice : 0;
		const marginCandidatePct =
			candidatePrice > 0
				? (candidatePrice - costPrice) / candidatePrice
				: 0;
		const projectedProfitNow = (currentPrice - costPrice) * monthlyVolume;
		const projectedProfitCandidate =
			(candidatePrice - costPrice) * projectedMonthlyVolume;
		const lossBlocked = candidatePrice < costPrice;
		const simulation: PricingSimulation = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			sku: assertNonEmptyString(input.sku, "sku"),
			currentPrice,
			costPrice,
			candidatePrice,
			elasticity,
			monthlyVolume,
			marginNowPct: Number(marginNowPct.toFixed(4)),
			marginCandidatePct: Number(marginCandidatePct.toFixed(4)),
			priceChangePct: Number(priceChangePct.toFixed(4)),
			demandChangePct: Number(demandChangePct.toFixed(4)),
			projectedMonthlyVolume,
			projectedProfitNow,
			projectedProfitCandidate,
			lossBlocked,
			explanation: [
				`Price: ${currentPrice} → ${candidatePrice} (${(priceChangePct * 100).toFixed(1)}%), elasticity ${elasticity} → demand change ${(demandChangePct * 100).toFixed(1)}%`,
				`Profit margin ${(marginNowPct * 100).toFixed(1)}% → ${(marginCandidatePct * 100).toFixed(1)}%`,
				`Expected monthly profit ${projectedProfitNow} → ${projectedProfitCandidate} VND`,
				...(lossBlocked
					? [
							"The candidate price is below cost: this promotion loses money and is blocked.",
						]
					: []),
			],
			createdAt: Date.now(),
		};
		this.store.insertSimulation(simulation);
		this.core.audit(
			tenantId,
			options,
			"growth.pricing-simulated",
			simulation.id,
			this.core.auditSnapshot(simulation),
			{ sku: input.sku, currentPrice, costPrice },
		);
		return simulation;
	}

	/**
	 * Recommends a price for a target margin and drafts it as a
	 * pending action. A recommendation that would price below cost
	 * is refused outright (422) instead of drafted.
	 */
	recommendPricing(
		tenantId: string,
		input: {
			sku: string;
			costPrice: number;
			currentPrice: number;
			targetMarginPct: number;
			elasticity?: number;
			monthlyVolume?: number;
		},
		options: GrowthCallOptions = {},
	) {
		if (input.targetMarginPct < 0 || input.targetMarginPct >= 1) {
			throw new ApiError(
				"INVALID_MARGIN",
				"targetMarginPct must be in [0, 1)",
				400,
			);
		}
		const costPrice = assertMoney(input.costPrice, "costPrice");
		const recommendedPrice = Math.round(
			costPrice / (1 - input.targetMarginPct),
		);
		const simulation = this.simulatePricing(
			tenantId,
			{
				sku: input.sku,
				currentPrice: input.currentPrice,
				costPrice,
				candidatePrice: recommendedPrice,
				elasticity: input.elasticity,
				monthlyVolume: input.monthlyVolume,
			},
			options,
		);
		if (simulation.lossBlocked) {
			this.core.audit(
				tenantId,
				options,
				"growth.pricing-recommended",
				simulation.id,
				{
					...this.core.auditSnapshot(simulation),
					reasonCode: "PROMOTION_LOSS_BLOCKED",
				},
				{
					sku: simulation.sku,
					currentPrice: simulation.currentPrice,
					costPrice: simulation.costPrice,
				},
				"denied",
			);
			throw new ApiError(
				"PROMOTION_LOSS_BLOCKED",
				"The recommended price is below cost; loss-making promotions are blocked (GRW-05)",
				422,
			);
		}
		const action = this.core.createAction(
			tenantId,
			{
				kind: "price.change",
				source: "pricing",
				title: `Change price ${input.sku} → ${recommendedPrice} VND`,
				titleKey: "mer.system.growth.changePrice",
				titleParams: { v0: input.sku, v1: recommendedPrice },
				explanation: simulation.explanation.join("; "),
				payload: {
					sku: input.sku,
					currentPrice: input.currentPrice,
					newPrice: recommendedPrice,
					simulationId: simulation.id,
				},
				confidence: 0.75,
			},
			options,
		);
		return { simulation, action };
	}

	/**
	 * Automatic price/promotion suggestion (GRW-UP26): the discount
	 * tier follows stock cover (over 90 days → 15%, over 60 → 10%,
	 * over 30 → 5%, otherwise keep the price), and the candidate
	 * price never drops below cost + 5% margin floor. A worthwhile
	 * change is drafted as a pending price.change action for human
	 * approval — the price itself is never changed automatically.
	 */
	autoPricingRecommendation(
		tenantId: string,
		input: {
			sku: string;
			currentPrice: number;
			costPrice: number;
			availableStock?: number;
			monthlyVolume?: number;
			elasticity?: number;
		},
		options: GrowthCallOptions = {},
	) {
		const validator = new FieldValidator();
		let sku = "";
		let currentPrice = 0;
		let costPrice = 0;
		validator
			.check(() => {
				sku = assertNonEmptyString(input.sku, "sku");
			})
			.check(() => {
				currentPrice = assertNumber(
					input.currentPrice,
					"currentPrice",
					{ integer: true, min: 1 },
				);
			})
			.check(() => {
				costPrice = assertNumber(input.costPrice, "costPrice", {
					integer: true,
					min: 0,
				});
			})
			.check(() => {
				if (input.availableStock !== undefined) {
					assertNumber(input.availableStock, "availableStock", {
						integer: true,
						min: 0,
					});
				}
			})
			.check(() => {
				if (input.monthlyVolume !== undefined) {
					assertNumber(input.monthlyVolume, "monthlyVolume", {
						min: 0,
					});
				}
			});
		validator.throwIfInvalid();
		const availableStock =
			input.availableStock ??
			this.core
				.collectBalances(tenantId)
				.filter((balance) => balance.sku === sku)
				.reduce((sum, balance) => sum + balance.available, 0);
		const monthlyVolume =
			input.monthlyVolume ??
			Math.round(this.monthlyVolumeFor(tenantId, sku));
		const coverDays =
			monthlyVolume > 0
				? Math.round((availableStock / (monthlyVolume / 30)) * 10) / 10
				: null;
		const discountPercent =
			coverDays === null
				? 0
				: coverDays > 90
					? 15
					: coverDays > 60
						? 10
						: coverDays > 30
							? 5
							: 0;
		const floorPrice = Math.ceil(costPrice * 1.05);
		const candidatePrice = Math.max(
			floorPrice,
			Math.round(currentPrice * (1 - discountPercent / 100)),
		);
		if (discountPercent === 0 || candidatePrice >= currentPrice) {
			return {
				sku,
				availableStock,
				monthlyVolume,
				coverDays,
				discountPercent: 0,
				simulation: null,
				action: null,
				reason:
					coverDays === null
						? "No sales data to compute stock days; price unchanged."
						: `Stock covers ${coverDays} days of sales; no discount needed yet; price unchanged.`,
			};
		}
		const simulation = this.simulatePricing(
			tenantId,
			{
				sku,
				currentPrice,
				costPrice,
				candidatePrice,
				elasticity: input.elasticity,
				monthlyVolume,
			},
			options,
		);
		if (simulation.lossBlocked) {
			this.core.audit(
				tenantId,
				options,
				"growth.pricing-recommended",
				simulation.id,
				{
					...this.core.auditSnapshot(simulation),
					reasonCode: "PROMOTION_LOSS_BLOCKED",
				},
				{
					sku: simulation.sku,
					currentPrice: simulation.currentPrice,
					costPrice: simulation.costPrice,
				},
				"denied",
			);
			throw new ApiError(
				"PROMOTION_LOSS_BLOCKED",
				"The automatic price would be below cost; loss-making promotions are blocked (GRW-05)",
				422,
			);
		}
		const effectiveDiscountPercent = Number(
			(((currentPrice - candidatePrice) / currentPrice) * 100).toFixed(2),
		);
		const action = this.core.createAction(
			tenantId,
			{
				kind: "price.change",
				source: "pricing",
				title: `Automatic discount ${sku} → ${candidatePrice} VND (-${effectiveDiscountPercent}%)`,
				titleKey: "mer.system.growth.automaticDiscount",
				titleParams: {
					v0: sku,
					v1: candidatePrice,
					v2: effectiveDiscountPercent,
				},
				explanation:
					`Inventory ${availableStock} units ≈ ${coverDays} days of stock; ` +
					`discount ${discountPercent}% per stock tier; the cost+5% floor is ${floorPrice} VND. ` +
					simulation.explanation.join("; "),
				payload: {
					sku,
					currentPrice,
					newPrice: candidatePrice,
					simulationId: simulation.id,
					auto: true,
					coverDays,
					discountPercent: effectiveDiscountPercent,
				},
				confidence: 0.75,
			},
			options,
		);
		return {
			sku,
			availableStock,
			monthlyVolume,
			coverDays,
			discountPercent: effectiveDiscountPercent,
			simulation,
			action,
			reason: `Inventory ${coverDays} days of stock: suggested discount of ${effectiveDiscountPercent}% pending approval; price not changed yet.`,
			reasonKey: "mer.system.growth.discountReason",
			reasonParams: { v0: coverDays, v1: effectiveDiscountPercent },
		};
	}

	// ── GRW-06: offline-first POS sync ──────────────────────────────────

	/**
	 * Syncs one offline batch. Re-syncing the same clientTxId is a
	 * no-op (idempotent — revenue is never double-counted); a sale
	 * that oversells live stock becomes an open conflict for a human
	 * instead of being silently accepted or dropped.
	 */
	syncOfflineBatch(
		tenantId: string,
		input: { deviceId: string; transactions: OfflineTransactionInput[] },
		options: GrowthCallOptions = {},
	): OfflineSyncBatch {
		if (!Array.isArray(input.transactions)) {
			throw new ApiError(
				"INVALID_BATCH",
				"transactions must be an array",
				400,
			);
		}
		const balances = this.core.collectBalances(tenantId);
		const availableByKey = new Map<string, number>();
		for (const balance of balances) {
			availableByKey.set(
				`${balance.warehouseId}:${balance.sku}`,
				balance.available,
			);
		}
		const batch: OfflineSyncBatch = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			deviceId: assertNonEmptyString(input.deviceId, "deviceId"),
			acceptedTxIds: [],
			duplicateTxIds: [],
			conflictIds: [],
			acceptedTotal: 0,
			createdAt: Date.now(),
		};
		for (const tx of input.transactions) {
			if (this.store.hasSeenOfflineTx(tenantId, tx.clientTxId)) {
				batch.duplicateTxIds.push(tx.clientTxId);
				continue;
			}
			const computedTotal = tx.lines.reduce(
				(sum, line) => sum + line.quantity * line.unitPrice,
				0,
			);
			let conflictReason: string | undefined;
			if (computedTotal !== tx.total) {
				conflictReason = `Declared total ${tx.total} does not match the lines total ${computedTotal}`;
			} else {
				for (const line of tx.lines) {
					const key = `${tx.warehouseId}:${line.sku}`;
					const available = availableByKey.get(key) ?? 0;
					if (line.quantity > available) {
						conflictReason = `Oversell: ${line.sku} needs ${line.quantity} but only ${available} available at ${tx.warehouseId}`;
						break;
					}
				}
			}
			this.store.rememberOfflineTx(tenantId, tx.clientTxId);
			if (conflictReason) {
				const conflict: OfflineConflict = {
					id: randomUUID(),
					tenantId: tenantKey(tenantId),
					batchId: batch.id,
					transaction: tx,
					reason: conflictReason,
					status: "open",
					createdAt: Date.now(),
				};
				this.store.insertOfflineConflict(conflict);
				batch.conflictIds.push(conflict.id);
				continue;
			}
			for (const line of tx.lines) {
				const key = `${tx.warehouseId}:${line.sku}`;
				availableByKey.set(
					key,
					(availableByKey.get(key) ?? 0) - line.quantity,
				);
			}
			batch.acceptedTxIds.push(tx.clientTxId);
			batch.acceptedTotal += tx.total;
		}
		this.store.insertOfflineBatch(batch);
		this.core.audit(
			tenantId,
			options,
			"growth.offline-batch-synced",
			batch.id,
			{
				...this.core.auditSnapshot(batch),
				accepted: batch.acceptedTxIds.length,
				duplicates: batch.duplicateTxIds.length,
				conflicts: batch.conflictIds.length,
			},
			{
				deviceId: input.deviceId,
				transactionCount: input.transactions.length,
				declaredTotal: input.transactions.reduce(
					(sum, tx) => sum + tx.total,
					0,
				),
			},
		);
		return batch;
	}

	listOfflineBatches(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<OfflineSyncBatch> {
		const query = parsePageQuery(pageInput ?? {});
		const all = this.store
			.listOfflineBatches(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			all.slice(start, start + query.pageSize),
			all.length,
			query,
		);
	}

	listOfflineConflicts(
		tenantId: string,
		filter: { status?: string } = {},
	): OfflineConflict[] {
		return this.store
			.listOfflineConflicts(tenantId)
			.filter(
				(c) =>
					filter.status === undefined || c.status === filter.status,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	resolveOfflineConflict(
		tenantId: string,
		conflictId: string,
		input: { resolution: "accept" | "discard" },
		options: GrowthCallOptions = {},
	): OfflineConflict {
		const conflict = this.store.findOfflineConflict(tenantId, conflictId);
		if (!conflict) {
			throw new ApiError(
				"OFFLINE_CONFLICT_NOT_FOUND",
				"Offline conflict not found",
				404,
			);
		}
		if (conflict.status !== "open") {
			this.core.audit(
				tenantId,
				options,
				"growth.offline-conflict-resolved",
				conflict.id,
				{
					resolution: input.resolution,
					reasonCode: "CONFLICT_ALREADY_RESOLVED",
				},
				this.core.auditSnapshot(conflict),
				"denied",
			);
			throw new ApiError(
				"CONFLICT_ALREADY_RESOLVED",
				`Conflict is already ${conflict.status}`,
				409,
			);
		}
		const resolved: OfflineConflict = {
			...conflict,
			status: input.resolution === "accept" ? "accepted" : "discarded",
			resolvedBy: options.actorId,
			resolvedAt: Date.now(),
		};
		this.store.updateOfflineConflict(resolved);
		this.core.audit(
			tenantId,
			options,
			"growth.offline-conflict-resolved",
			conflict.id,
			{
				...this.core.auditSnapshot(resolved),
				resolution: input.resolution,
			},
			this.core.auditSnapshot(conflict),
		);
		return resolved;
	}

	// ── GRW-07: transfers + route planning ──────────────────────────────

	/**
	 * Computes inter-branch transfer recommendations from live
	 * balances + sales velocity and drafts each as a pending action.
	 * A recommendation only exists when the avoided purchase beats
	 * the transfer cost.
	 */
	recommendTransfers(
		tenantId: string,
		input: {
			windowDays?: number;
			surplusCoverDays?: number;
			transferCostPerUnit?: number;
		} = {},
		options: GrowthCallOptions = {},
	): TransferRecommendation[] {
		const windowDays = input.windowDays ?? getNumberSetting(tenantId, "growth.transferWindowDays", 28);
		const surplusCoverDays = input.surplusCoverDays ?? getNumberSetting(tenantId, "growth.surplusCoverDays", 45);
		const transferCostPerUnit =
			input.transferCostPerUnit ??
			getNumberSetting(tenantId, "growth.transferCostPerUnitVnd", DEFAULT_TRANSFER_COST_PER_UNIT);
		const balances = this.core.collectBalances(tenantId);
		const velocity = this.core.salesVelocity(tenantId, windowDays);
		const bySku = new Map<string, typeof balances>();
		for (const balance of balances) {
			const list = bySku.get(balance.sku) ?? [];
			list.push(balance);
			bySku.set(balance.sku, list);
		}
		const created: TransferRecommendation[] = [];
		for (const [sku, rows] of bySku.entries()) {
			if (rows.length < 2) continue;
			const enriched = rows.map((row) => {
				const daily = velocity.get(`${row.warehouseId}:${sku}`) ?? 0;
				return {
					row,
					daily,
					cover:
						daily > 0
							? row.available / daily
							: Number.POSITIVE_INFINITY,
				};
			});
			const sources = enriched
				.filter((e) => e.cover > surplusCoverDays && e.daily >= 0)
				.sort((a, b) => b.row.available - a.row.available);
			const targets = enriched
				.filter((e) => e.daily > 0 && e.cover < 14)
				.sort((a, b) => a.cover - b.cover);
			for (const target of targets) {
				const source = sources.find(
					(s) => s.row.warehouseId !== target.row.warehouseId,
				);
				if (!source) continue;
				const targetNeed = Math.ceil(
					target.daily * 21 - target.row.available,
				);
				const sourceExcess = Math.floor(
					source.row.available - source.daily * surplusCoverDays,
				);
				const quantity = Math.min(
					targetNeed,
					Math.max(sourceExcess, 0),
				);
				if (quantity <= 0) continue;
				const purchase = this.core.purchaseContext(tenantId, sku);
				const unitCost = purchase.lastUnitCost ?? 0;
				const estimatedSaving =
					quantity * unitCost - quantity * transferCostPerUnit;
				if (estimatedSaving <= 0) continue;
				const rec: TransferRecommendation = {
					id: randomUUID(),
					tenantId: tenantKey(tenantId),
					sku,
					fromWarehouseId: source.row.warehouseId,
					toWarehouseId: target.row.warehouseId,
					quantity,
					sourceCoverAfterDays:
						source.daily > 0
							? Number(
									(
										(source.row.available - quantity) /
										source.daily
									).toFixed(2),
								)
							: 0,
					targetCoverAfterDays: Number(
						(
							(target.row.available + quantity) /
							target.daily
						).toFixed(2),
					),
					estimatedSaving,
					createdAt: Date.now(),
				};
				const action = this.core.createAction(
					tenantId,
					{
						kind: "stock.transfer",
						source: "transfer",
						title: `Move ${quantity} × ${sku} from ${rec.fromWarehouseId} sang ${rec.toWarehouseId}`,
						titleKey: "mer.system.growth.moveStock",
						titleParams: {
							v0: quantity,
							v1: sku,
							v2: rec.fromWarehouseId,
							v3: rec.toWarehouseId,
						},
						explanation: `The source warehouse has enough stock for ${source.cover === Number.POSITIVE_INFINITY ? "a very long time (no sales)" : `${source.cover.toFixed(1)} days`}, the destination warehouse has only ${target.cover.toFixed(1)} days; estimated saving ${estimatedSaving} VND versus importing new stock.`,
						payload: {
							sku,
							fromWarehouseId: rec.fromWarehouseId,
							toWarehouseId: rec.toWarehouseId,
							quantity,
							recommendationId: rec.id,
						},
						confidence: 0.8,
					},
					options,
				);
				const withAction = { ...rec, actionId: action.id };
				this.store.insertTransferRecommendation(withAction);
				this.core.audit(
					tenantId,
					options,
					"growth.transfer-recommended",
					withAction.id,
					this.core.auditSnapshot(withAction),
					{
						sku,
						sourceWarehouseId: source.row.warehouseId,
						sourceAvailable: source.row.available,
						targetWarehouseId: target.row.warehouseId,
						targetAvailable: target.row.available,
						windowDays,
						surplusCoverDays,
						transferCostPerUnit,
					},
				);
				created.push(withAction);
				// The moved quantity is spoken for: shrink the source.
				source.row = {
					...source.row,
					available: source.row.available - quantity,
				};
			}
		}
		return created;
	}

	/**
	 * Plans a delivery route by nearest neighbour over the tenant's
	 * own zone distance matrix, and prices both the optimised order
	 * and the submitted order so the saving is explicit.
	 */
	planRoute(
		tenantId: string,
		input: {
			depotZone: string;
			stops: RouteStopInput[];
			zoneDistances: {
				from: string;
				to: string;
				km: number;
				minutes: number;
			}[];
			vehicleCapacity?: number;
			costPerKm?: number;
		},
		options: GrowthCallOptions = {},
	): RoutePlan {
		if (!Array.isArray(input.stops) || input.stops.length === 0) {
			throw new ApiError(
				"INVALID_ROUTE",
				"stops must be a non-empty array",
				400,
			);
		}
		const costPerKm =
			input.costPerKm ??
			getNumberSetting(tenantId, "growth.costPerKmVnd", DEFAULT_COST_PER_KM);
		const distance = new Map<string, { km: number; minutes: number }>();
		for (const leg of input.zoneDistances) {
			distance.set(`${leg.from}->${leg.to}`, {
				km: leg.km,
				minutes: leg.minutes,
			});
			distance.set(`${leg.to}->${leg.from}`, {
				km: leg.km,
				minutes: leg.minutes,
			});
		}
		const legBetween = (fromZone: string, toZone: string) => {
			if (fromZone === toZone) return { km: 0, minutes: 0 };
			const found = distance.get(`${fromZone}->${toZone}`);
			if (!found) {
				throw new ApiError(
					"ROUTE_DISTANCE_MISSING",
					`No distance supplied between zones ${fromZone} and ${toZone}`,
					422,
				);
			}
			return found;
		};
		const priceOrder = (stops: RouteStopInput[]) => {
			let km = 0;
			let minutes = 0;
			let zone = input.depotZone;
			const legs: RoutePlan["legs"] = [];
			let previousId = "depot";
			for (const stop of stops) {
				const leg = legBetween(zone, stop.zone);
				km += leg.km;
				minutes += leg.minutes;
				legs.push({
					fromStopId: previousId,
					toStopId: stop.id,
					km: leg.km,
					minutes: leg.minutes,
				});
				zone = stop.zone;
				previousId = stop.id;
			}
			return { km, minutes, legs };
		};
		const baseline = priceOrder(input.stops);
		const remaining = [...input.stops];
		const ordered: RouteStopInput[] = [];
		let currentZone = input.depotZone;
		while (remaining.length > 0) {
			let bestIndex = 0;
			let bestKm = Number.POSITIVE_INFINITY;
			remaining.forEach((stop, index) => {
				const leg = legBetween(currentZone, stop.zone);
				if (leg.km < bestKm) {
					bestKm = leg.km;
					bestIndex = index;
				}
			});
			const [next] = remaining.splice(bestIndex, 1);
			ordered.push(next!);
			currentZone = next!.zone;
		}
		const optimised = priceOrder(ordered);
		const totalWeight = input.stops.reduce(
			(sum, stop) => sum + (stop.weight ?? 0),
			0,
		);
		const plan: RoutePlan = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			orderedStopIds: ordered.map((s) => s.id),
			legs: optimised.legs,
			totalKm: optimised.km,
			totalMinutes: optimised.minutes,
			totalCost: Math.round(optimised.km * costPerKm),
			baselineCost: Math.round(baseline.km * costPerKm),
			estimatedSaving: Math.round(
				(baseline.km - optimised.km) * costPerKm,
			),
			totalWeight,
			vehicleCapacity: input.vehicleCapacity,
			overCapacity:
				input.vehicleCapacity !== undefined &&
				totalWeight > input.vehicleCapacity,
			createdAt: Date.now(),
		};
		this.store.insertRoutePlan(plan);
		this.core.audit(
			tenantId,
			options,
			"growth.route-planned",
			plan.id,
			{
				...this.core.auditSnapshot(plan),
				stopCount: plan.orderedStopIds.length,
			},
			{
				depotZone: input.depotZone,
				stopIds: input.stops.map((stop) => stop.id),
				baselineKm: baseline.km,
				baselineMinutes: baseline.minutes,
				totalWeight,
			},
		);
		return plan;
	}

	// ── GRW-08: accounting–tax automation ───────────────────────────────

	/**
	 * Reconciles bank statement lines against journal entries (read
	 * through the accounting service): a line matches an entry when
	 * the amount is equal and either the reference matches or the
	 * dates are within 3 days. Unmatched money movements are drafted
	 * as suggested postings — they never post by themselves.
	 */
	runReconciliation(
		tenantId: string,
		input: { statementLines: BankStatementLineInput[] },
		options: GrowthCallOptions = {},
	): ReconciliationRun {
		if (!this.deps.accounting) {
			this.core.audit(
				tenantId,
				options,
				"growth.reconciliation-run",
				"",
				{
					lineCount: Array.isArray(input.statementLines)
						? input.statementLines.length
						: 0,
					reasonCode: "HOST_UNAVAILABLE",
				},
				undefined,
				"denied",
			);
			throw new ApiError(
				"HOST_UNAVAILABLE",
				"accounting service is not wired",
				503,
			);
		}
		if (!Array.isArray(input.statementLines)) {
			throw new ApiError(
				"INVALID_STATEMENT",
				"statementLines must be an array",
				400,
			);
		}
		const entries: {
			id: string;
			totalDebit: number;
			date: number;
			memo: string;
		}[] = [];
		let page = 1;
		for (;;) {
			const result = this.deps.accounting.listEntries(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			for (const entry of result.items) {
				entries.push({
					id: entry.id,
					totalDebit: entry.totalDebit,
					date: entry.date,
					memo: entry.memo,
				});
			}
			if (entries.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		const usedEntries = new Set<string>();
		const run: ReconciliationRun = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			matches: [],
			unmatchedStatementIndexes: [],
			suggestionActionIds: [],
			matchRate: 0,
			createdAt: Date.now(),
		};
		input.statementLines.forEach((line, index) => {
			const amount = Math.abs(line.amount);
			const match = entries.find((entry) => {
				if (usedEntries.has(entry.id)) return false;
				if (entry.totalDebit !== amount) return false;
				if (line.reference && entry.memo.includes(line.reference))
					return true;
				return Math.abs(entry.date - line.date) <= 3 * DAY_MS;
			});
			if (match) {
				usedEntries.add(match.id);
				run.matches.push({
					statementIndex: index,
					journalEntryId: match.id,
					amount,
				});
				return;
			}
			run.unmatchedStatementIndexes.push(index);
			const moneyIn = line.amount >= 0;
			const action = this.core.createAction(
				tenantId,
				{
					kind: "journal.post",
					source: "reconciliation",
					title: moneyIn
						? `Suggested receipt posting of ${amount} VND from the statement`
						: `Suggested expense posting of ${amount} VND from the statement`,
					titleKey: moneyIn
						? "mer.system.growth.suggestedReceiptPosting"
						: "mer.system.growth.suggestedExpensePosting",
					titleParams: { v0: amount },
					explanation: `Statement line ${index + 1} (${line.description ?? line.reference ?? "no description"}) does not match any journal entry yet; suggested per MER default mapping, the approver can edit before posting.`,
					payload: {
						memo: `Bank statement line ${index + 1}: ${line.description ?? ""}`.trim(),
						lines: moneyIn
							? [
									{
										accountCode: "112",
										debit: amount,
										credit: 0,
									},
									{
										accountCode: "131",
										debit: 0,
										credit: amount,
									},
								]
							: [
									{
										accountCode: "331",
										debit: amount,
										credit: 0,
									},
									{
										accountCode: "112",
										debit: 0,
										credit: amount,
									},
								],
						statementIndex: index,
					},
					confidence: 0.7,
				},
				options,
			);
			run.suggestionActionIds.push(action.id);
		});
		run.matchRate =
			input.statementLines.length === 0
				? 0
				: Number(
						(
							run.matches.length / input.statementLines.length
						).toFixed(4),
					);
		this.store.insertReconciliationRun(run);
		this.core.audit(
			tenantId,
			options,
			"growth.reconciliation-run",
			run.id,
			{
				...this.core.auditSnapshot(run),
				lineCount: input.statementLines.length,
			},
			{
				lineCount: input.statementLines.length,
				totalAbsoluteAmount: input.statementLines.reduce(
					(sum, line) => sum + Math.abs(line.amount),
					0,
				),
				journalEntryCount: entries.length,
			},
		);
		return run;
	}

	listReconciliationRuns(tenantId: string): ReconciliationRun[] {
		return this.store
			.listReconciliationRuns(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/**
	 * Checks one input invoice: the accounting module's ACC-EINVOICE
	 * validation plus MER's VAT arithmetic check (declared VAT must
	 * equal net × rate within 1%). Discrepancies become tax alerts
	 * traceable to the source document.
	 */
	checkTaxInvoice(
		tenantId: string,
		input: {
			invoiceNumber: string;
			supplierTaxCode: string;
			supplierName?: string;
			totalAmount: number;
			vatAmount: number;
			vatRate: number;
		},
		options: GrowthCallOptions = {},
	): { alerts: TaxAlert[]; valid: boolean } {
		if (!this.deps.accounting) {
			this.core.audit(
				tenantId,
				options,
				"growth.tax-alert",
				"",
				{
					invoiceNumber: input.invoiceNumber,
					supplierTaxCodeLast4: input.supplierTaxCode?.slice(-4),
					reasonCode: "HOST_UNAVAILABLE",
				},
				undefined,
				"denied",
			);
			throw new ApiError(
				"HOST_UNAVAILABLE",
				"accounting service is not wired",
				503,
			);
		}
		const alerts: TaxAlert[] = [];
		const validation = this.deps.accounting.validateInputInvoice(tenantId, {
			invoiceNumber: input.invoiceNumber,
			supplierTaxCode: input.supplierTaxCode,
			supplierName: input.supplierName,
			totalAmount: input.totalAmount,
		});
		if (!validation.valid) {
			alerts.push({
				id: randomUUID(),
				tenantId: tenantKey(tenantId),
				kind: "invoice-invalid",
				invoiceNumber: input.invoiceNumber,
				detail: validation.issues.map((i) => i.message).join("; "),
				discrepancyAmount: 0,
				createdAt: Date.now(),
			});
		}
		const net = input.totalAmount - input.vatAmount;
		const expectedVat = Math.round(net * input.vatRate);
		const discrepancy = Math.abs(expectedVat - input.vatAmount);
		const tolerance = Math.max(1000, Math.round(expectedVat * 0.01));
		if (discrepancy > tolerance) {
			alerts.push({
				id: randomUUID(),
				tenantId: tenantKey(tenantId),
				kind: "vat-mismatch",
				invoiceNumber: input.invoiceNumber,
				detail: `Declared VAT ${input.vatAmount} differs from net ${net} × rate ${input.vatRate} = ${expectedVat} by ${discrepancy} VND`,
				detailKey: "mer.system.growth.taxVatMismatch",
				detailParams: {
					v0: input.vatAmount,
					v1: net,
					v2: input.vatRate,
					v3: expectedVat,
					v4: discrepancy,
				},
				discrepancyAmount: discrepancy,
				createdAt: Date.now(),
			});
		}
		for (const alert of alerts) this.store.insertTaxAlert(alert);
		if (alerts.length === 0) {
			this.core.audit(
				tenantId,
				options,
				"growth.tax-checked",
				input.invoiceNumber,
				{
					invoiceNumber: input.invoiceNumber,
					supplierTaxCodeLast4: input.supplierTaxCode?.slice(-4),
					totalAmount: input.totalAmount,
					vatAmount: input.vatAmount,
					vatRate: input.vatRate,
					valid: true,
				},
				{
					invoiceNumber: input.invoiceNumber,
					supplierTaxCodeLast4: input.supplierTaxCode?.slice(-4),
					totalAmount: input.totalAmount,
					vatAmount: input.vatAmount,
					vatRate: input.vatRate,
				},
			);
		}
		if (alerts.length > 0) {
			this.core.audit(
				tenantId,
				options,
				"growth.tax-alert",
				alerts[0]!.id,
				{
					invoiceNumber: input.invoiceNumber,
					supplierTaxCodeLast4: input.supplierTaxCode?.slice(-4),
					totalAmount: input.totalAmount,
					vatAmount: input.vatAmount,
					vatRate: input.vatRate,
					alertCount: alerts.length,
					alerts: alerts.map((alert) =>
						this.core.auditSnapshot(alert),
					),
				},
				{
					invoiceNumber: input.invoiceNumber,
					supplierTaxCodeLast4: input.supplierTaxCode?.slice(-4),
					totalAmount: input.totalAmount,
					vatAmount: input.vatAmount,
					vatRate: input.vatRate,
				},
				"denied",
			);
		}
		return { alerts, valid: alerts.length === 0 };
	}

	listTaxAlerts(tenantId: string): TaxAlert[] {
		return this.store
			.listTaxAlerts(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── GRW-10: partner marketplace ─────────────────────────────────────

	registerPartnerApp(
		tenantId: string,
		input: {
			name: string;
			description?: string;
			webhookUrl?: string;
			scopes: string[];
		},
		options: GrowthCallOptions = {},
	): PartnerApp {
		if (!Array.isArray(input.scopes) || input.scopes.length === 0) {
			throw new ApiError(
				"INVALID_SCOPES",
				"scopes must be a non-empty array",
				400,
			);
		}
		const app: PartnerApp = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			name: assertNonEmptyString(input.name, "name"),
			description: input.description,
			webhookUrl: input.webhookUrl,
			scopes: input.scopes,
			status: "pending",
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.insertPartnerApp(app);
		this.core.audit(
			tenantId,
			options,
			"growth.partner-registered",
			app.id,
			{
				...this.core.auditSnapshot(app),
				hasWebhookUrl: Boolean(app.webhookUrl),
			},
		);
		return app;
	}

	listPartnerApps(tenantId: string): PartnerApp[] {
		return this.store.listPartnerApps(tenantId);
	}

	private getPartnerApp(tenantId: string, appId: string): PartnerApp {
		const app = this.store.findPartnerApp(tenantId, appId);
		if (!app) {
			throw new ApiError(
				"PARTNER_APP_NOT_FOUND",
				"Partner app not found",
				404,
			);
		}
		return app;
	}

	reviewPartnerApp(
		tenantId: string,
		appId: string,
		input: { decision: "approve" | "reject" },
		options: GrowthCallOptions = {},
	): PartnerApp {
		const app = this.getPartnerApp(tenantId, appId);
		if (app.status !== "pending") {
			this.core.audit(
				tenantId,
				options,
				"growth.partner-reviewed",
				app.id,
				{
					decision: input.decision,
					reasonCode: "PARTNER_APP_NOT_PENDING",
				},
				this.core.auditSnapshot(app),
				"denied",
			);
			throw new ApiError(
				"PARTNER_APP_NOT_PENDING",
				`Partner app is ${app.status} and cannot be reviewed`,
				409,
			);
		}
		const reviewed: PartnerApp = {
			...app,
			status: input.decision === "approve" ? "active" : "rejected",
			updatedAt: Date.now(),
		};
		this.store.updatePartnerApp(reviewed);
		this.core.audit(
			tenantId,
			options,
			"growth.partner-reviewed",
			app.id,
			{ ...this.core.auditSnapshot(reviewed), decision: input.decision },
			this.core.auditSnapshot(app),
		);
		return reviewed;
	}

	/** Issues an API key: the plain key is returned exactly once. */
	issuePartnerKey(
		tenantId: string,
		appId: string,
		options: GrowthCallOptions = {},
	): { keyId: string; apiKey: string; keyPrefix: string } {
		const app = this.getPartnerApp(tenantId, appId);
		if (app.status !== "active") {
			this.core.audit(
				tenantId,
				options,
				"growth.partner-key-issued",
				app.id,
				{ appId: app.id, reasonCode: "PARTNER_APP_NOT_ACTIVE" },
				this.core.auditSnapshot(app),
				"denied",
			);
			throw new ApiError(
				"PARTNER_APP_NOT_ACTIVE",
				`Partner app is ${app.status}; keys can only be issued to active apps`,
				409,
			);
		}
		const apiKey = `mer_live_${randomBytes(24).toString("hex")}`;
		const key = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			appId: app.id,
			keyHash: createHash("sha256").update(apiKey).digest("hex"),
			keyPrefix: apiKey.slice(0, 13),
			revoked: false,
			createdAt: Date.now(),
		};
		this.store.insertPartnerKey(key);
		this.core.audit(
			tenantId,
			options,
			"growth.partner-key-issued",
			key.id,
			this.core.auditSnapshot(key),
			this.core.auditSnapshot(app),
		);
		return { keyId: key.id, apiKey, keyPrefix: key.keyPrefix };
	}

	revokePartnerApp(
		tenantId: string,
		appId: string,
		options: GrowthCallOptions = {},
	): PartnerApp {
		const app = this.getPartnerApp(tenantId, appId);
		const revoked: PartnerApp = {
			...app,
			status: "revoked",
			updatedAt: Date.now(),
		};
		const revokedKeyIds = this.store
			.listPartnerKeys(tenantId)
			.filter((k) => k.appId === appId && !k.revoked)
			.map((k) => k.id);
		this.store.updatePartnerApp(revoked);
		for (const key of this.store
			.listPartnerKeys(tenantId)
			.filter((k) => k.appId === appId && !k.revoked)) {
			this.store.updatePartnerKey({ ...key, revoked: true });
		}
		this.core.audit(
			tenantId,
			options,
			"growth.partner-revoked",
			app.id,
			{ ...this.core.auditSnapshot(revoked), revokedKeyIds },
			{ ...this.core.auditSnapshot(app), activeKeyIds: revokedKeyIds },
		);
		return revoked;
	}

	/**
	 * The gateway check a partner call passes through: the key must
	 * exist, be unrevoked, belong to an active app, and the requested
	 * scope must be inside the tenant's grant. Every attempt — allowed
	 * or not — is written to the access log.
	 */
	checkPartnerAccess(
		tenantId: string,
		input: { apiKey: string; scope: string },
		options: GrowthCallOptions = {},
	): {
		allowed: boolean;
		appId?: string;
		reason?: string;
	} & PartnerAccessLog {
		const keyHash = createHash("sha256")
			.update(typeof input?.apiKey === "string" ? input.apiKey : "")
			.digest("hex");
		const key = this.store.findPartnerKeyByHash(tenantId, keyHash);
		let allowed = false;
		let reason: string | undefined;
		let appId = key?.appId ?? "";
		if (!key) reason = "unknown key";
		else if (key.revoked) reason = "key revoked";
		else {
			const app = this.store.findPartnerApp(tenantId, key.appId);
			if (!app || app.status !== "active") reason = "app not active";
			else if (!app.scopes.includes(input?.scope))
				reason = "scope not granted";
			else allowed = true;
		}
		const log: PartnerAccessLog = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			appId,
			scope: input.scope,
			allowed,
			createdAt: Date.now(),
		};
		this.store.insertAccessLog(log);
		this.core.audit(
			tenantId,
			options,
			"growth.partner-access-checked",
			log.id,
			{
				appId,
				scope: input.scope,
				allowed,
				reason,
				keyPrefix: key?.keyPrefix,
			},
			key
				? {
						appId: key.appId,
						keyPrefix: key.keyPrefix,
						revoked: key.revoked,
					}
				: { keyKnown: false },
			allowed ? "allowed" : "denied",
		);
		return { ...log, allowed, reason };
	}

	listPartnerAccessLogs(tenantId: string): PartnerAccessLog[] {
		return this.store
			.listAccessLogs(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── GRW-11: anonymised benchmarks ───────────────────────────────────

	optInBenchmark(
		tenantId: string,
		input: { industry: string; sizeBand: string },
		options: GrowthCallOptions = {},
	): { industry: string; sizeBand: string } {
		const previousOptIn = this.store.getBenchmarkOptIn(tenantId);
		const optIn = {
			tenantId: tenantKey(tenantId),
			industry: assertNonEmptyString(input.industry, "industry"),
			sizeBand: assertNonEmptyString(input.sizeBand, "sizeBand"),
			optedInAt: Date.now(),
		};
		this.store.setBenchmarkOptIn(optIn);
		this.core.audit(
			tenantId,
			options,
			"growth.benchmark-opt-in",
			optIn.tenantId,
			this.core.auditSnapshot(optIn),
			previousOptIn ? this.core.auditSnapshot(previousOptIn) : undefined,
		);
		return { industry: optIn.industry, sizeBand: optIn.sizeBand };
	}

	optOutBenchmark(
		tenantId: string,
		options: GrowthCallOptions = {},
	): { optedOut: boolean } {
		const previousOptIn = this.store.getBenchmarkOptIn(tenantId);
		this.store.deleteBenchmarkOptIn(tenantId);
		this.core.audit(
			tenantId,
			options,
			"growth.benchmark-opt-out",
			tenantKey(tenantId),
			{ optedOut: true },
			previousOptIn ? this.core.auditSnapshot(previousOptIn) : undefined,
		);
		return { optedOut: true };
	}

	submitBenchmarkSnapshot(
		tenantId: string,
		input: {
			period: string;
			revenue: number;
			grossMarginPct: number;
			inventoryTurnover: number;
		},
		options: GrowthCallOptions = {},
	): { stored: boolean } {
		if (!/^\d{4}-\d{2}$/.test(input.period)) {
			throw new ApiError("INVALID_PERIOD", "period must be YYYY-MM", 400);
		}
		const optIn = this.store.getBenchmarkOptIn(tenantId);
		if (!optIn) {
			this.core.audit(
				tenantId,
				options,
				"growth.benchmark-snapshot-submitted",
				input.period,
				{ period: input.period, reasonCode: "BENCHMARK_NOT_OPTED_IN" },
				{ optedIn: false },
				"denied",
			);
			throw new ApiError(
				"BENCHMARK_NOT_OPTED_IN",
				"Tenant has not opted into benchmarks; its data is never used (GRW-11)",
				409,
			);
		}
		const snapshot = {
			tenantId: tenantKey(tenantId),
			period: input.period,
			revenue: assertMoney(input.revenue, "revenue"),
			// Finite-range asserts: one tenant submitting Infinity or
			// a string must not poison the shared cohort aggregate.
			grossMarginPct: assertNumber(
				input.grossMarginPct,
				"grossMarginPct",
				{
					min: -1000,
					max: 1000,
				},
			),
			inventoryTurnover: assertNumber(
				input.inventoryTurnover,
				"inventoryTurnover",
				{ min: 0, max: 100000 },
			),
			createdAt: Date.now(),
		};
		this.store.insertBenchmarkSnapshot(snapshot);
		this.core.audit(
			tenantId,
			options,
			"growth.benchmark-snapshot-submitted",
			input.period,
			this.core.auditSnapshot(snapshot),
			this.core.auditSnapshot(optIn),
		);
		return { stored: true };
	}

	/**
	 * Builds the anonymised report for the caller's cohort. Refuses
	 * below BENCHMARK_MIN_COHORT opted-in tenants with a snapshot —
	 * an aggregate over too few tenants would leak individual data.
	 * The output carries no tenant identifiers.
	 */
	benchmarkReport(
		tenantId: string,
		period: string,
		options: GrowthCallOptions = {},
	): BenchmarkReport {
		const own = this.store.getBenchmarkOptIn(tenantId);
		if (!own) {
			this.core.audit(
				tenantId,
				options,
				"growth.benchmark-report-read",
				period,
				{ period, reasonCode: "BENCHMARK_NOT_OPTED_IN" },
				{ optedIn: false },
				"denied",
			);
			throw new ApiError(
				"BENCHMARK_NOT_OPTED_IN",
				"Tenant has not opted into benchmarks (GRW-11)",
				409,
			);
		}
		const cohortTenantIds = new Set(
			this.store
				.listBenchmarkOptIns()
				.filter(
					(o) =>
						o.industry === own.industry &&
						o.sizeBand === own.sizeBand,
				)
				.map((o) => tenantKey(o.tenantId)),
		);
		const snapshots = this.store
			.listBenchmarkSnapshots()
			.filter(
				(s) =>
					s.period === period &&
					cohortTenantIds.has(tenantKey(s.tenantId)),
			);
		const benchmarkMinCohort = getNumberSetting(tenantId, "growth.benchmarkMinCohort", BENCHMARK_MIN_COHORT);
		if (snapshots.length < benchmarkMinCohort) {
			this.core.audit(
				tenantId,
				options,
				"growth.benchmark-report-read",
				period,
				{
					period,
					cohortSize: snapshots.length,
					minCohort: benchmarkMinCohort,
					reasonCode: "BENCHMARK_COHORT_TOO_SMALL",
				},
				this.core.auditSnapshot(own),
				"denied",
			);
			throw new ApiError(
				"BENCHMARK_COHORT_TOO_SMALL",
				`Benchmark needs at least ${benchmarkMinCohort} opted-in tenants in the cohort; currently ${snapshots.length}`,
				422,
				{ cohortSize: snapshots.length },
			);
		}
		const revenues = snapshots.map((s) => s.revenue);
		const ownSnapshot = snapshots.find(
			(s) => tenantKey(s.tenantId) === tenantKey(tenantId),
		);
		const average = (values: number[]) =>
			Math.round(values.reduce((a, b) => a + b, 0) / values.length);
		return {
			industry: own.industry,
			sizeBand: own.sizeBand,
			period,
			cohortSize: snapshots.length,
			averageRevenue: average(revenues),
			medianRevenue: median(revenues),
			averageGrossMarginPct: Number(
				(
					snapshots.reduce((a, s) => a + s.grossMarginPct, 0) /
					snapshots.length
				).toFixed(4),
			),
			averageInventoryTurnover: Number(
				(
					snapshots.reduce((a, s) => a + s.inventoryTurnover, 0) /
					snapshots.length
				).toFixed(4),
			),
			own: ownSnapshot
				? {
						revenue: ownSnapshot.revenue,
						grossMarginPct: ownSnapshot.grossMarginPct,
						inventoryTurnover: ownSnapshot.inventoryTurnover,
						revenuePercentile: Number(
							(
								revenues.filter((r) => r <= ownSnapshot.revenue)
									.length / revenues.length
							).toFixed(4),
						),
					}
				: undefined,
		};
	}

	// ── GRW-12: owner app support ───────────────────────────────────────

	ownerOverview(tenantId: string): OwnerOverview {
		const now = Date.now();
		const today = dayKey(now);
		const orders = this.core
			.collectOrders(tenantId)
			.filter(
				(o) => o.status !== "returned" && dayKey(o.createdAt) === today,
			);
		const balances = this.core.collectBalances(tenantId);
		const pending = this.store
			.listActions(tenantId)
			.filter((a) => a.status === "pending").length;
		const highRisk = this.store
			.listInsights(tenantId)
			.filter((i) => i.churnRisk >= getNumberSetting(tenantId, "growth.churnFlagThreshold", 0.7)).length;
		return {
			tenantId: tenantKey(tenantId),
			revenueToday: orders.reduce((sum, o) => sum + o.total, 0),
			ordersToday: orders.length,
			pendingActions: pending,
			lowStockSkus: balances.filter(
				(b) => b.available <= (b.lowStockThreshold ?? getNumberSetting(tenantId, "growth.lowStockFallbackThreshold", 5)),
			).length,
			churnHighRisk: highRisk,
			computedAt: now,
		};
	}

	createOwnerAlertRule(
		tenantId: string,
		input: {
			metric: OwnerMetric;
			threshold: number;
			direction: "above" | "below";
		},
		options: GrowthCallOptions = {},
	): OwnerAlertRule {
		const rule: OwnerAlertRule = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			metric: input.metric,
			threshold: input.threshold,
			direction: input.direction,
			createdAt: Date.now(),
		};
		this.store.insertOwnerRule(rule);
		this.core.audit(
			tenantId,
			options,
			"growth.owner-rule-created",
			rule.id,
			this.core.auditSnapshot(rule),
		);
		return rule;
	}

	listOwnerAlertRules(tenantId: string): OwnerAlertRule[] {
		return this.store.listOwnerRules(tenantId);
	}

	deleteOwnerAlertRule(
		tenantId: string,
		ruleId: string,
		options: GrowthCallOptions = {},
	): { deleted: boolean } {
		const existing = this.store
			.listOwnerRules(tenantId)
			.find((rule) => rule.id === ruleId);
		if (!this.store.deleteOwnerRule(tenantId, ruleId)) {
			throw new ApiError(
				"OWNER_RULE_NOT_FOUND",
				"Alert rule not found",
				404,
			);
		}
		this.core.audit(
			tenantId,
			options,
			"growth.owner-rule-deleted",
			ruleId,
			{ deleted: true },
			existing ? this.core.auditSnapshot(existing) : undefined,
		);
		return { deleted: true };
	}

	/** Evaluates the owner's rules against the live KPI snapshot. */
	evaluateOwnerAlerts(
		tenantId: string,
		options: GrowthCallOptions = {},
	): OwnerAlert[] {
		const overview = this.ownerOverview(tenantId);
		const values: Record<OwnerMetric, number> = {
			"revenue-today": overview.revenueToday,
			"pending-actions": overview.pendingActions,
			"low-stock-skus": overview.lowStockSkus,
			"churn-high-risk": overview.churnHighRisk,
		};
		const today = dayKey(Date.now());
		const fired: OwnerAlert[] = [];
		for (const rule of this.store.listOwnerRules(tenantId)) {
			const value = values[rule.metric];
			const crossed =
				rule.direction === "above"
					? value > rule.threshold
					: value < rule.threshold;
			if (!crossed) continue;
			const already = this.store
				.listOwnerAlerts(tenantId)
				.some((a) => a.ruleId === rule.id && a.date === today);
			if (already) continue;
			const alert: OwnerAlert = {
				id: randomUUID(),
				tenantId: tenantKey(tenantId),
				ruleId: rule.id,
				metric: rule.metric,
				observedValue: value,
				threshold: rule.threshold,
				date: today,
				createdAt: Date.now(),
			};
			this.store.insertOwnerAlert(alert);
			fired.push(alert);
		}
		if (fired.length > 0) {
			this.core.audit(
				tenantId,
				options,
				"growth.owner-alerts-fired",
				tenantKey(tenantId),
				{
					alertCount: fired.length,
					alerts: fired.map((alert) =>
						this.core.auditSnapshot(alert),
					),
				},
				this.core.auditSnapshot(overview),
			);
		}
		return fired;
	}

	listOwnerAlerts(tenantId: string): OwnerAlert[] {
		return this.store
			.listOwnerAlerts(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── GRW-13: social/video commerce ───────────────────────────────────

	createSocialListing(
		tenantId: string,
		input: {
			sessionId: string;
			channel: string;
			sku: string;
			title: string;
		},
		options: GrowthCallOptions = {},
	): SocialListing {
		const listing: SocialListing = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			sessionId: assertNonEmptyString(input.sessionId, "sessionId"),
			channel: assertNonEmptyString(input.channel, "channel"),
			sku: assertNonEmptyString(input.sku, "sku"),
			title: assertNonEmptyString(input.title, "title"),
			createdAt: Date.now(),
		};
		this.store.insertSocialListing(listing);
		this.core.audit(
			tenantId,
			options,
			"growth.social-listing-created",
			listing.id,
			this.core.auditSnapshot(listing),
		);
		return listing;
	}

	/** Drafts content variants for a listing over the content seam. */
	draftSocialVariants(
		tenantId: string,
		listingId: string,
		input: { count?: number } = {},
		options: GrowthCallOptions = {},
	): SocialContentVariant[] {
		const listing = this.store.findSocialListing(tenantId, listingId);
		if (!listing) {
			throw new ApiError(
				"SOCIAL_LISTING_NOT_FOUND",
				"Listing not found",
				404,
			);
		}
		const drafts = this.content.variants(
			{
				title: listing.title,
				sku: listing.sku,
				channel: listing.channel,
			},
			input.count ?? getNumberSetting(tenantId, "growth.socialVariantCount", 3),
		);
		this.core.recordUsage(
			tenantId,
			{
				modelKey: "mer-content-studio",
				operation: "social.variants",
				inputText: `${listing.title} ${listing.sku}`,
				outputText: drafts.map((d) => d.caption).join(" "),
			},
			options,
		);
		const variants: SocialContentVariant[] = drafts.map((draft) => ({
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			listingId: listing.id,
			title: draft.title,
			caption: draft.caption,
			status: "draft",
			createdAt: Date.now(),
			updatedAt: Date.now(),
		}));
		for (const variant of variants) this.store.insertSocialVariant(variant);
		this.core.audit(
			tenantId,
			options,
			"growth.social-variants-drafted",
			listing.id,
			{
				variantCount: variants.length,
				variants: variants.map((variant) =>
					this.core.auditSnapshot(variant),
				),
			},
			this.core.auditSnapshot(listing),
		);
		return variants;
	}

	/** Human gate for social content: nothing publishes unapproved. */
	approveSocialVariant(
		tenantId: string,
		variantId: string,
		options: GrowthCallOptions = {},
	): SocialContentVariant {
		const variant = this.store.findSocialVariant(tenantId, variantId);
		if (!variant) {
			throw new ApiError(
				"SOCIAL_VARIANT_NOT_FOUND",
				"Variant not found",
				404,
			);
		}
		if (variant.status !== "draft") {
			this.core.audit(
				tenantId,
				options,
				"growth.social-variant-approved",
				variant.id,
				{ status: "approved", reasonCode: "SOCIAL_VARIANT_NOT_DRAFT" },
				this.core.auditSnapshot(variant),
				"denied",
			);
			throw new ApiError(
				"SOCIAL_VARIANT_NOT_DRAFT",
				`Variant is ${variant.status} and cannot be approved`,
				409,
			);
		}
		const approved: SocialContentVariant = {
			...variant,
			status: "approved",
			updatedAt: Date.now(),
		};
		this.store.updateSocialVariant(approved);
		this.core.audit(
			tenantId,
			options,
			"growth.social-variant-approved",
			variant.id,
			this.core.auditSnapshot(approved),
			this.core.auditSnapshot(variant),
		);
		return approved;
	}

	/**
	 * Publishes an approved variant by drafting the publish action —
	 * the actual posting happens when the action is approved and the
	 * host consumes growth.action-executed.
	 */
	publishSocialVariant(
		tenantId: string,
		variantId: string,
		options: GrowthCallOptions = {},
	) {
		const variant = this.store.findSocialVariant(tenantId, variantId);
		if (!variant) {
			throw new ApiError(
				"SOCIAL_VARIANT_NOT_FOUND",
				"Variant not found",
				404,
			);
		}
		if (variant.status === "draft") {
			this.core.audit(
				tenantId,
				options,
				"growth.social-publish-drafted",
				variant.id,
				{
					status: "published",
					reasonCode: "SOCIAL_VARIANT_NOT_APPROVED",
				},
				this.core.auditSnapshot(variant),
				"denied",
			);
			throw new ApiError(
				"SOCIAL_VARIANT_NOT_APPROVED",
				"AI content must be approved before it can be published (GRW-13)",
				422,
			);
		}
		if (variant.status === "published")
			return { variant, action: undefined };
		const action = this.core.createAction(
			tenantId,
			{
				kind: "social.publish",
				source: "social",
				title: `Publish content: ${variant.title}`,
				titleKey: "mer.system.growth.publishContent",
				titleParams: { v0: variant.title },
				explanation:
					"The AI content variant has been approved; approve this action to publish via the social-live-commerce module.",
				payload: {
					variantId: variant.id,
					listingId: variant.listingId,
				},
				confidence: 0.85,
			},
			options,
		);
		return { variant, action };
	}

	recordSocialAttribution(
		tenantId: string,
		input: { listingId: string; orderId: string; amount: number },
		options: GrowthCallOptions = {},
	): { recorded: boolean } {
		const listing = this.store.findSocialListing(tenantId, input.listingId);
		if (!listing) {
			throw new ApiError(
				"SOCIAL_LISTING_NOT_FOUND",
				"Listing not found",
				404,
			);
		}
		const attribution = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			listingId: listing.id,
			orderId: assertNonEmptyString(input.orderId, "orderId"),
			amount: assertMoney(input.amount, "amount"),
			createdAt: Date.now(),
		};
		this.store.insertSocialAttribution(attribution);
		this.core.audit(
			tenantId,
			options,
			"growth.social-attribution-recorded",
			attribution.id,
			this.core.auditSnapshot(attribution),
			this.core.auditSnapshot(listing),
		);
		return { recorded: true };
	}

	socialPerformance(tenantId: string): SocialPerformanceRow[] {
		const attributions = this.store.listSocialAttributions(tenantId);
		const variants = this.store.listSocialVariants(tenantId);
		return this.store.listSocialListings(tenantId).map((listing) => {
			const mine = attributions.filter((a) => a.listingId === listing.id);
			return {
				listingId: listing.id,
				sessionId: listing.sessionId,
				channel: listing.channel,
				sku: listing.sku,
				attributedOrders: mine.length,
				attributedRevenue: mine.reduce((sum, a) => sum + a.amount, 0),
				publishedVariants: variants.filter(
					(v) =>
						v.listingId === listing.id && v.status === "published",
				).length,
			};
		});
	}

	// ── GRW-14: embedded payments ───────────────────────────────────────

	/**
	 * Creates a dynamic per-order payment request over the payment
	 * seam. Card fields are rejected at the boundary: MER never
	 * accepts or stores sensitive card data (GRW-14).
	 */
	createPaymentQr(
		tenantId: string,
		input: { orderId: string; amount: number } & Record<string, unknown>,
		options: GrowthCallOptions = {},
	): PaymentIntent {
		this.assertNoCardData(
			input,
			tenantId,
			options,
			"growth.payment-qr-created",
			typeof input.orderId === "string" ? input.orderId : "",
		);
		const intent: PaymentIntent = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			orderId: assertNonEmptyString(input.orderId, "orderId"),
			amount: assertMoney(input.amount, "amount"),
			provider: this.payments.name,
			qrPayload: "",
			status: "pending",
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};
		intent.qrPayload = this.payments.qrPayload({
			intentId: intent.id,
			orderId: intent.orderId,
			amount: intent.amount,
		});
		this.store.insertPaymentIntent(intent);
		this.core.recordUsage(
			tenantId,
			{
				modelKey: "mer-pay-link",
				operation: "payments.qr",
				inputText: intent.orderId,
				outputText: intent.qrPayload,
			},
			options,
		);
		this.core.audit(
			tenantId,
			options,
			"growth.payment-qr-created",
			intent.id,
			{
				...this.core.auditSnapshot(intent),
				hasQrPayload: Boolean(intent.qrPayload),
			},
		);
		return intent;
	}

	quoteInstallment(
		tenantId: string,
		input: { amount: number; months: number },
	): InstallmentQuote {
		const amount = assertMoney(input.amount, "amount");
		if (![3, 6, 9, 12].includes(input.months)) {
			throw new ApiError(
				"INVALID_INSTALLMENT_TERM",
				"months must be one of 3, 6, 9, 12",
				400,
			);
		}
		const totalPayable = Math.round(
			amount * (1 + this.payments.monthlyRate * input.months),
		);
		return {
			amount,
			months: input.months,
			monthlyPayment: Math.ceil(totalPayable / input.months),
			totalPayable,
			totalFee: totalPayable - amount,
			provider: this.payments.name,
		};
	}

	/**
	 * Reconciles provider statement lines against payment intents:
	 * matched, amount-mismatched, unknown references and intents
	 * missing from the statement are all reported explicitly.
	 */
	reconcilePayments(
		tenantId: string,
		input: {
			statement: { reference: string; amount: number; status?: string }[];
		} & Record<string, unknown>,
		options: GrowthCallOptions = {},
	): PaymentReconciliation {
		this.assertNoCardData(
			input,
			tenantId,
			options,
			"growth.payments-reconciled",
			"",
		);
		if (!Array.isArray(input.statement)) {
			throw new ApiError(
				"INVALID_STATEMENT",
				"statement must be an array",
				400,
			);
		}
		const intents = this.store.listPaymentIntents(tenantId);
		const byReference = new Map<string, PaymentIntent>();
		for (const intent of intents) {
			byReference.set(intent.id, intent);
			byReference.set(intent.orderId, intent);
		}
		const seen = new Set<string>();
		const rec: PaymentReconciliation = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			matchedIntentIds: [],
			mismatched: [],
			unknownReferences: [],
			missingIntentIds: [],
			createdAt: Date.now(),
		};
		for (const line of input.statement) {
			const intent = byReference.get(line.reference);
			if (!intent) {
				rec.unknownReferences.push(line.reference);
				continue;
			}
			seen.add(intent.id);
			if (line.amount === intent.amount) {
				rec.matchedIntentIds.push(intent.id);
				this.store.updatePaymentIntent({
					...intent,
					status: "matched",
					updatedAt: Date.now(),
				});
			} else {
				rec.mismatched.push({
					intentId: intent.id,
					expected: intent.amount,
					received: line.amount,
				});
				this.store.updatePaymentIntent({
					...intent,
					status: "mismatch",
					updatedAt: Date.now(),
				});
			}
		}
		for (const intent of intents) {
			if (intent.status === "pending" && !seen.has(intent.id)) {
				rec.missingIntentIds.push(intent.id);
				this.store.updatePaymentIntent({
					...intent,
					status: "missing",
					updatedAt: Date.now(),
				});
			}
		}
		this.store.insertPaymentReconciliation(rec);
		this.core.audit(
			tenantId,
			options,
			"growth.payments-reconciled",
			rec.id,
			{
				...this.core.auditSnapshot(rec),
				matched: rec.matchedIntentIds.length,
				mismatchedCount: rec.mismatched.length,
				unknown: rec.unknownReferences.length,
				missing: rec.missingIntentIds.length,
			},
			{
				intentCount: intents.length,
				pendingCount: intents.filter(
					(intent) => intent.status === "pending",
				).length,
				statementLineCount: input.statement.length,
				statementTotal: input.statement.reduce(
					(sum, line) => sum + line.amount,
					0,
				),
			},
		);
		return rec;
	}

	listPaymentIntents(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PaymentIntent> {
		const query = parsePageQuery(pageInput ?? {});
		const all = this.store
			.listPaymentIntents(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			all.slice(start, start + query.pageSize),
			all.length,
			query,
		);
	}

	// ── Internals ───────────────────────────────────────────────────────

	private assertNoCardData(
		input: Record<string, unknown>,
		tenantId?: string,
		options: GrowthCallOptions = {},
		action = "growth.payment-qr-created",
		objectId = "",
	): void {
		for (const key of Object.keys(input)) {
			const lowered = key.toLowerCase();
			if (
				lowered.includes("cardnumber") ||
				lowered.includes("card_number") ||
				lowered === "pan" ||
				lowered === "cvv" ||
				lowered === "cvc"
			) {
				if (tenantId)
					this.core.audit(
						tenantId,
						options,
						action,
						objectId,
						{ field: key, reasonCode: "SENSITIVE_PAYMENT_DATA" },
						{ fieldNames: Object.keys(input) },
						"denied",
					);
				throw new ApiError(
					"SENSITIVE_PAYMENT_DATA",
					"Card data must never be sent to or stored by MER (GRW-14)",
					400,
				);
			}
		}
	}

	private monthlyVolumeFor(tenantId: string, sku: string): number {
		const velocity = this.core.salesVelocity(tenantId, 30);
		let daily = 0;
		for (const [key, value] of velocity.entries()) {
			if (key.endsWith(`:${sku}`)) daily += value;
		}
		return daily * 30;
	}

	private collectSuppliers(tenantId: string) {
		if (!this.deps.purchasing) return [];
		const suppliers = [];
		let page = 1;
		for (;;) {
			const result = this.deps.purchasing.listSuppliers(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			suppliers.push(...result.items);
			if (suppliers.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return suppliers;
	}
}
