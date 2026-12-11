/**
 * Commerce automation features (GRW-04 documents, GRW-05 pricing,
 * GRW-06 offline POS sync, GRW-08 accounting–tax, GRW-10 partner
 * marketplace, GRW-11 benchmarks, GRW-12 owner app support,
 * GRW-14 embedded payments).
 *
 * The rules that hold across all of them: drafts never book, post or
 * publish anything before a human approves them through the shared
 * pending-action frame; money figures are integer VND; partner and
 * payment integrations run over labelled provider seams; and no
 * sensitive card data is ever accepted or stored (GRW-14).
 */

// ── GRW-04: document intake drafts ──────────────────────────────────

export type GrowthDocumentStatus = "draft" | "approved" | "rejected";

/**
 * A document draft built on an ai-copilot extraction (GRW-04): the
 * copilot foundation does the OCR/extraction, growth-ai turns it
 * into a bookable draft (draft purchase document) and routes it
 * through the approval frame. Fields the extractor was unsure about
 * are listed explicitly so the approver checks them first.
 */
export interface GrowthDocumentDraft {
	id: string;
	tenantId: string;
	/** ai-copilot extraction this draft was built from. */
	extractionId: string;
	documentType: string;
	supplierName?: string;
	supplierTaxCode?: string;
	invoiceNumber?: string;
	/** Purchasing supplier matched by tax code, when one exists. */
	supplierId?: string;
	/** Warehouse the draft purchase document targets, when supplied. */
	warehouseId?: string;
	lines: {
		description: string;
		sku?: string;
		quantity: number;
		unitPrice: number;
		amount: number;
		confidence: number;
	}[];
	totalAmount: number;
	/** Human-readable list of fields needing a second look. */
	lowConfidenceFields: string[];
	status: GrowthDocumentStatus;
	/** Pending action that books this draft on approval. */
	actionId?: string;
	createdAt: number;
	updatedAt: number;
}

// ── GRW-05: smart pricing ───────────────────────────────────────────

/**
 * A price/promotion simulation (GRW-05). Demand response uses a
 * constant-elasticity model: demandChangePct = elasticity ×
 * priceChangePct. A candidate price below cost is a loss-maker: the
 * simulation reports it and the module refuses to draft it as an
 * action (the "chặn KM làm lỗ" guard).
 */
export interface PricingSimulation {
	id: string;
	tenantId: string;
	sku: string;
	currentPrice: number;
	costPrice: number;
	candidatePrice: number;
	/** Price elasticity of demand used (negative, e.g. −1.2). */
	elasticity: number;
	/** Baseline monthly volume the projection scales from. */
	monthlyVolume: number;
	marginNowPct: number;
	marginCandidatePct: number;
	priceChangePct: number;
	demandChangePct: number;
	projectedMonthlyVolume: number;
	projectedProfitNow: number;
	projectedProfitCandidate: number;
	/** True when candidatePrice < costPrice: never executable. */
	lossBlocked: boolean;
	explanation: string[];
	createdAt: number;
}

// ── GRW-06: offline-first POS sync ──────────────────────────────────

export interface OfflineTransactionInput {
	/** Client-generated id: the dedupe key for safe re-sync. */
	clientTxId: string;
	warehouseId: string;
	lines: { sku: string; quantity: number; unitPrice: number }[];
	/** Client-declared total, integer VND. */
	total: number;
	/** When the sale happened offline, epoch milliseconds. */
	createdOfflineAt: number;
}

export type OfflineConflictStatus = "open" | "accepted" | "discarded";

/**
 * A sync conflict needing a human decision (GRW-06): the offline
 * sale cannot be accepted as-is (e.g. it oversells live stock).
 * Nothing is silently dropped or double-counted: the transaction
 * waits here until an operator accepts or discards it.
 */
export interface OfflineConflict {
	id: string;
	tenantId: string;
	batchId: string;
	transaction: OfflineTransactionInput;
	reason: string;
	status: OfflineConflictStatus;
	resolvedBy?: string;
	resolvedAt?: number;
	createdAt: number;
}

/** One offline sync batch outcome (GRW-06). */
export interface OfflineSyncBatch {
	id: string;
	tenantId: string;
	deviceId: string;
	/** clientTxIds accepted (revenue counted exactly once). */
	acceptedTxIds: string[];
	/** clientTxIds already seen: re-sync is a no-op for these. */
	duplicateTxIds: string[];
	conflictIds: string[];
	/** Sum of accepted transaction totals, integer VND. */
	acceptedTotal: number;
	createdAt: number;
}

// ── GRW-08: accounting–tax automation ───────────────────────────────

export interface BankStatementLineInput {
	/** Bank-side reference, used for matching when present. */
	reference?: string;
	/** Business date, epoch milliseconds. */
	date: number;
	/** Signed amount: positive = money in, negative = money out. */
	amount: number;
	description?: string;
}

export interface ReconciliationMatch {
	statementIndex: number;
	/** Accounting journal entry id the line matched. */
	journalEntryId: string;
	amount: number;
}

/**
 * One bank reconciliation run (GRW-08, MER's own spec): statement
 * lines are matched against the tenant's journal entries (through
 * the accounting service) by amount + reference/date; unmatched
 * money movements become suggested postings in the approval queue —
 * suggestions never post by themselves.
 */
export interface ReconciliationRun {
	id: string;
	tenantId: string;
	matches: ReconciliationMatch[];
	/** Statement indexes with no journal counterpart. */
	unmatchedStatementIndexes: number[];
	/** Pending actions drafted for the unmatched lines. */
	suggestionActionIds: string[];
	/** matched / total statement lines, 0..1. */
	matchRate: number;
	createdAt: number;
}

export type TaxAlertKind = "invoice-invalid" | "vat-mismatch";

/** One e-invoice / tax discrepancy alert (GRW-08). */
export interface TaxAlert {
	id: string;
	tenantId: string;
	kind: TaxAlertKind;
	invoiceNumber: string;
	detail: string;
	/** Locale key (mer.system.growth.*) for `detail`. */
	detailKey?: string;
	detailParams?: Record<string, string | number>;
	/** The discrepancy, integer VND (0 for non-amount alerts). */
	discrepancyAmount: number;
	createdAt: number;
}

// ── GRW-10: partner marketplace ─────────────────────────────────────

export type PartnerAppStatus = "pending" | "active" | "rejected" | "revoked";

/** A third-party integration registered in the marketplace (GRW-10). */
export interface PartnerApp {
	id: string;
	tenantId: string;
	name: string;
	description?: string;
	webhookUrl?: string;
	/** Scopes the tenant granted; the app can never exceed these. */
	scopes: string[];
	status: PartnerAppStatus;
	createdAt: number;
	updatedAt: number;
}

/** One issued API key: only the SHA-256 hash is ever stored. */
export interface PartnerApiKey {
	id: string;
	tenantId: string;
	appId: string;
	keyHash: string;
	/** Display prefix, e.g. "mer_live_ab12" — safe to show. */
	keyPrefix: string;
	revoked: boolean;
	createdAt: number;
}

/** One recorded partner access attempt (GRW-10 access log). */
export interface PartnerAccessLog {
	id: string;
	tenantId: string;
	appId: string;
	scope: string;
	allowed: boolean;
	createdAt: number;
}

// ── GRW-11: anonymised industry benchmarks ──────────────────────────

/**
 * Minimum cohort size before any benchmark figure is shown
 * (GRW-11): below this, a single tenant's data could be reverse-
 * engineered from the aggregate, so the report refuses.
 */
export const BENCHMARK_MIN_COHORT = 5;

/** A tenant's own benchmark input snapshot for one period. */
export interface BenchmarkSnapshot {
	tenantId: string;
	/** YYYY-MM. */
	period: string;
	revenue: number;
	grossMarginPct: number;
	inventoryTurnover: number;
	createdAt: number;
}

/** A tenant's benchmark opt-in (GRW-11). No opt-in, no data use. */
export interface BenchmarkOptIn {
	tenantId: string;
	industry: string;
	sizeBand: string;
	optedInAt: number;
}

/**
 * An anonymised benchmark report (GRW-11): aggregates only — the
 * report carries no tenant identifiers besides the caller's own
 * figures, and only exists when the cohort is large enough.
 */
export interface BenchmarkReport {
	industry: string;
	sizeBand: string;
	period: string;
	cohortSize: number;
	averageRevenue: number;
	medianRevenue: number;
	averageGrossMarginPct: number;
	averageInventoryTurnover: number;
	own?: {
		revenue: number;
		grossMarginPct: number;
		inventoryTurnover: number;
		/** Share of cohort tenants at or below the caller's revenue. */
		revenuePercentile: number;
	};
}

// ── GRW-12: owner mobile app support ────────────────────────────────

export type OwnerMetric =
	"revenue-today" | "pending-actions" | "low-stock-skus" | "churn-high-risk";

/** A self-set owner alert threshold (GRW-12). */
export interface OwnerAlertRule {
	id: string;
	tenantId: string;
	metric: OwnerMetric;
	threshold: number;
	direction: "above" | "below";
	createdAt: number;
}

/** One fired owner alert (GRW-12). */
export interface OwnerAlert {
	id: string;
	tenantId: string;
	ruleId: string;
	metric: OwnerMetric;
	observedValue: number;
	threshold: number;
	/** UTC date the alert fired for (one open alert per rule/day). */
	date: string;
	createdAt: number;
}

/** The owner app's KPI snapshot (GRW-12). */
export interface OwnerOverview {
	tenantId: string;
	revenueToday: number;
	ordersToday: number;
	pendingActions: number;
	lowStockSkus: number;
	churnHighRisk: number;
	computedAt: number;
}

// ── GRW-14: embedded payments ───────────────────────────────────────

export type PaymentIntentStatus =
	"pending" | "matched" | "mismatch" | "missing";

/**
 * A dynamic per-order payment request (GRW-14) created over the
 * payment provider seam. Only references and amounts are stored —
 * never card data.
 */
export interface PaymentIntent {
	id: string;
	tenantId: string;
	orderId: string;
	amount: number;
	/** Provider seam implementation name. */
	provider: string;
	/** Opaque payload the customer scans (provider seam output). */
	qrPayload: string;
	status: PaymentIntentStatus;
	createdAt: number;
	updatedAt: number;
}

/** A BNPL/installment quote over the provider seam (GRW-14). */
export interface InstallmentQuote {
	amount: number;
	months: number;
	monthlyPayment: number;
	totalPayable: number;
	/** totalPayable − amount, integer VND. */
	totalFee: number;
	provider: string;
}

/** One payment reconciliation outcome (GRW-14). */
export interface PaymentReconciliation {
	id: string;
	tenantId: string;
	matchedIntentIds: string[];
	mismatched: { intentId: string; expected: number; received: number }[];
	unknownReferences: string[];
	/** Pending intents absent from the statement. */
	missingIntentIds: string[];
	createdAt: number;
}
