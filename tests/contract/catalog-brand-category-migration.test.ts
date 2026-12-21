import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { productRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/product-repository";

// Regression (production, first real db:seed run): brand/category ids
// are slug strings in the domain, API, admin and seed-data
// ('apple', 'dien-thoai-iphone'), but migration 003 declared
// catalog_products.brand_id/category_id as uuid, so seeding failed
// with "invalid input syntax for type uuid: \"apple\"". Migration 009
// converts both columns to text; the repository must keep passing
// the slugs through unchanged.

test("migration 009 converts brand_id and category_id from uuid to text", () => {
	const sql = readFileSync(
		"database/migrations/009-catalog-brand-category-text.sql",
		"utf8",
	);
	assert.match(
		sql,
		/ALTER TABLE catalog_products\s+ALTER COLUMN brand_id TYPE text USING brand_id::text;/,
	);
	assert.match(
		sql,
		/ALTER TABLE catalog_products\s+ALTER COLUMN category_id TYPE text USING category_id::text;/,
	);
});

test("catalog repository passes slug brand/category ids through on create and update", async () => {
	const calls: { sql: string; params: unknown[] }[] = [];
	const fakeDb = {
		async query(sql: string, params: unknown[] = []) {
			calls.push({ sql, params });
			// Echo the written values back as the RETURNING row.
			const isUpdate = sql.startsWith("UPDATE");
			return [
				{
					id: isUpdate ? params[1] : params[0],
					tenant_id: params[isUpdate ? 0 : 1],
					sku: params[2],
					name: params[3],
					status: params[4],
					brand_id: params[5],
					brand_name: params[6],
					category_id: params[7],
					attribute_values: {},
					condition: "new",
					grading: null,
					warranty_months: null,
					product_type: null,
					build_spec: null,
					barcode: null,
					base_unit: null,
					unit_conversions: null,
					combo_spec: null,
				},
			];
		},
	};
	const repo = productRepository(fakeDb as never);
	const record = {
		id: "366a945e-eeb1-47df-9d73-59e45bd7a21b",
		tenantId: "457d18c5-f962-5c77-b6c7-cc075302f3d8",
		sku: "IPHONE-17-PRO-MAX",
		name: "iPhone 17 Pro Max",
		status: "active" as const,
		brandId: "apple",
		categoryId: "dien-thoai-iphone",
	};

	const created = await repo.create(record);
	assert.equal(created.brandId, "apple");
	assert.equal(created.categoryId, "dien-thoai-iphone");

	const updated = await repo.update(record);
	assert.equal(updated.brandId, "apple");
	assert.equal(updated.categoryId, "dien-thoai-iphone");

	assert.equal(calls.length, 2);
	for (const call of calls) {
		assert.ok(call.params.includes("apple"));
		assert.ok(call.params.includes("dien-thoai-iphone"));
	}
});
