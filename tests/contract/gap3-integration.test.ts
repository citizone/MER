import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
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
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
        audit,
        outbox,
    });
    const inventory = new CatalogInventoryService(new InMemoryInventoryStore(), {
        audit,
        outbox,
    });
    const omni = new OmnichannelService(new InMemoryOmnichannelStore(), {
        audit,
        outbox,
        inventory,
        accounting,
        crm,
    });
    const warranty = new SupportWarrantyService(
        new InMemorySupportWarrantyStore(),
        { audit, outbox, crm },
    );
    const pos = new PosSalesService(new InMemoryPosStore(), {
        audit,
        outbox,
        warranty,
        inventory,
    });
    return { audit, outbox, accounting, crm, inventory, omni, warranty, pos };
}

function makeCustomer(crm: CustomerCrmService) {
    return crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Nguyen Van A",
    });
}

test("GAP-08: pre-order stays pending without stock, reserves on receipt, cancel releases the hold", () => {
    const { crm, inventory, omni } = makeStack();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "CH1",
        name: "Store 1",
    });
    const customer = makeCustomer(crm);
    const preOrder = omni.createPreOrder(TENANT_A, {
        customerId: customer.id,
        warehouseId: warehouse.id,
        sku: "IP16",
        quantity: 2,
        unitPrice: 20_000_000,
        depositAmount: 1_000_000,
        fulfillment: "delivery",
    });
    assert.equal(preOrder.status, "pending");

    inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "IP16",
        quantity: 5,
    });
    const reserved = omni.reservePreOrder(TENANT_A, preOrder.id);
    assert.equal(reserved.status, "reserved");
    let balance = inventory.getBalance(TENANT_A, warehouse.id, "IP16");
    assert.equal(balance.onHand, 5);
    assert.equal(balance.reserved, 2);
    assert.equal(balance.available, 3);

    // Reserving again is a no-op: the hold is placed exactly once.
    omni.reservePreOrder(TENANT_A, preOrder.id);
    balance = inventory.getBalance(TENANT_A, warehouse.id, "IP16");
    assert.equal(balance.reserved, 2);

    const cancelled = omni.cancelPreOrder(TENANT_A, preOrder.id);
    assert.equal(cancelled.status, "cancelled");
    balance = inventory.getBalance(TENANT_A, warehouse.id, "IP16");
    assert.equal(balance.reserved, 0);
    assert.equal(balance.available, 5);
});

test("GAP-11: click & collect — ready on reserve, pickup code checked, stock issued exactly once", () => {
    const { crm, inventory, omni, outbox } = makeStack();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "CH1",
        name: "Store 1",
    });
    const customer = makeCustomer(crm);
    inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "IP16",
        quantity: 5,
    });
    const preOrder = omni.createPreOrder(TENANT_A, {
        customerId: customer.id,
        warehouseId: warehouse.id,
        sku: "IP16",
        quantity: 2,
        unitPrice: 20_000_000,
        fulfillment: "store-pickup",
    });
    assert.equal(preOrder.status, "ready-for-pickup");
    assert.equal(
        outbox.list(TENANT_A, { type: "omni.order-ready-for-pickup" }).length,
        1,
    );

    throwsCode(
        () =>
            omni.confirmPickup(TENANT_A, preOrder.id, {
                pickupCode: "000000",
            }),
        "INVALID_PICKUP_CODE",
    );

    const picked = omni.confirmPickup(TENANT_A, preOrder.id, {
        pickupCode: preOrder.pickupCode,
    });
    assert.equal(picked.status, "picked-up");
    let balance = inventory.getBalance(TENANT_A, warehouse.id, "IP16");
    assert.equal(balance.onHand, 3);
    assert.equal(balance.reserved, 0);

    // A repeated confirmation returns the record and issues nothing again.
    const again = omni.confirmPickup(TENANT_A, preOrder.id, {
        pickupCode: preOrder.pickupCode,
    });
    assert.equal(again.status, "picked-up");
    balance = inventory.getBalance(TENANT_A, warehouse.id, "IP16");
    assert.equal(balance.onHand, 3);
    assert.equal(
        outbox.list(TENANT_A, { type: "omni.order-picked-up" }).length,
        1,
    );
});

test("GAP-12: exchange inside the SUP policy window settles the price difference; outside it is rejected", () => {
    const { crm, inventory, pos, warranty } = makeStack();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "CH1",
        name: "Store 1",
    });
    const customer = makeCustomer(crm);
    const shift = pos.openShift(TENANT_A, {
        cashierId: "NV-001",
        openingCash: 0,
    });
    const order = pos.recordCompletedOrder(TENANT_A, {
        shiftId: shift.id,
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "IP16", quantity: 1, unitPrice: 1_000_000 }],
        vatRate: 0.1,
        paymentMethod: "cash",
        correlationId: "gap3-exchange-1",
    });

    const exchange = pos.createExchange(TENANT_A, {
        orderId: order.id,
        returnedLines: [{ sku: "IP16", quantity: 1 }],
        newLines: [{ sku: "IP16-PRO", quantity: 1, unitPrice: 1_200_000 }],
        reason: "Khach muon nang cap",
    });
    assert.equal(exchange.policyWindowDays, 30); // SUP tenant default
    assert.equal(exchange.returnedTotal, 1_100_000);
    assert.equal(exchange.newTotal, 1_320_000);
    assert.equal(exchange.priceDifference, 220_000);
    assert.equal(exchange.settlement, "customer-pays");

    // An order older than the window is rejected with the policy code.
    const oldOrder = pos.recordCompletedOrder(TENANT_A, {
        shiftId: shift.id,
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "IP16", quantity: 1, unitPrice: 1_000_000 }],
        vatRate: 0.1,
        paymentMethod: "cash",
        correlationId: "gap3-exchange-2",
    });
    (oldOrder as { createdAt: number }).createdAt = Date.now() - 40 * DAY;
    throwsCode(
        () =>
            pos.createExchange(TENANT_A, {
                orderId: oldOrder.id,
                returnedLines: [{ sku: "IP16", quantity: 1 }],
                newLines: [
                    { sku: "IP16-PRO", quantity: 1, unitPrice: 1_200_000 },
                ],
                reason: "Doi may",
            }),
        "POLICY_WINDOW_EXPIRED",
    );

    // The per-category override lives in SUP and POS reads it live:
    // 10 days for phones makes a 20-day-old order unexchangeable there.
    warranty.updatePolicy(TENANT_A, {
        categoryExchangeWindows: { phones: 10 },
    });
    const phoneOrder = pos.recordCompletedOrder(TENANT_A, {
        shiftId: shift.id,
        customerId: customer.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "IP16", quantity: 1, unitPrice: 1_000_000 }],
        vatRate: 0.1,
        paymentMethod: "cash",
        correlationId: "gap3-exchange-3",
    });
    (phoneOrder as { createdAt: number }).createdAt = Date.now() - 20 * DAY;
    throwsCode(
        () =>
            pos.createExchange(TENANT_A, {
                orderId: phoneOrder.id,
                returnedLines: [{ sku: "IP16", quantity: 1 }],
                newLines: [
                    { sku: "IP16-PRO", quantity: 1, unitPrice: 1_200_000 },
                ],
                category: "phones",
                reason: "Doi may",
            }),
        "POLICY_WINDOW_EXPIRED",
    );
});

test("GAP-12/GAP-13: buy-back receives the used unit into stock and the INV split separates new from used", async () => {
    const { crm, inventory, pos } = makeStack();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "CH1",
        name: "Store 1",
    });
    const customer = makeCustomer(crm);
    const buyBack = pos.createBuyBack(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "USED-IP13-001",
        quantity: 1,
        amount: 5_600_000,
        customerId: customer.id,
    });
    assert.equal(buyBack.amount, 5_600_000);
    const usedBalance = inventory.getBalance(
        TENANT_A,
        warehouse.id,
        "USED-IP13-001",
    );
    assert.equal(usedBalance.onHand, 1);

    // Catalog side: a used product with grading + short warranty, and a
    // used variant, resolve through ManageProducts.
    const products = new ManageProducts(new InMemoryProductRepository());
    const usedProduct = await products.create(TENANT_A, {
        sku: "MAY-CU-01",
        name: "iPhone 13 da qua su dung",
        condition: "used",
        grading: "B",
        warrantyMonths: 6,
    });
    assert.equal(usedProduct.condition, "used");
    const usedVariant = await products.createVariant(TENANT_A, usedProduct.id, {
        sku: "MAY-CU-01-128",
        price: 6_500_000,
        condition: "used",
        grading: "B",
        warrantyMonths: 6,
    });
    assert.equal(usedVariant.condition, "used");
    await assert.rejects(
        products.create(TENANT_A, {
            sku: "MOI-01",
            name: "Hang moi",
            grading: "A",
        }),
        (error: unknown) =>
            error instanceof ApiError && error.code === "INVALID_GRADING",
    );

    // INV split with the catalog wired in: catalog condition wins, the
    // USED- prefix covers SKUs the catalog does not know.
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const inv = new CatalogInventoryService(new InMemoryInventoryStore(), {
        audit,
        outbox,
        catalog: products,
    });
    const store = inv.createWarehouse(TENANT_A, {
        code: "CH2",
        name: "Store 2",
    });
    inv.receiveStock(TENANT_A, {
        warehouseId: store.id,
        sku: "IP16",
        quantity: 5,
    });
    inv.receiveStock(TENANT_A, {
        warehouseId: store.id,
        sku: "MAY-CU-01",
        quantity: 2,
    });
    inv.receiveStock(TENANT_A, {
        warehouseId: store.id,
        sku: "USED-IP13-001",
        quantity: 1,
    });
    const report = await inv.listBalancesByCondition(TENANT_A);
    assert.equal(report.totals.new.onHand, 5);
    assert.equal(report.totals.used.onHand, 3);
    const usedRow = report.rows.find((row) => row.sku === "MAY-CU-01");
    assert.equal(usedRow?.condition, "used");
    assert.equal(usedRow?.grading, "B");
    const prefixRow = report.rows.find((row) => row.sku === "USED-IP13-001");
    assert.equal(prefixRow?.condition, "used");
});
