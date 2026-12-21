import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

/**
 * Backend HTTP contract for mer-platform: auth/permission gates,
 * settings draft/publish, item CRUD + transition, public read-only
 * delivery without a session, and cross-tenant isolation.
 */

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
const siteKey = `mp-${randomUUID().slice(0, 8)}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/mer-platform`;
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

test("admin routes require a session with mer-platform permissions", async () => {
	const anonymous = await req("GET", `${base}/dashboard`);
	assert.equal(anonymous.status, 401, JSON.stringify(anonymous.body));
	const staffRes = await req("GET", `${base}/dashboard`, undefined, staff.token);
	assert.equal(staffRes.status, 403, JSON.stringify(staffRes.body));
	const ownerRes = await req("GET", `${base}/dashboard`, undefined, owner.token);
	assert.equal(ownerRes.status, 200, JSON.stringify(ownerRes.body));
	assertEnvelope(ownerRes.body, "dashboard");
});

test("settings draft/publish + seed + public content loop", async () => {
	const put = await req(
		"PUT",
		`${base}/settings`,
		{
			siteKey,
			home: { heroTitleVi: "Hero từ HTTP test" },
			operations: { announcementEnabled: true, announcementVi: "Thông báo mới" },
		},
		owner.token,
	);
	assert.equal(put.status, 200, JSON.stringify(put.body));

	const beforePublish = await req("GET", `/public/mer-platform/${siteKey}/content`);
	assert.equal(beforePublish.status, 404, "draft settings are not public");

	const seed = await req("POST", `${base}/seed-defaults`, {}, owner.token);
	assert.equal(seed.status, 201, JSON.stringify(seed.body));
	assert.ok(seed.body.data.created >= 20);

	const publish = await req("POST", `${base}/settings/publish`, {}, owner.token);
	assert.equal(publish.status, 201, JSON.stringify(publish.body));
	assert.ok(publish.body.data.publishedVersion >= 1);

	const publicRes = await req(
		"GET",
		`/public/mer-platform/${siteKey}/content?locale=vi`,
	);
	assert.equal(publicRes.status, 200, JSON.stringify(publicRes.body));
	assert.equal(publicRes.body.data.settings.home.heroTitleVi, "Hero từ HTTP test");
	assert.ok(publicRes.body.data.items.faq.length >= 4);
	assert.ok(publicRes.body.data.items["pricing-plan"].length >= 3);
	// Tenant identity never leaks through the public API.
	assert.equal(JSON.stringify(publicRes.body).includes(owner.tenantId), false);

	const seo = await req("GET", `/public/mer-platform/${siteKey}/seo?path=/`);
	assert.equal(seo.status, 200, JSON.stringify(seo.body));
	assert.ok(String(seo.body.data.title).length > 0);
});

test("item CRUD, transition, validation and tenant isolation", async () => {
	const created = await req(
		"POST",
		`${base}/items`,
		{
			kind: "faq",
			slug: "cau-hoi-http",
			locale: "vi",
			title: "Câu hỏi HTTP?",
			body: "Trả lời HTTP.",
			data: { group: "home" },
		},
		owner.token,
	);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const id = created.body.data.id as string;
	assert.equal(created.body.data.status, "draft");

	const duplicate = await req(
		"POST",
		`${base}/items`,
		{ kind: "faq", slug: "cau-hoi-http", locale: "vi", title: "Trùng", body: "Trùng" },
		owner.token,
	);
	assert.equal(duplicate.status, 409, JSON.stringify(duplicate.body));

	const invalid = await req(
		"POST",
		`${base}/items`,
		{ kind: "faq", slug: "Bad Slug", title: "<script>x</script>", body: "" },
		owner.token,
	);
	assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
	assert.equal(invalid.body.error.code, "VALIDATION_FAILED");

	const crossTenant = await req(
		"GET",
		`/orgs/${other.tenantId}/mer-platform/items/${id}`,
		undefined,
		other.token,
	);
	assert.equal(crossTenant.status, 404, JSON.stringify(crossTenant.body));

	const published = await req(
		"POST",
		`${base}/items/${id}/transition`,
		{ to: "published" },
		owner.token,
	);
	assert.equal(published.status, 201, JSON.stringify(published.body));

	const list = await req(
		"GET",
		`${base}/items?kind=faq&search=cau%20hoi%20http`,
		undefined,
		owner.token,
	);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	assert.ok(
		list.body.data.items.some((row: { id: string }) => row.id === id),
		"accent-insensitive search finds the item",
	);

	const history = await req("GET", `${base}/history`, undefined, owner.token);
	assert.equal(history.status, 200, JSON.stringify(history.body));
	assert.ok(history.body.data.length >= 3);

	const deleted = await req("DELETE", `${base}/items/${id}`, undefined, owner.token);
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
});

const PNG_1PX =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

test("public submissions inbox: intake, validation, honeypot, admin flow, csv", async () => {
	const tomorrow = new Date(Date.now() + 86_400_000)
		.toISOString()
		.slice(0, 10);
	const booking = await req("POST", `/public/mer-platform/${siteKey}/submissions`, {
		kind: "booking",
		name: "Nguyễn Văn A",
		phone: "+84 912 345 678",
		email: "a@example.com",
		subject: "Tư vấn chuỗi bán lẻ",
		message: "Muốn demo luồng kho-tiền-công nợ",
		preferredDate: tomorrow,
		preferredTime: "09:30",
		channel: "web",
		sourcePath: "/dat-lich-tu-van",
		locale: "vi",
		payload: { branches: 5, package: "Business" },
	});
	assert.equal(booking.status, 201, JSON.stringify(booking.body));
	assert.equal(booking.body.data.status, "new");
	assert.deepEqual(Object.keys(booking.body.data).sort(), [
		"crmCustomerId",
		"crmLeadId",
		"id",
		"pillar",
		"status",
	]);
	assert.equal(booking.body.data.pillar, "platform");
	const bookingId = booking.body.data.id as string;

	const estimate = await req("POST", `/public/mer-platform/${siteKey}/submissions`, {
		kind: "estimate",
		name: "Trần Thị B",
		phone: "0987654321",
		payload: { budgetMillionVnd: 80, modules: ["pos", "kho"] },
	});
	assert.equal(estimate.status, 201, JSON.stringify(estimate.body));

	// All field errors come back together.
	const invalid = await req("POST", `/public/mer-platform/${siteKey}/submissions`, {
		kind: "spam",
		name: "X",
		phone: "123",
		email: "not-an-email",
		preferredDate: "2020-13-40",
		preferredTime: "25:99",
		sourcePath: "https://evil.example/x",
		unknownField: true,
		payload: { deep: { a: { b: { c: 1 } } } },
	});
	assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
	assert.equal(invalid.body.error.code, "VALIDATION_FAILED");
	assert.ok(
		invalid.body.error.details.fields.length >= 6,
		JSON.stringify(invalid.body.error.details.fields),
	);

	// Honeypot: fake success, nothing stored.
	const bot = await req("POST", `/public/mer-platform/${siteKey}/submissions`, {
		kind: "contact",
		name: "Bot Spam",
		phone: "0901111222",
		message: "buy now",
		website: "https://spam.example",
	});
	assert.equal(bot.status, 201, JSON.stringify(bot.body));

	// Unpublished / unknown site keys accept nothing.
	const unknownSite = await req(
		"POST",
		"/public/mer-platform/khong-ton-tai/submissions",
		{ kind: "contact", name: "Ai Đó", phone: "0901111333", message: "hi" },
	);
	assert.equal(unknownSite.status, 404, JSON.stringify(unknownSite.body));

	// Admin gates + list/search/filter.
	const staffList = await req("GET", `${base}/submissions`, undefined, staff.token);
	assert.equal(staffList.status, 403, JSON.stringify(staffList.body));
	const list = await req(
		"GET",
		`${base}/submissions?kind=booking&search=nguyen%20van`,
		undefined,
		owner.token,
	);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	assert.equal(list.body.data.total, 1);
	assert.equal(list.body.data.items[0].phone, "0912345678");
	assert.equal(list.body.data.items[0].payload.branches, 5);
	const all = await req("GET", `${base}/submissions`, undefined, owner.token);
	assert.equal(all.body.data.total, 2, "honeypot submission was dropped");

	const crossTenant = await req(
		"GET",
		`/orgs/${other.tenantId}/mer-platform/submissions/${bookingId}`,
		undefined,
		other.token,
	);
	assert.equal(crossTenant.status, 404, JSON.stringify(crossTenant.body));

	// Status flow + note + history, invalid transition refused.
	const contacted = await req(
		"PATCH",
		`${base}/submissions/${bookingId}`,
		{ status: "contacted", note: "Đã gọi, hẹn demo thứ Năm" },
		owner.token,
	);
	assert.equal(contacted.status, 200, JSON.stringify(contacted.body));
	assert.equal(contacted.body.data.status, "contacted");
	assert.ok(contacted.body.data.history.length >= 3);
	const closed = await req(
		"PATCH",
		`${base}/submissions/${bookingId}`,
		{ status: "closed" },
		owner.token,
	);
	assert.equal(closed.status, 200, JSON.stringify(closed.body));
	const reopenNew = await req(
		"PATCH",
		`${base}/submissions/${bookingId}`,
		{ status: "new" },
		owner.token,
	);
	assert.equal(reopenNew.status, 409, JSON.stringify(reopenNew.body));
	assert.equal(reopenNew.body.error.code, "INVALID_TRANSITION");

	const dashboard = await req("GET", `${base}/dashboard`, undefined, owner.token);
	assert.equal(dashboard.body.data.submissionCounts.total, 2);
	assert.equal(dashboard.body.data.submissionCounts.byKind.booking, 1);
	assert.equal(dashboard.body.data.submissionCounts.byStatus.closed, 1);
	assert.equal(typeof dashboard.body.data.mediaCount, "number");

	const csv = await req(
		"GET",
		`${base}/submissions/export.csv?kind=booking`,
		undefined,
		owner.token,
	);
	assert.equal(csv.status, 200, JSON.stringify(csv.body));
	assert.match(csv.headers.get("content-type") ?? "", /text\/csv/);
	assert.ok(String(csv.body).includes('"0912345678"'));
	assert.ok(String(csv.body).includes("Nguyễn Văn A"));
	assert.equal(String(csv.body).includes("0987654321"), false, "csv honours filters");
});

test("public submissions are rate limited per IP + phone", async () => {
	const body = {
		kind: "contact",
		name: "Lê Văn C",
		phone: "0935555666",
		message: "Cần tư vấn",
	};
	// Default cap: 10 per IP+phone per 10-minute window.
	for (let i = 0; i < 10; i += 1) {
		const ok = await req("POST", `/public/mer-platform/${siteKey}/submissions`, body);
		assert.equal(ok.status, 201, `submission ${i + 1}: ${JSON.stringify(ok.body)}`);
	}
	const limited = await req(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		body,
	);
	assert.equal(limited.status, 429, JSON.stringify(limited.body));
	assert.equal(limited.body.error.code, "RATE_LIMITED");
	// The frontend reads the wait time from the envelope details.
	assert.equal(typeof limited.body.error.details.retryAfterSeconds, "number");
	assert.ok(limited.body.error.details.retryAfterSeconds > 0);
	// A different phone from the same IP is a different bucket.
	const otherPhone = await req(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		{ ...body, phone: "0935555777" },
	);
	assert.equal(otherPhone.status, 201, JSON.stringify(otherPhone.body));
});

test("media upload, public raw delivery, cover image use, delete", async () => {
	const staffUpload = await req(
		"POST",
		`${base}/media`,
		{ filename: "cover.png", dataUrl: PNG_1PX },
		staff.token,
	);
	assert.equal(staffUpload.status, 403, JSON.stringify(staffUpload.body));

	const uploaded = await req(
		"POST",
		`${base}/media`,
		{
			filename: "../Ảnh bìa bài viết.png",
			dataUrl: PNG_1PX,
			altVi: "Ảnh bìa",
			altEn: "Cover image",
		},
		owner.token,
	);
	assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
	assert.equal(uploaded.body.data.mime, "image/png");
	assert.equal(uploaded.body.data.dataUrl, undefined, "list/summary hides bytes");
	assert.match(
		uploaded.body.data.publicPath,
		new RegExp(`^/public/mer-platform/${siteKey}/media/`),
	);
	const mediaId = uploaded.body.data.id as string;
	const publicPath = uploaded.body.data.publicPath as string;

	const list = await req("GET", `${base}/media`, undefined, owner.token);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	assert.ok(list.body.data.some((row: { id: string }) => row.id === mediaId));
	assert.equal(JSON.stringify(list.body).includes("base64"), false);

	const detail = await req("GET", `${base}/media/${mediaId}`, undefined, owner.token);
	assert.equal(detail.status, 200, JSON.stringify(detail.body));
	assert.ok(String(detail.body.data.dataUrl).startsWith("data:image/png;base64,"));

	// Raw bytes, cacheable, correct content type.
	const raw = await req(
		"GET",
		`/public/mer-platform/${siteKey}/media/${mediaId}`,
	);
	assert.equal(raw.status, 200, JSON.stringify(raw.body));
	// Media is bound to its site: another siteKey cannot read it.
	const crossSite = await req(
		"GET",
		`/public/mer-platform/site-khac/media/${mediaId}`,
	);
	assert.equal(crossSite.status, 404, JSON.stringify(crossSite.body));
	assert.equal(raw.status, 200, JSON.stringify(raw.body));
	assert.equal(raw.headers.get("content-type"), "image/png");
	assert.match(raw.headers.get("cache-control") ?? "", /immutable/);
	assert.ok(String(raw.body).length > 0);

	// Magic bytes must match the declared mime; script SVG refused.
	const fakePng = await req(
		"POST",
		`${base}/media`,
		{
			filename: "fake.png",
			dataUrl: `data:image/png;base64,${Buffer.from("not a png at all").toString("base64")}`,
		},
		owner.token,
	);
	assert.equal(fakePng.status, 400, JSON.stringify(fakePng.body));
	const scriptSvg = await req(
		"POST",
		`${base}/media`,
		{
			filename: "x.svg",
			dataUrl: `data:image/svg+xml;base64,${Buffer.from(
				'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
			).toString("base64")}`,
		},
		owner.token,
	);
	assert.equal(scriptSvg.status, 400, JSON.stringify(scriptSvg.body));
	const cleanSvg = await req(
		"POST",
		`${base}/media`,
		{
			filename: "badge.svg",
			dataUrl: `data:image/svg+xml;base64,${Buffer.from(
				'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#d6b36a"/></svg>',
			).toString("base64")}`,
			altVi: "Huy hiệu",
		},
		owner.token,
	);
	assert.equal(cleanSvg.status, 201, JSON.stringify(cleanSvg.body));

	// Entity-encoded / whitespace-split script URLs and event handlers
	// must not slip past the SVG inspection (stored-XSS via media).
	const maliciousSvgs: Array<[string, string]> = [
		["decimal entity", '<svg xmlns="http://www.w3.org/2000/svg"><a href="&#106;avascript:alert(1)"><rect width="10" height="10"/></a></svg>'],
		["hex entity", '<svg xmlns="http://www.w3.org/2000/svg"><a href="&#x6a;avascript:alert(1)"><rect width="10" height="10"/></a></svg>'],
		["tab-split scheme", '<svg xmlns="http://www.w3.org/2000/svg"><a href="java&#x09;script:alert(1)"><rect width="10" height="10"/></a></svg>'],
		["double-encoded", '<svg xmlns="http://www.w3.org/2000/svg"><a href="&amp;#106;avascript:alert(1)"><rect width="10" height="10"/></a></svg>'],
		["onload handler", '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="10" height="10"/></svg>'],
		["xlink href", '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><a xlink:href="javascript:alert(1)"><rect width="10" height="10"/></a></svg>'],
		["protocol-relative href", '<svg xmlns="http://www.w3.org/2000/svg"><image href="//evil.example/x.png"/></svg>'],
		["external href", '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.example/x.png"/></svg>'],
	];
	for (const [label, svg] of maliciousSvgs) {
		const res = await req(
			"POST",
			`${base}/media`,
			{
				filename: "evil.svg",
				dataUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
			},
			owner.token,
		);
		assert.equal(res.status, 400, `${label}: ${JSON.stringify(res.body)}`);
	}
	// A clean SVG with an internal fragment reference still uploads.
	const fragmentSvg = await req(
		"POST",
		`${base}/media`,
		{
			filename: "gradient.svg",
			dataUrl: `data:image/svg+xml;base64,${Buffer.from(
				'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><linearGradient id="g"><stop offset="0" stop-color="#d6b36a"/></linearGradient></defs><rect width="10" height="10" fill="url(#g)"/></svg>',
			).toString("base64")}`,
		},
		owner.token,
	);
	assert.equal(fragmentSvg.status, 201, JSON.stringify(fragmentSvg.body));

	// An article cover can point at the public media URL.
	const article = await req(
		"POST",
		`${base}/items`,
		{
			kind: "article",
			slug: "bai-co-anh-bia-media",
			locale: "vi",
			title: "Bài có ảnh bìa từ media",
			body: "Nội dung bài viết.",
			data: { category: "Test", coverImageUrl: publicPath },
		},
		owner.token,
	);
	assert.equal(article.status, 201, JSON.stringify(article.body));
	await req(
		"POST",
		`${base}/items/${article.body.data.id}/transition`,
		{ to: "published" },
		owner.token,
	);
	const publicArticles = await req(
		"GET",
		`/public/mer-platform/${siteKey}/items/article?locale=vi`,
	);
	assert.ok(
		publicArticles.body.data.some(
			(row: { slug: string; data: { coverImageUrl?: string } }) =>
				row.slug === "bai-co-anh-bia-media" &&
				row.data.coverImageUrl === publicPath,
		),
	);

	const deleted = await req("DELETE", `${base}/media/${mediaId}`, undefined, owner.token);
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
	const gone = await req("GET", publicPath);
	assert.equal(gone.status, 404, JSON.stringify(gone.body));
});

test("seed defaults cover articles, draft projects, page SEO; idempotent", async () => {
	const again = await req("POST", `${base}/seed-defaults`, {}, owner.token);
	assert.equal(again.status, 201, JSON.stringify(again.body));
	assert.equal(again.body.data.created, 0, "second seed creates nothing");

	const content = await req(
		"GET",
		`/public/mer-platform/${siteKey}/content?locale=vi`,
	);
	assert.equal(content.status, 200, JSON.stringify(content.body));
	assert.ok(content.body.data.items.article.length >= 4, "seeded articles publish");
	assert.equal(
		content.body.data.items.project.length,
		0,
		"project scope templates stay draft, never fake public projects",
	);
	assert.ok(content.body.data.items.faq.length >= 6);
	assert.ok(content.body.data.items.seo.length >= 7);

	const draftProjects = await req(
		"GET",
		`${base}/items?kind=project&status=draft&locale=vi`,
		undefined,
		owner.token,
	);
	assert.ok(draftProjects.body.data.total >= 4);

	const pricingSeo = await req(
		"GET",
		`/public/mer-platform/${siteKey}/seo?path=/bang-gia&locale=vi`,
	);
	assert.equal(pricingSeo.status, 200, JSON.stringify(pricingSeo.body));
	assert.match(String(pricingSeo.body.data.title), /Bảng giá/);
});

// Matrix runs last: its owner probes mutate settings/seed state
// (PUT settings {}, POST seed-defaults) which earlier tests depend on.
test("route matrix: every mer-platform route", async () => {
	const routes = await runRouteMatrix(api, "mer-platform", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 74); // + composer options/compose (CONT-3MANG-2112)
});

test("service unit: rate-limit window, oversized media, inbox bounds", async () => {
	const { MerPlatformService } = await import(
		"../../../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service"
	);
	const { InMemoryMerPlatformStore } = await import(
		"../../../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store"
	);
	let now = Date.UTC(2026, 11, 13, 8, 0, 0);
	const service = new MerPlatformService(new InMemoryMerPlatformStore(), {
		now: () => now,
		submissionRateLimit: { windowMs: 60_000, maxPerIpPhone: 2, maxPerIp: 10 },
	});
	service.seedDefaults("unit-tenant");
	const input = {
		kind: "contact",
		name: "Unit Test",
		phone: "0901234567",
		message: "hello",
	};
	service.submitPublic("mercms", input, { ip: "1.2.3.4" });
	service.submitPublic("mercms", input, { ip: "1.2.3.4" });
	assert.throws(
		() => service.submitPublic("mercms", input, { ip: "1.2.3.4" }),
		(error: unknown) =>
			(error as { code?: string }).code === "RATE_LIMITED",
	);
	now += 61_000;
	const afterWindow = service.submitPublic("mercms", input, { ip: "1.2.3.4" });
	assert.equal(afterWindow.status, "new");

	const big = Buffer.alloc(2 * 1024 * 1024 + 1);
	big[0] = 0x89;
	big[1] = 0x50;
	big[2] = 0x4e;
	big[3] = 0x47;
	assert.throws(
		() =>
			service.uploadMedia("unit-tenant", {
				filename: "big.png",
				dataUrl: `data:image/png;base64,${big.toString("base64")}`,
			}),
		(error: unknown) =>
			(error as { code?: string }).code === "VALIDATION_FAILED",
	);
	const dashboard = service.dashboard("unit-tenant");
	assert.equal(dashboard.submissionCounts.total, 3);
	assert.equal(dashboard.mediaCount, 0);
});
