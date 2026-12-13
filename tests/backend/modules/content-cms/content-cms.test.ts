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

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
const suffix = randomUUID().slice(0, 8);
const typeCode = `bai-viet-${suffix}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/content-cms`;
});
after(async () => {
	await api.close();
});
function req(
	method: string,
	path: string,
	body?: unknown,
	token: string | undefined = owner.token,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}
function expectError(res: ApiResponse, status: number, code: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assertEnvelope(res.body, code);
	assert.equal(res.body.error.code, code);
}
async function createType() {
	const res = await req("POST", `${base}/types`, {
		code: typeCode,
		name: "Bài viết",
		fields: [
			{ key: "tom-tat", label: "Tóm tắt", type: "text", required: true },
			{ key: "luot-doc", label: "Lượt đọc", type: "number" },
			{ key: "noi-bat", label: "Nổi bật", type: "boolean" },
			{ key: "ngay-dang", label: "Ngày đăng", type: "date" },
			{
				key: "chuyen-muc",
				label: "Chuyên mục",
				type: "select",
				required: true,
				options: ["kinh-doanh", "cong-nghe"],
			},
			{ key: "anh-bia", label: "Ảnh bìa", type: "media" },
		],
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}
async function createEntry(slug: string, extra: Record<string, unknown> = {}) {
	const res = await req("POST", `${base}/entries`, {
		typeCode,
		slug,
		title: `Bài ${slug}`,
		fields: { "tom-tat": "Tóm tắt", "chuyen-muc": "kinh-doanh" },
		...extra,
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

test("route matrix: every content-cms route", async () => {
	const routes = await runRouteMatrix(api, "content-cms", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	// 8 CMS-01/04 routes + 8 BLOG-01 category/tag routes.
	assert.equal(routes.length, 16);
});

test("types: create/list/get, duplicate 409, definition errors together", async () => {
	const type = await createType();
	assert.equal(type.fields.length, 6);
	const list = await req("GET", `${base}/types`);
	assert.ok(list.body.data.some((t: any) => t.code === typeCode));
	const got = await req("GET", `${base}/types/${typeCode}`);
	assert.equal(got.body.data.name, "Bài viết");
	expectError(
		await req("GET", `${base}/types/khong-co-${suffix}`),
		404,
		"CONTENT_TYPE_NOT_FOUND",
	);

	const dup = await req("POST", `${base}/types`, {
		code: typeCode,
		name: "Trùng",
		fields: [{ key: "a", label: "A", type: "text" }],
	});
	expectError(dup, 409, "CONTENT_TYPE_EXISTS");

	const bad = await req("POST", `${base}/types`, {
		code: "Bad Code!",
		name: "",
		fields: [
			{ key: "trung", label: "Một", type: "text" },
			{ key: "trung", label: "Hai", type: "text" },
			{ key: "loai-la", label: "Lạ", type: "video" },
			{ key: "chon", label: "Chọn", type: "select" },
			{ key: "Bad Key", label: "", type: "number", required: "yes" },
		],
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const expected of [
		"code",
		"name",
		"fields[1].key",
		"fields[2].type",
		"fields[3].options",
		"fields[4].key",
		"fields[4].label",
		"fields[4].required",
	]) {
		assert.ok(fields.includes(expected), `${expected} in ${fields}`);
	}
	for (const body of [
		{},
		{ code: null, name: null, fields: null },
		{ code: 1, name: [], fields: "x" },
	]) {
		expectError(
			await req("POST", `${base}/types`, body),
			400,
			"VALIDATION_FAILED",
		);
	}
});

test("entries: create draft, schema violations together, slug uniqueness per locale", async () => {
	const entry = await createEntry(`bai-dau-${suffix}`);
	assert.equal(entry.status, "draft");
	assert.equal(entry.locale, "vi");
	const got = await req("GET", `${base}/entries/${entry.id}`);
	assert.equal(got.body.data.slug, `bai-dau-${suffix}`);

	const bad = await req("POST", `${base}/entries`, {
		typeCode,
		slug: `bai-sai-${suffix}`,
		title: "Bài sai",
		fields: {
			"chuyen-muc": "the-thao",
			"luot-doc": "nhiều",
			"noi-bat": "có",
			"ngay-dang": "2026-02-30",
			"anh-bia": "khong-phai-url",
			"truong-la": 1,
		},
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const expected of [
		"fields.tom-tat",
		"fields.chuyen-muc",
		"fields.luot-doc",
		"fields.noi-bat",
		"fields.ngay-dang",
		"fields.anh-bia",
		"fields.truong-la",
	]) {
		assert.ok(fields.includes(expected), `${expected} in ${fields}`);
	}
	expectError(
		await req("POST", `${base}/entries`, {
			typeCode: `khong-co-${suffix}`,
			slug: "x",
			title: "X",
			fields: {},
		}),
		404,
		"CONTENT_TYPE_NOT_FOUND",
	);
	for (const body of [
		{},
		{ typeCode, slug: null, title: null, fields: null },
		{ typeCode, slug: "Bad Slug!", title: "", fields: [] },
		{
			typeCode,
			slug: `ok-${suffix}`,
			title: "x".repeat(5000),
			fields: { "tom-tat": "a", "chuyen-muc": "kinh-doanh" },
		},
	]) {
		const res = await req("POST", `${base}/entries`, body);
		assert.ok(
			res.status === 400 || res.status === 201,
			JSON.stringify(res.body).slice(0, 200),
		);
		if (res.status === 400) assertEnvelope(res.body, "entry validation");
	}

	expectError(
		await req("POST", `${base}/entries`, {
			typeCode,
			slug: `bai-dau-${suffix}`,
			title: "Trùng",
			fields: { "tom-tat": "a", "chuyen-muc": "kinh-doanh" },
		}),
		409,
		"ENTRY_SLUG_EXISTS",
	);
	const en = await createEntry(`bai-dau-${suffix}`, { locale: "en" });
	assert.equal(en.locale, "en");
});

test("workflow: transitions, publish stamp, published not editable, archive terminal", async () => {
	const entry = await createEntry(`quy-trinh-${suffix}`);
	expectError(
		await req("POST", `${base}/entries/${entry.id}/transition`, {
			to: "published",
		}),
		409,
		"INVALID_TRANSITION",
	);
	expectError(
		await req("POST", `${base}/entries/${entry.id}/transition`, {
			to: "dang-len",
		}),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await req("POST", `${base}/entries/${entry.id}/transition`, {
			to: null,
		}),
		400,
		"VALIDATION_FAILED",
	);

	let res = await req("POST", `${base}/entries/${entry.id}/transition`, {
		to: "in_review",
	});
	assert.equal(res.body.data.status, "in_review");
	res = await req("POST", `${base}/entries/${entry.id}/transition`, {
		to: "draft",
	});
	assert.equal(res.body.data.status, "draft");
	await req("POST", `${base}/entries/${entry.id}/transition`, {
		to: "in_review",
	});
	res = await req("POST", `${base}/entries/${entry.id}/transition`, {
		to: "published",
		actorId: other.accountId,
	});
	assert.equal(res.body.data.status, "published");
	assert.ok(res.body.data.publishedAt > 0);
	// Actor spoofing: publisher is the session account, not the body value.
	assert.equal(res.body.data.publishedBy, owner.accountId);

	expectError(
		await req("PATCH", `${base}/entries/${entry.id}`, { title: "Sửa lén" }),
		409,
		"ENTRY_NOT_EDITABLE",
	);
	res = await req("POST", `${base}/entries/${entry.id}/transition`, {
		to: "draft",
	});
	assert.equal(res.body.data.publishedAt, undefined);
	const edited = await req("PATCH", `${base}/entries/${entry.id}`, {
		title: "Bản sửa",
		fields: { "luot-doc": 99 },
	});
	assert.equal(edited.body.data.title, "Bản sửa");
	assert.equal(edited.body.data.fields["luot-doc"], 99);
	assert.equal(edited.body.data.fields["tom-tat"], "Tóm tắt");

	res = await req("POST", `${base}/entries/${entry.id}/transition`, {
		to: "archived",
	});
	assert.equal(res.body.data.status, "archived");
	expectError(
		await req("POST", `${base}/entries/${entry.id}/transition`, {
			to: "draft",
		}),
		409,
		"INVALID_TRANSITION",
	);
});

test("list: filters, pagination, newest-first, bad status", async () => {
	for (let i = 0; i < 3; i += 1) await createEntry(`list-${suffix}-${i}`);
	const all = await req(
		"GET",
		`${base}/entries?typeCode=${typeCode}&pageSize=50`,
	);
	assert.equal(all.status, 200);
	assert.ok(all.body.data.total >= 5);
	const stamps = all.body.data.items.map((e: any) => e.createdAt);
	assert.deepEqual(
		stamps,
		[...stamps].sort((a: number, b: number) => b - a),
	);

	const en = await req("GET", `${base}/entries?locale=en`);
	assert.ok(en.body.data.items.every((e: any) => e.locale === "en"));
	const drafts = await req(
		"GET",
		`${base}/entries?status=draft&page=1&pageSize=2`,
	);
	assert.equal(drafts.body.data.items.length, 2);
	assert.ok(drafts.body.data.totalPages >= 2);
	const page2 = await req(
		"GET",
		`${base}/entries?status=draft&page=2&pageSize=2`,
	);
	assert.notEqual(page2.body.data.items[0].id, drafts.body.data.items[0].id);
	expectError(
		await req("GET", `${base}/entries?status=live`),
		400,
		"VALIDATION_FAILED",
	);
	// Pagination input is clamped by the platform standard, never a 5xx.
	const clamped = await req("GET", `${base}/entries?page=abc&pageSize=99999`);
	assert.equal(clamped.status, 200);
	assert.equal(clamped.body.data.page, 1);
	assert.ok(clamped.body.data.pageSize <= 200);
});

test("tenant isolation: types and entries invisible across tenants", async () => {
	const otherBase = `/orgs/${other.tenantId}/content-cms`;
	const types = await req(
		"GET",
		`${otherBase}/types`,
		undefined,
		other.token,
	);
	assert.ok(!types.body.data.some((t: any) => t.code === typeCode));
	expectError(
		await req(
			"GET",
			`${otherBase}/types/${typeCode}`,
			undefined,
			other.token,
		),
		404,
		"CONTENT_TYPE_NOT_FOUND",
	);
	const entries = await req("GET", `${base}/entries?typeCode=${typeCode}`);
	const mine = entries.body.data.items[0];
	expectError(
		await req(
			"GET",
			`${otherBase}/entries/${mine.id}`,
			undefined,
			other.token,
		),
		404,
		"ENTRY_NOT_FOUND",
	);
	expectError(
		await req(
			"PATCH",
			`${otherBase}/entries/${mine.id}`,
			{ title: "Chiếm" },
			other.token,
		),
		404,
		"ENTRY_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/entries/${randomUUID()}`),
		404,
		"ENTRY_NOT_FOUND",
	);
});
