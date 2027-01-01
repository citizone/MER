import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	matchesSearch,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type { AccountingService } from "../../../../finance/modules/accounting/application/accounting.service";
import type { PosSalesService } from "../../../../sales/modules/pos-sales/application/pos-sales.service";
import type { PosOrder } from "../../../../sales/modules/pos-sales/domain/order";
import type { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import type { StockBalance } from "../../../../supply/modules/catalog-inventory/domain/inventory";
import type { PurchasingService } from "../../../../supply/modules/purchasing/application/purchasing.service";
import { priceLine } from "../../../../supply/modules/purchasing/domain/purchasing";
import {
	assertChartCompare,
	assertChartGranularity,
	buildChartBuckets,
	chartBucketKeyFor,
	chartCompareRange,
	chartDeltaPercent,
	resolveChartRange,
	type ChartBucket,
	type ChartCompare,
	type ChartGranularity,
} from "../../../../../shared/chart-buckets";
import {
	CHART_METRIC_KEYS,
	describeAlertInstance,
	isChartMetricKey,
	isMetricKey,
	metricLabelEn,
	metricLabelKey,
	seededReportingNameKey,
	severityLabelEn,
	severityLabelKey,
	type AlertInstance,
	type AlertInstanceView,
	type AlertOperator,
	type AlertRule,
	type ChartBreakdown,
	type ChartBreakdownGroupBy,
	type ChartKpis,
	type ChartMetricKey,
	type ChartMetricTotal,
	type ChartTimeSeries,
	type MetricKey,
	type MetricSnapshot,
	type PurchaseSuggestion,
	type ReportBreakdownRow,
	type ReportDefinition,
	type ReportRun,
	type SalesTimeSeries,
	type ScheduledReport,
	type SuggestionQuality,
} from "../domain/reporting-alerts";
import type { ReportingAlertsStore } from "./reporting-alerts-store";
import {
	MockReportingNotifier,
	type ReportingNotifier,
} from "./reporting-notifier";

export interface ReportingAlertsServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Sales figures are read from POS orders, never from POS tables. */
	posSales?: PosSalesService;
	/** Stock figures are read from inventory balances. */
	inventory?: CatalogInventoryService;
	/** Open purchase orders (DATA-05 in-transit) via purchasing. */
	purchasing?: PurchasingService;
	/** Ledger figures via accounting (getLedger / trial balance). */
	accounting?: AccountingService;
	/** Delivery seam for schedules + alerts; defaults to the mock. */
	notifier?: ReportingNotifier;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

/** Only system locale keys may be attached to a record name. */
const NAME_KEY_PATTERN = /^mer\.system\.[a-zA-Z][\w.]*$/;

function assertNameKey(value: unknown): string | undefined {
	if (value === undefined || value === null) return undefined;
	if (typeof value !== "string" || !NAME_KEY_PATTERN.test(value)) {
		throw new ApiError(
			"INVALID_NAME_KEY",
			"nameKey must be a mer.system.* locale key",
			400,
		);
	}
	return value;
}

/**
 * Attach the seeded-name locale key to a record that predates nameKey
 * (or was created without one). User-entered names derive nothing and
 * stay verbatim; the stored record is never mutated on read.
 */
function withSeededNameKey<
	T extends { name: string; nameKey?: string | null; code?: string },
>(record: T): T {
	if (record.nameKey) return record;
	const nameKey = seededReportingNameKey(record);
	return nameKey ? { ...record, nameKey } : record;
}

/** nameKey for an update: explicit value wins, a rename re-derives. */
function updatedNameKey(
	current: { name: string; nameKey?: string | null; code?: string },
	input: { name?: string; nameKey?: string | null },
): string | undefined {
	if (input.nameKey !== undefined) return assertNameKey(input.nameKey);
	if (input.name !== undefined && input.name !== current.name) {
		// A rename makes the name user-entered: derive only from the new
		// name itself, never from the record's seeded code.
		return seededReportingNameKey({ name: input.name });
	}
	return current.nameKey ?? seededReportingNameKey(current);
}

const DAY_MS = 86_400_000;
const SOURCE_REF_CAP = 100;

function dayKey(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

function periodOf(ms: number): string {
	return new Date(ms).toISOString().slice(0, 7);
}

function assertWindowDays(value: unknown, field: string): number {
	if (
		typeof value !== "number" ||
		!Number.isInteger(value) ||
		value < 1 ||
		value > 365
	) {
		throw new ApiError(
			"INVALID_WINDOW",
			`${field} must be an integer number of days between 1 and 365`,
			400,
		);
	}
	return value;
}

export interface ChartQueryInput {
	/** Comma-joined or repeated metric keys; default sales.total+orders. */
	metrics?: string[];
	granularity?: string;
	/** YYYY-MM-DD (to is inclusive), ISO datetime, or epoch ms. */
	from?: string;
	to?: string;
	compare?: string;
	warehouseId?: string;
	/** Test seam: "now" for the default window. */
	at?: number;
}

function assertChartMetrics(metrics: string[] | undefined): ChartMetricKey[] {
	if (metrics === undefined || metrics.length === 0) {
		return ["sales.total", "sales.orders"];
	}
	const unique = [...new Set(metrics.map((entry) => entry.trim()))].filter(
		(entry) => entry !== "",
	);
	if (unique.length === 0) return ["sales.total", "sales.orders"];
	for (const metric of unique) {
		if (!isChartMetricKey(metric)) {
			throw new ApiError(
				"INVALID_METRIC",
				`chart metrics must be flow metrics (${CHART_METRIC_KEYS.join("|")}); snapshot metrics have no time history`,
				400,
			);
		}
	}
	return unique as ChartMetricKey[];
}

function assertChartGroupBy(value: string | undefined): ChartBreakdownGroupBy {
	if (value === undefined || value === "") return "paymentMethod";
	if (
		value === "paymentMethod" ||
		value === "warehouse" ||
		value === "status"
	) {
		return value;
	}
	throw new ApiError(
		"INVALID_GROUP_BY",
		"groupBy must be one of paymentMethod|warehouse|status",
		400,
	);
}

function assertChartLimit(value: number | undefined): number {
	if (value === undefined) return 10;
	if (!Number.isInteger(value) || value < 1 || value > 50) {
		throw new ApiError(
			"INVALID_LIMIT",
			"limit must be an integer between 1 and 50",
			400,
		);
	}
	return value;
}

function chartUnit(metric: ChartMetricKey): "VND" | "count" {
	return metric === "sales.orders" ? "count" : "VND";
}

function chartAmount(order: PosOrder, metric: ChartMetricKey): number {
	return metric === "sales.total"
		? order.total
		: metric === "sales.vat"
			? order.vatAmount
			: 1;
}

function toCategory(bucket: ChartBucket): {
	key: string;
	label: string;
	bucketStart: number;
} {
	return { key: bucket.key, label: bucket.label, bucketStart: bucket.start };
}

/** Fold orders into zero-filled per-metric bucket arrays. */
function bucketizeOrders(
	orders: PosOrder[],
	buckets: ChartBucket[],
	granularity: ChartGranularity,
	range: { from: number; to: number },
): Record<ChartMetricKey, number[]> {
	const indexByKey = new Map(buckets.map((bucket, i) => [bucket.key, i]));
	const data: Record<ChartMetricKey, number[]> = {
		"sales.total": buckets.map(() => 0),
		"sales.orders": buckets.map(() => 0),
		"sales.vat": buckets.map(() => 0),
	};
	for (const order of orders) {
		if (order.createdAt < range.from || order.createdAt >= range.to)
			continue;
		const index = indexByKey.get(
			chartBucketKeyFor(order.createdAt, granularity),
		);
		if (index === undefined) continue;
		for (const metric of CHART_METRIC_KEYS) {
			const values = data[metric];
			values[index] = (values[index] ?? 0) + chartAmount(order, metric);
		}
	}
	return data;
}

/** Comparison windows can differ by a bucket (leap years); align by index. */
function alignSeries(values: number[], length: number): number[] {
	if (values.length === length) return values;
	const aligned = values.slice(0, length);
	while (aligned.length < length) aligned.push(0);
	return aligned;
}

function chartTotal(
	values: number[],
	compared: number[] | null,
): ChartMetricTotal {
	const value = values.reduce((sum, entry) => sum + entry, 0);
	const compareValue =
		compared === null
			? null
			: compared.reduce((sum, entry) => sum + entry, 0);
	return {
		value,
		compareValue,
		delta: compareValue === null ? null : value - compareValue,
		deltaPercent: chartDeltaPercent(value, compareValue),
	};
}

function assertNonNegativeInt(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_NUMBER",
			`${field} must be a non-negative integer`,
			400,
		);
	}
	return value;
}

/** Accent/whitespace/case-insensitive match for admin auto-search (`q`). */
function matchesQuery(
	query: string | undefined,
	...fields: (string | undefined)[]
): boolean {
	return matchesSearch(query, ...fields);
}

function assertRecipients(value: unknown): string[] {
	if (value === undefined) return [];
	if (
		!Array.isArray(value) ||
		value.some((entry) => typeof entry !== "string")
	) {
		throw new ApiError(
			"INVALID_RECIPIENTS",
			"recipients must be an array of strings",
			400,
		);
	}
	return value;
}

interface MetricQueryShape {
	metric: MetricKey;
	warehouseId?: string;
	accountCode?: string;
}

interface MetricComputation {
	value: number;
	breakdown: ReportBreakdownRow[];
	sourceRefs: string[];
}

function renderCsv(breakdown: ReportBreakdownRow[]): string {
	const lines = ["key,value"];
	for (const row of breakdown) lines.push(`${row.key},${row.value}`);
	return lines.join("\n");
}

function compare(
	value: number,
	operator: AlertOperator,
	limit: number,
): boolean {
	switch (operator) {
		case "gt":
			return value > limit;
		case "gte":
			return value >= limit;
		case "lt":
			return value < limit;
		case "lte":
			return value <= limit;
	}
}

/**
 * Reporting & Alerts application service (DATA). Definitions name a
 * metric once (DATA-01) and every surface — ad-hoc runs, the store
 * dashboard feed (DATA-02), scheduled deliveries (DATA-10), alert
 * rules (DATA-11) and anomaly scans (DATA-06) — evaluates that same
 * metric through this service, so a figure means the same thing
 * everywhere. All figures are computed live through the owning
 * modules' services; the module never reads another module's store.
 */
export class ReportingAlertsService {
	private readonly notifier: ReportingNotifier;

	constructor(
		private readonly store: ReportingAlertsStore,
		private readonly deps: ReportingAlertsServiceDeps = {},
	) {
		this.notifier = deps.notifier ?? new MockReportingNotifier();
	}

	// ── Definitions (DATA-01 / DATA-09) ────────────────────────────────

	createDefinition(
		tenantId: string,
		input: {
			code: string;
			name: string;
			nameKey?: string | null;
			category: string;
			metric: MetricKey;
			warehouseId?: string;
			accountCode?: string;
			windowDays?: number;
			dashboard?: boolean;
		},
		options: CallOptions = {},
	): ReportDefinition {
		const code = assertNonEmptyString(input.code, "code").toUpperCase();
		if (this.store.findDefinitionByCode(tenantId, code)) {
			throw new ApiError(
				"REPORT_CODE_TAKEN",
				`Report code already exists: ${code}`,
				409,
			);
		}
		if (!isMetricKey(input.metric)) {
			throw new ApiError(
				"INVALID_METRIC",
				`Unknown metric: ${String(input.metric)}`,
				400,
			);
		}
		if (input.metric === "ledger.balance" && !input.accountCode) {
			throw new ApiError(
				"METRIC_CONFIG_INVALID",
				"ledger.balance requires an accountCode",
				400,
			);
		}
		const now = Date.now();
		const definition: ReportDefinition = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			code,
			name: assertNonEmptyString(input.name, "name"),
			nameKey:
				assertNameKey(input.nameKey) ??
				seededReportingNameKey({ code, name: input.name }),
			category: assertNonEmptyString(input.category, "category"),
			metric: input.metric,
			warehouseId: input.warehouseId,
			accountCode: input.accountCode,
			windowDays:
				input.windowDays === undefined
					? 30
					: assertWindowDays(input.windowDays, "windowDays"),
			dashboard: input.dashboard ?? false,
			active: true,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertDefinition(definition);
		this.audit(
			tenantId,
			options,
			"reporting.definition-created",
			definition.id,
			{
				code: definition.code,
				metric: definition.metric,
			},
		);
		return definition;
	}

	listDefinitions(
		tenantId: string,
		filter: { category?: string; dashboard?: boolean; q?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ReportDefinition> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listDefinitions(tenantId)
			.filter((entry) => {
				if (
					filter.category !== undefined &&
					normalizeSearchText(entry.category) !==
						normalizeSearchText(filter.category)
				)
					return false;
				if (
					filter.dashboard !== undefined &&
					entry.dashboard !== filter.dashboard
				)
					return false;
				return matchesQuery(
					filter.q,
					entry.name,
					entry.code,
					entry.category,
				);
			})
			// Admin lists are newest first (docs/admin-ui-principles.md).
			.sort(
				(a, b) =>
					b.createdAt - a.createdAt || a.code.localeCompare(b.code),
			);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched
				.slice(start, start + query.pageSize)
				.map((entry) => withSeededNameKey(entry)),
			matched.length,
			query,
		);
	}

	getDefinition(tenantId: string, definitionId: string): ReportDefinition {
		const definition = this.store.findDefinition(tenantId, definitionId);
		if (!definition) {
			throw new ApiError(
				"REPORT_DEFINITION_NOT_FOUND",
				"Report definition not found",
				404,
			);
		}
		return withSeededNameKey(definition);
	}

	updateDefinition(
		tenantId: string,
		definitionId: string,
		input: Partial<{
			name: string;
			nameKey: string | null;
			category: string;
			warehouseId?: string;
			accountCode?: string;
			windowDays: number;
			dashboard: boolean;
			active: boolean;
		}>,
		options: CallOptions = {},
	): ReportDefinition {
		const current = this.getDefinition(tenantId, definitionId);
		const updated: ReportDefinition = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			nameKey: updatedNameKey(current, input),
			category:
				input.category === undefined
					? current.category
					: assertNonEmptyString(input.category, "category"),
			warehouseId:
				input.warehouseId === undefined
					? current.warehouseId
					: input.warehouseId,
			accountCode:
				input.accountCode === undefined
					? current.accountCode
					: input.accountCode,
			windowDays:
				input.windowDays === undefined
					? current.windowDays
					: assertWindowDays(input.windowDays, "windowDays"),
			dashboard: input.dashboard ?? current.dashboard,
			active: input.active ?? current.active,
			updatedAt: Date.now(),
		};
		this.store.updateDefinition(updated);
		this.audit(
			tenantId,
			options,
			"reporting.definition-updated",
			updated.id,
			{
				code: updated.code,
			},
		);
		return updated;
	}

	deleteDefinition(
		tenantId: string,
		definitionId: string,
		options: CallOptions = {},
	): void {
		this.getDefinition(tenantId, definitionId);
		this.store.deleteDefinition(tenantId, definitionId);
		this.audit(
			tenantId,
			options,
			"reporting.definition-deleted",
			definitionId,
			{},
		);
	}

	// ── Runs (DATA-02 / DATA-03 / DATA-10) ─────────────────────────────

	runReport(
		tenantId: string,
		definitionId: string,
		input: { from?: number; to?: number } = {},
		options: CallOptions = {},
	): ReportRun {
		const definition = this.getDefinition(tenantId, definitionId);
		if (!definition.active) {
			throw new ApiError(
				"REPORT_INACTIVE",
				`Report definition is inactive: ${definition.code}`,
				409,
			);
		}
		// Windows are [from, to): the default end is now + 1ms so an
		// order recorded in the same millisecond as the run is inside
		// the window instead of falling on the excluded boundary.
		const to = input.to ?? Date.now() + 1;
		const from = input.from ?? to - definition.windowDays * DAY_MS;
		if (!(from < to)) {
			throw new ApiError("INVALID_WINDOW", "from must be before to", 400);
		}
		const computed = this.computeMetric(tenantId, definition, from, to);
		const run: ReportRun = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			definitionId: definition.id,
			metric: definition.metric,
			from,
			to,
			value: computed.value,
			breakdown: computed.breakdown,
			sourceRefs: computed.sourceRefs,
			csv: renderCsv(computed.breakdown),
			correlationId: options.correlationId ?? createCorrelationId(),
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertRun(run);
		this.snapshot(tenantId, definition, from, to, computed.value);
		this.audit(tenantId, options, "reporting.report-run", run.id, {
			definitionId: definition.id,
			metric: definition.metric,
			value: run.value,
		});
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `reporting.report-generated:${run.id}`,
				type: "reporting.report-generated",
				tenantId: tenantId.trim().toLowerCase(),
				correlationId: run.correlationId,
				actorId: options.actorId,
				payload: {
					runId: run.id,
					definitionId: definition.id,
					metric: definition.metric,
					value: run.value,
					from: run.from,
					to: run.to,
				},
			});
		}
		return run;
	}

	listRuns(
		tenantId: string,
		filter: { definitionId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ReportRun> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listRuns(tenantId)
			.filter(
				(entry) =>
					filter.definitionId === undefined ||
					entry.definitionId === filter.definitionId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getRun(tenantId: string, runId: string): ReportRun {
		const run = this.store.findRun(tenantId, runId);
		if (!run) {
			throw new ApiError(
				"REPORT_RUN_NOT_FOUND",
				"Report run not found",
				404,
			);
		}
		return run;
	}

	// ── Metric snapshots (DATA-02 dashboard feed) ──────────────────────

	getMetrics(
		tenantId: string,
		input: {
			metric?: MetricKey;
			warehouseId?: string;
			accountCode?: string;
			windowDays?: number;
		} = {},
	): MetricSnapshot[] {
		if (input.metric !== undefined && !isMetricKey(input.metric)) {
			throw new ApiError("INVALID_METRIC", "metric is invalid", 400);
		}
		const windowDays =
			input.windowDays === undefined
				? 30
				: assertWindowDays(input.windowDays, "windowDays");
		const to = Date.now() + 1; // [from, to): include this millisecond
		const from = to - windowDays * DAY_MS;
		const metrics: MetricKey[] = input.metric
			? [input.metric]
			: [
					"sales.total",
					"sales.orders",
					"sales.vat",
					"inventory.availableUnits",
					"inventory.lowStockCount",
					"purchasing.openOrders",
					"purchasing.openValue",
				];
		const snapshots: MetricSnapshot[] = [];
		for (const metric of metrics) {
			const query: MetricQueryShape = {
				metric,
				warehouseId: input.warehouseId,
				accountCode: input.accountCode,
			};
			const computed = this.computeMetric(tenantId, query, from, to);
			snapshots.push(
				this.snapshot(tenantId, query, from, to, computed.value),
			);
		}
		return snapshots;
	}

	/**
	 * Read-only daily sales series for dashboard charts. Unlike a report
	 * run or getMetrics this writes nothing (no run, snapshot, audit or
	 * event), so a dashboard page load can call it freely. Days are UTC
	 * calendar days — the same day keys the sales metrics fold over —
	 * oldest first with real zeros for empty days; returned orders are
	 * excluded, partially-returned count at their recorded total.
	 */
	getSalesTimeSeries(
		tenantId: string,
		input: { days?: number; at?: number } = {},
	): SalesTimeSeries {
		const days =
			input.days === undefined
				? 14
				: assertWindowDays(input.days, "days");
		if (days > 90) {
			throw new ApiError(
				"INVALID_WINDOW",
				"days must be an integer number of days between 1 and 90",
				400,
			);
		}
		const at = input.at ?? Date.now();
		const todayStart = Date.parse(`${dayKey(at)}T00:00:00.000Z`);
		const from = todayStart - (days - 1) * DAY_MS;
		const to = todayStart + DAY_MS;
		const byDay = new Map<string, { revenue: number; orders: number }>();
		for (let i = 0; i < days; i++) {
			byDay.set(dayKey(from + i * DAY_MS), { revenue: 0, orders: 0 });
		}
		for (const order of this.collectOrders(tenantId)) {
			if (order.status === "returned") continue;
			if (order.createdAt < from || order.createdAt >= to) continue;
			const point = byDay.get(dayKey(order.createdAt));
			if (!point) continue;
			point.revenue += order.total;
			point.orders += 1;
		}
		const points = [...byDay.entries()].map(([date, point]) => ({
			date,
			revenue: point.revenue,
			orders: point.orders,
		}));
		return {
			days,
			from,
			to,
			points,
			totalRevenue: points.reduce((sum, point) => sum + point.revenue, 0),
			totalOrders: points.reduce((sum, point) => sum + point.orders, 0),
		};
	}

	// ── Chart feed (template_admin report/dashboard components) ─────
	//
	// Read-only like getSalesTimeSeries: writes nothing. One contract
	// per component family — time-series (line/bar/area/sparkline/
	// heatmap), breakdown (donut/pie/radial/treemap/funnel), kpis
	// (KPI widgets + sparkline) — all bucketed by real day/week/
	// month/quarter/year over a caller range, with an optional
	// previous / previousYear comparison series.

	getChartTimeSeries(
		tenantId: string,
		input: ChartQueryInput = {},
	): ChartTimeSeries {
		const { granularity, compare, range, compareRange, buckets } =
			this.chartWindow(input);
		const metrics = assertChartMetrics(input.metrics);
		const orders = this.chartOrders(tenantId, input.warehouseId);
		const data = bucketizeOrders(orders, buckets, granularity, range);
		const compareBuckets = compareRange
			? buildChartBuckets(compareRange.from, compareRange.to, granularity)
			: null;
		const compareData =
			compareRange && compareBuckets
				? bucketizeOrders(
						orders,
						compareBuckets,
						granularity,
						compareRange,
					)
				: null;
		const totals: ChartTimeSeries["totals"] = {};
		const series = metrics.map((metric) => {
			const values = data[metric];
			const compared = compareData
				? alignSeries(compareData[metric], values.length)
				: null;
			totals[metric] = chartTotal(values, compared);
			return {
				key: metric,
				nameKey: metricLabelKey(metric),
				unit: chartUnit(metric),
				data: values,
				compareData: compared,
			};
		});
		return {
			granularity,
			timezone: "UTC",
			range,
			compareRange,
			categories: buckets.map(toCategory),
			series,
			totals,
		};
	}

	getChartBreakdown(
		tenantId: string,
		input: ChartQueryInput & {
			metric?: string;
			groupBy?: string;
			limit?: number;
		} = {},
	): ChartBreakdown {
		const { compareRange, range } = this.chartWindow(input);
		const metric: ChartMetricKey =
			assertChartMetrics(
				input.metric === undefined ? undefined : [input.metric],
			)[0] ?? "sales.total";
		const groupBy = assertChartGroupBy(input.groupBy);
		const limit = assertChartLimit(input.limit);
		const orders = this.chartOrders(tenantId, input.warehouseId);
		const fold = (window: { from: number; to: number }) => {
			const byKey = new Map<string, number>();
			for (const order of orders) {
				if (
					order.createdAt < window.from ||
					order.createdAt >= window.to
				) {
					continue;
				}
				const key =
					groupBy === "paymentMethod"
						? order.paymentMethod
						: groupBy === "warehouse"
							? order.warehouseId
							: order.status;
				byKey.set(
					key,
					(byKey.get(key) ?? 0) + chartAmount(order, metric),
				);
			}
			return byKey;
		};
		const current = fold(range);
		const compared = compareRange ? fold(compareRange) : null;
		const ranked = [...current.entries()].sort((a, b) => b[1] - a[1]);
		const total = ranked.reduce((sum, [, value]) => sum + value, 0);
		const head = ranked.slice(0, limit);
		const tail = ranked.slice(limit);
		if (tail.length > 0) {
			head.push([
				"__other",
				tail.reduce((sum, [, value]) => sum + value, 0),
			]);
		}
		const items = head.map(([key, value]) => {
			const compareValue =
				compared === null
					? null
					: key === "__other"
						? tail.reduce(
								(sum, [tailKey]) =>
									sum + (compared.get(tailKey) ?? 0),
								0,
							)
						: (compared.get(key) ?? 0);
			return {
				key,
				value,
				percent:
					total === 0
						? 0
						: Math.round((value / total) * 10_000) / 100,
				compareValue,
				deltaPercent: chartDeltaPercent(value, compareValue),
			};
		});
		return {
			metric,
			groupBy,
			unit: chartUnit(metric),
			range,
			compareRange,
			labels: items.map((item) => item.key),
			series: items.map((item) => item.value),
			total,
			items,
		};
	}

	getChartKpis(tenantId: string, input: ChartQueryInput = {}): ChartKpis {
		const series = this.getChartTimeSeries(tenantId, input);
		return {
			granularity: series.granularity,
			timezone: series.timezone,
			range: series.range,
			compareRange: series.compareRange,
			categories: series.categories,
			items: series.series.map((entry) => {
				const total = series.totals[entry.key] as ChartMetricTotal;
				return {
					key: entry.key,
					nameKey: entry.nameKey,
					unit: entry.unit,
					value: total.value,
					compareValue: total.compareValue,
					delta: total.delta,
					deltaPercent: total.deltaPercent,
					sparkline: entry.data,
				};
			}),
		};
	}

	private chartWindow(input: ChartQueryInput): {
		granularity: ChartGranularity;
		compare: ChartCompare;
		range: { from: number; to: number };
		compareRange: { from: number; to: number } | null;
		buckets: ChartBucket[];
	} {
		const granularity = assertChartGranularity(input.granularity);
		const compare = assertChartCompare(input.compare);
		const range = resolveChartRange({
			from: input.from,
			to: input.to,
			granularity,
			now: input.at,
		});
		return {
			granularity,
			compare,
			range,
			compareRange: chartCompareRange(range, granularity, compare),
			buckets: buildChartBuckets(range.from, range.to, granularity),
		};
	}

	/** POS orders for charting: returned orders excluded, as in metrics. */
	private chartOrders(tenantId: string, warehouseId?: string): PosOrder[] {
		return this.collectOrders(tenantId).filter(
			(order) =>
				order.status !== "returned" &&
				(warehouseId === undefined ||
					order.warehouseId === warehouseId),
		);
	}

	// ── Schedules (DATA-10) ────────────────────────────────────────────

	createSchedule(
		tenantId: string,
		input: {
			definitionId: string;
			name: string;
			nameKey?: string | null;
			frequency: "daily" | "weekly";
			channel: ScheduledReport["channel"];
			recipients: string[];
			nextRunAt?: number;
		},
		options: CallOptions = {},
	): ScheduledReport {
		this.getDefinition(tenantId, input.definitionId);
		if (input.frequency !== "daily" && input.frequency !== "weekly") {
			throw new ApiError(
				"INVALID_FREQUENCY",
				"frequency must be daily or weekly",
				400,
			);
		}
		const now = Date.now();
		const schedule: ScheduledReport = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			definitionId: input.definitionId,
			name: assertNonEmptyString(input.name, "name"),
			nameKey:
				assertNameKey(input.nameKey) ??
				seededReportingNameKey({ name: input.name }),
			frequency: input.frequency,
			channel: input.channel,
			recipients: assertRecipients(input.recipients),
			nextRunAt: input.nextRunAt ?? now,
			deliveryLog: [],
			active: true,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertSchedule(schedule);
		this.audit(
			tenantId,
			options,
			"reporting.schedule-created",
			schedule.id,
			{
				definitionId: schedule.definitionId,
				frequency: schedule.frequency,
			},
		);
		return schedule;
	}

	listSchedules(
		tenantId: string,
		filter: { q?: string } = {},
	): ScheduledReport[] {
		return this.store
			.listSchedules(tenantId)
			.filter((entry) => matchesQuery(filter.q, entry.name))
			.sort(
				(a, b) =>
					b.createdAt - a.createdAt || a.name.localeCompare(b.name),
			)
			.map((entry) => withSeededNameKey(entry));
	}

	getSchedule(tenantId: string, scheduleId: string): ScheduledReport {
		const schedule = this.store.findSchedule(tenantId, scheduleId);
		if (!schedule) {
			throw new ApiError(
				"REPORT_SCHEDULE_NOT_FOUND",
				"Scheduled report not found",
				404,
			);
		}
		return withSeededNameKey(schedule);
	}

	updateSchedule(
		tenantId: string,
		scheduleId: string,
		input: Partial<{
			name: string;
			nameKey: string | null;
			frequency: "daily" | "weekly";
			channel: ScheduledReport["channel"];
			recipients: string[];
			nextRunAt: number;
			active: boolean;
		}>,
		options: CallOptions = {},
	): ScheduledReport {
		const current = this.getSchedule(tenantId, scheduleId);
		const updated: ScheduledReport = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			nameKey: updatedNameKey(current, input),
			frequency: input.frequency ?? current.frequency,
			channel: input.channel ?? current.channel,
			recipients:
				input.recipients === undefined
					? current.recipients
					: assertRecipients(input.recipients),
			nextRunAt: input.nextRunAt ?? current.nextRunAt,
			active: input.active ?? current.active,
			updatedAt: Date.now(),
		};
		this.store.updateSchedule(updated);
		this.audit(
			tenantId,
			options,
			"reporting.schedule-updated",
			updated.id,
			{},
		);
		return updated;
	}

	deleteSchedule(
		tenantId: string,
		scheduleId: string,
		options: CallOptions = {},
	): void {
		this.getSchedule(tenantId, scheduleId);
		this.store.deleteSchedule(tenantId, scheduleId);
		this.audit(
			tenantId,
			options,
			"reporting.schedule-deleted",
			scheduleId,
			{},
		);
	}

	/**
	 * Generates and delivers every schedule whose slot is due. Each
	 * delivery is logged on the schedule and the next slot advances
	 * past now, so a second call in the same slot delivers nothing.
	 */
	runDueSchedules(
		tenantId: string,
		options: CallOptions = {},
	): { schedules: ScheduledReport[]; runs: ReportRun[] } {
		const now = Date.now();
		const stepMs = (frequency: "daily" | "weekly") =>
			frequency === "daily" ? DAY_MS : 7 * DAY_MS;
		const processed: ScheduledReport[] = [];
		const runs: ReportRun[] = [];
		for (const schedule of this.store.listSchedules(tenantId)) {
			if (!schedule.active || schedule.nextRunAt > now) continue;
			const run = this.runReport(
				tenantId,
				schedule.definitionId,
				{},
				options,
			);
			runs.push(run);
			const delivery = this.notifier.send({
				channel: schedule.channel,
				recipients: schedule.recipients,
				subject: `Scheduled report: ${schedule.name}`,
				subjectKey: "mer.system.notification.scheduledReportSubject",
				// Seeded schedules carry a nameKey: pass the key so the
				// subject renders in the recipient's language; a
				// user-entered name stays verbatim.
				subjectParams: {
					v0:
						schedule.nameKey ??
						seededReportingNameKey({ name: schedule.name }) ??
						schedule.name,
				},
				body: run.csv,
			});
			let nextRunAt = schedule.nextRunAt;
			while (nextRunAt <= now) nextRunAt += stepMs(schedule.frequency);
			const updated: ScheduledReport = {
				...schedule,
				nextRunAt,
				lastRunId: run.id,
				lastDeliveredAt: now,
				deliveryLog: [
					...schedule.deliveryLog,
					{
						runId: run.id,
						at: now,
						delivered: delivery.delivered,
						detail: delivery.detail,
					},
				],
				updatedAt: now,
			};
			this.store.updateSchedule(updated);
			processed.push(updated);
		}
		return { schedules: processed, runs };
	}

	// ── Alert rules (DATA-11 / DATA-06) ────────────────────────────────

	createRule(
		tenantId: string,
		input: {
			name: string;
			nameKey?: string | null;
			metric: MetricKey;
			warehouseId?: string;
			accountCode?: string;
			windowDays?: number;
			mode?: "threshold" | "anomaly";
			operator?: AlertOperator;
			threshold?: number;
			baselineWindowDays?: number;
			deviationPct?: number;
			severity?: AlertRule["severity"];
			channel?: AlertRule["channel"];
			recipients?: string[];
			cooldownMinutes?: number;
		},
		options: CallOptions = {},
	): AlertRule {
		if (!isMetricKey(input.metric)) {
			throw new ApiError(
				"INVALID_METRIC",
				`Unknown metric: ${String(input.metric)}`,
				400,
			);
		}
		if (input.metric === "ledger.balance" && !input.accountCode) {
			throw new ApiError(
				"METRIC_CONFIG_INVALID",
				"ledger.balance requires an accountCode",
				400,
			);
		}
		const mode = input.mode ?? "threshold";
		if (mode === "anomaly" && input.deviationPct === undefined) {
			throw new ApiError(
				"INVALID_RULE",
				"anomaly rules require deviationPct",
				400,
			);
		}
		if (mode === "threshold" && input.threshold === undefined) {
			throw new ApiError(
				"INVALID_RULE",
				"threshold rules require a threshold",
				400,
			);
		}
		const now = Date.now();
		const rule: AlertRule = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name"),
			nameKey:
				assertNameKey(input.nameKey) ??
				seededReportingNameKey({ name: input.name }),
			metric: input.metric,
			warehouseId: input.warehouseId,
			accountCode: input.accountCode,
			windowDays:
				input.windowDays === undefined
					? 1
					: assertWindowDays(input.windowDays, "windowDays"),
			mode,
			operator: input.operator ?? "gte",
			threshold: input.threshold ?? 0,
			baselineWindowDays: input.baselineWindowDays,
			deviationPct: input.deviationPct,
			severity: input.severity ?? "warning",
			channel: input.channel ?? "in-app",
			recipients: assertRecipients(input.recipients),
			cooldownMinutes:
				input.cooldownMinutes === undefined
					? 60
					: assertNonNegativeInt(
							input.cooldownMinutes,
							"cooldownMinutes",
						),
			active: true,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertRule(rule);
		this.audit(tenantId, options, "reporting.alert-rule-created", rule.id, {
			metric: rule.metric,
			mode: rule.mode,
		});
		return rule;
	}

	listRules(tenantId: string, filter: { q?: string } = {}): AlertRule[] {
		return this.store
			.listRules(tenantId)
			.filter((entry) => matchesQuery(filter.q, entry.name))
			.sort(
				(a, b) =>
					b.createdAt - a.createdAt || a.name.localeCompare(b.name),
			)
			.map((entry) => withSeededNameKey(entry));
	}

	getRule(tenantId: string, ruleId: string): AlertRule {
		const rule = this.store.findRule(tenantId, ruleId);
		if (!rule) {
			throw new ApiError(
				"ALERT_RULE_NOT_FOUND",
				"Alert rule not found",
				404,
			);
		}
		return withSeededNameKey(rule);
	}

	updateRule(
		tenantId: string,
		ruleId: string,
		input: Partial<{
			name: string;
			nameKey: string | null;
			metric: MetricKey;
			warehouseId?: string;
			accountCode?: string;
			windowDays: number;
			mode: AlertRule["mode"];
			operator: AlertOperator;
			threshold: number;
			baselineWindowDays?: number;
			deviationPct: number;
			severity: AlertRule["severity"];
			channel: AlertRule["channel"];
			recipients: string[];
			cooldownMinutes: number;
			active: boolean;
		}>,
		options: CallOptions = {},
	): AlertRule {
		const current = this.getRule(tenantId, ruleId);
		const metric = input.metric ?? current.metric;
		if (!isMetricKey(metric)) {
			throw new ApiError(
				"INVALID_METRIC",
				`Unknown metric: ${String(metric)}`,
				400,
			);
		}
		const accountCode =
			input.accountCode === undefined
				? current.accountCode
				: input.accountCode;
		if (metric === "ledger.balance" && !accountCode) {
			throw new ApiError(
				"METRIC_CONFIG_INVALID",
				"ledger.balance requires an accountCode",
				400,
			);
		}
		const mode = input.mode ?? current.mode;
		const deviationPct = input.deviationPct ?? current.deviationPct;
		if (mode === "anomaly" && deviationPct === undefined) {
			throw new ApiError(
				"INVALID_RULE",
				"anomaly rules require deviationPct",
				400,
			);
		}
		const updated: AlertRule = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			nameKey: updatedNameKey(current, input),
			metric,
			warehouseId:
				input.warehouseId === undefined
					? current.warehouseId
					: input.warehouseId,
			accountCode,
			windowDays:
				input.windowDays === undefined
					? current.windowDays
					: assertWindowDays(input.windowDays, "windowDays"),
			mode,
			operator: input.operator ?? current.operator,
			threshold: input.threshold ?? current.threshold,
			baselineWindowDays:
				input.baselineWindowDays === undefined
					? current.baselineWindowDays
					: input.baselineWindowDays,
			deviationPct,
			severity: input.severity ?? current.severity,
			channel: input.channel ?? current.channel,
			recipients:
				input.recipients === undefined
					? current.recipients
					: assertRecipients(input.recipients),
			cooldownMinutes:
				input.cooldownMinutes === undefined
					? current.cooldownMinutes
					: assertNonNegativeInt(
							input.cooldownMinutes,
							"cooldownMinutes",
						),
			active: input.active ?? current.active,
			updatedAt: Date.now(),
		};
		this.store.updateRule(updated);
		this.audit(
			tenantId,
			options,
			"reporting.alert-rule-updated",
			updated.id,
			{},
		);
		return updated;
	}

	deleteRule(
		tenantId: string,
		ruleId: string,
		options: CallOptions = {},
	): void {
		this.getRule(tenantId, ruleId);
		this.store.deleteRule(tenantId, ruleId);
		this.audit(
			tenantId,
			options,
			"reporting.alert-rule-deleted",
			ruleId,
			{},
		);
	}

	/**
	 * Evaluates every active rule once. Breaches fold into the grouped
	 * instance for the rule (DATA-NC01): inside the cooldown the
	 * occurrence is counted silently; past it the alert triggers
	 * again (notification + `reporting.alert-triggered`); a breach
	 * after resolution reopens the instance with its history intact.
	 */
	evaluateAlerts(
		tenantId: string,
		options: CallOptions = {},
	): { instances: AlertInstanceView[]; triggered: number } {
		const now = Date.now();
		const touched: AlertInstance[] = [];
		let triggered = 0;
		for (const rule of this.store.listRules(tenantId)) {
			if (!rule.active) continue;
			const to = now + 1; // [from, to): include this millisecond
			const from = to - rule.windowDays * DAY_MS;
			const current = this.computeMetric(tenantId, rule, from, to);
			this.snapshot(tenantId, rule, from, to, current.value);
			let breached = false;
			let observed = current.value;
			let limit = rule.threshold;
			if (rule.mode === "anomaly") {
				const baselineDays = rule.baselineWindowDays ?? rule.windowDays;
				const baseline = this.computeMetric(
					tenantId,
					rule,
					from - baselineDays * DAY_MS,
					from,
				);
				observed =
					baseline.value === 0
						? current.value > 0
							? 100
							: 0
						: Math.round(
								(Math.abs(current.value - baseline.value) /
									baseline.value) *
									100,
							);
				limit = rule.deviationPct ?? 0;
				breached =
					observed >= limit && current.value !== baseline.value;
			} else {
				breached = compare(
					current.value,
					rule.operator,
					rule.threshold,
				);
			}
			if (!breached) continue;
			const dedupeKey = [
				rule.id,
				rule.warehouseId ?? "*",
				rule.accountCode ?? "*",
			].join(":");
			// One grouped instance per rule: fold into the instance the
			// rule already owns even when its dedupeKey drifted (rule
			// scope edited since), preferring a still-open one, so a
			// rule+metric never has two open instances. Distinct rules
			// keep distinct instances (own cooldown/recipients); the
			// work queue collapses identical metric+value+limit rows.
			const existing =
				this.store.findInstanceByKey(tenantId, dedupeKey) ??
				this.store
					.listInstances(tenantId)
					.filter((entry) => entry.ruleId === rule.id)
					.sort(
						(a, b) =>
							Number(b.status !== "resolved") -
								Number(a.status !== "resolved") ||
							b.lastSeenAt - a.lastSeenAt,
					)[0];
			if (!existing) {
				const instance: AlertInstance = {
					id: randomUUID(),
					tenantId: tenantId.trim().toLowerCase(),
					ruleId: rule.id,
					dedupeKey,
					metric: rule.metric,
					value: observed,
					limit,
					status: "open",
					severity: rule.severity,
					occurrenceCount: 1,
					firstSeenAt: now,
					lastSeenAt: now,
					lastTriggeredAt: now,
					reopenedCount: 0,
					escalationLevel: 0,
					sourceRefs: current.sourceRefs,
					history: [
						{
							at: now,
							action: "triggered",
							actorId: options.actorId,
						},
					],
					createdAt: now,
					updatedAt: now,
				};
				this.store.insertInstance(instance);
				this.trigger(tenantId, rule, instance, options);
				triggered += 1;
				touched.push(instance);
				continue;
			}
			const wasResolved = existing.status === "resolved";
			const pastCooldown =
				now - existing.lastTriggeredAt >= rule.cooldownMinutes * 60_000;
			const fireAgain = wasResolved || pastCooldown;
			const updated: AlertInstance = {
				...existing,
				dedupeKey,
				metric: rule.metric,
				severity: rule.severity,
				status: wasResolved ? "open" : existing.status,
				value: observed,
				limit,
				occurrenceCount: existing.occurrenceCount + 1,
				lastSeenAt: now,
				lastTriggeredAt: fireAgain ? now : existing.lastTriggeredAt,
				reopenedCount: existing.reopenedCount + (wasResolved ? 1 : 0),
				resolvedAt: wasResolved ? undefined : existing.resolvedAt,
				sourceRefs: current.sourceRefs,
				history: [
					...existing.history,
					{
						at: now,
						action: wasResolved
							? "reopened"
							: fireAgain
								? "retriggered"
								: "occurrence",
						actorId: options.actorId,
					},
				],
				updatedAt: now,
			};
			this.store.updateInstance(updated);
			if (fireAgain) {
				this.trigger(tenantId, rule, updated, options);
				triggered += 1;
			}
			touched.push(updated);
		}
		return {
			instances: touched.map((instance) =>
				this.withDescriptor(tenantId, instance),
			),
			triggered,
		};
	}

	listInstances(
		tenantId: string,
		filter: { status?: AlertInstance["status"]; ruleId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<AlertInstanceView> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listInstances(tenantId)
			.filter((entry) => {
				if (
					filter.status !== undefined &&
					entry.status !== filter.status
				)
					return false;
				if (
					filter.ruleId !== undefined &&
					entry.ruleId !== filter.ruleId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.lastSeenAt - a.lastSeenAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched
				.slice(start, start + query.pageSize)
				.map((instance) => this.withDescriptor(tenantId, instance)),
			matched.length,
			query,
		);
	}

	getInstance(tenantId: string, instanceId: string): AlertInstanceView {
		return this.withDescriptor(
			tenantId,
			this.rawInstance(tenantId, instanceId),
		);
	}

	/** Stored row without the display descriptor (mutation paths). */
	private rawInstance(tenantId: string, instanceId: string): AlertInstance {
		const instance = this.store.findInstance(tenantId, instanceId);
		if (!instance) {
			throw new ApiError(
				"ALERT_INSTANCE_NOT_FOUND",
				"Alert instance not found",
				404,
			);
		}
		return instance;
	}

	/**
	 * Attach the localised title descriptor derived from the stored
	 * metric/value/limit/severity (+ rule name when the rule still
	 * exists). Derived on read, never persisted, so legacy rows that
	 * only carry metric/value/limit render in en/vi as-is.
	 */
	private withDescriptor(
		tenantId: string,
		instance: AlertInstance,
	): AlertInstanceView {
		const rule = this.store.findRule(tenantId, instance.ruleId);
		return { ...instance, ...describeAlertInstance(instance, rule) };
	}

	/** DATA-04-T2: assign + confirm handling of an alert. */
	acknowledgeInstance(
		tenantId: string,
		instanceId: string,
		input: { assigneeId?: string; note?: string } = {},
		options: CallOptions = {},
	): AlertInstanceView {
		const current = this.rawInstance(tenantId, instanceId);
		if (current.status === "resolved") {
			throw new ApiError(
				"ALERT_ALREADY_RESOLVED",
				"Resolved alerts cannot be acknowledged",
				409,
			);
		}
		const now = Date.now();
		const updated: AlertInstance = {
			...current,
			status: "acknowledged",
			assigneeId: input.assigneeId ?? current.assigneeId,
			acknowledgedBy: options.actorId,
			acknowledgedAt: now,
			history: [
				...current.history,
				{
					at: now,
					action: "acknowledged",
					actorId: options.actorId,
					note: input.note,
				},
			],
			updatedAt: now,
		};
		this.store.updateInstance(updated);
		this.audit(
			tenantId,
			options,
			"reporting.alert-acknowledged",
			updated.id,
			{
				assigneeId: updated.assigneeId,
			},
		);
		return this.withDescriptor(tenantId, updated);
	}

	/** DATA-11: raise the escalation level of an unresolved alert. */
	escalateInstance(
		tenantId: string,
		instanceId: string,
		input: { note?: string } = {},
		options: CallOptions = {},
	): AlertInstanceView {
		const current = this.rawInstance(tenantId, instanceId);
		if (current.status === "resolved") {
			throw new ApiError(
				"ALERT_ALREADY_RESOLVED",
				"Resolved alerts cannot be escalated",
				409,
			);
		}
		const now = Date.now();
		const updated: AlertInstance = {
			...current,
			status: "escalated",
			escalationLevel: current.escalationLevel + 1,
			escalatedAt: now,
			history: [
				...current.history,
				{
					at: now,
					action: "escalated",
					actorId: options.actorId,
					note: input.note,
				},
			],
			updatedAt: now,
		};
		this.store.updateInstance(updated);
		this.audit(tenantId, options, "reporting.alert-escalated", updated.id, {
			escalationLevel: updated.escalationLevel,
		});
		return this.withDescriptor(tenantId, updated);
	}

	resolveInstance(
		tenantId: string,
		instanceId: string,
		input: { note?: string } = {},
		options: CallOptions = {},
	): AlertInstanceView {
		const current = this.rawInstance(tenantId, instanceId);
		if (current.status === "resolved")
			return this.withDescriptor(tenantId, current);
		const now = Date.now();
		const updated: AlertInstance = {
			...current,
			status: "resolved",
			resolvedAt: now,
			history: [
				...current.history,
				{
					at: now,
					action: "resolved",
					actorId: options.actorId,
					note: input.note,
				},
			],
			updatedAt: now,
		};
		this.store.updateInstance(updated);
		this.audit(
			tenantId,
			options,
			"reporting.alert-resolved",
			updated.id,
			{},
		);
		return this.withDescriptor(tenantId, updated);
	}

	// ── Purchase suggestions (DATA-05 / DATA-08) ───────────────────────

	/**
	 * Computes purchase suggestions from live figures: demand from
	 * POS order lines, coverage from inventory balances and the open
	 * remainder of approved purchase orders. Late in-transit is
	 * reported but never counted as coverage.
	 */
	getPurchaseSuggestions(
		tenantId: string,
		input: {
			windowDays?: number;
			safetyStock?: number;
			warehouseId?: string;
		} = {},
		options: CallOptions = {},
	): PurchaseSuggestion[] {
		const windowDays =
			input.windowDays === undefined
				? 30
				: assertWindowDays(input.windowDays, "windowDays");
		const safetyStock =
			input.safetyStock === undefined
				? 0
				: assertNonNegativeInt(input.safetyStock, "safetyStock");
		const now = Date.now();
		const from = now - windowDays * DAY_MS;
		const demand = new Map<string, number>();
		if (this.deps.posSales) {
			for (const order of this.collectOrders(tenantId)) {
				if (order.createdAt < from || order.createdAt >= now + 1)
					continue;
				if (order.status === "returned") continue;
				if (
					input.warehouseId !== undefined &&
					order.warehouseId !== input.warehouseId
				)
					continue;
				for (const line of order.lines) {
					const sku = line.sku.toUpperCase();
					demand.set(sku, (demand.get(sku) ?? 0) + line.quantity);
				}
			}
		}
		const onHand = new Map<string, number>();
		for (const balance of this.collectBalances(
			tenantId,
			input.warehouseId,
		)) {
			const sku = balance.sku.toUpperCase();
			onHand.set(sku, (onHand.get(sku) ?? 0) + balance.available);
		}
		const inTransit = new Map<string, { onTime: number; late: number }>();
		if (this.deps.purchasing) {
			for (const status of ["approved", "partially-received"] as const) {
				let page = 1;
				for (;;) {
					const result = this.deps.purchasing.listPurchaseOrders(
						tenantId,
						{ status },
						{ page, pageSize: 200 },
					);
					for (const po of result.items) {
						if (
							input.warehouseId !== undefined &&
							po.warehouseId !== input.warehouseId
						)
							continue;
						const late =
							po.expectedDate !== undefined &&
							po.expectedDate < now;
						for (const line of po.lines) {
							const remaining =
								line.quantity - line.receivedQuantity;
							if (remaining <= 0) continue;
							const sku = line.sku.toUpperCase();
							const bucket = inTransit.get(sku) ?? {
								onTime: 0,
								late: 0,
							};
							if (late) bucket.late += remaining;
							else bucket.onTime += remaining;
							inTransit.set(sku, bucket);
						}
					}
					if (result.items.length === 0 || page * 200 >= result.total)
						break;
					page += 1;
				}
			}
		}
		const skus = new Set<string>([
			...demand.keys(),
			...onHand.keys(),
			...inTransit.keys(),
		]);
		const suggestions: PurchaseSuggestion[] = [];
		for (const sku of [...skus].sort()) {
			const demandUnits = demand.get(sku) ?? 0;
			if (demandUnits <= 0) continue;
			const available = onHand.get(sku) ?? 0;
			const transit = inTransit.get(sku) ?? { onTime: 0, late: 0 };
			const suggested =
				Math.max(0, demandUnits - available - transit.onTime) +
				safetyStock;
			const explanation =
				`demand ${demandUnits} − on hand ${available} − in transit on time ` +
				`${transit.onTime} (late ${transit.late} not counted) + safety stock ` +
				`${safetyStock} = ${suggested}`;
			const existing = this.store.findOpenSuggestion(
				tenantId,
				sku,
				input.warehouseId,
			);
			if (existing) {
				const refreshed: PurchaseSuggestion = {
					...existing,
					demandUnits,
					windowDays,
					onHand: available,
					inTransitOnTime: transit.onTime,
					inTransitLate: transit.late,
					safetyStock,
					suggestedQuantity: suggested,
					explanation,
					updatedAt: now,
				};
				this.store.updateSuggestion(refreshed);
				suggestions.push(refreshed);
				continue;
			}
			const suggestion: PurchaseSuggestion = {
				id: randomUUID(),
				tenantId: tenantId.trim().toLowerCase(),
				sku,
				warehouseId: input.warehouseId,
				demandUnits,
				windowDays,
				onHand: available,
				inTransitOnTime: transit.onTime,
				inTransitLate: transit.late,
				safetyStock,
				suggestedQuantity: suggested,
				explanation,
				status: "open",
				createdAt: now,
				updatedAt: now,
			};
			this.store.insertSuggestion(suggestion);
			suggestions.push(suggestion);
		}
		this.audit(tenantId, options, "reporting.suggestions-computed", "", {
			count: suggestions.length,
			windowDays,
		});
		return suggestions;
	}

	/** DATA-08: the buyer records whether a suggestion was followed. */
	recordSuggestionFeedback(
		tenantId: string,
		suggestionId: string,
		input: {
			decision: "accepted" | "rejected";
			note?: string;
			actualOrderedQuantity?: number;
		},
		options: CallOptions = {},
	): PurchaseSuggestion {
		const current = this.store.findSuggestion(tenantId, suggestionId);
		if (!current) {
			throw new ApiError(
				"SUGGESTION_NOT_FOUND",
				"Purchase suggestion not found",
				404,
			);
		}
		if (input.decision !== "accepted" && input.decision !== "rejected") {
			throw new ApiError(
				"INVALID_DECISION",
				"decision must be accepted or rejected",
				400,
			);
		}
		const updated: PurchaseSuggestion = {
			...current,
			status: input.decision,
			feedbackNote: input.note,
			actualOrderedQuantity:
				input.actualOrderedQuantity === undefined
					? current.actualOrderedQuantity
					: assertNonNegativeInt(
							input.actualOrderedQuantity,
							"actualOrderedQuantity",
						),
			decidedBy: options.actorId,
			updatedAt: Date.now(),
		};
		this.store.updateSuggestion(updated);
		this.audit(
			tenantId,
			options,
			"reporting.suggestion-feedback",
			updated.id,
			{
				decision: input.decision,
			},
		);
		return updated;
	}

	/** DATA-08: acceptance rate + deviation of the suggestion engine. */
	getSuggestionQuality(tenantId: string): SuggestionQuality {
		const all = this.store.listSuggestions(tenantId);
		const accepted = all.filter((entry) => entry.status === "accepted");
		const rejected = all.filter((entry) => entry.status === "rejected");
		const decided = accepted.length + rejected.length;
		const deviations = accepted
			.filter(
				(entry) =>
					entry.actualOrderedQuantity !== undefined &&
					entry.suggestedQuantity > 0,
			)
			.map(
				(entry) =>
					(Math.abs(
						(entry.actualOrderedQuantity as number) -
							entry.suggestedQuantity,
					) /
						entry.suggestedQuantity) *
					100,
			);
		return {
			total: all.length,
			open: all.filter((entry) => entry.status === "open").length,
			accepted: accepted.length,
			rejected: rejected.length,
			acceptanceRate: decided === 0 ? 0 : accepted.length / decided,
			meanDeviationPct:
				deviations.length === 0
					? 0
					: Math.round(
							(deviations.reduce((sum, value) => sum + value, 0) /
								deviations.length) *
								100,
						) / 100,
		};
	}

	// ── Metric engine ──────────────────────────────────────────────────

	private computeMetric(
		tenantId: string,
		query: MetricQueryShape,
		from: number,
		to: number,
	): MetricComputation {
		switch (query.metric) {
			case "sales.total":
			case "sales.orders":
			case "sales.vat": {
				const byDay = new Map<string, number>();
				const sourceRefs: string[] = [];
				let value = 0;
				for (const order of this.collectOrders(tenantId)) {
					if (order.createdAt < from || order.createdAt >= to)
						continue;
					if (order.status === "returned") continue;
					if (
						query.warehouseId !== undefined &&
						order.warehouseId !== query.warehouseId
					)
						continue;
					const amount =
						query.metric === "sales.total"
							? order.total
							: query.metric === "sales.vat"
								? order.vatAmount
								: 1;
					value += amount;
					const key = dayKey(order.createdAt);
					byDay.set(key, (byDay.get(key) ?? 0) + amount);
					if (sourceRefs.length < SOURCE_REF_CAP)
						sourceRefs.push(order.id);
				}
				return {
					value,
					breakdown: [...byDay.entries()]
						.sort(([a], [b]) => a.localeCompare(b))
						.map(([key, rowValue]) => ({ key, value: rowValue })),
					sourceRefs,
				};
			}
			case "inventory.availableUnits":
			case "inventory.lowStockCount": {
				const byWarehouse = new Map<string, number>();
				const sourceRefs: string[] = [];
				let value = 0;
				for (const balance of this.collectBalances(
					tenantId,
					query.warehouseId,
				)) {
					if (query.metric === "inventory.availableUnits") {
						value += balance.available;
						byWarehouse.set(
							balance.warehouseId,
							(byWarehouse.get(balance.warehouseId) ?? 0) +
								balance.available,
						);
					} else if (
						balance.lowStockThreshold !== undefined &&
						balance.available <= balance.lowStockThreshold
					) {
						value += 1;
						byWarehouse.set(
							balance.warehouseId,
							(byWarehouse.get(balance.warehouseId) ?? 0) + 1,
						);
					}
					if (sourceRefs.length < SOURCE_REF_CAP)
						sourceRefs.push(
							`${balance.warehouseId}:${balance.sku}`,
						);
				}
				return {
					value,
					breakdown: [...byWarehouse.entries()]
						.sort(([a], [b]) => a.localeCompare(b))
						.map(([key, rowValue]) => ({ key, value: rowValue })),
					sourceRefs,
				};
			}
			case "ledger.balance": {
				if (!query.accountCode) {
					throw new ApiError(
						"METRIC_CONFIG_INVALID",
						"ledger.balance requires an accountCode",
						400,
					);
				}
				if (!this.deps.accounting) {
					throw new ApiError(
						"METRIC_SOURCE_UNAVAILABLE",
						"accounting service is not wired",
						409,
					);
				}
				const period = periodOf(to - 1);
				const ledger = this.deps.accounting.getLedger(
					tenantId,
					query.accountCode,
					{ period },
				);
				return {
					value: ledger.closingBalance,
					breakdown: [{ key: period, value: ledger.closingBalance }],
					sourceRefs: ledger.lines
						.slice(0, SOURCE_REF_CAP)
						.map((line) => line.entryId),
				};
			}
			case "purchasing.openOrders":
			case "purchasing.openValue": {
				const byStatus = new Map<string, number>();
				const sourceRefs: string[] = [];
				let value = 0;
				if (this.deps.purchasing) {
					for (const status of [
						"approved",
						"partially-received",
					] as const) {
						let page = 1;
						for (;;) {
							const result =
								this.deps.purchasing.listPurchaseOrders(
									tenantId,
									{ status },
									{ page, pageSize: 200 },
								);
							for (const po of result.items) {
								if (
									query.warehouseId !== undefined &&
									po.warehouseId !== query.warehouseId
								)
									continue;
								let amount = 1;
								if (query.metric === "purchasing.openValue") {
									amount = 0;
									for (const line of po.lines) {
										const remaining =
											line.quantity -
											line.receivedQuantity;
										if (remaining <= 0) continue;
										const priced = priceLine(
											remaining,
											line.unitCost,
											line.vatRate,
										);
										amount +=
											priced.subtotal + priced.vatAmount;
									}
								}
								value += amount;
								byStatus.set(
									status,
									(byStatus.get(status) ?? 0) + amount,
								);
								if (sourceRefs.length < SOURCE_REF_CAP)
									sourceRefs.push(po.id);
							}
							if (
								result.items.length === 0 ||
								page * 200 >= result.total
							)
								break;
							page += 1;
						}
					}
				}
				return {
					value,
					breakdown: [...byStatus.entries()].map(
						([key, rowValue]) => ({
							key,
							value: rowValue,
						}),
					),
					sourceRefs,
				};
			}
		}
	}

	private collectOrders(tenantId: string): PosOrder[] {
		if (!this.deps.posSales) return [];
		const orders: PosOrder[] = [];
		let page = 1;
		for (;;) {
			const result = this.deps.posSales.listOrders(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			orders.push(...result.items);
			if (orders.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return orders;
	}

	private collectBalances(
		tenantId: string,
		warehouseId?: string,
	): StockBalance[] {
		if (!this.deps.inventory) return [];
		const balances: StockBalance[] = [];
		let page = 1;
		for (;;) {
			const result = this.deps.inventory.listBalances(
				tenantId,
				warehouseId === undefined ? {} : { warehouseId },
				{ page, pageSize: 200 },
			);
			balances.push(...result.items);
			if (balances.length >= result.total || result.items.length === 0)
				break;
			page += 1;
		}
		return balances;
	}

	private snapshot(
		tenantId: string,
		query: MetricQueryShape,
		from: number,
		to: number,
		value: number,
	): MetricSnapshot {
		const snapshot: MetricSnapshot = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			metric: query.metric,
			warehouseId: query.warehouseId,
			accountCode: query.accountCode,
			from,
			to,
			value,
			computedAt: Date.now(),
		};
		this.store.insertSnapshot(snapshot);
		return snapshot;
	}

	private trigger(
		tenantId: string,
		rule: AlertRule,
		instance: AlertInstance,
		options: CallOptions,
	): void {
		const ruleNameKey =
			rule.nameKey ?? seededReportingNameKey({ name: rule.name });
		this.notifier.send({
			channel: rule.channel,
			recipients: rule.recipients,
			subject: `Alert: ${rule.name}`,
			subjectKey: "mer.system.notification.alertSubject",
			// Seeded rule names travel as their locale key; user-entered
			// names stay verbatim. Metric/severity params likewise carry
			// label keys (v0/v4), never the raw technical tokens, with
			// the raw values kept under named params for logic.
			subjectParams: { v0: ruleNameKey ?? rule.name },
			body:
				`${metricLabelEn(rule.metric)}: ${instance.value} — threshold ${instance.limit}; ` +
				`occurrence ${instance.occurrenceCount}, severity ${severityLabelEn(instance.severity)}`,
			bodyKey: "mer.system.notification.alertBody",
			bodyParams: {
				v0: metricLabelKey(rule.metric),
				v1: instance.value,
				v2: instance.limit,
				v3: instance.occurrenceCount,
				v4: severityLabelKey(instance.severity),
				metric: rule.metric,
				metricKey: metricLabelKey(rule.metric),
				value: instance.value,
				limit: instance.limit,
				severity: instance.severity,
				severityKey: severityLabelKey(instance.severity),
				ruleName: rule.name,
				...(ruleNameKey ? { ruleNameKey } : {}),
			},
			metricKey: metricLabelKey(rule.metric),
			severityKey: severityLabelKey(instance.severity),
			...(ruleNameKey ? { ruleNameKey } : {}),
		});
		this.audit(
			tenantId,
			options,
			"reporting.alert-triggered",
			instance.id,
			{
				ruleId: rule.id,
				metric: rule.metric,
				value: instance.value,
			},
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `reporting.alert-triggered:${instance.id}:${instance.occurrenceCount}`,
				type: "reporting.alert-triggered",
				tenantId: tenantId.trim().toLowerCase(),
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					instanceId: instance.id,
					ruleId: rule.id,
					metric: rule.metric,
					value: instance.value,
					limit: instance.limit,
					severity: instance.severity,
					occurrenceCount: instance.occurrenceCount,
				},
			});
		}
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "reporting-alerts",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
