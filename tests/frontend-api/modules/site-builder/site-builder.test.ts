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

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("site CRUD + publish/suspend through the frontend client", async () => {
	const site: any = await lib.platformCreate(
		owner.tenantId,
		"site-builder",
		"/sites",
		{
			code: `fe-${suffix}`,
			name: "FE Site",
			domains: [`fe-${suffix}.example.vn`],
			primaryDomain: `fe-${suffix}.example.vn`,
			locale: "vi",
			timezone: "Asia/Ho_Chi_Minh",
		},
	);
	assert.equal(site.status, "draft");

	const list = await lib.platformList(
		owner.tenantId,
		"site-builder",
		"/sites",
	);
	assert.ok(list.some((s) => s.id === site.id));
	const one = await lib.platformList(
		owner.tenantId,
		"site-builder",
		`/sites/${site.id}`,
	);
	assert.equal(one[0]?.code, `fe-${suffix}`);

	const renamed: any = await lib.platformUpdate(
		owner.tenantId,
		"site-builder",
		`/sites/${site.id}`,
		{ name: "FE Site mới" },
	);
	assert.equal(renamed.name, "FE Site mới");

	const published: any = await lib.platformAction(
		owner.tenantId,
		"site-builder",
		`/sites/${site.id}/publish`,
	);
	assert.equal(published.status, "published");
	const suspended: any = await lib.platformAction(
		owner.tenantId,
		"site-builder",
		`/sites/${site.id}/suspend`,
	);
	assert.equal(suspended.status, "suspended");
});

test("theme update/read + figma handover mapping", async () => {
	const list = await lib.platformList(
		owner.tenantId,
		"site-builder",
		"/sites",
	);
	const siteId = String(list[0]?.id);
	const theme: any = await lib.platformUpdate(
		owner.tenantId,
		"site-builder",
		`/sites/${siteId}/theme`,
		{ colors: { primary: "#FF0000" }, radius: 8 },
		"PUT",
	);
	assert.equal(theme.theme.colors.primary, "#ff0000");
	assert.equal(theme.cssVariables["--mer-radius"], "8px");
	const read = await lib.platformList(
		owner.tenantId,
		"site-builder",
		`/sites/${siteId}/theme`,
	);
	assert.equal((read[0]?.theme as any).radius, 8);
	const handover = await lib.platformList(
		owner.tenantId,
		"site-builder",
		`/sites/${siteId}/figma-handover`,
	);
	assert.equal((handover[0]?.breakpoints as unknown[]).length, 3);
});

test("errors: duplicate domain and validation map to MerApiError", async () => {
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "site-builder", "/sites", {
			code: `fe2-${suffix}`,
			name: "Trùng domain",
			domains: [`fe-${suffix}.example.vn`],
		}),
		(error: any) =>
			error.status === 409 && error.code === "SITE_DOMAIN_DUPLICATE",
	);
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "site-builder", "/sites", {
			code: "Bad Code!",
			name: "",
			domains: [],
		}),
		(error: any) =>
			error.status === 400 &&
			error.code === "VALIDATION_FAILED" &&
			Array.isArray(error.details.fields),
	);
	await assert.rejects(
		lib.platformDelete(owner.tenantId, "site-builder", "/sites/abc"),
		/chưa được khai báo/,
	);
});
