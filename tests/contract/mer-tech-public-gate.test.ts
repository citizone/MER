import assert from "node:assert/strict";
import test from "node:test";
import { catalogProductToTech } from "../../apps/web/components/site/storefront-api";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import { CatalogPriceAuthority } from "../../packages/backend-modules/src/groups/ecommerce/shared/commerce-price-authority";
import { InMemoryMerPlatformStore } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store";
import { MerPlatformService } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service";

/**
 * MER-TECH-PUBLIC-GATE-2112 — regression for the live seed leak:
 * /mer-tech showed 428 seeded products (grocery/fashion/F&B demo
 * rows, fake price/stock, raw costPrice/stockState), the sitemap
 * carried demo URLs and product pages exposed internal fields.
 *
 * Public MER Tech = owner org + explicitly published + MER Tech
 * category tree + not seed/demo + sellable priced variant. Admin
 * keeps the full catalogue per organisation; nothing is deleted.
 */

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const DEMO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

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

type Fixture = {
	sku: string;
	name: string;
	category?: string;
	publish?: "published" | "draft" | "pending" | "absent";
	attributeValues?: Record<string, string>;
	storefront?: Record<string, unknown>;
	variantSku?: string;
	variantPrice?: number;
	variantAttributes?: Record<string, string>;
};

async function addProduct(
	products: ManageProducts,
	tenant: string,
	fixture: Fixture,
) {
	const category = fixture.category ?? "dien-thoai";
	const publish = fixture.publish ?? "published";
	const product = await products.create(tenant, {
		sku: fixture.sku,
		name: fixture.name,
		categoryId: category,
		attributeValues: fixture.attributeValues,
		storefront:
			publish === "absent"
				? undefined
				: {
						publishStatus: publish,
						categoryIds: [category],
						...(fixture.storefront ?? {}),
					},
	} as never);
	await products.createVariant(tenant, product.id, {
		sku: fixture.variantSku ?? `${fixture.sku}-V1`,
		price: fixture.variantPrice ?? 1_000_000,
		attributes: fixture.variantAttributes ?? {},
		isDefault: true,
	});
	return product;
}

test("public gate: only explicit-published real MER Tech products list/detail/sitemap/taxonomy/search", async () => {
	const { products } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	products.ensureCatalogBootstrap(DEMO);

	const relatedReal = await addProduct(products, OWNER, {
		sku: "REAL-REL",
		name: "Điện thoại thật liên quan",
	});
	const seedRelated = await addProduct(products, OWNER, {
		sku: "SEED-REL",
		name: "Điện thoại seed liên quan",
	});
	const real = await addProduct(products, OWNER, {
		sku: "REAL-1",
		name: "Điện thoại thật MER",
		attributeValues: {
			screenSize: "6.7 inch",
			costPrice: "700000",
			internalNote: "không public",
			supplierName: "Nội bộ",
		},
		storefront: {
			tagIds: ["hang-moi"],
			relatedProductIds: [relatedReal.id, seedRelated.id],
			upSellProductIds: [seedRelated.id],
			crossSellProductIds: [seedRelated.id],
		},
		variantAttributes: {
			storage: "256GB",
			costPrice: "700000",
			stockState: "normal",
			warehouseCode: "WH-SECRET",
			supplierId: "SUP-SECRET",
		},
	});
	// Mixed variants: expired variant must vanish, sellable one stays.
	await products.createVariant(OWNER, real.id, {
		sku: "REAL-1-EXPIRED",
		price: 1,
		attributes: { stockState: "expired", costPrice: "1" },
	});

	const noindex = await addProduct(products, OWNER, {
		sku: "REAL-NOINDEX",
		name: "Laptop thật không index",
		category: "laptop",
		storefront: { seo: { index: false } },
	});

	const excluded: Array<[string, Fixture]> = [
		["absent publish (seed shape)", { sku: "ABSENT-1", name: "Điện thoại chưa publish", publish: "absent", variantAttributes: { costPrice: "1", stockState: "expired" } }],
		["draft", { sku: "DRAFT-1", name: "Điện thoại nháp", publish: "draft" }],
		["pending", { sku: "PENDING-1", name: "Điện thoại chờ duyệt", publish: "pending" }],
		["grocery", { sku: "GROCERY-1", name: "Bánh bông lan demo", category: "tap-hoa" }],
		["market pillar", { sku: "MARKET-1", name: "Ăn vặt đăng nhầm Tech", category: "an-vat" }],
		["platform pillar", { sku: "PLATFORM-1", name: "Website doanh nghiệp", category: "website-doanh-nghiep" }],
		["seed SKU", { sku: "SEED-TECH-1", name: "Điện thoại seed SKU" }],
		["demo SKU", { sku: "MER-DEMO-1", name: "Điện thoại demo SKU" }],
		["real-seed SKU", { sku: "MER-REAL-1", name: "Điện thoại seed thật" }],
		["demo name", { sku: "DEMONAME-1", name: "[Demo] Điện thoại mẫu" }],
		["seed suffix", { sku: "SEEDSUFFIX-1", name: "Điện thoại mẫu (seed)" }],
		["demo attribute", { sku: "DEMOATTR-1", name: "Điện thoại cờ demo", attributeValues: { demo: "true", industry: "grocery" } }],
		["seed provenance", { sku: "SEEDPROV-1", name: "Điện thoại nguồn seed", attributeValues: { seedSource: "catalog-seed" } }],
		["demo tag", { sku: "DEMOTAG-1", name: "Điện thoại tag demo", storefront: { tagIds: ["demo-nganh-hang"] } }],
		["expired only", { sku: "EXPIRED-1", name: "Điện thoại hết hạn", variantAttributes: { stockState: "expired", costPrice: "1" } }],
		["damaged only", { sku: "DAMAGED-1", name: "Điện thoại hư hỏng", variantAttributes: { stockState: "damaged" } }],
		["unpriced", { sku: "UNPRICED-1", name: "Điện thoại chưa giá", variantPrice: 0 }],
	];
	const excludedProducts = [];
	for (const [, fixture] of excluded) {
		excludedProducts.push(await addProduct(products, OWNER, fixture));
	}
	const closed = await addProduct(products, OWNER, {
		sku: "CLOSED-1",
		name: "Điện thoại đã đóng",
	});
	await products.close(OWNER, closed.id);
	excludedProducts.push(closed);

	// Same slug/SKU shape in the demo org must not leak into owner.
	await addProduct(products, DEMO, {
		sku: "REAL-1",
		name: "Điện thoại thật MER",
	});
	await addProduct(products, DEMO, {
		sku: "SEED-DEMO-ORG",
		name: "Hàng demo org",
		publish: "absent",
		category: "tap-hoa",
	});

	const list = await products.publicCatalogList(OWNER, { pageSize: 100 });
	assert.deepEqual(
		list.items.map((item) => item.sku).sort(),
		["REAL-1", "REAL-NOINDEX", "REAL-REL"],
	);
	const raw = JSON.stringify(list);
	for (const forbidden of [
		"costPrice",
		"stockState",
		"expired",
		"WH-SECRET",
		"SUP-SECRET",
		"internalNote",
		"demo-nganh-hang",
		"SEED-REL",
	]) {
		assert.equal(raw.includes(forbidden), false, forbidden);
	}
	const detail = await products.publicCatalogDetail(OWNER, real.slug!);
	assert.equal(detail.variants.length, 1);
	assert.equal(detail.variants[0]!.sku, "REAL-1-V1");
	assert.deepEqual(detail.relatedSlugs, [relatedReal.slug]);
	assert.deepEqual(detail.upSellSlugs, []);
	assert.deepEqual(detail.crossSellSlugs, []);
	assert.equal(detail.attributes.screenSize, "6.7 inch");
	assert.equal(detail.variants[0]!.attributes.storage, "256GB");

	for (const product of excludedProducts) {
		await assert.rejects(
			products.publicCatalogDetail(OWNER, product.slug!),
			/not found|does not exist/i,
			product.sku,
		);
	}
	const search = await products.publicCatalogList(OWNER, {
		q: "banh bong lan",
	});
	assert.equal(search.total, 0);
	const slugs = await products.publicCatalogSlugs(OWNER);
	assert.deepEqual(
		slugs.map((row) => row.slug).sort(),
		[real.slug, relatedReal.slug].sort(),
	);
	assert.equal(slugs.some((row) => row.slug === noindex.slug), false);

	const taxonomy = await products.publicTaxonomy(OWNER);
	assert.ok(taxonomy.categories.some((row) => row.slug === "dien-thoai"));
	assert.equal(
		taxonomy.categories.some((row) => row.slug === "tap-hoa"),
		false,
	);
	assert.equal(
		taxonomy.tags.some((row) => row.slug === "demo-nganh-hang"),
		false,
	);

	// Admin still sees everything in its own organisation, with a
	// truthful publish badge (absent = draft, never published).
	const adminOwner = await products.listAdmin(
		OWNER,
		{},
		{ page: 1, pageSize: 100 },
	);
	assert.ok(adminOwner.total >= excludedProducts.length + 3);
	const absentRow = adminOwner.items.find((row) => row.sku === "ABSENT-1");
	assert.equal(absentRow?.publishStatus, "draft");
	const adminDemo = await products.listAdmin(
		DEMO,
		{},
		{ page: 1, pageSize: 100 },
	);
	assert.deepEqual(
		adminDemo.items.map((row) => row.sku).sort(),
		["REAL-1", "SEED-DEMO-ORG"],
	);
});

test("product-seo projection: generic explicit-publish gate + reconcile drafts stale seed projections", async () => {
	const { products, published, seo } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	const real = await addProduct(products, OWNER, {
		sku: "SEO-REAL",
		name: "Điện thoại SEO thật",
	});
	// A legitimate non-Tech storefront product still projects: the
	// Tech-category rule belongs to MER Tech, not every storefront.
	const grocery = await addProduct(products, OWNER, {
		sku: "SEO-GROCERY",
		name: "Gạo thật của tenant",
		category: "tap-hoa",
	});
	const seed = await addProduct(products, OWNER, {
		sku: "SEED-SEO",
		name: "Hàng seed SEO",
		publish: "absent",
		category: "tap-hoa",
		variantAttributes: { costPrice: "1", stockState: "expired" },
	});
	// Simulate the pre-fix seeder publishing the seed row directly.
	seo.createPublishedProduct(OWNER, {
		catalogProductId: seed.id,
		slug: seed.slug!,
		name: seed.name,
		sku: seed.sku,
		price: { amount: 1000, currency: "VND" },
		availability: "in_stock",
		categoryIds: [],
		tagIds: [],
	});
	assert.equal(
		published
			.listByTenant(OWNER)
			.find((row) => row.catalogProductId === seed.id)?.status,
		"published",
	);
	const reconciled = await products.reconcileSeoProjections(OWNER);
	assert.equal(reconciled.scanned, 3);
	const byCatalogId = new Map(
		published.listByTenant(OWNER).map((row) => [row.catalogProductId, row]),
	);
	assert.equal(byCatalogId.get(real.id)?.status, "published");
	assert.equal(byCatalogId.get(grocery.id)?.status, "published");
	assert.equal(byCatalogId.get(seed.id)?.status, "draft");
});

test("mer-platform tenant policy: demo org holding site key serves empty catalog, owner serves real", async () => {
	const { products } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	products.ensureCatalogBootstrap(DEMO);
	const real = await addProduct(products, OWNER, {
		sku: "OWNER-ONLY",
		name: "Điện thoại owner",
	});
	await addProduct(products, DEMO, {
		sku: "DEMO-ONLY",
		name: "Điện thoại demo org",
	});

	const demoPlatform = new MerPlatformService(new InMemoryMerPlatformStore(), {
		catalog: products,
		publicCatalogTenantPolicy: {
			blockedTenantIds: [DEMO],
			allowedTenantIds: [OWNER],
		},
	});
	demoPlatform.seedDefaults(DEMO);
	const empty = (await demoPlatform.publicCatalog("mercms", {}, { ip: "1.1.1.1" })) as {
		total: number;
	};
	assert.equal(empty.total, 0);
	await assert.rejects(
		demoPlatform.publicCatalogDetail("mercms", real.slug!, { ip: "1.1.1.1" }),
		/not found/i,
	);
	const taxonomy = (await demoPlatform.publicCatalogTaxonomy("mercms", {
		ip: "1.1.1.1",
	})) as { categories: unknown[] };
	assert.deepEqual(taxonomy.categories, []);
	const sitemap = await demoPlatform.publicSitemapSlugs("mercms", {
		ip: "1.1.1.1",
	});
	assert.deepEqual(sitemap.tech, []);

	const ownerPlatform = new MerPlatformService(new InMemoryMerPlatformStore(), {
		catalog: products,
		publicCatalogTenantPolicy: {
			blockedTenantIds: [DEMO],
			allowedTenantIds: [OWNER],
		},
	});
	ownerPlatform.seedDefaults(OWNER);
	const list = (await ownerPlatform.publicCatalog("mercms", {}, { ip: "1.1.1.2" })) as {
		total: number;
	};
	assert.equal(list.total, 1);
});

test("price authority: public channel refuses seed/unpublished/expired, staff keeps admin catalogue", async () => {
	const { products } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	const real = await addProduct(products, OWNER, {
		sku: "BUY-REAL",
		name: "Điện thoại mua thật",
		variantPrice: 5_000_000,
	});
	const seed = await addProduct(products, OWNER, {
		sku: "SEED-BUY",
		name: "Điện thoại seed mua",
	});
	const draft = await addProduct(products, OWNER, {
		sku: "BUY-DRAFT",
		name: "Điện thoại nháp mua",
		publish: "draft",
	});
	const expired = await addProduct(products, OWNER, {
		sku: "BUY-EXPIRED",
		name: "Điện thoại hết hạn mua",
		variantAttributes: { stockState: "expired" },
	});
	const authority = new CatalogPriceAuthority({ catalog: products });
	const line = (product: { id: string; sku: string }) => ({
		productId: product.id,
		sku: `${product.sku}-V1`,
		unitPriceVnd: 1,
	});
	const resolved = await authority.resolveItemPrice(OWNER, line(real), {
		allowManual: false,
		channel: "public",
	});
	assert.equal(resolved.unitPriceVnd, 5_000_000);
	for (const product of [seed, draft, expired]) {
		await assert.rejects(
			authority.resolveItemPrice(OWNER, line(product), {
				allowManual: false,
				channel: "public",
			}),
			/not a public listing|not published for public sale/i,
			product.sku,
		);
		// Staff/manual flow still prices the admin catalogue line.
		const staff = await authority.resolveItemPrice(OWNER, line(product), {
			allowManual: true,
			channel: "staff",
		});
		assert.equal(staff.source, "catalog");
	}
});

test("frontend mapping: non-Tech/demo rows rejected, internal attributes stripped, seoIndex carried", () => {
	const base = {
		slug: "dien-thoai-x",
		name: "Điện thoại X",
		sku: "DT-X",
		brandName: "MER",
		categoryId: "dien-thoai",
		categorySlug: "dien-thoai",
		categorySlugs: ["dien-thoai", "mer-tech"],
		priceVnd: 1000,
		stockStatus: "in-stock",
		availableQuantity: 2,
		attributes: { screenSize: "6.7", costPrice: "1", internalNote: "x" },
		variants: [
			{
				id: "v1",
				sku: "DT-X-1",
				priceVnd: 1000,
				attributes: { storage: "256GB", costPrice: "1", stockState: "normal" },
			},
			{
				id: "v2",
				sku: "DT-X-OLD",
				priceVnd: 1,
				attributes: { stockState: "expired" },
			},
		],
		seo: { index: false },
	};
	const tech = catalogProductToTech(base);
	assert.equal(tech?.seoIndex, false);
	assert.equal(tech?.variants?.length, 1);
	const raw = JSON.stringify(tech);
	for (const forbidden of ["costPrice", "stockState", "expired", "internalNote"]) {
		assert.equal(raw.includes(forbidden), false, forbidden);
	}
	assert.equal(
		catalogProductToTech({ ...base, categoryId: "tap-hoa", categorySlug: "tap-hoa", categorySlugs: ["tap-hoa"] }),
		null,
	);
	assert.equal(catalogProductToTech({ ...base, sku: "SEED-X" }), null);
	assert.equal(catalogProductToTech({ ...base, name: "[Demo] Điện thoại X" }), null);
	assert.equal(
		catalogProductToTech({ ...base, attributes: { demo: "true" } }),
		null,
	);
});

test("volume: hundreds of seed rows excluded without slowing the public list/sitemap", async () => {
	const { products } = wiredCatalog();
	products.ensureCatalogBootstrap(OWNER);
	for (let index = 0; index < 400; index += 1) {
		await addProduct(products, OWNER, {
			sku: `SEED-BULK-${index}`,
			name: `Hàng seed ${index}`,
			publish: "absent",
			category: index % 2 ? "tap-hoa" : "dien-thoai",
			variantAttributes: { costPrice: "1", stockState: "expired" },
		});
	}
	for (let index = 0; index < 5; index += 1) {
		await addProduct(products, OWNER, {
			sku: `REAL-BULK-${index}`,
			name: `Điện thoại thật ${index}`,
		});
	}
	const started = Date.now();
	const list = await products.publicCatalogList(OWNER, { pageSize: 100 });
	const slugs = await products.publicCatalogSlugs(OWNER);
	const elapsed = Date.now() - started;
	assert.equal(list.total, 5);
	assert.equal(slugs.length, 5);
	assert.ok(elapsed < 1500, `public gate took ${elapsed}ms`);
});
