import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { OmnichannelService } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel.service";
import { InMemoryOmnichannelStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/omnichannel/application/omnichannel-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const inventory = new CatalogInventoryService(
        new InMemoryInventoryStore(),
        { audit, outbox },
    );
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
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
    return { audit, outbox, inventory, accounting, crm, omni };
}

function makeChannel(stack: ReturnType<typeof makeStack>, stockBuffer = 0) {
    const warehouse = stack.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    stack.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: 20,
    });
    const channel = stack.omni.createChannel(TENANT_A, {
        type: "web-storefront",
        name: "Web store",
        warehouseId: warehouse.id,
        stockBuffer,
    });
    return { warehouse, channel };
}

test("channel availability is INV available minus the configured buffer", () => {
    const stack = makeStack();
    const { channel } = makeChannel(stack, 5);
    const availability = stack.omni.getChannelAvailability(
        TENANT_A,
        channel.id,
    );
    assert.equal(availability.length, 1);
    assert.equal(availability[0]!.available, 20);
    assert.equal(availability[0]!.channelAvailable, 15);
    throwsCode(
        () =>
            stack.omni.importOrder(TENANT_A, {
                channelId: channel.id,
                externalOrderId: "WEB-1",
                lines: [{ sku: "SKU-TEE", quantity: 16, unitPrice: 90_000 }],
            }),
        "INSUFFICIENT_CHANNEL_STOCK",
    );
});

test("an imported order issues stock, posts revenue once and records the CRM purchase", () => {
    const stack = makeStack();
    const { warehouse, channel } = makeChannel(stack);
    const customer = stack.crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Web Buyer",
    });
    const { order, duplicated } = stack.omni.importOrder(TENANT_A, {
        channelId: channel.id,
        externalOrderId: "WEB-100",
        customerId: customer.id,
        lines: [
            { sku: "SKU-TEE", quantity: 5, unitPrice: 90_000, vatRate: 0.1 },
        ],
    });
    assert.equal(duplicated, false);
    assert.equal(order.total, 495_000);
    assert.equal(
        stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        15,
    );
    const revenue = stack.accounting.listEntries(TENANT_A, {
        referenceType: "pos-order",
        referenceId: "WEB-100",
    });
    assert.equal(revenue.total, 1, "revenue is keyed by the external order id");
    assert.equal(stack.crm.getPurchaseHistory(TENANT_A, customer.id).total, 1);
    assert.equal(
        stack.crm.getCustomer(TENANT_A, customer.id).loyaltyPoints,
        49,
    );
    const events = stack.outbox.list(TENANT_A, { type: "omni.order-imported" });
    assert.equal(events.length, 1);
});

test("importing the same external order twice processes it exactly once", () => {
    const stack = makeStack();
    const { warehouse, channel } = makeChannel(stack);
    const input = {
        channelId: channel.id,
        externalOrderId: "WEB-200",
        lines: [
            { sku: "SKU-TEE", quantity: 5, unitPrice: 90_000, vatRate: 0.1 },
        ],
    };
    const first = stack.omni.importOrder(TENANT_A, input);
    const second = stack.omni.importOrder(TENANT_A, input);
    assert.equal(second.duplicated, true);
    assert.equal(second.order.id, first.order.id);
    assert.equal(
        stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        15,
        "stock is deducted once",
    );
    assert.equal(
        stack.accounting.listEntries(TENANT_A, { referenceId: "WEB-200" })
            .total,
        1,
        "revenue is posted once",
    );
    assert.equal(stack.omni.listOrders(TENANT_A).total, 1);
});

test("channels and orders never leak across tenants; inactive channels refuse imports", () => {
    const stack = makeStack();
    const { channel } = makeChannel(stack);
    assert.equal(stack.omni.listChannels(TENANT_B).total, 0);
    throwsCode(
        () => stack.omni.getChannel(TENANT_B, channel.id),
        "CHANNEL_NOT_FOUND",
    );
    stack.omni.updateChannel(TENANT_A, channel.id, { active: false });
    throwsCode(
        () =>
            stack.omni.importOrder(TENANT_A, {
                channelId: channel.id,
                externalOrderId: "WEB-300",
                lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 1_000 }],
            }),
        "CHANNEL_INACTIVE",
    );
});
