/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

// media-publishing admin screens go through the generic platform client
// (frontend/src/lib/mer/platform.ts) with moduleSlug "media-publishing".
let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const slug = "media-publishing";

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});

test("platform client: category create/list/update mapping", async () => {
	const created: any = await lib.platformCreate(owner.tenantId, slug, "/categories", {
		code: "thoi-su",
		name: "Thời sự",
		order: 1,
	});
	assert.equal(created.code, "thoi-su");
	const rows = await lib.platformList(owner.tenantId, slug, "/categories");
	assert.deepEqual(rows.map((r) => r.code), ["thoi-su"]);
	const updated: any = await lib.platformUpdate(
		owner.tenantId,
		slug,
		"/categories/thoi-su",
		{ name: "Thời sự 24h" },
	);
	assert.equal(updated.name, "Thời sự 24h");
});

test("platform client: breaking, homepage slots, assignments, blueprint", async () => {
	await lib.platformCreate(owner.tenantId, slug, "/breaking", {
		articleRef: "tin-khan",
		priority: 5,
		ttlMinutes: 60,
	});
	const breaking = await lib.platformList(owner.tenantId, slug, "/breaking");
	assert.deepEqual(breaking.map((r) => r.articleRef), ["tin-khan"]);

	await lib.platformUpdate(
		owner.tenantId,
		slug,
		"/homepage/slots/hero",
		{ items: ["tin-khan"] },
		"PUT",
	);
	const home = await lib.platformList(owner.tenantId, slug, "/homepage");
	assert.ok(home.some((r) => r.slot === "hero"));

	const assignment: any = await lib.platformCreate(owner.tenantId, slug, "/assignments", {
		articleRef: "bai-1",
		authorId: "phong-vien-1",
	});
	assert.equal(assignment.status, "assigned");
	const moved: any = await lib.platformAction(
		owner.tenantId,
		slug,
		`/assignments/${assignment.id}/transition`,
		{ to: "writing" },
	);
	assert.equal(moved.status, "writing");
	const rows = await lib.platformList(owner.tenantId, slug, "/assignments");
	assert.equal(rows[0]?.id, assignment.id);

	await lib.platformDelete(owner.tenantId, slug, "/breaking/tin-khan");
	assert.deepEqual(await lib.platformList(owner.tenantId, slug, "/breaking"), []);
});

test("platform client: backend errors surface as MerApiError with code", async () => {
	await assert.rejects(
		lib.platformCreate(owner.tenantId, slug, "/categories", {
			code: "thoi-su",
			name: "Trùng",
		}),
		(error: any) => error.status === 409 && error.code === "CATEGORY_EXISTS",
	);
	await assert.rejects(
		lib.platformList(owner.tenantId, slug, "/categories/khong-co"),
		(error: any) => error.status === 404 && error.code === "CATEGORY_NOT_FOUND",
	);
	assert.equal(lib.platformStatusLabel("published"), "mer.platform.published");
});
