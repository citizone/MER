import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

describe("reporting-alerts frontend-api", { concurrency: false }, () => {
  let api: TestApi; let tenant: string; let owner: TestActor; let lib: any;
  const now = Date.now();
  before(async () => {
    api = await bootTestApi(); tenant = api.newTenant(); owner = await api.createActor(tenant, "owner");
    wireFrontendClient(api, owner);
    const spec: string = "../../../../frontend/src/lib/mer/reporting.js";
    lib = await import(spec);
  });
  after(async () => { await api.close(); });
  let definitionId = "";

  test("definitions, runs, metrics, time-series (dashboard regression)", async () => {
    assert.equal(lib.reportingOrgId(), tenant);
    assert.ok(lib.METRIC_KEYS.includes("sales.total"));
    const def = await lib.createDefinition(tenant, { code: "R1", name: "Sales", category: "sales", metric: "sales.total", windowDays: 30, dashboard: true });
    definitionId = def.id;
    assert.equal((await lib.listDefinitions(tenant, 1, 10)).total, 1);
    assert.equal((await lib.getDefinition(tenant, definitionId)).code, "R1");
    assert.equal((await lib.updateDefinition(tenant, definitionId, { name: "Sales v2" })).name, "Sales v2");
    const run = await lib.runReport(tenant, definitionId, {});
    assert.equal(run.definitionId, definitionId);
    assert.ok((await lib.listRuns(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.getRun(tenant, run.id)).id, run.id);
    const metrics = await lib.listMetrics(tenant); assert.ok(metrics.length >= 1);
    const series = await lib.getSalesTimeSeries(tenant, 3); assert.equal(series.points.length, 3);
    await assert.rejects(lib.createDefinition(tenant, { code: "R1", name: "Dup", category: "sales", metric: "sales.total" }),
      (e: any) => e.status === 409);
    const def2 = await lib.createDefinition(tenant, { code: "R2", name: "Orders", category: "sales", metric: "sales.orders" });
    assert.equal((await lib.deleteDefinition(tenant, def2.id)).deleted, true);
  });

  test("schedules and alert lifecycle", async () => {
    const sch = await lib.createSchedule(tenant, { definitionId, name: "Daily", frequency: "daily", channel: "in-app", recipients: ["a@b.c"], nextRunAt: now - 1000 });
    assert.ok((await lib.listSchedules(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.updateSchedule(tenant, sch.id, { name: "Daily2" })).name, "Daily2");
    await lib.runDueSchedules(tenant);
    assert.equal((await lib.deleteSchedule(tenant, sch.id)).deleted, true);
    const rule = await lib.createAlertRule(tenant, { name: "Orders>=0", metric: "sales.orders", mode: "threshold", operator: "gte", threshold: 0, severity: "warning", channel: "in-app", recipients: ["a@b.c"], cooldownMinutes: 0 });
    assert.ok((await lib.listAlertRules(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.updateAlertRule(tenant, rule.id, { threshold: 0 })).id, rule.id);
    await lib.evaluateAlerts(tenant);
    const instances = await lib.listAlertInstances(tenant, { status: "open" }, 1, 10);
    assert.ok(instances.total >= 1);
    const iid = instances.items[0].id;
    assert.equal((await lib.acknowledgeAlert(tenant, iid, { note: "ok" })).status, "acknowledged");
    assert.equal((await lib.escalateAlert(tenant, iid, {})).status, "escalated");
    const assigned = await lib.assignAlertTask(tenant, iid, { assigneeId: owner.accountId, dueAt: now + 86_400_000 });
    assert.ok(assigned.task.id);
    assert.ok((await lib.listAlertTasks(tenant)).length >= 1);
    assert.equal((await lib.completeAlertTask(tenant, assigned.task.id)).status, "done");
    assert.equal((await lib.resolveAlert(tenant, iid, {})).status, "resolved");
    assert.equal((await lib.deleteAlertRule(tenant, rule.id)).deleted, true);
  });

  test("suggestions, quality, digests, root-cause", async () => {
    const suggestions = await lib.listPurchaseSuggestions(tenant, 1, 10);
    assert.ok(suggestions.total >= 0);
    if (suggestions.items.length > 0) {
      const fb = await lib.suggestionFeedback(tenant, suggestions.items[0].id, { status: "accepted" });
      assert.ok(fb);
    } else {
      await assert.rejects(
        lib.suggestionFeedback(tenant, "00000000-0000-4000-8000-000000000000", { status: "accepted" }),
        (e: any) => e.status >= 400 && e.status < 500);
    }
    const quality = await lib.getSuggestionQuality(tenant); assert.ok("total" in quality);
    const digest = await lib.runDigest(tenant, { windowDays: 7 }); assert.ok(digest.id);
    assert.ok((await lib.listDigests(tenant)).length >= 1);
    const root = await lib.getRevenueRootCause(tenant, 7); assert.equal(root.windowDays, 7);
  });
});
