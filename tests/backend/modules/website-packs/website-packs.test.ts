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

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/website-packs`;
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

test("route matrix: every website-packs route", async () => {
	const routes = await runRouteMatrix(api, "website-packs", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 3);
});

test("blueprints: library list sorted, get one, unknown/injection 404", async () => {
	const list = await req("GET", `${base}/blueprints`);
	assert.equal(list.status, 200);
	const codes = list.body.data.map((b: any) => b.code);
	assert.deepEqual(codes, [...codes].sort());
	assert.ok(codes.length >= 25, codes.join(","));
	for (const code of [
		"news",
		"ecommerce",
		"news-pro",
		"real-estate",
		"classifieds",
	]) {
		assert.ok(codes.includes(code), code);
	}
	const news = await req("GET", `${base}/blueprints/news`);
	assert.equal(news.body.data.code, "news");
	for (const core of [
		"platform-core",
		"site-builder",
		"content-cms",
		"headless-api",
	]) {
		assert.ok(news.body.data.modules.includes(core), core);
	}
	expectError(
		await req("GET", `${base}/blueprints/khong-co-${suffix}`),
		404,
		"BLUEPRINT_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/blueprints/${encodeURIComponent("../news")}`),
		404,
		"BLUEPRINT_NOT_FOUND",
	);
});

test("provision news: site, modules, content types and sample entries really created", async () => {
	const res = await req("POST", `${base}/provision`, {
		blueprintCode: "news",
		siteCode: `tin-${suffix}`,
		siteName: "Tin tức",
		domains: [`tin-${suffix}.example.vn`],
		locale: "vi",
		timezone: "Asia/Ho_Chi_Minh",
		actorId: other.accountId,
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assert.equal(res.body.data.blueprint.code, "news");
	assert.equal(res.body.data.site.code, `tin-${suffix}`);
	assert.deepEqual(res.body.data.createdContentTypes, [
		"bai-viet",
		"chuyen-muc",
		"trang-tinh",
	]);
	assert.ok(res.body.data.createdEntries.length > 0);
	assert.ok(res.body.data.enabledModules.includes("platform-seo"));

	// Real downstream state through the sibling module APIs.
	const sites = await req(
		"GET",
		`/orgs/${owner.tenantId}/site-builder/sites`,
	);
	assert.ok(sites.body.data.some((s: any) => s.code === `tin-${suffix}`));
	const types = await req("GET", `/orgs/${owner.tenantId}/content-cms/types`);
	assert.ok(types.body.data.some((t: any) => t.code === "bai-viet"));
	const entries = await req(
		"GET",
		`/orgs/${owner.tenantId}/content-cms/entries?typeCode=bai-viet`,
	);
	assert.ok(entries.body.data.total >= 2);

	// Second provision in the same tenant skips existing types/entries.
	const second = await req("POST", `${base}/provision`, {
		blueprintCode: "news",
		siteCode: `tin2-${suffix}`,
		siteName: "Tin hai",
		domains: [`tin2-${suffix}.example.vn`],
	});
	assert.equal(second.status, 201, JSON.stringify(second.body));
	assert.deepEqual(second.body.data.createdContentTypes, []);
	assert.deepEqual(second.body.data.skippedContentTypes, [
		"bai-viet",
		"chuyen-muc",
		"trang-tinh",
	]);
	assert.deepEqual(second.body.data.createdEntries, []);
});

test("provision ecommerce without sample data seeds no entries", async () => {
	const res = await req(
		"POST",
		`/orgs/${other.tenantId}/website-packs/provision`,
		{
			blueprintCode: "ecommerce",
			siteCode: `shop-${suffix}`,
			siteName: "Shop",
			domains: [`shop-${suffix}.example.vn`],
			withSampleData: false,
		},
		other.token,
	);
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assert.deepEqual(res.body.data.createdEntries, []);
	for (const slug of ["catalog-inventory", "pos-sales", "customer-crm"]) {
		assert.ok(res.body.data.enabledModules.includes(slug), slug);
	}
	const entries = await req(
		"GET",
		`/orgs/${other.tenantId}/content-cms/entries`,
		undefined,
		other.token,
	);
	assert.equal(entries.body.data.total, 0);
});

test("provision validation: all fields together, unknown blueprint, duplicate domain step", async () => {
	const bad = await req("POST", `${base}/provision`, {
		blueprintCode: "",
		siteCode: "Sai Code",
		siteName: "",
		domains: [],
		withSampleData: "yes",
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	assert.deepEqual(
		bad.body.error.details.fields.map((f: any) => f.field).sort(),
		["blueprintCode", "domains", "siteCode", "siteName", "withSampleData"],
	);
	for (const body of [
		{},
		{ blueprintCode: null, siteCode: null, siteName: null, domains: null },
		{ blueprintCode: 42, siteCode: [], siteName: {}, domains: "x" },
	]) {
		expectError(
			await req("POST", `${base}/provision`, body),
			400,
			"VALIDATION_FAILED",
		);
	}
	expectError(
		await req("POST", `${base}/provision`, {
			blueprintCode: `khong-co-${suffix}`,
			siteCode: `x-${suffix}`,
			siteName: "X",
			domains: [`x-${suffix}.example.vn`],
		}),
		404,
		"BLUEPRINT_NOT_FOUND",
	);
	const dupDomain = await req("POST", `${base}/provision`, {
		blueprintCode: "news",
		siteCode: `tin3-${suffix}`,
		siteName: "Tin ba",
		domains: [`tin-${suffix}.example.vn`],
	});
	expectError(dupDomain, 409, "SITE_DOMAIN_DUPLICATE");
	assert.equal(dupDomain.body.error.details.step, "create-site");
});
