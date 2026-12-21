import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";
import { ReportingAlertsService } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts.service";
import { InMemoryReportingAlertsStore } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-alerts-store";
import { MockReportingNotifier } from "../../packages/backend-modules/src/groups/operations/modules/reporting-alerts/application/reporting-notifier";
import { BiBudgetingService } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting.service";
import { InMemoryBiBudgetingStore } from "../../packages/backend-modules/src/groups/operations/modules/bi-budgeting/application/bi-budgeting-store";

const DAY_MS = 86_400_000;

function tenant(n: number): string {
	return `77777777-7777-4777-8777-7777777777${String(n).padStart(2, "0")}`;
}

/**
 * Phase-2 Batch 7 stack: reporting-alerts and bi-budgeting wired
 * exactly as their Nest modules wire them — POS, inventory,
 * purchasing and accounting are the real services on the shared
 * audit + outbox backbone, and both new services read figures only
 * through those services.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const notifier = new MockReportingNotifier();
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox },
	);
	const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
	const purchasing = new PurchasingService(new InMemoryPurchasingStore(), {
		audit,
		outbox,
		inventory,
	});
	const reporting = new ReportingAlertsService(
		new InMemoryReportingAlertsStore(),
		{
			audit,
			outbox,
			posSales: pos,
			inventory,
			purchasing,
			accounting,
			notifier,
		},
	);
	const bi = new BiBudgetingService(new InMemoryBiBudgetingStore(), {
		audit,
		outbox,
		accounting,
		posSales: pos,
		inventory,
	});
	return {
		audit,
		outbox,
		notifier,
		accounting,
		inventory,
		pos,
		purchasing,
		reporting,
		bi,
	};
}

type Stack = ReturnType<typeof makeStack>;

function seedOrder(
	s: Stack,
	tenantId: string,
	warehouseId: string,
	lines: { sku: string; quantity: number; unitPrice: number }[],
) {
	return s.pos.recordCompletedOrder(tenantId, {
		shiftId: "shift-1",
		customerId: "customer-1",
		warehouseId,
		lines,
		vatRate: 0.1,
		paymentMethod: "cash",
		correlationId: "corr-batch7",
	});
}

function postEntry(
	s: Stack,
	tenantId: string,
	dateMs: number,
	debitCode: string,
	creditCode: string,
	amount: number,
) {
	return s.accounting.postEntry(tenantId, {
		date: dateMs,
		memo: "batch-7 seed",
		lines: [
			{ accountCode: debitCode, debit: amount, credit: 0 },
			{ accountCode: creditCode, debit: 0, credit: amount },
		],
	});
}

function eventCount(s: Stack, tenantId: string, type: string): number {
	return s.outbox.list(tenantId, {
		type: type as never,
	}).length;
}

test("report run aggregates seeded sales with drill-down sources (DATA-01/02/03)", () => {
	const s = makeStack();
	const T = tenant(1);
	const warehouse = s.inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	const o1 = seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-A", quantity: 1, unitPrice: 1_000_000 },
	]); // total 1,100,000
	const o2 = seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-B", quantity: 1, unitPrice: 500_000 },
	]); // total 550,000
	const o3 = seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-C", quantity: 2, unitPrice: 1_000_000 },
	]); // total 2,200,000
	const definition = s.reporting.createDefinition(T, {
		code: "RPT-SALES",
		name: "Sales total",
		category: "sales",
		metric: "sales.total",
		windowDays: 30,
		dashboard: true,
	});
	const run = s.reporting.runReport(T, definition.id, {});
	assert.equal(run.value, 3_850_000);
	assert.equal(
		run.breakdown.reduce((sum, row) => sum + row.value, 0),
		3_850_000,
	);
	assert.deepEqual([...run.sourceRefs].sort(), [o1.id, o2.id, o3.id].sort());
	assert.ok(run.csv.includes("3850000"));
	assert.equal(eventCount(s, T, "reporting.report-generated"), 1);
	const ordersDef = s.reporting.createDefinition(T, {
		code: "RPT-ORDERS",
		name: "Order count",
		category: "sales",
		metric: "sales.orders",
		windowDays: 30,
	});
	assert.equal(s.reporting.runReport(T, ordersDef.id, {}).value, 3);
	const metrics = s.reporting.getMetrics(T, { metric: "sales.total" });
	assert.equal(metrics.length, 1);
	assert.equal(metrics[0]!.value, 3_850_000);
});

test("alert rules group occurrences, dedupe inside cooldown and retrigger after it (DATA-11/NC01)", () => {
	const s = makeStack();
	const T = tenant(2);
	const warehouse = s.inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-A", quantity: 1, unitPrice: 100_000 },
	]);
	const patient = s.reporting.createRule(T, {
		name: "any sale (patient)",
		metric: "sales.orders",
		mode: "threshold",
		operator: "gte",
		threshold: 1,
		windowDays: 1,
		cooldownMinutes: 60,
		recipients: ["ops@mer.local"],
	});
	const eager = s.reporting.createRule(T, {
		name: "any sale (eager)",
		metric: "sales.orders",
		mode: "threshold",
		operator: "gte",
		threshold: 1,
		windowDays: 1,
		cooldownMinutes: 0,
	});
	const anomaly = s.reporting.createRule(T, {
		name: "sales appeared from zero baseline",
		metric: "sales.orders",
		mode: "anomaly",
		windowDays: 1,
		baselineWindowDays: 1,
		deviationPct: 50,
		cooldownMinutes: 60,
	});

	const first = s.reporting.evaluateAlerts(T, {});
	assert.equal(first.triggered, 3);
	assert.equal(first.instances.length, 3);
	assert.equal(eventCount(s, T, "reporting.alert-triggered"), 3);
	assert.equal(s.notifier.sent.length, 3);
	const anomalyInstance = first.instances.find(
		(entry) => entry.ruleId === anomaly.id,
	)!;
	assert.equal(anomalyInstance.value, 100); // 0 -> something = 100% deviation

	const second = s.reporting.evaluateAlerts(T, {});
	// Only the zero-cooldown rule triggers again; the other two fold
	// the breach into their grouped instance as a silent occurrence.
	assert.equal(second.triggered, 1);
	assert.equal(eventCount(s, T, "reporting.alert-triggered"), 4);
	assert.equal(s.notifier.sent.length, 4);
	const patientNow = s.reporting.listInstances(T, { ruleId: patient.id })
		.items[0]!;
	assert.equal(patientNow.occurrenceCount, 2);
	const eagerNow = s.reporting.listInstances(T, { ruleId: eager.id })
		.items[0]!;
	assert.equal(eagerNow.occurrenceCount, 2);
	assert.equal(s.reporting.listInstances(T, {}).total, 3);

	// Lifecycle: acknowledge -> escalate -> resolve -> reopen on the
	// next breach, with history preserved (DATA-04-T2 / DATA-11).
	const acked = s.reporting.acknowledgeInstance(T, patientNow.id, {
		assigneeId: "user-ops",
	});
	assert.equal(acked.status, "acknowledged");
	assert.equal(acked.assigneeId, "user-ops");
	const escalated = s.reporting.escalateInstance(T, patientNow.id, {});
	assert.equal(escalated.status, "escalated");
	assert.equal(escalated.escalationLevel, 1);
	const resolved = s.reporting.resolveInstance(T, patientNow.id, {});
	assert.equal(resolved.status, "resolved");
	s.reporting.evaluateAlerts(T, {});
	const reopened = s.reporting.getInstance(T, patientNow.id);
	assert.equal(reopened.status, "open");
	assert.equal(reopened.reopenedCount, 1);
	assert.ok(reopened.history.some((entry) => entry.action === "reopened"));
	assert.ok(
		reopened.sourceRefs.length >= 1,
		"alert detail carries its source documents (DATA-04-T1)",
	);
});

test("scheduled reports generate, deliver and log exactly once per slot (DATA-10)", () => {
	const s = makeStack();
	const T = tenant(3);
	const warehouse = s.inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-A", quantity: 1, unitPrice: 200_000 },
	]);
	const definition = s.reporting.createDefinition(T, {
		code: "RPT-DAILY",
		name: "Daily sales",
		category: "sales",
		metric: "sales.total",
		windowDays: 1,
	});
	const schedule = s.reporting.createSchedule(T, {
		definitionId: definition.id,
		name: "Morning sales mail",
		frequency: "daily",
		channel: "email",
		recipients: ["owner@mer.local"],
		nextRunAt: Date.now() - 1_000,
	});
	const due = s.reporting.runDueSchedules(T, {});
	assert.equal(due.runs.length, 1);
	assert.equal(due.runs[0]!.value, 220_000);
	assert.equal(due.schedules.length, 1);
	assert.equal(due.schedules[0]!.deliveryLog.length, 1);
	assert.equal(due.schedules[0]!.deliveryLog[0]!.delivered, true);
	assert.equal(due.schedules[0]!.lastRunId, due.runs[0]!.id);
	assert.ok(due.schedules[0]!.nextRunAt > Date.now());
	assert.equal(
		s.notifier.sent.filter((entry) =>
			entry.subject.includes("Morning sales mail"),
		).length,
		1,
	);
	assert.equal(eventCount(s, T, "reporting.report-generated"), 1);
	const again = s.reporting.runDueSchedules(T, {});
	assert.equal(again.runs.length, 0);
	assert.equal(s.reporting.getSchedule(T, schedule.id).deliveryLog.length, 1);
});

test("purchase suggestions show their arithmetic and feed the quality loop (DATA-05/08)", () => {
	const s = makeStack();
	const T = tenant(4);
	const warehouse = s.inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	s.inventory.receiveStock(T, {
		warehouseId: warehouse.id,
		sku: "SKU-A",
		quantity: 8,
	});
	// Demand of 30 units inside the window (POS records only; the
	// stock ledger is untouched by recordCompletedOrder).
	for (let i = 0; i < 3; i += 1) {
		seedOrder(s, T, warehouse.id, [
			{ sku: "SKU-A", quantity: 10, unitPrice: 100_000 },
		]);
	}
	const supplier = s.purchasing.createSupplier(T, {
		code: "SUP1",
		name: "Supplier One",
	});
	const onTime = s.purchasing.createPurchaseOrder(T, {
		supplierId: supplier.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-A", quantity: 10, unitCost: 80_000, vatRate: 0.1 }],
		expectedDate: Date.now() + 5 * DAY_MS,
	});
	s.purchasing.approvePurchaseOrder(T, onTime.id);
	const late = s.purchasing.createPurchaseOrder(T, {
		supplierId: supplier.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "SKU-A", quantity: 5, unitCost: 80_000, vatRate: 0.1 }],
		expectedDate: Date.now() - 2 * DAY_MS,
	});
	s.purchasing.approvePurchaseOrder(T, late.id);

	const suggestions = s.reporting.getPurchaseSuggestions(T, {
		windowDays: 30,
		safetyStock: 0,
	});
	const suggestion = suggestions.find((entry) => entry.sku === "SKU-A")!;
	assert.ok(suggestion);
	assert.equal(suggestion.demandUnits, 30);
	assert.equal(suggestion.onHand, 8);
	assert.equal(suggestion.inTransitOnTime, 10);
	assert.equal(suggestion.inTransitLate, 5);
	// The Notion acceptance example: 30 - 8 - 10 = 12 (late 5 ignored).
	assert.equal(suggestion.suggestedQuantity, 12);
	assert.ok(suggestion.explanation.includes("= 12"));

	const decided = s.reporting.recordSuggestionFeedback(T, suggestion.id, {
		decision: "accepted",
		actualOrderedQuantity: 12,
	});
	assert.equal(decided.status, "accepted");
	const quality = s.reporting.getSuggestionQuality(T);
	assert.equal(quality.total, 1);
	assert.equal(quality.accepted, 1);
	assert.equal(quality.acceptanceRate, 1);
	assert.equal(quality.meanDeviationPct, 0);
});

test("budget variance matches hand-computed ledger actuals and breaches emit events (BI-03/05)", () => {
	const s = makeStack();
	const T = tenant(5);
	const dec = Date.UTC(2026, 11, 15);
	postEntry(s, T, dec, "111", "511", 100_000_000); // revenue actual
	postEntry(s, T, dec, "642", "111", 40_000_000); // expense actual
	const budget = s.bi.createBudget(T, {
		name: "December plan",
		period: "2026-12",
		varianceThresholdPct: 10,
	});
	s.bi.addBudgetLine(T, budget.id, {
		accountCode: "511",
		amount: 90_000_000,
	});
	const withLines = s.bi.addBudgetLine(T, budget.id, {
		accountCode: "642",
		amount: 50_000_000,
	});
	assert.equal(withLines.lines.length, 2);

	const variance = s.bi.getBudgetVariance(T, budget.id);
	const revenue = variance.lines.find((line) => line.accountCode === "511")!;
	assert.equal(revenue.actualAmount, 100_000_000);
	assert.equal(revenue.variance, 10_000_000);
	assert.equal(revenue.variancePct, 11.11);
	assert.equal(revenue.breached, true);
	const expense = variance.lines.find((line) => line.accountCode === "642")!;
	assert.equal(expense.actualAmount, 40_000_000);
	assert.equal(expense.variance, -10_000_000);
	assert.equal(expense.variancePct, -20);
	assert.equal(expense.breached, true);
	assert.equal(variance.totalBudget, 140_000_000);
	assert.equal(variance.totalActual, 140_000_000);
	assert.equal(eventCount(s, T, "bi.budget-variance-breach"), 2);
	// Re-evaluation does not duplicate breach events (idempotent ids).
	s.bi.getBudgetVariance(T, budget.id);
	assert.equal(eventCount(s, T, "bi.budget-variance-breach"), 2);
});

test("scenario projection applies growth by account class with adjustment override (BI-04)", () => {
	const s = makeStack();
	const T = tenant(6);
	const budget = s.bi.createBudget(T, {
		name: "Base plan",
		period: "2027-01",
	});
	s.bi.addBudgetLine(T, budget.id, {
		accountCode: "511",
		amount: 90_000_000,
	});
	s.bi.addBudgetLine(T, budget.id, {
		accountCode: "642",
		amount: 50_000_000,
	});
	s.bi.addBudgetLine(T, budget.id, {
		accountCode: "156",
		amount: 20_000_000,
	});
	const scenario = s.bi.createScenario(T, {
		budgetId: budget.id,
		name: "Growth with lean ops",
		revenueGrowthPct: 10,
		costGrowthPct: 5,
		accountAdjustments: [{ accountCode: "642", deltaPct: -10 }],
	});
	const projection = s.bi.projectScenario(T, scenario.id);
	const byAccount = new Map(
		projection.lines.map((line) => [line.accountCode, line]),
	);
	assert.equal(byAccount.get("511")!.projectedAmount, 99_000_000);
	assert.equal(byAccount.get("511")!.basis, "revenue");
	// The explicit -10% adjustment wins over the +5% cost growth.
	assert.equal(byAccount.get("642")!.projectedAmount, 45_000_000);
	assert.equal(byAccount.get("642")!.basis, "adjustment");
	assert.equal(byAccount.get("156")!.projectedAmount, 20_000_000);
	assert.equal(byAccount.get("156")!.basis, "flat");
	assert.equal(projection.totalBase, 160_000_000);
	assert.equal(projection.totalProjected, 164_000_000);
});

test("KPI values carry period comparison and the data-quality block (BI-01/06/08)", () => {
	const s = makeStack();
	const T = tenant(7);
	postEntry(s, T, Date.UTC(2026, 10, 15), "111", "511", 80_000_000);
	postEntry(s, T, Date.UTC(2026, 11, 15), "111", "511", 100_000_000);
	s.bi.createKpi(T, {
		key: "revenue-ledger",
		name: "Revenue (ledger)",
		kind: "ledger.balance",
		accountCode: "511",
	});
	const value = s.bi.getKpiValue(T, "revenue-ledger", {
		period: "2026-12",
	});
	assert.equal(value.value, 100_000_000);
	assert.equal(value.previousPeriod, "2026-11");
	assert.equal(value.previousValue, 80_000_000);
	assert.equal(value.deltaPct, 25);
	assert.equal(value.quality.coveragePct, 100);
	assert.equal(value.quality.freshnessMinutes, 0);
	assert.equal(value.quality.sources[0]!.name, "accounting");
	assert.equal(value.quality.sources[0]!.status, "ok");
});

test("sales KPI reconciles POS totals against the revenue ledger (BI-08-T2)", () => {
	const s = makeStack();
	const T = tenant(8);
	const warehouse = s.inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-A", quantity: 1, unitPrice: 1_000_000 },
	]); // 1,100,000
	seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-B", quantity: 1, unitPrice: 500_000 },
	]); // 550,000
	// The same revenue recognised in the ledger for the current period.
	postEntry(s, T, Date.now(), "111", "511", 1_650_000);
	s.bi.createKpi(T, {
		key: "sales-revenue",
		name: "Sales revenue",
		kind: "sales.total",
	});
	const period = new Date().toISOString().slice(0, 7);
	const value = s.bi.getKpiValue(T, "sales-revenue", { period });
	assert.equal(value.value, 1_650_000);
	assert.ok(value.quality.reconciliation);
	assert.equal(value.quality.reconciliation!.ledgerValue, 1_650_000);
	assert.equal(value.quality.reconciliation!.difference, 0);
	assert.equal(value.quality.reconciliation!.reconciled, true);
	// Role dashboards compose widgets over the same dictionary (BI-02/07).
	const widget = s.bi.createWidget(T, {
		role: "owner",
		type: "kpi",
		title: "Revenue this month",
		kpiKey: "sales-revenue",
	});
	assert.equal(widget.kpiKey, "sales-revenue");
	assert.equal(s.bi.listWidgets(T, { role: "owner" }).length, 1);
	assert.equal(s.bi.listWidgets(T, { role: "cashier" }).length, 0);
});

test("sales time-series is read-only, zero-filled and excludes returned orders (sprint-2)", () => {
	const s = makeStack();
	const T = tenant(11);
	const warehouse = s.inventory.createWarehouse(T, {
		code: "WH1",
		name: "Main",
	});
	seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-A", quantity: 1, unitPrice: 1_000_000 },
	]); // total 1,100,000
	const returned = seedOrder(s, T, warehouse.id, [
		{ sku: "SKU-B", quantity: 1, unitPrice: 500_000 },
	]);
	s.pos.recordReturn(T, {
		orderId: returned.id,
		lines: [{ sku: "SKU-B", quantity: 1 }],
		refundSubtotal: 500_000,
		vatRefund: 50_000,
		reason: "khách trả hàng",
		correlationId: "corr-return",
	});
	const auditBefore = s.audit.count(T);
	const eventsBefore = s.outbox.list(T, {}).length;
	const series = s.reporting.getSalesTimeSeries(T, { days: 14 });
	assert.equal(series.points.length, 14);
	assert.equal(series.totalRevenue, 1_100_000);
	assert.equal(series.totalOrders, 1);
	const today = series.points[series.points.length - 1]!;
	assert.equal(today.date, new Date().toISOString().slice(0, 10));
	assert.equal(today.revenue, 1_100_000);
	assert.ok(
		series.points.slice(0, -1).every((p) => p.revenue === 0 && p.orders === 0),
		"empty days are real zeros",
	);
	// Reading the series writes nothing: no audit row, no event, no run.
	assert.equal(s.audit.count(T), auditBefore);
	assert.equal(s.outbox.list(T, {}).length, eventsBefore);
	assert.equal(s.reporting.listRuns(T, {}, { page: 1, pageSize: 10 }).total, 0);
	// Window validation is enforced.
	assert.throws(() => s.reporting.getSalesTimeSeries(T, { days: 0 }));
	assert.throws(() => s.reporting.getSalesTimeSeries(T, { days: 91 }));
	assert.throws(() => s.reporting.getSalesTimeSeries(T, { days: 1.5 }));
	// Tenant isolation.
	assert.equal(s.reporting.getSalesTimeSeries(tenant(12), { days: 7 }).totalOrders, 0);
});

test("reporting/BI lists auto-search and sort newest first; rule/KPI/scenario full edit (sprint-2)", () => {
	const s = makeStack();
	const T = tenant(13);
	const first = s.reporting.createDefinition(T, {
		code: "RPT-A",
		name: "Doanh thu ngày",
		category: "sales",
		metric: "sales.total",
		windowDays: 7,
	});
	// Distinct createdAt milliseconds so newest-first is observable.
	Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3);
	const second = s.reporting.createDefinition(T, {
		code: "RPT-B",
		name: "Tồn kho thấp",
		category: "inventory",
		metric: "inventory.lowStockCount",
		windowDays: 1,
	});
	const defs = s.reporting.listDefinitions(T, {}, { page: 1, pageSize: 10 });
	assert.deepEqual(
		defs.items.map((d) => d.id),
		[second.id, first.id],
		"newest definition first",
	);
	assert.equal(
		s.reporting.listDefinitions(T, { q: "doanh thu" }, { page: 1, pageSize: 10 }).total,
		1,
	);
	assert.equal(
		s.reporting.listDefinitions(T, { q: "RPT-B" }, { page: 1, pageSize: 10 }).items[0]!.id,
		second.id,
	);

	const rule = s.reporting.createRule(T, {
		name: "Tồn thấp",
		metric: "inventory.lowStockCount",
		operator: "gt",
		threshold: 5,
	});
	const updatedRule = s.reporting.updateRule(T, rule.id, {
		metric: "sales.orders",
		operator: "lt",
		threshold: 3,
		windowDays: 7,
		mode: "threshold",
	});
	assert.equal(updatedRule.metric, "sales.orders");
	assert.equal(updatedRule.operator, "lt");
	assert.equal(updatedRule.windowDays, 7);
	assert.throws(() =>
		s.reporting.updateRule(T, rule.id, { metric: "ledger.balance" }),
	);
	assert.equal(s.reporting.listRules(T, { q: "tồn" }).length, 1);
	assert.equal(s.reporting.listRules(T, { q: "không có" }).length, 0);

	const budget = s.bi.createBudget(T, { name: "Ngân sách 12", period: "2026-12" });
	const scenario = s.bi.createScenario(T, {
		budgetId: budget.id,
		name: "Tăng trưởng",
		revenueGrowthPct: 5,
		costGrowthPct: 3,
	});
	const updatedScenario = s.bi.updateScenario(T, scenario.id, {
		revenueGrowthPct: 12,
	});
	assert.equal(updatedScenario.revenueGrowthPct, 12);
	assert.equal(updatedScenario.costGrowthPct, 3);
	assert.equal(s.bi.listScenarios(T, { q: "tăng" }).length, 1);
	assert.equal(s.bi.listBudgets(T, { q: "2026-12" }).length, 1);

	s.bi.createKpi(T, {
		key: "doanh-thu",
		name: "Doanh thu tháng",
		kind: "sales.total",
		target: 100_000_000,
	});
	const updatedKpi = s.bi.updateKpi(T, "doanh-thu", {
		name: "Doanh thu tháng (mới)",
		target: 120_000_000,
	});
	assert.equal(updatedKpi.name, "Doanh thu tháng (mới)");
	assert.equal(updatedKpi.target, 120_000_000);
	assert.equal(updatedKpi.unit, "VND");
	assert.throws(() => s.bi.updateKpi(T, "doanh-thu", { kind: "ledger.balance" }));
	assert.equal(s.bi.listKpis(T, { q: "doanh" }).length, 1);
	assert.equal(s.bi.listKpis(T, { q: "xyz" }).length, 0);
});
