import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

// Group I module product-insights: RESTful CRUD per resource, seeded select
// defaults, FK integrity, tenant isolation, idempotent create and
// attack-shaped input rejection, over the real HTTP surface.

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/product-insights`;
});
after(async () => {
	await api.close();
});
function req(
	method: string,
	path: string,
	body?: unknown,
	token: string = owner.token,
	headers?: Record<string, string>,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body, headers });
}

test("route matrix: every product-insights route", async () => {
	const routes = await runRouteMatrix(api, "product-insights", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 18);
});

test("product-insights: CRUD with seeded defaults, FK, search, isolation", async () => {
	const created = await req("POST", `${base}/metrics`, { code: "active-tenants", name: "Tenant đang hoạt động" });
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const parent = created.body.data;
	assert.equal(parent.unit, "count");
	assert.equal(parent.direction, "higher-better");

	const childRes = await req("POST", `${base}/snapshots`, {
		metricId: parent.id,
		...{ periodLabel: "2027-01", value: 42 },
	});
	assert.equal(childRes.status, 201, JSON.stringify(childRes.body));
	const child = childRes.body.data;
	assert.equal(child.source, "manual");

	// FK to a missing parent is rejected, never stored dangling.
	const dangling = await req("POST", `${base}/snapshots`, {
		metricId: "missing-parent",
		...{ periodLabel: "2027-01", value: 42 },
	});
	assert.equal(dangling.status, 400);
	assertEnvelope(dangling.body, "VALIDATION_FAILED");

	// Diacritic-insensitive search finds the parent.
	const found = await req(
		"GET",
		`${base}/metrics?search=${encodeURIComponent("dang hoat dong")}`,
	);
	assert.equal(found.status, 200);
	assert.ok(found.body.data.some((row: { id: string }) => row.id === parent.id));

	// Detail + update round-trip.
	const detail = await req("GET", `${base}/metrics/${parent.id}`);
	assert.equal(detail.body.data.id, parent.id);
	const patchedRes = await req("PATCH", `${base}/metrics/${parent.id}`, { targetValue: 100 });
	assert.equal(patchedRes.status, 200, JSON.stringify(patchedRes.body));
	const patched = patchedRes.body.data;
	assert.equal(patched.targetValue, 100);

	// Cross-tenant read is a 404, never a leak.
	const foreign = await req(
		"GET",
		`${base}/metrics/${parent.id}`,
		undefined,
		other.token,
	);
	assert.ok([403, 404].includes(foreign.status));

	// Parent with children cannot be deleted under them.
	const blocked = await req("DELETE", `${base}/metrics/${parent.id}`);
	assert.equal(blocked.status, 409);
	assertEnvelope(blocked.body, "RECORD_IN_USE");

	assert.equal((await req("DELETE", `${base}/snapshots/${child.id}`)).status, 200);
	assert.equal((await req("DELETE", `${base}/metrics/${parent.id}`)).status, 200);
	assert.equal((await req("GET", `${base}/metrics/${parent.id}`)).status, 404);
});

test("product-insights: validation, idempotency, summary and options", async () => {
	const invalid = await req("POST", `${base}/metrics`, { code: "x", name: "Y", unit: "nope" });
	assert.equal(invalid.status, 400);
	assertEnvelope(invalid.body, "VALIDATION_FAILED");
	assert.ok(invalid.body.error.details.fields.length >= 1);

	const dangerous = await req(
		"POST",
		`${base}/metrics`,
		JSON.parse('{"__proto__": {"polluted": true}}'),
	);
	assert.equal(dangerous.status, 400);
	assert.equal(({} as Record<string, unknown>).polluted, undefined);

	const headers = { "idempotency-key": "product-insights-seed-key" };
	const first = await req("POST", `${base}/metrics`, { code: "active-tenants", name: "Tenant đang hoạt động" }, owner.token, headers);
	const retry = await req("POST", `${base}/metrics`, { code: "active-tenants", name: "Tenant đang hoạt động" }, owner.token, headers);
	assert.equal(first.status, 201);
	assert.equal(retry.body.data.id, first.body.data.id);

	const summary = await req("GET", `${base}/summary`);
	assert.equal(summary.status, 200);
	assert.equal(summary.body.data.module, "product-insights");
	assert.ok(summary.body.data.total >= 1);

	const options = await req("GET", `${base}/options`);
	assert.equal(options.status, 200);
	assert.ok(Object.keys(options.body.data).length >= 3);
});
