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
