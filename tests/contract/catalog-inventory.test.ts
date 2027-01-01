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

test("stock adjustment audit carries full before/after balances", () => {
	const audit = new AuditStore();
	const inventory = makeService({ audit });
	const warehouse = inventory.createWarehouse(TENANT_A, {
		code: "MAIN",
		name: "Main",
	});
	inventory.receiveStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 10,
	});
	inventory.adjustStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		delta: -3,
		reason: "Kiểm kê lệch",
		actorId: "user-1",
	});
	const events = audit.query(TENANT_A, {
		action: "inventory.stock-adjusted",
	}).items;
	const adjustment = events.find(
		(event) => event.after?.movementType === "adjustment",
	);
	assert.ok(adjustment, "adjustment audit event exists");
	assert.equal(adjustment.before?.onHand, 10);
	assert.equal(adjustment.before?.available, 10);
	assert.equal(adjustment.after?.onHand, 7);
	assert.equal(adjustment.after?.available, 7);
	assert.equal(adjustment.after?.quantityDelta, -3);
	assert.equal(adjustment.after?.reason, "Kiểm kê lệch");
	const change = adjustment.changes.find((c) => c.field === "onHand");
	assert.deepEqual([change?.from, change?.to], [10, 7]);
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

test("INV-UP26 replenishment: only SKUs running out within lead time, with suggested quantity", () => {
	const store = new InMemoryInventoryStore();
	const inventory = new CatalogInventoryService(store);
	const main = inventory.createWarehouse(TENANT_A, {
		code: "MAIN",
		name: "Main",
	});
	const branch = inventory.createWarehouse(TENANT_A, {
		code: "BRANCH",
		name: "Branch",
	});
	// SKU-A: 56 issued in 28 days = 2/day, 14 left = 7 days of cover.
	inventory.receiveStock(TENANT_A, {
		warehouseId: main.id,
		sku: "SKU-A",
		quantity: 70,
	});
	inventory.issueStock(TENANT_A, {
		warehouseId: main.id,
		sku: "SKU-A",
		quantity: 56,
	});
	// SKU-B: 1/day, 72 left — plenty of cover, must not be listed.
	inventory.receiveStock(TENANT_A, {
		warehouseId: main.id,
		sku: "SKU-B",
		quantity: 100,
	});
	inventory.issueStock(TENANT_A, {
		warehouseId: main.id,
		sku: "SKU-B",
		quantity: 28,
	});
	// SKU-C: transfer-out counts as usage: 1/day, 7 left = 7 days.
	inventory.receiveStock(TENANT_A, {
		warehouseId: main.id,
		sku: "SKU-C",
		quantity: 35,
	});
	inventory.transferStock(TENANT_A, {
		fromWarehouseId: main.id,
		toWarehouseId: branch.id,
		sku: "SKU-C",
		quantity: 28,
	});
	// SKU-D: usage older than 28 days does not count.
	const old = Date.now() - 40 * 86_400_000;
	store.appendMovement({
		id: "old-receipt",
		tenantId: TENANT_A,
		warehouseId: main.id,
		sku: "SKU-D",
		type: "receipt",
		quantityDelta: 100,
		reservedDelta: 0,
		createdAt: old,
	});
	store.appendMovement({
		id: "old-issue",
		tenantId: TENANT_A,
		warehouseId: main.id,
		sku: "SKU-D",
		type: "issue",
		quantityDelta: -100,
		reservedDelta: 0,
		createdAt: old,
	});

	const now = Date.now();
	const report = inventory.getReplenishmentSuggestions(
		TENANT_A,
		{ warehouseId: main.id, leadTimeDays: 7, coverDays: 14 },
		now,
	);
	assert.equal(report.windowDays, 28);
	assert.deepEqual(
		report.rows.map((row) => row.sku),
		["SKU-A", "SKU-C"],
	);
	const a = report.rows[0]!;
	assert.equal(a.issuedLast28Days, 56);
	assert.equal(a.dailyUsage, 2);
	assert.equal(a.available, 14);
	assert.equal(a.daysUntilStockout, 7);
	assert.equal(a.estimatedStockoutAt, now + 7 * 86_400_000);
	// Cover lead 7 + cover 14 days at 2/day = 42, minus 14 on hand.
	assert.equal(a.suggestedQuantity, 28);
	assert.equal(report.rows[1]!.suggestedQuantity, 14);

	// A shorter lead time drops both rows (7 days of cover is enough).
	assert.equal(
		inventory.getReplenishmentSuggestions(
			TENANT_A,
			{ warehouseId: main.id, leadTimeDays: 3, coverDays: 14 },
			now,
		).rows.length,
		0,
	);
	// Tenant isolation: tenant B sees nothing.
	assert.equal(
		inventory.getReplenishmentSuggestions(TENANT_B, {}, now).rows.length,
		0,
	);
});

test("INV-UP26 replenishment: invalid parameters report every field at once", () => {
	const inventory = makeService();
	assert.throws(
		() =>
			inventory.getReplenishmentSuggestions(TENANT_A, {
				warehouseId: "",
				leadTimeDays: -1,
				coverDays: 0,
			}),
		(error: any) =>
			error.code === "VALIDATION_FAILED" &&
			error.status === 400 &&
			error.fields.map((f: any) => f.field).join(",") ===
				"leadTimeDays,coverDays,warehouseId",
	);
	assert.throws(
		() =>
			inventory.getReplenishmentSuggestions(TENANT_A, {
				leadTimeDays: Number.NaN,
				coverDays: 1.5,
			}),
		(error: any) =>
			error.code === "VALIDATION_FAILED" && error.fields.length === 2,
	);
	throwsCode(
		() =>
			inventory.getReplenishmentSuggestions(TENANT_A, {
				warehouseId: "missing-warehouse",
			}),
		"WAREHOUSE_NOT_FOUND",
	);
});

test("folded balance cache: direct appends, thresholds, ledger replacement", () => {
	const store = new InMemoryInventoryStore();
	const inventory = new CatalogInventoryService(store);
	const warehouse = inventory.createWarehouse(TENANT_A, {
		code: "MAIN",
		name: "Main",
	});
	inventory.receiveStock(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 10,
	});
	assert.equal(
		inventory.getBalance(TENANT_A, warehouse.id, "SKU-1").onHand,
		10,
	);
	// A movement appended directly through the store (bypassing the
	// service) is folded in as the ledger tail, not served stale.
	store.appendMovement({
		id: "direct-1",
		tenantId: TENANT_A,
		warehouseId: warehouse.id,
		sku: "SKU-1",
		type: "issue",
		quantityDelta: -4,
		reservedDelta: 2,
		createdAt: Date.now(),
	});
	const balance = inventory.getBalance(TENANT_A, warehouse.id, "SKU-1");
	assert.equal(balance.onHand, 6);
	assert.equal(balance.reserved, 2);
	assert.equal(balance.available, 4);
	// Thresholds are read fresh, never folded into the cache.
	inventory.setLowStockThreshold(TENANT_A, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		threshold: 5,
	});
	assert.equal(
		inventory.getBalance(TENANT_A, warehouse.id, "SKU-1")
			.lowStockThreshold,
		5,
	);
	assert.equal(
		inventory.listBalances(TENANT_A, {}, { page: 1, pageSize: 200 })
			.items[0]?.lowStockThreshold,
		5,
	);
	// Snapshot hydration replaces the ledger with fresh movement
	// objects; identity checks must force a refold.
	const internals = store as unknown as {
		movements: Map<string, unknown[]>;
	};
	internals.movements.set(TENANT_A.toLowerCase(), [
		{
			id: "hydrated-1",
			tenantId: TENANT_A,
			warehouseId: warehouse.id,
			sku: "SKU-1",
			type: "receipt",
			quantityDelta: 3,
			reservedDelta: 0,
			createdAt: Date.now(),
		},
	]);
	assert.equal(
		inventory.getBalance(TENANT_A, warehouse.id, "SKU-1").onHand,
		3,
	);
	// A second service over the same store folds independently.
	const other = new CatalogInventoryService(store);
	assert.equal(other.getBalance(TENANT_A, warehouse.id, "SKU-1").onHand, 3);
});
