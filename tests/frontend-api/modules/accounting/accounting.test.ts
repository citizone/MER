import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

describe("accounting frontend-api", { concurrency: false }, () => {
  let api: TestApi; let tenant: string; let owner: TestActor; let lib: any;
  before(async () => {
    api = await bootTestApi(); tenant = api.newTenant(); owner = await api.createActor(tenant, "owner");
    wireFrontendClient(api, owner);
    const spec: string = "../../../../frontend/src/lib/mer/accounting.js";
    lib = await import(spec);
  });
  after(async () => { await api.close(); });

  test("org id helper and account functions map responses", async () => {
    assert.equal(lib.accOrgId(), tenant);
    const accounts = await lib.listAccounts(tenant, 1, 100);
    assert.ok(accounts.total >= 9); assert.ok(accounts.items.some((a: any) => a.code === "111"));
    const created = await lib.createAccount(tenant, { code: "811", name: "Other", type: "expense", normalSide: "debit" });
    assert.equal(created.code, "811");
    assert.equal((await lib.getAccount(tenant, "811")).name, "Other");
    await assert.rejects(lib.createAccount(tenant, { code: "811", name: "Dup", type: "expense", normalSide: "debit" }),
      (e: any) => e.status === 409 && e.code === "ACCOUNT_CODE_TAKEN");
    await assert.rejects(lib.getAccount(tenant, "999999"), (e: any) => e.status === 404);
  });

  test("journal, ledger, trial balance, health, invoice validation, lock", async () => {
    const entry = await lib.postEntry(tenant, { memo: "capital", referenceType: "manual", referenceId: "r1", lines: [{ accountCode: "111", debit: 1000, credit: 0 }, { accountCode: "411", debit: 0, credit: 1000 }] });
    assert.equal(entry.totalDebit, 1000);
    const entries = await lib.listEntries(tenant, { referenceId: "r1" }, 1, 10);
    assert.equal(entries.total, 1); assert.equal(entries.items[0].id, entry.id);
    assert.equal((await lib.getEntry(tenant, entry.id)).memo, "capital");
    assert.equal((await lib.getLedger(tenant, "111")).closingBalance, 1000);
    const trial = await lib.getTrialBalance(tenant); assert.equal(trial.totalDebit, trial.totalCredit);
    const health = await lib.getHealthCheck(tenant); assert.ok("issues" in health);
    const validation = await lib.validateInputInvoice(tenant, { invoiceNumber: "INV-1", supplierTaxCode: "0312345678", totalAmount: 100 });
    assert.equal(validation.valid, true);
    await assert.rejects(lib.postEntry(tenant, { memo: "bad", lines: [{ accountCode: "111", debit: 1, credit: 0 }] }),
      (e: any) => e.status >= 400 && e.status < 500);
    const d = new Date(); const period = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const locked = await lib.lockPeriod(tenant, period); assert.equal(locked.locked, true);
  });
});
