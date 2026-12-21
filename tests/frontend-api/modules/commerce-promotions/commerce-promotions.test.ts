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

describe("commerce-promotions frontend-api", () => {
	test("generic CRUD + list + dashboard for coupons/promotions/flash-sales", async () => {
		const coupon = await lib.commerceCreate<any>(tenant, "commerce-promotions", "coupons", {
			code: `FE${suffix}`, name: "FE coupon", discountType: "percent",
			discountValue: 15, active: true,
		});
		assert.equal(coupon.code, `FE${suffix}`);
		const coupons = await lib.listCoupons(tenant);
		assert.ok(coupons.some((c) => c.id === coupon.id));
		const updatedCoupon = await lib.commerceUpdate<any>(
			tenant, "commerce-promotions", "coupons", coupon.id, { name: "FE coupon 2" },
		);
		assert.equal(updatedCoupon.name, "FE coupon 2");

		const promotion = await lib.commerceCreate<any>(tenant, "commerce-promotions", "promotions", {
			name: `FE promo ${suffix}`, kind: "percent", value: 5, active: true,
		});
		const promotions = await lib.listPromotions(tenant);
		assert.ok(promotions.some((p) => p.id === promotion.id));

		// Flash-sale scope must reference a real catalog product (picker validation).
		const catalogProduct = await api.request("POST", `/orgs/${tenant}/products`, {
			token: owner.token,
			body: {
				sku: `FE-FLASH-P-${suffix}`,
				name: "FE flash",
				storefront: { publishStatus: "published" },
			},
		});
		assert.equal(catalogProduct.status, 201, JSON.stringify(catalogProduct.body));
		const sale = await lib.commerceCreate<any>(tenant, "commerce-promotions", "flash-sales", {
			productId: catalogProduct.body.data.id, productName: "FE flash",
			salePriceVnd: 300_000, originalPriceVnd: 600_000, quantityLimit: 10, active: true,
		});
		const sales = await lib.listFlashSales(tenant);
		assert.ok(sales.some((s) => s.id === sale.id));

		const dashboard = await lib.promotionsDashboard(tenant);
		assert.ok(dashboard !== null && typeof dashboard === "object");

		await lib.commerceDelete(tenant, "commerce-promotions", "flash-sales", sale.id);
		await lib.commerceDelete(tenant, "commerce-promotions", "promotions", promotion.id);
		await assert.rejects(
			() => lib.commerceCreate(tenant, "commerce-promotions", "coupons", {
				code: `FE${suffix}`, name: "dup", discountType: "percent", discountValue: 1,
			}),
			(e: any) => e.status >= 400 && typeof e.code === "string",
		);
	});
});
