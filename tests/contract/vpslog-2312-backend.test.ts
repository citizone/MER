import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { productRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/product-repository";

/**
 * vpslog-2312 (backend A): PATCH product 500 —
 * QueryFailedError: function lower(uuid) does not exist, from
 * findBarcodeOwners joining catalog_products on
 * `lower(p.tenant_id) = lower(v.tenant_id::text)` (tenant_id is
 * uuid, migrations 001/003). Every raw-SQL lower() over an id
 * column must cast to text first; brand_id/category_id were uuid
 * until migration 009, so they are cast too and the query is
 * correct on either schema.
 */

const TENANT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PRODUCT_ID = "11111111-1111-4111-8111-111111111111";
const VARIANT_ID = "22222222-2222-4222-8222-222222222222";

/** lower(<id column>) or lower(COALESCE(<id column>, …)) without ::text. */
const LOWER_UUID = /lower\(\s*(?:COALESCE\(\s*)?(?:\w+\.)?\w*_id\s*[,)]/;

function capturingDb(responder: (sql: string) => unknown[]) {
	const queries: string[] = [];
	const db = {
		async query(sql: string) {
			queries.push(sql);
			return responder(sql);
		},
	};
	return { db, queries };
}

test("vpslog: findBarcodeOwners casts tenant_id to text before lower()", async () => {
	const { db, queries } = capturingDb((sql) =>
		sql.includes("catalog_product_variants")
			? [
					{
						id: VARIANT_ID,
						sku: "SKU-VAR",
						product_id: PRODUCT_ID,
						created_at: "2026-12-01T00:00:00.000Z",
						product_created_at: "2026-12-01T00:00:00.000Z",
					},
				]
			: [
					{
						id: PRODUCT_ID,
						sku: "SKU-PROD",
						created_at: "2026-12-01T00:00:00.000Z",
					},
				],
	);
	const repo = productRepository(db as never);
	assert.ok(repo.findBarcodeOwners);
	const owners = await repo.findBarcodeOwners(TENANT, "8930000000001");
	assert.deepEqual(owners, [
		{ sku: "SKU-PROD", productId: PRODUCT_ID },
		{ sku: "SKU-VAR", variantId: VARIANT_ID },
	]);
	assert.equal(queries.length, 2);
	for (const sql of queries) {
		assert.doesNotMatch(sql, LOWER_UUID, sql);
	}
	assert.match(
		queries[1] ?? "",
		/lower\(p\.tenant_id::text\) = lower\(v\.tenant_id::text\)/,
	);
});

test("vpslog: product list category/brand filters cast id columns", async () => {
	const { db, queries } = capturingDb((sql) =>
		sql.includes("COUNT(*)") ? [{ count: "0" }] : [],
	);
	const repo = productRepository(db as never);
	await repo.list(
		TENANT,
		{
			categoryRefs: ["dien-thoai"],
			brandRefs: ["apple"],
			tagRefs: ["hot"],
			search: "iphone",
		},
		{ page: 1, pageSize: 10 },
	);
	assert.ok(queries.length >= 2);
	for (const sql of queries) {
		assert.doesNotMatch(sql, LOWER_UUID, sql);
	}
	assert.match(
		queries[0] ?? "",
		/lower\(COALESCE\(category_id::text, ''\)\)/,
	);
	assert.match(queries[0] ?? "", /lower\(COALESCE\(brand_id::text, ''\)\)/);
});

test("vpslog: no raw SQL lower(<id column>) without cast in packages/apps", () => {
	const roots = ["packages", "apps"];
	const offenders: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			if (entry.name === "node_modules") continue;
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name.endsWith(".ts")) {
				const source = readFileSync(path, "utf8");
				for (const [index, line] of source.split("\n").entries()) {
					if (LOWER_UUID.test(line)) {
						offenders.push(`${path}:${index + 1}: ${line.trim()}`);
					}
				}
			}
		}
	};
	for (const root of roots) walk(root);
	assert.deepEqual(offenders, []);
});
