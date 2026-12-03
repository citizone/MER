import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";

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
    const purchasing = new PurchasingService(new InMemoryPurchasingStore(), {
        audit,
        outbox,
        inventory,
    });
    return { audit, outbox, inventory, purchasing };
}

function makeOrder(stack: ReturnType<typeof makeStack>, quantity = 100) {
    const warehouse = stack.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    const supplier = stack.purchasing.createSupplier(TENANT_A, {
        code: "SUP-1",
        name: "Supplier One",
        paymentTermDays: 30,
    });
    const order = stack.purchasing.createPurchaseOrder(TENANT_A, {
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "SKU-TEE", quantity, unitCost: 50_000, vatRate: 0.1 }],
    });
    return { warehouse, supplier, order };
}

test("supplier codes are unique per tenant and never leak across tenants", () => {
    const { purchasing } = makeStack();
    purchasing.createSupplier(TENANT_A, { code: "sup-1", name: "One" });
    throwsCode(
        () =>
            purchasing.createSupplier(TENANT_A, {
                code: "SUP-1",
                name: "Dupe",
            }),
        "SUPPLIER_CODE_TAKEN",
    );
    const other = purchasing.createSupplier(TENANT_B, {
        code: "SUP-1",
        name: "Tenant B supplier",
    });
    assert.ok(other.id);
    assert.equal(purchasing.listSuppliers(TENANT_B).total, 1);
    throwsCode(
        () =>
            purchasing.getSupplier(
                TENANT_B,
                purchasing.listSuppliers(TENANT_A).items[0]!.id,
            ),
        "SUPPLIER_NOT_FOUND",
    );
});

test("purchase order lifecycle: draft cannot receive, partial receipts advance status", () => {
    const stack = makeStack();
    const { warehouse, order } = makeOrder(stack);
    assert.equal(order.status, "draft");
    assert.equal(order.number, "PO-0001");
    assert.equal(order.total, 5_500_000);
    throwsCode(
        () =>
            stack.purchasing.receiveGoods(TENANT_A, order.id, {
                lines: [{ sku: "SKU-TEE", quantity: 1 }],
            }),
        "INVALID_ORDER_STATUS",
    );
    stack.purchasing.approvePurchaseOrder(TENANT_A, order.id);
    const first = stack.purchasing.receiveGoods(TENANT_A, order.id, {
        lines: [{ sku: "SKU-TEE", quantity: 40 }],
    });
    assert.equal(first.order.status, "partially-received");
    assert.equal(first.receipt.subtotal, 2_000_000);
    assert.equal(first.receipt.vatAmount, 200_000);
    assert.equal(
        stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        40,
    );
    const second = stack.purchasing.receiveGoods(TENANT_A, order.id, {
        lines: [{ sku: "SKU-TEE", quantity: 60 }],
    });
    assert.equal(second.order.status, "received");
    assert.equal(
        stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        100,
    );
    assert.equal(
        stack.purchasing.listReceipts(TENANT_A, { purchaseOrderId: order.id })
            .total,
        2,
    );
});

test("over-receipt is rejected before any stock moves", () => {
    const stack = makeStack();
    const { warehouse, order } = makeOrder(stack, 10);
    stack.purchasing.approvePurchaseOrder(TENANT_A, order.id);
    throwsCode(
        () =>
            stack.purchasing.receiveGoods(TENANT_A, order.id, {
                lines: [{ sku: "SKU-TEE", quantity: 11 }],
            }),
        "RECEIPT_EXCEEDS_ORDER",
    );
    throwsCode(
        () =>
            stack.purchasing.receiveGoods(TENANT_A, order.id, {
                lines: [{ sku: "SKU-OTHER", quantity: 1 }],
            }),
        "RECEIPT_LINE_NOT_IN_ORDER",
    );
    assert.equal(
        stack.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        0,
    );
    assert.equal(stack.purchasing.listReceipts(TENANT_A).total, 0);
});

test("a received order cannot be cancelled; an untouched draft can", () => {
    const stack = makeStack();
    const { order } = makeOrder(stack, 5);
    stack.purchasing.approvePurchaseOrder(TENANT_A, order.id);
    stack.purchasing.receiveGoods(TENANT_A, order.id, {
        lines: [{ sku: "SKU-TEE", quantity: 5 }],
    });
    throwsCode(
        () => stack.purchasing.cancelPurchaseOrder(TENANT_A, order.id),
        "INVALID_ORDER_STATUS",
    );
    const draft = makeOrder(stack, 1).order;
    assert.equal(
        stack.purchasing.cancelPurchaseOrder(TENANT_A, draft.id).status,
        "cancelled",
    );
});

test("receiving emits one pur.goods-received event per receipt carrying supplier terms", async () => {
    const stack = makeStack();
    const { supplier, order } = makeOrder(stack, 10);
    stack.purchasing.approvePurchaseOrder(TENANT_A, order.id);
    const { receipt } = stack.purchasing.receiveGoods(TENANT_A, order.id, {
        lines: [{ sku: "SKU-TEE", quantity: 10 }],
    });
    const events = stack.outbox.list(TENANT_A, { type: "pur.goods-received" });
    assert.equal(events.length, 1);
    const payload = events[0]!.envelope.payload as {
        receiptId: string;
        supplierId: string;
        paymentTermDays: number;
        total: number;
    };
    assert.equal(payload.receiptId, receipt.id);
    assert.equal(payload.supplierId, supplier.id);
    assert.equal(payload.paymentTermDays, 30);
    assert.equal(payload.total, 550_000);
    assert.ok(stack.audit.count(TENANT_A) > 0);
});
