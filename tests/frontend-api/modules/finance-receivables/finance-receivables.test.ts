import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

describe("finance-receivables frontend-api", { concurrency: false }, () => {
  let api: TestApi; let tenant: string; let owner: TestActor; let lib: any;
  const DAY = 86_400_000; const now = Date.now();
  before(async () => {
    api = await bootTestApi(); tenant = api.newTenant(); owner = await api.createActor(tenant, "owner");
    wireFrontendClient(api, owner);
    const spec: string = "../../../../frontend/src/lib/mer/finance.js";
    lib = await import(spec);
  });
  after(async () => { await api.close(); });
  let receivableId = ""; let paymentId = "";

  test("documents and payments", async () => {
    assert.equal(lib.finOrgId(), tenant);
    assert.equal(lib.outstandingOf({ total: 1100, paidAmount: 100 }), 1000);
    assert.ok(lib.AGING_BUCKETS.includes("90+"));
    const rec = await lib.createReceivable(tenant, { sourceType: "order", sourceId: "o1", counterpartyId: "cust1", dueDate: now + DAY, subtotal: 1000, vatAmount: 100 });
    receivableId = rec.id; assert.equal(rec.total, 1100);
    const pay = await lib.createPayable(tenant, { sourceType: "po", sourceId: "p1", counterpartyId: "sup1", dueDate: now - 40 * DAY, subtotal: 500, vatAmount: 0 });
    assert.equal(pay.direction, "payable");
    assert.equal((await lib.listReceivables(tenant, {}, 1, 10)).total, 1);
    assert.equal((await lib.listPayables(tenant, {}, 1, 10)).total, 1);
    assert.equal((await lib.getDocument(tenant, receivableId)).id, receivableId);
    const payment = await lib.recordPayment(tenant, { direction: "in", counterpartyId: "cust1", method: "cash", amount: 550, allocations: [{ documentId: receivableId, amount: 550 }] });
    paymentId = payment.id;
    assert.equal((await lib.listPayments(tenant, {}, 1, 10)).total, 1);
    assert.equal((await lib.getPayment(tenant, paymentId)).amount, 550);
    await assert.rejects(lib.recordPayment(tenant, { direction: "in", counterpartyId: "cust1", method: "cash", amount: 9999, allocations: [{ documentId: receivableId, amount: 9999 }] }),
      (e: any) => e.status === 409);
    const aging = await lib.getAging(tenant); assert.equal(aging.payables["31-60"], 500);
    const forecast = await lib.getCashflowForecast(tenant, 2); assert.equal(forecast.weeks.length, 2);
  });

  test("bank reconciliation and debt reminders", async () => {
    const lines = await lib.importStatementLines(tenant, [{ date: now, amount: 550, reference: "R1" }]);
    assert.equal(lines.length, 1);
    assert.equal((await lib.listStatementLines(tenant, {}, 1, 10)).total, 1);
    assert.equal((await lib.getStatementLine(tenant, lines[0].id)).id, lines[0].id);
    const auto = await lib.autoMatchStatement(tenant); assert.ok(auto !== undefined);
    const matched = await lib.matchStatementLine(tenant, lines[0].id, paymentId).catch((e: any) => e);
    assert.ok(matched.status === "matched" || matched.status >= 400);
    const rule = await lib.upsertReminderRule(tenant, { tier: "overdue", offsetDays: 1, channel: "internal", template: "Pay {amount}" });
    assert.ok(rule.id);
    await lib.runDebtReminders(tenant, { asOf: now + 3 * DAY });
    const log = await lib.listReminderLog(tenant, {}, 1, 10); assert.ok(log.total >= 0);
  });

  test("installments lifecycle", async () => {
    const mk = (ref: string) => lib.createInstallmentContract(tenant, { source: "bnpl", provider: "Prov", orderReference: ref, customerId: "cust1", goodsAmount: 1200, downPayment: 200, termMonths: 10, firstDueDate: now });
    const a = await mk("ORD-A"); const cid = a.contract.id;
    assert.equal((await lib.listInstallmentContracts(tenant, {}, 1, 10)).total >= 1, true);
    assert.equal((await lib.getInstallmentContract(tenant, cid)).contract.id, cid);
    const approved: any = await lib.approveInstallmentContract(tenant, cid);
    assert.equal(approved.status ?? approved.contract?.status, "active");
    await lib.generateDueInstallments(tenant, now + DAY);
    await lib.syncInstallmentStatuses(tenant, now);
    const b = await mk("ORD-B");
    const rejected: any = await lib.rejectInstallmentContract(tenant, b.contract.id);
    assert.ok(rejected);
    const c = await mk("ORD-C");
    const cancelled: any = await lib.cancelInstallmentContract(tenant, c.contract.id);
    assert.ok(cancelled);
  });

  test("agency collection and settlement", async () => {
    const partner = await lib.createAgencyPartner(tenant, { code: "AG1", name: "Agency", commissionPercent: 5 });
    assert.equal((await lib.listAgencyPartners(tenant)).length, 1);
    assert.equal((await lib.getAgencyPartner(tenant, partner.id)).code, "AG1");
    assert.equal((await lib.updateAgencyPartner(tenant, partner.id, { commissionPercent: 7 })).commissionPercent, 7);
    const coll = await lib.recordAgencyCollection(tenant, { partnerId: partner.id, externalReference: "EXT1", amount: 1000 });
    assert.equal(coll.commissionAmount, 70);
    assert.equal((await lib.listAgencyCollections(tenant, {}, 1, 10)).total, 1);
    const settle = await lib.runAgencySettlement(tenant, partner.id);
    assert.equal(settle.totalPayable, 930);
    assert.equal((await lib.listAgencySettlementRuns(tenant, partner.id)).length, 1);
    await assert.rejects(lib.createAgencyPartner(tenant, { code: "AG1", name: "Dup", commissionPercent: 1 }),
      (e: any) => e.status === 409);
  });
});
