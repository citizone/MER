/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let lib: typeof import("../../../../frontend/src/lib/mer/catalog.js");
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/catalog.js");
});

describe("catalog frontend-api", () => {
	test("org id + product CRUD mapping, pagination newest-first, errors", async () => {
		assert.equal(lib.catalogOrgId(), tenant);
		const a = await lib.createProduct(tenant, {
			sku: sku("FE-ALPHA"), name: `FE Alpha ${suffix}`, brandName: "Acme",
			categoryId: "cat-widgets", attributeValues: { color: "red" },
			baseUnit: "cai", unitConversions: [{ unit: "hop", factor: 12 }],
		});
		assert.equal(a.sku, sku("FE-ALPHA"));
		assert.equal(a.tenantId, tenant);
		assert.ok(typeof a.createdAt === "number" && a.createdAt > 0);
		const b = await lib.createProduct(tenant, { sku: sku("FE-BETA"), name: `FE Beta ${suffix}` });
		const got = await lib.getProduct(tenant, a.id);
		assert.deepEqual(got.unitConversions, [{ unit: "hop", factor: 12 }]);
		const page = await lib.listProducts(tenant, { q: suffix }, 1, 1);
		assert.equal(page.total, 2);
		assert.equal(page.items.length, 1);
		assert.equal(page.items[0]!.id, b.id, "newest first");
		const updated = await lib.updateProduct(tenant, a.id, { name: `FE Alpha 2 ${suffix}` });
		assert.equal(updated.name, `FE Alpha 2 ${suffix}`);
		await assert.rejects(
			() => lib.createProduct(tenant, { sku: sku("FE-ALPHA"), name: "dup" }),
			(e: any) => e.status === 409,
		);
		await assert.rejects(
			() => lib.createProduct(tenant, { sku: "'; DROP TABLE--", name: "x" }),
			(e: any) => e.status === 400 && typeof e.code === "string",
		);
		await assert.rejects(
			() => lib.getProduct(tenant, randomUUID()),
			(e: any) => e.status === 404,
		);
		const closed = await lib.deleteProduct(tenant, b.id);
		assert.equal(closed.status, "closed");
	});

	test("variants, build/combo spec, quote, availability, convert", async () => {
		const comp = await lib.createProduct(tenant, { sku: sku("FE-CPU"), name: `FE CPU ${suffix}` });
		const variant = await lib.createVariant(tenant, comp.id, { sku: sku("FE-CPU-V"), price: 5000000 });
		assert.equal(variant.productId, comp.id);
		const variants = await lib.listVariants(tenant, comp.id, 1, 20);
		assert.ok(variants.items.some((v) => v.id === variant.id));
		const patched = await lib.updateVariant(tenant, comp.id, variant.id, { price: 5100000 });
		assert.equal(patched.price, 5100000);
		await assert.rejects(
			() => lib.createVariant(tenant, comp.id, { sku: sku("FE-CPU-V"), price: 1 }),
			(e: any) => e.status === 409,
		);

		const build = await lib.createProduct(tenant, { sku: sku("FE-BUILD"), name: `FE Build ${suffix}` });
		const withSpec = await lib.setBuildSpec(tenant, build.id, {
			assemblyFee: 200000,
			slots: [{ key: "cpu", label: "CPU", required: true, componentSkus: [sku("FE-CPU-V")] } as any],
			rules: [],
		});
		assert.equal(withSpec.productType, "configurable-build");
		assert.equal(withSpec.buildSpec?.assemblyFee, 200000);
		const quote = await lib.buildQuote(tenant, build.id, [{ slotKey: "cpu", sku: sku("FE-CPU-V") }]);
		assert.equal(quote.valid, true);
		assert.equal(quote.totalPrice, 5300000);
		await assert.rejects(
			() => lib.setBuildSpec(tenant, build.id, { assemblyFee: -1, slots: [], rules: [] }),
			(e: any) => e.status === 400,
		);

		const combo = await lib.createProduct(tenant, { sku: sku("FE-COMBO"), name: `FE Combo ${suffix}` });
		const comboSet = await lib.setComboSpec(tenant, combo.id, {
			components: [{ sku: sku("FE-CPU-V"), quantity: 2 }], price: 9000000,
		});
		assert.equal(comboSet.productType, "combo");
		assert.equal(comboSet.comboSpec?.version, 1);
		const availability = await lib.getComboAvailability(tenant, combo.id);
		assert.equal(availability.sku, sku("FE-COMBO"));

		const unit = await lib.createProduct(tenant, {
			sku: sku("FE-UNIT"), name: `FE Unit ${suffix}`, baseUnit: "cai",
			unitConversions: [{ unit: "hop", factor: 12 }],
		});
		const converted: any = await lib.convertQuantity(tenant, unit.id, { quantity: 2, fromUnit: "hop", toUnit: "cai" });
		assert.equal(converted.baseQuantity ?? converted.quantity, 24);
		await assert.rejects(
			() => lib.convertQuantity(tenant, unit.id, { quantity: -1, fromUnit: "hop" }),
			(e: any) => e.status >= 400 && e.status < 500,
		);
		const closedVariant = await lib.deleteVariant(tenant, comp.id, variant.id);
		assert.equal(closedVariant.status, "closed");
	});

	test("faceted search, facets, sku rules", async () => {
		const host = await lib.createProduct(tenant, {
			sku: sku("FE-FACET"), name: `FE Facet phone ${suffix}`,
			brandName: `FacetBrand${suffix}`, categoryId: `cat-${suffix}`,
			attributeValues: { color: "black" },
		});
		await lib.createVariant(tenant, host.id, { sku: sku("FE-FACET-V"), attributes: { color: "black" }, price: 3000000 });
		const search = await lib.searchProducts(tenant, { q: `FE Facet phone ${suffix}`, priceMax: 4000000, page: 1, pageSize: 20 });
		assert.ok(search.items.some((i) => i.sku === sku("FE-FACET-V")));
		assert.ok(Array.isArray(search.items));
		const facets = await lib.getFacets(tenant, { q: suffix });
		assert.ok(Array.isArray((facets as any).facets ?? facets.items));
		const rule = await lib.createSkuRule(tenant, { prefix: `FE${suffix.slice(0, 4)}`, sequenceWidth: 4, separator: "-" });
		assert.ok(rule.id);
		const rules = await lib.listSkuRules(tenant, 1, 20);
		assert.ok(rules.items.some((r) => r.id === rule.id));
		await assert.rejects(
			() => lib.createSkuRule(tenant, { prefix: "bad prefix!" }),
			(e: any) => e.status === 400,
		);
	});
});
