import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Muse 016 (2027-01-02): SEO .com dứt điểm. mercms.com is the only
// canonical/indexable apex; mercms.shop 301-redirects (path+query)
// and must never resurface in canonical/hreflang/OG/JSON-LD,
// sitemap, robots, IndexNow, seeded public copy or docs. GA/GTM
// cross-domain tracking of .shop stays (analytics.ts linker).
const read = (path: string) => readFileSync(path, "utf8");

test("016: legacy .shop absolute URLs normalize to .com (web + backend)", async () => {
	const seo = await import("../../apps/web/components/site/seo");
	assert.equal(
		seo.normalizeLegacyPlatformUrl("https://mercms.shop/images/a.png?x=1"),
		"https://mercms.com/images/a.png?x=1",
	);
	assert.equal(
		seo.normalizeLegacyPlatformUrl("https://www.mercms.shop/bang-gia"),
		"https://mercms.com/bang-gia",
	);
	// Tenant/CDN hosts and .shop subdomains (api/admin still live) pass through.
	assert.equal(
		seo.normalizeLegacyPlatformUrl("https://cdn.example.com/a.png"),
		"https://cdn.example.com/a.png",
	);
	assert.equal(
		seo.normalizeLegacyPlatformUrl("https://api.mercms.shop/api/v1"),
		"https://api.mercms.shop/api/v1",
	);
	// Stored raster artwork on .shop can no longer become og:image/JSON-LD.
	assert.equal(
		seo.schemaImageUrl("MER", "https://mercms.shop/images/cover.jpg"),
		"https://mercms.com/images/cover.jpg",
	);
	const domain = await import(
		"../../packages/backend-modules/src/groups/system/modules/mer-platform/domain/mer-platform"
	);
	assert.equal(
		domain.normalizeLegacyPlatformUrl("https://mercms.shop/"),
		"https://mercms.com/",
	);
	const defaults = domain.defaultMerPlatformSettings();
	assert.equal(defaults.domain, "mercms.com");
	assert.ok(defaults.seo.ogImageUrl.startsWith("https://mercms.com/"));
	// Public SEO read path normalizes rows seeded before the switch.
	const service = read(
		"packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service.ts",
	);
	assert.match(service, /canonicalUrl: normalizeLegacyPlatformUrl\(/);
	assert.match(service, /ogImageUrl: normalizeLegacyPlatformUrl\(/);
	assert.doesNotMatch(service, /canonicalUrl: `https:\/\/mercms\.shop/);
	assert.doesNotMatch(service, /canonicalUrl: "https:\/\/mercms\.shop/);
});

test("016: IndexNow never announces the legacy .shop host", async () => {
	const indexnow = await import("../../apps/api/src/indexnow");
	assert.equal(indexnow.normalizeIndexNowHost("mercms.shop"), "mercms.com");
	assert.equal(
		indexnow.normalizeIndexNowHost("https://www.mercms.shop/x"),
		"mercms.com",
	);
	assert.equal(indexnow.normalizeIndexNowHost("mercms.com"), "mercms.com");
	assert.equal(
		indexnow.resolveIndexNowConfig({ MER_INDEXNOW_HOST: "mercms.shop" }).host,
		"mercms.com",
	);
	assert.match(
		read("scripts/indexnow-submit.mjs"),
		/replace\(\/\^\(www\\\.\)\?mercms\\\.shop\$\/, "mercms\.com"\)/,
	);
});

test("016: storefront + docs canonical surfaces default to .com", () => {
	for (const file of [
		"apps/storefront/nuxt.config.ts",
		"apps/storefront/app/composables/useMerSeo.ts",
		"apps/storefront/server/routes/sitemap.xml.ts",
		"apps/storefront/server/routes/robots.txt.ts",
		"apps/storefront/Dockerfile",
	]) {
		assert.doesNotMatch(read(file), /https:\/\/(api\.)?mercms\.shop/, file);
		assert.match(read(file), /mercms\.com/, file);
	}
	// A legacy .shop env value is normalized, not trusted as canonical.
	for (const file of [
		"apps/storefront/app/composables/useMerSeo.ts",
		"apps/storefront/server/routes/sitemap.xml.ts",
		"apps/storefront/server/routes/robots.txt.ts",
	]) {
		assert.match(read(file), /mercms\\\.shop\$\/i, "https:\/\/mercms\.com"/, file);
	}
	const docs: [string, string][] = [
		["infra/docs-site/index.html", "https://docs.mercms.com/"],
		["infra/docs-site/api-reference.html", "https://docs.mercms.com/api-reference.html"],
		["infra/docs-site/integration-guide.html", "https://docs.mercms.com/integration-guide.html"],
	];
	for (const [file, url] of docs) {
		const html = read(file);
		assert.ok(html.includes(`<link rel="canonical" href="${url}">`), file);
		assert.ok(html.includes(`<meta property="og:url" content="${url}">`), file);
		assert.doesNotMatch(html, /https:\/\/api\.mercms\.shop/, file);
	}
});

test("016: seeded public copy/artwork names .com, never .shop", () => {
	for (const file of [
		"packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-content-default.ts",
		"packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-pages-default.ts",
		"packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-default.ts",
		"packages/backend-modules/src/groups/system/modules/website-packs/domain/website-packs.ts",
		"packages/backend-modules/src/groups/system/modules/website-packs/domain/blueprint-library.ts",
		"packages/backend-modules/src/groups/system/modules/classifieds/domain/classifieds.ts",
		"frontend/src/components/mer/platformSeo/PlatformSeoSection.tsx",
		"frontend/src/components/mer/productSeo/ProductSeoSection.tsx",
		"scripts/seo-audit-crawl.py",
		"apps/api/src/bootstrap/mer-platform-bootstrap.service.ts",
	]) {
		assert.doesNotMatch(read(file), /mercms\.shop/, file);
	}
});

test("016: host policy covers ws.* + Search Console checklist, no fake token", async () => {
	const policy = await import(
		"../../packages/backend-modules/src/groups/system/modules/platform-seo/domain/host-policy"
	);
	for (const host of ["ws.mercms.com", "ws.mercms.shop"]) {
		const p = policy.platformHostPolicy(host);
		assert.equal(p?.indexable, false, host);
		assert.equal(p?.sitemapEligible, false, host);
		assert.equal(p?.forcedRobots, "noindex,nofollow", host);
		assert.equal(p?.robotsDisallowAll, true, host);
	}
	const checklist = policy.SEARCH_CONSOLE_MIGRATION_CHECKLIST.join("\n");
	for (const needle of [
		"Domain Property mercms.com",
		"DNS TXT",
		"https://mercms.com/sitemap.xml",
		"Change of Address",
		"301",
		"12 months",
	]) {
		assert.ok(checklist.includes(needle), needle);
	}
	// Verification tokens are never committed: env example stays empty.
	const env = read(".env.production.example");
	assert.match(env, /^GOOGLE_SITE_VERIFICATION=$/m);
	assert.match(env, /^BING_SITE_VERIFICATION=$/m);
	assert.match(env, /SEARCH_CONSOLE_MIGRATION_CHECKLIST/);
	assert.match(env, /Change of Address/);
});

test("016: every .shop/www redirect block is 301 with path+query preserved", () => {
	const rendered = read("infra/nginx/templates/mer.conf.template")
		.replaceAll("${DOMAIN_ALIAS}", "mercms.com")
		.replaceAll("${DOMAIN}", "mercms.shop");
	// No redirect may drop the path/query (bare host or $uri) or use 302/307/308.
	assert.doesNotMatch(rendered, /return 30[2378] https:\/\/mercms\.com/);
	assert.doesNotMatch(rendered, /return 301 https:\/\/mercms\.com;/);
	assert.doesNotMatch(rendered, /return 301 https:\/\/mercms\.com\$uri;/);
	const redirects = rendered.match(/return 301 https:\/\/mercms\.com[^;]*;/g) ?? [];
	assert.ok(redirects.length >= 4, `redirect blocks: ${redirects.length}`);
	for (const line of redirects) {
		assert.equal(line, "return 301 https://mercms.com$request_uri;");
	}
});
