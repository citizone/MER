import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Peter (2027-01-02): mercms.com is the primary international face
// for SEO Google; mercms.shop is kept alive (301 apex, working
// subdomains), never abandoned and never canonical.
const read = (path: string) => readFileSync(path, "utf8");

test("canonical/OG/Twitter/hreflang point at mercms.com", async () => {
	const seo = await import("../../apps/web/components/site/seo");
	assert.equal(seo.SITE_URL, "https://mercms.com");
	const meta = seo.pageMetadata({
		title: "MER Platform",
		description:
			"Nền tảng ERP đa kênh cho chuỗi bán lẻ và phân phối tại Việt Nam, triển khai nhanh và bảo trì dài hạn.",
		path: "/bang-gia",
	});
	assert.equal(meta.alternates?.canonical, "https://mercms.com/bang-gia");
	assert.deepEqual(meta.alternates?.languages, {
		vi: "https://mercms.com/bang-gia",
		en: "https://mercms.com/bang-gia?lang=en",
		"x-default": "https://mercms.com/bang-gia",
	});
	const og = meta.openGraph as { url?: string; images?: { url: string }[] };
	assert.equal(og.url, "https://mercms.com/bang-gia");
	assert.ok(og.images?.[0]?.url.startsWith("https://mercms.com/og?"));
	const twitter = meta.twitter as { images?: { url: string }[] };
	assert.ok(twitter.images?.[0]?.url.startsWith("https://mercms.com/og?"));
	// LanguageProvider honours the hreflang ?lang=en alternate.
	assert.match(read("apps/web/components/site/language.tsx"), /"lang"/);
});

test("robots + sitemap + schema use mercms.com", async () => {
	const robots = (await import("../../apps/web/app/robots")).default();
	assert.equal(robots.sitemap, "https://mercms.com/sitemap.xml");
	assert.equal(robots.host, "https://mercms.com");
	assert.match(read("apps/web/app/sitemap.ts"), /SITE_URL/);
	assert.match(read("apps/web/components/site/jsonld.tsx"), /SITE_URL/);
	assert.doesNotMatch(
		read("apps/web/components/site/seo.ts"),
		/https:\/\/mercms\.shop/,
	);
});

test("nginx: .shop apex 301 to .com, subdomains serve on both", () => {
	const rendered = read("infra/nginx/templates/mer.conf.template")
		.replaceAll("${DOMAIN_ALIAS}", "mercms.com")
		.replaceAll("${DOMAIN}", "mercms.shop");
	// Apex block serves .com and 301-redirects the legacy .shop host
	// with path+query preserved.
	assert.match(rendered, /server_name mercms\.shop mercms\.com;/);
	assert.match(
		rendered,
		/if \(\$host = mercms\.shop\) \{\s*return 301 https:\/\/mercms\.com\$request_uri;/,
	);
	assert.match(
		rendered,
		/server_name www\.mercms\.shop www\.mercms\.com;[\s\S]*?return 301 https:\/\/mercms\.com\$request_uri;/,
	);
	// Internal/public subdomains identical on both domains, no
	// redirect breaking sessions or API integrations.
	for (const role of ["admin", "api", "docs"]) {
		assert.match(
			rendered,
			new RegExp(`server_name ${role}\\.mercms\\.shop ${role}\\.mercms\\.com;`),
		);
	}
	assert.match(rendered, /server_name dev\.mercms\.shop;/);
	assert.match(rendered, /server_name dev\.mercms\.com;/);
	// Per-SNI cert lineage so a missing .com wildcard never blocks .shop.
	assert.match(rendered, /map \$ssl_server_name \$mer_cert_lineage/);
});

test("host policy: .com canonical, .shop kept alive, internal noindex", async () => {
	const policy = await import(
		"../../packages/backend-modules/src/groups/system/modules/platform-seo/domain/host-policy"
	);
	assert.equal(policy.CANONICAL_HOST, "mercms.com");
	assert.equal(policy.platformHostPolicy("mercms.com")?.indexable, true);
	assert.equal(policy.platformHostPolicy("mercms.shop")?.role, "redirect");
	assert.equal(
		policy.platformHostPolicy("mercms.shop")?.canonicalHost,
		"mercms.com",
	);
	assert.equal(
		policy.platformHostPolicy("docs.mercms.shop")?.canonicalHost,
		"docs.mercms.com",
	);
	for (const host of [
		"admin.mercms.com",
		"api.mercms.com",
		"dev.mercms.com",
		"admin.mercms.shop",
		"api.mercms.shop",
		"dev.mercms.shop",
	]) {
		const p = policy.platformHostPolicy(host);
		assert.equal(p?.indexable, false, host);
		assert.equal(p?.sitemapEligible, false, host);
		assert.equal(p?.forcedRobots, "noindex,nofollow", host);
	}
	// Unlisted subdomains of either domain fail closed.
	assert.equal(
		policy.platformHostPolicy("random.mercms.com")?.indexable,
		false,
	);
});

test("IndexNow + CORS default to the primary domain, both tracked", async () => {
	assert.match(
		read("scripts/indexnow-submit.mjs"),
		/DOMAIN_ALIAS \|\| "mercms\.com"/,
	);
	const cors = await import("../../apps/api/src/cors-options");
	const origins = cors.allowedOriginsFromEnv({
		DOMAIN: "mercms.shop",
		DOMAIN_ALIAS: "mercms.com",
		NODE_ENV: "production",
	});
	for (const origin of [
		"https://mercms.com",
		"https://admin.mercms.com",
		"https://dev.mercms.com",
		"https://mercms.shop",
		"https://admin.mercms.shop",
		"https://dev.mercms.shop",
	]) {
		assert.ok(origins.includes(origin), origin);
	}
	// GA tag loads on both domains (tracking never abandons a host).
	const layout = read("apps/web/app/layout.tsx");
	assert.match(layout, /host !== "mercms\.com"/);
	assert.match(layout, /host !== "mercms\.shop"/);
});
