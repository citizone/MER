import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { TradeInService } from "../../packages/backend-modules/src/groups/sales/modules/trade-in/application/trade-in.service";
import { InMemoryTradeInStore } from "../../packages/backend-modules/src/groups/sales/modules/trade-in/application/trade-in-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
        audit,
        outbox,
    });
    const inventory = new CatalogInventoryService(new InMemoryInventoryStore(), {
        audit,
        outbox,
    });
    const tradeIn = new TradeInService(new InMemoryTradeInStore(), {
        audit,
        outbox,
        crm,
        inventory,
    });
    return { audit, outbox, crm, inventory, tradeIn };
}

function goldCustomer(crm: CustomerCrmService) {
    const customer = crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Nguyen Van A",
    });
    crm.recordPurchase(TENANT_A, {
        customerId: customer.id,
        orderId: "seed-order-1",
        total: 16_000_000,
    });
    assert.equal(
        crm.getCustomerBenefits(TENANT_A, customer.id).effectiveTier,
        "gold",
    );
    return customer;
}

test("GAP-03: grade factor, gold tier bonus and model subsidy compose the deduction", () => {
    const { crm, tradeIn } = makeStack();
    const customer = goldCustomer(crm);
    tradeIn.upsertSubsidyRule(TENANT_A, {
        targetModelPattern: "iPhone 16",
        subsidyAmount: 1_000_000,
    });
    const valuation = tradeIn.createValuation(TENANT_A, {
        customerId: customer.id,
        deviceModel: "iPhone 13",
        conditionGrade: "B",
        basePrice: 8_000_000,
        targetModel: "iPhone 16 Pro Max",
        salePrice: 25_000_000,
    });
    assert.equal(valuation.tradeInValue, 5_600_000); // 8,000,000 × 0.7
    assert.equal(valuation.tier, "gold");
    assert.equal(valuation.tierBonusPercent, 3);
    assert.equal(valuation.tierBonusAmount, 168_000); // 3% of 5,600,000
    assert.equal(valuation.subsidyAmount, 1_000_000);
    assert.equal(valuation.totalDeduction, 6_768_000);
    assert.equal(valuation.amountDue, 25_000_000 - 6_768_000);
    assert.equal(valuation.status, "quoted");
});

test("GAP-03: accept then collect stocks the used device exactly once", () => {
    const { outbox, crm, inventory, tradeIn } = makeStack();
    const customer = goldCustomer(crm);
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "WH1",
        name: "Main store",
    });
    const valuation = tradeIn.createValuation(TENANT_A, {
        customerId: customer.id,
        deviceModel: "iPhone 13",
        conditionGrade: "B",
        basePrice: 8_000_000,
        warehouseId: warehouse.id,
    });
    const accepted = tradeIn.acceptValuation(TENANT_A, valuation.id, {
        orderReference: "pos-order-9",
        salePrice: 25_000_000,
    });
    assert.equal(accepted.status, "accepted");
    assert.equal(accepted.amountDue, 25_000_000 - accepted.totalDeduction);
    const completed = outbox.list(TENANT_A, {
        type: "tradein.valuation-completed",
    });
    assert.equal(completed.length, 1);

    const collected = tradeIn.collectValuation(TENANT_A, valuation.id, {});
    assert.equal(collected.status, "collected");
    assert.ok(collected.collectedMovementId);
    const balance = inventory.getBalance(
        TENANT_A,
        warehouse.id,
        valuation.usedSkuCode,
    );
    assert.equal(balance.onHand, 1);

    // Replay: no second movement, no second event.
    const replay = tradeIn.collectValuation(TENANT_A, valuation.id, {});
    assert.equal(replay.collectedMovementId, collected.collectedMovementId);
    assert.equal(
        inventory.getBalance(TENANT_A, warehouse.id, valuation.usedSkuCode)
            .onHand,
        1,
    );
    assert.equal(
        outbox.list(TENANT_A, { type: "tradein.device-collected" }).length,
        1,
    );
});

test("GAP-03: an expired valuation can no longer be collected", () => {
    const { tradeIn } = makeStack();
    const valuation = tradeIn.createValuation(TENANT_A, {
        deviceModel: "Galaxy S22",
        conditionGrade: "C",
        basePrice: 6_000_000,
    });
    tradeIn.acceptValuation(TENANT_A, valuation.id, {});
    const { expired } = tradeIn.expireOverdueValuations(TENANT_A, {
        asOf: Date.now() + 4 * DAY,
    });
    assert.equal(expired.length, 1);
    assert.equal(tradeIn.getValuation(TENANT_A, valuation.id).status, "expired");
    throwsCode(
        () => tradeIn.collectValuation(TENANT_A, valuation.id, {}),
        "VALUATION_NOT_ACCEPTED",
    );
});

test("GAP-03: tenant config overrides grade factors; tenants are isolated", () => {
    const { tradeIn } = makeStack();
    tradeIn.updateConfig(TENANT_A, { conditionFactors: { B: 0.6 } });
    const valuation = tradeIn.createValuation(TENANT_A, {
        deviceModel: "iPhone 12",
        conditionGrade: "B",
        basePrice: 8_000_000,
    });
    assert.equal(valuation.tradeInValue, 4_800_000); // 8,000,000 × 0.6
    throwsCode(
        () => tradeIn.getValuation(TENANT_B, valuation.id),
        "VALUATION_NOT_FOUND",
    );
    // Tenant B still prices off the defaults.
    const other = tradeIn.createValuation(TENANT_B, {
        deviceModel: "iPhone 12",
        conditionGrade: "B",
        basePrice: 8_000_000,
    });
    assert.equal(other.tradeInValue, 5_600_000);
});
