import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { runRouteMatrix, assertEnvelope } from "../../../support/route-matrix";

describe("accounting", { concurrency: false }, () => {

let api: TestApi; let tenant: string; let owner: TestActor; let staff: TestActor; let other: TestActor;
before(async () => {
  api = await bootTestApi(); tenant = api.newTenant();
  owner = await api.createActor(tenant, "owner");
  staff = await api.createActor(tenant, "staff");
  other = await api.createActor(api.newTenant(), "owner");
});
after(async () => { await api.close(); });
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
  api.request(method, `/orgs/${tenant}/accounting${path}`, { token, body });
const period = () => { const d = new Date(); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

test("route matrix: auth, cross-tenant, staff, owner never forbidden/5xx", async () => {
  const routes = await runRouteMatrix(api, "accounting", { owner, staff, otherTenantOwner: other });
  assert.equal(routes.length, 11);
});

test("chart of accounts lifecycle, duplicate conflict, tenant isolation", async () => {
  const list = await req("GET", "/accounts"); assert.equal(list.status, 200); assertEnvelope(list.body, "accounts");
  assert.ok(list.body.data.some((a: any) => a.code === "111" && a.system));
  const created = await req("POST", "/accounts", { code: "811", name: "Other expenses", type: "expense", normalSide: "debit", actorId: "spoofed" });
  assert.equal(created.status, 201); assert.equal(created.body.data.system, false);
  const dup = await req("POST", "/accounts", { code: "811", name: "Dup", type: "expense", normalSide: "debit" });
  assert.equal(dup.status, 409); assertEnvelope(dup.body, "dup"); assert.equal(dup.body.error.code, "ACCOUNT_CODE_TAKEN");
  const got = await req("GET", "/accounts/811"); assert.equal(got.body.data.name, "Other expenses");
  const missing = await req("GET", "/accounts/999999"); assert.equal(missing.status, 404); assertEnvelope(missing.body, "missing");
  // other tenant has its own seeded chart without the custom account
  const otherList = await api.request("GET", `/orgs/${other.tenantId}/accounting/accounts/811`, { token: other.token });
  assert.equal(otherList.status, 404);
  const staffRead = await req("GET", "/accounts", undefined, staff.token); assert.equal(staffRead.status, 403);
});

test("journal posting, ledger, trial balance, health, pagination newest-first", async () => {
  const e1 = await req("POST", "/journal-entries", { memo: "capital ' OR 1=1 --", referenceType: "manual", referenceId: "ref-1", lines: [{ accountCode: "111", debit: 1000, credit: 0 }, { accountCode: "411", debit: 0, credit: 1000 }], actorId: "spoofed" });
  assert.equal(e1.status, 201); assert.equal(e1.body.data.createdBy, owner.accountId);
  assert.equal(e1.body.data.totalDebit, 1000); assert.equal(e1.body.data.status, "posted");
  const e2 = await req("POST", "/journal-entries", { memo: "sale", referenceType: "order", referenceId: "ref-2", lines: [{ accountCode: "111", debit: 500, credit: 0 }, { accountCode: "511", debit: 0, credit: 500 }] });
  assert.equal(e2.status, 201);
  const page1 = await req("GET", "/journal-entries?page=1&pageSize=1");
  assert.equal(page1.body.data.total, 2); assert.equal(page1.body.data.items.length, 1); assert.equal(page1.body.data.totalPages, 2);
  const all = await req("GET", "/journal-entries?page=1&pageSize=10");
  assert.ok(all.body.data.items[0].createdAt >= all.body.data.items[1].createdAt, "newest first");
  const filtered = await req("GET", "/journal-entries?referenceId=ref-2");
  assert.equal(filtered.body.data.total, 1); assert.equal(filtered.body.data.items[0].id, e2.body.data.id);
  const injection = await req("GET", `/journal-entries?referenceId=${encodeURIComponent("' OR 1=1 --")}`);
  assert.equal(injection.status, 200); assert.equal(injection.body.data.total, 0);
  const got = await req("GET", `/journal-entries/${e1.body.data.id}`); assert.equal(got.body.data.memo, "capital ' OR 1=1 --");
  const ledger = await req("GET", "/ledger/111"); assert.equal(ledger.body.data.closingBalance, 1500);
  const trial = await req("GET", "/trial-balance");
  assert.equal(trial.body.data.totalDebit, trial.body.data.totalCredit); assert.equal(trial.body.data.totalDebit, 1500);
  const health = await req("GET", "/health-check"); assert.equal(health.status, 200); assert.ok("issues" in health.body.data);
  const badPeriod = await req("GET", "/health-check?period=bogus"); assert.equal(badPeriod.status, 400);
});

test("validation boundaries: empty/null/wrong-type/oversized/unbalanced/unknown", async () => {
  for (const body of [{}, { code: "", name: null, type: "bogus", normalSide: 1 }, { code: "812", name: "x".repeat(10001), type: "expense", normalSide: "debit" }]) {
    const r = await req("POST", "/accounts", body); assert.equal(r.status, 400, JSON.stringify(body).slice(0, 60)); assertEnvelope(r.body, "validation");
  }
  const unbalanced = await req("POST", "/journal-entries", { memo: "bad", lines: [{ accountCode: "111", debit: 100, credit: 0 }, { accountCode: "511", debit: 0, credit: 90 }] });
  assert.equal(unbalanced.status, 422); assert.equal(unbalanced.body.error.code, "JOURNAL_NOT_BALANCED");
  const unknown = await req("POST", "/journal-entries", { memo: "bad", lines: [{ accountCode: "999999", debit: 100, credit: 0 }, { accountCode: "511", debit: 0, credit: 100 }] });
  assert.ok(unknown.status >= 400 && unknown.status < 500);
  for (const body of [{ memo: "", lines: [] }, { memo: null, lines: "x" }, { memo: "x", lines: [null, null] }, { memo: "x".repeat(10001), lines: [{ accountCode: "111", debit: 1, credit: 0 }, { accountCode: "411", debit: 0, credit: 1 }] }]) {
    const r = await req("POST", "/journal-entries", body); assert.ok(r.status >= 400 && r.status < 500, `expected 4xx got ${r.status}`);
  }
  const proto = await api.request("POST", `/orgs/${tenant}/accounting/accounts`, { token: owner.token, rawBody: '{"__proto__":{"polluted":1},"code":"813","name":"Proto","type":"expense","normalSide":"debit"}' });
  assert.ok(proto.status < 500); assert.equal(({} as any).polluted, undefined);
});

test("input invoice validation is duplicate-aware; period lock blocks posting", async () => {
  const ok = await req("POST", "/input-invoices/validate", { invoiceNumber: "INV-1", supplierTaxCode: "0312345678", totalAmount: 1100, actorId: "spoofed" });
  assert.equal(ok.status, 201); assert.equal(ok.body.data.valid, true);
  const dup = await req("POST", "/input-invoices/validate", { invoiceNumber: "INV-1", supplierTaxCode: "0312345678", totalAmount: 1100 });
  assert.equal(dup.body.data.valid, false); assert.ok(dup.body.data.issues.length > 0);
  const badTax = await req("POST", "/input-invoices/validate", { invoiceNumber: "INV-2", supplierTaxCode: "not-a-tax-code" });
  assert.ok(badTax.status < 500); if (badTax.status === 201) assert.equal(badTax.body.data.valid, false);
  const lock = await req("POST", `/periods/${period()}/lock`, { actorId: "spoofed" });
  assert.equal(lock.status, 201); assert.equal(lock.body.data.locked, true);
  const relock = await req("POST", `/periods/${period()}/lock`, {}); assert.ok(relock.status < 500);
  const late = await req("POST", "/journal-entries", { memo: "too late", lines: [{ accountCode: "111", debit: 1, credit: 0 }, { accountCode: "411", debit: 0, credit: 1 }] });
  assert.equal(late.status, 409); assert.equal(late.body.error.code, "PERIOD_LOCKED");
  const badLock = await req("POST", "/periods/not-a-period/lock", {}); assert.ok(badLock.status >= 400 && badLock.status < 500);
  void randomUUID;
});

});
