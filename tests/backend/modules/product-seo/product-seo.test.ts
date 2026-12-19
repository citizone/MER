import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
const suffix = randomUUID().slice(0, 8).toLowerCase();
const storefront = `shop-${suffix}`;
const base = () => `/orgs/${tenant}/product-seo`;
const items = (d: any) => (Array.isArray(d) ? d : d.items);

async function req(method: string, path: string, body?: unknown, expect?: number) {
	const res = await api.request(method, `${base()}${path}`, { token: owner.token, body });
	if (expect !== undefined)
		assert.equal(res.status, expect, `${method} ${path} ${JSON.stringify(res.body).slice(0, 240)}`);
	return res;
}

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

describe("product-seo route matrix", () => {
	test("every route guarded (public routes exempt from auth)", async () => {
		const routes = await runRouteMatrix(api, "product-seo", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 30, `routes=${routes.length}`);
		// Permission metadata uses constants, so matrix cannot see staff
		// checks; assert them explicitly here.
		const staffRead = await api.request("GET", `${base()}/products`, { token: staff.token });
		assert.equal(staffRead.status, 403);
		const staffWrite = await api.request("POST", `${base()}/categories`, {
			token: staff.token,
			body: { slug: `staff-${suffix}`, name: "Staff" },
		});
		assert.equal(staffWrite.status, 403);
	});
});

describe("product-seo lifecycle", () => {
	test("storefronts create/list/get, duplicate slug across tenants conflict, validation", async () => {
		const created = (await req("POST", "/storefronts", {
			slug: storefront,
			name: `Shop ${suffix}`,
			baseUrl: "https://shop.example.com",
			defaultLocale: "vi",
			locales: ["vi", "en"],
		}, 201)).body.data;
		assert.equal(created.slug, storefront);
		assert.equal(created.tenantId, tenant);
		const list = items((await req("GET", "/storefronts", undefined, 200)).body.data);
		assert.ok(list.some((s: any) => s.slug === storefront));
		assert.equal((await req("GET", `/storefronts/${storefront}`, undefined, 200)).body.data.slug, storefront);
		// another tenant cannot hijack the slug
		const hijack = await api.request("POST", `/orgs/${other.tenantId}/product-seo/storefronts`, {
			token: other.token,
			body: { slug: storefront, name: "Hijack", baseUrl: "https://evil.example.com", defaultLocale: "vi", locales: ["vi"] },
		});
		assert.equal(hijack.status, 409);
		const otherList = await api.request("GET", `/orgs/${other.tenantId}/product-seo/storefronts`, {
			token: other.token,
		});
		assert.ok(!items(otherList.body.data).some((s: any) => s.slug === storefront));
		for (const body of [
			{ slug: "Bad Slug!", name: "x", baseUrl: "https://a.example.com", defaultLocale: "vi", locales: ["vi"] },
			{ slug: `ok-${suffix}`, name: "x", baseUrl: "not-a-url", defaultLocale: "vi", locales: ["vi"] },
			{ slug: `ok2-${suffix}`, name: "x", baseUrl: "https://a.example.com", defaultLocale: "fr", locales: ["vi"] },
			null,
			{},
		]) {
			const res = await req("POST", "/storefronts", body);
			assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)?.slice(0, 70)} -> ${res.status}`);
			assertEnvelope(res.body, "storefront validation");
		}
	});

	test("categories/tags CRUD, tree, duplicate slug, cycle + children conflicts, isolation", async () => {
		const parent = (await req("POST", "/categories", {
			slug: `dien-thoai-${suffix}`,
			name: "Điện thoại",
			description: "Phones",
		}, 201)).body.data;
		const child = (await req("POST", "/categories", {
			slug: `iphone-${suffix}`,
			name: "iPhone",
			parentId: parent.id,
		}, 201)).body.data;
		const dup = await req("POST", "/categories", { slug: `dien-thoai-${suffix}`, name: "Dup" });
		assert.equal(dup.status, 409);
		const tree = items((await req("GET", "/categories", undefined, 200)).body.data);
		const parentNode = tree.find((n: any) => n.category.id === parent.id);
		assert.ok(parentNode);
		assert.ok(parentNode.children.some((n: any) => n.category.id === child.id));
		const patched = await req("PATCH", `/categories/${child.id}`, { name: "iPhone Pro", seoTitle: "iPhone" }, 200);
		assert.equal(patched.body.data.name, "iPhone Pro");
		const cycle = await req("PATCH", `/categories/${parent.id}`, { parentId: child.id });
		assert.ok(cycle.status >= 400 && cycle.status < 500, "cycle rejected");
		const deleteParent = await req("DELETE", `/categories/${parent.id}`);
		assert.equal(deleteParent.status, 409, "children block delete");
		const fitness = await req("GET", `/categories/${parent.id}/sitelink-fitness`, undefined, 200);
		assert.ok(fitness.body.data !== undefined);
		const leak = await api.request("PATCH", `/orgs/${other.tenantId}/product-seo/categories/${child.id}`, {
			token: other.token,
			body: { name: "Leak" },
		});
		assert.equal(leak.status, 404);

		const tag = (await req("POST", "/tags", { slug: `sale-${suffix}`, name: "Sale" }, 201)).body.data;
		const dupTag = await req("POST", "/tags", { slug: `sale-${suffix}`, name: "Dup" });
		assert.equal(dupTag.status, 409);
		const overview = (await req("GET", `/tags/${tag.id}`, undefined, 200)).body.data;
		assert.equal(overview.tag.id, tag.id);
		assert.equal(overview.publishedProductCount, 0);
		const tags = items((await req("GET", "/tags", undefined, 200)).body.data);
		assert.ok(tags.some((t: any) => (t.tag ?? t).id === tag.id));
		const patchedTag = await req("PATCH", `/tags/${tag.id}`, { name: "Big Sale" }, 200);
		assert.equal(patchedTag.body.data.name, "Big Sale");
		for (const [path, body] of [
			["/categories", {}],
			["/categories", null],
			["/categories", { slug: "!!!", name: "x" }],
			["/categories", { slug: `x-${suffix}`, name: "x".repeat(10001) }],
			["/categories", { slug: `y-${suffix}`, name: "x", parentId: randomUUID() }],
			["/tags", { slug: "", name: "x" }],
			["/tags", null],
		] as [string, unknown][]) {
			const res = await req("POST", path, body);
			assert.ok(res.status >= 400 && res.status < 500, `${path} ${JSON.stringify(body)?.slice(0, 60)} -> ${res.status}`);
		}
		// keep ids for product test via closure on globalThis-free approach:
		(globalThis as any).__seoCategoryId = child.id;
		(globalThis as any).__seoTagId = tag.id;
	});

	test("publish product, republish idempotent, slug rename redirect, unpublish, audit, public pages", async () => {
		const catalogProductId = randomUUID();
		const categoryId = (globalThis as any).__seoCategoryId as string;
		const tagId = (globalThis as any).__seoTagId as string;
		const published = (await req("POST", "/products/publish", {
			catalogProductId,
			slug: `iphone-15-${suffix}`,
			name: "iPhone 15",
			description: "Desc",
			seoTitle: "iPhone 15 chính hãng",
			seoDescription: "Mua iPhone 15",
			sku: `IP15-${suffix.toUpperCase()}`,
			price: { amount: 20000000, currency: "VND" },
			availability: "in_stock",
			categoryIds: [categoryId],
			tagIds: [tagId],
			brand: "Apple",
			gtin: "0194253400001",
			images: [{ url: "https://cdn.example.com/ip15.jpg", alt: "iPhone 15" }],
		}, 201)).body.data;
		assert.equal(published.status, "published");
		assert.equal(published.slug, `iphone-15-${suffix}`);
		// republish same catalog product updates same record
		const republished = (await req("POST", "/products/publish", {
			catalogProductId,
			slug: `iphone-15-${suffix}`,
			name: "iPhone 15 Pro",
			description: "Desc Pro",
			availability: "in_stock",
			sku: `IP15-${suffix.toUpperCase()}`,
			price: { amount: 21000000, currency: "VND" },
			categoryIds: [categoryId],
			tagIds: [tagId],
			brand: "Apple",
			gtin: "0194253400001",
			images: [{ url: "https://cdn.example.com/ip15.jpg", alt: "iPhone 15" }],
		}, 201)).body.data;
		assert.equal(republished.id, published.id);
		assert.equal(republished.name, "iPhone 15 Pro");
		// slug taken by different product conflicts
		const slugClash = await req("POST", "/products/publish", {
			catalogProductId: randomUUID(),
			slug: `iphone-15-${suffix}`,
			name: "Clash",
			sku: `CLASH-${suffix.toUpperCase()}`,
			price: { amount: 1, currency: "VND" },
		});
		assert.equal(slugClash.status, 409);

		assert.equal((await req("GET", `/products/${published.id}`, undefined, 200)).body.data.id, published.id);
		const list = items((await req("GET", "/products?status=published&page=1&pageSize=10", undefined, 200)).body.data);
		assert.ok(list.some((p: any) => p.id === published.id));
		const audit = (await req("GET", "/audit", undefined, 200)).body.data;
		assert.ok(typeof audit.score === "number" || Array.isArray(audit.issues));

		// public page without auth
		const pub = await api.request("GET", `/public/${storefront}/products/iphone-15-${suffix}`);
		assert.equal(pub.status, 200, JSON.stringify(pub.body).slice(0, 200));
		assert.equal(pub.body.data.product.id, published.id);
		// rename slug -> old slug redirects
		const renamed = await req("PUT", `/products/${published.id}/slug`, { slug: `iphone-15-pro-${suffix}` }, 200);
		assert.equal(renamed.body.data.slug, `iphone-15-pro-${suffix}`);
		const redirect = await api.request("GET", `/public/${storefront}/products/iphone-15-${suffix}`);
		assert.equal(redirect.status, 200);
		assert.equal(redirect.body.redirect.status, 301);
		assert.match(redirect.body.redirect.to, new RegExp(`iphone-15-pro-${suffix}`));
		const badSlug = await req("PUT", `/products/${published.id}/slug`, { slug: "!!!" });
		assert.equal(badSlug.status, 400);
		const nullSlug = await req("PUT", `/products/${published.id}/slug`, null);
		assert.equal(nullSlug.status, 400);

		// category/tag/brand public pages + sitemap/robots/feed
		const catPage = await api.request("GET", `/public/${storefront}/categories/iphone-${suffix}`);
		assert.equal(catPage.status, 200, JSON.stringify(catPage.body).slice(0, 160));
		const tagPage = await api.request("GET", `/public/${storefront}/tags/sale-${suffix}`);
		assert.equal(tagPage.status, 200);
		const sitemap = await api.request("GET", `/public/${storefront}/sitemap.xml`);
		assert.equal(sitemap.status, 200);
		assert.match(String(sitemap.body), /sitemap/);
		const sitemapFileName = String(sitemap.body).match(/sitemaps\/([\w.-]+\.xml)/)?.[1];
		const sitemapFile = await api.request(
			"GET",
			`/public/${storefront}/sitemaps/${sitemapFileName ?? "khong-ton-tai.xml"}`,
		);
		assert.equal(sitemapFile.status, sitemapFileName ? 200 : 404);
		if (sitemapFileName) assert.match(String(sitemapFile.body), /<urlset|<sitemapindex/);
		const robots = await api.request("GET", `/public/${storefront}/robots.txt`);
		assert.equal(robots.status, 200);
		assert.match(String(robots.body), /User-agent|Sitemap/);
		const feed = await api.request("GET", `/public/${storefront}/feeds/google-merchant.xml`);
		assert.equal(feed.status, 200);
		assert.match(String(feed.body), /iphone-15-pro/);
		const missingStorefront = await api.request("GET", `/public/nope-${suffix}/products/x`);
		assert.ok(missingStorefront.status >= 400 && missingStorefront.status < 500);

		// unpublish hides from public, publish restores
		const unpublished = await req("POST", `/products/${published.id}/unpublish`, {}, 201);
		assert.equal(unpublished.body.data.status, "draft");
		const hidden = await api.request("GET", `/public/${storefront}/products/iphone-15-pro-${suffix}`);
		assert.equal(hidden.status, 404);
		const repub = await req("POST", `/products/${published.id}/publish`, {}, 201);
		assert.equal(repub.body.data.status, "published");

		for (const body of [
			{},
			null,
			{ catalogProductId: randomUUID(), slug: `a-${suffix}`, name: "x", sku: "S", price: { amount: -1, currency: "VND" } },
			{ catalogProductId: randomUUID(), slug: `b-${suffix}`, name: "x", sku: "S", price: { amount: "1", currency: "VND" } },
			{ catalogProductId: randomUUID(), slug: `c-${suffix}`, name: "x".repeat(10001), sku: "S", price: { amount: 1, currency: "VND" } },
			{ catalogProductId: randomUUID(), slug: `d-${suffix}`, name: "x", sku: "S", price: { amount: 1, currency: "VND" }, availability: "maybe" },
			{ catalogProductId: randomUUID(), slug: `e-${suffix}`, name: "x", sku: "S", price: { amount: 1, currency: "VND" }, categoryIds: "nope" },
		]) {
			const res = await req("POST", "/products/publish", body);
			assert.ok(res.status >= 400 && res.status < 500, `publish ${JSON.stringify(body)?.slice(0, 70)} -> ${res.status}`);
			assertEnvelope(res.body, "publish validation");
		}
	});

	test("brands + trade-in config + public landing pages, bulk metadata/feed fix/traffic alerts", async () => {
		const brand = await req("POST", "/brands", {
			brand: "Apple",
			slug: `apple-${suffix}`,
			intro: "Apple intro",
			status: "published",
		}, 201);
		assert.ok(brand.body.data.landing?.slug === `apple-${suffix}` || brand.body.data.slug === `apple-${suffix}`,
			JSON.stringify(brand.body.data).slice(0, 200));
		const brands = items((await req("GET", "/brands", undefined, 200)).body.data);
		assert.ok(brands.some((b: any) => b.slug === `apple-${suffix}`));
		const brandPage = await api.request("GET", `/public/${storefront}/brands/apple-${suffix}`);
		assert.equal(brandPage.status, 200, JSON.stringify(brandPage.body).slice(0, 160));

		const beforeConfig = await req("GET", "/trade-in/config");
		assert.ok(beforeConfig.status === 404 || beforeConfig.status === 200);
		const config = await req("PUT", "/trade-in/config", {
			title: "Thu cũ đổi mới",
			description: "Desc",
			intro: "Intro",
			priceRows: [{ modelLine: "iPhone 13", referencePrice: 10000000, currency: "VND" }],
			status: "published",
		}, 200);
		assert.equal(config.body.data.title, "Thu cũ đổi mới");
		assert.equal((await req("GET", "/trade-in/config", undefined, 200)).body.data.title, "Thu cũ đổi mới");
		const tradeInPage = await api.request("GET", `/public/${storefront}/trade-in`);
		assert.equal(tradeInPage.status, 200, JSON.stringify(tradeInPage.body).slice(0, 160));

		const bulk = await req("POST", "/bulk-metadata", {});
		assert.ok(bulk.status < 500, `bulk ${bulk.status} ${JSON.stringify(bulk.body).slice(0, 160)}`);
		const fix = await req("POST", "/feed-auto-fix", {});
		assert.ok(fix.status < 500);
		const alerts = await req("POST", "/traffic-alerts", { current: [], previous: [] });
		assert.ok(alerts.status < 500, `alerts ${alerts.status} ${JSON.stringify(alerts.body).slice(0, 160)}`);
		const badBrand = await req("POST", "/brands", { brand: "", intro: "" });
		assert.ok(badBrand.status >= 400 && badBrand.status < 500);
		const badTradeIn = await req("PUT", "/trade-in/config", null);
		assert.ok(badTradeIn.status >= 400 && badTradeIn.status < 500, `bad trade-in ${badTradeIn.status}`);
	});

	test("delete tag/category cleanup paths", async () => {
		const tag = (await req("POST", "/tags", { slug: `temp-${suffix}`, name: "Temp" }, 201)).body.data;
		assert.equal((await req("DELETE", `/tags/${tag.id}`, undefined, 200)).body.data.deleted, true);
		assert.equal((await req("GET", `/tags/${tag.id}`)).status, 404);
		const cat = (await req("POST", "/categories", { slug: `temp-cat-${suffix}`, name: "TempCat" }, 201)).body.data;
		assert.equal((await req("DELETE", `/categories/${cat.id}`, undefined, 200)).body.data.deleted, true);
	});
});
