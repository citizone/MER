/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let tenant: string;
let lib: typeof import("../../../../frontend/src/lib/mer/productSeo.js");
const suffix = randomUUID().slice(0, 8).toLowerCase();
const storefront = `shop-${suffix}`;

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	// wire BEFORE import: API_BASE is read at module load.
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/productSeo.js");
});

describe("product-seo frontend-api", () => {
	test("storefronts, categories, tags CRUD + tree + errors", async () => {
		assert.equal(lib.productSeoOrgId(), tenant);
		const created = await lib.createStorefront(tenant, {
			slug: storefront, name: `Shop ${suffix}`,
			baseUrl: "https://shop.example.com", defaultLocale: "vi", locales: ["vi", "en"],
		});
		assert.equal(created.slug, storefront);
		assert.ok((await lib.listStorefronts(tenant)).some((s) => s.slug === storefront));
		assert.equal((await lib.getStorefront(tenant, storefront)).slug, storefront);
		await assert.rejects(
			() => lib.createStorefront(tenant, {
				slug: "Bad Slug!", name: "x", baseUrl: "https://a.example.com",
				defaultLocale: "vi", locales: ["vi"],
			}),
			(e: any) => e.status >= 400 && e.status < 500,
		);

		const parent = await lib.createCategory(tenant, {
			slug: `dien-thoai-${suffix}`, name: "Điện thoại", description: "Phones",
		});
		const child = await lib.createCategory(tenant, {
			slug: `iphone-${suffix}`, name: "iPhone", parentId: parent.id,
		});
		const tree: any[] = await lib.getCategoryTree(tenant);
		const parentNode = tree.find((n) => (n.category ?? n).id === parent.id);
		assert.ok(parentNode, JSON.stringify(tree).slice(0, 200));
		assert.ok(parentNode.children.some((n: any) => (n.category ?? n).id === child.id));
		assert.equal((await lib.updateCategory(tenant, child.id, { name: "iPhone Pro", seoTitle: "iPhone" })).name, "iPhone Pro");
		await assert.rejects(
			() => lib.createCategory(tenant, { slug: `dien-thoai-${suffix}`, name: "Dup" }),
			(e: any) => e.status === 409,
		);
		await assert.rejects(() => lib.deleteCategory(tenant, parent.id), (e: any) => e.status === 409);

		const tag = await lib.createTag(tenant, { slug: `sale-${suffix}`, name: "Sale" });
		const tags = await lib.listTags(tenant, 1, 20);
		assert.ok(tags.items.some((t) => t.id === tag.id), "listTags maps overviews to tags");
		const overview: any = await lib.getTagOverview(tenant, tag.id);
		assert.equal(overview.tag.id, tag.id);
		assert.equal((await lib.updateTag(tenant, tag.id, { name: "Big Sale" })).name, "Big Sale");
		await assert.rejects(
			() => lib.createTag(tenant, { slug: `sale-${suffix}`, name: "Dup" }),
			(e: any) => e.status === 409,
		);
		(globalThis as any).__feSeoCategoryId = child.id;
		(globalThis as any).__feSeoTagId = tag.id;
	});

	test("publish/republish/slug/unpublish/audit + public pages/sitemap/robots/feed", async () => {
		const catalogProductId = randomUUID();
		const categoryId = (globalThis as any).__feSeoCategoryId as string;
		const tagId = (globalThis as any).__feSeoTagId as string;
		const body = {
			catalogProductId,
			slug: `iphone-15-${suffix}`,
			name: "iPhone 15",
			description: "Desc",
			seoTitle: "iPhone 15 chính hãng",
			seoDescription: "Mua iPhone 15",
			sku: `IP15-${suffix.toUpperCase()}`,
			price: { amount: 20000000, currency: "VND" },
			availability: "in_stock" as const,
			categoryIds: [categoryId],
			tagIds: [tagId],
			brand: "Apple",
			gtin: "0194253400001",
			images: [{ url: "https://cdn.example.com/ip15.jpg", alt: "iPhone 15" }],
		};
		const published = await lib.publishProduct(tenant, body as any);
		assert.equal(published.status, "published");
		const republished = await lib.publishProduct(tenant, { ...body, name: "iPhone 15 Pro" } as any);
		assert.equal(republished.id, published.id, "republish updates same record");
		assert.equal((await lib.getPublishedProduct(tenant, published.id)).id, published.id);
		const list = await lib.listPublishedProducts(tenant, { status: "published" as any }, 1, 20);
		assert.ok(list.items.some((p) => p.id === published.id));
		const audit: any = await lib.getSeoAudit(tenant);
		assert.ok(typeof audit.score === "number" || Array.isArray(audit.issues));
		await assert.rejects(
			() => lib.publishProduct(tenant, { ...body, catalogProductId: randomUUID(), name: "" } as any),
			(e: any) => e.status >= 400 && e.status < 500,
		);

		const pub: any = await lib.fetchPublicProductPage(storefront, `iphone-15-${suffix}`);
		assert.equal(pub.status, 200);
		assert.equal(pub.page.product.id, published.id);
		const renamed = await lib.updateProductSlug(tenant, published.id, `iphone-15-pro-${suffix}`);
		assert.equal(renamed.slug, `iphone-15-pro-${suffix}`);
		const redirect: any = await lib.fetchPublicProductPage(storefront, `iphone-15-${suffix}`);
		assert.equal(redirect.redirect.status, 301);
		assert.match(redirect.redirect.to, new RegExp(`iphone-15-pro-${suffix}`));
		await assert.rejects(
			() => lib.updateProductSlug(tenant, published.id, "!!!"),
			(e: any) => e.status === 400,
		);

		const catPage: any = await lib.fetchPublicCategoryPage(storefront, `iphone-${suffix}`);
		assert.equal(catPage.status, 200);
		const tagPage: any = await lib.fetchPublicTagPage(storefront, `sale-${suffix}`);
		assert.equal(tagPage.status, 200);
		const sitemap = await lib.fetchSitemapIndex(storefront);
		assert.equal(sitemap.status, 200);
		assert.match(sitemap.text, /sitemap/);
		const fileMatch = sitemap.text.match(/sitemaps\/([A-Za-z0-9._-]+\.xml)/);
		assert.ok(fileMatch, sitemap.text.slice(0, 300));
		const sitemapFile = await lib.fetchSitemapFile(storefront, fileMatch[1]!);
		assert.equal(sitemapFile.status, 200);
		const robots = await lib.fetchRobots(storefront);
		assert.equal(robots.status, 200);
		assert.match(robots.text, /User-agent|Sitemap/);
		const feed = await lib.fetchMerchantFeed(storefront);
		assert.equal(feed.status, 200);
		assert.match(feed.text, new RegExp(`iphone-15-pro-${suffix}`));

		const unpublished = await lib.unpublishProduct(tenant, published.id);
		assert.notEqual(unpublished.status, "published");
		const hidden: any = await lib.fetchPublicProductPage(storefront, `iphone-15-pro-${suffix}`);
		assert.notEqual(hidden.status, 200);
		await lib.publishProduct(tenant, { ...body, slug: `iphone-15-pro-${suffix}` } as any);
	});

	test("brands + trade-in config + public landing pages + delete cleanup", async () => {
		assert.equal(await lib.getTradeInConfig(tenant), null, "404 maps to null before config");
		assert.equal(lib.TRADE_IN_GRADE_FACTORS.A, 0.85);
		const brand: any = await lib.upsertBrandLanding(tenant, {
			brand: "Apple", slug: `apple-${suffix}`, intro: "Apple intro", status: "published",
		} as any);
		assert.equal((brand.landing ?? brand).slug, `apple-${suffix}`);
		assert.ok((await lib.listBrandLandings(tenant)).some((b) => b.slug === `apple-${suffix}`));
		const brandPage: any = await lib.fetchPublicBrandPage(storefront, `apple-${suffix}`);
		assert.equal(brandPage.status, 200);

		const config = await lib.upsertTradeInConfig(tenant, {
			title: "Thu cũ đổi mới", description: "Desc", intro: "Intro",
			priceRows: [{ modelLine: "iPhone 13", referencePrice: 10000000, currency: "VND" }],
			status: "published",
		} as any);
		assert.equal(config.title, "Thu cũ đổi mới");
		assert.equal((await lib.getTradeInConfig(tenant))?.title, "Thu cũ đổi mới");
		const tradeInPage: any = await lib.fetchPublicTradeInPage(storefront);
		assert.equal(tradeInPage.status, 200);

		await lib.deleteTag(tenant, (globalThis as any).__feSeoTagId);
		await lib.deleteCategory(tenant, (globalThis as any).__feSeoCategoryId);
	});
});
