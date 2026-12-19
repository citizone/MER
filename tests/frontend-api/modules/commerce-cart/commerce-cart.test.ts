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

describe("commerce-cart frontend-api", () => {
	test("admin list/get/dashboard/sweep mapping over a real guest cart", async () => {
		// Guest cart via the public API (manual line: flagged, not priced).
		const created = await api.request("POST", `/orgs/${tenant}/commerce-cart/carts`, {
			body: {
				items: [{
					productId: "manual-item", sku: `FE-CART-${suffix}`, name: "FE item",
					unitPriceVnd: 250_000, quantity: 2,
				}],
			},
		});
		assert.equal(created.status, 201, JSON.stringify(created.body));
		const cartId = created.body.data.id;

		const page = await lib.listCarts(tenant, { page: 1, pageSize: 10 });
		assert.ok(page.total >= 1);
		assert.ok(page.items.some((cart) => cart.id === cartId));
		const got = await lib.getCart(tenant, cartId);
		assert.equal(got.totals.subtotalVnd, 500_000);
		const dashboard = await lib.cartDashboard(tenant);
		assert.ok(dashboard.totalCarts >= 1);

		const swept = await lib.sweepAbandonedCarts(tenant, 0);
		assert.ok(swept !== null && typeof swept === "object");
		const abandoned = await lib.listAbandonedCarts(tenant, { page: 1, pageSize: 10 });
		assert.ok(abandoned.items.some((cart) => cart.id === cartId));

		await assert.rejects(
			() => lib.getCart(tenant, randomUUID()),
			(e: any) => e.status === 404 && typeof e.code === "string",
		);
	});
});
