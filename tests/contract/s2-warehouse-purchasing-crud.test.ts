import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { AdvancedWarehouseService } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse.service";
import { InMemoryAdvancedWarehouseStore } from "../../packages/backend-modules/src/groups/supply/modules/advanced-warehouse/application/advanced-warehouse-store";
import { PurchasingService } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing.service";
import { InMemoryPurchasingStore } from "../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-store";

// Sprint 2 group 4: zones/bins + supplier/PO update & delete endpoints
// backing the admin CRUD screens. Guards: uniqueness on rename, no
// deleting parents still in use, PO edits only while draft.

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
	const purchasing = new PurchasingService(new InMemoryPurchasingStore(), {
		audit,
		outbox,
		inventory,
	});
	const wh = inventory.createWarehouse(TENANT_A, {
		code: "MAIN",
		name: "Main",
	});
	return { inventory, warehouse, purchasing, wh };
}

test("zone/bin update + delete with uniqueness and in-use guards", () => {
	const { warehouse, wh } = makeStack();
	const zoneA = warehouse.createZone(TENANT_A, {
		warehouseId: wh.id,
		code: "A",
		name: "Zone A",
	});
	const zoneB = warehouse.createZone(TENANT_A, {
		warehouseId: wh.id,
		code: "B",
		name: "Zone B",
	});
	const bin = warehouse.createBin(TENANT_A, {
		zoneId: zoneA.id,
		code: "A-01",
	});

	const renamed = warehouse.updateZone(TENANT_A, zoneA.id, {
		code: "cold",
		name: "Khu lạnh",
	});
	assert.equal(renamed.code, "COLD");
	assert.equal(renamed.name, "Khu lạnh");
	throwsCode(
		() => warehouse.updateZone(TENANT_A, zoneB.id, { code: "COLD" }),
		"ZONE_CODE_TAKEN",
	);
	throwsCode(
		() => warehouse.updateZone(TENANT_B, zoneA.id, { name: "x" }),
		"ZONE_NOT_FOUND",
	);
	// Zone with bins cannot be deleted.
	throwsCode(() => warehouse.deleteZone(TENANT_A, zoneA.id), "ZONE_IN_USE");

	// Move bin to zone B, then zone A is deletable.
	const moved = warehouse.updateBin(TENANT_A, bin.id, {
		code: "b-01",
		zoneId: zoneB.id,
	});
	assert.equal(moved.code, "B-01");
	assert.equal(moved.zoneId, zoneB.id);
	warehouse.deleteZone(TENANT_A, zoneA.id);
	throwsCode(() => warehouse.getZone(TENANT_A, zoneA.id), "ZONE_NOT_FOUND");

	// Bin with an assignment cannot be deleted; unassigned bin can.
	warehouse.assignBin(TENANT_A, { binId: bin.id, sku: "SKU-1" });
	throwsCode(() => warehouse.deleteBin(TENANT_A, bin.id), "BIN_IN_USE");
	const free = warehouse.createBin(TENANT_A, {
		zoneId: zoneB.id,
		code: "B-02",
	});
	warehouse.deleteBin(TENANT_A, free.id);
	throwsCode(() => warehouse.getBin(TENANT_A, free.id), "BIN_NOT_FOUND");
});

test("supplier delete blocked by orders; PO draft edit/delete guards", () => {
	const { purchasing, wh } = makeStack();
	const supplier = purchasing.createSupplier(TENANT_A, {
		code: "SUP-1",
		name: "Supplier One",
	});
	const spare = purchasing.createSupplier(TENANT_A, {
		code: "SUP-2",
		name: "Spare",
	});
	const order = purchasing.createPurchaseOrder(TENANT_A, {
		supplierId: supplier.id,
		warehouseId: wh.id,
		lines: [
			{ sku: "SKU-TEE", quantity: 10, unitCost: 50_000, vatRate: 0.1 },
		],
	});
	assert.equal(order.total, 550_000);

	// Draft edit recomputes totals.
	const edited = purchasing.updatePurchaseOrder(TENANT_A, order.id, {
		lines: [
			{ sku: "SKU-TEE", quantity: 20, unitCost: 50_000, vatRate: 0.1 },
		],
		note: "tăng số lượng",
	});
	assert.equal(edited.total, 1_100_000);
	assert.equal(edited.note, "tăng số lượng");
	throwsCode(
		() => purchasing.updatePurchaseOrder(TENANT_A, order.id, { lines: [] }),
		"EMPTY_ORDER",
	);

	// Supplier with orders cannot be deleted; unused supplier can.
	throwsCode(
		() => purchasing.deleteSupplier(TENANT_A, supplier.id),
		"SUPPLIER_IN_USE",
	);
	purchasing.deleteSupplier(TENANT_A, spare.id);
	throwsCode(
		() => purchasing.getSupplier(TENANT_A, spare.id),
		"SUPPLIER_NOT_FOUND",
	);

	// Approved PO: no edit, no delete. Draft PO: deletable.
	purchasing.approvePurchaseOrder(TENANT_A, order.id);
	throwsCode(
		() => purchasing.updatePurchaseOrder(TENANT_A, order.id, { note: "x" }),
		"INVALID_ORDER_STATUS",
	);
	throwsCode(
		() => purchasing.deletePurchaseOrder(TENANT_A, order.id),
		"INVALID_ORDER_STATUS",
	);
	const draft = purchasing.createPurchaseOrder(TENANT_A, {
		supplierId: supplier.id,
		warehouseId: wh.id,
		lines: [{ sku: "SKU-2", quantity: 1, unitCost: 1_000, vatRate: 0 }],
	});
	purchasing.deletePurchaseOrder(TENANT_A, draft.id);
	throwsCode(
		() => purchasing.getPurchaseOrder(TENANT_A, draft.id),
		"PURCHASE_ORDER_NOT_FOUND",
	);
});

test("supplier list is newest-first", () => {
	const { purchasing } = makeStack();
	purchasing.createSupplier(TENANT_A, { code: "OLD", name: "Old" });
	// Distinct createdAt even within the same millisecond tick is not
	// guaranteed; assert ordering is non-increasing instead.
	purchasing.createSupplier(TENANT_A, { code: "NEW", name: "New" });
	const items = purchasing.listSuppliers(TENANT_A).items;
	assert.ok(items[0]!.createdAt >= items[1]!.createdAt);
});
