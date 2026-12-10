/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let warehouseId: string;
let lib: typeof import("../../../../frontend/src/lib/mer/purchasing.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	const wh = await api.request("POST", `/orgs/${tenant}/inventory/warehouses`, {
		token: owner.token, body: { code: `P${suffix}`, name: "Purchasing warehouse" },
	});
	warehouseId = wh.body.data.id;
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/purchasing.js");
});

describe("purchasing frontend-api", () => {
	test("suppliers CRUD/search mapping + validation errors", async () => {
		assert.equal(lib.purOrgId(), tenant);
		const s1 = await lib.createSupplier(tenant, {
			code: `S1${suffix}`, name: `Supplier One ${suffix}`, email: "one@example.com", paymentTermDays: 14,
		});
		assert.equal(s1.code, `S1${suffix}`);
		assert.equal((await lib.getSupplier(tenant, s1.id)).id, s1.id);
		const found = await lib.listSuppliers(tenant, { search: suffix }, 1, 20);
		assert.ok(found.items.some((s) => s.id === s1.id));
		const updated = await lib.updateSupplier(tenant, s1.id, { name: `Supplier One B ${suffix}` });
		assert.equal(updated.name, `Supplier One B ${suffix}`);
		await assert.rejects(
			() => lib.createSupplier(tenant, { code: `S2${suffix}`, name: "x", email: "not-an-email" }),
			(e: any) => e.status === 400,
		);
		await assert.rejects(
			() => lib.createSupplier(tenant, { code: `S1${suffix}`, name: "dup" }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		const temp = await lib.createSupplier(tenant, { code: `S3${suffix}`, name: "temp" });
		await lib.deleteSupplier(tenant, temp.id);
		await assert.rejects(() => lib.getSupplier(tenant, temp.id), (e: any) => e.status === 404);
	});

	test("orders approve/receive/cancel/delete, receipts + draft receipts", async () => {
		const supplier = await lib.createSupplier(tenant, { code: `SO${suffix}`, name: "Order supplier", paymentTermDays: 14 });
		const order = await lib.createOrder(tenant, {
			supplierId: supplier.id, warehouseId,
			lines: [{ sku: sku("PO"), quantity: 10, unitCost: 100000, vatRate: 0.1 }],
		});
		assert.equal(order.status, "draft");
		assert.equal(order.total, 1100000);
		assert.equal((await lib.getOrder(tenant, order.id)).id, order.id);
		await assert.rejects(
			() => lib.receiveGoods(tenant, order.id, [{ sku: sku("PO"), quantity: 1 }]),
			(e: any) => e.status >= 400 && e.status < 500,
			"receipt before approval rejected",
		);
		assert.equal((await lib.approveOrder(tenant, order.id)).status, "approved");
		const receipt = await lib.receiveGoods(tenant, order.id, [{ sku: sku("PO"), quantity: 4 }]);
		assert.equal(receipt.purchaseOrderId, order.id);
		assert.equal((await lib.getOrder(tenant, order.id)).status, "partially-received");
		await lib.receiveGoods(tenant, order.id, [{ sku: sku("PO"), quantity: 6 }]);
		assert.equal((await lib.getOrder(tenant, order.id)).status, "received");
		const receipts = await lib.listReceipts(tenant, { purchaseOrderId: order.id }, 1, 20);
		assert.equal(receipts.items.length, 2);
		assert.ok(receipts.items[0]!.createdAt >= receipts.items[1]!.createdAt, "newest first");
		assert.equal((await lib.getReceipt(tenant, receipts.items[0]!.id)).id, receipts.items[0]!.id);
		const drafts = await lib.listDraftReceipts(tenant, {}, 1, 20);
		assert.ok(Array.isArray(drafts.items));
		const orders = await lib.listOrders(tenant, { supplierId: supplier.id }, 1, 20);
		assert.ok(orders.items.some((o) => o.id === order.id));

		const order2 = await lib.createOrder(tenant, {
			supplierId: supplier.id, warehouseId,
			lines: [{ sku: sku("PO"), quantity: 3, unitCost: 1000 }],
		});
		assert.equal((await lib.updateOrder(tenant, order2.id, { note: "urgent" } as any)).note, "urgent");
		assert.equal((await lib.cancelOrder(tenant, order2.id)).status, "cancelled");
		const order3 = await lib.createOrder(tenant, {
			supplierId: supplier.id, warehouseId,
			lines: [{ sku: sku("PO"), quantity: 1, unitCost: 1000 }],
		});
		assert.equal((await lib.deleteOrder(tenant, order3.id)).id, order3.id);
		await assert.rejects(() => lib.getOrder(tenant, order3.id), (e: any) => e.status === 404);
		await assert.rejects(
			() => lib.createOrder(tenant, {
				supplierId: supplier.id, warehouseId,
				lines: [{ sku: "'; DROP TABLE--", quantity: 1, unitCost: 1 }],
			}),
			(e: any) => e.status === 400,
		);
	});
});
