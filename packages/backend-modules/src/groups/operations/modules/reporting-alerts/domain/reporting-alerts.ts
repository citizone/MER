/**
 * Reporting & Alerts domain model (DATA): report definitions, runs,
 * scheduled deliveries, alert rules and the alert lifecycle, metric
 * snapshots and purchase suggestions.
 *
 * The module owns no business data. Every number it reports is
 * computed on demand through the owning modules' public services
 * (POS orders, inventory balances, purchase orders, the accounting
 * ledger), and every artefact it stores — a definition, a run, an
 * alert — keeps the source references it was derived from, so any
 * figure can be drilled back to the documents that produced it
 * (DATA-03, DATA-04-T1). Money is integer VND; timestamps are epoch
 * milliseconds.
 */

/** Metric keys the reporting engine knows how to compute. */
export type MetricKey =
	| "sales.total"
	| "sales.orders"
	| "sales.vat"
	| "inventory.availableUnits"
	| "inventory.lowStockCount"
	| "ledger.balance"
	| "purchasing.openOrders"
	| "purchasing.openValue";

export const METRIC_KEYS: readonly MetricKey[] = [
	"sales.total",
	"sales.orders",
	"sales.vat",
	"inventory.availableUnits",
	"inventory.lowStockCount",
	"ledger.balance",
	"purchasing.openOrders",
	"purchasing.openValue",
];

export function isMetricKey(value: unknown): value is MetricKey {
	return (
		typeof value === "string" &&
		(METRIC_KEYS as readonly string[]).includes(value)
	);
}

/**
 * Locale keys for the human label of each metric. These reuse the
 * dashboard metric labels that already ship in en/vi
 * (`mer.dashboard.metric.*`), so an alert title never has to render
 * the raw technical metric key (e.g. `inventory.lowStockCount`).
 */
export const METRIC_LABEL_KEYS: Readonly<Record<MetricKey, string>> = {
	"sales.total": "mer.dashboard.metric.sales.total",
	"sales.orders": "mer.dashboard.metric.sales.orders",
	"sales.vat": "mer.dashboard.metric.sales.vat",
	"inventory.availableUnits": "mer.dashboard.metric.inventory.availableUnits",
	"inventory.lowStockCount": "mer.dashboard.metric.inventory.lowStockCount",
	"ledger.balance": "mer.dashboard.metric.ledger.balance",
	"purchasing.openOrders": "mer.dashboard.metric.purchasing.openOrders",
	"purchasing.openValue": "mer.dashboard.metric.purchasing.openValue",
};

/**
 * English fallback labels mirroring the en resource, used only for
 * the legacy verbatim `title`/`body`/`text` fields kept for backward
 * compatibility. Clients that localise render the label keys above.
 */
export const METRIC_LABELS_EN: Readonly<Record<MetricKey, string>> = {
	"sales.total": "Revenue",
	"sales.orders": "Order count",
	"sales.vat": "Output VAT",
	"inventory.availableUnits": "Available stock (units)",
	"inventory.lowStockCount": "SKUs below stock threshold",
	"ledger.balance": "Ledger balance",
	"purchasing.openOrders": "Open purchase orders",
	"purchasing.openValue": "Open purchase order value",
};

/** Locale key for a metric label; unknown legacy values pass through. */
export function metricLabelKey(metric: string): string {
	return isMetricKey(metric) ? METRIC_LABEL_KEYS[metric] : metric;
}

/** English fallback label for a metric; unknown values pass through. */
export function metricLabelEn(metric: string): string {
	return isMetricKey(metric) ? METRIC_LABELS_EN[metric] : metric;
}

/** DATA-01 / DATA-09: a named, catalogued metric definition. */
export interface ReportDefinition {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant code, e.g. RPT-SALES-DAILY. */
	code: string;
	name: string;
	/**
	 * Locale key (mer.system.seeded.*) when this is a system-seeded
	 * definition; clients render the name in the selected language.
	 * Absent for user-entered names, which render verbatim.
	 */
	nameKey?: string;
	/** Catalog grouping (DATA-09): sales / inventory / finance / purchasing. */
	category: string;
	metric: MetricKey;
	/** Optional scope: one warehouse for sales/inventory metrics. */
	warehouseId?: string;
	/** Required for ledger.balance: the ledger account code. */
	accountCode?: string;
	/** Default aggregation window in days when a run gives no range. */
	windowDays: number;
	/** DATA-02: pinned to the store dashboard feed. */
	dashboard: boolean;
	active: boolean;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export interface ReportBreakdownRow {
	/** Day key (YYYY-MM-DD) or dimension key of the slice. */
	key: string;
	value: number;
}

/** One executed report: the figure, its slices and its sources. */
export interface ReportRun {
	id: string;
	tenantId: string;
	definitionId: string;
	metric: MetricKey;
	/** Window start (inclusive), epoch milliseconds. */
	from: number;
	/** Window end (exclusive), epoch milliseconds. */
	to: number;
	value: number;
	breakdown: ReportBreakdownRow[];
	/** Ids of the source documents the figure aggregates (capped). */
	sourceRefs: string[];
	/** CSV rendering of the breakdown (DATA-10 export). */
	csv: string;
	correlationId: string;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

export type ReportChannel = "in-app" | "email" | "sms" | "zalo";

export type ScheduleFrequency = "daily" | "weekly";

export interface ScheduleDelivery {
	runId: string;
	/** Epoch milliseconds. */
	at: number;
	delivered: boolean;
	detail?: string;
}

/** DATA-10: a recurring report delivery through the notifier seam. */
export interface ScheduledReport {
	id: string;
	tenantId: string;
	definitionId: string;
	name: string;
	/** Locale key for system-seeded schedules; see ReportDefinition. */
	nameKey?: string;
	frequency: ScheduleFrequency;
	channel: ReportChannel;
	recipients: string[];
	/** Next due slot, epoch milliseconds. */
	nextRunAt: number;
	lastRunId?: string;
	lastDeliveredAt?: number;
	deliveryLog: ScheduleDelivery[];
	active: boolean;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type AlertOperator = "gt" | "gte" | "lt" | "lte";

export type AlertSeverity = "info" | "warning" | "critical";

export type AlertMode = "threshold" | "anomaly";

/**
 * DATA-11 / DATA-06: an alert rule. In threshold mode the metric is
 * compared against `threshold` with `operator`. In anomaly mode the
 * current window is compared against the immediately preceding
 * baseline window and the rule fires when the relative deviation
 * reaches `deviationPct` percent.
 */
export interface AlertRule {
	id: string;
	tenantId: string;
	name: string;
	/** Locale key for system-seeded rules; see ReportDefinition. */
	nameKey?: string;
	metric: MetricKey;
	warehouseId?: string;
	accountCode?: string;
	windowDays: number;
	mode: AlertMode;
	operator: AlertOperator;
	threshold: number;
	/** Anomaly mode: baseline window length in days (default = windowDays). */
	baselineWindowDays?: number;
	/** Anomaly mode: deviation percent that triggers the alert. */
	deviationPct?: number;
	severity: AlertSeverity;
	channel: ReportChannel;
	/** Recipients the alert is delivered to through the notifier seam. */
	recipients: string[];
	/** Minutes between two triggerings of the same grouped alert. */
	cooldownMinutes: number;
	active: boolean;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type AlertStatus = "open" | "acknowledged" | "escalated" | "resolved";

export interface AlertHistoryEntry {
	/** Epoch milliseconds. */
	at: number;
	action: string;
	actorId?: string;
	note?: string;
}

/**
 * DATA-04 / DATA-11 / DATA-NC01..04: one grouped alert per rule and
 * subject. Repeated breaches inside the evaluation stream fold into
 * the same instance — occurrenceCount, first/last seen — instead of
 * spawning a card per event; a breach after resolution reopens the
 * instance and keeps the full history.
 */
export interface AlertInstance {
	id: string;
	tenantId: string;
	ruleId: string;
	/** Grouping key: rule + metric subject (DATA-NC01). */
	dedupeKey: string;
	metric: MetricKey;
	/** Latest observed metric value. */
	value: number;
	/** Threshold or deviation percent the rule fired against. */
	limit: number;
	status: AlertStatus;
	severity: AlertSeverity;
	occurrenceCount: number;
	firstSeenAt: number;
	lastSeenAt: number;
	/** Last time the alert actually triggered (notified + event). */
	lastTriggeredAt: number;
	reopenedCount: number;
	assigneeId?: string;
	acknowledgedBy?: string;
	acknowledgedAt?: number;
	escalationLevel: number;
	escalatedAt?: number;
	resolvedAt?: number;
	/** Source documents behind the latest evaluation (DATA-04-T1). */
	sourceRefs: string[];
	history: AlertHistoryEntry[];
	createdAt: number;
	updatedAt: number;
}

/**
 * Locale keys for alert severity labels, reusing the dashboard
 * severity labels already shipped in en/vi
 * (`mer.dashboard.severity.*`) so params never carry the raw
 * `info`/`warning`/`critical` token into a rendered sentence.
 */
export const SEVERITY_LABEL_KEYS: Readonly<Record<AlertSeverity, string>> = {
	info: "mer.dashboard.severity.info",
	warning: "mer.dashboard.severity.warning",
	critical: "mer.dashboard.severity.critical",
};

/** English fallback severity labels mirroring the en resource. */
export const SEVERITY_LABELS_EN: Readonly<Record<AlertSeverity, string>> = {
	info: "Information",
	warning: "Warning",
	critical: "Critical",
};

export function severityLabelKey(severity: string): string {
	return severity in SEVERITY_LABEL_KEYS
		? SEVERITY_LABEL_KEYS[severity as AlertSeverity]
		: severity;
}

export function severityLabelEn(severity: string): string {
	return severity in SEVERITY_LABELS_EN
		? SEVERITY_LABELS_EN[severity as AlertSeverity]
		: severity;
}

/**
 * Localised display descriptor for one alert instance, derived on
 * read from the stored metric/value/limit/severity (plus the rule
 * name when the rule still exists). Nothing here is persisted, so
 * instances written before this descriptor existed — rows that only
 * carry metric/value/limit — render correctly in en and vi without
 * a reseed or migration.
 *
 * Rendering contract for clients: render `titleKey` with
 * `titleParams`; a param value that is itself a locale key
 * (`mer.*`, here `v0`/`metricKey` and `severityKey`) must be
 * translated first, then interpolated. `title` is the legacy
 * verbatim fallback and already uses the English metric label, so
 * it never shows the technical metric key either.
 */
export interface AlertTitleDescriptor {
	/** Legacy verbatim title (English metric label, no technical key). */
	title: string;
	titleKey: string;
	titleParams: Record<string, string | number>;
	/** Raw metric key, for logic/drill-down — never for display. */
	metric: MetricKey;
	/** Locale key of the metric label (same value as titleParams.v0). */
	metricKey: string;
	severityKey: string;
	/** Rule name verbatim, when the rule still exists. */
	ruleName?: string;
	/** Locale key for a system-seeded rule name, when known. */
	ruleNameKey?: string;
}

/** An alert instance as returned by the API: stored row + descriptor. */
export type AlertInstanceView = AlertInstance & AlertTitleDescriptor;

export function describeAlertInstance(
	instance: Pick<AlertInstance, "metric" | "value" | "limit" | "severity">,
	rule?: Pick<AlertRule, "name" | "nameKey">,
): AlertTitleDescriptor {
	const metricKey = metricLabelKey(instance.metric);
	const severityKey = severityLabelKey(instance.severity);
	const ruleNameKey =
		rule?.nameKey ??
		(rule ? seededReportingNameKey({ name: rule.name }) : undefined);
	return {
		title: `${metricLabelEn(instance.metric)}: ${instance.value} — threshold ${instance.limit}`,
		titleKey: "mer.system.inbox.alertTitle",
		titleParams: {
			v0: metricKey,
			v1: instance.value,
			v2: instance.limit,
			metric: instance.metric,
			metricKey,
			value: instance.value,
			limit: instance.limit,
			severity: instance.severity,
			severityKey,
			...(rule ? { ruleName: rule.name } : {}),
			...(ruleNameKey ? { ruleNameKey } : {}),
		},
		metric: instance.metric,
		metricKey,
		severityKey,
		...(rule ? { ruleName: rule.name } : {}),
		...(ruleNameKey ? { ruleNameKey } : {}),
	};
}

const SEVERITY_RANK: Readonly<Record<AlertSeverity, number>> = {
	info: 0,
	warning: 1,
	critical: 2,
};

const STATUS_RANK: Readonly<Record<AlertStatus, number>> = {
	resolved: 0,
	open: 1,
	acknowledged: 2,
	escalated: 3,
};

/**
 * Collapse alert instances that say the same thing — same metric,
 * same observed value, same limit — into one representative row.
 * Distinct rules can legitimately watch the same metric+threshold
 * (own cooldown, recipients, lifecycle), so instances stay separate
 * records; but a work queue must not show the identical breach once
 * per rule (e.g. three seeded low-stock rules at limit 0). The
 * representative is the most severe, then most escalated, then
 * earliest-seen instance; the rest ride along as `duplicates` so
 * callers can surface a count and drill into every instance.
 * Instances differing in value or limit are never merged: a new
 * value or a stricter threshold is a different signal.
 */
export function dedupeAlertInstances<T extends AlertInstance>(
	instances: readonly T[],
): { instance: T; duplicates: T[] }[] {
	const groups = new Map<string, T[]>();
	for (const instance of instances) {
		const key = `${instance.metric}|${instance.value}|${instance.limit}`;
		const group = groups.get(key);
		if (group) group.push(instance);
		else groups.set(key, [instance]);
	}
	return [...groups.values()].map((group) => {
		const sorted = [...group].sort(
			(a, b) =>
				SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
				STATUS_RANK[b.status] - STATUS_RANK[a.status] ||
				a.firstSeenAt - b.firstSeenAt,
		);
		return { instance: sorted[0]!, duplicates: sorted.slice(1) };
	});
}

/** A computed metric value kept for dashboards and rule evaluation. */
export interface MetricSnapshot {
	id: string;
	tenantId: string;
	metric: MetricKey;
	warehouseId?: string;
	accountCode?: string;
	from: number;
	to: number;
	value: number;
	/** Epoch milliseconds the value was computed at. */
	computedAt: number;
}

/** One UTC calendar day of the read-only sales time series. */
export interface SalesTimeSeriesPoint {
	/** UTC day key, YYYY-MM-DD. */
	date: string;
	/** Revenue (integer VND), returned orders excluded. */
	revenue: number;
	/** Order count, returned orders excluded. */
	orders: number;
}

/**
 * Read-only daily sales series for dashboard charts: one point per UTC
 * day (oldest first, empty days are real zeros), computed live from POS
 * orders with the same returned-order rule as the sales.total /
 * sales.orders metrics. Reading it writes nothing — no run, snapshot,
 * audit row or event.
 */
export interface SalesTimeSeries {
	days: number;
	/** Window start (inclusive), epoch milliseconds (UTC midnight). */
	from: number;
	/** Window end (exclusive), epoch milliseconds. */
	to: number;
	points: SalesTimeSeriesPoint[];
	totalRevenue: number;
	totalOrders: number;
}

/**
 * Chart feed for template_admin report/dashboard components
 * (ApexCharts line/bar/area/sparkline/heatmap, donut/pie/radial,
 * KPI widgets). Only flow metrics can be bucketed over time —
 * sales.total / sales.orders / sales.vat are computed from POS
 * orders by their real createdAt; snapshot metrics (inventory,
 * ledger, open purchasing) have no honest history and are rejected
 * for series instead of being repeated across buckets.
 */
export type ChartMetricKey = "sales.total" | "sales.orders" | "sales.vat";

export const CHART_METRIC_KEYS: readonly ChartMetricKey[] = [
	"sales.total",
	"sales.orders",
	"sales.vat",
];

export function isChartMetricKey(value: unknown): value is ChartMetricKey {
	return (
		typeof value === "string" &&
		(CHART_METRIC_KEYS as readonly string[]).includes(value)
	);
}

export interface ChartCategory {
	/** Bucket key: YYYY-MM-DD (day/week), YYYY-MM, YYYY-Qn, YYYY. */
	key: string;
	/** Axis label: dd/MM, MM/yyyy, Qn/yyyy or yyyy. */
	label: string;
	/** Bucket start (inclusive), epoch milliseconds (UTC). */
	bucketStart: number;
}

export interface ChartSeries {
	key: ChartMetricKey;
	/** Locale key for the series name (mer.dashboard.metric.*). */
	nameKey: string;
	unit: "VND" | "count";
	/** One value per category, zero-filled, oldest first. */
	data: number[];
	/** Same-length comparison series, or null when compare=none. */
	compareData: number[] | null;
}

export interface ChartMetricTotal {
	value: number;
	compareValue: number | null;
	delta: number | null;
	deltaPercent: number | null;
}

export interface ChartTimeSeries {
	granularity: string;
	timezone: "UTC";
	range: { from: number; to: number };
	compareRange: { from: number; to: number } | null;
	categories: ChartCategory[];
	series: ChartSeries[];
	totals: Partial<Record<ChartMetricKey, ChartMetricTotal>>;
}

export type ChartBreakdownGroupBy = "paymentMethod" | "warehouse" | "status";

export interface ChartBreakdownItem {
	key: string;
	value: number;
	/** Share of the total, 0–100, two decimals. */
	percent: number;
	compareValue: number | null;
	deltaPercent: number | null;
}

export interface ChartBreakdown {
	metric: ChartMetricKey;
	groupBy: ChartBreakdownGroupBy;
	unit: "VND" | "count";
	range: { from: number; to: number };
	compareRange: { from: number; to: number } | null;
	/** ApexCharts donut/pie shape: labels[i] pairs with series[i]. */
	labels: string[];
	series: number[];
	total: number;
	items: ChartBreakdownItem[];
}

export interface ChartKpi {
	key: ChartMetricKey;
	nameKey: string;
	unit: "VND" | "count";
	value: number;
	compareValue: number | null;
	delta: number | null;
	deltaPercent: number | null;
	/** Bucket values for the KPI card sparkline, oldest first. */
	sparkline: number[];
}

export interface ChartKpis {
	granularity: string;
	timezone: "UTC";
	range: { from: number; to: number };
	compareRange: { from: number; to: number } | null;
	categories: ChartCategory[];
	items: ChartKpi[];
}

export type PurchaseSuggestionStatus = "open" | "accepted" | "rejected";

/**
 * DATA-05: a purchase suggestion with its arithmetic exposed.
 * suggestedQuantity = max(0, demand − onHand − inTransitOnTime)
 * + safetyStock. Late in-transit quantities are shown but never
 * counted toward coverage, because they cannot be relied on.
 */
export interface PurchaseSuggestion {
	id: string;
	tenantId: string;
	sku: string;
	/** Warehouse the suggestion is scoped to, when not tenant-wide. */
	warehouseId?: string;
	/** Units sold inside the demand window. */
	demandUnits: number;
	windowDays: number;
	/** Available units right now. */
	onHand: number;
	/** Open PO remainder expected to arrive on time. */
	inTransitOnTime: number;
	/** Open PO remainder already past its expected date. */
	inTransitLate: number;
	safetyStock: number;
	suggestedQuantity: number;
	/** The arithmetic, in words, exactly as computed. */
	explanation: string;
	status: PurchaseSuggestionStatus;
	feedbackNote?: string;
	/** Quantity actually ordered, when the buyer reports the outcome. */
	actualOrderedQuantity?: number;
	decidedBy?: string;
	createdAt: number;
	updatedAt: number;
}

/** DATA-08: aggregate quality of the suggestion engine. */
export interface SuggestionQuality {
	total: number;
	open: number;
	accepted: number;
	rejected: number;
	/** accepted / (accepted + rejected); 0 when nothing decided yet. */
	acceptanceRate: number;
	/** Mean |actual − suggested| / suggested over decided suggestions. */
	meanDeviationPct: number;
}

/**
 * System-seeded reporting names (seed-demo-data / seed-extended) mapped
 * to locale keys. Definitions match on stable code AND the exact
 * seeded name, so a user record reusing a seeded code with its own
 * name stays verbatim; schedules/rules (no code) match on their exact
 * distinctive seeded name. Rows seeded before nameKey existed derive
 * their key from this catalog on read; any other (user-entered) name
 * has no key and is rendered verbatim in every language.
 */
const SEEDED_DEFINITIONS: Readonly<
	Record<string, { name: string; nameKey: string }>
> = {
	"SALES-TOTAL": {
		name: "Doanh thu bán hàng",
		nameKey: "mer.system.seeded.salesRevenueReport",
	},
	"SALES-ORDERS": {
		name: "Số đơn bán hàng",
		nameKey: "mer.system.seeded.salesOrdersReport",
	},
	"INV-AVAILABLE": {
		name: "Tồn kho khả dụng",
		nameKey: "mer.system.seeded.availableInventoryReport",
	},
	"INV-LOW-STOCK": {
		name: "Mặt hàng sắp hết",
		nameKey: "mer.system.seeded.lowStockReport",
	},
	"SEED-EXT-SALES": {
		name: "Seed mở rộng · Doanh thu",
		nameKey: "mer.system.seeded.seedExtRevenue",
	},
	"SEED-EXT-LOW-STOCK": {
		name: "Seed mở rộng · Sắp hết hàng",
		nameKey: "mer.system.seeded.seedExtLowStock",
	},
	"SEED-EXT-OPEN-PO": {
		name: "Seed mở rộng · Đơn mua đang mở",
		nameKey: "mer.system.seeded.seedExtOpenPurchaseOrders",
	},
};

export const SEEDED_REPORTING_NAME_KEYS: Readonly<Record<string, string>> = {
	"Cảnh báo sắp hết hàng": "mer.system.seeded.lowStockAlertRule",
	"Seed mở rộng · Báo cáo tuần": "mer.system.seeded.seedExtWeeklyReport",
	"Seed mở rộng · Cảnh báo tồn kho": "mer.system.seeded.seedExtStockAlert",
	"Seed mở rộng · Cảnh báo tồn kho 2": "mer.system.seeded.seedExtStockAlert2",
	"Seed mở rộng · Cảnh báo tồn kho 3": "mer.system.seeded.seedExtStockAlert3",
};

/** Locale key for a known system-seeded reporting record, if any. */
export function seededReportingNameKey(record: {
	code?: string;
	name: string;
}): string | undefined {
	const byCode = record.code ? SEEDED_DEFINITIONS[record.code] : undefined;
	if (byCode) return byCode.name === record.name ? byCode.nameKey : undefined;
	return SEEDED_REPORTING_NAME_KEYS[record.name];
}
