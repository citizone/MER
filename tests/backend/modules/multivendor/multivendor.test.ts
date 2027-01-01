import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { runRouteMatrix } from "../../../support/route-matrix";

// Multivendor marketplace HTTP surface: systematic route matrix
// (unauth 401, cross-tenant 403, staff 403, owner never 5xx) plus
// bespoke public shopfront reads. Seller/KYC/money behaviour is
// covered against the repository in
// tests/contract/multivendor-marketplace.test.ts; no fake seller is
// seeded here.

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;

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

test("route matrix: every multivendor route", async () => {
	const routes = await runRouteMatrix(api, "multivendor", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 39);
});

test("multivendor: public shopfront is fail-closed without sellers", async () => {
	const shops = await api.request(
		"GET",
		`/orgs/${tenant}/multivendor/public/shops`,
		{},
	);
	assert.equal(shops.status, 200, JSON.stringify(shops.body));
	assert.deepEqual(shops.body.data, []);

	const missing = await api.request(
		"GET",
		`/orgs/${tenant}/multivendor/public/shops/no-such-shop`,
		{},
	);
	assert.ok([200, 404].includes(missing.status));
	if (missing.status === 200) assert.equal(missing.body.data, null);
});
