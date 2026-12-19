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
const productId = `fe-review-product-${suffix}`;
const customerKey = `fe-cust-${suffix}`;

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/commerce.js");
});

describe("commerce-reviews frontend-api", () => {
	test("review create/list/moderate/reply, wishlist + compare lists, dashboard", async () => {
		const review = await lib.commerceCreate<any>(tenant, "commerce-reviews", "reviews", {
			productId, customerKey, customerName: "Khách FE", rating: 4,
			title: "Ổn", body: "Đáng tiền.",
		});
		assert.equal(review.status, "pending");
		const listed = await lib.listReviews(tenant, { productId } as any);
		const items = Array.isArray(listed) ? listed : listed.items;
		assert.ok(items.some((r: any) => r.id === review.id));

		const moderated = await lib.moderateReview(tenant, review.id, "approved");
		assert.equal(moderated.status, "approved");
		const replied = await lib.replyReview(tenant, review.id, "Cảm ơn bạn!");
		assert.ok(JSON.stringify(replied).includes("Cảm ơn bạn!"));

		await lib.commerceCreate(tenant, "commerce-reviews", "wishlist", {
			customerKey, productId, productName: "Widget FE",
		});
		const wishlist = await lib.listWishlist(tenant, customerKey);
		assert.ok(JSON.stringify(wishlist).includes(productId));
		await lib.commerceCreate(tenant, "commerce-reviews", "compare", {
			customerKey, productId, productName: "Widget FE",
		});
		const compare = await lib.listCompare(tenant, customerKey);
		assert.ok(JSON.stringify(compare).includes(productId));

		const dashboard = await lib.reviewsDashboard(tenant);
		assert.ok(dashboard !== null && typeof dashboard === "object");
		await lib.commerceDelete(tenant, "commerce-reviews", "reviews", review.id);
	});
});
