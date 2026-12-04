import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { MarketingAutomationService } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation.service";
import { InMemoryMarketingAutomationStore } from "../../packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;
const T0 = 1_800_000_000_000;

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const mkt = new MarketingAutomationService(
        new InMemoryMarketingAutomationStore(),
        { audit, outbox },
    );
    return { audit, outbox, mkt };
}

function activeCampaign(
    mkt: MarketingAutomationService,
    input: Parameters<MarketingAutomationService["createCampaign"]>[1],
) {
    const campaign = mkt.createCampaign(TENANT_A, input);
    return mkt.activateCampaign(TENANT_A, campaign.id);
}

test("campaigns: lifecycle, activation event once, window validation", () => {
    const s = makeStack();
    throwsCode(
        () =>
            s.mkt.createCampaign(TENANT_A, {
                name: "Broken window",
                startsAt: T0 + DAY,
                endsAt: T0,
                rules: [{ kind: "percent", percentOff: 10 }],
            }),
        "INVALID_CAMPAIGN_WINDOW",
    );
    const campaign = activeCampaign(s.mkt, {
        name: "Tet sale",
        startsAt: T0 - DAY,
        endsAt: T0 + 30 * DAY,
        rules: [{ kind: "percent", percentOff: 10 }],
    });
    assert.equal(campaign.status, "active");
    // Re-activating is a no-op: still exactly one activation event.
    s.mkt.activateCampaign(TENANT_A, campaign.id);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "mkt.campaign-activated" }).length,
        1,
    );
    const ended = s.mkt.endCampaign(TENANT_A, campaign.id);
    assert.equal(ended.status, "ended");
    throwsCode(
        () => s.mkt.activateCampaign(TENANT_A, campaign.id),
        "CAMPAIGN_ENDED",
    );
});

test("evaluate: percent campaign first, voucher last, caps honoured", () => {
    const s = makeStack();
    activeCampaign(s.mkt, {
        name: "Minus ten",
        startsAt: T0 - DAY,
        endsAt: T0 + DAY,
        rules: [{ kind: "percent", percentOff: 10 }],
    });
    s.mkt.createVoucher(TENANT_A, {
        code: "GIAM100K",
        discountKind: "fixed",
        fixedOff: 100_000,
        maxUses: 100,
    });
    const result = s.mkt.evaluatePromotions(
        TENANT_A,
        [{ sku: "PHONE-1", quantity: 1, unitPrice: 1_000_000 }],
        { voucherCode: "GIAM100K", at: T0 },
    );
    assert.equal(result.subtotal, 1_000_000);
    assert.equal(result.discounts.length, 2);
    assert.equal(result.discounts[0]?.source, "campaign");
    assert.equal(result.discounts[0]?.amount, 100_000);
    assert.equal(result.discounts[1]?.source, "voucher");
    assert.equal(result.discounts[1]?.amount, 100_000);
    assert.equal(result.totalDiscount, 200_000);
    assert.equal(result.payable, 800_000);
    // Evaluation is pure: the voucher usage counter did not move.
    assert.equal(s.mkt.listVouchers(TENANT_A).items[0]?.usedCount, 0);

    // A rule cap trims an oversized percent discount.
    const s2 = makeStack();
    activeCampaign(s2.mkt, {
        name: "Half price capped",
        startsAt: T0 - DAY,
        endsAt: T0 + DAY,
        rules: [{ kind: "percent", percentOff: 50, maxDiscount: 120_000 }],
    });
    const capped = s2.mkt.evaluatePromotions(
        TENANT_A,
        [{ sku: "TV-1", quantity: 1, unitPrice: 1_000_000 }],
        { at: T0 },
    );
    assert.equal(capped.totalDiscount, 120_000);
    assert.equal(capped.payable, 880_000);
});

test("evaluate: a non-stackable campaign blocks later campaigns", () => {
    const s = makeStack();
    activeCampaign(s.mkt, {
        name: "First and only",
        priority: 1,
        stackable: false,
        startsAt: T0 - DAY,
        endsAt: T0 + DAY,
        rules: [{ kind: "percent", percentOff: 10 }],
    });
    activeCampaign(s.mkt, {
        name: "Would stack",
        priority: 2,
        stackable: true,
        startsAt: T0 - DAY,
        endsAt: T0 + DAY,
        rules: [{ kind: "percent", percentOff: 10 }],
    });
    const result = s.mkt.evaluatePromotions(
        TENANT_A,
        [{ sku: "SKU-1", quantity: 1, unitPrice: 1_000_000 }],
        { at: T0 },
    );
    assert.equal(result.discounts.length, 1);
    assert.equal(result.totalDiscount, 100_000);
});

test("vouchers: redemption is idempotent and per-customer limited", () => {
    const s = makeStack();
    const voucher = s.mkt.createVoucher(TENANT_A, {
        code: "WELCOME",
        discountKind: "fixed",
        fixedOff: 50_000,
        maxUses: 10,
        perCustomerLimit: 1,
    });
    const first = s.mkt.redeemVoucher(TENANT_A, {
        code: "WELCOME",
        customerId: "cust-1",
        orderReference: "ORD-1",
        discount: 50_000,
        at: T0,
    });
    const replay = s.mkt.redeemVoucher(TENANT_A, {
        code: "WELCOME",
        customerId: "cust-1",
        orderReference: "ORD-1",
        discount: 50_000,
        at: T0,
    });
    assert.equal(replay.id, first.id);
    assert.equal(s.mkt.getVoucher(TENANT_A, voucher.id).usedCount, 1);
    // The same customer on a second order exceeds the per-customer limit.
    throwsCode(
        () =>
            s.mkt.redeemVoucher(TENANT_A, {
                code: "WELCOME",
                customerId: "cust-1",
                orderReference: "ORD-2",
                discount: 50_000,
                at: T0,
            }),
        "VOUCHER_NOT_USABLE",
    );
    // Codes are unique per tenant but free in another tenant.
    throwsCode(
        () =>
            s.mkt.createVoucher(TENANT_A, {
                code: "welcome",
                discountKind: "fixed",
                fixedOff: 10_000,
                maxUses: 1,
            }),
        "VOUCHER_CODE_TAKEN",
    );
    const other = s.mkt.createVoucher(TENANT_B, {
        code: "WELCOME",
        discountKind: "fixed",
        fixedOff: 50_000,
        maxUses: 10,
    });
    assert.equal(other.tenantId, TENANT_B);
    assert.equal(s.mkt.listVouchers(TENANT_B).total, 1);
    assert.equal(s.mkt.listCampaigns(TENANT_B).total, 0);
});

test("flash sales: quota reserves, confirms, sells out exactly once", () => {
    const s = makeStack();
    const campaign = activeCampaign(s.mkt, {
        name: "Flash 12.12",
        type: "flash-sale",
        startsAt: T0 - DAY,
        endsAt: T0 + DAY,
        rules: [{ kind: "percent", percentOff: 0.5 }],
    });
    const item = s.mkt.createFlashSaleItem(TENANT_A, {
        campaignId: campaign.id,
        sku: "PHONE-FLASH",
        campaignPrice: 4_990_000,
        quota: 2,
    });
    const r1 = s.mkt.reserveFlashSale(TENANT_A, item.id, {
        quantity: 1,
        orderReference: "ORD-F1",
    });
    // Same checkout reserving twice holds one slot, not two.
    const r1Replay = s.mkt.reserveFlashSale(TENANT_A, item.id, {
        quantity: 1,
        orderReference: "ORD-F1",
    });
    assert.equal(r1Replay.id, r1.id);
    assert.equal(s.mkt.getFlashSaleItem(TENANT_A, item.id).reserved, 1);
    s.mkt.confirmFlashSaleReservation(TENANT_A, r1.id);
    const r2 = s.mkt.reserveFlashSale(TENANT_A, item.id, {
        quantity: 1,
        orderReference: "ORD-F2",
    });
    s.mkt.confirmFlashSaleReservation(TENANT_A, r2.id);
    const soldOut = s.mkt.getFlashSaleItem(TENANT_A, item.id);
    assert.equal(soldOut.sold, 2);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "mkt.flash-sale-sold-out" }).length,
        1,
    );
    throwsCode(
        () =>
            s.mkt.reserveFlashSale(TENANT_A, item.id, {
                quantity: 1,
                orderReference: "ORD-F3",
            }),
        "FLASH_SALE_SOLD_OUT",
    );
    // Releasing a held slot frees it for the next checkout.
    const campaign2 = activeCampaign(s.mkt, {
        name: "Flash 13.12",
        type: "flash-sale",
        startsAt: T0 - DAY,
        endsAt: T0 + DAY,
        rules: [{ kind: "percent", percentOff: 0.5 }],
    });
    const item2 = s.mkt.createFlashSaleItem(TENANT_A, {
        campaignId: campaign2.id,
        sku: "PHONE-FLASH-2",
        campaignPrice: 3_990_000,
        quota: 1,
    });
    const held = s.mkt.reserveFlashSale(TENANT_A, item2.id, {
        quantity: 1,
        orderReference: "ORD-F4",
    });
    s.mkt.releaseFlashSaleReservation(TENANT_A, held.id);
    const again = s.mkt.reserveFlashSale(TENANT_A, item2.id, {
        quantity: 1,
        orderReference: "ORD-F5",
    });
    assert.equal(again.status, "reserved");
    assert.equal(s.mkt.listFlashSaleItems(TENANT_B).total, 0);
});
