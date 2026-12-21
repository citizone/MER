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

	test("catalog publish projects SEO; direct publish refused; public pages/sitemap/robots/feed", async () => {
		const body = {
			catalogProductId: randomUUID(),
			slug: `direct-${suffix}`,
			name: "Direct",
			sku: `DIRECT-${suffix.toUpperCase()}`,
			price: { amount: 1, currency: "VND" },
			availability: "in_stock" as const,
		};
		await assert.rejects(
			() => lib.publishProduct(tenant, body as any),
			(e: any) => e.status === 409 && e.code === "CATALOG_SOURCE_OF_TRUTH",
		);

		const created = await api.request("POST", `/orgs/${tenant}/products`, {
			token: owner.token,
			body: {
				sku: `IP15-${suffix.toUpperCase()}`,
				name: "iPhone 15",
				brandName: "Apple",
				barcode: "0194253400001",
				slug: `iphone-15-${suffix}`,
				storefront: {
					publishStatus: "published",
					description: "Desc",
					seo: { title: "iPhone 15 chính hãng", description: "Mua iPhone 15" },
					featuredImage: "https://cdn.example.com/ip15.jpg",
				},
			},
		});
		assert.equal(created.status, 201, JSON.stringify(created.body).slice(0, 240));
		const catalogProductId = created.body.data.id as string;
		const variant = await api.request(
			"POST",
			`/orgs/${tenant}/products/${catalogProductId}/variants`,
			{ token: owner.token, body: { sku: `IP15-V-${suffix.toUpperCase()}`, price: 20000000 } },
		);
		assert.equal(variant.status, 201, JSON.stringify(variant.body).slice(0, 240));

		const list = await lib.listPublishedProducts(tenant, { status: "published" as any }, 1, 50);
		const published = list.items.find((p: any) => p.catalogProductId === catalogProductId);
		assert.ok(published, `projection missing: ${JSON.stringify(list.items).slice(0, 300)}`);
		assert.equal((await lib.getPublishedProduct(tenant, published.id)).id, published.id);
		const audit: any = await lib.getSeoAudit(tenant);
		assert.ok(typeof audit.score === "number" || Array.isArray(audit.issues));

		const pub: any = await lib.fetchPublicProductPage(storefront, `iphone-15-${suffix}`);
		assert.equal(pub.status, 200);
		assert.equal(pub.page.product.id, published.id);

		const renamed = await api.request("PATCH", `/orgs/${tenant}/products/${catalogProductId}`, {
			token: owner.token,
			body: { slug: `iphone-15-pro-${suffix}` },
		});
		assert.equal(renamed.status, 200, JSON.stringify(renamed.body).slice(0, 240));
		const redirect: any = await lib.fetchPublicProductPage(storefront, `iphone-15-${suffix}`);
		assert.equal(redirect.redirect.status, 301);
		assert.match(redirect.redirect.to, new RegExp(`iphone-15-pro-${suffix}`));

		const catPage: any = await lib.fetchPublicCategoryPage(storefront, `iphone-${suffix}`);
		assert.equal(catPage.status, 200);
		const tagPage: any = await lib.fetchPublicTagPage(storefront, `sale-${suffix}`);
		assert.equal(tagPage.status, 200);
		const sitemap = await lib.fetchSitemapIndex(storefront);
		assert.equal(sitemap.status, 200);
		assert.match(sitemap.text, /sitemap/);
		const robots = await lib.fetchRobots(storefront);
		assert.equal(robots.status, 200);
		assert.match(robots.text, /User-agent|Sitemap/);
		const feed = await lib.fetchMerchantFeed(storefront);
		assert.equal(feed.status, 200);
		assert.match(feed.text, new RegExp(`iphone-15-pro-${suffix}`));

		const unpub = await api.request("PATCH", `/orgs/${tenant}/products/${catalogProductId}`, {
			token: owner.token,
			body: { storefront: { publishStatus: "draft" } },
		});
		assert.equal(unpub.status, 200, JSON.stringify(unpub.body).slice(0, 240));
		const hidden: any = await lib.fetchPublicProductPage(storefront, `iphone-15-pro-${suffix}`);
		assert.notEqual(hidden.status, 200);
		const repub = await api.request("PATCH", `/orgs/${tenant}/products/${catalogProductId}`, {
			token: owner.token,
			body: { storefront: { publishStatus: "published" } },
		});
		assert.equal(repub.status, 200, JSON.stringify(repub.body).slice(0, 240));
		const restored: any = await lib.fetchPublicProductPage(storefront, `iphone-15-pro-${suffix}`);
		assert.equal(restored.status, 200);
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
