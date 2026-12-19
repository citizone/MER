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
const productId = `review-product-${suffix}`;
const customerKey = `cust-${suffix}`;

const base = () => `/orgs/${tenant}/commerce-reviews`;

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

describe("commerce-reviews route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "commerce-reviews", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 17, `routes=${routes.length}`);
	});
});

describe("commerce-reviews reviews, wishlist, compare", () => {
	test("review lifecycle: create pending, moderate, reply, summary, delete", async () => {
		const created = await api.request("POST", `${base()}/reviews`, {
			token: owner.token,
			body: {
				productId,
				customerKey,
				customerName: "Khách A",
				rating: 5,
				title: "Rất tốt",
				body: "Dùng ổn, giao nhanh.",
			},
		});
		assert.equal(created.status, 201, JSON.stringify(created.body));
		assertEnvelope(created.body, "create review");
		const review = created.body.data;
		assert.equal(review.status, "pending");

		const list = await api.request(
			"GET",
			`${base()}/reviews?productId=${productId}`,
			{ token: owner.token },
		);
		assert.equal(list.status, 200);
		const got = await api.request("GET", `${base()}/reviews/${review.id}`, {
			token: owner.token,
		});
		assert.equal(got.status, 200);
		const patched = await api.request(
			"PATCH",
			`${base()}/reviews/${review.id}`,
			{ token: owner.token, body: { title: "Rất tốt (sửa)" } },
		);
		assert.equal(patched.status, 200, JSON.stringify(patched.body));

		const moderated = await api.request(
			"POST",
			`${base()}/reviews/${review.id}/moderate`,
			{ token: owner.token, body: { status: "approved" } },
		);
		assert.equal(moderated.status, 201, JSON.stringify(moderated.body));
		assert.equal(moderated.body.data.status, "approved");
		const replied = await api.request(
			"POST",
			`${base()}/reviews/${review.id}/reply`,
			{ token: owner.token, body: { reply: "Cảm ơn bạn đã ủng hộ MER!" } },
		);
		assert.equal(replied.status, 201, JSON.stringify(replied.body));

		const summary = await api.request(
			"GET",
			`${base()}/products/${productId}/summary`,
			{ token: owner.token },
		);
		assert.equal(summary.status, 200, JSON.stringify(summary.body));
		assert.equal(summary.body.data.averageRating, 5);

		const dashboard = await api.request("GET", `${base()}/dashboard`, {
			token: owner.token,
		});
		assert.equal(dashboard.status, 200);
		const deleted = await api.request(
			"DELETE",
			`${base()}/reviews/${review.id}`,
			{ token: owner.token },
		);
		assert.equal(deleted.status, 200);
	});

	test("wishlist add/list/move-to-cart/remove and compare add/list/clear", async () => {
		const added = await api.request("POST", `${base()}/wishlist`, {
			token: owner.token,
			body: { customerKey, productId, productName: "Widget", priceVnd: 100_000 },
		});
		assert.equal(added.status, 201, JSON.stringify(added.body));
		const wishlist = await api.request(
			"GET",
			`${base()}/wishlist?customerKey=${customerKey}`,
			{ token: owner.token },
		);
		assert.equal(wishlist.status, 200);
		assert.ok(JSON.stringify(wishlist.body.data).includes(productId));

		const moved = await api.request("POST", `${base()}/wishlist/move-to-cart`, {
			token: owner.token,
			body: { customerKey, productIds: [productId] },
		});
		assert.equal(moved.status, 201, JSON.stringify(moved.body));

		// move-to-cart removed it; add again to exercise DELETE.
		await api.request("POST", `${base()}/wishlist`, {
			token: owner.token,
			body: { customerKey, productId, productName: "Widget" },
		});
		const removed = await api.request(
			"DELETE",
			`${base()}/wishlist?customerKey=${customerKey}&productId=${productId}`,
			{ token: owner.token },
		);
		assert.ok([200, 201].includes(removed.status), JSON.stringify(removed.body));

		const compared = await api.request("POST", `${base()}/compare`, {
			token: owner.token,
			body: { customerKey, productId, productName: "Widget" },
		});
		assert.equal(compared.status, 201, JSON.stringify(compared.body));
		const compareList = await api.request(
			"GET",
			`${base()}/compare?customerKey=${customerKey}`,
			{ token: owner.token },
		);
		assert.equal(compareList.status, 200);
		const removedCompare = await api.request(
			"DELETE",
			`${base()}/compare?customerKey=${customerKey}&productId=${productId}`,
			{ token: owner.token },
		);
		assert.ok(
			[200, 201].includes(removedCompare.status),
			JSON.stringify(removedCompare.body),
		);
		const cleared = await api.request("POST", `${base()}/compare/clear`, {
			token: owner.token,
			body: { customerKey },
		});
		assert.equal(cleared.status, 201, JSON.stringify(cleared.body));
	});
});
