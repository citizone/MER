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

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/commerce.js");
});

describe("commerce-transactions frontend-api", () => {
	test("COD collection, refund, status, reconcile, lists, dashboard", async () => {
		const order = await api.request("POST", `/orgs/${tenant}/commerce-orders/orders`, {
			token: owner.token,
			body: {
				customer: { name: "Khách FE", phone: "0907778899" },
				address: {
					province: "Hải Phòng", district: "Ngô Quyền",
					ward: "Máy Tơ", detail: "7 Lạch Tray",
				},
				items: [{
					productId: "manual-item", sku: `FE-TXN-${suffix}`,
					name: "FE txn item", unitPriceVnd: 900_000, quantity: 1,
				}],
				paymentMethod: "cod",
			},
		});
		assert.equal(order.status, 201, JSON.stringify(order.body));
		const orderId = order.body.data.id;

		const collected = await lib.recordCodCollection(tenant, orderId, 900_000);
		assert.equal(collected.amountVnd, 900_000);
		const refunded = await lib.refundOrder(tenant, orderId, {
			amountVnd: 100_000, method: "cod", note: "Hoàn FE",
		});
		assert.equal(refunded.amountVnd, 100_000);

		const page = await lib.listTransactions(tenant, { page: 1, pageSize: 10 });
		assert.ok(page.total >= 2);
		const byOrder = await lib.listOrderTransactions(tenant, orderId);
		assert.ok(JSON.stringify(byOrder).includes(collected.id));

		const reconciled = await lib.reconcileTransaction(tenant, collected.id, true, "Khớp");
		assert.ok(reconciled !== null && typeof reconciled === "object");
		const dashboard = await lib.transactionsDashboard(tenant);
		assert.ok(dashboard !== null && typeof dashboard === "object");

		await assert.rejects(
			() => lib.refundOrder(tenant, orderId, { amountVnd: 900_000, method: "cod" }),
			(e: any) => e.status >= 400 && typeof e.code === "string",
		);
	});
});
