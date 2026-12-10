import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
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
let biz: TestActor;
const base = (a: TestActor) => `/orgs/${a.tenantId}/classifieds`;
const req = (a: TestActor, method: string, path: string, body?: unknown) =>
	api.request(method, `${base(a)}${path}`, { token: a.token, body });

const categoryBody = {
	code: "xe-may",
	name: "Xe máy",
	attributes: [
		{
			key: "hang",
			label: "Hãng xe",
			type: "select",
			required: true,
			options: ["honda", "yamaha", "khac"],
		},
		{ key: "nam-san-xuat", label: "Năm sản xuất", type: "number", required: true },
		{ key: "con-bao-hanh", label: "Còn bảo hành", type: "boolean", required: false },
	],
};
const listingBody = (over: Record<string, unknown> = {}) => ({
	categoryCode: "xe-may",
	title: "Bán Honda Wave 2022 chính chủ",
	description: "Xe đi ít, máy êm, giấy tờ đầy đủ.",
	priceVnd: 18_500_000,
	province: "Hà Nội",
	images: ["https://cdn.example.vn/xe/wave-1.jpg"],
	attributes: { hang: "honda", "nam-san-xuat": 2022, "con-bao-hanh": true },
	posterId: "poster-1",
	posterPhone: "0901 234 567",
	...over,
});

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	staff = await api.createActor(owner.tenantId, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	biz = await api.createActor(api.newTenant(), "owner");
});

test("route matrix: every classifieds route", async () => {
	const routes = await runRouteMatrix(api, "classifieds", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 18);
});

test("categories: attribute schema, duplicate, all-field validation", async () => {
	const created = await req(biz, "POST", "/categories", categoryBody);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assertEnvelope(created.body, "category");
	assert.equal(created.body.data.attributes.length, 3);
	const child = await req(biz, "POST", "/categories", {
		code: "xe-so",
		name: "Xe số",
		parentCode: "xe-may",
	});
	assert.equal(child.body.data.parentCode, "xe-may");
	assert.deepEqual(
		(await req(biz, "GET", "/categories")).body.data.map((c: any) => c.code),
		["xe-may", "xe-so"],
	);
	assert.equal((await req(biz, "GET", "/categories/xe-may")).body.data.name, "Xe máy");
	const dup = await req(biz, "POST", "/categories", categoryBody);
	assert.equal(dup.status, 409);
	assert.equal(dup.body.error.code, "CATEGORY_EXISTS");
	const bad = await req(biz, "POST", "/categories", {
		code: "Danh Mục Sai",
		name: "",
		parentCode: "cha-khong-ton-tai",
		attributes: [
			{ key: "1sai", label: "", type: "date", required: "co" },
			{ key: "hang", label: "Hãng", type: "select", required: true },
		],
	});
	assert.equal(bad.status, 400);
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const f of ["code", "name", "parentCode", "attributes[0].key", "attributes[1].options"]) {
		assert.ok(fields.includes(f), `missing ${f}: ${fields}`);
	}
	const missing = await req(biz, "GET", "/categories/khong-co");
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "CATEGORY_NOT_FOUND");
});

test("listings: validation, moderation lifecycle, hide/show/renew/refresh guard", async () => {
	const created = await req(biz, "POST", "/listings", {
		...listingBody(),
		actorId: "spoofed-actor",
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const listing = created.body.data;
	assert.equal(listing.status, "pending");
	assert.equal(listing.posterPhone, "0901234567");

	const bad = await req(
		biz,
		"POST",
		"/listings",
		listingBody({
			title: "Tin sai dữ liệu",
			priceVnd: -5,
			province: "",
			images: ["khong-phai-url"],
			posterPhone: "12345",
			attributes: { hang: "ducati", "nam-san-xuat": "hai-nghin", la: 1 },
		}),
	);
	assert.equal(bad.status, 400);
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const f of ["priceVnd", "province", "images[0]", "posterPhone", "attributes.hang", "attributes.la"]) {
		assert.ok(fields.includes(f), `missing ${f}`);
	}
	// Duplicate (same poster/title/price) conflicts.
	const dup = await req(
		biz,
		"POST",
		"/listings",
		listingBody({ title: "ban honda wave 2022 chinh chu!!!" }),
	);
	assert.equal(dup.status, 409);
	assert.equal(dup.body.error.code, "DUPLICATE_LISTING");

	// Reject needs a reason; rejected cannot be approved.
	const toReject = await req(
		biz,
		"POST",
		"/listings",
		listingBody({ title: "Tin sẽ bị từ chối", priceVnd: 1_000_000 }),
	);
	const rid = toReject.body.data.id;
	assert.equal((await req(biz, "POST", `/listings/${rid}/reject`, {})).status, 400);
	const rejected = await req(biz, "POST", `/listings/${rid}/reject`, {
		reason: "Ảnh không rõ",
	});
	assert.equal(rejected.body.data.status, "rejected");
	const approveRejected = await req(biz, "POST", `/listings/${rid}/approve`, {});
	assert.ok(approveRejected.status >= 400 && approveRejected.status < 500);
	assert.equal(approveRejected.body.error.code, "INVALID_TRANSITION");

	const approved = await req(biz, "POST", `/listings/${listing.id}/approve`, {
		actorId: "spoofed-actor",
	});
	assert.equal(approved.body.data.status, "approved");
	// Actor spoofing: approver is the session account.
	assert.equal(approved.body.data.approvedBy, biz.accountId);
	assert.ok(approved.body.data.expiresAt > Date.now());

	// Refresh right after approval is rate-limited (once/24h).
	const refresh = await req(biz, "POST", `/listings/${listing.id}/refresh`, {});
	assert.equal(refresh.status, 429);
	assert.equal(refresh.body.error.code, "LISTING_REFRESH_TOO_SOON");

	assert.equal((await req(biz, "POST", `/listings/${listing.id}/hide`, {})).body.data.status, "hidden");
	assert.equal((await req(biz, "POST", `/listings/${listing.id}/show`, {})).body.data.status, "approved");
	const beforeRenew = (await req(biz, "GET", `/listings/${listing.id}`)).body.data;
	const renewed = await req(biz, "POST", `/listings/${listing.id}/renew`, {});
	assert.ok(renewed.body.data.expiresAt > beforeRenew.expiresAt);
	assert.equal((await req(biz, "GET", `/listings/${randomUUID()}`)).status, 404);
});

test("listings: pagination, filters, newest-first", async () => {
	for (let i = 0; i < 3; i++) {
		const r = await req(
			biz,
			"POST",
			"/listings",
			listingBody({
				title: `Tin phân trang ${i}`,
				priceVnd: 2_000_000 + i,
				posterId: "poster-page",
				province: "Đà Nẵng",
			}),
		);
		assert.equal(r.status, 201, JSON.stringify(r.body));
	}
	const page1 = await req(biz, "GET", "/listings?posterId=poster-page&page=1&pageSize=2");
	assert.equal(page1.body.data.total, 3);
	assert.equal(page1.body.data.items.length, 2);
	assert.equal(page1.body.data.totalPages, 2);
	assert.equal(page1.body.data.items[0].title, "Tin phân trang 2", "newest first");
	const page2 = await req(biz, "GET", "/listings?posterId=poster-page&page=2&pageSize=2");
	assert.equal(page2.body.data.items.length, 1);
	assert.equal(page2.body.data.items[0].title, "Tin phân trang 0");
	const filtered = await req(biz, "GET", "/listings?province=" + encodeURIComponent("Đà Nẵng") + "&status=pending");
	assert.ok(filtered.body.data.items.every((l: any) => l.province === "Đà Nẵng"));
	const badStatus = await req(biz, "GET", "/listings?status=la");
	assert.equal(badStatus.status, 400);
	const badPage = await req(biz, "GET", "/listings?page=abc&pageSize=-1");
	assert.ok(badPage.status < 500, `bad page ${badPage.status}`);
});

test("reports + poster block lifecycle", async () => {
	const list = await req(biz, "GET", "/listings?status=approved");
	const listingId = list.body.data.items[0].id;
	const report = await req(biz, "POST", "/reports", {
		listingId,
		reporterId: "user-9",
		reason: "Giá đăng không đúng thực tế",
	});
	assert.equal(report.status, 201, JSON.stringify(report.body));
	assert.equal(report.body.data.status, "open");
	const dup = await req(biz, "POST", "/reports", {
		listingId,
		reporterId: "user-9",
		reason: "Báo lại",
	});
	assert.equal(dup.status, 409);
	assert.equal(dup.body.error.code, "REPORT_EXISTS");
	const bad = await req(biz, "POST", "/reports", { listingId: "khong-co", reporterId: "", reason: "" });
	assert.equal(bad.status, 400);

	const open = await req(biz, "GET", "/reports?status=open&page=1&pageSize=10");
	assert.ok(open.body.data.items.some((r: any) => r.id === report.body.data.id));
	const resolved = await req(biz, "POST", `/reports/${report.body.data.id}/resolve`, {
		status: "resolved",
		note: "Đã nhắc người đăng sửa giá",
	});
	assert.equal(resolved.body.data.status, "resolved");
	const again = await req(biz, "POST", `/reports/${report.body.data.id}/resolve`, {
		status: "dismissed",
	});
	assert.ok(again.status >= 400 && again.status < 500);

	const blocked = await req(biz, "POST", "/posters/poster-2/block", { reason: "Spam nhiều lần" });
	assert.equal(blocked.status, 201, JSON.stringify(blocked.body));
	assert.equal((await req(biz, "GET", "/posters/poster-2/block")).body.data.blocked, true);
	const postWhileBlocked = await req(
		biz,
		"POST",
		"/listings",
		listingBody({ posterId: "poster-2", title: "Tin khi bị khóa", priceVnd: 3_000_000 }),
	);
	assert.equal(postWhileBlocked.status, 403);
	assert.equal(postWhileBlocked.body.error.code, "POSTER_BLOCKED");
	await req(biz, "POST", "/posters/poster-2/unblock", {});
	assert.equal((await req(biz, "GET", "/posters/poster-2/block")).body.data.blocked, false);
	const after = await req(
		biz,
		"POST",
		"/listings",
		listingBody({ posterId: "poster-2", title: "Tin sau mở khóa", priceVnd: 3_000_000 }),
	);
	assert.equal(after.status, 201);
});

test("tenant isolation, injection-shaped input, malformed body", async () => {
	const cross = await api.request("GET", `${base(biz)}/listings`, { token: other.token });
	assert.equal(cross.status, 403);
	assertEnvelope(cross.body, "cross");
	assert.deepEqual((await req(other, "GET", "/categories")).body.data, []);
	assert.equal((await req(other, "GET", "/listings")).body.data.total, 0);
	// Same category code free in other tenant.
	assert.equal((await req(other, "POST", "/categories", categoryBody)).status, 201);

	const inj = await req(biz, "GET", `/categories/${encodeURIComponent("' OR '1'='1")}`);
	assert.equal(inj.status, 404);
	const injCreate = await req(
		biz,
		"POST",
		"/listings",
		listingBody({ title: "<script>alert(1)</script>", priceVnd: "1; DROP TABLE" }),
	);
	assert.equal(injCreate.status, 400);
	const nullBody = await api.request("POST", `${base(biz)}/listings`, {
		token: biz.token,
		rawBody: "null",
	});
	assert.ok(nullBody.status < 500, `null ${nullBody.status}`);
	assertEnvelope(nullBody.body, "null body");
});
