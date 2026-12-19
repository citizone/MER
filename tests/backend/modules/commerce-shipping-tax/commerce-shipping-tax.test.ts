import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();

const base = () => `/orgs/${tenant}/commerce-shipping-tax`;

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

describe("commerce-shipping-tax route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "commerce-shipping-tax", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 18, `routes=${routes.length}`);
	});
});

describe("commerce-shipping-tax zones, methods, tax, quote", () => {
	test("zone/method/tax-class CRUD with quote + tax calculation", async () => {
		const zone = await api.request("POST", `${base()}/zones`, {
			token: owner.token,
			body: {
				name: `TP.HCM ${suffix}`,
				provinces: ["TP. Hồ Chí Minh"],
				sortOrder: 1,
				active: true,
			},
		});
		assert.equal(zone.status, 201, JSON.stringify(zone.body));
		assertEnvelope(zone.body, "create zone");
		const zoneId = zone.body.data.id;

		const zones = await api.request("GET", `${base()}/zones`, {
			token: owner.token,
		});
		assert.equal(zones.status, 200);
		const zoneGot = await api.request("GET", `${base()}/zones/${zoneId}`, {
			token: owner.token,
		});
		assert.equal(zoneGot.status, 200);
		const zonePatched = await api.request(
			"PATCH",
			`${base()}/zones/${zoneId}`,
			{ token: owner.token, body: { sortOrder: 2 } },
		);
		assert.equal(zonePatched.status, 200);

		const method = await api.request("POST", `${base()}/methods`, {
			token: owner.token,
			body: {
				name: `Giao tiêu chuẩn ${suffix}`,
				zoneId,
				kind: "flat",
				baseFeeVnd: 20_000,
				estimatedDaysMin: 1,
				estimatedDaysMax: 2,
				sortOrder: 1,
				active: true,
			},
		});
		assert.equal(method.status, 201, JSON.stringify(method.body));
		const methodId = method.body.data.id;
		const methods = await api.request("GET", `${base()}/methods`, {
			token: owner.token,
		});
		assert.equal(methods.status, 200);
		const methodGot = await api.request(
			"GET",
			`${base()}/methods/${methodId}`,
			{ token: owner.token },
		);
		assert.equal(methodGot.status, 200);
		const methodPatched = await api.request(
			"PATCH",
			`${base()}/methods/${methodId}`,
			{ token: owner.token, body: { baseFeeVnd: 22_000 } },
		);
		assert.equal(methodPatched.status, 200);

		const quote = await api.request("POST", `${base()}/quote`, {
			token: owner.token,
			body: { subtotalVnd: 500_000, province: "TP. Hồ Chí Minh" },
		});
		assert.equal(quote.status, 201, JSON.stringify(quote.body));
		assert.ok(
			quote.body.data.options.some(
				(option: any) => option.feeVnd === 22_000,
			),
			JSON.stringify(quote.body.data),
		);

		const taxClass = await api.request("POST", `${base()}/tax-classes`, {
			token: owner.token,
			body: { name: `VAT 10% ${suffix}`, ratePercent: 10, active: true },
		});
		assert.equal(taxClass.status, 201, JSON.stringify(taxClass.body));
		const taxClassId = taxClass.body.data.id;
		const taxClasses = await api.request("GET", `${base()}/tax-classes`, {
			token: owner.token,
		});
		assert.equal(taxClasses.status, 200);
		const taxGot = await api.request(
			"GET",
			`${base()}/tax-classes/${taxClassId}`,
			{ token: owner.token },
		);
		assert.equal(taxGot.status, 200);
		const taxPatched = await api.request(
			"PATCH",
			`${base()}/tax-classes/${taxClassId}`,
			{ token: owner.token, body: { ratePercent: 8 } },
		);
		assert.equal(taxPatched.status, 200);

		const tax = await api.request("POST", `${base()}/tax/calculate`, {
			token: owner.token,
			body: { taxClassId, amountVnd: 1_000_000, priceIncludesTax: false },
		});
		assert.equal(tax.status, 201, JSON.stringify(tax.body));
		assert.equal(tax.body.data.taxVnd, 80_000);

		const dashboard = await api.request("GET", `${base()}/dashboard`, {
			token: owner.token,
		});
		assert.equal(dashboard.status, 200);

		const methodDeleted = await api.request(
			"DELETE",
			`${base()}/methods/${methodId}`,
			{ token: owner.token },
		);
		assert.equal(methodDeleted.status, 200);
		const taxDeleted = await api.request(
			"DELETE",
			`${base()}/tax-classes/${taxClassId}`,
			{ token: owner.token },
		);
		assert.equal(taxDeleted.status, 200);
		const zoneDeleted = await api.request(
			"DELETE",
			`${base()}/zones/${zoneId}`,
			{ token: owner.token },
		);
		assert.equal(zoneDeleted.status, 200);
	});
});
