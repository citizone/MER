import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";

const TENANT = "11111111-1111-4111-8111-111111111111";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

// WS-D: customer soft delete (archive) behind DELETE /customers/:id.
test("customer delete archives, hides from lists, blocks edits, is idempotent", () => {
	const crm = new CustomerCrmService(new InMemoryCustomerStore());
	const customer = crm.createCustomer(TENANT, {
		type: "individual",
		name: "Nguyen Van A",
		phone: "0901234567",
	});
	const archived = crm.deleteCustomer(TENANT, customer.id);
	assert.equal(archived.status, "archived");
	assert.equal(crm.listCustomers(TENANT).total, 0);
	assert.equal(crm.listCustomers(TENANT, { includeArchived: true }).total, 1);
	// History record is still readable for audit.
	assert.equal(crm.getCustomer(TENANT, customer.id).status, "archived");
	throwsCode(
		() => crm.updateCustomer(TENANT, customer.id, { name: "X" }),
		"CUSTOMER_ARCHIVED",
	);
	assert.equal(crm.deleteCustomer(TENANT, customer.id).status, "archived");
});

test("walk-in customer cannot be deleted", () => {
	const crm = new CustomerCrmService(new InMemoryCustomerStore());
	const walkIn = crm.getOrCreateWalkIn(TENANT);
	throwsCode(() => crm.deleteCustomer(TENANT, walkIn.id), "CUSTOMER_WALK_IN");
});

// WS-D: warehouse update + soft delete behind PATCH/DELETE warehouses/:id.
test("warehouse can be renamed, deactivated when empty, and reactivated", () => {
	const inventory = new CatalogInventoryService(new InMemoryInventoryStore());
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "KHO-01",
		name: "Kho chính",
	});
	const renamed = inventory.updateWarehouse(TENANT, warehouse.id, {
		name: "Kho trung tâm",
	});
	assert.equal(renamed.name, "Kho trung tâm");
	assert.equal(renamed.code, "KHO-01");

	const deactivated = inventory.deleteWarehouse(TENANT, warehouse.id);
	assert.equal(deactivated.active, false);
	// Idempotent, and stock can no longer move through it.
	assert.equal(inventory.deleteWarehouse(TENANT, warehouse.id).active, false);
	throwsCode(
		() =>
			inventory.receiveStock(TENANT, {
				warehouseId: warehouse.id,
				sku: "SKU-1",
				quantity: 1,
			}),
		"WAREHOUSE_INACTIVE",
	);
	const reactivated = inventory.updateWarehouse(TENANT, warehouse.id, {
		active: true,
	});
	assert.equal(reactivated.active, true);
});

test("warehouse holding stock cannot be deactivated", () => {
	const inventory = new CatalogInventoryService(new InMemoryInventoryStore());
	const warehouse = inventory.createWarehouse(TENANT, {
		code: "KHO-02",
		name: "Kho có hàng",
	});
	inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 5,
	});
	throwsCode(
		() => inventory.deleteWarehouse(TENANT, warehouse.id),
		"WAREHOUSE_HAS_STOCK",
	);
	inventory.issueStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "SKU-1",
		quantity: 5,
	});
	assert.equal(inventory.deleteWarehouse(TENANT, warehouse.id).active, false);
});
