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
 * P0-3MANG HTTP contract: MER Tech public catalog, Rao Vặt
 * classifieds board/posting/report, submission -> CRM lead admin
 * surface, sanitized order tracking and dynamic sitemap slugs —
 * all scoped by the published site key, never a client org id.
 */

let api: TestApi;
let owner: TestActor;
let base: string;
const siteKey = `p0-${randomUUID().slice(0, 8)}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	base = `/orgs/${tenant}`;
	const put = await api.request("PUT", `${base}/mer-platform/settings`, {
		token: owner.token,
		body: { siteKey },
	});
	assert.equal(put.status, 200, JSON.stringify(put.body));
	const publish = await api.request(
		"POST",
		`${base}/mer-platform/settings/publish`,
		{ token: owner.token, body: {} },
	);
	assert.equal(publish.status, 201, JSON.stringify(publish.body));
});
after(async () => {
	await api.close();
});

function req(
	method: string,
	path: string,
	body?: unknown,
	token?: string,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}

test("public catalog list/detail by slug, draft hidden, validation", async () => {
	const created = await req(
		"POST",
		`${base}/products`,
		{
			sku: "P0-DT-1",
			name: "Điện thoại P0 kiểm tra",
			brandName: "MER",
			storefront: { publishStatus: "published", categoryIds: ["dien-thoai"] },
		},
		owner.token,
	);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const productId = created.body.data.id as string;
	const slug = created.body.data.slug as string;
	const variant = await req(
		"POST",
		`${base}/products/${productId}/variants`,
		{ sku: "P0-DT-1-A", price: 4_500_000, compareAtPrice: 5_000_000 },
		owner.token,
	);
	assert.equal(variant.status, 201, JSON.stringify(variant.body));

	const list = await req(
		"GET",
		`/public/mer-platform/${siteKey}/catalog/products?q=dien+thoai+p0`,
	);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	assert.equal(list.body.data.total, 1);
	assert.equal(list.body.data.items[0].priceVnd, 4_500_000);
	assert.equal(JSON.stringify(list.body).includes(owner.tenantId), false);

	const detail = await req(
		"GET",
		`/public/mer-platform/${siteKey}/catalog/products/${slug}`,
	);
	assert.equal(detail.status, 200, JSON.stringify(detail.body));
	assert.equal(detail.body.data.variants.length, 1);

	const missing = await req(
		"GET",
		`/public/mer-platform/${siteKey}/catalog/products/khong-co`,
	);
	assert.equal(missing.status, 404);
	const badSort = await req(
		"GET",
		`/public/mer-platform/${siteKey}/catalog/products?sort=bogus`,
	);
	assert.ok(badSort.status >= 400 && badSort.status < 500);
	const wrongSite = await req(
		"GET",
		`/public/mer-platform/wrong-key/catalog/products`,
	);
	assert.equal(wrongSite.status, 404);
});

test("classifieds board: post pending, approve, list/detail/report", async () => {
	const categories = await req(
		"GET",
		`/public/mer-platform/${siteKey}/classifieds/categories`,
	);
	assert.equal(categories.status, 200, JSON.stringify(categories.body));
	assert.ok(
		categories.body.data.some(
			(row: { code: string }) => row.code === "dien-tu",
		),
	);

	const posted = await req(
		"POST",
		`/public/mer-platform/${siteKey}/classifieds/listings`,
		{
			title: "Bán laptop P0 còn bảo hành",
			categoryCode: "dien-tu",
			priceVnd: 8_000_000,
			province: "Quận 7, TP. Hồ Chí Minh",
			description: "Máy đẹp, pin tốt, xem hàng trực tiếp tại quận 7.",
			name: "Người Đăng P0",
			phone: "0912345678",
		},
	);
	assert.equal(posted.status, 201, JSON.stringify(posted.body));
	assert.equal(posted.body.data.status, "pending");
	const listingId = posted.body.data.id as string;
	const slug = posted.body.data.slug as string;

	const beforeApprove = await req(
		"GET",
		`/public/mer-platform/${siteKey}/classifieds/listings`,
	);
	assert.equal(beforeApprove.body.data.total, 0);
	const hiddenDetail = await req(
		"GET",
		`/public/mer-platform/${siteKey}/classifieds/listings/${slug}`,
	);
	assert.equal(hiddenDetail.status, 404);

	const approve = await req(
		"POST",
		`${base}/classifieds/listings/${listingId}/approve`,
		{},
		owner.token,
	);
	assert.equal(approve.status, 201, JSON.stringify(approve.body));

	const board = await req(
		"GET",
		`/public/mer-platform/${siteKey}/classifieds/listings?search=laptop+p0`,
	);
	assert.equal(board.status, 200, JSON.stringify(board.body));
	assert.equal(board.body.data.total, 1);
	const detail = await req(
		"GET",
		`/public/mer-platform/${siteKey}/classifieds/listings/${slug}`,
	);
	assert.equal(detail.status, 200, JSON.stringify(detail.body));
	assert.equal(detail.body.data.posterPhone, "0912345678");
	assert.equal(JSON.stringify(detail.body).includes("posterId"), false);

	const report = await req(
		"POST",
		`/public/mer-platform/${siteKey}/classifieds/listings/${slug}/report`,
		{
			reason: "Giá đăng khác giá khi liên hệ thực tế",
			reporterPhone: "0909999999",
		},
	);
	assert.equal(report.status, 201, JSON.stringify(report.body));
	const duplicate = await req(
		"POST",
		`/public/mer-platform/${siteKey}/classifieds/listings/${slug}/report`,
		{
			reason: "Báo cáo trùng cùng một người",
			reporterPhone: "0909999999",
		},
	);
	assert.ok(duplicate.status >= 400 && duplicate.status < 500);
});

test("submission creates CRM lead visible + updatable in admin", async () => {
	const submitted = await req(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		{
			kind: "order",
			name: "Khách P0",
			phone: "0901234567",
			subject: "Đặt hàng MER Tech P0",
			message: "Cần mua điện thoại P0",
			sourcePath: "/mer-tech",
			payload: { pillar: "mer-tech" },
		},
	);
	assert.equal(submitted.status, 201, JSON.stringify(submitted.body));
	assert.equal(submitted.body.data.pillar, "tech");
	assert.ok(submitted.body.data.crmLeadId);

	const leads = await req(
		"GET",
		`${base}/customers/leads?pillar=tech&search=khach+p0`,
		undefined,
		owner.token,
	);
	assert.equal(leads.status, 200, JSON.stringify(leads.body));
	assert.ok(leads.body.data.total >= 1);
	const leadId = submitted.body.data.crmLeadId as string;

	const detail = await req(
		"GET",
		`${base}/customers/leads/${leadId}`,
		undefined,
		owner.token,
	);
	assert.equal(detail.status, 200, JSON.stringify(detail.body));
	assert.equal(detail.body.data.pillar, "tech");

	const updated = await req(
		"PATCH",
		`${base}/customers/leads/${leadId}`,
		{ status: "contacted", note: "Đã gọi xác nhận" },
		owner.token,
	);
	assert.equal(updated.status, 200, JSON.stringify(updated.body));
	assert.equal(updated.body.data.status, "contacted");

	const anonymous = await req("GET", `${base}/customers/leads`);
	assert.equal(anonymous.status, 401);
});

test("order track + sitemap slugs public surfaces", async () => {
	const track = await req(
		"POST",
		`/public/mer-platform/${siteKey}/orders/track`,
		{ code: "KHONG-CO", phone: "0901234567" },
	);
	assert.equal(track.status, 404);
	const badTrack = await req(
		"POST",
		`/public/mer-platform/${siteKey}/orders/track`,
		{ code: "", phone: "x" },
	);
	assert.equal(badTrack.status, 404);

	const slugs = await req(
		"GET",
		`/public/mer-platform/${siteKey}/sitemap-slugs`,
	);
	assert.equal(slugs.status, 200, JSON.stringify(slugs.body));
	assert.ok(Array.isArray(slugs.body.data.tech));
	assert.ok(slugs.body.data.tech.length >= 1);
	assert.ok(Array.isArray(slugs.body.data.classified));
	assert.ok(slugs.body.data.classified.length >= 1);
	assert.ok(Array.isArray(slugs.body.data.food));
	assert.ok(Array.isArray(slugs.body.data.articles));
});
