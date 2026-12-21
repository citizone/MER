import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

describe("executive-workspace frontend-api", { concurrency: false }, () => {
  let api: TestApi; let tenant: string; let owner: TestActor; let lib: any;
  before(async () => {
    api = await bootTestApi(); tenant = api.newTenant(); owner = await api.createActor(tenant, "owner");
    wireFrontendClient(api, owner);
    const spec: string = "../../../../frontend/src/lib/mer/executive.js";
    lib = await import(spec);
  });
  after(async () => { await api.close(); });

  test("workspaces and executive reads (dashboard regression)", async () => {
    assert.equal(lib.executiveOrgId(), tenant);
    const ws = await lib.createWorkspace(tenant, { role: "owner", title: "Owner WS", widgetKeys: ["rev"] });
    assert.ok((await lib.listWorkspaces(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.getWorkspace(tenant, ws.id)).title, "Owner WS");
    assert.equal((await lib.updateWorkspace(tenant, ws.id, { title: "Owner WS2" })).title, "Owner WS2");
    await assert.rejects(lib.createWorkspace(tenant, { role: "owner", title: "Dup" }),
      (e: any) => e.status === 409);
    const overview = await lib.getOverview(tenant); assert.ok("revenue" in overview);
    const briefing = await lib.getBriefing(tenant); assert.ok(Array.isArray(briefing.lines));
    assert.ok(Array.isArray(await lib.listApprovals(tenant)));
    await assert.rejects(
      lib.decideApproval(tenant, "00000000-0000-4000-8000-000000000000", { decision: "approved" }),
      (e: any) => e.status === 404);
    assert.ok(Array.isArray(await lib.listActionItems(tenant)));
    const digest = await lib.getDigest(tenant); assert.ok(digest);
    const ask = await lib.askMetrics(tenant, { question: "Doanh thu?" });
    assert.ok(typeof ask.answer === "string");
    const inbox = await lib.listPrioritizedInbox(tenant); assert.ok(Array.isArray(inbox.items));
    await assert.rejects(lib.askMetrics(tenant, { question: "" }), (e: any) => e.status === 400);
  });

  test("ceo dashboard client reads aggregate and surfaces 400", async () => {
    const spec: string = "../../../../frontend/src/lib/mer/ceoDashboard.js";
    const dash = await import(spec);
    const data = await dash.getCeoDashboard(tenant, { from: "2026-12-01", to: "2026-12-07" });
    assert.deepEqual(data.range, { from: "2026-12-01", to: "2026-12-07" });
    assert.deepEqual(data.previousRange, { from: "2026-11-24", to: "2026-11-30" });
    assert.equal(data.kpis.grossRevenue, 0);
    assert.equal(data.kpis.netRevenue, 0);
    assert.deepEqual(data.byChannel, []);
    assert.equal(data.timeSeries.length, 7);
    const filtered = await dash.getCeoDashboard(tenant, {
      from: "2026-12-01", to: "2026-12-07", channel: "pos", branchId: "wh-1",
    });
    assert.equal(filtered.kpis.totalOrders, 0);
    await assert.rejects(
      dash.getCeoDashboard(tenant, { from: "2026-12-07", to: "2026-12-01" }),
      (e: any) => e.status === 400);
  });
});
