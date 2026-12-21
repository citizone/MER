import assert from "node:assert/strict";
import test from "node:test";
import {
	buildDailySalesSeries,
	isMoneyMetric,
	lowStockRows,
	metricLabel,
	metricLabelKey,
	seriesWindowStart,
	topProducts,
	type DashboardOrderLike,
} from "../../frontend/src/lib/mer/dashboardSeries";

/**
 * Dashboard aggregation (workstream C): the revenue/orders chart and
 * top-products table fold real POS orders client-side because reporting
 * has no read-only time-series endpoint. These tests pin the rules that
 * keep the chart honest: returned orders excluded (same as backend
 * sales.total), empty days are real zeros, nothing outside the window
 * leaks in.
 */

// Fixed "now": local noon so day bucketing is timezone-stable in tests.
const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime();
const at = (daysAgo: number, hour = 10): number => {
	const d = new Date(2026, 11, 10 - daysAgo, hour, 0, 0);
	return d.getTime();
};

const order = (
	partial: Partial<DashboardOrderLike>,
): DashboardOrderLike => ({
	createdAt: at(0),
	total: 100_000,
	status: "completed",
	lines: [{ sku: "SKU-1", name: "Sản phẩm 1", quantity: 1, lineTotal: 100_000 }],
	...partial,
});

test("dashboard series: one point per day, oldest first, empty days are zero", () => {
	const points = buildDailySalesSeries([], 14, NOW);
	assert.equal(points.length, 14);
	assert.equal(points[0]!.dateKey, "2026-11-27");
	assert.equal(points[13]!.dateKey, "2026-12-10");
	assert.equal(points[13]!.label, "10/12");
	assert.ok(points.every((p) => p.revenue === 0 && p.orders === 0));
});

test("dashboard series: sums revenue/orders per local day, excludes returned and out-of-window", () => {
	const points = buildDailySalesSeries(
		[
			order({ createdAt: at(0), total: 100_000 }),
			order({ createdAt: at(0, 23), total: 50_000 }),
			order({ createdAt: at(1), total: 70_000, status: "partially-returned" }),
			order({ createdAt: at(1), total: 999_000, status: "returned" }),
			order({ createdAt: at(20), total: 888_000 }),
		],
		14,
		NOW,
	);
	const today = points[13]!;
	const yesterday = points[12]!;
	assert.deepEqual(
		{ revenue: today.revenue, orders: today.orders },
		{ revenue: 150_000, orders: 2 },
	);
	assert.deepEqual(
		{ revenue: yesterday.revenue, orders: yesterday.orders },
		{ revenue: 70_000, orders: 1 },
	);
	assert.equal(
		points.reduce((sum, p) => sum + p.revenue, 0),
		220_000,
	);
});

test("dashboard series: window start is local midnight days-1 ago", () => {
	const start = new Date(seriesWindowStart(14, NOW));
	assert.equal(start.getDate(), 27);
	assert.equal(start.getHours(), 0);
	assert.equal(start.getMinutes(), 0);
});

test("dashboard top products: aggregates lines, ranks by revenue, skips returned/old", () => {
	const rows = topProducts(
		[
			order({
				lines: [
					{ sku: "A", name: "Áo", quantity: 2, lineTotal: 200_000 },
					{ sku: "B", quantity: 1, lineTotal: 300_000 },
				],
			}),
			order({
				createdAt: at(2),
				lines: [{ sku: "A", quantity: 1, lineTotal: 100_000 }],
			}),
			order({
				status: "returned",
				lines: [{ sku: "C", quantity: 9, lineTotal: 9_000_000 }],
			}),
			order({
				createdAt: at(30),
				lines: [{ sku: "D", quantity: 9, lineTotal: 9_000_000 }],
			}),
		],
		6,
		seriesWindowStart(14, NOW),
	);
	assert.deepEqual(
		rows.map((r) => r.sku),
		["A", "B"],
	);
	assert.equal(rows[0]!.revenue, 300_000);
	assert.equal(rows[0]!.quantity, 3);
	assert.equal(rows[0]!.orderCount, 2);
	assert.equal(rows[0]!.name, "Áo");
	// No line name -> SKU is the honest label, never invented.
	assert.equal(rows[1]!.name, "B");
});

test("dashboard low stock: only threshold-configured SKUs at/under threshold, most urgent first", () => {
	const rows = lowStockRows(
		[
			{ warehouseId: "w1", sku: "OK", onHand: 50, reserved: 0, available: 50, lowStockThreshold: 10 },
			{ warehouseId: "w1", sku: "LOW", onHand: 5, reserved: 0, available: 5, lowStockThreshold: 10 },
			{ warehouseId: "w1", sku: "OUT", onHand: 0, reserved: 0, available: 0, lowStockThreshold: 10 },
			{ warehouseId: "w1", sku: "NO-THRESHOLD", onHand: 0, reserved: 0, available: 0 },
			{ warehouseId: "w1", sku: "AT", onHand: 10, reserved: 0, available: 10, lowStockThreshold: 10 },
		],
		8,
	);
	assert.deepEqual(
		rows.map((r) => r.sku),
		["OUT", "LOW", "AT"],
	);
});

test("dashboard metric labels: English fallback + i18n key, money vs count, unknown key passes through", () => {
	assert.equal(metricLabel("sales.total"), "Revenue");
	assert.equal(
		metricLabel("inventory.lowStockCount"),
		"SKUs below stock threshold",
	);
	assert.equal(metricLabelKey("sales.total"), "mer.dashboard.metric.sales.total");
	assert.equal(metricLabel("custom.metric"), "custom.metric");
	assert.equal(isMoneyMetric("sales.total"), true);
	assert.equal(isMoneyMetric("sales.orders"), false);
	assert.equal(isMoneyMetric("purchasing.openValue"), true);
	assert.equal(isMoneyMetric("purchasing.openOrders"), false);
});
