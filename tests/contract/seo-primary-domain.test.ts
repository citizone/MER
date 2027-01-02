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

test("nginx: static certs per domain, .shop 301 to .com, alias strippable", () => {
	const template = read("infra/nginx/templates/mer.conf.template");
	const rendered = template
		.replaceAll("${DOMAIN_ALIAS}", "mercms.com")
		.replaceAll("${DOMAIN}", "mercms.shop");
	// NO variable ssl_certificate: workers load those at handshake
	// and die Permission denied on the root-only live tree (outage
	// 2027-01-02). Every cert path is static, loaded by master.
	assert.doesNotMatch(rendered, /ssl_certificate(_key)?\s+[^;]*\$/);
	assert.doesNotMatch(rendered, /mer_cert_lineage/);
	// Legacy apex/www .shop: redirect-only blocks, static .shop cert,
	// path+query preserved.
	assert.match(
		rendered,
		/server_name mercms\.shop;\s*\n\s*ssl_certificate\s+\/etc\/letsencrypt\/live\/mercms\.shop\/fullchain\.pem;[\s\S]*?return 301 https:\/\/mercms\.com\$request_uri;/,
	);
	assert.match(
		rendered,
		/server_name www\.mercms\.shop;[\s\S]*?return 301 https:\/\/mercms\.com\$request_uri;/,
	);
	// Primary apex + subdomains serve on .com with the static alias
	// lineage; .shop subdomains keep serving with the .shop lineage.
	for (const host of [
		"mercms.com",
		"www.mercms.com",
		"admin.mercms.com",
		"api.mercms.com",
		"docs.mercms.com",
		"dev.mercms.com",
	]) {
		assert.match(
			rendered,
			new RegExp(
				`server_name ${host.replaceAll(".", "\\.")};\\s*\\n\\s*ssl_certificate\\s+/etc/letsencrypt/live/mercms\\.com/fullchain\\.pem;`,
			),
			host,
		);
	}
	for (const role of ["admin", "api", "docs", "dev", "ws"]) {
		assert.match(
			rendered,
			new RegExp(
				`server_name ${role}\\.mercms\\.shop;\\s*\\n\\s*ssl_certificate\\s+/etc/letsencrypt/live/mercms\\.shop/fullchain\\.pem;`,
			),
			role,
		);
	}
	// Every alias block is wrapped for stripping until the .com
	// lineage exists, and the wrapper strips exactly those markers.
	assert.equal(template.match(/MER-ALIAS-BEGIN/g)?.length, 5); // admin/api/docs/dev/ws (011-009)
	assert.equal(template.match(/MER-ALIAS-END/g)?.length, 5);
	// 011-005: legacy 301 blocks + alias apex/www are separately
	// marked so a missing alias cert serves .shop instead of
	// redirecting to a dead .com.
	assert.equal(template.match(/MER-LEGACY-BEGIN/g)?.length, 2);
	assert.match(template, /MER-ALIAS-APEX-BEGIN/);
	assert.match(template, /MER-ALIAS-WWW-BEGIN/);
	const compose = read("compose.prod.yaml");
	assert.match(compose, /live\/\$\$\{DOMAIN_ALIAS\}\/fullchain\.pem/);
	assert.match(compose, /sed -i '\/MER-ALIAS-BEGIN\/,\/MER-ALIAS-END\/d'/);
	assert.match(compose, /MER-LEGACY-BEGIN/, "legacy 301 stripped before alias cert");
	assert.match(compose, /MER-ALIAS-APEX-BEGIN/, "alias apex rewritten to legacy storefront");
	// Health: .com apex mandatory only when its cert exists.
	const manage = read("scripts/manage.sh");
	assert.match(
		manage,
		/docker exec mer-cms-nginx test -f "\/etc\/letsencrypt\/live\/\$DOMAIN_ALIAS\/fullchain\.pem"/,
	);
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
	const analytics = read("apps/web/components/site/analytics.ts");
	assert.match(analytics, /GA_TRACKED_DOMAINS = \["mercms\.com", "mercms\.shop"\]/);
	assert.match(read("apps/web/app/layout.tsx"), /googleTagSnippet/);
});

test("011-017: no public-facing mercms.shop links/copy, GSC env plumbing", () => {
	for (const file of [
		"apps/web/components/site/content.ts",
		"apps/web/components/landing/locales.ts",
		"apps/web/components/site/projects.ts",
		"apps/web/components/site/pain-articles-6.ts",
		"apps/web/components/site/og-card.tsx",
		"apps/web/components/site/SiteShell.tsx",
		"apps/web/components/site/demo-enter.tsx",
		"apps/web/components/site/admin-showcase.tsx",
	]) {
		assert.doesNotMatch(read(file), /mercms\.shop/, file);
	}
	// Legacy .shop env can never become canonical.
	assert.match(read("apps/web/components/site/seo.ts"), /mercms\\\.shop\$\/i, "https:\/\/mercms\.com"/);
	// /admin shortcut lands on admin.mercms.com, path preserved.
	assert.match(read("infra/nginx/templates/mer.conf.template"), /rewrite \^\/admin\/\(\.\*\)\$ https:\/\/admin\.\$\{DOMAIN_ALIAS\}\/\$1 permanent;/);
	// Search Console verification meta via env, plumbed to web build.
	for (const file of ["apps/web/app/layout.tsx", "compose.yaml", "infra/docker/Dockerfile", ".env.production.example"]) {
		assert.ok(read(file).includes("GOOGLE_SITE_VERIFICATION"), file);
	}
	// IndexNow submits the .com host by default.
	assert.match(read("scripts/indexnow-submit.mjs"), /DOMAIN_ALIAS \|\| "mercms\.com"/);
});
