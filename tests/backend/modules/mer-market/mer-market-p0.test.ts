import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";

/**
 * MARK3 E2E over HTTP: MER Ăn Vặt multi-dish cart -> kitchen lifecycle
 * -> customer tracking, delivery-zone fee (configured / free /
 * honestly unconfigured), MER Rao Vặt post -> pending -> approve ->
 * public + report + seller moderation, tenant isolation and
 * viewer (staff/customer without module permissions) denial.
 */

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let customer: TestActor;
let other: TestActor;
let base: string;
let classifiedsBase: string;
const siteKey = `mk-${randomUUID().slice(0, 8)}`;
const pub = `/public/mer-platform/${siteKey}`;

function req(
	method: string,
	path: string,
	body?: unknown,
	token?: string,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}

async function publishDish(
	slug: string,
	title: string,
	priceVnd: number,
	available = true,
): Promise<void> {
	const created = await req(
		"POST",
		`${base}/items`,
		{
			kind: "food-item",
			slug,
			locale: "vi",
			title,
			summary: title,
			body: title,
			data: { category: "an-vat", priceVnd, unit: "phần", available },
		},
		owner.token,
	);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const published = await req(
		"POST",
		`${base}/items/${created.body.data.id}/transition`,
		{ to: "published" },
		owner.token,
	);
	assert.equal(published.status, 201, JSON.stringify(published.body));
}

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	customer = await api.createActor(tenant, "customer");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/mer-platform`;
	classifiedsBase = `/orgs/${tenant}/classifieds`;
	const put = await req("PUT", `${base}/settings`, { siteKey }, owner.token);
	assert.equal(put.status, 200, JSON.stringify(put.body));
	const publish = await req("POST", `${base}/settings/publish`, {}, owner.token);
	assert.equal(publish.status, 201, JSON.stringify(publish.body));
	await publishDish("banh-trang-tron", "Bánh tráng trộn", 25000);
	await publishDish("tra-tac", "Trà tắc", 15000);
	await publishDish("mon-tam-het", "Món tạm hết", 30000, false);
});
after(async () => {
	await api.close();
});

test("delivery fee is honestly unconfigured before any zone exists", async () => {
	const zones = await req("GET", `${pub}/food/delivery-zones`);
	assert.equal(zones.status, 200, JSON.stringify(zones.body));
	assert.equal(zones.body.data.configured, false);
	assert.deepEqual(zones.body.data.zones, []);

	const quote = await req("POST", `${pub}/food/quote`, {
		lines: [
			{ slug: "banh-trang-tron", quantity: 2 },
			{ slug: "tra-tac", quantity: 1 },
		],
		deliveryArea: "Quận 1",
	});
	assert.equal(quote.status, 201, JSON.stringify(quote.body));
	assert.equal(quote.body.data.subtotalVnd, 65000);
	assert.equal(quote.body.data.feeStatus, "unconfigured");
	assert.equal(quote.body.data.deliveryFeeVnd, null);
	assert.equal(quote.body.data.totalVnd, null);
	assert.equal(quote.body.data.zoneConfigured, false);
});

test("cart validation collects every error and refuses client prices", async () => {
	const bad = await req("POST", `${pub}/food/orders`, {
		name: "A",
		phone: "123",
		address: "",
		lines: [
			{ slug: "banh-trang-tron", quantity: 1, priceVnd: 1000 },
			{ slug: "khong-co-mon-nay", quantity: 0 },
			{ slug: "mon-tam-het", quantity: 1 },
		],
	});
	assert.equal(bad.status, 400, JSON.stringify(bad.body));
	const fields = (bad.body.error.details.fields as { field: string }[]).map(
		(f) => f.field,
	);
	for (const expected of [
		"name",
		"phone",
		"address",
		"lines[0].priceVnd",
		"lines[1].slug",
		"lines[1].quantity",
		"lines[2].slug",
	]) {
		assert.ok(fields.includes(expected), `missing ${expected} in ${fields}`);
	}
});

test("food order: multi-dish -> kitchen -> delivering -> done + tracking", async () => {
	// Admin configures a real zone first.
	const zone = await req(
		"POST",
		`${base}/delivery-zones`,
		{
			code: "quan-1-3",
			name: "Quận 1 & Quận 3",
			areas: ["Quận 1", "Quận 3"],
			feeVnd: 20000,
			minOrderVnd: 50000,
			freeAboveVnd: 200000,
			active: true,
		},
		owner.token,
	);
	assert.equal(zone.status, 201, JSON.stringify(zone.body));

	const quote = await req("POST", `${pub}/food/quote`, {
		lines: [{ slug: "banh-trang-tron", quantity: 2 }],
		deliveryArea: "quan 1",
	});
	assert.equal(quote.body.data.feeStatus, "configured");
	assert.equal(quote.body.data.deliveryFeeVnd, 20000);
	assert.equal(quote.body.data.totalVnd, 70000);

	// Below the zone minimum is a clear validation error.
	const tooSmall = await req("POST", `${pub}/food/quote`, {
		lines: [{ slug: "tra-tac", quantity: 1 }],
		zoneCode: "quan-1-3",
	});
	assert.equal(tooSmall.status, 400, JSON.stringify(tooSmall.body));

	const placed = await req("POST", `${pub}/food/orders`, {
		name: "Khách Ăn Vặt",
		phone: "0901234567",
		address: "12 Lê Lợi",
		deliveryArea: "Quận 1",
		note: "Ít cay",
		lines: [
			{ slug: "banh-trang-tron", quantity: 2, note: "Không đậu phộng" },
			{ slug: "tra-tac", quantity: 2 },
		],
	});
	assert.equal(placed.status, 201, JSON.stringify(placed.body));
	assert.match(placed.body.data.code, /^AV-/);
	assert.equal(placed.body.data.status, "pending");
	assert.equal(placed.body.data.subtotalVnd, 80000);
	assert.equal(placed.body.data.totalVnd, 100000);
	const code = placed.body.data.code as string;

	// Tracking needs the right phone; wrong phone is a plain 404.
	const wrong = await req("POST", `${pub}/food/orders/track`, {
		code,
		phone: "0909999999",
	});
	assert.equal(wrong.status, 404);
	const tracked = await req("POST", `${pub}/food/orders/track`, {
		code,
		phone: "+84 901 234 567",
	});
	assert.equal(tracked.status, 201, JSON.stringify(tracked.body));
	assert.equal(tracked.body.data.status, "pending");
	assert.equal(JSON.stringify(tracked.body).includes(owner.tenantId), false);

	// Admin kitchen board + lifecycle, skipping a step is refused.
	const list = await req(
		"GET",
		`${base}/food-orders?search=${encodeURIComponent("khach an vat")}`,
		undefined,
		owner.token,
	);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	assert.equal(list.body.data.total, 1);
	const orderId = list.body.data.items[0].id as string;

	const skip = await req(
		"POST",
		`${base}/food-orders/${orderId}/transition`,
		{ to: "delivering" },
		owner.token,
	);
	assert.equal(skip.status, 409, JSON.stringify(skip.body));

	for (const to of ["confirmed", "preparing", "delivering", "done"]) {
		const moved = await req(
			"POST",
			`${base}/food-orders/${orderId}/transition`,
			{ to },
			owner.token,
		);
		assert.equal(moved.status, 201, `${to}: ${JSON.stringify(moved.body)}`);
		assert.equal(moved.body.data.status, to);
	}
	const done = await req("POST", `${pub}/food/orders/track`, {
		code,
		phone: "0901234567",
	});
	assert.equal(done.body.data.status, "done");
	assert.deepEqual(
		done.body.data.timeline.map((e: { status: string }) => e.status),
		["pending", "confirmed", "preparing", "delivering", "done"],
	);

	// Inbox submission was captured alongside the order.
	const inbox = await req(
		"GET",
		`${base}/submissions?pillar=market&search=${encodeURIComponent(code)}`,
		undefined,
		owner.token,
	);
	assert.ok(inbox.body.data.total >= 1, JSON.stringify(inbox.body));
});

test("unconfigured-area order: admin states the real fee at confirmation; cancel needs reason", async () => {
	const placed = await req("POST", `${pub}/food/orders`, {
		name: "Khách Xa",
		phone: "0912345678",
		address: "1 Đường Xa",
		deliveryArea: "Huyện Củ Chi",
		lines: [{ slug: "tra-tac", quantity: 4 }],
	});
	assert.equal(placed.status, 201, JSON.stringify(placed.body));
	assert.equal(placed.body.data.feeStatus, "unconfigured");
	assert.equal(placed.body.data.totalVnd, null);

	const list = await req(
		"GET",
		`${base}/food-orders?status=pending&search=${encodeURIComponent(placed.body.data.code)}`,
		undefined,
		owner.token,
	);
	const orderId = list.body.data.items[0].id as string;
	const confirmed = await req(
		"POST",
		`${base}/food-orders/${orderId}/transition`,
		{ to: "confirmed", deliveryFeeVnd: 45000, note: "Đã báo phí giao 45.000đ" },
		owner.token,
	);
	assert.equal(confirmed.status, 201, JSON.stringify(confirmed.body));
	assert.equal(confirmed.body.data.feeStatus, "configured");
	assert.equal(confirmed.body.data.totalVnd, 60000 + 45000);

	const noReason = await req(
		"POST",
		`${base}/food-orders/${orderId}/transition`,
		{ to: "cancelled" },
		owner.token,
	);
	assert.equal(noReason.status, 400, JSON.stringify(noReason.body));
	const cancelled = await req(
		"POST",
		`${base}/food-orders/${orderId}/transition`,
		{ to: "cancelled", reason: "Khách đổi ý" },
		owner.token,
	);
	assert.equal(cancelled.body.data.status, "cancelled");
	const tracked = await req("POST", `${pub}/food/orders/track`, {
		code: placed.body.data.code,
		phone: "0912345678",
	});
	assert.equal(tracked.body.data.cancelReason, "Khách đổi ý");
});

test("free delivery above the configured threshold", async () => {
	const quote = await req("POST", `${pub}/food/quote`, {
		lines: [{ slug: "banh-trang-tron", quantity: 8 }],
		zoneCode: "quan-1-3",
	});
	assert.equal(quote.body.data.feeStatus, "free");
	assert.equal(quote.body.data.deliveryFeeVnd, 0);
	assert.equal(quote.body.data.totalVnd, 200000);
});

test("rao vat: post -> pending (not public) -> approve -> public, search bỏ dấu, report, seller", async () => {
	const posted = await req("POST", `${pub}/classifieds/listings`, {
		name: "Người Bán Thật",
		phone: "0931234567",
		categoryCode: "dien-tu",
		title: "Điện thoại cũ còn tốt",
		description: "Máy dùng kỹ, pin tốt, gặp trực tiếp xem máy.",
		priceVnd: 2500000,
		province: "TP. Hồ Chí Minh",
	});
	assert.equal(posted.status, 201, JSON.stringify(posted.body));
	assert.equal(posted.body.data.status, "pending");
	const slug = posted.body.data.slug as string;
	const listingId = posted.body.data.id as string;

	// Pending is invisible on the public board + detail.
	const beforeApprove = await req(
		"GET",
		`${pub}/classifieds/listings?search=${encodeURIComponent("dien thoai cu")}`,
	);
	assert.equal(beforeApprove.body.data.total, 0);
	const detailBefore = await req("GET", `${pub}/classifieds/listings/${slug}`);
	assert.equal(detailBefore.status, 404);

	// Admin sees it pending (accent-insensitive admin search), approves.
	const adminList = await req(
		"GET",
		`${classifiedsBase}/listings?status=pending&search=${encodeURIComponent("dien thoai")}`,
		undefined,
		owner.token,
	);
	assert.equal(adminList.body.data.total, 1, JSON.stringify(adminList.body));
	const approved = await req(
		"POST",
		`${classifiedsBase}/listings/${listingId}/approve`,
		{},
		owner.token,
	);
	assert.equal(approved.status, 201, JSON.stringify(approved.body));
	assert.equal(approved.body.data.status, "approved");

	const afterApprove = await req(
		"GET",
		`${pub}/classifieds/listings?search=${encodeURIComponent("dien thoai cu")}`,
	);
	assert.equal(afterApprove.body.data.total, 1);
	const detail = await req("GET", `${pub}/classifieds/listings/${slug}`);
	assert.equal(detail.status, 200, JSON.stringify(detail.body));

	// Public report -> admin report list carries the listing title.
	const report = await req("POST", `${pub}/classifieds/listings/${slug}/report`, {
		reason: "Giá đăng khác giá khi liên hệ",
		phone: "0941234567",
	});
	assert.equal(report.status, 201, JSON.stringify(report.body));
	const reports = await req(
		"GET",
		`${classifiedsBase}/reports?status=open&search=${encodeURIComponent("dien thoai")}`,
		undefined,
		owner.token,
	);
	assert.equal(reports.body.data.total, 1, JSON.stringify(reports.body));
	assert.equal(reports.body.data.items[0].listingTitle, "Điện thoại cũ còn tốt");
	const resolved = await req(
		"POST",
		`${classifiedsBase}/reports/${reports.body.data.items[0].id}/resolve`,
		{ status: "resolved", note: "Đã nhắc người bán sửa giá" },
		owner.token,
	);
	assert.equal(resolved.body.data.status, "resolved");

	// Seller summary + block/unblock.
	const sellers = await req(
		"GET",
		`${classifiedsBase}/posters?search=${encodeURIComponent("nguoi ban that")}`,
		undefined,
		owner.token,
	);
	assert.equal(sellers.body.data.total, 1, JSON.stringify(sellers.body));
	assert.equal(sellers.body.data.items[0].approvedListings, 1);
	assert.equal(sellers.body.data.items[0].blocked, false);
	const posterId = sellers.body.data.items[0].posterId as string;

	// Admin edit of a public listing sends it back to pending.
	const edited = await req(
		"PATCH",
		`${classifiedsBase}/listings/${listingId}`,
		{ priceVnd: 2300000, title: "Điện thoại cũ còn tốt (giảm giá)" },
		owner.token,
	);
	assert.equal(edited.status, 200, JSON.stringify(edited.body));
	assert.equal(edited.body.data.status, "pending");
	assert.equal(edited.body.data.priceVnd, 2300000);
	const hiddenAgain = await req("GET", `${pub}/classifieds/listings/${slug}`);
	assert.equal(hiddenAgain.status, 404);

	// Reject requires a reason, then the seller can be locked.
	const rejectNoReason = await req(
		"POST",
		`${classifiedsBase}/listings/${listingId}/reject`,
		{},
		owner.token,
	);
	assert.equal(rejectNoReason.status, 400);
	const rejected = await req(
		"POST",
		`${classifiedsBase}/listings/${listingId}/reject`,
		{ reason: "Ảnh chưa rõ tình trạng máy" },
		owner.token,
	);
	assert.equal(rejected.body.data.status, "rejected");

	const blocked = await req(
		"POST",
		`${classifiedsBase}/posters/${encodeURIComponent(posterId)}/block`,
		{ reason: "Đăng giá sai nhiều lần" },
		owner.token,
	);
	assert.equal(blocked.body.data.blocked, true);
	const repost = await req("POST", `${pub}/classifieds/listings`, {
		name: "Người Bán Thật",
		phone: "0931234567",
		categoryCode: "dien-tu",
		title: "Tin mới sau khi bị khóa",
		description: "Mô tả đầy đủ cho tin mới này.",
		province: "TP. Hồ Chí Minh",
	});
	assert.notEqual(repost.status, 201, JSON.stringify(repost.body));
	const unblocked = await req(
		"POST",
		`${classifiedsBase}/posters/${encodeURIComponent(posterId)}/unblock`,
		{},
		owner.token,
	);
	assert.equal(unblocked.body.data.blocked, false);
});

test("cross-tenant and viewer denial on market admin surfaces", async () => {
	for (const path of [
		`${base}/food-orders`,
		`${base}/delivery-zones`,
		`${classifiedsBase}/listings`,
		`${classifiedsBase}/posters`,
		`${classifiedsBase}/reports`,
	]) {
		const anon = await req("GET", path);
		assert.equal(anon.status, 401, `${path} anon`);
		const staffRes = await req("GET", path, undefined, staff.token);
		assert.equal(staffRes.status, 403, `${path} staff`);
		const customerRes = await req("GET", path, undefined, customer.token);
		assert.equal(customerRes.status, 403, `${path} customer`);
		// Other tenant's owner addressing this tenant: tenant isolation.
		const cross = await req("GET", path, undefined, other.token);
		assert.equal(cross.status, 403, `${path} cross-tenant`);
	}
	// Other tenant sees none of this tenant's orders/zones/listings.
	const otherOrders = await req(
		"GET",
		`/orgs/${other.tenantId}/mer-platform/food-orders`,
		undefined,
		other.token,
	);
	assert.equal(otherOrders.body.data.total, 0);
	const otherZones = await req(
		"GET",
		`/orgs/${other.tenantId}/mer-platform/delivery-zones`,
		undefined,
		other.token,
	);
	assert.deepEqual(otherZones.body.data, []);
	const otherSellers = await req(
		"GET",
		`/orgs/${other.tenantId}/classifieds/posters`,
		undefined,
		other.token,
	);
	assert.equal(otherSellers.body.data.total, 0);
});

test("seed classifieds/CMS commerce never reach public list, detail or sitemap", async () => {
	const category = await req(
		"POST",
		`${classifiedsBase}/categories`,
		{ code: "seed-ext-dien-tu", name: "Seed điện tử", attributes: [] },
		owner.token,
	);
	assert.equal(category.status, 201, JSON.stringify(category.body));
	const created = await req(
		"POST",
		`${classifiedsBase}/listings`,
		{
			categoryCode: "seed-ext-dien-tu",
			title: "Tin đăng seed approved",
			description: "Fixture",
			priceVnd: 5_212_696,
			province: "TP. Hồ Chí Minh",
			images: [],
			attributes: {},
			posterId: "seed-poster",
			posterPhone: "0901234567",
		},
		owner.token,
	);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const approved = await req(
		"POST",
		`${classifiedsBase}/listings/${created.body.data.id}/approve`,
		{},
		owner.token,
	);
	assert.equal(approved.body.data.status, "approved");
	// Admin still sees it; public surfaces must not.
	const adminList = await req(
		"GET",
		`${classifiedsBase}/listings?status=approved&search=seed`,
		undefined,
		owner.token,
	);
	assert.ok(adminList.body.data.total >= 1);
	const publicList = await req("GET", `${pub}/classifieds/listings?search=seed`);
	assert.equal(publicList.body.data.total, 0, JSON.stringify(publicList.body));
	const slug = approved.body.data.slug ?? created.body.data.slug;
	if (slug) {
		const detail = await req("GET", `${pub}/classifieds/listings/${slug}`);
		assert.equal(detail.status, 404);
	}
	const categories = await req("GET", `${pub}/classifieds/categories`);
	assert.ok(
		!JSON.stringify(categories.body).includes("seed-ext"),
		"seed category leaked",
	);
	const sitemap = await req("GET", `${pub}/sitemap-slugs`);
	assert.ok(
		!JSON.stringify(sitemap.body).includes("seed"),
		`seed slug in sitemap: ${JSON.stringify(sitemap.body).slice(0, 300)}`,
	);
});
