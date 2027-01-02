import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MultivendorRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/multivendor/infrastructure/multivendor-repository";
import {
	JOB_ROLE_PERMISSIONS,
	TENANT_MODULE_PERMISSIONS,
} from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/account";

const TENANT = "11111111-1111-4111-8111-111111111111";
const ACCOUNT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

type Handler = (
	sql: string,
	params: unknown[],
) => Record<string, unknown>[] | undefined;

function fakeDb(handlers: Handler[]) {
	const calls: { sql: string; params: unknown[] }[] = [];
	return {
		calls,
		async query(sql: string, params: unknown[] = []) {
			calls.push({ sql, params });
			for (const handler of handlers) {
				const result = handler(sql, params);
				if (result !== undefined) return result;
			}
			return [];
		},
	};
}

test("splitOrder prices from catalog, groups per seller, shipping per seller", async () => {
	const db = fakeDb([
		(sql) =>
			sql.includes("FROM catalog_products p")
				? [
						{
							product_id: "p1",
							sku: "SKU-A",
							product_name: "A",
							category_id: "dien-thoai",
							seller_id: "s1",
							seller_code: "SHOP1",
							shipping_fee_vnd: 30000,
							free_shipping_threshold_vnd: 500000,
							unit_price_vnd: 200000,
						},
						{
							product_id: "p2",
							sku: "SKU-B",
							product_name: "B",
							category_id: "phu-kien",
							seller_id: "s2",
							seller_code: "SHOP2",
							shipping_fee_vnd: 25000,
							free_shipping_threshold_vnd: null,
							unit_price_vnd: 100000,
						},
					]
				: undefined,
		(sql, params) =>
			sql.includes("INSERT INTO mv_sub_orders")
				? [
						{
							id: `so-${String(params[3])}`,
							code: params[1],
							subtotal_vnd: params[4],
							shipping_fee_vnd: params[5],
						},
					]
				: undefined,
	]);
	const repo = new MultivendorRepository(db);
	const result = await repo.splitOrder(TENANT, {
		parentOrderCode: "ORD-1",
		items: [
			{ sku: "sku-a", quantity: 3 },
			{ sku: "SKU-B", quantity: 1 },
			{ sku: "SKU-OWN", quantity: 2 },
		],
	});
	assert.ok(result);
	assert.equal(result.subOrders.length, 2);
	// SHOP1: 3 x 200k = 600k >= 500k threshold -> free shipping.
	const shop1 = result.subOrders.find((row) => row.seller_code === "SHOP1");
	assert.equal(shop1?.subtotal_vnd, 600000);
	assert.equal(shop1?.shipping_fee_vnd, 0);
	// SHOP2: 100k + 25k shipping.
	const shop2 = result.subOrders.find((row) => row.seller_code === "SHOP2");
	assert.equal(shop2?.shipping_fee_vnd, 25000);
	// Platform-owned SKU stays unassigned, never invented a seller.
	assert.deepEqual(result.unassignedSkus, ["SKU-OWN"]);
	// Items snapshotted with catalog price.
	const itemInserts = db.calls.filter((call) =>
		call.sql.includes("INSERT INTO mv_sub_order_items"),
	);
	assert.equal(itemInserts.length, 2);
});

test("sub-order state machine rejects illegal jumps, delivery records sale once", async () => {
	const db = fakeDb([
		(sql) =>
			sql.includes("UPDATE mv_sub_orders")
				? [
						{
							code: "ORD-1-SHOP1",
							seller_code: "SHOP1",
							subtotal_vnd: 600000,
							status: "delivered",
						},
					]
				: undefined,
		(sql) =>
			sql.includes("INSERT INTO mv_ledger") ? [{ id: "l1" }] : undefined,
	]);
	const repo = new MultivendorRepository(db);
	assert.equal(
		await repo.transitionSubOrder(TENANT, "ORD-1-SHOP1", "pending"),
		null,
	);
	assert.equal(db.calls.length, 0);
	const delivered = await repo.transitionSubOrder(
		TENANT,
		"ORD-1-SHOP1",
		"delivered",
		{ sellerCode: "SHOP1" },
	);
	assert.equal(delivered?.status, "delivered");
	const sale = db.calls.find((call) =>
		call.sql.includes("INSERT INTO mv_ledger"),
	);
	assert.ok(sale);
	assert.equal(sale.params[3], 600000);
	// Seller-scoped transition binds the seller code in SQL.
	assert.ok(db.calls[0]?.sql.includes("s.code = $4"));
});

test("listing submission requires approved KYC and cannot hijack another seller", async () => {
	const db = fakeDb([() => [{ id: "sp1", status: "pending" }]]);
	const repo = new MultivendorRepository(db);
	await repo.submitSellerProduct(TENANT, {
		sellerCode: "SHOP1",
		productSku: "sku-a",
	});
	const sql = db.calls[0]?.sql ?? "";
	assert.ok(sql.includes("kyc_status = 'approved'"));
	assert.ok(
		sql.includes("mv_seller_products.seller_id = EXCLUDED.seller_id"),
	);
});

test("public shop is fail-closed and allowlisted", async () => {
	const db = fakeDb([
		(sql) =>
			sql.includes("FROM mv_seller_products sp")
				? [{ sku: "SKU-A", name: "A", price_vnd: 200000 }]
				: [{ code: "SHOP1", slug: "shop-1", shop_name: "Shop 1" }],
	]);
	const repo = new MultivendorRepository(db);
	const result = await repo.publicShop(TENANT, "shop-1");
	assert.equal(result?.products.length, 1);
	const productSql =
		db.calls.find((call) => call.sql.includes("FROM mv_seller_products sp"))
			?.sql ?? "";
	assert.ok(productSql.includes("publishStatus' = 'published'"));
	assert.ok(productSql.includes("sp.status = 'approved'"));
	assert.ok(productSql.includes("MER-DEMO-"));
	for (const forbidden of [
		"bank_account",
		"tax_code",
		"cost",
		"stock",
		"phone",
		"email",
	]) {
		assert.ok(
			!productSql.toLowerCase().includes(forbidden),
			`public SQL must not select ${forbidden}`,
		);
	}
});

test("payout request reserves pending/approved payouts; refund is capped + idempotent", async () => {
	const db = fakeDb([() => [{ id: "x" }]]);
	const repo = new MultivendorRepository(db);
	await repo.requestPayout(TENANT, {
		sellerCode: "SHOP1",
		code: "PO-1",
		amountVnd: 100000,
	});
	assert.ok(
		(db.calls[0]?.sql ?? "").includes("status IN ('pending', 'approved')"),
	);
	await repo.recordRefund(TENANT, {
		sellerCode: "SHOP1",
		orderCode: "ORD-1-SHOP1",
		amountVnd: 50000,
		idempotencyKey: "return:RT-1",
	});
	const refundSql = db.calls[1]?.sql ?? "";
	assert.ok(refundSql.includes("gross_refund > 0"));
	assert.ok(refundSql.includes("commission_reversal"));
	assert.ok(refundSql.includes("idempotency_key"));
	assert.equal(db.calls[1]?.params[4], "return:RT-1");
});

test("seller center resolves by account and filters own payouts only", async () => {
	const db = fakeDb([
		(sql) =>
			sql.includes("account_id = $2::uuid")
				? [
						{
							code: "SHOP1",
							shop_name: "Shop 1",
							kyc_status: "approved",
						},
					]
				: undefined,
		(sql, params) =>
			sql.includes("FROM mv_payouts p")
				? [
						{ code: "PO-1", seller_code: "SHOP1" },
						{ code: "PO-2", seller_code: "SHOP2" },
					].filter((row) => row.seller_code === params[2])
				: undefined,
		() => [],
	]);
	const repo = new MultivendorRepository(db);
	const center = await repo.sellerCenter(TENANT, ACCOUNT_A);
	assert.equal(center?.seller.code, "SHOP1");
	assert.deepEqual(
		center?.payouts.map((payout) => payout.code),
		["PO-1"],
	);
	// A non-UUID / spoofed actor never resolves a seller.
	assert.equal(await repo.sellerCenter(TENANT, "SHOP2"), null);
});

test("input validation rejects bad codes, slugs, ratings and periods", async () => {
	const db = fakeDb([() => [{ id: "x" }]]);
	const repo = new MultivendorRepository(db);
	assert.equal(
		await repo.registerSeller(TENANT, {
			code: "../evil",
			shopName: "Shop",
		}),
		null,
	);
	assert.equal(
		await repo.registerSeller(TENANT, {
			code: "SHOP1",
			shopName: "Shop",
			slug: "Bad Slug!",
		}),
		null,
	);
	assert.equal(
		await repo.reviewSeller(TENANT, {
			subOrderCode: "ORD-1-SHOP1",
			rating: 9,
		}),
		null,
	);
	assert.equal(
		await repo.generateSettlements(TENANT, "2026-13-99", "x"),
		null,
	);
	assert.equal(db.calls.length, 0);
});

test("seller job role cannot self-approve; permissions are catalogued", () => {
	for (const permission of [
		"multivendor.read",
		"multivendor.manage",
		"multivendor.seller",
	]) {
		assert.ok(TENANT_MODULE_PERMISSIONS.includes(permission));
	}
	assert.ok(JOB_ROLE_PERMISSIONS.seller.includes("multivendor.seller"));
	assert.ok(!JOB_ROLE_PERMISSIONS.seller.includes("multivendor.manage"));
	assert.ok(!JOB_ROLE_PERMISSIONS.seller.includes("multivendor.read"));
});

test("migration 018 keeps catalog as source of truth, one seller per product", () => {
	const sql = readFileSync(
		"database/migrations/018-multivendor-marketplace.sql",
		"utf8",
	);
	for (const table of [
		"mv_seller_products",
		"mv_sub_orders",
		"mv_sub_order_items",
		"mv_returns",
		"mv_disputes",
		"mv_seller_reviews",
		"mv_settlements",
		"mv_audit_log",
	]) {
		assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS ${table}`), table);
	}
	assert.ok(sql.includes("UNIQUE (tenant_id, product_id)"));
	assert.ok(sql.includes("REFERENCES catalog_products (tenant_id, id)"));
	assert.ok(sql.includes("UNIQUE (tenant_id, parent_order_code, seller_id)"));
});

test("controller: seller-center is seller-permission, public shop is public route", () => {
	const src = readFileSync(
		"packages/backend-modules/src/groups/ecommerce/modules/multivendor/presentation/http/multivendor.controller.ts",
		"utf8",
	);
	assert.ok(src.includes('"multivendor.seller"'));
	assert.ok(src.includes("@SetMetadata(PUBLIC_ROUTE, true)"));
	// KYC + listing decisions stay manage-only (no seller self-approval).
	const kyc = src.slice(src.indexOf("sellers/:code/kyc"));
	assert.ok(kyc.slice(0, 200).includes("multivendor.manage"));
	const decision = src.slice(src.indexOf("seller-products/:sku/decision"));
	assert.ok(decision.slice(0, 200).includes("multivendor.manage"));
});

test("tenant isolation: every multivendor join binds tenant_id", async () => {
	const db = fakeDb([() => []]);
	const repo = new MultivendorRepository(db);
	await repo.listLedger(TENANT, "SHOP1");
	await repo.listPayouts(TENANT, undefined, "SHOP1");
	await repo.listSellerProducts(TENANT, { sellerCode: "SHOP1" });
	await repo.listSubOrders(TENANT, { sellerCode: "SHOP1" });
	await repo.listReturns(TENANT);
	await repo.listDisputes(TENANT);
	await repo.listSellerReviews(TENANT, "SHOP1");
	await repo.listSettlements(TENANT);
	for (const call of db.calls) {
		assert.equal(call.params[0], TENANT);
		assert.ok(call.sql.includes("tenant_id = $1"), call.sql.slice(0, 120));
		// No bare id-only join may cross into another org's rows.
		assert.ok(
			!/JOIN mv_sellers s ON s\.id = \w+\.seller_id\s*\n/.test(call.sql),
			call.sql.slice(0, 160),
		);
	}
	const payoutCall = db.calls[1];
	assert.ok(payoutCall?.sql.includes("s.tenant_id = p.tenant_id"));
	assert.equal(payoutCall?.params[2], "SHOP1");
});

test("approved payout can be rejected, releasing its reserve", async () => {
	const db = fakeDb([
		() => [{ code: "PO-1", status: "rejected", prev_status: "approved" }],
	]);
	const repo = new MultivendorRepository(db);
	const saved = await repo.decidePayout(TENANT, "PO-1", "rejected");
	assert.equal(saved?.status, "rejected");
	assert.deepEqual(db.calls[0]?.params[3], ["pending", "approved"]);
});

test("settlement period rejects impossible and reversed dates", async () => {
	const db = fakeDb([() => [{ id: "x" }]]);
	const repo = new MultivendorRepository(db);
	assert.equal(
		await repo.generateSettlements(TENANT, "2026-02-31", "2026-03-01"),
		null,
	);
	assert.equal(
		await repo.generateSettlements(TENANT, "2026-03-02", "2026-03-01"),
		null,
	);
	assert.equal(db.calls.length, 0);
});

test("seller commission percent is validated, never silently clamped", async () => {
	const db = fakeDb([() => [{ id: "x" }]]);
	const repo = new MultivendorRepository(db);
	assert.equal(
		await repo.registerSeller(TENANT, {
			code: "SHOP1",
			shopName: "Shop",
			commissionPercent: 150,
		}),
		null,
	);
	assert.equal(db.calls.length, 0);
});

test("delivery records the sale even if KYC was suspended after shipping", async () => {
	const db = fakeDb([
		(sql) =>
			sql.includes("UPDATE mv_sub_orders")
				? [
						{
							code: "ORD-1-SHOP1",
							seller_code: "SHOP1",
							subtotal_vnd: 600000,
							status: "delivered",
						},
					]
				: undefined,
		(sql) =>
			sql.includes("INSERT INTO mv_ledger") ? [{ id: "l1" }] : undefined,
	]);
	const repo = new MultivendorRepository(db);
	await repo.transitionSubOrder(TENANT, "ORD-1-SHOP1", "delivered", {
		sellerCode: "SHOP1",
	});
	const sale = db.calls.find((call) =>
		call.sql.includes("INSERT INTO mv_ledger"),
	);
	assert.equal(sale?.params[5], true);
	assert.ok(sale?.sql.includes("OR $6::boolean"));
});

test("split retry returns existing sub-order without adding items", async () => {
	const db = fakeDb([
		(sql) =>
			sql.includes("FROM catalog_products p")
				? [
						{
							product_id: "p1",
							sku: "SKU-A",
							product_name: "A",
							category_id: "cat",
							seller_id: "s1",
							seller_code: "SHOP1",
							shipping_fee_vnd: 0,
							free_shipping_threshold_vnd: null,
							unit_price_vnd: 999000,
						},
					]
				: undefined,
		(sql) => (sql.includes("INSERT INTO mv_sub_orders") ? [] : undefined),
		(sql) =>
			sql.includes("FROM mv_sub_orders so")
				? [{ id: "so-1", code: "ORD-1-SHOP1", subtotal_vnd: 200000 }]
				: undefined,
	]);
	const repo = new MultivendorRepository(db);
	const result = await repo.splitOrder(TENANT, {
		parentOrderCode: "ORD-1",
		items: [{ sku: "SKU-A", quantity: 5 }],
	});
	assert.equal(result?.subOrders[0]?.subtotal_vnd, 200000);
	assert.equal(
		db.calls.filter((call) =>
			call.sql.includes("INSERT INTO mv_sub_order_items"),
		).length,
		0,
	);
});
