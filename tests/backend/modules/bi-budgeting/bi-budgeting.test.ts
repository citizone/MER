import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { runRouteMatrix, assertEnvelope } from "../../../support/route-matrix";

describe("bi-budgeting", { concurrency: false }, () => {

let api: TestApi; let tenant: string; let owner: TestActor; let staff: TestActor; let other: TestActor;
before(async () => {
  api = await bootTestApi(); tenant = api.newTenant();
  owner = await api.createActor(tenant, "owner"); staff = await api.createActor(tenant, "staff");
  other = await api.createActor(api.newTenant(), "owner");
});
after(async () => { await api.close(); });
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
  api.request(method, `/orgs/${tenant}/bi${path}`, { token, body });
let budgetId = "";

test("route matrix + BI dashboard reads never Forbidden for owner (regression)", async () => {
  const routes = await runRouteMatrix(api, "bi-budgeting", { owner, staff, otherTenantOwner: other });
  assert.equal(routes.length, 25);
  for (const path of ["/budgets", "/kpis", "/widgets", "/scenarios"]) assert.equal((await req("GET", path)).status, 200, path);
});

test("budget CRUD, lines, duplicate line, variance, search newest-first", async () => {
  const budget = await req("POST", "/budgets", { name: "Budget Dec", period: "2026-12", actorId: "spoofed" });
  assert.equal(budget.status, 201); budgetId = budget.body.data.id;
  assert.equal(budget.body.data.createdBy, owner.accountId);
  const budget2 = await req("POST", "/budgets", { name: "Budget alpha", period: "2027-01" });
  assert.equal(budget2.status, 201);
  const list = await req("GET", "/budgets");
  assert.equal(list.body.data[0].name, "Budget alpha", "newest first");
  assert.equal((await req("GET", "/budgets?q=alpha")).body.data.length, 1);
  assert.equal((await req("GET", `/budgets?q=${encodeURIComponent("' OR 1=1 --")}`)).body.data.length, 0);
  assert.equal((await req("GET", `/budgets/${budgetId}`)).body.data.id, budgetId);
  const cross = await api.request("GET", `/orgs/${other.tenantId}/bi/budgets/${budgetId}`, { token: other.token });
  assert.equal(cross.status, 404);
  assert.equal((await req("GET", "/budgets", undefined, staff.token)).status, 403);
  assert.equal((await req("PATCH", `/budgets/${budgetId}`, { status: "active" })).body.data.status, "active");
  const line = await req("POST", `/budgets/${budgetId}/lines`, { accountCode: "511", amount: 90000, category: "rev" });
  assert.equal(line.status, 201);
  assert.equal((await req("POST", `/budgets/${budgetId}/lines`, { accountCode: "511", amount: 1 })).status, 409);
  assert.equal((await req("POST", `/budgets/${budgetId}/lines`, { accountCode: "642", amount: -5 })).status, 400);
  const variance = await req("GET", `/budgets/${budgetId}/variance`);
  assert.equal(variance.body.data.totalBudget, 90000);
  const orgVariance = await req("GET", `/budgets/${budgetId}/org-unit-variance`);
  assert.equal(orgVariance.status, 200); assert.equal(orgVariance.body.data.budgetId, budgetId);
  assert.equal((await req("DELETE", `/budgets/${budget2.body.data.id}`, {})).body.data.deleted, true);
  assert.equal((await req("GET", `/budgets/${budget2.body.data.id}`)).status, 404);
});

test("scenario lifecycle and projection", async () => {
  const scenario = await req("POST", "/scenarios", { budgetId, name: "Growth", revenueGrowthPct: 10, costGrowthPct: 5 });
  assert.equal(scenario.status, 201); const sid = scenario.body.data.id;
  assert.ok((await req("GET", "/scenarios?q=Growth")).body.data.length >= 1);
  assert.equal((await req("GET", `/scenarios/${sid}`)).body.data.id, sid);
  assert.equal((await req("PATCH", `/scenarios/${sid}`, { revenueGrowthPct: 20 })).body.data.revenueGrowthPct, 20);
  const projection = await req("POST", `/scenarios/${sid}/project`, {});
  assert.equal(projection.status, 201); assert.equal(projection.body.data.totalProjected, 108000);
  assert.equal((await req("DELETE", `/scenarios/${sid}`, {})).body.data.deleted, true);
});

test("KPI lifecycle, duplicate key, value and confidence", async () => {
  const kpi = await req("POST", "/kpis", { key: "rev-kpi", name: "Revenue", kind: "sales.total", target: 1000 });
  assert.equal(kpi.status, 201);
  assert.equal((await req("POST", "/kpis", { key: "rev-kpi", name: "Dup", kind: "sales.total" })).status, 409);
  assert.ok((await req("GET", "/kpis?q=Revenue")).body.data.length >= 1);
  assert.equal((await req("PATCH", "/kpis/rev-kpi", { target: 2000 })).body.data.target, 2000);
  const value = await req("GET", "/kpis/rev-kpi/value"); assert.equal(value.body.data.key, "rev-kpi");
  const confidence = await req("GET", "/kpis/rev-kpi/confidence"); assert.equal(confidence.status, 200);
  assert.equal((await req("GET", "/kpis/nope/value")).status, 404);
  assert.equal((await req("DELETE", "/kpis/rev-kpi", {})).body.data.deleted, true);
});

test("widgets and three-scenario forecast", async () => {
  const widget = await req("POST", "/widgets", { role: "owner", type: "kpi", title: "Rev widget" });
  assert.equal(widget.status, 201);
  assert.ok((await req("GET", "/widgets?role=owner")).body.data.length >= 1);
  assert.equal((await req("PATCH", `/widgets/${widget.body.data.id}`, { title: "Rev2" })).body.data.title, "Rev2");
  const forecast = await req("POST", "/forecasts/three-scenarios", { budgetId, months: 3, openingCash: 1000 });
  assert.equal(forecast.status, 201); assert.equal(forecast.body.data.scenarios.length, 3);
  const badForecast = await req("POST", "/forecasts/three-scenarios", {});
  assert.ok(badForecast.status >= 400 && badForecast.status < 500);
  assert.equal((await req("DELETE", `/widgets/${widget.body.data.id}`, {})).body.data.deleted, true);
});

test("validation boundaries and injection", async () => {
  for (const body of [{}, { name: "", period: "bogus" }, { name: null, period: 1 },
    { name: "x".repeat(10001), period: "2026-12" }]) {
    const r = await req("POST", "/budgets", body);
    assert.ok(r.status >= 400 && r.status < 500, `got ${r.status}`); assertEnvelope(r.body, "validation");
  }
  const proto = await api.request("POST", `/orgs/${tenant}/bi/budgets`, { token: owner.token, rawBody: '{"__proto__":{"polluted":1},"name":"P","period":"2026-12"}' });
  assert.ok(proto.status < 500); assert.equal(({} as any).polluted, undefined);
});

});
