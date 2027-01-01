import assert from "node:assert/strict";
import test from "node:test";
import { ReportingAlertsService } from "../../../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import type { PosSalesService } from "../../../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import type { PosOrder } from "../../../../packages/backend-modules/src/groups/sales/modules/pos-sales/domain/order";

/**
 * Chart feed for template_admin components: categories+series by
 * day/week/month/quarter/year, donut breakdown, KPI sparkline —
 * computed from real POS orders, returned orders excluded.
 */

const T = "org-chart-api";
const at = (iso: string) => Date.parse(`${iso}T10:00:00.000Z`);

function order(partial: Partial<PosOrder> & { createdAt: number }): PosOrder {
	return {
		id: `o-${partial.createdAt}-${partial.total ?? 0}`,
		tenantId: T,
		shiftId: "shift-1",
		customerId: "customer-1",
		warehouseId: "wh-1",
		lines: [],
		subtotal: partial.total ?? 0,
		discountTotal: 0,
		vatRate: 0.1,
		vatAmount: Math.round((partial.total ?? 0) / 11),
		total: 0,
		paymentMethod: "cash",
		status: "completed",
		correlationId: "corr-1",
		...partial,
	} as PosOrder;
}

const ORDERS: PosOrder[] = [
	order({ createdAt: at("2025-01-15"), total: 100_000 }),
	order({ createdAt: at("2026-01-05"), total: 200_000 }),
	order({
		createdAt: at("2026-01-20"),
		total: 300_000,
		paymentMethod: "card",
	}),
	order({ createdAt: at("2026-03-02"), total: 50_000, warehouseId: "wh-2" }),
	order({ createdAt: at("2026-03-03"), total: 999_000, status: "returned" }),
];

function makeService(): ReportingAlertsService {
	const posSales = {
		listOrders: (
			_tenantId: string,
			_filter: unknown,
			page: { page: number; pageSize: number },
		) => {
			const start = (page.page - 1) * page.pageSize;
			return {
				items: ORDERS.slice(start, start + page.pageSize),
				total: ORDERS.length,
			};
		},
	} as unknown as PosSalesService;
	return new ReportingAlertsService(new InMemoryReportingAlertsStore(), {
		posSales,
	});
}

test("time-series by month: categories, zero-fill, totals, previousYear", () => {
	const result = makeService().getChartTimeSeries(T, {
		granularity: "month",
		from: "2026-01-01",
		to: "2026-03-31",
		compare: "previousYear",
	});
	assert.deepEqual(
		result.categories.map((c) => c.key),
		["2026-01", "2026-02", "2026-03"],
	);
	assert.deepEqual(
		result.categories.map((c) => c.label),
		["01/2026", "02/2026", "03/2026"],
	);
	const revenue = result.series.find((s) => s.key === "sales.total");
	assert.deepEqual(revenue?.data, [500_000, 0, 50_000]);
	assert.deepEqual(revenue?.compareData, [100_000, 0, 0]);
	assert.equal(result.totals["sales.total"]?.value, 550_000);
	assert.equal(result.totals["sales.total"]?.compareValue, 100_000);
	assert.equal(result.totals["sales.total"]?.deltaPercent, 450);
	const orders = result.series.find((s) => s.key === "sales.orders");
	assert.deepEqual(orders?.data, [2, 0, 1]);
	assert.equal(orders?.unit, "count");
});

test("time-series by day and year; date-only to is inclusive", () => {
	const service = makeService();
	const daily = service.getChartTimeSeries(T, {
		metrics: ["sales.total"],
		granularity: "day",
		from: "2026-01-05",
		to: "2026-01-06",
	});
	assert.deepEqual(
		daily.categories.map((c) => c.key),
		["2026-01-05", "2026-01-06"],
	);
	assert.deepEqual(daily.series[0].data, [200_000, 0]);
	assert.equal(daily.series[0].compareData, null);

	const yearly = service.getChartTimeSeries(T, {
		metrics: ["sales.orders"],
		granularity: "year",
		from: "2025-01-01",
		to: "2026-12-31",
		compare: "previous",
	});
	assert.deepEqual(
		yearly.categories.map((c) => c.label),
		["2025", "2026"],
	);
	assert.deepEqual(yearly.series[0].data, [1, 3]);
});

test("warehouse filter scopes every chart endpoint", () => {
	const result = makeService().getChartTimeSeries(T, {
		metrics: ["sales.total"],
		granularity: "month",
		from: "2026-01-01",
		to: "2026-03-31",
		warehouseId: "wh-2",
	});
	assert.deepEqual(result.series[0].data, [0, 0, 50_000]);
});

test("breakdown donut shape with percent, other bucket and compare", () => {
	const result = makeService().getChartBreakdown(T, {
		metric: "sales.total",
		groupBy: "paymentMethod",
		from: "2026-01-01",
		to: "2026-03-31",
		compare: "previousYear",
		limit: 1,
	});
	assert.deepEqual(result.labels, ["card", "__other"]);
	assert.deepEqual(result.series, [300_000, 250_000]);
	assert.equal(result.total, 550_000);
	assert.equal(result.items[0].percent, 54.55);
	assert.equal(result.items[0].compareValue, 0);
	assert.equal(result.items[1].compareValue, 100_000);
	assert.equal(result.items[0].deltaPercent, null);
	assert.equal(result.items[1].deltaPercent, 150);
});

test("kpis carry value, delta and sparkline", () => {
	const result = makeService().getChartKpis(T, {
		metrics: ["sales.total"],
		granularity: "month",
		from: "2026-01-01",
		to: "2026-03-31",
		compare: "previous",
	});
	assert.equal(result.items.length, 1);
	assert.equal(result.items[0].value, 550_000);
	assert.equal(result.items[0].compareValue, 0);
	assert.deepEqual(result.items[0].sparkline, [500_000, 0, 50_000]);
	assert.equal(result.items[0].nameKey, "mer.dashboard.metric.sales.total");
});

test("validation rejects bogus granularity/metric/range/groupBy/limit", () => {
	const service = makeService();
	const bad = (fn: () => unknown) =>
		assert.throws(fn, (error: unknown) => {
			assert.equal((error as { status?: number }).status, 400);
			return true;
		});
	bad(() => service.getChartTimeSeries(T, { granularity: "hour" }));
	bad(() =>
		service.getChartTimeSeries(T, {
			metrics: ["inventory.availableUnits"],
		}),
	);
	bad(() => service.getChartTimeSeries(T, { metrics: ["bogus"] }));
	bad(() =>
		service.getChartTimeSeries(T, { from: "2026-03-01", to: "2026-01-01" }),
	);
	bad(() => service.getChartTimeSeries(T, { from: "2027-02-31" }));
	bad(() =>
		service.getChartTimeSeries(T, {
			granularity: "day",
			from: "2020-01-01",
			to: "2026-01-01",
		}),
	);
	bad(() => service.getChartTimeSeries(T, { compare: "lastWeek" }));
	bad(() => service.getChartBreakdown(T, { groupBy: "customer" }));
	bad(() => service.getChartBreakdown(T, { limit: 0 }));
	bad(() => service.getChartBreakdown(T, { limit: Number.NaN }));
});
