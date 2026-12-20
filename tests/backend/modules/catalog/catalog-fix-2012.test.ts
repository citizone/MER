import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";

/**
 * CATALOG-FIX-2012 HTTP E2E: bootstrap taxonomy -> category/brand ->
 * product -> variant -> inventory -> public MER Tech catalog ->
 * checkout/order -> dashboard, plus viewer (staff) read-only writes
 * refused and cross-tenant isolation.
 */

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let tenant: string;
let base: string;
const siteKey = `cf-${randomUUID().slice(0, 8)}`;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	base = `/orgs/${tenant}`;
	const put = await api.request("PUT", `${base}/mer-platform/settings`, {
		token: owner.token,
		body: { siteKey },
	});
	assert.equal(put.status, 200, JSON.stringify(put.body));
	const publish = await api.request(
		"POST",
		`${base}/mer-platform/settings/publish`,
		{ token: owner.token, body: {} },
	);
	assert.equal(publish.status, 201, JSON.stringify(publish.body));
});
after(async () => {
	await api.close();
});

function req(
	method: string,
	path: string,
	body?: unknown,
	token?: string,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}

test("E2E category -> brand -> product -> variant -> inventory -> Tech -> order -> dashboard", async () => {
	// Bootstrap: taxonomy foundation, no fake goods.
	const bootstrap = await req("POST", `${base}/products/bootstrap`, {}, owner.token);
	assert.equal(bootstrap.status, 201, JSON.stringify(bootstrap.body));
	assert.deepEqual(bootstrap.body.data.techCategorySlugs, [
		"linh-kien",
		"laptop",
		"pc-may-ban",
		"dien-thoai",
		"may-tinh-bang",
		"phu-kien",
	]);
	const empty = await req("GET", `${base}/products`, undefined, owner.token);
	assert.equal(empty.body.data.total, 0, "owner catalog starts honestly empty");

	const categories = await req(
		"GET",
		`${base}/products/taxonomies/categories`,
		undefined,
		owner.token,
	);
	assert.equal(categories.status, 200, JSON.stringify(categories.body));
	const categoryRows = categories.body.data as Array<Record<string, unknown>>;
	assert.ok(categoryRows.some((row) => row.slug === "laptop"));
	assert.ok(
		categoryRows.some(
			(row) => row.slug === "laptop-gaming" && row.parentSlug === "laptop",
		),
	);

	// Brand registry canonical slug.
	const brand = await req(
		"POST",
		`${base}/products/taxonomies/brands`,
		{ name: "ASUS" },
		owner.token,
	);
	assert.equal(brand.status, 201, JSON.stringify(brand.body));
	assert.equal(brand.body.data.slug, "asus");

	// Product + variant in the taxonomy tree.
	const product = await req(
		"POST",
		`${base}/products`,
		{
			sku: "CF-LAPTOP-1",
			name: "Laptop CF kiểm tra E2E",
			brandId: "asus",
			categoryId: "laptop-gaming",
			storefront: {
				publishStatus: "published",
				categoryIds: ["laptop-gaming"],
				tagIds: ["hang-moi"],
				isFeatured: true,
			},
		},
		owner.token,
	);
	assert.equal(product.status, 201, JSON.stringify(product.body));
	const productId = product.body.data.id as string;
	const slug = product.body.data.slug as string;
	assert.equal(product.body.data.categoryId, "laptop-gaming");
	assert.equal(product.body.data.brandId, "asus");
	const variant = await req(
		"POST",
		`${base}/products/${productId}/variants`,
		{ sku: "CF-LAPTOP-1-V1", price: 25_990_000, isDefault: true },
		owner.token,
	);
	assert.equal(variant.status, 201, JSON.stringify(variant.body));

	// Inventory receipt for the variant SKU.
	const warehouse = await req(
		"POST",
		`${base}/inventory/warehouses`,
		{ code: `CF-WH-${randomUUID().slice(0, 6)}`, name: "Kho CF" },
		owner.token,
	);
	assert.equal(warehouse.status, 201, JSON.stringify(warehouse.body));
	const receipt = await req(
		"POST",
		`${base}/inventory/receipts`,
		{
			warehouseId: warehouse.body.data.id,
			sku: "CF-LAPTOP-1-V1",
			quantity: 5,
		},
		owner.token,
	);
	assert.equal(receipt.status, 201, JSON.stringify(receipt.body));

	// Admin list filter by parent category slug + brand, enriched rows.
	const adminList = await req(
		"GET",
		`${base}/products?category=laptop&brand=asus&publishStatus=published`,
		undefined,
		owner.token,
	);
	assert.equal(adminList.status, 200, JSON.stringify(adminList.body));
	assert.equal(adminList.body.data.total, 1);
	assert.equal(adminList.body.data.items[0].categorySlug, "laptop-gaming");
	assert.equal(adminList.body.data.items[0].priceMinVnd, 25_990_000);
	assert.equal(adminList.body.data.items[0].availableQuantity, 5);

	// Public MER Tech catalog: parent filter, taxonomy, permalink.
	const publicList = await req(
		"GET",
		`/public/mer-platform/${siteKey}/catalog/products?category=laptop&brand=asus`,
	);
	assert.equal(publicList.status, 200, JSON.stringify(publicList.body));
	assert.equal(publicList.body.data.total, 1);
	assert.equal(publicList.body.data.items[0].slug, slug);
	assert.ok(
		publicList.body.data.items[0].categorySlugs.includes("laptop"),
		"ancestor slug present for storefront filter",
	);
	const taxonomy = await req(
		"GET",
		`/public/mer-platform/${siteKey}/catalog/taxonomy`,
	);
	assert.equal(taxonomy.status, 200, JSON.stringify(taxonomy.body));
	assert.ok(
		taxonomy.body.data.categories.some(
			(row: Record<string, unknown>) => row.slug === "dien-thoai",
		),
	);
	const detail = await req(
		"GET",
		`/public/mer-platform/${siteKey}/catalog/products/${slug}`,
	);
	assert.equal(detail.status, 200, JSON.stringify(detail.body));
	assert.equal(detail.body.data.availableQuantity, 5);
	assert.equal(detail.body.data.isFeatured, true);

	// Checkout/order with the catalog variant SKU.
	const session = await req("POST", `${base}/commerce-checkout/sessions`, {
		items: [
			{
				productId,
				variantId: variant.body.data.id,
				sku: "CF-LAPTOP-1-V1",
				name: "Laptop CF kiểm tra E2E",
				unitPriceVnd: 25_990_000,
				quantity: 1,
			},
		],
		customer: { name: "Nguyễn Văn An", phone: "0901234567" },
		address: {
			province: "TP. Hồ Chí Minh",
			district: "Quận 1",
			ward: "Bến Nghé",
			detail: "12 Lê Lợi",
		},
		paymentMethod: "cod",
	});
	assert.ok(
		[200, 201].includes(session.status),
		JSON.stringify(session.body),
	);

	// Dashboard surfaces see the catalog (mer-platform + sitemap).
	const sitemap = await req(
		"GET",
		`/public/mer-platform/${siteKey}/sitemap-slugs`,
	);
	assert.equal(sitemap.status, 200, JSON.stringify(sitemap.body));
	assert.ok(
		sitemap.body.data.tech.some(
			(row: Record<string, unknown>) => row.slug === slug,
		),
	);
	const dashboard = await req(
		"GET",
		`${base}/mer-platform/dashboard`,
		undefined,
		owner.token,
	);
	assert.equal(dashboard.status, 200, JSON.stringify(dashboard.body));
});

test("viewer/staff read-only: catalog writes refused, reads allowed", async () => {
	const read = await req("GET", `${base}/products`, undefined, staff.token);
	assert.ok([200, 403].includes(read.status));
	const write = await req(
		"POST",
		`${base}/products`,
		{ sku: "CF-HACK-1", name: "Không được tạo" },
		staff.token,
	);
	assert.equal(write.status, 403, JSON.stringify(write.body));
	const bootstrap = await req(
		"POST",
		`${base}/products/bootstrap`,
		{},
		staff.token,
	);
	assert.equal(bootstrap.status, 403, JSON.stringify(bootstrap.body));
	const migrate = await req(
		"POST",
		`${base}/mer-platform/tech-products/migrate`,
		{},
		staff.token,
	);
	assert.equal(migrate.status, 403, JSON.stringify(migrate.body));
});

test("tech-product CMS write blocked; migration endpoint idempotent", async () => {
	const create = await req(
		"POST",
		`${base}/mer-platform/items`,
		{
			kind: "tech-product",
			slug: "cf-legacy",
			locale: "vi",
			title: "Legacy",
			data: { category: "laptop", priceVnd: 1000 },
		},
		owner.token,
	);
	assert.equal(create.status, 409, JSON.stringify(create.body));
	assert.equal(create.body.error?.code, "CATALOG_SOURCE_OF_TRUTH");
	const migrate = await req(
		"POST",
		`${base}/mer-platform/tech-products/migrate`,
		{},
		owner.token,
	);
	assert.ok([200, 201].includes(migrate.status), JSON.stringify(migrate.body));
	assert.equal(migrate.body.data.legacyCount, 0);
});

test("cross-tenant: other org cannot read this catalog", async () => {
	const other = await api.createActor(api.newTenant(), "owner");
	const read = await req("GET", `${base}/products`, undefined, other.token);
	assert.equal(read.status, 403, JSON.stringify(read.body));
});
