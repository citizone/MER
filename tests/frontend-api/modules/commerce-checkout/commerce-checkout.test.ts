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

describe("commerce-checkout frontend-api", () => {
	test("admin session list + dashboard over a server-priced session", async () => {
		// Real catalog product so the public checkout can price it.
		const product = await api.request("POST", `/orgs/${tenant}/products`, {
			token: owner.token,
			body: {
				sku: `FE-CO-P-${suffix}`,
				name: "FE checkout widget",
				storefront: { publishStatus: "published" },
			},
		});
		assert.equal(product.status, 201, JSON.stringify(product.body));
		const variant = await api.request(
			"POST",
			`/orgs/${tenant}/products/${product.body.data.id}/variants`,
			{ token: owner.token, body: { sku: `FE-CO-V-${suffix}`, price: 1_200_000 } },
		);
		assert.equal(variant.status, 201, JSON.stringify(variant.body));
		const session = await api.request("POST", `/orgs/${tenant}/commerce-checkout/sessions`, {
			body: {
				items: [{
					productId: product.body.data.id, variantId: variant.body.data.id,
					sku: `FE-CO-V-${suffix}`, name: "FE checkout widget",
					unitPriceVnd: 1, quantity: 1,
				}],
				customer: { name: "Khách FE", phone: "0901112233" },
				address: {
					province: "TP. Hồ Chí Minh", district: "Quận 3",
					ward: "Võ Thị Sáu", detail: "5 Nguyễn Đình Chiểu",
				},
				paymentMethod: "cod",
			},
		});
		assert.equal(session.status, 201, JSON.stringify(session.body));
		assert.equal(session.body.data.totals.grandTotalVnd, 1_200_000);

		const page = await lib.listCheckoutSessions(tenant, { page: 1, pageSize: 10 });
		assert.ok(page.total >= 1);
		assert.ok(page.items.some((s) => s.id === session.body.data.id));
		const dashboard = await lib.checkoutDashboard(tenant);
		assert.ok(dashboard.totalSessions >= 1);
	});
});
