import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

/**
 * Frontend-api contract: the admin client table in
 * frontend/src/lib/mer/platform.ts resolves every mer-platform call
 * the screens make to the real backend routes.
 */

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const siteKey = `fe-mp-${randomUUID().slice(0, 8)}`;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("settings, seed, items and history through the frontend client", async () => {
	const settings: any = await lib.platformUpdate(
		owner.tenantId,
		"mer-platform",
		"/settings",
		{ siteKey, home: { heroTitleVi: "Hero qua frontend client" } },
		"PUT",
	);
	assert.equal(settings.draft.siteKey, siteKey);

	const seeded: any = await lib.platformAction(
		owner.tenantId,
		"mer-platform",
		"/seed-defaults",
		{},
	);
	assert.ok(seeded.created >= 20);

	const published: any = await lib.platformAction(
		owner.tenantId,
		"mer-platform",
		"/settings/publish",
		{},
	);
	assert.ok(published.publishedVersion >= 1);

	const dashboard = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		"/dashboard",
	);
	assert.equal(dashboard[0]?.siteKey, siteKey);

	const items = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		"/items?pageSize=200",
	);
	assert.ok(items.some((row) => row.kind === "faq"));
	assert.ok(items.some((row) => row.kind === "pricing-plan"));

	const created: any = await lib.platformCreate(
		owner.tenantId,
		"mer-platform",
		"/items",
		{
			kind: "article",
			slug: "bai-viet-frontend",
			locale: "vi",
			title: "Bài viết frontend",
			body: "Nội dung",
			data: { category: "tin-tuc" },
		},
	);
	assert.equal(created.status, "draft");
	const moved: any = await lib.platformAction(
		owner.tenantId,
		"mer-platform",
		`/items/${created.id}/transition`,
		{ to: "published" },
	);
	assert.equal(moved.status, "published");
	await lib.platformDelete(
		owner.tenantId,
		"mer-platform",
		`/items/${created.id}`,
	);

	const history = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		"/history",
	);
	assert.ok(history.length >= 3);
});

test("customer inbox, CSV export and image library through the frontend client", async () => {
	// A public website form submission lands in the admin inbox.
	const submitted = await api.request(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		{
			body: {
				kind: "contact",
				name: "Khách Frontend",
				phone: "0901234567",
				email: "khach@example.vn",
				message: "Muốn tư vấn MER Platform",
			},
		},
	);
	assert.equal(submitted.status, 201, JSON.stringify(submitted.body));

	const inbox = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		"/submissions?pageSize=200",
	);
	const row = inbox.find((entry) => entry.phone === "0901234567");
	assert.ok(row, "submission visible in the inbox list");
	assert.equal(row.status, "new");

	const detail = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		`/submissions/${row.id}`,
	);
	assert.equal(detail[0]?.name, "Khách Frontend");

	const updated: any = await lib.platformUpdate(
		owner.tenantId,
		"mer-platform",
		`/submissions/${row.id}`,
		{ status: "contacted", note: "Đã gọi tư vấn" },
	);
	assert.equal(updated.status, "contacted");
	assert.equal(updated.note, "Đã gọi tư vấn");

	const csv = await lib.merPlatformSubmissionsCsv(owner.tenantId);
	assert.ok(csv.includes("0901234567"), "CSV export carries the submission");

	// Image library: upload a 1x1 PNG, list, read back, delete.
	const uploaded: any = await lib.platformCreate(
		owner.tenantId,
		"mer-platform",
		"/media",
		{
			filename: "cover.png",
			dataUrl:
				"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
			altVi: "Ảnh bìa kiểm thử",
			altEn: "Test cover",
		},
	);
	assert.ok(uploaded.id);
	assert.ok(
		String(uploaded.publicPath).includes(
			`/public/mer-platform/${siteKey}/media/`,
		),
		`publicPath: ${uploaded.publicPath}`,
	);

	const media = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		"/media",
	);
	assert.ok(media.some((entry) => entry.id === uploaded.id));

	const dashboard = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		"/dashboard",
	);
	assert.ok(dashboard[0]?.submissionCounts?.total >= 1);
	assert.ok(dashboard[0]?.mediaCount >= 1);

	await lib.platformDelete(
		owner.tenantId,
		"mer-platform",
		`/media/${uploaded.id}`,
	);
	const afterDelete = await lib.platformList(
		owner.tenantId,
		"mer-platform",
		"/media",
	);
	assert.ok(!afterDelete.some((entry) => entry.id === uploaded.id));
});
