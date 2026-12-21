import assert from "node:assert/strict";
import test, { before, after, describe } from "node:test";
import { bootTestApi, type TestApi, type TestActor } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

describe("integrations-invoicing frontend-api", { concurrency: false }, () => {
  let api: TestApi; let tenant: string; let owner: TestActor; let lib: any;
  before(async () => {
    api = await bootTestApi(); tenant = api.newTenant(); owner = await api.createActor(tenant, "owner");
    wireFrontendClient(api, owner);
    const spec: string = "../../../../frontend/src/lib/mer/integrations.js";
    lib = await import(spec);
  });
  after(async () => { await api.close(); });

  test("providers and payments (gateway seam: settle/fail/refund are local state)", async () => {
    assert.equal(lib.integrationsOrgId(), tenant);
    const prov = await lib.createProvider(tenant, { kind: "payment", provider: "vnpay", displayName: "VNPay", settings: { merchantId: "M1" } });
    assert.ok((await lib.listProviders(tenant, {}, 1, 10)).total >= 1);
    assert.equal((await lib.updateProvider(tenant, prov.id, { displayName: "VNPay2" })).displayName, "VNPay2");
    await assert.rejects(lib.createProvider(tenant, { kind: "payment", provider: "vnpay", displayName: "Dup" }),
      (e: any) => e.status === 409);
    const pay = await lib.createPayment(tenant, { provider: "vnpay", method: "qr", amount: 1000, providerReference: "REF-1" });
    assert.ok((await lib.listPayments(tenant, {}, 1, 10)).total >= 1);
    assert.equal((await lib.getPayment(tenant, pay.id)).id, pay.id);
    assert.equal((await lib.settlePayment(tenant, pay.id)).status, "succeeded");
    assert.equal((await lib.refundPayment(tenant, pay.id, 400)).refundedAmount, 400);
    await assert.rejects(lib.failPayment(tenant, pay.id, "late"), (e: any) => e.status === 409);
    const pay2 = await lib.createPayment(tenant, { provider: "vnpay", method: "card", amount: 500, providerReference: "REF-2" });
    assert.equal((await lib.failPayment(tenant, pay2.id, "declined")).status, "failed");
    const report = await lib.reconcilePayments(tenant, { provider: "vnpay", lines: [{ providerReference: "REF-1", amount: 1000, status: "succeeded" }] });
    assert.equal(report.matched, 1);
  });

  test("e-invoices and cash registers (provider seam)", async () => {
    const draft = await lib.draftEInvoice(tenant, { sourceType: "pos-order", sourceId: "order-1", buyerName: "Buyer", buyerTaxCode: "0312345678", subtotal: 1000, vatAmount: 100, provider: "einvoice-co", series: "C26TAA" });
    assert.equal(draft.status, "draft");
    assert.ok((await lib.listEInvoices(tenant, {}, 1, 10)).total >= 1);
    assert.equal((await lib.getEInvoice(tenant, draft.id)).id, draft.id);
    const issued = await lib.issueEInvoice(tenant, draft.id);
    assert.equal(issued.status, "issued");
    const number = issued.number ?? issued.invoiceNumber;
    assert.ok(number);
    assert.equal((await lib.getEInvoiceByNumber(tenant, number)).id, draft.id);
    const replaced: any = await lib.replaceEInvoice(tenant, draft.id).catch((e: any) => e);
    assert.ok(replaced.id || replaced.status >= 400);
    const draft2 = await lib.draftEInvoice(tenant, { sourceType: "pos-order", sourceId: "order-2", subtotal: 500, vatAmount: 50 });
    assert.equal((await lib.cancelEInvoice(tenant, draft2.id)).status, "cancelled");
    const reg = await lib.createRegister(tenant, { code: "REG1", name: "Register 1", warehouseId: "wh-1", provider: "einvoice-co", series: "C26" });
    assert.ok((await lib.listRegisters(tenant, 1, 10)).total >= 1);
    assert.equal((await lib.getRegister(tenant, reg.id)).code, "REG1");
    assert.equal((await lib.updateRegister(tenant, reg.id, { name: "Register 1b" })).name, "Register 1b");
    const batch = await lib.createBatch(tenant, reg.id, { periodStart: "2026-12-01", periodEnd: "2026-12-10" });
    assert.ok((await lib.listBatches(tenant, reg.id, 1, 10)).total >= 1);
    assert.equal((await lib.getBatch(tenant, reg.id, batch.id)).id, batch.id);
    assert.equal((await lib.retryBatch(tenant, reg.id, batch.id)).id, batch.id);
    const health = await lib.integrationHealth(tenant); assert.ok("totals" in health);
  });
});
