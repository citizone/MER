import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { IntegrationsInvoicingService } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing.service";
import { InMemoryIntegrationsInvoicingStore } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing-store";
import { MarketingAutomationService } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation.service";
import { InMemoryMarketingAutomationStore } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation-store";
import { ProductPimService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim.service";
import { InMemoryProductPimStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim-store";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { IndustryPacksService } from "../../packages/backend-modules/src/groups/system/modules/industry-packs/application/industry-packs.service";
import { InMemoryIndustryPacksStore } from "../../packages/backend-modules/src/groups/system/modules/industry-packs/application/industry-packs-store";
import { AutomationApiService } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api.service";
import { InMemoryAutomationApiStore } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TENANT_FRESH = "33333333-3333-4333-8333-333333333333";
const PRODUCT_ID = "55555555-5555-4555-8555-555555555555";
const DAY = 86_400_000;
const T0 = 1_800_000_000_000;

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

/**
 * The full batch-4b stack on one shared audit store and one shared
 * outbox: PIM enriches the product, MKT prices the promotion, SUP
 * stands behind the sold unit, INT settles the money and the tax
 * document, ENT configures a brand-new tenant, and AUT exposes the
 * whole flow to machines — webhooks and rules riding the same outbox
 * every other module already publishes to.
 */
function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const fin = new FinanceReceivablesService(
        new InMemoryFinanceReceivablesStore(),
        { audit, outbox, accounting },
    );
    const pim = new ProductPimService(new InMemoryProductPimStore(), {
        audit,
        outbox,
    });
    const mkt = new MarketingAutomationService(
        new InMemoryMarketingAutomationStore(),
        { audit, outbox },
    );
    const sup = new SupportWarrantyService(new InMemorySupportWarrantyStore(), {
        audit,
        outbox,
    });
    const int = new IntegrationsInvoicingService(
        new InMemoryIntegrationsInvoicingStore(),
        { audit, outbox, fin },
    );
    const ent = new IndustryPacksService(new InMemoryIndustryPacksStore(), {
        audit,
    });
    const aut = new AutomationApiService(new InMemoryAutomationApiStore(), {
        audit,
        outbox,
    });
    return { audit, outbox, accounting, fin, pim, mkt, sup, int, ent, aut };
}

test("batch-4b end-to-end: PIM -> MKT -> SUP -> INT -> ENT -> AUT", async () => {
    const s = makeStack();

    // ── PIM: the product story is written, reviewed and approved ──
    const set = s.pim.createAttributeSet(TENANT, {
        name: "Dien thoai",
        category: "phone",
        attributes: [
            { key: "screen", label: "Man hinh", type: "text", required: true },
        ],
    });
    const profile = s.pim.upsertProfile(TENANT, PRODUCT_ID, {
        attributeSetId: set.id,
        shortDescription: "Dien thoai chinh hang, bao hanh 12 thang",
        longDescription: "Mo ta chi tiet: chip moi, pin lon, camera dep.",
        media: [{ kind: "image", url: "https://cdn.example.com/phone.jpg" }],
        attributes: { screen: "6.1 inch" },
    });
    assert.equal(profile.completeness, 100);
    s.pim.submitProfile(TENANT, profile.id);
    const approved = s.pim.approveProfile(TENANT, profile.id, {
        actorId: "editor-1",
    });
    assert.equal(approved.status, "approved");
    assert.equal(
        s.outbox.list(TENANT, { type: "pim.product-approved" }).length,
        1,
    );

    // ── MKT: campaign -10% then a 100k voucher on what remains ──
    const campaign = s.mkt.createCampaign(TENANT, {
        name: "Khai truong",
        startsAt: T0 - DAY,
        endsAt: T0 + 30 * DAY,
        rules: [{ kind: "percent", percentOff: 10 }],
    });
    s.mkt.activateCampaign(TENANT, campaign.id);
    s.mkt.createVoucher(TENANT, {
        code: "TANG100K",
        discountKind: "fixed",
        fixedOff: 100_000,
        maxUses: 1_000,
    });
    const evaluation = s.mkt.evaluatePromotions(
        TENANT,
        [{ sku: "PHONE-1", quantity: 1, unitPrice: 1_000_000 }],
        { voucherCode: "TANG100K", at: T0 },
    );
    assert.equal(evaluation.discounts[0]?.source, "campaign");
    assert.equal(evaluation.discounts[0]?.amount, 100_000);
    assert.equal(evaluation.discounts[1]?.source, "voucher");
    assert.equal(evaluation.discounts[1]?.amount, 100_000);
    assert.equal(evaluation.totalDiscount, 200_000);
    assert.equal(evaluation.payable, 800_000);

    // ── MKT flash sale: two slots sell out, the third is refused ──
    const flash = s.mkt.createCampaign(TENANT, {
        name: "Flash sale 12h",
        type: "flash-sale",
        startsAt: T0 - DAY,
        endsAt: T0 + DAY,
        rules: [{ kind: "percent", percentOff: 20 }],
    });
    s.mkt.activateCampaign(TENANT, flash.id);
    const flashItem = s.mkt.createFlashSaleItem(TENANT, {
        campaignId: flash.id,
        sku: "PHONE-1",
        campaignPrice: 800_000,
        quota: 2,
    });
    for (const reference of ["ORD-F1", "ORD-F2"]) {
        const reservation = s.mkt.reserveFlashSale(TENANT, flashItem.id, {
            quantity: 1,
            orderReference: reference,
        });
        s.mkt.confirmFlashSaleReservation(TENANT, reservation.id);
    }
    assert.equal(s.mkt.getFlashSaleItem(TENANT, flashItem.id).sold, 2);
    throwsCode(
        () =>
            s.mkt.reserveFlashSale(TENANT, flashItem.id, {
                quantity: 1,
                orderReference: "ORD-F3",
            }),
        "FLASH_SALE_SOLD_OUT",
    );
    assert.equal(
        s.outbox.list(TENANT, { type: "mkt.flash-sale-sold-out" }).length,
        1,
    );

    // ── SUP: the sold unit is registered; a day-10 defect is exchanged ──
    const [unit] = s.sup.registerSerialsFromSale(TENANT, {
        sourceType: "pos-order",
        sourceId: "ORD-100",
        soldAt: T0,
        lines: [
            {
                serial: "IMEI-900",
                sku: "PHONE-1",
                category: "phone",
                warrantyMonths: 12,
            },
        ],
    });
    assert.ok(unit);
    const claim = s.sup.createClaim(TENANT, {
        serial: "IMEI-900",
        issue: "Man hinh bi soc",
        issueType: "manufacturer-defect",
        reportedAt: T0 + 10 * DAY,
    });
    const exchanged = s.sup.approveExchange(TENANT, claim.id, {
        replacementSerial: "IMEI-901",
    });
    assert.equal(exchanged.outcome, "replaced");
    assert.equal(exchanged.customerCharge, 0);
    assert.equal(
        s.outbox.list(TENANT, { type: "sup.exchange-approved" }).length,
        1,
    );
    // A second unit, long out of warranty, pays its own repair.
    s.sup.registerSerial(TENANT, {
        serial: "IMEI-OLD",
        sku: "PHONE-0",
        soldAt: T0 - 400 * DAY,
        warrantyMonths: 12,
    });
    const oldClaim = s.sup.createClaim(TENANT, {
        serial: "IMEI-OLD",
        issue: "Hu cong suat",
        issueType: "wear",
        reportedAt: T0,
    });
    assert.equal(oldClaim.inWarranty, false);
    s.sup.diagnoseClaim(TENANT, oldClaim.id, {
        diagnosis: "Thay mainboard",
        estimatedCost: 1_200_000,
    });
    const repaired = s.sup.completeClaim(TENANT, oldClaim.id, {
        actualCost: 1_200_000,
    });
    assert.equal(repaired.coveredAmount, 0);
    assert.equal(repaired.customerCharge, 1_200_000);

    // ── INT: the QR payment settles once; the B2B sale gets its e-invoice ──
    const payment = s.int.createPayment(TENANT, {
        provider: "momo-qr",
        method: "qr",
        amount: evaluation.payable,
        providerReference: "MOMO-ORD-100",
        referenceType: "pos-order",
        referenceId: "ORD-100",
    });
    s.int.markPaymentSucceeded(TENANT, payment.id);
    s.int.markPaymentSucceeded(TENANT, payment.id);
    assert.equal(
        s.outbox.list(TENANT, { type: "int.payment-succeeded" }).length,
        1,
    );
    const receivable = s.fin.createReceivable(TENANT, {
        sourceType: "b2b-order",
        sourceId: "B2B-500",
        counterpartyId: "cust-b2b-1",
        dueDate: T0 + 30 * DAY,
        subtotal: 20_000_000,
        vatAmount: 2_000_000,
    });
    const draft = s.int.createEInvoiceDraft(TENANT, {
        sourceType: "finance-document",
        sourceId: receivable.id,
        buyerName: "Cong ty TNHH XYZ",
    });
    assert.equal(draft.total, 22_000_000);
    const issued = s.int.issueEInvoice(TENANT, draft.id);
    assert.equal(issued.invoiceNumber, "0000001");
    assert.equal(
        s.outbox.list(TENANT, { type: "int.einvoice-issued" }).length,
        1,
    );
    const stray = s.int.createEInvoiceDraft(TENANT, {
        sourceType: "pos-order",
        sourceId: "ORD-101",
        subtotal: 800_000,
        vatAmount: 80_000,
    });
    s.int.issueEInvoice(TENANT, stray.id);
    const cancelled = s.int.cancelEInvoice(TENANT, stray.id);
    assert.equal(cancelled.status, "cancelled");
    assert.equal(
        s.int.getEInvoiceByNumber(TENANT, "0000002").status,
        "cancelled",
    );

    // ── ENT: a fresh tenant adopts the electronics-retail pack ──
    const application = s.ent.applyPack(TENANT_FRESH, "retail-electronics");
    const template = s.ent.getPack("retail-electronics");
    assert.deepEqual(application.appliedSettings, template.settings);
    assert.deepEqual(application.enabledModules, template.recommendedModules);
    assert.equal(application.appliedSettings.exchangeWindowDays, 30);
    assert.equal(application.appliedSettings.freeShipThreshold, 5_000_000);
    const configuration = s.ent.getTenantConfiguration(TENANT_FRESH);
    assert.ok(configuration.enabledModules.includes("support-warranty"));
    assert.equal(s.ent.listApplications(TENANT).total, 0);

    // ── AUT: keys are hashed, webhooks and rules ride the outbox ──
    const { apiKey, plainKey } = s.aut.createApiKey(TENANT, {
        name: "POS gateway",
        scopes: ["orders.write"],
    });
    assert.notEqual(apiKey.keyHash, plainKey);
    assert.equal(s.aut.verifyApiKey(TENANT, plainKey).id, apiKey.id);
    throwsCode(
        () => s.aut.verifyApiKey(TENANT, "mer_live_forged"),
        "API_KEY_INVALID",
    );
    s.aut.createSubscription(TENANT, {
        url: "https://hooks.example.com/mer",
        eventTypes: ["pos.order-completed"],
        secret: "whsec-batch4b",
    });
    const rule = s.aut.createRule(TENANT, {
        name: "Log completed orders",
        triggerEventType: "pos.order-completed",
        action: { type: "action-log", message: "Order {orderId} completed" },
    });
    s.aut.registerOutboxHandlers(s.outbox);
    s.outbox.append({
        eventId: "pos.order-completed:ORD-100",
        type: "pos.order-completed",
        tenantId: TENANT,
        correlationId: "corr-batch4b",
        payload: {
            orderId: "ORD-100",
            shiftId: "shift-1",
            customerId: "cust-1",
            warehouseId: "wh-1",
            subtotal: 1_000_000,
            discountTotal: 200_000,
            vatRate: 0.1,
            vatAmount: 80_000,
            total: 880_000,
            paymentMethod: "qr",
            lineCount: 1,
        },
    });
    const dispatch = await s.outbox.dispatchPending();
    assert.equal(dispatch.failed, 0);
    const deliveries = s.aut.listDeliveries(TENANT, {
        eventType: "pos.order-completed",
    });
    assert.equal(deliveries.total, 1);
    assert.equal(deliveries.items[0]?.status, "succeeded");
    const executions = s.aut.listExecutions(TENANT, { ruleId: rule.id });
    assert.equal(executions.total, 1);
    assert.equal(executions.items[0]?.status, "succeeded");
    assert.equal(executions.items[0]?.actionType, "action-log");
});
