/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let lib: typeof import("../../../../frontend/src/lib/mer/commerce.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();

async function manualOrder() {
	const res = await api.request("POST", `/orgs/${tenant}/commerce-orders/orders`, {
		token: owner.token,
		body: {
			customer: { name: "Khách FE", phone: "0904445566" },
			address: {
				province: "Cần Thơ", district: "Ninh Kiều",
				ward: "Tân An", detail: "3 Hai Bà Trưng",
			},
			items: [{
				productId: "manual-item", sku: `FE-ORD-${suffix}-${randomUUID().slice(0, 6)}`,
				name: "FE order item", unitPriceVnd: 450_000, quantity: 1,
			}],
			paymentMethod: "cod",
		},
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/commerce.js");
});

describe("commerce-orders frontend-api", () => {
	test("list/get/dashboard/status/tracking/note/return/cancel mapping", async () => {
		const order = await manualOrder();
		const page = await lib.listOrders(tenant, { page: 1, pageSize: 10 });
		assert.ok(page.total >= 1);
		const got = await lib.getOrder(tenant, order.id);
		assert.equal(got.totals.grandTotalVnd, 450_000);
		const dashboard = await lib.ordersDashboard(tenant);
		assert.ok(dashboard.totalOrders >= 1);

		const confirmed = await lib.updateOrderStatus(tenant, order.id, "confirmed");
		assert.equal(confirmed.status, "confirmed");
		const tracked = await lib.updateOrderTracking(tenant, order.id, `FE-TRK-${suffix}`, "GHN");
		assert.equal(tracked.trackingCode, `FE-TRK-${suffix}`);
		const noted = await lib.addOrderNote(tenant, order.id, "Ghi chú FE", "admin");
		assert.ok(JSON.stringify(noted).includes("Ghi chú FE"));

		for (const status of ["processing", "shipped", "delivered"] as const) {
			await lib.updateOrderStatus(tenant, order.id, status);
		}
		const withReturn = await lib.createReturnRequest(
			tenant, order.id, "Hàng lỗi",
			[{ orderItemId: order.items[0].id, quantity: 1 }],
		);
		const returnId = withReturn.returnRequests[0]!.id;
		const decided = await lib.updateReturnRequest(tenant, order.id, returnId, "approved");
		assert.equal(decided.returnRequests[0]!.status, "approved");

		const second = await manualOrder();
		const cancelled = await lib.cancelOrder(tenant, second.id, "Khách huỷ");
		assert.equal(cancelled.status, "cancelled");

		await assert.rejects(
			() => lib.getOrder(tenant, randomUUID()),
			(e: any) => e.status === 404,
		);
	});
});
