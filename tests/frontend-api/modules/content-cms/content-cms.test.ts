import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const suffix = randomUUID().slice(0, 8);
const typeCode = `fe-bai-${suffix}`;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("type + entry lifecycle through the frontend client", async () => {
	const type: any = await lib.platformCreate(
		owner.tenantId,
		"content-cms",
		"/types",
		{
			code: typeCode,
			name: "Bài viết",
			fields: [
				{
					key: "tom-tat",
					label: "Tóm tắt",
					type: "text",
					required: true,
				},
				{
					key: "chuyen-muc",
					label: "Chuyên mục",
					type: "select",
					required: true,
					options: ["kinh-doanh", "cong-nghe"],
				},
			],
		},
	);
	assert.equal(type.code, typeCode);
	const types = await lib.platformList(
		owner.tenantId,
		"content-cms",
		"/types",
	);
	assert.ok(types.some((t) => t.code === typeCode));
	const oneType = await lib.platformList(
		owner.tenantId,
		"content-cms",
		`/types/${typeCode}`,
	);
	assert.equal(oneType[0]?.name, "Bài viết");

	const entry: any = await lib.platformCreate(
		owner.tenantId,
		"content-cms",
		"/entries",
		{
			typeCode,
			slug: `fe-bai-dau-${suffix}`,
			title: "Bài đầu",
			locale: "vi",
			fields: { "tom-tat": "Tóm tắt", "chuyen-muc": "kinh-doanh" },
		},
	);
	assert.equal(entry.status, "draft");
	// Paginated envelope is normalised to rows by platformList.
	const entries = await lib.platformList(
		owner.tenantId,
		"content-cms",
		"/entries",
	);
	assert.ok(entries.some((e) => e.id === entry.id));
	const one = await lib.platformList(
		owner.tenantId,
		"content-cms",
		`/entries/${entry.id}`,
	);
	assert.equal(one[0]?.slug, `fe-bai-dau-${suffix}`);

	const edited: any = await lib.platformUpdate(
		owner.tenantId,
		"content-cms",
		`/entries/${entry.id}`,
		{ title: "Bài đầu (sửa)" },
	);
	assert.equal(edited.title, "Bài đầu (sửa)");

	let moved: any = await lib.platformAction(
		owner.tenantId,
		"content-cms",
		`/entries/${entry.id}/transition`,
		{ to: "in_review" },
	);
	assert.equal(moved.status, "in_review");
	moved = await lib.platformAction(
		owner.tenantId,
		"content-cms",
		`/entries/${entry.id}/transition`,
		{ to: "published" },
	);
	assert.equal(moved.status, "published");
	assert.equal(moved.publishedBy, owner.accountId);
});

test("errors: duplicate slug, invalid transition, unknown type", async () => {
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "content-cms", "/entries", {
			typeCode,
			slug: `fe-bai-dau-${suffix}`,
			title: "Trùng",
			fields: { "tom-tat": "a", "chuyen-muc": "kinh-doanh" },
		}),
		(error: any) =>
			error.status === 409 && error.code === "ENTRY_SLUG_EXISTS",
	);
	await assert.rejects(
		lib.platformList(
			owner.tenantId,
			"content-cms",
			`/types/khong-co-${suffix}`,
		),
		(error: any) =>
			error.status === 404 && error.code === "CONTENT_TYPE_NOT_FOUND",
	);
	const entry: any = await lib.platformCreate(
		owner.tenantId,
		"content-cms",
		"/entries",
		{
			typeCode,
			slug: `fe-nhap-${suffix}`,
			title: "Nháp",
			fields: { "tom-tat": "a", "chuyen-muc": "cong-nghe" },
		},
	);
	await assert.rejects(
		lib.platformAction(
			owner.tenantId,
			"content-cms",
			`/entries/${entry.id}/transition`,
			{
				to: "published",
			},
		),
		(error: any) =>
			error.status === 409 && error.code === "INVALID_TRANSITION",
	);
	await assert.rejects(
		lib.platformDelete(
			owner.tenantId,
			"content-cms",
			`/entries/${entry.id}`,
		),
		/chưa được khai báo/,
	);
});
