/**
 * Growth AI & Smart Commerce — core domain model (GRW-NC01..NC03).
 *
 * growth-ai is the execution & growth layer above ai-copilot (the AI
 * foundation): the copilot answers and analyses, growth-ai drafts
 * concrete actions, a human approves them, and only then does the
 * system execute — always through the owning (host) module's public
 * service, never by writing another module's data directly. This file
 * holds the shared frame every GRW feature hangs on:
 *
 * - NC01: the model registry, prompt/tool governance and per-tenant
 *   AI usage metering. Every provider call in the module is recorded
 *   against a registered model so cost is attributable per tenant;
 *   swapping a model never changes a host module's API.
 * - NC02: the human-in-the-loop pending-action frame: draft →
 *   approve/reject → execute through the host → audit + outbox event.
 *   Nothing executes while an action is pending.
 * - NC03: the safety policy: per-kind confidence thresholds (below
 *   threshold the AI may only suggest, never draft an executable
 *   action), a blocked-kind list and a per-tenant emergency kill
 *   switch, plus the incident log for AI failures.
 *
 * Provider-dependent capabilities (real AI models, OCR engines,
 * payment providers) live behind deterministic mock adapter seams in
 * application/providers.ts, exactly like the ai-copilot OCR seam and
 * the platform-seo provider seams: the business logic, data model,
 * API and tests here are real; only the external call is a seam.
 */

/** Capabilities a registered model can serve. */
export type AiModelCapability =
	| "command-parsing"
	| "classification"
	| "content-generation"
	| "forecasting"
	| "payments";

/** One registered AI model (GRW-NC01). */
export interface AiModelRegistration {
	id: string;
	tenantId: string;
	/** Stable model key, unique per tenant, e.g. "mer-nl-executor". */
	key: string;
	displayName: string;
	capability: AiModelCapability;
	/** Adapter seam implementation name, e.g. "deterministic-mock". */
	provider: string;
	/** Cost per 1,000 input tokens, integer VND. */
	costPer1kInputTokens: number;
	/** Cost per 1,000 output tokens, integer VND. */
	costPer1kOutputTokens: number;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

/**
 * One governed prompt/tool template (GRW-NC01). Re-registering the
 * same key creates a new version; old versions stay readable so an
 * executed action can always be traced to the prompt that drafted it.
 */
export interface PromptTemplate {
	id: string;
	tenantId: string;
	/** Stable prompt key, unique per (tenant, key, version). */
	key: string;
	version: number;
	template: string;
	/** Host action kinds this prompt is allowed to draft. */
	toolAllowlist: string[];
	active: boolean;
	createdAt: number;
}

/** One metered AI call (GRW-NC01). Tokens are estimated by the seam. */
export interface AiUsageRecord {
	id: string;
	tenantId: string;
	modelKey: string;
	/** Feature operation, e.g. "inbox.classify", "command.parse". */
	operation: string;
	inputTokens: number;
	outputTokens: number;
	/** Computed from the model rates at record time, integer VND. */
	cost: number;
	correlationId?: string;
	createdAt: number;
}

/** Aggregated AI cost for one tenant (GRW-NC01). */
export interface AiUsageSummary {
	tenantId: string;
	totalCost: number;
	totalCalls: number;
	totalInputTokens: number;
	totalOutputTokens: number;
	byModel: {
		modelKey: string;
		calls: number;
		cost: number;
		inputTokens: number;
		outputTokens: number;
	}[];
	byOperation: { operation: string; calls: number; cost: number }[];
}

/**
 * Action kinds the HITL frame can execute. Kinds marked with a host
 * executor run a real host service call on approval; the others are
 * recorded executions — the approval + payload travel on the
 * growth.action-executed outbox event and the host module consumes
 * them, because the host owns that write.
 */
export type GrowthActionKind =
	| "purchase-order.create"
	| "journal.post"
	| "document.book"
	| "inbox.reply"
	| "price.change"
	| "stock.transfer"
	| "social.publish"
	| "customer.winback-offer";

export type GrowthActionStatus =
	"pending" | "suggested" | "approved" | "rejected" | "executed" | "failed";

/** Where a pending action came from (a GRW feature or a command). */
export type GrowthActionSource =
	| "forecast"
	| "command"
	| "inbox"
	| "document"
	| "pricing"
	| "transfer"
	| "reconciliation"
	| "social"
	| "cdp";

/**
 * One drafted action awaiting a human decision (GRW-NC02). The
 * payload is the exact host-call specification; `explanation` is the
 * human-readable reasoning the approver sees, and `confidence` is the
 * producing feature's 0..1 confidence, gated by the tenant policy.
 */
export interface PendingAction {
	id: string;
	tenantId: string;
	kind: GrowthActionKind;
	source: GrowthActionSource;
	title: string;
	/** Locale key (mer.system.growth.*) for `title`; enum-like parts
	 *  (channel/intent) travel as titleChannelKey/titleIntentKey so the
	 *  client translates them instead of interpolating raw values. */
	titleKey?: string;
	titleParams?: Record<string, string | number>;
	titleChannelKey?: string;
	titleIntentKey?: string;
	explanation: string;
	/** Host-call specification, shape depends on kind. */
	payload: Record<string, unknown>;
	/** 0..1 confidence assigned by the producing feature. */
	confidence: number;
	/**
	 * False when the confidence fell below the tenant threshold
	 * (GRW-NC03): the action is a suggestion only and approval is
	 * refused until a human re-drafts it with better data.
	 */
	executable: boolean;
	status: GrowthActionStatus;
	createdBy?: string;
	decidedBy?: string;
	decidedAt?: number;
	decisionNote?: string;
	/** Set on successful execution: the host module + its record id. */
	execution?: {
		hostModule: string;
		hostReferenceId: string;
		executedAt: number;
	};
	/** Set when execution failed: the host error, kept for the queue. */
	executionError?: string;
	createdAt: number;
	updatedAt: number;
}

/**
 * Per-tenant AI safety policy (GRW-NC03). `minConfidenceToExecute` is
 * the drafting threshold: below it an action is stored as a
 * suggestion only. `blockedKinds` can never be drafted at all, and
 * `killSwitch` stops every approval/execution for the tenant.
 */
export interface TenantAiPolicy {
	tenantId: string;
	killSwitch: boolean;
	minConfidenceToExecute: number;
	blockedKinds: GrowthActionKind[];
	/**
	 * Inbox automation level (GRW-03): "suggest" drafts replies only,
	 * "draft" also queues them as pending actions, "auto" may send
	 * low-risk high-confidence replies without a human.
	 */
	inboxAutomationLevel: "suggest" | "draft" | "auto";
	/** Minimum confidence for an inbox auto-send (GRW-03). */
	inboxAutoSendMinConfidence: number;
	updatedBy?: string;
	updatedAt: number;
}

export const DEFAULT_MIN_CONFIDENCE = 0.6;
export const DEFAULT_INBOX_AUTO_SEND_MIN_CONFIDENCE = 0.85;

export function defaultPolicy(tenantId: string): TenantAiPolicy {
	return {
		tenantId,
		killSwitch: false,
		minConfidenceToExecute: DEFAULT_MIN_CONFIDENCE,
		blockedKinds: [],
		inboxAutomationLevel: "suggest",
		inboxAutoSendMinConfidence: DEFAULT_INBOX_AUTO_SEND_MIN_CONFIDENCE,
		updatedAt: 0,
	};
}

export type AiIncidentKind =
	| "execution-failed"
	| "low-confidence-blocked"
	| "kill-switch-blocked"
	| "operator-report";

/** One AI incident (GRW-NC03): a blocked or failed AI action. */
export interface AiIncident {
	id: string;
	tenantId: string;
	kind: AiIncidentKind;
	actionId?: string;
	detail: string;
	/** Locale key (mer.system.growth.*) for `detail`; raw action kind
	 *  travels as detailKindKey for client translation. */
	detailKey?: string;
	detailParams?: Record<string, string | number>;
	detailKindKey?: string;
	reportedBy?: string;
	createdAt: number;
}

/**
 * A tenant seasonal event on the demand calendar (GRW-01): MER's own
 * default set below encodes the Vietnamese retail calendar (Tết,
 * national holidays, payday windows) as configurable data — tenants
 * can add, change or delete events, and the forecast engine reads
 * only this table, never a hardcoded list.
 */
export interface SeasonalEvent {
	id: string;
	tenantId: string;
	name: string;
	/** Inclusive start date, YYYY-MM-DD. */
	startDate: string;
	/** Inclusive end date, YYYY-MM-DD. */
	endDate: string;
	/** Demand multiplier while the event is active (1 = no effect). */
	upliftFactor: number;
	createdAt: number;
}

/**
 * Default demand-calendar events seeded per tenant (GRW-01).
 * `exactDatesByYear` pins events that move with the lunar calendar
 * (GRW-UP26): Tết Nguyên Đán falls on 2025-01-29, 2026-02-17,
 * 2027-02-06 and 2028-01-26, so its demand window is seeded as
 * [Tết − 14 days, Tết + 3 days] per year instead of one fixed
 * month-day range. Years outside the table fall back to
 * monthDayStart/monthDayEnd until the table is extended.
 */
export const DEFAULT_SEASONAL_EVENTS: readonly {
	name: string;
	monthDayStart: string;
	monthDayEnd: string;
	upliftFactor: number;
	exactDatesByYear?: Readonly<
		Record<number, { monthDayStart: string; monthDayEnd: string }>
	>;
}[] = [
	{
		name: "Tết Nguyên Đán",
		monthDayStart: "01-20",
		monthDayEnd: "02-10",
		upliftFactor: 1.45,
		exactDatesByYear: {
			// Tết 2025-01-29 → window 2025-01-15 .. 2025-02-01
			2025: { monthDayStart: "01-15", monthDayEnd: "02-01" },
			// Tết 2026-02-17 → window 2026-02-03 .. 2026-02-20
			2026: { monthDayStart: "02-03", monthDayEnd: "02-20" },
			// Tết 2027-02-06 → window 2027-01-23 .. 2027-02-09
			2027: { monthDayStart: "01-23", monthDayEnd: "02-09" },
			// Tết 2028-01-26 → window 2028-01-12 .. 2028-01-29
			2028: { monthDayStart: "01-12", monthDayEnd: "01-29" },
		},
	},
	{
		name: "Giỗ Tổ Hùng Vương",
		monthDayStart: "04-15",
		monthDayEnd: "04-20",
		upliftFactor: 1.1,
	},
	{
		name: "Lễ 30/4 – 1/5",
		monthDayStart: "04-29",
		monthDayEnd: "05-02",
		upliftFactor: 1.2,
	},
	{
		name: "Quốc Khánh 2/9",
		monthDayStart: "08-31",
		monthDayEnd: "09-03",
		upliftFactor: 1.18,
	},
	{
		name: "Ngày lương đầu tháng",
		monthDayStart: "01-01",
		monthDayEnd: "01-05",
		upliftFactor: 1.12,
	},
	{
		name: "Ngày lương giữa tháng",
		monthDayStart: "01-15",
		monthDayEnd: "01-18",
		upliftFactor: 1.08,
	},
];

/** Default models seeded into every tenant registry (GRW-NC01). */
export const DEFAULT_AI_MODELS: readonly {
	key: string;
	displayName: string;
	capability: AiModelCapability;
	costPer1kInputTokens: number;
	costPer1kOutputTokens: number;
}[] = [
	{
		key: "mer-nl-executor",
		displayName: "MER NL Executor (mock seam)",
		capability: "command-parsing",
		costPer1kInputTokens: 300,
		costPer1kOutputTokens: 900,
	},
	{
		key: "mer-inbox-classifier",
		displayName: "MER Inbox Classifier (mock seam)",
		capability: "classification",
		costPer1kInputTokens: 120,
		costPer1kOutputTokens: 240,
	},
	{
		key: "mer-content-studio",
		displayName: "MER Content Studio (mock seam)",
		capability: "content-generation",
		costPer1kInputTokens: 200,
		costPer1kOutputTokens: 800,
	},
	{
		key: "mer-forecast-engine",
		displayName: "MER Forecast Engine (deterministic)",
		capability: "forecasting",
		costPer1kInputTokens: 0,
		costPer1kOutputTokens: 0,
	},
	{
		key: "mer-pay-link",
		displayName: "MER Pay Link (mock seam)",
		capability: "payments",
		costPer1kInputTokens: 0,
		costPer1kOutputTokens: 0,
	},
];
