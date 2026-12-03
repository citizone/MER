import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AdvancedWarehouseService } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse.service";
import { InMemoryAdvancedWarehouseStore } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse-store";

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
    const warehouse = new AdvancedWarehouseService(
        new InMemoryAdvancedWarehouseStore(),
        { audit, outbox, inventory },
    );
    warehouse.registerOutboxHandlers(outbox);
    return { audit, outbox, inventory, warehouse };
}

function makeLayout(stack: ReturnType<typeof makeStack>) {
    const wh = stack.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    const zone = stack.warehouse.createZone(TENANT_A, {
        warehouseId: wh.id,
        code: "A",
        name: "Zone A",
    });
    const bin = stack.warehouse.createBin(TENANT_A, {
        zoneId: zone.id,
        code: "A-01",
    });
    return { wh, zone, bin };
}

test("zones and bins are unique per parent and layout never leaks across tenants", () => {
    const stack = makeStack();
    const { wh, zone } = makeLayout(stack);
    throwsCode(
        () =>
            stack.warehouse.createZone(TENANT_A, {
                warehouseId: wh.id,
                code: "a",
                name: "Dupe",
            }),
        "ZONE_CODE_TAKEN",
    );
    throwsCode(
        () =>
            stack.warehouse.createBin(TENANT_A, {
                zoneId: zone.id,
                code: "A-01",
            }),
        "BIN_CODE_TAKEN",
    );
    throwsCode(
        () => stack.warehouse.getZone(TENANT_B, zone.id),
        "ZONE_NOT_FOUND",
    );
    assert.equal(stack.warehouse.listZones(TENANT_B).length, 0);
});

test("a receipt event becomes a putaway suggestion pointing at the assigned bin", async () => {
    const stack = makeStack();
    const { wh, bin } = makeLayout(stack);
    stack.warehouse.assignBin(TENANT_A, { binId: bin.id, sku: "SKU-TEE" });
    stack.inventory.receiveStock(TENANT_A, {
        warehouseId: wh.id,
        sku: "SKU-TEE",
        quantity: 25,
        correlationId: "corr-receipt-1",
    });
    await stack.outbox.dispatchPending();
    const suggestions = stack.warehouse.listPutawaySuggestions(TENANT_A, {
        warehouseId: wh.id,
    });
    assert.equal(suggestions.total, 1);
    assert.equal(suggestions.items[0]!.sku, "SKU-TEE");
    assert.equal(suggestions.items[0]!.quantity, 25);
    assert.equal(suggestions.items[0]!.suggestedBinId, bin.id);
    const suggestion = stack.warehouse.suggestPutaway(
        TENANT_A,
        wh.id,
        "SKU-TEE",
    );
    assert.equal(suggestion.source, "assignment");
    assert.equal(suggestion.binId, bin.id);
});

test("pick tasks cannot exceed live availability and confirming moves no stock", () => {
    const stack = makeStack();
    const { wh } = makeLayout(stack);
    stack.inventory.receiveStock(TENANT_A, {
        warehouseId: wh.id,
        sku: "SKU-TEE",
        quantity: 10,
    });
    throwsCode(
        () =>
            stack.warehouse.createPickTask(TENANT_A, {
                warehouseId: wh.id,
                referenceType: "pos-order",
                referenceId: "order-1",
                lines: [{ sku: "SKU-TEE", quantity: 11 }],
            }),
        "PICK_EXCEEDS_AVAILABLE",
    );
    const task = stack.warehouse.createPickTask(TENANT_A, {
        warehouseId: wh.id,
        referenceType: "pos-order",
        referenceId: "order-1",
        lines: [{ sku: "SKU-TEE", quantity: 4 }],
    });
    assert.equal(task.status, "pending");
    // Same order reference reuses the open task instead of duplicating work.
    const again = stack.warehouse.createPickTask(TENANT_A, {
        warehouseId: wh.id,
        referenceType: "pos-order",
        referenceId: "order-1",
        lines: [{ sku: "SKU-TEE", quantity: 4 }],
    });
    assert.equal(again.id, task.id);
    const confirmed = stack.warehouse.confirmPickTask(TENANT_A, task.id);
    assert.equal(confirmed.status, "picked");
    assert.equal(
        stack.inventory.getBalance(TENANT_A, wh.id, "SKU-TEE").onHand,
        10,
        "picking never moves stock",
    );
});

test("cycle count settles variance through an audited INV adjustment exactly once", () => {
    const stack = makeStack();
    const { wh } = makeLayout(stack);
    stack.inventory.receiveStock(TENANT_A, {
        warehouseId: wh.id,
        sku: "SKU-TEE",
        quantity: 50,
    });
    const session = stack.warehouse.createCountSession(TENANT_A, {
        warehouseId: wh.id,
        skus: ["SKU-TEE"],
    });
    assert.equal(session.number, "CC-0001");
    assert.equal(session.lines[0]!.expectedQuantity, 50);
    throwsCode(
        () => stack.warehouse.closeCountSession(TENANT_A, session.id),
        "COUNT_INCOMPLETE",
    );
    stack.warehouse.recordCount(TENANT_A, session.id, {
        sku: "SKU-TEE",
        countedQuantity: 47,
    });
    const closed = stack.warehouse.closeCountSession(TENANT_A, session.id, {
        correlationId: "corr-count-1",
    });
    assert.equal(closed.status, "closed");
    assert.equal(
        stack.inventory.getBalance(TENANT_A, wh.id, "SKU-TEE").onHand,
        47,
    );
    const adjustments = stack.inventory
        .listMovements(TENANT_A, { warehouseId: wh.id })
        .items.filter((movement) => movement.referenceType === "cycle-count");
    assert.equal(adjustments.length, 1);
    assert.equal(adjustments[0]!.quantityDelta, -3);
    const varianceEvents = stack.outbox.list(TENANT_A, {
        type: "warehouse.count-variance",
    });
    assert.equal(varianceEvents.length, 1);
    // Closing again changes nothing.
    stack.warehouse.closeCountSession(TENANT_A, session.id);
    assert.equal(
        stack.inventory.getBalance(TENANT_A, wh.id, "SKU-TEE").onHand,
        47,
    );
    assert.ok(
        stack.audit.query(TENANT_A, {
            action: "warehouse.count-session-closed",
        }).total >= 1,
    );
});
