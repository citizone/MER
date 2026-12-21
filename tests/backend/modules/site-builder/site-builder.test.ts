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
const domain = `site-${suffix}.example.vn`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/site-builder`;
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
async function createSite(code: string, dom: string) {
	const res = await req("POST", `${base}/sites`, {
		code,
		name: `Site ${code}`,
		domains: [dom],
		primaryDomain: dom,
		locale: "vi",
		timezone: "Asia/Ho_Chi_Minh",
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

test("route matrix: every site-builder route", async () => {
	const routes = await runRouteMatrix(api, "site-builder", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 10);
});

test("lifecycle: create draft, publish, suspend, public resolve follows status", async () => {
	const site = await createSite(`main-${suffix}`, domain);
	assert.equal(site.status, "draft");
	assert.deepEqual(site.domains, [domain]);
	assert.equal(site.primaryDomain, domain);
	assert.ok(site.theme.colors.primary);

	const got = await req("GET", `${base}/sites/${site.id}`);
	assert.equal(got.body.data.code, `main-${suffix}`);

	// Public resolve needs no session and reports the live status.
	let resolved = await api.request(
		"GET",
		`/public/sites/resolve?domain=${domain.toUpperCase()}`,
	);
	assert.equal(resolved.status, 200, JSON.stringify(resolved.body));
	assert.equal(resolved.body.data.site.id, site.id);
	assert.equal(resolved.body.data.tenantId, owner.tenantId);
	assert.equal(resolved.body.data.status, "draft");
	assert.ok(resolved.body.data.cssVariables["--mer-color-primary"]);

	const published = await req("POST", `${base}/sites/${site.id}/publish`, {
		actorId: other.accountId,
	});
	assert.equal(published.status, 201);
	assert.equal(published.body.data.status, "published");
	resolved = await api.request(
		"GET",
		`/public/sites/resolve?domain=${domain}`,
	);
	assert.equal(resolved.body.data.status, "published");

	const suspended = await req("POST", `${base}/sites/${site.id}/suspend`, {});
	assert.equal(suspended.body.data.status, "suspended");
	resolved = await api.request(
		"GET",
		`/public/sites/resolve?domain=${domain}`,
	);
	assert.equal(resolved.body.data.status, "suspended");

	expectError(
		await api.request(
			"GET",
			`/public/sites/resolve?domain=missing-${suffix}.example.vn`,
		),
		404,
		"SITE_DOMAIN_NOT_FOUND",
	);
	expectError(
		await api.request("GET", "/public/sites/resolve"),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await api.request(
			"GET",
			`/public/sites/resolve?domain=${encodeURIComponent("x' OR 1=1")}`,
		),
		400,
		"VALIDATION_FAILED",
	);
});

test("update + theme merge + figma handover", async () => {
	const site = await createSite(
		`theme-${suffix}`,
		`theme-${suffix}.example.vn`,
	);
	const renamed = await req("PATCH", `${base}/sites/${site.id}`, {
		name: "Tên mới",
		domains: [
			`theme-${suffix}.example.vn`,
			`www.theme-${suffix}.example.vn`,
		],
	});
	assert.equal(renamed.status, 200, JSON.stringify(renamed.body));
	assert.equal(renamed.body.data.name, "Tên mới");
	assert.equal(renamed.body.data.domains.length, 2);

	const theme = await req("PUT", `${base}/sites/${site.id}/theme`, {
		colors: { primary: "#FF0000" },
		radius: 12,
	});
	assert.equal(theme.status, 200, JSON.stringify(theme.body));
	assert.equal(theme.body.data.theme.colors.primary, "#ff0000");
	assert.equal(theme.body.data.cssVariables["--mer-radius"], "12px");
	const read = await req("GET", `${base}/sites/${site.id}/theme`);
	assert.equal(read.body.data.theme.radius, 12);

	const badTheme = await req("PUT", `${base}/sites/${site.id}/theme`, {
		colors: { primary: "do", background: "#12345" },
		fontFamily: "",
		fontSizeBase: 40,
		radius: -1,
		spacingUnit: 99,
	});
	expectError(badTheme, 400, "VALIDATION_FAILED");
	assert.equal(badTheme.body.error.details.fields.length, 6);
	// Failed theme update leaves the stored theme untouched.
	assert.equal(
		(await req("GET", `${base}/sites/${site.id}/theme`)).body.data.theme
			.radius,
		12,
	);

	const handover = await req(
		"GET",
		`${base}/sites/${site.id}/figma-handover`,
	);
	assert.equal(handover.status, 200);
	assert.equal(handover.body.data.breakpoints.length, 3);
	assert.ok(handover.body.data.acceptanceChecklist.length >= 5);
	assert.ok(
		handover.body.data.componentMap.some(
			(c: any) => c.component === "header",
		),
	);
});

test("validation: every bad field together, duplicates code/domain, unknown module", async () => {
	const bad = await req("POST", `${base}/sites`, {
		code: "Bad Code!",
		name: "",
		domains: ["khong-phai-hostname", "ok.example.vn", "OK.example.vn"],
		primaryDomain: "ngoai.example.vn",
		locale: "!!",
		timezone: "Sao/Hoa",
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const expected of [
		"code",
		"name",
		"domains[0]",
		"domains[2]",
		"primaryDomain",
		"locale",
		"timezone",
	]) {
		assert.ok(fields.includes(expected), `${expected} in ${fields}`);
	}
	for (const body of [
		{},
		{ code: null, name: null, domains: null },
		{ code: 42, name: [], domains: "x.example.vn" },
		{ code: `x-${suffix}`, name: "X", domains: [] },
		{
			code: `x-${suffix}`,
			name: "X",
			domains: [`x-${suffix}.example.vn`],
			modules: ["khong-ton-tai"],
		},
		{
			code: `x-${suffix}`,
			name: "x".repeat(5000),
			domains: [`x-${suffix}.example.vn`],
		},
	]) {
		const res = await req("POST", `${base}/sites`, body);
		assert.ok(
			res.status === 400 || res.status === 201,
			JSON.stringify(res.body).slice(0, 200),
		);
		if (res.status === 400) assertEnvelope(res.body, "site validation");
	}

	const site = await createSite(`dup-${suffix}`, `dup-${suffix}.example.vn`);
	expectError(
		await req("POST", `${base}/sites`, {
			code: `dup-${suffix}`,
			name: "Trùng mã",
			domains: [`khac-${suffix}.example.vn`],
		}),
		409,
		"SITE_CODE_DUPLICATE",
	);
	// Domain uniqueness is platform-wide, even across tenants.
	expectError(
		await req(
			"POST",
			`/orgs/${other.tenantId}/site-builder/sites`,
			{
				code: `other-${suffix}`,
				name: "Khác",
				domains: [`dup-${suffix}.example.vn`],
			},
			other.token,
		),
		409,
		"SITE_DOMAIN_DUPLICATE",
	);
	expectError(
		await req("PATCH", `${base}/sites/${site.id}`, {
			domains: [domain],
			primaryDomain: domain,
		}),
		409,
		"SITE_DOMAIN_DUPLICATE",
	);
});

test("list order, tenant isolation, not-found envelope", async () => {
	const list = await req("GET", `${base}/sites`);
	assert.equal(list.status, 200);
	const codes = list.body.data.map((s: any) => s.code);
	assert.deepEqual(codes, [...codes].sort());
	assert.ok(codes.includes(`main-${suffix}`));

	const mine = list.body.data[0];
	const otherList = await req(
		"GET",
		`/orgs/${other.tenantId}/site-builder/sites`,
		undefined,
		other.token,
	);
	assert.ok(!otherList.body.data.some((s: any) => s.id === mine.id));
	// Reading another tenant's site under one's own org is a 404, not a leak.
	expectError(
		await req(
			"GET",
			`/orgs/${other.tenantId}/site-builder/sites/${mine.id}`,
			undefined,
			other.token,
		),
		404,
		"SITE_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/sites/${randomUUID()}`),
		404,
		"SITE_NOT_FOUND",
	);
	expectError(
		await req(
			"POST",
			`${base}/sites/${encodeURIComponent("../../etc")}/publish`,
			{},
		),
		404,
		"SITE_NOT_FOUND",
	);
});
