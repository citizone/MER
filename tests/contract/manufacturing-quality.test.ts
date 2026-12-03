import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { ManufacturingQualityService } from "../../packages/backend-modules/src/groups/industry/modules/manufacturing-quality/application/manufacturing-quality.service";
import { InMemoryManufacturingQualityStore } from "../../packages/backend-modules/src/groups/industry/modules/manufacturing-quality/application/manufacturing-quality-store";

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
    const mrp = new ManufacturingQualityService(
        new InMemoryManufacturingQualityStore(),
        { audit, outbox, inventory },
    );
    return { audit, outbox, inventory, mrp };
}

function makeFactory(stack: ReturnType<typeof makeStack>, flour = 100) {
    const warehouse = stack.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    stack.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "FLOUR",
        quantity: flour,
    });
    const bom = stack.mrp.createBom(TENANT_A, {
        productSku: "CAKE",
        lines: [{ sku: "FLOUR", quantity: 3 }],
    });
    return { warehouse, bom };
}

test("production flow: start issues BOM materials, QC pass, completion receives finished goods once", () => {
    const s = makeStack();
    const { warehouse, bom } = makeFactory(s);
    const order = s.mrp.createOrder(TENANT_A, {
        bomId: bom.id,
        warehouseId: warehouse.id,
        plannedQuantity: 10,
    });
    assert.equal(order.number, "MO-0001");
    assert.equal(order.status, "planned");
    // Completion before start / QC is impossible.
    throwsCode(
        () => s.mrp.completeOrder(TENANT_A, order.id, { producedQuantity: 10 }),
        "ORDER_NOT_COMPLETABLE",
    );
    s.mrp.startOrder(TENANT_A, order.id);
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "FLOUR").onHand,
        70,
    );
    // No QC yet: the gate blocks the receipt.
    throwsCode(
        () => s.mrp.completeOrder(TENANT_A, order.id, { producedQuantity: 9 }),
        "QC_NOT_PASSED",
    );
    const check = s.mrp.recordQc(TENANT_A, order.id, {
        criteria: [{ name: "Weight", result: "pass" }],
    });
    assert.equal(check.result, "pass");
    assert.equal(s.mrp.getOrder(TENANT_A, order.id).qcStatus, "passed");
    const done = s.mrp.completeOrder(TENANT_A, order.id, {
        producedQuantity: 9,
    });
    assert.equal(done.status, "completed");
    assert.equal(done.lossQuantity, 1);
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "CAKE").onHand,
        9,
    );
    // Completing again receives nothing twice.
    s.mrp.completeOrder(TENANT_A, order.id, { producedQuantity: 9 });
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "CAKE").onHand,
        9,
    );
    assert.equal(
        s.outbox.list(TENANT_A, { type: "mrp.production-completed" }).length,
        1,
    );
});

test("quality hold: a failed QC blocks receipt until the hold is resolved", () => {
    const s = makeStack();
    const { warehouse, bom } = makeFactory(s);
    const order = s.mrp.createOrder(TENANT_A, {
        bomId: bom.id,
        warehouseId: warehouse.id,
        plannedQuantity: 5,
    });
    s.mrp.startOrder(TENANT_A, order.id);
    const check = s.mrp.recordQc(TENANT_A, order.id, {
        criteria: [
            { name: "Weight", result: "pass" },
            { name: "Taste", result: "fail", notes: "Too salty" },
        ],
    });
    assert.equal(check.result, "fail");
    assert.equal(s.mrp.getOrder(TENANT_A, order.id).qcStatus, "quality-hold");
    throwsCode(
        () => s.mrp.completeOrder(TENANT_A, order.id, { producedQuantity: 5 }),
        "QUALITY_HOLD",
    );
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "CAKE").onHand,
        0,
    );
    // Rework sends it back for another check; the new check passes.
    s.mrp.resolveQualityHold(TENANT_A, order.id, { disposition: "rework" });
    assert.equal(s.mrp.getOrder(TENANT_A, order.id).qcStatus, "pending");
    s.mrp.recordQc(TENANT_A, order.id, {
        criteria: [{ name: "Taste", result: "pass" }],
    });
    const done = s.mrp.completeOrder(TENANT_A, order.id, {
        producedQuantity: 5,
    });
    assert.equal(done.status, "completed");
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "CAKE").onHand,
        5,
    );
});

test("scrap disposition cancels a held order with full loss; shortage blocks start", () => {
    const s = makeStack();
    const { warehouse, bom } = makeFactory(s, 10);
    const big = s.mrp.createOrder(TENANT_A, {
        bomId: bom.id,
        warehouseId: warehouse.id,
        plannedQuantity: 10,
    });
    // Needs 30 flour, only 10 on hand: start is refused, nothing issued.
    throwsCode(() => s.mrp.startOrder(TENANT_A, big.id), "INSUFFICIENT_STOCK");
    assert.equal(s.mrp.getOrder(TENANT_A, big.id).status, "planned");
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "FLOUR").onHand,
        10,
    );
    s.mrp.cancelOrder(TENANT_A, big.id);

    const small = s.mrp.createOrder(TENANT_A, {
        bomId: bom.id,
        warehouseId: warehouse.id,
        plannedQuantity: 3,
    });
    s.mrp.startOrder(TENANT_A, small.id);
    s.mrp.recordQc(TENANT_A, small.id, {
        criteria: [{ name: "Safety", result: "fail" }],
    });
    const scrapped = s.mrp.resolveQualityHold(TENANT_A, small.id, {
        disposition: "scrap",
    });
    assert.equal(scrapped.status, "cancelled");
    assert.equal(scrapped.lossQuantity, 3);
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "CAKE").onHand,
        0,
    );
});

test("cross-tenant isolation for BOMs and production orders", () => {
    const s = makeStack();
    const { bom } = makeFactory(s);
    const order = s.mrp.createOrder(TENANT_A, {
        bomId: bom.id,
        warehouseId: s.inventory.listWarehouses(TENANT_A)[0]!.id,
        plannedQuantity: 1,
    });
    assert.equal(s.mrp.listBoms(TENANT_B).length, 0);
    assert.equal(s.mrp.listOrders(TENANT_B).total, 0);
    throwsCode(() => s.mrp.getBom(TENANT_B, bom.id), "BOM_NOT_FOUND");
    throwsCode(
        () => s.mrp.getOrder(TENANT_B, order.id),
        "PRODUCTION_ORDER_NOT_FOUND",
    );
    throwsCode(
        () =>
            s.mrp.createBom(TENANT_A, {
                productSku: "cake",
                lines: [{ sku: "FLOUR", quantity: 1 }],
            }),
        "BOM_ALREADY_EXISTS",
    );
});
