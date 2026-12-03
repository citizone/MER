import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeService(deps = {}) {
    return new CatalogInventoryService(new InMemoryInventoryStore(), deps);
}

test("warehouses are created per tenant and codes are unique per tenant", () => {
    const inventory = makeService();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "main",
        name: "Main warehouse",
    });
    assert.equal(warehouse.code, "MAIN");
    throwsCode(
        () =>
            inventory.createWarehouse(TENANT_A, {
                code: "MAIN",
                name: "Duplicate",
            }),
        "WAREHOUSE_CODE_TAKEN",
    );
    const other = inventory.createWarehouse(TENANT_B, {
        code: "MAIN",
        name: "Tenant B main",
    });
    assert.notEqual(other.id, warehouse.id);
    assert.equal(inventory.listWarehouses(TENANT_A).length, 1);
});

test("receipts and issues move the balance; overselling an issue is rejected atomically", () => {
    const inventory = makeService();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "sku-tee",
        quantity: 10,
    });
    let balance = inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE");
    assert.deepEqual(
        {
            onHand: balance.onHand,
            reserved: balance.reserved,
            available: balance.available,
        },
        { onHand: 10, reserved: 0, available: 10 },
    );
    inventory.issueStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: 3,
    });
    balance = inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE");
    assert.equal(balance.available, 7);
    const movementsBefore = inventory.listMovements(TENANT_A).total;
    throwsCode(
        () =>
            inventory.issueStock(TENANT_A, {
                warehouseId: warehouse.id,
                sku: "SKU-TEE",
                quantity: 8,
            }),
        "INSUFFICIENT_STOCK",
    );
    assert.equal(
        inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").available,
        7,
    );
    assert.equal(
        inventory.listMovements(TENANT_A).total,
        movementsBefore,
        "a rejected issue writes no ledger entry",
    );
});

test("adjustments need a reason and cannot drive stock below zero", () => {
    const inventory = makeService();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-1",
        quantity: 5,
    });
    inventory.adjustStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-1",
        delta: 2,
        reason: "cycle count",
    });
    assert.equal(
        inventory.getBalance(TENANT_A, warehouse.id, "SKU-1").onHand,
        7,
    );
    assert.throws(
        () =>
            inventory.adjustStock(TENANT_A, {
                warehouseId: warehouse.id,
                sku: "SKU-1",
                delta: -1,
                reason: "",
            }),
        /reason is required/,
    );
    throwsCode(
        () =>
            inventory.adjustStock(TENANT_A, {
                warehouseId: warehouse.id,
                sku: "SKU-1",
                delta: -99,
                reason: "shrinkage",
            }),
        "INSUFFICIENT_STOCK",
    );
});

test("transfers move stock between warehouses and reservations hold availability", () => {
    const inventory = makeService();
    const main = inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    const branch = inventory.createWarehouse(TENANT_A, {
        code: "BR1",
        name: "Branch 1",
    });
    inventory.receiveStock(TENANT_A, {
        warehouseId: main.id,
        sku: "SKU-1",
        quantity: 10,
    });
    inventory.transferStock(TENANT_A, {
        fromWarehouseId: main.id,
        toWarehouseId: branch.id,
        sku: "SKU-1",
        quantity: 4,
    });
    assert.equal(inventory.getBalance(TENANT_A, main.id, "SKU-1").onHand, 6);
    assert.equal(inventory.getBalance(TENANT_A, branch.id, "SKU-1").onHand, 4);
    inventory.reserveStock(TENANT_A, {
        warehouseId: main.id,
        sku: "SKU-1",
        quantity: 3,
    });
    let balance = inventory.getBalance(TENANT_A, main.id, "SKU-1");
    assert.deepEqual(
        { onHand: balance.onHand, available: balance.available },
        { onHand: 6, available: 3 },
    );
    inventory.releaseStock(TENANT_A, {
        warehouseId: main.id,
        sku: "SKU-1",
        quantity: 2,
    });
    balance = inventory.getBalance(TENANT_A, main.id, "SKU-1");
    assert.equal(balance.available, 5);
    throwsCode(
        () =>
            inventory.releaseStock(TENANT_A, {
                warehouseId: main.id,
                sku: "SKU-1",
                quantity: 99,
            }),
        "INVALID_RELEASE",
    );
});

test("the movement ledger is immutable and has no update or delete operations", () => {
    const store = new InMemoryInventoryStore();
    const inventory = new CatalogInventoryService(store);
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    const { movement } = inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-1",
        quantity: 1,
    });
    assert.equal(Object.isFrozen(movement), true);
    const asRecord = store as unknown as Record<string, unknown>;
    assert.equal(asRecord["updateMovement"], undefined);
    assert.equal(asRecord["deleteMovement"], undefined);
    assert.equal(asRecord["removeMovement"], undefined);
});

test("crossing the low-stock threshold emits inventory.low-stock through the outbox", () => {
    const outbox = new OutboxStore();
    const audit = new AuditStore();
    const inventory = makeService({ audit, outbox });
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    inventory.setLowStockThreshold(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-1",
        threshold: 5,
    });
    inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-1",
        quantity: 6,
        correlationId: "corr-1",
    });
    inventory.issueStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-1",
        quantity: 2,
        correlationId: "corr-1",
    });
    const types = outbox.list(TENANT_A).map((record) => record.envelope.type);
    assert.ok(types.includes("inventory.stock-adjusted"));
    assert.ok(types.includes("inventory.low-stock"));
    const low = outbox.list(TENANT_A, { type: "inventory.low-stock" });
    assert.equal(low.length, 1);
    assert.equal(
        (low[0]?.envelope.payload as { available: number }).available,
        4,
    );
    assert.ok(
        audit.count(TENANT_A) >= 2,
        "movements are written to the shared audit store",
    );
});

test("balances and movements never leak across tenants", () => {
    const inventory = makeService();
    const warehouse = inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main",
    });
    inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-1",
        quantity: 10,
    });
    assert.equal(inventory.listBalances(TENANT_B).total, 0);
    assert.equal(inventory.listMovements(TENANT_B).total, 0);
    assert.equal(
        inventory.getBalance(TENANT_B, warehouse.id, "SKU-1").onHand,
        0,
    );
    throwsCode(
        () => inventory.getWarehouse(TENANT_B, warehouse.id),
        "WAREHOUSE_NOT_FOUND",
    );
});
