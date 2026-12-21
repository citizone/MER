import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

describe("bi-budgeting frontend-api", { concurrency: false }, () => {
  let api: TestApi; let tenant: string; let owner: TestActor; let lib: any;
  before(async () => {
    api = await bootTestApi(); tenant = api.newTenant(); owner = await api.createActor(tenant, "owner");
    wireFrontendClient(api, owner);
    const spec: string = "../../../../frontend/src/lib/mer/bi.js";
    lib = await import(spec);
  });
  after(async () => { await api.close(); });
  let budgetId = "";

  test("budgets, lines, variance, org-unit variance (dashboard regression)", async () => {
    assert.equal(lib.biOrgId(), tenant);
    assert.ok(lib.KPI_KINDS.length > 0);
    const budget = await lib.createBudget(tenant, { name: "Budget Dec", period: "2026-12" });
    budgetId = budget.id;
    assert.ok((await lib.listBudgets(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.getBudget(tenant, budgetId)).id, budgetId);
    assert.equal((await lib.updateBudget(tenant, budgetId, { status: "active" })).status, "active");
    const line: any = await lib.addBudgetLine(tenant, budgetId, { accountCode: "511", amount: 90000, category: "rev" });
    assert.ok(line);
    await assert.rejects(lib.addBudgetLine(tenant, budgetId, { accountCode: "511", amount: 1 }),
      (e: any) => e.status === 409);
    assert.equal((await lib.getBudgetVariance(tenant, budgetId)).totalBudget, 90000);
    assert.equal((await lib.getOrgUnitVariance(tenant, budgetId)).budgetId, budgetId);
    const budget2 = await lib.createBudget(tenant, { name: "Temp", period: "2027-02" });
    assert.equal((await lib.deleteBudget(tenant, budget2.id)).deleted, true);
  });

  test("scenarios, KPIs, widgets, forecast", async () => {
    const scenario = await lib.createScenario(tenant, { budgetId, name: "Growth", revenueGrowthPct: 10, costGrowthPct: 5 });
    assert.ok((await lib.listScenarios(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.getScenario(tenant, scenario.id)).id, scenario.id);
    assert.equal((await lib.updateScenario(tenant, scenario.id, { revenueGrowthPct: 20 })).revenueGrowthPct, 20);
    assert.equal((await lib.projectScenario(tenant, scenario.id)).totalProjected, 108000);
    assert.equal((await lib.deleteScenario(tenant, scenario.id)).deleted, true);
    const kpi = await lib.createKpi(tenant, { key: "rev-kpi", name: "Revenue", kind: "sales.total", target: 1000 });
    assert.equal(kpi.key, "rev-kpi");
    assert.ok((await lib.listKpis(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.updateKpi(tenant, "rev-kpi", { target: 2000 })).target, 2000);
    assert.equal((await lib.getKpiValue(tenant, "rev-kpi")).key, "rev-kpi");
    assert.equal((await lib.getKpiConfidence(tenant, "rev-kpi")).key, "rev-kpi");
    const widget = await lib.createWidget(tenant, { role: "owner", type: "kpi", title: "Rev widget", kpiKey: "rev-kpi" });
    assert.ok((await lib.listWidgets(tenant, { role: "owner" }, 1, 10)).total >= 1);
    assert.equal((await lib.updateWidget(tenant, widget.id, { title: "Rev2" })).title, "Rev2");
    const forecast = await lib.runThreeScenarioForecast(tenant, { budgetId, months: 3, openingCash: 1000 });
    assert.equal(forecast.scenarios.length, 3);
    assert.equal((await lib.deleteWidget(tenant, widget.id)).deleted, true);
    assert.equal((await lib.deleteKpi(tenant, "rev-kpi")).deleted, true);
    await assert.rejects(lib.getKpiValue(tenant, "nope"), (e: any) => e.status === 404);
  });
});
