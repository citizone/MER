/**
 * AI Copilot domain model (AIC-01..AIC-08).
 *
 * The copilot is a shared assistance layer, not a data owner: it reads
 * other modules through their public services (accounting, POS,
 * inventory, purchasing), keeps only its own working artefacts here —
 * document extractions, accounting proposals, the AI query/audit log,
 * action suggestions, forecast runs, anomaly alerts and draft content —
 * and never writes another module's data except through that module's
 * service, after a human decision. Every artefact is tenant-scoped and
 * every action is written to the module's query log (AIC-01), which is
 * also mirrored to the shared audit trail.
 */

export type AiDocumentType =
	"purchase-invoice" | "sales-invoice" | "receipt" | "other";

/** Data scopes an AI action can touch (AIC-01 / AIC-08). */
export type AiScope =
	"sales" | "inventory" | "purchasing" | "accounting" | "payroll" | "cost";

/** Scopes that are never served without an explicit grant (AIC-08). */
export const SENSITIVE_AI_SCOPES: readonly AiScope[] = ["payroll", "cost"];

export interface ExtractedLine {
	description: string;
	/** SKU the line was matched to in the catalog, when one was found. */
	sku?: string;
	quantity: number;
	/** Unit price before VAT, integer VND. */
	unitPrice: number;
	/** quantity * unitPrice, integer VND. */
	amount: number;
	/** 0..1 confidence the extractor assigns to this line. */
	confidence: number;
}

export type ExtractionIssueCode =
	| "total-mismatch"
	| "duplicate-invoice"
	| "missing-tax-code"
	| "unmatched-line"
	| "low-confidence";

export interface ExtractionIssue {
	code: ExtractionIssueCode;
	message: string;
	/** Zero-based line index the issue belongs to, when line-scoped. */
	lineIndex?: number;
}

export type AiExtractionStatus = "extracted" | "needs-confirmation";

export interface AiDocumentExtraction {
	id: string;
	tenantId: string;
	documentType: AiDocumentType;
	invoiceNumber?: string;
	supplierName?: string;
	supplierTaxCode?: string;
	/** Business date of the document, epoch milliseconds. */
	issueDate?: number;
	lines: ExtractedLine[];
	/** Goods amount before VAT as computed from the lines, integer VND. */
	subtotal: number;
	vatAmount: number;
	/** subtotal + vatAmount as computed, integer VND. */
	totalAmount: number;
	/** Total printed on the document, when the payload carried one. */
	declaredTotalAmount?: number;
	/** Mean line confidence, 0..1. */
	confidence: number;
	issues: ExtractionIssue[];
	status: AiExtractionStatus;
	/**
	 * AIC-08: true when anything about the extraction is uncertain
	 * (an issue was raised or confidence is low). A proposal built on
	 * such an extraction can only be approved with an explicit manual
	 * confirmation from the approver.
	 */
	requiresManualConfirmation: boolean;
	/** Name of the extractor adapter that produced this extraction. */
	adapterName: string;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export interface ProposalJournalLine {
	accountCode: string;
	debit: number;
	credit: number;
}

export type AccountingProposalStatus = "pending" | "approved" | "rejected";

/**
 * A proposed journal for one extracted purchase document (AIC-03).
 * Nothing reaches the ledger while the proposal is pending: approval
 * posts through the accounting service, rejection posts nothing.
 */
export interface AccountingProposal {
	id: string;
	tenantId: string;
	extractionId: string;
	memo: string;
	lines: ProposalJournalLine[];
	totalDebit: number;
	totalCredit: number;
	status: AccountingProposalStatus;
	/** Journal entry created on approval, through the accounting service. */
	journalEntryId?: string;
	decidedBy?: string;
	decidedAt?: number;
	decisionNote?: string;
	createdBy?: string;
	createdAt: number;
}

export type AiQueryKind =
	| "extract"
	| "proposal"
	| "proposal-decision"
	| "ask"
	| "suggestion"
	| "forecast"
	| "anomaly-scan"
	| "draft";

/** One row of the AIC-01 query/action log. */
export interface AiQueryLog {
	id: string;
	tenantId: string;
	kind: AiQueryKind;
	actorId?: string;
	/** Role the actor claimed for this action, when supplied. */
	role?: string;
	/** Data scope the action touched. */
	scope: AiScope;
	question?: string;
	/** True when the permission frame blocked the action (AIC-08). */
	blocked: boolean;
	detail?: string;
	correlationId?: string;
	createdAt: number;
}

export type SuggestionKind = "purchase" | "transfer";

/**
 * A computed action suggestion (AIC-05): buy more of a SKU before it
 * runs out, or move surplus stock between warehouses. Quantities are
 * derived from POS sales velocity and live inventory balances, read
 * through the owning modules' services.
 */
export interface Suggestion {
	id: string;
	tenantId: string;
	kind: SuggestionKind;
	sku: string;
	warehouseId: string;
	/** Destination warehouse for transfer suggestions. */
	targetWarehouseId?: string;
	/** Supplier the SKU was last purchased from, when known. */
	supplierId?: string;
	available: number;
	/** Mean units sold per day over the analysis window. */
	dailySales: number;
	/** available / dailySales, in days (null = no sales in window). */
	daysOfCover: number | null;
	leadTimeDays: number;
	suggestedQuantity: number;
	reason: string;
	createdAt: number;
}

export interface ForecastDay {
	/** UTC date, YYYY-MM-DD. */
	date: string;
	amount: number;
}

/**
 * One forecast run (AIC-06). Method, documented and deterministic:
 * the baseline is the mean daily revenue of the trailing window; each
 * forecast day is the baseline scaled by that weekday's seasonality
 * factor (the weekday's own mean divided by the overall mean, 1 when
 * the weekday has no history). No randomness anywhere.
 */
export interface ForecastRun {
	id: string;
	tenantId: string;
	horizonDays: number;
	windowDays: number;
	method: string;
	baselineDailyAverage: number;
	history: ForecastDay[];
	forecast: ForecastDay[];
	totalForecast: number;
	/** SKUs whose days of cover end inside the horizon. */
	stockRisks: { sku: string; warehouseId: string; daysOfCover: number }[];
	createdBy?: string;
	createdAt: number;
}

export type AnomalyKind =
	"revenue-drop" | "revenue-spike" | "stock-out-risk" | "stock-overstock";

/** One anomaly alert raised by a scan (AIC-06). */
export interface AnomalyAlert {
	id: string;
	tenantId: string;
	kind: AnomalyKind;
	/** What was measured, e.g. "revenue:2026-12-06" or a SKU. */
	metric: string;
	observedValue: number;
	baselineValue: number;
	/** observed / baseline (0 when the baseline is 0). */
	deviationRatio: number;
	detail: string;
	createdAt: number;
}

export type DraftKind =
	"product-description" | "debt-reminder" | "customer-reply";

/** AI-suggested content (AIC-07). Always a draft: a human sends it. */
export interface DraftContent {
	id: string;
	tenantId: string;
	kind: DraftKind;
	title: string;
	body: string;
	status: "draft";
	context?: Record<string, unknown>;
	createdBy?: string;
	createdAt: number;
}
