import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	donutSlices,
	isEmptyBreakdown,
	kpiDeltaDirection,
	kpiSparkline,
	type ApiBreakdown,
	type ApiKpiItem,
} from "../../frontend/src/lib/mer/chartSeries";

/**
 * MER-010 chart breakdown/KPI wiring: the five breakdown/KPI chart
 * APIs (reporting breakdown + kpis, CRM leads, finance cashflow,
 * purchasing) feed the shared BreakdownChartCard donut and
 * KpiSparklineCards. These tests pin the pure mapping rules (donut
 * drops zero/negative slices, percent sums to 100, no invented delta)
 * and that every dashboard really calls its breakdown client.
 */

const breakdown = (
	items: ApiBreakdown["items"],
	labels = items.map((item) => `label:${item.key}`),
): ApiBreakdown => ({
	labels,
	series: items.map((item) => item.value),
	items,
	total: items.reduce((acc, item) => acc + item.value, 0),
});

test("donut slices drop zero/negative values and percent sums to 100", () => {
	const slices = donutSlices(
		breakdown([
			{ key: "cash", value: 300, percent: 60 },
			{ key: "bank", value: 200, percent: 40 },
			{ key: "refund", value: -50, percent: -10 },
			{ key: "empty", value: 0, percent: 0 },
		]),
	);
	assert.deepEqual(
		slices.map((s) => s.key),
		["cash", "bank"],
	);
	assert.equal(
		Math.round(slices.reduce((acc, s) => acc + s.percent, 0)),
		100,
	);
	assert.deepEqual(
		slices.map((s) => s.label),
		["label:cash", "label:bank"],
	);
});

test("donut labels prefer caller i18n mapping, then API label, then key", () => {
	const payload = breakdown([{ key: "tech", value: 5, percent: 100 }], []);
	assert.equal(
		donutSlices(payload, (key) =>
			key === "tech" ? "MER Tech" : undefined,
		)[0]?.label,
		"MER Tech",
	);
	assert.equal(donutSlices(payload)[0]?.label, "tech");
});

test("all-zero or all-negative breakdown is the honest empty state", () => {
	assert.equal(isEmptyBreakdown(breakdown([])), true);
	assert.equal(
		isEmptyBreakdown(breakdown([{ key: "a", value: 0, percent: 0 }])),
		true,
	);
	assert.equal(
		isEmptyBreakdown(breakdown([{ key: "a", value: -10, percent: 0 }])),
		true,
	);
	assert.equal(
		isEmptyBreakdown(breakdown([{ key: "a", value: 10, percent: 100 }])),
		false,
	);
});

const kpi = (over: Partial<ApiKpiItem>): ApiKpiItem => ({
	key: "sales.total",
	nameKey: "mer.dashboard.metric.sales.total",
	unit: "VND",
	value: 100,
	compareValue: 80,
	delta: 20,
	deltaPercent: 25,
	sparkline: [10, 20, 30],
	...over,
});

test("kpi delta direction never invents a comparison", () => {
	assert.equal(kpiDeltaDirection(kpi({})), "up");
	assert.equal(kpiDeltaDirection(kpi({ deltaPercent: -5 })), "down");
	assert.equal(kpiDeltaDirection(kpi({ deltaPercent: 0 })), "flat");
	assert.equal(
		kpiDeltaDirection(kpi({ deltaPercent: null, compareValue: null })),
		null,
	);
	assert.deepEqual(kpiSparkline(kpi({ sparkline: [1, Number.NaN, 3] })), [
		{ name: "sales.total", data: [1, 3] },
	]);
});

test("every breakdown/KPI client is wired into its dashboard", () => {
	const read = (path: string) => readFileSync(path, "utf8");
	const reporting = read(
		"frontend/src/components/mer/reporting/ReportingSection.tsx",
	);
	assert.match(reporting, /getChartBreakdown\(orgId/);
	assert.match(reporting, /getChartKpis\(orgId/);
	assert.match(reporting, /BreakdownChartCard/);
	assert.match(reporting, /KpiSparklineCards/);
	assert.match(
		read("frontend/src/components/mer/crm/CrmSection.tsx"),
		/getLeadBreakdown\(orgId/,
	);
	assert.match(
		read("frontend/src/components/mer/finance/FinanceDashboard.tsx"),
		/getCashflowBreakdown\(orgId/,
	);
	assert.match(
		read("frontend/src/components/mer/purchasing/PurchasingDashboard.tsx"),
		/getPurchasingBreakdown\(purOrgId\(\)/,
	);
});

test("breakdown i18n keys exist in both en and vi", () => {
	const keys = [
		"mer.chart.breakdown",
		"mer.chart.groupBy",
		"mer.chart.groupBy.paymentMethod",
		"mer.chart.groupBy.warehouse",
		"mer.chart.groupBy.status",
		"mer.chart.groupBy.supplier",
		"mer.chart.groupBy.documentStatus",
		"mer.chart.groupBy.direction",
		"mer.chart.groupBy.pillar",
		"mer.chart.groupBy.kind",
		"mer.chart.groupBy.channel",
		"mer.chart.total",
		"mer.chart.vsPreviousPeriod",
		"mer.chart.salesBreakdown",
		"mer.chart.leadBreakdown",
		"mer.chart.cashflowBreakdown",
		"mer.chart.purchasingBreakdown",
	];
	for (const lang of ["en", "vi"]) {
		const locale = JSON.parse(
			readFileSync(
				`frontend/src/components/Common/locales/${lang}.json`,
				"utf8",
			),
		) as Record<string, string>;
		for (const key of keys) {
			assert.ok(locale[key], `${lang} missing ${key}`);
		}
	}
});
