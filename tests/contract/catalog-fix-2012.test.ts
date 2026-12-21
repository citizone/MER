import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";

/**
 * CATALOG-FIX-2012 — catalog trống/rời rạc sửa tận gốc:
 * taxonomy bootstrap idempotent (không hàng/giá giả), tech-product
 * CMS -> catalog migration, canonical slug category/brand/tag,
 * UUID cũ map sang slug, xóa cha không orphan, public catalog
 * batch (không N+1) và cross-tenant isolation.
 */

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const DEMO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TECH_SIX = [
	"linh-kien",
	"laptop",
	"pc-may-ban",
	"dien-thoai",
	"may-tinh-bang",
	"phu-kien",
];

function wiredCatalog() {
	const categories = new InMemoryCategoryStore();
	const tags = new InMemoryTagStore();
	const published = new InMemoryPublishedProductStore();
	const seo = new ProductSeoService(
		published,
		categories,
		tags,
		new RedirectRegistry(),
	);
	const products = new ManageProducts(new InMemoryProductRepository());
	products.setTaxonomySync({
		upsertCategory(tenantId, item) {
			const existing = categories.getById(tenantId, item.id);
			const now = Date.now();
			categories.upsert({
				id: item.id,
				tenantId,
				parentId: item.parentId,
				slug: item.slug,
				name: item.name,
				description: item.description,
				seoTitle: item.seoTitle,
				seoDescription: item.seoDescription,
				createdAt: existing?.createdAt ?? item.createdAt ?? now,
				updatedAt: now,
			});
		},
		upsertTag(tenantId, item) {
			const existing = tags.getById(tenantId, item.id);
			const now = Date.now();
			tags.upsert({
				id: item.id,
				tenantId,
				slug: item.slug,
				name: item.name,
				description: item.description,
				seoTitle: item.seoTitle,
				seoDescription: item.seoDescription,
				createdAt: existing?.createdAt ?? item.createdAt ?? now,
				updatedAt: now,
			});
		},
		deleteCategory: (tenantId, itemId) => categories.delete(tenantId, itemId),
		deleteTag: (tenantId, itemId) => tags.delete(tenantId, itemId),
		categoryById: (tenantId, id) => categories.getById(tenantId, id),
		tagById: (tenantId, id) => tags.getById(tenantId, id),
		listCategories: (tenantId) => categories.listByTenant(tenantId),
		listTags: (tenantId) => tags.listByTenant(tenantId),
	});
	products.setSeoProjection({
		syncProduct(tenantId, input, catalogProductId) {
			seo.syncCatalogProjection(
				tenantId,
				input
					? {
							catalogProductId: input.catalogProductId,
							slug: input.slug,
							name: input.name,
							description: input.description,
							seoTitle: input.seoTitle,
							seoDescription: input.seoDescription,
							images: input.images,
							brand: input.brand,
							sku: input.sku,
							price: { amount: input.priceVnd, currency: "VND" },
							availability: input.availability,
							categoryIds: input.categoryIds,
							tagIds: input.tagIds,
							rating: input.rating,
						}
					: null,
				catalogProductId,
			);
		},
	});
	return { products, categories, tags, published, seo };
}

test("bootstrap: owner trống có cây MER Tech 6 slug + Market/Platform, không hàng giả, idempotent", async () => {
	const { products, categories } = wiredCatalog();
	const first = products.ensureCatalogBootstrap(OWNER);
	assert.ok(first.created > 0);
	assert.deepEqual(first.techCategorySlugs, TECH_SIX);
	const rows = await products.listTaxonomyItemsWithCounts(OWNER, "categories");
	const bySlug = new Map(rows.map((row) => [row.slug, row]));
	for (const slug of TECH_SIX) {
		assert.ok(bySlug.has(slug), `missing ${slug}`);
		assert.equal(bySlug.get(slug)?.parentSlug, "mer-tech");
		assert.equal(bySlug.get(slug)?.pillar, "tech");
	}
	// Cha/con hợp lý + Market/Platform roots.
	assert.equal(bySlug.get("cpu-vi-xu-ly")?.parentSlug, "linh-kien");
	assert.equal(bySlug.get("dien-thoai-ios")?.parentSlug, "dien-thoai");
	assert.ok(bySlug.has("mer-market"));
	assert.ok(bySlug.has("an-vat"));
	assert.ok(bySlug.has("rao-vat"));
	assert.ok(bySlug.has("mer-platform"));
	// Không seed hàng/giá giả cho owner.
	const list = await products.listAdmin(OWNER, {});
	assert.equal(list.total, 0);
	// Projection product-seo thấy cùng category (một nguồn).
	assert.ok(categories.listByTenant(OWNER).some((row) => row.slug === "laptop"));
	// Idempotent + không ghi đè admin edit.
	const laptop = bySlug.get("laptop")!;
	await products.updateTaxonomyItem(OWNER, "categories", laptop.id, {
		name: "Laptop (admin sửa)",
	});
	const second = products.ensureCatalogBootstrap(OWNER);
	assert.equal(second.created, 0);
	const after = (await products.listTaxonomyItemsWithCounts(OWNER, "categories"))
		.find((row) => row.slug === "laptop");
	assert.equal(after?.name, "Laptop (admin sửa)");
	// Demo tenant bootstrap riêng, không lẫn owner.
	const demo = products.ensureCatalogBootstrap(DEMO);
	assert.ok(demo.created > 0);
	assert.equal(
		(await products.listTaxonomyItemsWithCounts(DEMO, "categories")).length,
		rows.length,
	);
});

test("category/brand/tag canonical slug: UUID cũ map, UUID lạ bị từ chối, filter slug + subtree", async () => {
	const { products, categories } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	// Category cũ chỉ có ở product-seo (UUID) -> bootstrap import.
	const legacy = categories.upsert({
		id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
		tenantId: OWNER,
		name: "Điện thoại cũ",
		slug: "dien-thoai-cu",
		createdAt: Date.now(),
		updatedAt: Date.now(),
	});
	products.ensureCatalogBootstrap(OWNER);
	const product = await products.create(OWNER, {
		sku: "IP16-128",
		name: "iPhone 16 128GB",
		brandId: "Apple",
		categoryId: legacy.id,
		storefront: {
			publishStatus: "published",
			tagIds: ["hang-moi"],
			categoryIds: ["dien-thoai-ios"],
		},
	});
	// Canonical: brand/category/tag đều là slug.
	assert.equal(product.brandId, "apple");
	assert.equal(product.categoryId, "dien-thoai-cu");
	assert.deepEqual(product.storefront?.tagIds, ["hang-moi"]);
	await products.createVariant(OWNER, product.id, {
		sku: "IP16-128-BLK",
		price: 22_990_000,
		isDefault: true,
	});
	// UUID lạ không thuộc tenant -> từ chối, không nuốt thành trống.
	await assert.rejects(
		products.create(OWNER, {
			sku: "BAD-1",
			name: "Bad",
			categoryId: "99999999-9999-4999-8999-999999999999",
		}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "CATEGORY_NOT_FOUND",
	);
	// Public filter slug: category cha gồm con, brand slug đúng.
	const byParent = await products.publicCatalogList(OWNER, {
		category: "dien-thoai",
	});
	assert.equal(byParent.total, 1);
	assert.equal(byParent.items[0]!.categorySlug, "dien-thoai-cu");
	assert.equal(byParent.items[0]!.brandSlug, "apple");
	assert.equal(byParent.items[0]!.brandName, "Apple");
	const byBrand = await products.publicCatalogList(OWNER, { brand: "apple" });
	assert.equal(byBrand.total, 1);
	const wrongBrand = await products.publicCatalogList(OWNER, { brand: "samsung" });
	assert.equal(wrongBrand.total, 0);
	// Detail permalink slug.
	const detail = await products.publicCatalogDetail(OWNER, product.slug!);
	assert.equal(detail.sku, "IP16-128");
	// Cross-tenant: demo không thấy product owner.
	const other = await products.publicCatalogList(DEMO, {});
	assert.equal(other.total, 0);
	await assert.rejects(
		products.publicCatalogDetail(DEMO, product.slug!),
		(error: unknown) => error instanceof ApiError,
	);
});

test("tech-product migration: idempotent, giữ slug/giá/SEO/tags, SKU ổn định, catalog thắng conflict", async () => {
	const { products } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	const legacy = [
		{
			slug: "laptop-asus-vivobook",
			locale: "vi",
			title: "Laptop ASUS Vivobook",
			summary: "Máy văn phòng",
			body: "Cấu hình chi tiết",
			status: "published" as const,
			category: "laptop",
			brand: "ASUS",
			priceVnd: 15_990_000,
			compareAtPriceVnd: 18_990_000,
			stockStatus: "in-stock",
			condition: "new",
			warranty: "24 tháng",
			coverImageUrl: "https://mercms.shop/media/vivobook.jpg",
			tags: ["laptop", "van-phong"],
			featured: true,
		},
		{
			slug: "laptop-asus-vivobook",
			locale: "en",
			title: "ASUS Vivobook Laptop",
			status: "published" as const,
			category: "laptop",
			priceVnd: 15_990_000,
		},
	];
	const first = await products.migrateTechProducts(OWNER, legacy);
	assert.deepEqual(first.created, ["laptop-asus-vivobook"]);
	assert.equal(first.conflicts.length, 0);
	const detail = await products.publicCatalogDetail(
		OWNER,
		"laptop-asus-vivobook",
	);
	assert.equal(detail.name, "Laptop ASUS Vivobook");
	assert.equal(detail.priceVnd, 15_990_000);
	assert.equal(detail.compareAtPriceVnd, 18_990_000);
	assert.equal(detail.sku, "TECH-LAPTOP-ASUS-VIVOBOOK");
	assert.equal(detail.variants[0]!.sku, "TECH-LAPTOP-ASUS-VIVOBOOK-V1");
	assert.equal(detail.brandSlug, "asus");
	assert.equal(detail.categorySlug, "laptop");
	assert.equal(detail.isFeatured, true);
	assert.ok(detail.tagNames.includes("Laptop"));
	// Chạy lại: unchanged, không nhân bản.
	const second = await products.migrateTechProducts(OWNER, legacy);
	assert.deepEqual(second.created, []);
	assert.deepEqual(second.unchanged, ["laptop-asus-vivobook"]);
	const list = await products.listAdmin(OWNER, {});
	assert.equal(list.total, 1);
	// Catalog thắng: sửa giá trong catalog, migrate lại không ghi đè.
	const productId = list.items[0]!.id;
	const variants = await products.listVariants(OWNER, productId);
	await products.updateVariant(OWNER, productId, variants[0]!.id, {
		price: 14_990_000,
	});
	const third = await products.migrateTechProducts(OWNER, legacy);
	assert.ok(third.conflicts.some((row) => row.reason.includes("catalog price")));
	const after = await products.publicCatalogDetail(
		OWNER,
		"laptop-asus-vivobook",
	);
	assert.equal(after.priceVnd, 14_990_000);
});

test("đổi slug + xóa category cha không orphan; taxonomy đếm sản phẩm", async () => {
	const { products } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	const product = await products.create(OWNER, {
		sku: "CPU-12400F",
		name: "Intel Core i5-12400F",
		brandId: "intel",
		categoryId: "cpu-vi-xu-ly",
		storefront: { publishStatus: "published", categoryIds: ["cpu-vi-xu-ly"] },
	});
	await products.createVariant(OWNER, product.id, {
		sku: "CPU-12400F-BOX",
		price: 3_490_000,
	});
	const categories = await products.listTaxonomyItemsWithCounts(OWNER, "categories");
	const linhKien = categories.find((row) => row.slug === "linh-kien")!;
	assert.equal(linhKien.productCount, 1, "ancestor counts descendants");
	// Đổi slug cha: con + product đi theo.
	await products.updateTaxonomyItem(OWNER, "categories", linhKien.id, {
		slug: "linh-kien-pc",
	});
	const afterRename = await products.get(OWNER, product.id);
	assert.equal(afterRename.categoryId, "cpu-vi-xu-ly");
	const cpu = (await products.listTaxonomyItemsWithCounts(OWNER, "categories"))
		.find((row) => row.slug === "cpu-vi-xu-ly");
	assert.equal(cpu?.parentSlug, "linh-kien-pc");
	// Xóa cha: con + product lên parent của cha (mer-tech), không orphan.
	const renamed = (await products.listTaxonomyItemsWithCounts(OWNER, "categories"))
		.find((row) => row.slug === "linh-kien-pc")!;
	await products.deleteTaxonomyItem(OWNER, "categories", renamed.id);
	const cpuAfter = (await products.listTaxonomyItemsWithCounts(OWNER, "categories"))
		.find((row) => row.slug === "cpu-vi-xu-ly");
	assert.equal(cpuAfter?.parentSlug, "mer-tech");
	const stillThere = await products.publicCatalogList(OWNER, {
		category: "mer-tech",
	});
	assert.equal(stillThere.total, 1);
});

test("SEO projection tự sinh từ catalog publish (một nguồn publish)", async () => {
	const { products, published } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	const product = await products.create(OWNER, {
		sku: "SSD-1TB",
		name: "SSD NVMe 1TB",
		brandId: "samsung",
		categoryId: "o-cung-ssd-hdd",
		storefront: { publishStatus: "draft" },
	});
	await products.createVariant(OWNER, product.id, {
		sku: "SSD-1TB-980",
		price: 2_190_000,
	});
	assert.equal(published.listByTenant(OWNER).filter((row) => row.status === "published").length, 0, "draft not projected");
	await products.update(OWNER, product.id, {
		storefront: { publishStatus: "published" },
	});
	const rows = published.listByTenant(OWNER).filter((row) => row.status === "published");
	assert.equal(rows.length, 1);
	assert.equal(rows[0]!.slug, product.slug);
	assert.equal(rows[0]!.price.amount, 2_190_000);
	// Unpublish catalog -> projection gỡ theo.
	await products.update(OWNER, product.id, {
		storefront: { publishStatus: "draft" },
	});
	assert.equal(published.listByTenant(OWNER).filter((row) => row.status === "published").length, 0);
});

test("public catalog dữ liệu lớn: batch variants/stock, không N+1, thời gian hợp lý", async () => {
	const { products } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	const total = 600;
	for (let index = 0; index < total; index += 1) {
		const product = await products.create(OWNER, {
			sku: `BULK-${index}`,
			name: `Sản phẩm bulk ${index}`,
			brandId: index % 2 ? "apple" : "samsung",
			categoryId: "dien-thoai",
			storefront: { publishStatus: "published" },
		});
		await products.createVariant(OWNER, product.id, {
			sku: `BULK-${index}-V1`,
			price: 1_000_000 + index,
			isDefault: true,
		});
	}
	const started = Date.now();
	const page = await products.publicCatalogList(OWNER, {
		category: "dien-thoai",
		page: 1,
		pageSize: 24,
	});
	const elapsed = Date.now() - started;
	assert.equal(page.total, total);
	assert.equal(page.items.length, 24);
	assert.ok(elapsed < 1500, `public catalog took ${elapsed}ms`);
	const slugs = await products.publicCatalogSlugs(OWNER);
	assert.equal(slugs.length, total);
	const taxonomy = await products.publicTaxonomy(OWNER);
	assert.ok(taxonomy.categories.some((row) => row.slug === "dien-thoai"));
	assert.ok(taxonomy.brands.some((row) => row.slug === "apple"));
});
