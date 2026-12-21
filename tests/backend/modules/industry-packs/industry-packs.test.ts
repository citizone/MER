import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

after(async () => {
	await api.close();
});
const base = () => `/orgs/${tenant}/industry-packs`;
async function req(
	method: string,
	path: string,
	body?: unknown,
	token: string = owner.token,
): Promise<ApiResponse> {
	return api.request(method, `${base()}${path}`, { token, body });
}
async function raw(
	method: string,
	path: string,
	body?: unknown,
	token: string = owner.token,
): Promise<ApiResponse> {
	return api.request(method, `/orgs/${tenant}${path}`, { token, body });
}
function data(r: ApiResponse, status?: number): any {
	if (status !== undefined)
		assert.equal(r.status, status, JSON.stringify(r.body));
	else
		assert.ok(
			r.status >= 200 && r.status < 300,
			`${r.status} ${JSON.stringify(r.body)}`,
		);
	assertEnvelope(r.body, "success");
	return r.body.data;
}
function err(r: ApiResponse, status: number, code?: string): any {
	assert.equal(r.status, status, JSON.stringify(r.body));
	assertEnvelope(r.body, "error");
	assert.equal(typeof r.body.error.code, "string");
	assert.ok(r.body.error.code.length > 0);
	if (code) assert.equal(r.body.error.code, code, JSON.stringify(r.body));
	return r.body.error;
}
function newestFirst(items: any[], field = "createdAt"): void {
	for (let i = 1; i < items.length; i++)
		assert.ok(
			items[i - 1][field] >= items[i][field],
			`newest-first at ${i}`,
		);
}

test("route matrix", async () => {
	const routes = await runRouteMatrix(api, "industry-packs", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 13, `routes=${routes.length}`);
});

test("catalogue, compare, apply idempotency, configuration, applications", async () => {
	const packs = data(await req("GET", ""));
	assert.ok(Array.isArray(packs) && packs.length >= 2);
	const code = packs[0].code;
	const otherCode = packs[1].code;
	assert.equal(data(await req("GET", `/${code}`)).code, code);
	err(await req("GET", "/no-such-pack"), 404, "PACK_NOT_FOUND");
	const cmp = data(await req("GET", `/compare?a=${code}&b=${otherCode}`));
	assert.equal(cmp.a, code);
	assert.equal(cmp.b, otherCode);
	assert.ok(Array.isArray(cmp.commonModules));
	const badCmp = await req("GET", "/compare?a=nope&b=alsono");
	assert.ok(badCmp.status >= 400 && badCmp.status < 500);
	const applied = data(
		await req("POST", `/${code}/apply`, { actorId: other.accountId }),
		201,
	);
	assert.equal(applied.packCode, code);
	assert.equal(applied.appliedBy, owner.accountId);
	const again = data(await req("POST", `/${code}/apply`, {}), 201);
	assert.equal(again.id, applied.id);
	err(await req("POST", "/no-such-pack/apply", {}), 404);
	const config = data(await req("GET", "/configuration"));
	assert.equal(config.tenantId, tenant);
	assert.ok(config.enabledModules.length > 0);
	assert.ok(config.applications.some((a: any) => a.id === applied.id));
	const apps = data(await req("GET", "/applications?page=1&pageSize=10"));
	assert.ok(apps.items.some((a: any) => a.id === applied.id));
	newestFirst(apps.items);
	// other tenant has its own (empty) configuration; staff denied
	const otherConfig = data(
		await api.request(
			"GET",
			`/orgs/${other.tenantId}/industry-packs/configuration`,
			{ token: other.token },
		),
	);
	assert.ok(!otherConfig.applications.some((a: any) => a.id === applied.id));
	err(
		await api.request("GET", `${base()}/configuration`, {
			token: other.token,
		}),
		403,
	);
	err(await req("GET", "", undefined, staff.token), 403);
});

test("starter kit, templates, import preview/commit, upgrade suggestions, features", async () => {
	const packs = data(await req("GET", ""));
	const code = packs[0].code;
	const kit = data(await req("POST", `/starter-kit/${code}`, {}), 201);
	assert.equal(kit.packCode, code);
	assert.ok(Array.isArray(kit.steps) && kit.steps.length > 0);
	const templates = data(await req("GET", `/templates/${code}`));
	assert.ok(
		Array.isArray(templates.reports) && Array.isArray(templates.documents),
	);
	err(await req("GET", "/templates/no-such-pack"), 404);
	const preview = data(
		await req("POST", "/import-preview", {
			entity: "product",
			rows: [
				{ sku: "IMP-1", name: "Imported", price: 10000 },
				{ name: "missing sku" },
			],
		}),
		201,
	);
	assert.equal(preview.totalRows, 2);
	assert.ok(preview.errorCount >= 1 || preview.errors.length >= 1);
	const committed = data(
		await req("POST", `/import-preview/${preview.id}/commit`, {}),
	);
	assert.ok(committed);
	err(await req("POST", `/import-preview/${preview.id}/commit`, {}), 409);
	err(
		await req("POST", "/import-preview", { entity: "product", rows: [] }),
		400,
	);
	err(
		await req("POST", "/import-preview", {
			entity: "aliens",
			rows: [{ sku: "x" }],
		}),
		400,
	);
	err(
		await req("POST", "/import-preview", {
			entity: "product",
			rows: "not-array",
		}),
		400,
	);
	err(await req("POST", `/import-preview/${randomUUID()}/commit`, {}), 404);
	const suggestions = data(
		await req("POST", "/upgrade-suggestions", {
			ordersPerMonth: 10000,
			products: 5000,
			users: 50,
			branches: 5,
		}),
	);
	assert.ok(Array.isArray(suggestions.suggestions));
	for (const body of [
		{ ordersPerMonth: -1 },
		{ ordersPerMonth: "many" },
		{ users: 1.5 },
	]) {
		const r = await req("POST", "/upgrade-suggestions", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 100)}`,
		);
	}
	// feature toggle must belong to the pack
	const feature = kit.features[0];
	assert.ok(feature, "starter kit exposes features");
	const toggled = data(
		await req("POST", "/features", {
			storeId: "store-1",
			packCode: code,
			feature,
			enabled: true,
		}),
		201,
	);
	assert.equal(toggled.enabled, true);
	const off = data(
		await req("POST", "/features", {
			storeId: "store-1",
			packCode: code,
			feature,
			enabled: false,
		}),
		201,
	);
	assert.equal(off.enabled, false);
	const features = data(await req("GET", "/features?storeId=store-1"));
	assert.ok(features.some((f: any) => f.feature === feature));
	err(
		await req("POST", "/features", {
			storeId: "s",
			packCode: code,
			feature: "not-a-feature",
			enabled: true,
		}),
		400,
	);
	err(
		await req("POST", "/features", {
			storeId: "s",
			packCode: code,
			feature,
			enabled: "yes",
		}),
		400,
	);
	err(await req("POST", "/features", {}), 400);
});
