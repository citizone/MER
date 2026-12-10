import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { runRouteMatrix, assertEnvelope } from "../../../support/route-matrix";

describe("executive-workspace", { concurrency: false }, () => {

let api: TestApi; let tenant: string; let owner: TestActor; let staff: TestActor; let other: TestActor;
before(async () => {
  api = await bootTestApi(); tenant = api.newTenant();
  owner = await api.createActor(tenant, "owner"); staff = await api.createActor(tenant, "staff");
  other = await api.createActor(api.newTenant(), "owner");
});
after(async () => { await api.close(); });
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
  api.request(method, `/orgs/${tenant}/executive${path}`, { token, body });

test("route matrix + executive dashboard never Forbidden for owner (regression)", async () => {
  const routes = await runRouteMatrix(api, "executive-workspace", { owner, staff, otherTenantOwner: other });
  assert.equal(routes.length, 12);
  for (const path of ["/overview", "/briefing", "/digest", "/approvals", "/action-items", "/prioritized-inbox", "/workspaces"]) {
    assert.equal((await req("GET", path)).status, 200, path);
  }
});

test("workspace registry CRUD, duplicate role, isolation, newest-first", async () => {
  const ws = await req("POST", "/workspaces", { role: "owner", title: "Owner WS", widgetKeys: ["rev"], menuRoutes: ["/dashboard"], actions: ["approve"], actorId: "spoofed" });
  assert.equal(ws.status, 201);
  assert.equal((await req("POST", "/workspaces", { role: "owner", title: "Dup" })).status, 409);
  const ws2 = await req("POST", "/workspaces", { role: "manager", title: "Manager WS" });
  assert.equal(ws2.status, 201);
  const list = await req("GET", "/workspaces");
  assert.ok(list.body.data[0].createdAt >= list.body.data[1].createdAt, "newest first");
  assert.equal((await req("GET", "/workspaces?role=manager")).body.data.length, 1);
  assert.equal((await req("GET", `/workspaces?role=${encodeURIComponent("' OR 1=1 --")}`)).body.data.length, 0);
  assert.equal((await req("GET", `/workspaces/${ws.body.data.id}`)).body.data.title, "Owner WS");
  const cross = await api.request("GET", `/orgs/${other.tenantId}/executive/workspaces/${ws.body.data.id}`, { token: other.token });
  assert.equal(cross.status, 404);
  assert.equal((await req("GET", "/workspaces", undefined, staff.token)).status, 403);
  assert.equal((await req("PATCH", `/workspaces/${ws.body.data.id}`, { title: "Owner WS2" })).body.data.title, "Owner WS2");
});

test("overview, briefing, digest, ask, approvals, action items, inbox", async () => {
  const overview = await req("GET", "/overview");
  assert.ok("revenue" in overview.body.data); assert.ok("pendingApprovals" in overview.body.data);
  const briefing = await req("GET", "/briefing"); assert.ok(Array.isArray(briefing.body.data.lines));
  const digest = await req("GET", "/digest"); assert.equal(digest.status, 200);
  const ask = await req("POST", "/ask", { question: "Doanh thu 30 ngày?" });
  assert.equal(ask.status, 201); assert.ok(typeof ask.body.data.answer === "string");
  const approvals = await req("GET", "/approvals"); assert.ok(Array.isArray(approvals.body.data));
  const decide = await req("POST", "/approvals/00000000-0000-4000-8000-000000000000/decide", { decision: "approved", actorId: "spoofed" });
  assert.equal(decide.status, 404); assertEnvelope(decide.body, "decide missing workflow");
  const items = await req("GET", "/action-items"); assert.ok(Array.isArray(items.body.data));
  const inbox = await req("GET", "/prioritized-inbox"); assert.ok(Array.isArray(inbox.body.data.items));
});

test("validation boundaries and injection", async () => {
  for (const body of [{}, { role: "", title: null }, { role: "x", title: "x".repeat(10001) },
    { role: "y", title: "T", widgetKeys: "not-array" }]) {
    const r = await req("POST", "/workspaces", body);
    assert.ok(r.status >= 400 && r.status < 500, `got ${r.status}`); assertEnvelope(r.body, "validation");
  }
  for (const body of [{}, { question: "" }, { question: null }, { question: "x".repeat(10001) }]) {
    const r = await req("POST", "/ask", body); assert.equal(r.status, 400);
  }
  const proto = await api.request("POST", `/orgs/${tenant}/executive/workspaces`, { token: owner.token, rawBody: '{"__proto__":{"polluted":1},"role":"proto-role","title":"P"}' });
  assert.ok(proto.status < 500); assert.equal(({} as any).polluted, undefined);
});

});
