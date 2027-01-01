import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { runRouteMatrix, assertEnvelope } from "../../../support/route-matrix";

describe("reporting-alerts", { concurrency: false }, () => {

let api: TestApi; let tenant: string; let owner: TestActor; let staff: TestActor; let other: TestActor;
const now = Date.now();
before(async () => {
  api = await bootTestApi(); tenant = api.newTenant();
  owner = await api.createActor(tenant, "owner"); staff = await api.createActor(tenant, "staff");
  other = await api.createActor(api.newTenant(), "owner");
});
after(async () => { await api.close(); });
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
  api.request(method, `/orgs/${tenant}/reporting${path}`, { token, body });
let definitionId = "";

test("route matrix + dashboard metrics never Forbidden for owner (regression)", async () => {
  const routes = await runRouteMatrix(api, "reporting-alerts", { owner, staff, otherTenantOwner: other });
  assert.equal(routes.length, 36);
  for (const path of ["/metrics", "/metrics/time-series?days=7", "/definitions", "/alerts/instances"]) {
    const r = await req("GET", path); assert.equal(r.status, 200, path);
  }
});

test("definition CRUD, duplicate, search, pagination, run lifecycle", async () => {
  const def = await req("POST", "/definitions", { code: "R1", name: "Sales total", category: "sales", metric: "sales.total", windowDays: 30, dashboard: true, actorId: "spoofed" });
  assert.equal(def.status, 201); definitionId = def.body.data.id;
  assert.equal(def.body.data.createdBy, owner.accountId);
  assert.equal((await req("POST", "/definitions", { code: "R1", name: "Dup", category: "sales", metric: "sales.total" })).status, 409);
  const def2 = await req("POST", "/definitions", { code: "R2", name: "Orders alpha", category: "sales", metric: "sales.orders" });
  assert.equal(def2.status, 201);
  const page = await req("GET", "/definitions?page=1&pageSize=1");
  assert.equal(page.body.data.total, 2); assert.equal(page.body.data.items[0].code, "R2", "newest first");
  const search = await req("GET", "/definitions?q=alpha"); assert.equal(search.body.data.total, 1);
  const injection = await req("GET", `/definitions?q=${encodeURIComponent("' OR 1=1 --")}`); assert.equal(injection.body.data.total, 0);
  assert.equal((await req("GET", `/definitions/${definitionId}`)).body.data.code, "R1");
  const cross = await api.request("GET", `/orgs/${other.tenantId}/reporting/definitions/${definitionId}`, { token: other.token });
  assert.equal(cross.status, 404);
  assert.equal((await req("GET", "/definitions", undefined, staff.token)).status, 403);
  const updated = await req("PATCH", `/definitions/${definitionId}`, { name: "Sales v2", windowDays: 7 });
  assert.equal(updated.body.data.name, "Sales v2");
  const run = await req("POST", `/reports/${definitionId}/run`, {});
  assert.equal(run.status, 201); assert.equal(run.body.data.definitionId, definitionId);
  assert.equal((await req("GET", "/runs")).body.data.total >= 1, true);
  assert.equal((await req("GET", `/runs/${run.body.data.id}`)).body.data.id, run.body.data.id);
  const del = await req("DELETE", `/definitions/${def2.body.data.id}`, {});
  assert.equal(del.body.data.deleted, true);
  assert.equal((await req("GET", `/definitions/${def2.body.data.id}`)).status, 404);
});

test("metrics, time-series validation, bogus metric must not 500", async () => {
  const metrics = await req("GET", "/metrics"); assert.equal(metrics.status, 200); assert.ok(Array.isArray(metrics.body.data));
  const one = await req("GET", "/metrics?metric=sales.total"); assert.equal(one.body.data.length, 1);
  const bogus = await req("GET", "/metrics?metric=bogus"); assert.equal(bogus.status, 400); assertEnvelope(bogus.body, "bogus metric");
  const series = await req("GET", "/metrics/time-series?days=3");
  assert.equal(series.body.data.points.length, 3);
  assert.equal((await req("GET", "/metrics/time-series?days=abc")).status, 400);
  assert.equal((await req("GET", "/metrics/time-series?days=-5")).status, 400);
  assert.equal((await req("GET", "/metrics/time-series?days=100000")).status, 400);
  const chart = await req("GET", "/charts/time-series?granularity=month&from=2026-01-01&to=2026-03-31&compare=previousYear");
  assert.equal(chart.status, 200);
  assert.deepEqual(chart.body.data.categories.map((c: any) => c.key), ["2026-01", "2026-02", "2026-03"]);
  assert.equal(chart.body.data.series[0].data.length, 3);
  assert.equal((await req("GET", "/charts/breakdown?groupBy=paymentMethod")).status, 200);
  assert.equal((await req("GET", "/charts/kpis?granularity=year")).status, 200);
  assert.equal((await req("GET", "/charts/time-series?granularity=hour")).status, 400);
  assert.equal((await req("GET", "/charts/time-series?metrics=inventory.availableUnits")).status, 400);
  assert.equal((await req("GET", "/charts/time-series", undefined, staff.token)).status, 403);
});

test("schedules run-due and delete", async () => {
  const sch = await req("POST", "/schedules", { definitionId, name: "Daily", frequency: "daily", channel: "in-app", recipients: ["a@b.c"], nextRunAt: now - 1000 });
  assert.equal(sch.status, 201);
  assert.ok((await req("GET", "/schedules?q=Daily")).body.data.length >= 1);
  const updated = await req("PATCH", `/schedules/${sch.body.data.id}`, { name: "Daily2" });
  assert.equal(updated.body.data.name, "Daily2");
  const due = await req("POST", "/schedules/run-due", {}); assert.equal(due.status, 201);
  const dueAgain = await req("POST", "/schedules/run-due", {}); assert.equal(dueAgain.status, 201);
  assert.equal((await req("DELETE", `/schedules/${sch.body.data.id}`, {})).body.data.deleted, true);
});

test("alert rule lifecycle: evaluate, acknowledge, escalate, assign, complete, resolve", async () => {
  const rule = await req("POST", "/alert-rules", { name: "Orders>=0", metric: "sales.orders", mode: "threshold", operator: "gte", threshold: 0, severity: "warning", channel: "in-app", recipients: ["a@b.c"], cooldownMinutes: 0 });
  assert.equal(rule.status, 201);
  assert.ok((await req("GET", "/alert-rules?q=Orders")).body.data.length >= 1);
  assert.equal((await req("PATCH", `/alert-rules/${rule.body.data.id}`, { threshold: 0 })).status, 200);
  const evaluated = await req("POST", "/alerts/evaluate", {}); assert.equal(evaluated.status, 201);
  const instances = await req("GET", "/alerts/instances?status=open");
  assert.ok(instances.body.data.total >= 1);
  const iid = instances.body.data.items[0].id;
  const ack = await req("POST", `/alerts/instances/${iid}/acknowledge`, { note: "ok", actorId: "spoofed" });
  assert.equal(ack.body.data.status, "acknowledged");
  assert.ok(!JSON.stringify(ack.body.data.history).includes("spoofed"), "actor spoofing blocked");
  const esc = await req("POST", `/alerts/instances/${iid}/escalate`, {}); assert.equal(esc.body.data.status, "escalated");
  const assigned = await req("POST", `/alerts/instances/${iid}/assign`, { assigneeId: owner.accountId, dueAt: now + 86_400_000 });
  assert.equal(assigned.status, 201);
  const tasks = await req("GET", "/alert-tasks"); assert.ok(tasks.body.data.length >= 1);
  const completed = await req("POST", `/alert-tasks/${assigned.body.data.task.id}/complete`, {});
  assert.equal(completed.body.data.status, "done");
  const resolved = await req("POST", `/alerts/instances/${iid}/resolve`, {}); assert.equal(resolved.body.data.status, "resolved");
  assert.equal((await req("DELETE", `/alert-rules/${rule.body.data.id}`, {})).body.data.deleted, true);
});

test("suggestions, quality, digests, root-cause", async () => {
  const suggestions = await req("GET", "/purchase-suggestions"); assert.equal(suggestions.status, 200);
  const items = Array.isArray(suggestions.body.data) ? suggestions.body.data : suggestions.body.data.items;
  if (items.length > 0) {
    const fb = await req("POST", `/purchase-suggestions/${items[0].id}/feedback`, { decision: "accepted" });
    assert.ok(fb.status < 500);
  } else {
    const fb = await req("POST", `/purchase-suggestions/00000000-0000-4000-8000-000000000000/feedback`, { decision: "accepted" });
    assert.ok(fb.status >= 400 && fb.status < 500);
  }
  const quality = await req("GET", "/suggestion-quality"); assert.equal(quality.status, 200); assert.ok("total" in quality.body.data);
  const digest = await req("POST", "/digests/run", { windowDays: 7 }); assert.equal(digest.status, 201);
  assert.ok((await req("GET", "/digests")).body.data.length >= 1);
  const root = await req("GET", "/revenue/root-cause?windowDays=7"); assert.equal(root.status, 200);
  assert.equal((await req("GET", "/revenue/root-cause?windowDays=abc")).status, 400);
});

test("validation boundaries and injection", async () => {
  for (const body of [{}, { code: "", name: null, category: 1, metric: "bogus", windowDays: "x" },
    { code: "R9", name: "x".repeat(10001), category: "c", metric: "sales.total" }]) {
    const r = await req("POST", "/definitions", body);
    assert.ok(r.status >= 400 && r.status < 500, `got ${r.status}`); assertEnvelope(r.body, "validation");
  }
  const proto = await api.request("POST", `/orgs/${tenant}/reporting/definitions`, { token: owner.token, rawBody: '{"__proto__":{"polluted":1},"code":"RP","name":"P","category":"c","metric":"sales.total"}' });
  assert.ok(proto.status < 500); assert.equal(({} as any).polluted, undefined);
});

});
