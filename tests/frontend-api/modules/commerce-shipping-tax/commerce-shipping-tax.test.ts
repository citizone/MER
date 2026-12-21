/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let lib: typeof import("../../../../frontend/src/lib/mer/commerce.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/commerce.js");
});

describe("commerce-shipping-tax frontend-api", () => {
	test("generic CRUD + lists + dashboard for zones/methods/tax-classes", async () => {
		const zone = await lib.commerceCreate<any>(tenant, "commerce-shipping-tax", "zones", {
			name: `FE zone ${suffix}`, provinces: ["Huế"], sortOrder: 1, active: true,
		});
		const zones = await lib.listShippingZones(tenant);
		assert.ok(zones.some((z) => z.id === zone.id));

		const method = await lib.commerceCreate<any>(tenant, "commerce-shipping-tax", "methods", {
			name: `FE ship ${suffix}`, zoneId: zone.id, kind: "flat", baseFeeVnd: 30_000,
			estimatedDaysMin: 2, estimatedDaysMax: 3, sortOrder: 1, active: true,
		});
		const methods = await lib.listShippingMethods(tenant);
		assert.ok(methods.some((m) => m.id === method.id));
		const updated = await lib.commerceUpdate<any>(
			tenant, "commerce-shipping-tax", "methods", method.id, { baseFeeVnd: 32_000 },
		);
		assert.equal(updated.baseFeeVnd, 32_000);

		const taxClass = await lib.commerceCreate<any>(tenant, "commerce-shipping-tax", "tax-classes", {
			name: `FE VAT ${suffix}`, ratePercent: 10, active: true,
		});
		const taxClasses = await lib.listTaxClasses(tenant);
		assert.ok(taxClasses.some((t) => t.id === taxClass.id));

		const dashboard = await lib.shippingTaxDashboard(tenant);
		assert.ok(dashboard !== null && typeof dashboard === "object");

		await lib.commerceDelete(tenant, "commerce-shipping-tax", "methods", method.id);
		await lib.commerceDelete(tenant, "commerce-shipping-tax", "tax-classes", taxClass.id);
		await lib.commerceDelete(tenant, "commerce-shipping-tax", "zones", zone.id);
	});
});
