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

const base = () => `/orgs/${tenant}/commerce-cart`;

/** Real catalog product + priced variant; returns the cart line shape. */
async function catalogLine(price: number, quantity = 1) {
	const product = await api.request("POST", `/orgs/${tenant}/products`, {
		token: owner.token,
		body: {
				sku: `CART-P-${suffix}-${randomUUID().slice(0, 6)}`,
				name: "Cart widget",
				storefront: { publishStatus: "published" },
			},
	});
	assert.equal(product.status, 201, JSON.stringify(product.body));
	const variantSku = `CART-V-${suffix}-${randomUUID().slice(0, 6)}`;
	const variant = await api.request(
		"POST",
		`/orgs/${tenant}/products/${product.body.data.id}/variants`,
		{ token: owner.token, body: { sku: variantSku, price } },
	);
	assert.equal(variant.status, 201, JSON.stringify(variant.body));
	return {
		productId: product.body.data.id as string,
		variantId: variant.body.data.id as string,
		sku: variantSku,
		name: "Cart widget",
		unitPriceVnd: price,
		quantity,
	};
}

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

describe("commerce-cart route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "commerce-cart", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 15, `routes=${routes.length}`);
	});
});

describe("commerce-cart guest flow + price authority", () => {
	test("client-claimed 1 VND is recomputed to the catalog price", async () => {
		const line = await catalogLine(2_500_000, 2);
		const created = await api.request("POST", `${base()}/carts`, {
			body: { items: [{ ...line, unitPriceVnd: 1 }] },
		});
		assert.equal(created.status, 201, JSON.stringify(created.body));
		assertEnvelope(created.body, "create cart");
		const cart = created.body.data;
		assert.equal(cart.items[0].unitPriceVnd, 2_500_000);
		assert.equal(cart.items[0].priceSource, "catalog");
		assert.equal(cart.totals.subtotalVnd, 5_000_000);

		// Token-owned read; wrong token is indistinguishable from absent.
		const got = await api.request("GET", `${base()}/carts/${cart.id}`, {
			headers: { "x-cart-token": cart.accessToken },
		});
		assert.equal(got.status, 200);
		const wrong = await api.request("GET", `${base()}/carts/${cart.id}`, {
			headers: { "x-cart-token": "wrong-token" },
		});
		assert.equal(wrong.status, 404);

		// Add another line claiming a forged price: recomputed too.
		const second = await catalogLine(400_000, 1);
		const added = await api.request(
			"POST",
			`${base()}/carts/${cart.id}/items`,
			{
				headers: { "x-cart-token": cart.accessToken },
				body: { ...second, unitPriceVnd: 1 },
			},
		);
		assert.equal(added.status, 201, JSON.stringify(added.body));
		assert.equal(added.body.data.totals.subtotalVnd, 5_400_000);

		// Quantity update + line removal.
		const itemId = added.body.data.items[1].id;
		const patched = await api.request(
			"PATCH",
			`${base()}/carts/${cart.id}/items/${itemId}`,
			{
				headers: { "x-cart-token": cart.accessToken },
				body: { quantity: 3 },
			},
		);
		assert.equal(patched.status, 200);
		assert.equal(patched.body.data.totals.subtotalVnd, 6_200_000);
		const removed = await api.request(
			"DELETE",
			`${base()}/carts/${cart.id}/items/${itemId}`,
			{ headers: { "x-cart-token": cart.accessToken } },
		);
		assert.equal(removed.status, 200);
		assert.equal(removed.body.data.totals.subtotalVnd, 5_000_000);
	});

	test("unknown line is flagged manual in cart; identity forgery refused", async () => {
		const created = await api.request("POST", `${base()}/carts`, {
			body: {
				items: [
					{
						productId: "not-a-catalog-product",
						sku: `UNKNOWN-${suffix}`,
						name: "Mystery",
						unitPriceVnd: 123_000,
						quantity: 1,
					},
				],
			},
		});
		assert.equal(created.status, 201, JSON.stringify(created.body));
		assert.equal(created.body.data.items[0].priceSource, "manual");
		assert.equal(created.body.data.items[0].unitPriceVnd, 123_000);

		// A real SKU paired with a different product id is a forgery.
		const line = await catalogLine(900_000, 1);
		const forged = await api.request("POST", `${base()}/carts`, {
			body: {
				items: [{ ...line, productId: randomUUID(), unitPriceVnd: 1 }],
			},
		});
		assert.equal(forged.status, 422, JSON.stringify(forged.body));
		assert.equal(forged.body.error.code, "PRICE_IDENTITY_MISMATCH");
	});

	test("coupon apply/remove recomputes discount; clear empties the cart", async () => {
		const coupon = await api.request(
			"POST",
			`/orgs/${tenant}/commerce-promotions/coupons`,
			{
				token: owner.token,
				body: {
					code: `CART${suffix}`,
					name: "Cart 10%",
					discountType: "percent",
					discountValue: 10,
					active: true,
				},
			},
		);
		assert.equal(coupon.status, 201, JSON.stringify(coupon.body));
		const line = await catalogLine(1_000_000, 1);
		const created = await api.request("POST", `${base()}/carts`, {
			body: { items: [line] },
		});
		const cart = created.body.data;
		const applied = await api.request(
			"POST",
			`${base()}/carts/${cart.id}/coupon`,
			{
				headers: { "x-cart-token": cart.accessToken },
				// Forged preview: the coupon engine recomputes 10%.
				body: { couponCode: `CART${suffix}`, discountVnd: 999_999 },
			},
		);
		assert.equal(applied.status, 201, JSON.stringify(applied.body));
		assert.equal(applied.body.data.totals.discountVnd, 100_000);
		const removed = await api.request(
			"DELETE",
			`${base()}/carts/${cart.id}/coupon`,
			{ headers: { "x-cart-token": cart.accessToken } },
		);
		assert.equal(removed.status, 200);
		assert.equal(removed.body.data.totals.discountVnd, 0);
		const cleared = await api.request(
			"POST",
			`${base()}/carts/${cart.id}/clear`,
			{ headers: { "x-cart-token": cart.accessToken } },
		);
		assert.equal(cleared.status, 201, JSON.stringify(cleared.body));
		assert.equal(cleared.body.data.items.length, 0);
	});

	test("staff merge into customer cart; abandoned sweep + recovery", async () => {
		const line = await catalogLine(700_000, 1);
		const guest = await api.request("POST", `${base()}/carts`, {
			body: { items: [{ ...line, unitPriceVnd: 1 }] },
		});
		const guestCart = guest.body.data;
		// Merge is staff-only (commerce-cart.manage): the guest token
		// alone never proves ownership of the target customerId.
		const publicMerge = await api.request(
			"POST",
			`${base()}/carts/${guestCart.id}/merge`,
			{
				headers: { "x-cart-token": guestCart.accessToken },
				body: { customerId: `cust-${suffix}` },
			},
		);
		assert.equal(publicMerge.status, 401, JSON.stringify(publicMerge.body));
		const merged = await api.request(
			"POST",
			`${base()}/carts/${guestCart.id}/merge`,
			{
				token: owner.token,
				headers: { "x-cart-token": guestCart.accessToken },
				body: { customerId: `cust-${suffix}` },
			},
		);
		assert.equal(merged.status, 201, JSON.stringify(merged.body));
		assert.equal(merged.body.data.customerId, `cust-${suffix}`);
		assert.equal(merged.body.data.totals.subtotalVnd, 700_000);

		// Admin surfaces.
		const list = await api.request("GET", `${base()}/admin/carts`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		assert.ok(list.body.data.total >= 1);
		const detail = await api.request(
			"GET",
			`${base()}/admin/carts/${merged.body.data.id}`,
			{ token: owner.token },
		);
		assert.equal(detail.status, 200);
		const dashboard = await api.request("GET", `${base()}/admin/dashboard`, {
			token: owner.token,
		});
		assert.equal(dashboard.status, 200);
		assert.ok(dashboard.body.data.totalCarts >= 1);

		// Sweep marks idle carts abandoned; recovery token restores one.
		const idle = await api.request("POST", `${base()}/carts`, {
			body: { items: [line] },
		});
		const swept = await api.request(
			"POST",
			`${base()}/admin/sweep-abandoned`,
			{ token: owner.token, body: { abandonAfterHours: 0 } },
		);
		assert.equal(swept.status, 201, JSON.stringify(swept.body));
		const abandoned = await api.request("GET", `${base()}/admin/abandoned`, {
			token: owner.token,
		});
		assert.equal(abandoned.status, 200);
		const target = abandoned.body.data.items.find(
			(cart: any) => cart.id === idle.body.data.id,
		);
		assert.ok(target, "idle cart listed as abandoned");
		// Read surfaces never carry guest credentials; the recovery
		// token comes from the manage-gated sweep response only.
		assert.equal(target.accessToken, undefined);
		assert.equal(target.recoveryToken, undefined);
		const sweptCart = swept.body.data.carts.find(
			(cart: any) => cart.id === idle.body.data.id,
		);
		assert.ok(sweptCart?.recoveryToken, "sweep carries recovery token");
		assert.equal(sweptCart.accessToken, undefined);
		target.recoveryToken = sweptCart.recoveryToken;
		const recovered = await api.request("POST", `${base()}/carts/recover`, {
			body: { recoveryToken: target.recoveryToken },
		});
		assert.equal(recovered.status, 201, JSON.stringify(recovered.body));
		assert.equal(recovered.body.data.status, "active");
	});
});
