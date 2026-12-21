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
const sku = (name: string) => `${name}-${suffix}`;

function base() {
	return `/orgs/${tenant}/products`;
}
async function createProduct(body: Record<string, unknown>) {
	const res = await api.request("POST", base(), { token: owner.token, body });
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

describe("catalog route matrix", () => {
	test("every route: unauth 401, cross-tenant 403, staff 403, owner no 5xx", async () => {
		const routes = await runRouteMatrix(api, "catalog", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 19, `routes=${routes.length}`);
	});
});

describe("catalog lifecycle", () => {
	test("create/get/list/search/pagination newest-first, update, soft close", async () => {
		const a = await createProduct({
			sku: sku("ALPHA"),
			name: `Alpha Widget ${suffix}`,
			brandName: "Acme",
			categoryId: "cat-widgets",
			attributeValues: { color: "red" },
			baseUnit: "cai",
			unitConversions: [{ unit: "hop", factor: 12 }],
		});
		assert.equal(a.status, "active");
		assert.equal(a.tenantId, tenant);
		assert.ok(typeof a.createdAt === "number" && a.createdAt > 0);
		const b = await createProduct({ sku: sku("BETA"), name: `Beta Widget ${suffix}` });
		const c = await createProduct({ sku: sku("GAMMA"), name: `Gamma Gadget ${suffix}` });

		const got = await api.request("GET", `${base()}/${a.id}`, { token: owner.token });
		assert.equal(got.status, 200);
		assertEnvelope(got.body, "get product");
		assert.equal(got.body.data.sku, sku("ALPHA"));
		assert.deepEqual(got.body.data.unitConversions, [{ unit: "hop", factor: 12 }]);

		const list = await api.request("GET", `${base()}?q=Widget%20${suffix}&page=1&pageSize=1`, {
			token: owner.token,
		});
		assert.equal(list.status, 200);
		assert.equal(list.body.data.total, 2);
		assert.equal(list.body.data.items.length, 1);
		assert.equal(list.body.data.items[0].id, b.id, "newest first");
		const page2 = await api.request("GET", `${base()}?q=Widget%20${suffix}&page=2&pageSize=1`, {
			token: owner.token,
		});
		assert.equal(page2.body.data.items[0].id, a.id);

		const patched = await api.request("PATCH", `${base()}/${c.id}`, {
			token: owner.token,
			body: { name: `Gamma Gadget Pro ${suffix}`, condition: "used", grading: "B", warrantyMonths: 6 },
		});
		assert.equal(patched.status, 200, JSON.stringify(patched.body));
		assert.equal(patched.body.data.grading, "B");

		const closed = await api.request("DELETE", `${base()}/${c.id}`, { token: owner.token });
		assert.equal(closed.status, 200);
		assert.equal(closed.body.data.status, "closed");
		const closedAgain = await api.request("DELETE", `${base()}/${c.id}`, { token: owner.token });
		assert.equal(closedAgain.status, 200, "soft close is idempotent");
		const activeOnly = await api.request("GET", `${base()}?status=active&q=${suffix}`, {
			token: owner.token,
		});
		assert.ok(activeOnly.body.data.items.every((p: any) => p.status === "active"));
		const closedOnly = await api.request("GET", `${base()}?status=closed&q=${suffix}`, {
			token: owner.token,
		});
		assert.deepEqual(closedOnly.body.data.items.map((p: any) => p.id), [c.id]);
	});

	test("duplicate SKU conflicts (product and variant namespace), other tenant may reuse", async () => {
		const dup = await api.request("POST", base(), {
			token: owner.token,
			body: { sku: sku("ALPHA"), name: "Duplicate" },
		});
		assert.equal(dup.status, 409);
		assertEnvelope(dup.body, "duplicate");
		assert.equal(typeof dup.body.error.code, "string");

		const otherTenantProduct = await api.request(
			"POST",
			`/orgs/${other.tenantId}/products`,
			{ token: other.token, body: { sku: sku("ALPHA"), name: "Other tenant alpha" } },
		);
		assert.equal(otherTenantProduct.status, 201);
		// Tenant isolation: owner cannot read other tenant's product id via own org.
		const leak = await api.request("GET", `${base()}/${otherTenantProduct.body.data.id}`, {
			token: owner.token,
		});
		assert.equal(leak.status, 404);
	});

	test("validation boundaries: empty/null/wrong-type/oversized/injection-shaped", async () => {
		const cases: unknown[] = [
			{},
			null,
			{ sku: "", name: "x" },
			{ sku: sku("V1"), name: "" },
			{ sku: 123, name: "x" },
			{ sku: sku("V2"), name: 42 },
			{ sku: sku("V3"), name: "x".repeat(10001) },
			{ sku: "'; DROP TABLE catalog_products; --", name: "x" },
			{ sku: sku("V4"), name: "x", condition: "broken" },
			{ sku: sku("V5"), name: "x", condition: "new", grading: "A" },
			{ sku: sku("V6"), name: "x", warrantyMonths: -1 },
			{ sku: sku("V7"), name: "x", attributeValues: { color: 5 } },
			{ sku: sku("V8"), name: "x", attributeValues: [1, 2] },
			{ sku: sku("V9"), name: "x", productType: "spaceship" },
			{ sku: sku("V10"), name: "x", barcode: "!!" },
			{ sku: sku("V11"), name: "x", baseUnit: "cai", unitConversions: [{ unit: "cai", factor: 1 }] },
			{ sku: sku("V12"), name: "x", unitConversions: [{ unit: "hop", factor: 0 }] },
			{ sku: sku("V13"), name: "x", buildSpec: { assemblyFee: 0, slots: [], rules: [] } },
		];
		for (const body of cases) {
			const res = await api.request("POST", base(), { token: owner.token, body });
			assert.equal(res.status, 400, `${JSON.stringify(body)?.slice(0, 80)} -> ${res.status} ${JSON.stringify(res.body).slice(0, 160)}`);
			assertEnvelope(res.body, "validation");
		}
		// Injection-shaped search is a literal search, not an error/leak.
		const search = await api.request(
			"GET",
			`${base()}?q=${encodeURIComponent("' OR 1=1 --")}`,
			{ token: owner.token },
		);
		assert.equal(search.status, 200);
		assert.equal(search.body.data.total, 0);
		// Unknown product / malformed id
		const missing = await api.request("GET", `${base()}/${randomUUID()}`, { token: owner.token });
		assert.equal(missing.status, 404);
		assertEnvelope(missing.body, "missing");
		const malformed = await api.request("GET", `${base()}/not-a-uuid`, { token: owner.token });
		assert.equal(malformed.status, 400);
	});

	test("variants lifecycle + duplicate/price validation + tenant isolation", async () => {
		const product = await createProduct({ sku: sku("VARP"), name: `Variant host ${suffix}` });
		const v1 = await api.request("POST", `${base()}/${product.id}/variants`, {
			token: owner.token,
			body: { sku: sku("VARP-RED"), attributes: { color: "red" }, price: 100000, compareAtPrice: 120000 },
		});
		assert.equal(v1.status, 201, JSON.stringify(v1.body));
		const v2 = await api.request("POST", `${base()}/${product.id}/variants`, {
			token: owner.token,
			body: { sku: sku("VARP-BLUE"), attributes: { color: "blue" }, price: 110000 },
		});
		assert.equal(v2.status, 201);

		const list = await api.request("GET", `${base()}/${product.id}/variants`, { token: owner.token });
		assert.equal(list.status, 200);
		assert.deepEqual(list.body.data.map((v: any) => v.id), [v2.body.data.id, v1.body.data.id], "newest first");

		const dupVariant = await api.request("POST", `${base()}/${product.id}/variants`, {
			token: owner.token,
			body: { sku: sku("VARP-RED"), price: 1 },
		});
		assert.equal(dupVariant.status, 409);
		const dupProductSku = await api.request("POST", `${base()}/${product.id}/variants`, {
			token: owner.token,
			body: { sku: sku("VARP"), price: 1 },
		});
		assert.equal(dupProductSku.status, 409);
		for (const body of [{ sku: sku("VX"), price: -5 }, { sku: sku("VY"), price: "100" }, { price: null }, null]) {
			const res = await api.request("POST", `${base()}/${product.id}/variants`, {
				token: owner.token,
				body,
			});
			assert.ok(res.status === 400 || res.status === 409, `${JSON.stringify(body)} -> ${res.status}`);
			assert.ok(res.status < 500);
		}

		const patched = await api.request(
			"PATCH",
			`${base()}/${product.id}/variants/${v1.body.data.id}`,
			{ token: owner.token, body: { price: 90000 } },
		);
		assert.equal(patched.status, 200);
		assert.equal(patched.body.data.price, 90000);
		const got = await api.request("GET", `${base()}/${product.id}/variants/${v1.body.data.id}`, {
			token: owner.token,
		});
		assert.equal(got.body.data.price, 90000);
		// Variant under wrong product is not visible.
		const wrongHost = await createProduct({ sku: sku("VARQ"), name: `Other host ${suffix}` });
		const cross = await api.request("GET", `${base()}/${wrongHost.id}/variants/${v1.body.data.id}`, {
			token: owner.token,
		});
		assert.equal(cross.status, 404);
		const closed = await api.request("DELETE", `${base()}/${product.id}/variants/${v2.body.data.id}`, {
			token: owner.token,
		});
		assert.equal(closed.body.data.status, "closed");
	});

	test("sku rules generate SKUs; invalid rule rejected; actor spoofing ignored", async () => {
		const rule = await api.request("POST", `${base()}/sku-rules`, {
			token: owner.token,
			body: { prefix: `GEN${suffix.slice(0, 4)}`, sequenceWidth: 4, separator: "-" },
		});
		assert.equal(rule.status, 201, JSON.stringify(rule.body));
		const rules = await api.request("GET", `${base()}/sku-rules`, { token: owner.token });
		assert.ok(rules.body.data.some((r: any) => r.prefix === `GEN${suffix.slice(0, 4)}`));
		const generated = await createProduct({ name: `Generated sku ${suffix}`, actorId: other.accountId });
		assert.match(generated.sku, new RegExp(`^GEN${suffix.slice(0, 4)}-\\d{4}$`));
		const generated2 = await createProduct({ name: `Generated sku 2 ${suffix}` });
		assert.notEqual(generated2.sku, generated.sku);
		for (const body of [{ prefix: "bad prefix!" }, { prefix: "OK", sequenceWidth: 99 }, {}, null]) {
			const res = await api.request("POST", `${base()}/sku-rules`, { token: owner.token, body });
			assert.equal(res.status, 400, JSON.stringify(body));
		}
	});

	test("build-spec/combo-spec PUT, build quote, combo availability, convert quantity", async () => {
		const compA = await createProduct({ sku: sku("CPU1"), name: `CPU ${suffix}` });
		await api.request("POST", `${base()}/${compA.id}/variants`, {
			token: owner.token,
			body: { sku: sku("CPU1-V"), price: 5000000 },
		});
		const build = await createProduct({ sku: sku("BUILD"), name: `Build ${suffix}` });
		const putBuild = await api.request("PUT", `${base()}/${build.id}/build-spec`, {
			token: owner.token,
			body: {
				assemblyFee: 200000,
				slots: [{ key: "cpu", label: "CPU", required: true, componentSkus: [sku("CPU1-V")] }],
				rules: [],
			},
		});
		assert.equal(putBuild.status, 200, JSON.stringify(putBuild.body));
		assert.equal(putBuild.body.data.productType, "configurable-build");
		assert.equal(putBuild.body.data.buildSpec.assemblyFee, 200000);

		const quote = await api.request("POST", `${base()}/${build.id}/build-quote`, {
			token: owner.token,
			body: { selections: [{ slotKey: "cpu", sku: sku("CPU1-V") }] },
		});
		assert.equal(quote.status, 201, JSON.stringify(quote.body));
		assert.equal(quote.body.data.valid, true);
		assert.equal(quote.body.data.totalPrice, 5200000);
		const badQuote = await api.request("POST", `${base()}/${build.id}/build-quote`, {
			token: owner.token,
			body: { selections: [{ slotKey: "cpu", sku: sku("NOPE") }] },
		});
		assert.equal(badQuote.status, 201);
		assert.equal(badQuote.body.data.valid, false);
		assert.ok(badQuote.body.data.violations.length > 0);

		const invalidBuild = await api.request("PUT", `${base()}/${build.id}/build-spec`, {
			token: owner.token,
			body: { assemblyFee: -1, slots: [], rules: [] },
		});
		assert.equal(invalidBuild.status, 400);
		const afterInvalid = await api.request("GET", `${base()}/${build.id}`, { token: owner.token });
		assert.equal(afterInvalid.body.data.buildSpec.assemblyFee, 200000, "failed PUT must not mutate");

		const combo = await createProduct({ sku: sku("COMBO"), name: `Combo ${suffix}` });
		const putCombo = await api.request("PUT", `${base()}/${combo.id}/combo-spec`, {
			token: owner.token,
			body: { components: [{ sku: sku("CPU1-V"), quantity: 2 }], price: 9000000 },
		});
		assert.equal(putCombo.status, 200, JSON.stringify(putCombo.body));
		assert.equal(putCombo.body.data.productType, "combo");
		assert.equal(putCombo.body.data.comboSpec.version, 1);
		const putCombo2 = await api.request("PUT", `${base()}/${combo.id}/combo-spec`, {
			token: owner.token,
			body: { components: [{ sku: sku("CPU1-V"), quantity: 1 }], price: 4800000, version: 99 },
		});
		assert.equal(putCombo2.body.data.comboSpec.version, 2, "server owns version");
		const availability = await api.request("GET", `${base()}/${combo.id}/combo-availability`, {
			token: owner.token,
		});
		assert.equal(availability.status, 200, JSON.stringify(availability.body));
		assert.equal(availability.body.data.sku, sku("COMBO"));
		const invalidCombo = await api.request("PUT", `${base()}/${combo.id}/combo-spec`, {
			token: owner.token,
			body: { components: [], price: 1 },
		});
		assert.equal(invalidCombo.status, 400);
		const nullCombo = await api.request("PUT", `${base()}/${combo.id}/combo-spec`, {
			token: owner.token,
			body: null,
		});
		assert.equal(nullCombo.status, 400);

		const unitProduct = await createProduct({
			sku: sku("UNIT"),
			name: `Unit ${suffix}`,
			baseUnit: "cai",
			unitConversions: [{ unit: "hop", factor: 12 }],
		});
		const converted = await api.request("POST", `${base()}/${unitProduct.id}/convert-quantity`, {
			token: owner.token,
			body: { quantity: 2, fromUnit: "hop", toUnit: "cai" },
		});
		assert.equal(converted.status, 201, JSON.stringify(converted.body));
		assert.equal(converted.body.data.baseQuantity ?? converted.body.data.quantity, 24);
		for (const body of [{ quantity: -1, fromUnit: "hop" }, { quantity: "2" }, { quantity: 1, fromUnit: "parsec" }, null, {}]) {
			const res = await api.request("POST", `${base()}/${unitProduct.id}/convert-quantity`, {
				token: owner.token,
				body,
			});
			assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status} ${JSON.stringify(res.body).slice(0, 120)}`);
		}
	});

	test("faceted search + facets filter by brand/price/attributes", async () => {
		const host = await createProduct({
			sku: sku("FACET"),
			name: `Facet phone ${suffix}`,
			brandName: `FacetBrand${suffix}`,
			categoryId: `cat-${suffix}`,
			attributeValues: { color: "black" },
		});
		await api.request("POST", `${base()}/${host.id}/variants`, {
			token: owner.token,
			body: { sku: sku("FACET-V"), attributes: { color: "black" }, price: 3000000 },
		});
		const search = await api.request(
			"GET",
			`${base()}/search?q=${encodeURIComponent(`Facet phone ${suffix}`)}&priceMax=4000000`,
			{ token: owner.token },
		);
		assert.equal(search.status, 200, JSON.stringify(search.body));
		assert.ok(search.body.data.items.some((i: any) => i.sku === sku("FACET-V")));
		const filteredOut = await api.request(
			"GET",
			`${base()}/search?q=${encodeURIComponent(`Facet phone ${suffix}`)}&priceMax=100`,
			{ token: owner.token },
		);
		assert.ok(!filteredOut.body.data.items.some((i: any) => i.sku === sku("FACET-V")));
		const facets = await api.request("GET", `${base()}/facets?q=${suffix}`, { token: owner.token });
		assert.equal(facets.status, 200);
		assert.ok(Array.isArray(facets.body.data.facets));
	});
});
