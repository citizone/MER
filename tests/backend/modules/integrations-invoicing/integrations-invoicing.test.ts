import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { runRouteMatrix, assertEnvelope } from "../../../support/route-matrix";

describe("integrations-invoicing", { concurrency: false }, () => {

let api: TestApi; let tenant: string; let owner: TestActor; let staff: TestActor; let other: TestActor;
before(async () => {
  api = await bootTestApi(); tenant = api.newTenant();
  owner = await api.createActor(tenant, "owner"); staff = await api.createActor(tenant, "staff");
  other = await api.createActor(api.newTenant(), "owner");
});
after(async () => { await api.close(); });
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
  api.request(method, `/orgs/${tenant}/integrations${path}`, { token, body });

test("route matrix (staff denied: permission metadata is inventoried)", async () => {
  const routes = await runRouteMatrix(api, "integrations-invoicing", { owner, staff, otherTenantOwner: other });
  assert.equal(routes.length, 26);
  assert.ok(routes.every((r) => r.permission), "every route declares a permission");
});

test("provider config lifecycle and duplicate conflict", async () => {
  const prov = await req("POST", "/providers", { kind: "payment", provider: "vnpay", displayName: "VNPay", settings: { merchantId: "M1" }, actorId: "spoofed" });
  assert.equal(prov.status, 201);
  assert.equal((await req("POST", "/providers", { kind: "payment", provider: "vnpay", displayName: "Dup" })).status, 409);
  const list = await req("GET", "/providers?kind=payment&page=1&pageSize=1");
  assert.equal(list.body.data.total, 1);
  assert.equal((await req("GET", `/providers?kind=${encodeURIComponent("' OR 1=1 --")}`)).body.data.total, 0);
  const updated = await req("PATCH", `/providers/${prov.body.data.id}`, { displayName: "VNPay2", active: false });
  assert.equal(updated.body.data.displayName, "VNPay2"); assert.equal(updated.body.data.active, false);
  assert.equal((await req("GET", "/providers", undefined, staff.token)).status, 403);
});

test("payment lifecycle: idempotent create, succeed, refund bounds, fail", async () => {
  const body = { provider: "vnpay", method: "qr", amount: 1000, providerReference: "REF-1" };
  const pay = await req("POST", "/payments", body); assert.equal(pay.status, 201);
  const replay = await req("POST", "/payments", body); assert.equal(replay.body.data.id, pay.body.data.id);
  const id = pay.body.data.id;
  assert.equal((await req("POST", `/payments/${id}/refund`, { amount: 100 })).status, 409);
  const succeeded = await req("POST", `/payments/${id}/succeed`, {}); assert.equal(succeeded.body.data.status, "succeeded");
  const again = await req("POST", `/payments/${id}/succeed`, {}); assert.equal(again.body.data.status, "succeeded", "idempotent settle");
  assert.equal((await req("POST", `/payments/${id}/fail`, { reason: "late" })).status, 409);
  const refund = await req("POST", `/payments/${id}/refund`, { amount: 400 }); assert.equal(refund.body.data.refundedAmount, 400);
  assert.equal((await req("POST", `/payments/${id}/refund`, { amount: 9999 })).status, 409);
  const pay2 = await req("POST", "/payments", { provider: "vnpay", method: "card", amount: 500, providerReference: "REF-2" });
  const failed = await req("POST", `/payments/${pay2.body.data.id}/fail`, { reason: "declined" });
  assert.equal(failed.body.data.status, "failed");
  const list = await req("GET", "/payments?provider=vnpay&page=1&pageSize=10");
  assert.equal(list.body.data.total, 2);
  assert.ok(list.body.data.items[0].createdAt >= list.body.data.items[1].createdAt, "newest first");
  assert.equal((await req("GET", `/payments/${id}`)).body.data.id, id);
  const cross = await api.request("GET", `/orgs/${other.tenantId}/integrations/payments/${id}`, { token: other.token });
  assert.equal(cross.status, 404);
});

test("reconciliation incl. null/string lines regression", async () => {
  const report = await req("POST", "/payments/reconcile", { provider: "vnpay", lines: [{ providerReference: "REF-1", amount: 1000, status: "succeeded" }, { providerReference: "NOPE", amount: 1, status: "succeeded" }] });
  assert.equal(report.status, 201); assert.equal(report.body.data.matched, 1);
  assert.deepEqual(report.body.data.missingInSystem, ["NOPE"]);
  assert.equal((await req("POST", "/payments/reconcile", { provider: "vnpay", lines: [null] })).status, 400);
  assert.equal((await req("POST", "/payments/reconcile", { provider: "vnpay", lines: "x" })).status, 400);
  assert.equal((await req("POST", "/payments/reconcile", {})).status, 400);
});

test("e-invoice draft/issue/by-number/replace/cancel lifecycle (provider seam)", async () => {
  const draft = await req("POST", "/einvoices", { sourceType: "pos-order", sourceId: "order-1", buyerName: "Buyer", buyerTaxCode: "0312345678", subtotal: 1000, vatAmount: 100, provider: "einvoice-co", series: "C26TAA" });
  assert.equal(draft.status, 201); assert.equal(draft.body.data.status, "draft"); assert.equal(draft.body.data.total, 1100);
  const replay = await req("POST", "/einvoices", { sourceType: "pos-order", sourceId: "order-1", subtotal: 1000, vatAmount: 100 });
  assert.equal(replay.body.data.id, draft.body.data.id, "one live e-invoice per source");
  const id = draft.body.data.id;
  const issued = await req("POST", `/einvoices/${id}/issue`, {});
  assert.equal(issued.status, 201); assert.equal(issued.body.data.status, "issued");
  const number = issued.body.data.number ?? issued.body.data.invoiceNumber;
  assert.ok(number, "issued e-invoice carries a number");
  const byNumber = await req("GET", `/einvoices/by-number/${encodeURIComponent(number)}`);
  assert.equal(byNumber.status, 200); assert.equal(byNumber.body.data.id, id);
  assert.equal((await req("GET", `/einvoices/${id}`)).body.data.status, "issued");
  assert.equal((await req("GET", "/einvoices?status=issued")).body.data.total, 1);
  const replaced = await req("POST", `/einvoices/${id}/replace`, {});
  assert.ok(replaced.status < 500);
  const draft2 = await req("POST", "/einvoices", { sourceType: "pos-order", sourceId: "order-2", subtotal: 500, vatAmount: 50 });
  const cancelled = await req("POST", `/einvoices/${draft2.body.data.id}/cancel`, {});
  assert.equal(cancelled.body.data.status, "cancelled");
  assert.equal((await req("POST", `/einvoices/${draft2.body.data.id}/issue`, {})).status, 409);
});

test("cash registers, transmission batches, retry, health", async () => {
  const reg = await req("POST", "/cash-registers", { code: "REG1", name: "Register 1", warehouseId: "wh-1", provider: "einvoice-co", series: "C26" });
  assert.equal(reg.status, 201); const rid = reg.body.data.id;
  assert.equal((await req("POST", "/cash-registers", { code: "REG1", name: "Dup", warehouseId: "wh-1" })).status, 409);
  assert.equal((await req("GET", "/cash-registers")).body.data.length, 1);
  assert.equal((await req("GET", `/cash-registers/${rid}`)).body.data.code, "REG1");
  assert.equal((await req("PATCH", `/cash-registers/${rid}`, { name: "Register 1b" })).body.data.name, "Register 1b");
  const batch = await req("POST", `/cash-registers/${rid}/transmission-batches`, { periodStart: "2026-12-01", periodEnd: "2026-12-10" });
  assert.equal(batch.status, 201);
  assert.equal((await req("GET", `/cash-registers/${rid}/transmission-batches`)).body.data.length, 1);
  assert.equal((await req("GET", `/cash-registers/${rid}/transmission-batches/${batch.body.data.id}`)).body.data.id, batch.body.data.id);
  const retry = await req("POST", `/cash-registers/${rid}/transmission-batches/${batch.body.data.id}/retry`, {});
  assert.equal(retry.status, 201);
  const health = await req("GET", "/health"); assert.equal(health.status, 200); assert.ok("totals" in health.body.data);
});

test("validation boundaries and injection", async () => {
  for (const body of [{}, { kind: "bogus", provider: null, displayName: "x".repeat(10001) }]) {
    const r = await req("POST", "/providers", body);
    assert.ok(r.status >= 400 && r.status < 500, `got ${r.status}`); assertEnvelope(r.body, "validation");
  }
  for (const body of [{}, { provider: "", method: "barter", amount: -1, providerReference: null }]) {
    const r = await req("POST", "/payments", body); assert.ok(r.status >= 400 && r.status < 500);
  }
  const proto = await api.request("POST", `/orgs/${tenant}/integrations/providers`, { token: owner.token, rawBody: '{"__proto__":{"polluted":1},"kind":"einvoice","provider":"proto-co","displayName":"P"}' });
  assert.ok(proto.status < 500); assert.equal(({} as any).polluted, undefined);
});

});
