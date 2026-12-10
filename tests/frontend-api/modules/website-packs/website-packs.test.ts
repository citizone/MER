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

test("blueprint library list/get through the frontend client", async () => {
	const blueprints = await lib.platformList(
		owner.tenantId,
		"website-packs",
		"/blueprints",
	);
	assert.ok(blueprints.length >= 25);
	assert.ok(blueprints.some((b) => b.code === "news"));
	const news = await lib.platformList(
		owner.tenantId,
		"website-packs",
		"/blueprints/news",
	);
	assert.equal(news[0]?.code, "news");
	assert.ok((news[0]?.modules as string[]).includes("content-cms"));
});

test("provision through platformAction and platformCreate", async () => {
	const report: any = await lib.platformAction(
		owner.tenantId,
		"website-packs",
		"/provision",
		{
			blueprintCode: "news",
			siteCode: `fe-tin-${suffix}`,
			siteName: "Tin FE",
			domains: [`fe-tin-${suffix}.example.vn`],
			locale: "vi",
			withSampleData: true,
		},
	);
	assert.equal(report.site.code, `fe-tin-${suffix}`);
	assert.deepEqual(report.createdContentTypes, [
		"bai-viet",
		"chuyen-muc",
		"trang-tinh",
	]);
	assert.ok(report.createdEntries.length > 0);

	const second: any = await lib.platformCreate(
		owner.tenantId,
		"website-packs",
		"/provision",
		{
			blueprintCode: "ecommerce",
			siteCode: `fe-shop-${suffix}`,
			siteName: "Shop FE",
			domains: [`fe-shop-${suffix}.example.vn`],
			withSampleData: false,
		},
	);
	assert.deepEqual(second.createdEntries, []);
	assert.ok(second.enabledModules.includes("pos-sales"));
});

test("errors: unknown blueprint and validation map to MerApiError", async () => {
	await assert.rejects(
		lib.platformList(
			owner.tenantId,
			"website-packs",
			`/blueprints/khong-co-${suffix}`,
		),
		(error: any) =>
			error.status === 404 && error.code === "BLUEPRINT_NOT_FOUND",
	);
	await assert.rejects(
		lib.platformAction(owner.tenantId, "website-packs", "/provision", {
			blueprintCode: "",
			siteCode: "Sai Code",
			siteName: "",
			domains: [],
		}),
		(error: any) =>
			error.status === 400 &&
			error.code === "VALIDATION_FAILED" &&
			error.details.fields.length >= 4,
	);
	await assert.rejects(
		lib.platformUpdate(
			owner.tenantId,
			"website-packs",
			"/blueprints/news",
			{},
		),
		/chưa được khai báo/,
	);
});
