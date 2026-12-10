import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { runRouteMatrix, assertEnvelope } from "../../../support/route-matrix";

describe("finance-receivables", { concurrency: false }, () => {

let api: TestApi; let tenant: string; let owner: TestActor; let staff: TestActor; let other: TestActor;
const DAY = 86_400_000; const now = Date.now();
before(async () => {
  api = await bootTestApi(); tenant = api.newTenant();
  owner = await api.createActor(tenant, "owner"); staff = await api.createActor(tenant, "staff");
  other = await api.createActor(api.newTenant(), "owner");
});
after(async () => { await api.close(); });
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
  api.request(method, `/orgs/${tenant}/finance${path}`, { token, body });
let receivableId = ""; let payableId = ""; let paymentId = "";

test("route matrix", async () => {
  const routes = await runRouteMatrix(api, "finance-receivables", { owner, staff, otherTenantOwner: other });
  assert.equal(routes.length, 34);
});

test("receivable/payable lifecycle, idempotent create, pagination, isolation", async () => {
  const body = { sourceType: "order", sourceId: "o-1", counterpartyId: "cust-1", dueDate: now + DAY, subtotal: 1000, vatAmount: 100, actorId: "spoofed" };
  const rec = await req("POST", "/receivables", body); assert.equal(rec.status, 201);
  receivableId = rec.body.data.id; assert.equal(rec.body.data.total, 1100); assert.equal(rec.body.data.status, "open");
  const replay = await req("POST", "/receivables", body); assert.equal(replay.body.data.id, receivableId, "idempotent by source");
  const rec2 = await req("POST", "/receivables", { ...body, sourceId: "o-2", counterpartyId: "cust-2", dueDate: now + 2 * DAY });
  assert.equal(rec2.status, 201);
  const pay = await req("POST", "/payables", { sourceType: "po", sourceId: "p-1", counterpartyId: "sup-1", dueDate: now - 40 * DAY, subtotal: 500, vatAmount: 0 });
  assert.equal(pay.status, 201); payableId = pay.body.data.id;
  const page = await req("GET", "/receivables?page=1&pageSize=1");
  assert.equal(page.body.data.total, 2); assert.equal(page.body.data.items.length, 1);
  const filtered = await req("GET", "/receivables?counterpartyId=cust-2"); assert.equal(filtered.body.data.total, 1);
  const injection = await req("GET", `/receivables?counterpartyId=${encodeURIComponent("' OR 1=1 --")}`);
  assert.equal(injection.body.data.total, 0);
  const doc = await req("GET", `/documents/${receivableId}`); assert.equal(doc.body.data.id, receivableId);
  const cross = await api.request("GET", `/orgs/${other.tenantId}/finance/documents/${receivableId}`, { token: other.token });
  assert.equal(cross.status, 404);
  assert.equal((await req("GET", "/receivables", undefined, staff.token)).status, 403);
  const payables = await req("GET", "/payables?status=open"); assert.equal(payables.body.data.total, 1);
});

test("payments allocate, over-allocation conflicts, aging and forecast", async () => {
  const payment = await req("POST", "/payments", { direction: "in", counterpartyId: "cust-1", method: "cash", amount: 550, allocations: [{ documentId: receivableId, amount: 550 }], actorId: "spoofed" });
  assert.equal(payment.status, 201); paymentId = payment.body.data.id;
  assert.equal(payment.body.data.actorId, owner.accountId, "session actor wins over body");
  const doc = await req("GET", `/documents/${receivableId}`);
  assert.equal(doc.body.data.paidAmount, 550); assert.equal(doc.body.data.status, "partially-paid");
  const over = await req("POST", "/payments", { direction: "in", counterpartyId: "cust-1", method: "cash", amount: 9999, allocations: [{ documentId: receivableId, amount: 9999 }] });
  assert.equal(over.status, 409); assertEnvelope(over.body, "over");
  const list = await req("GET", "/payments?direction=in"); assert.equal(list.body.data.total, 1);
  const got = await req("GET", `/payments/${paymentId}`); assert.equal(got.body.data.amount, 550);
  const aging = await req("GET", "/aging"); assert.equal(aging.status, 200);
  assert.equal(aging.body.data.payables["31-60"], 500);
  const badAging = await req("GET", "/aging?asOf=abc"); assert.equal(badAging.status, 400);
  const forecast = await req("GET", "/cashflow-forecast?weeks=2");
  assert.equal(forecast.body.data.weeks.length, 2);
  assert.equal((await req("GET", "/cashflow-forecast?weeks=abc")).status, 400);
  assert.equal((await req("GET", "/cashflow-forecast?weeks=0")).status, 400);
});

test("debt reminders, bank reconciliation incl. null-line regression", async () => {
  const rule = await req("POST", "/debt-reminders/rules", { tier: "overdue", offsetDays: 1, channel: "internal", template: "Pay {amount}" });
  assert.equal(rule.status, 201);
  const run = await req("POST", "/debt-reminders/run", { asOf: now + 3 * DAY });
  assert.equal(run.status, 201);
  const rerun = await req("POST", "/debt-reminders/run", { asOf: now + 3 * DAY });
  assert.equal(rerun.status, 201); // idempotent per document/rule/day
  const log = await req("GET", "/debt-reminders/log"); assert.ok(log.body.data.total >= 1);
  const lines = await req("POST", "/bank-reconciliation/lines", { lines: [{ date: now, amount: 550, reference: "REF-1" }, { date: now, amount: -500, reference: "REF-2" }] });
  assert.equal(lines.status, 201); assert.equal(lines.body.data.length, 2);
  const nullLine = await req("POST", "/bank-reconciliation/lines", { lines: [null] });
  assert.equal(nullLine.status, 400, "null statement line must not 500");
  const wrongType = await req("POST", "/bank-reconciliation/lines", { lines: "x" }); assert.equal(wrongType.status, 400);
  const list = await req("GET", "/bank-reconciliation/lines?status=unmatched"); assert.equal(list.body.data.total, 2);
  const lineId = lines.body.data[0].id;
  assert.equal((await req("GET", `/bank-reconciliation/lines/${lineId}`)).body.data.id, lineId);
  const auto = await req("POST", "/bank-reconciliation/auto-match", {}); assert.equal(auto.status, 201);
  const manual = await req("POST", `/bank-reconciliation/lines/${lineId}/match`, { paymentId });
  assert.ok(manual.status < 500);
  if (manual.status === 201) assert.equal(manual.body.data.status, "matched");
});

test("installments approve/reject/cancel, generate-due, sync, newest-first", async () => {
  const mk = (ref: string) => req("POST", "/installments", { source: "bnpl", provider: "Prov", orderReference: ref, customerId: "cust-1", goodsAmount: 1200, downPayment: 200, termMonths: 10, firstDueDate: now, actorId: "spoofed" });
  const a = await mk("ORD-A"); assert.equal(a.status, 201);
  const contractId = a.body.data.contract.id; assert.equal(a.body.data.periods.length, 10);
  assert.equal(a.body.data.contract.actorId, owner.accountId);
  const b = await mk("ORD-B"); assert.equal(b.status, 201);
  const list = await req("GET", "/installments?page=1&pageSize=10");
  assert.ok(list.body.data.items[0].createdAt >= list.body.data.items[1].createdAt, "newest first");
  const detail = await req("GET", `/installments/${contractId}`); assert.equal(detail.body.data.contract.id, contractId);
  const approved = await req("POST", `/installments/${contractId}/approve`, { actorId: "spoofed" });
  assert.equal(approved.body.data.status, "active");
  assert.equal((await req("POST", `/installments/${contractId}/approve`, {})).status, 409);
  const gen = await req("POST", "/installments/generate-due", { asOf: now + DAY }); assert.equal(gen.status, 201);
  const gen2 = await req("POST", "/installments/generate-due", { asOf: now + DAY }); assert.equal(gen2.status, 201);
  assert.equal((await req("POST", "/installments/sync-statuses", { asOf: now })).status, 201);
  const rejected = await req("POST", `/installments/${b.body.data.contract.id}/reject`, {});
  assert.ok(rejected.status < 500);
  const c = await mk("ORD-C");
  const cancelled = await req("POST", `/installments/${c.body.data.contract.id}/cancel`, {});
  assert.ok(cancelled.status < 500);
});

test("agency partners, collections idempotency, settlement conflict", async () => {
  const partner = await req("POST", "/agency-partners", { code: "AG1", name: "Agency", commissionPercent: 5 });
  assert.equal(partner.status, 201); const pid = partner.body.data.id;
  assert.equal((await req("POST", "/agency-partners", { code: "AG1", name: "Dup", commissionPercent: 5 })).status, 409);
  assert.equal((await req("GET", "/agency-partners")).body.data.length, 1);
  assert.equal((await req("GET", `/agency-partners/${pid}`)).body.data.code, "AG1");
  const updated = await req("PATCH", `/agency-partners/${pid}`, { commissionPercent: 7 });
  assert.equal(updated.body.data.commissionPercent, 7);
  const coll = await req("POST", "/agency-collections", { partnerId: pid, externalReference: "EXT-1", amount: 1000, actorId: "spoofed" });
  assert.equal(coll.status, 201); assert.equal(coll.body.data.commissionAmount, 70);
  const replay = await req("POST", "/agency-collections", { partnerId: pid, externalReference: "EXT-1", amount: 1000 });
  assert.equal(replay.body.data.id, coll.body.data.id);
  assert.equal((await req("GET", "/agency-collections")).body.data.total, 1);
  const settle = await req("POST", "/agency-settlements", { partnerId: pid });
  assert.equal(settle.status, 201); assert.equal(settle.body.data.totalPayable, 930);
  assert.equal((await req("POST", "/agency-settlements", { partnerId: pid })).status, 409);
  assert.equal((await req("GET", "/agency-settlements")).body.data.length, 1);
  void payableId;
});

test("validation boundaries and injection-shaped inputs", async () => {
  for (const body of [{}, { sourceType: "", sourceId: null, counterpartyId: 1, dueDate: "x", subtotal: -1, vatAmount: "x" },
    { sourceType: "order", sourceId: "x".repeat(10001), counterpartyId: "c", dueDate: now, subtotal: 1, vatAmount: 0 }]) {
    const r = await req("POST", "/receivables", body); assert.ok(r.status >= 400 && r.status < 500, `got ${r.status}`); assertEnvelope(r.body, "validation");
  }
  for (const body of [{}, { direction: "sideways", counterpartyId: null, method: "barter", amount: -5, allocations: [null] }]) {
    const r = await req("POST", "/payments", body); assert.ok(r.status >= 400 && r.status < 500, `got ${r.status}`);
  }
  const proto = await api.request("POST", `/orgs/${tenant}/finance/agency-partners`, { token: owner.token, rawBody: '{"__proto__":{"polluted":1},"code":"AG2","name":"P","commissionPercent":1}' });
  assert.ok(proto.status < 500); assert.equal(({} as any).polluted, undefined);
});

});
