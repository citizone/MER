import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();

const base = () => `/orgs/${tenant}/commerce-promotions`;

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

describe("commerce-promotions route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "commerce-promotions", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 22, `routes=${routes.length}`);
	});
});

describe("commerce-promotions coupons, promotions, flash sales", () => {
	test("coupon CRUD + validate + redeem once + redemptions", async () => {
		const code = `PROMO${suffix}`;
		const created = await api.request("POST", `${base()}/coupons`, {
			token: owner.token,
			body: {
				code,
				name: "Giảm 10%",
				discountType: "percent",
				discountValue: 10,
				usageLimit: 5,
				active: true,
			},
		});
		assert.equal(created.status, 201, JSON.stringify(created.body));
		assertEnvelope(created.body, "create coupon");
		const coupon = created.body.data;

		const list = await api.request("GET", `${base()}/coupons`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		const got = await api.request("GET", `${base()}/coupons/${coupon.id}`, {
			token: owner.token,
		});
		assert.equal(got.status, 200);
		const patched = await api.request(
			"PATCH",
			`${base()}/coupons/${coupon.id}`,
			{ token: owner.token, body: { name: "Giảm 10% (sửa)" } },
		);
		assert.equal(patched.status, 200);

		const validated = await api.request("POST", `${base()}/coupons/validate`, {
			token: owner.token,
			body: { code, subtotalVnd: 2_000_000 },
		});
		assert.equal(validated.status, 201, JSON.stringify(validated.body));
		assert.equal(validated.body.data.discountVnd, 200_000);

		const orderId = randomUUID();
		const redeemed = await api.request("POST", `${base()}/coupons/redeem`, {
			token: owner.token,
			body: { code, orderId, subtotalVnd: 2_000_000, customerKey: `cust-${suffix}` },
		});
		assert.equal(redeemed.status, 201, JSON.stringify(redeemed.body));
		const replay = await api.request("POST", `${base()}/coupons/redeem`, {
			token: owner.token,
			body: { code, orderId, subtotalVnd: 2_000_000, customerKey: `cust-${suffix}` },
		});
		assert.equal(replay.status, 201);
		assert.equal(replay.body.data.alreadyRedeemed, true);
		const redemptions = await api.request(
			"GET",
			`${base()}/coupons/redemptions`,
			{ token: owner.token },
		);
		assert.equal(redemptions.status, 200);
		assert.ok(JSON.stringify(redemptions.body.data).includes(orderId));

		const deleted = await api.request(
			"DELETE",
			`${base()}/coupons/${coupon.id}`,
			{ token: owner.token },
		);
		assert.ok(deleted.status === 200 || deleted.status === 409);
	});

	test("automatic promotion CRUD + evaluate", async () => {
		const created = await api.request("POST", `${base()}/promotions`, {
			token: owner.token,
			body: {
				name: `Giảm 5% ${suffix}`,
				kind: "percent",
				value: 5,
				minSubtotalVnd: 1_000_000,
				active: true,
			},
		});
		assert.equal(created.status, 201, JSON.stringify(created.body));
		const promotion = created.body.data;
		const list = await api.request("GET", `${base()}/promotions`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		const got = await api.request(
			"GET",
			`${base()}/promotions/${promotion.id}`,
			{ token: owner.token },
		);
		assert.equal(got.status, 200);
		const patched = await api.request(
			"PATCH",
			`${base()}/promotions/${promotion.id}`,
			{ token: owner.token, body: { value: 6 } },
		);
		assert.equal(patched.status, 200);
		const evaluated = await api.request(
			"POST",
			`${base()}/promotions/evaluate`,
			{ token: owner.token, body: { subtotalVnd: 2_000_000 } },
		);
		assert.equal(evaluated.status, 201, JSON.stringify(evaluated.body));
		assert.ok(evaluated.body.data.bestDiscountVnd > 0);
		const deleted = await api.request(
			"DELETE",
			`${base()}/promotions/${promotion.id}`,
			{ token: owner.token },
		);
		assert.equal(deleted.status, 200);
	});

	test("flash sale CRUD + claim/release + dashboard", async () => {
		// Platform P0: flash-sale product must exist in the real catalog.
		const productCreated = await api.request(
			"POST",
			`/orgs/${tenant}/products`,
			{
				token: owner.token,
				body: { sku: `FLASH-${suffix}`, name: "Flash widget" },
			},
		);
		assert.equal(
			productCreated.status,
			201,
			JSON.stringify(productCreated.body),
		);
		const created = await api.request("POST", `${base()}/flash-sales`, {
			token: owner.token,
			body: {
				productId: productCreated.body.data.id,
				productName: "Flash widget",
				salePriceVnd: 500_000,
				originalPriceVnd: 1_000_000,
				quantityLimit: 3,
				active: true,
			},
		});
		assert.equal(created.status, 201, JSON.stringify(created.body));
		const sale = created.body.data;
		const list = await api.request("GET", `${base()}/flash-sales`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		const got = await api.request("GET", `${base()}/flash-sales/${sale.id}`, {
			token: owner.token,
		});
		assert.equal(got.status, 200);
		const patched = await api.request(
			"PATCH",
			`${base()}/flash-sales/${sale.id}`,
			{ token: owner.token, body: { quantityLimit: 4 } },
		);
		assert.equal(patched.status, 200);

		const orderId = randomUUID();
		const claimed = await api.request(
			"POST",
			`${base()}/flash-sales/${sale.id}/claim`,
			{ token: owner.token, body: { orderId, quantity: 2 } },
		);
		assert.equal(claimed.status, 201, JSON.stringify(claimed.body));
		assert.equal(claimed.body.data.flashSale.soldCount, 2);
		const released = await api.request(
			"POST",
			`${base()}/flash-sales/${sale.id}/release`,
			{ token: owner.token, body: { orderId } },
		);
		assert.equal(released.status, 201, JSON.stringify(released.body));
		assert.equal(released.body.data.flashSale.soldCount, 0);

		const dashboard = await api.request("GET", `${base()}/dashboard`, {
			token: owner.token,
		});
		assert.equal(dashboard.status, 200);
		const deleted = await api.request(
			"DELETE",
			`${base()}/flash-sales/${sale.id}`,
			{ token: owner.token },
		);
		assert.equal(deleted.status, 200);
	});
});
