/**
 * BI & Budgeting domain model (BI): KPI dictionary, budgets with
 * versions, variance evaluation, scenarios and role dashboard
 * widgets.
 *
 * Actuals are never copied into this module: budget variance and
 * KPI values are computed live through the accounting ledger and
 * the POS order service, and every KPI value carries its data
 * quality block — freshness, coverage and reconciliation against
 * the source figures — right next to the number (BI-08, BI-NC01..04).
 * Money is integer VND; periods are calendar months (YYYY-MM).
 */

export type BudgetStatus = "draft" | "active" | "closed";

/** BI-03: a budget for one period; corrections create a new version. */
export interface Budget {
	id: string;
	tenantId: string;
	name: string;
	/**
	 * Locale key (mer.system.seeded.*) when this is a system-seeded
	 * record; clients render the name in the selected language.
	 * Absent for user-entered names, which render verbatim.
	 */
	nameKey?: string;
	/** Calendar month the budget plans for, YYYY-MM. */
	period: string;
	version: number;
	status: BudgetStatus;
	/**
	 * Variance percent (absolute) beyond which a line is a breach
	 * and `bi.budget-variance-breach` is emitted (BI-05).
	 */
	varianceThresholdPct: number;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export interface BudgetLine {
	id: string;
	tenantId: string;
	budgetId: string;
	/** Ledger account code the line plans and is measured against. */
	accountCode: string;
	/** Optional management category (e.g. store-operations). */
	category?: string;
	/** Locale key for system-seeded categories; see Budget.nameKey. */
	categoryKey?: string;
	/** BI-UP26: branch this line is planned for. */
	branchId?: string;
	/** BI-UP26: department this line is planned for. */
	departmentId?: string;
	/** Planned amount for the budget period (integer VND). */
	amount: number;
	note?: string;
	createdAt: number;
	updatedAt: number;
}

export interface BudgetWithLines extends Budget {
	lines: BudgetLine[];
}

export interface BudgetVarianceLine {
	accountCode: string;
	category?: string;
	categoryKey?: string;
	budgetAmount: number;
	/** Ledger closing balance of the account for the budget period. */
	actualAmount: number;
	/** actualAmount − budgetAmount. */
	variance: number;
	/** variance / budgetAmount × 100; null when the budget is zero. */
	variancePct: number | null;
	breached: boolean;
}

/** BI-05: budget vs actual for one budget, evaluated live. */
export interface BudgetVariance {
	budgetId: string;
	period: string;
	lines: BudgetVarianceLine[];
	totalBudget: number;
	totalActual: number;
	totalVariance: number;
	/** Epoch milliseconds the variance was evaluated at. */
	evaluatedAt: number;
}

export interface ScenarioAdjustment {
	accountCode: string;
	/** Percent applied to that account's line, overriding growth. */
	deltaPct: number;
}

/**
 * BI-04: a what-if over a base budget. Projection is deterministic:
 * an explicit account adjustment wins; otherwise revenue accounts
 * (codes starting 5 or 7) grow by revenueGrowthPct, cost accounts
 * (codes starting 6 or 8) by costGrowthPct, and every other line
 * stays flat.
 */
export interface Scenario {
	id: string;
	tenantId: string;
	budgetId: string;
	name: string;
	/** Locale key for system-seeded scenarios; see Budget.nameKey. */
	nameKey?: string;
	revenueGrowthPct: number;
	costGrowthPct: number;
	accountAdjustments: ScenarioAdjustment[];
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type ScenarioLineBasis = "revenue" | "cost" | "adjustment" | "flat";

export interface ScenarioProjectionLine {
	accountCode: string;
	category?: string;
	categoryKey?: string;
	baseAmount: number;
	projectedAmount: number;
	/** Percent actually applied to this line. */
	appliedPct: number;
	basis: ScenarioLineBasis;
}

export interface ScenarioProjection {
	scenarioId: string;
	budgetId: string;
	period: string;
	lines: ScenarioProjectionLine[];
	totalBase: number;
	totalProjected: number;
	/** Epoch milliseconds. */
	projectedAt: number;
}

/**
 * BI-01: the KPI dictionary. A KPI names its computation once;
 * dashboards, widgets and reports all read the same definition.
 * - ledger.balance: closing balance of one account for the period.
 * - sales.total / sales.orders: POS orders inside the period.
 * - inventory.lowStockCount: balances at or below their threshold.
 */
export type KpiKind =
	| "ledger.balance"
	| "sales.total"
	| "sales.orders"
	| "inventory.lowStockCount";

export const KPI_KINDS: readonly KpiKind[] = [
	"ledger.balance",
	"sales.total",
	"sales.orders",
	"inventory.lowStockCount",
];

export function isKpiKind(value: unknown): value is KpiKind {
	return (
		typeof value === "string" &&
		(KPI_KINDS as readonly string[]).includes(value)
	);
}

export interface KpiDefinition {
	id: string;
	tenantId: string;
	/** Stable per-tenant key used in URLs, e.g. revenue, gross-margin. */
	key: string;
	name: string;
	/** Locale key for system-seeded KPIs; see Budget.nameKey. */
	nameKey?: string;
	kind: KpiKind;
	/** Required for ledger.balance. */
	accountCode?: string;
	unit: "VND" | "count";
	/** Optional management target the value is compared against. */
	target?: number;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export interface KpiSourceQuality {
	name: string;
	value: number;
	status: "ok" | "unavailable";
}

/**
 * BI-08 / BI-08-T1 / BI-08-T2: the trust block shown next to every
 * KPI — how fresh the figure is, how much of the expected source
 * coverage reported, and how the KPI reconciles back to the source
 * numbers it was computed from.
 */
export interface KpiQuality {
	/** Epoch milliseconds the value was computed at. */
	computedAt: number;
	/** Values are computed live, so freshness is always 0 minutes. */
	freshnessMinutes: number;
	/** Sources that reported / sources expected, in percent. */
	coveragePct: number;
	sources: KpiSourceQuality[];
	/** Present when a second source can cross-check the KPI. */
	reconciliation?: {
		sourceValue: number;
		ledgerValue: number;
		difference: number;
		reconciled: boolean;
	};
}

/** BI-06: a KPI value with its previous-period comparison. */
export interface KpiValue {
	key: string;
	period: string;
	value: number;
	previousPeriod: string;
	previousValue: number;
	/** Percent change vs the previous period; null when it was zero. */
	deltaPct: number | null;
	target?: number;
	quality: KpiQuality;
}

export type DashboardWidgetType = "kpi" | "chart" | "table";

/** BI-02 / BI-07: one widget on a role's dashboard (report builder). */
export interface DashboardWidget {
	id: string;
	tenantId: string;
	/** Role the widget is composed for, e.g. owner, store-manager. */
	role: string;
	type: DashboardWidgetType;
	title: string;
	/** Locale key for system-seeded widgets; see Budget.nameKey. */
	titleKey?: string;
	/** KPI the widget renders, when type is kpi. */
	kpiKey?: string;
	/** Budget the widget renders, when it shows variance. */
	budgetId?: string;
	config?: Record<string, unknown>;
	position: number;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/**
 * System-seeded BI names (seed-demo-data / seed-extended) mapped to
 * locale keys. KPIs match on stable key AND the exact seeded name, so
 * a user KPI reusing a seeded key with its own name stays verbatim;
 * budgets/scenarios/widgets (no key) match on their exact distinctive
 * seeded name/title. Rows seeded before nameKey existed derive their
 * key from this catalog on read; any other (user-entered) name has no
 * key and is rendered verbatim in every language.
 */
const SEEDED_KPIS: Readonly<Record<string, { name: string; nameKey: string }>> =
	{
		"doanh-thu": {
			name: "Doanh thu",
			nameKey: "mer.system.seeded.revenueKpi",
		},
		"so-don-hang": {
			name: "Số đơn hàng",
			nameKey: "mer.system.seeded.orderCountKpi",
		},
		"mat-hang-sap-het": {
			name: "Mặt hàng sắp hết",
			nameKey: "mer.system.seeded.lowStockKpi",
		},
		"doanh-thu-511": {
			name: "Doanh thu TK 511",
			nameKey: "mer.system.seeded.revenueAccount511Kpi",
		},
		"seed-ext-doanh-thu": {
			name: "Seed mở rộng · Doanh thu",
			nameKey: "mer.system.seeded.seedExtRevenue",
		},
		"seed-ext-so-don": {
			name: "Seed mở rộng · Số đơn",
			nameKey: "mer.system.seeded.seedExtOrderCount",
		},
	};

export const SEEDED_BI_NAME_KEYS: Readonly<Record<string, string>> = {
	"Seed mở rộng · Ngân sách năm": "mer.system.seeded.seedExtAnnualBudget",
	"Seed mở rộng · Kịch bản tăng trưởng":
		"mer.system.seeded.seedExtGrowthScenario",
	"Seed mở rộng · Kịch bản thận trọng":
		"mer.system.seeded.seedExtCautiousScenario",
	"Seed mở rộng · Widget doanh thu": "mer.system.seeded.seedExtRevenueWidget",
};

/** System-seeded budget-line categories mapped to locale keys. */
export const SEEDED_BUDGET_CATEGORY_KEYS: Readonly<Record<string, string>> = {
	"Doanh thu": "mer.system.seeded.categoryRevenue",
	"Giá vốn": "mer.system.seeded.categoryCostOfGoods",
	"Chi phí quản lý": "mer.system.seeded.categoryManagementCosts",
};

/** Locale key for a known system-seeded BI record, if any. */
export function seededBiNameKey(record: {
	key?: string;
	name?: string;
	title?: string;
}): string | undefined {
	const byKey = record.key ? SEEDED_KPIS[record.key] : undefined;
	if (byKey) return byKey.name === record.name ? byKey.nameKey : undefined;
	return (
		(record.name ? SEEDED_BI_NAME_KEYS[record.name] : undefined) ??
		(record.title ? SEEDED_BI_NAME_KEYS[record.title] : undefined)
	);
}
