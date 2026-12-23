import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ARTICLES, CATEGORIES, PAIN_CATEGORIES } from "../../apps/web/components/site/content";
import { POLICIES } from "../../apps/web/components/site/policies";
import { PRODUCTS } from "../../apps/web/components/site/products";
import { PROJECTS } from "../../apps/web/components/site/projects";
import {
	ARTICLE_TAGS_BASE,
	PAIN_CATEGORY_TAGS,
	TAGS,
	tagsFor,
} from "../../apps/web/components/site/tags";
import { ARTICLE_TAG_MAP } from "../../apps/web/components/site/article-tags";
import {
	HOME_ARTICLES,
	NAV_CATEGORIES,
	NAV_PAIN_CATEGORIES,
	NAV_POLICIES,
	NAV_PRODUCT_GROUPS,
	NAV_PROJECTS,
	PROJECT_MARQUEE_NAMES,
} from "../../apps/web/components/site/nav-data";

/**
 * PERF-2312 (Ahrefs "Slow page" + 3XX): live TTFB was ~1.1-1.3s on
 * every request, including prerender cache HITs, 5KB fonts and
 * nginx-direct 301/404s — the cost sat in the proxy chain and in a
 * ~1.35MB content corpus shipped in every page's initial JS.
 * These tests pin the fixes: nginx proxy cache + CPU caps, the
 * generated slim nav data staying in sync with its sources, the
 * corpus staying out of the shell/home import graph, and the
 * redirect/canonical shape (apex https, no trailing slash) that
 * keeps Ahrefs' 3XX/HTTP->HTTPS notices to the unavoidable
 * entry-point redirects only.
 */

const read = (path: string) =>
	readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("generated nav-data matches the source content sets", () => {
	const slim = (rows: { slug: string; name: { vi: string; en: string } }[]) =>
		rows.map((row) => ({ slug: row.slug, name: row.name }));
	assert.deepEqual(NAV_CATEGORIES, slim(CATEGORIES));
	assert.deepEqual(NAV_PAIN_CATEGORIES, slim(PAIN_CATEGORIES.slice(0, 6)));
	assert.deepEqual(NAV_POLICIES, slim(POLICIES.slice(0, 3)));
	assert.deepEqual(NAV_PROJECTS, slim(PROJECTS));
	assert.deepEqual(
		PROJECT_MARQUEE_NAMES,
		PROJECTS.slice(0, 18).map((project) => project.name),
	);
	for (const group of NAV_PRODUCT_GROUPS) {
		const sample = PRODUCTS.find((product) =>
			product.groupEn.toLowerCase().startsWith(`group ${group.letter} `),
		);
		assert.equal(group.groupVi, sample?.groupVi ?? "");
		assert.equal(group.groupEn, sample?.groupEn ?? "");
	}
	assert.deepEqual(
		HOME_ARTICLES,
		[...ARTICLES]
			.sort((a, b) => b.date.localeCompare(a.date))
			.slice(0, 4)
			.map((article) => ({
				slug: article.slug,
				title: article.title,
				excerpt: article.excerpt,
				date: article.date,
			})),
	);
});

test("generated article-tag map matches the merge rules", () => {
	const expected: Record<string, string[]> = { ...ARTICLE_TAGS_BASE };
	const known = new Set(TAGS.map((entry) => entry.slug));
	for (const article of ARTICLES) {
		if (!article.tagSlugs && !PAIN_CATEGORY_TAGS[article.categorySlug]) continue;
		expected[article.slug] = [
			...new Set([
				...(PAIN_CATEGORY_TAGS[article.categorySlug] ?? []),
				...(article.tagSlugs ?? []).filter((slug) => known.has(slug)),
			]),
		];
	}
	assert.deepEqual(ARTICLE_TAG_MAP, expected);
	// tagsFor still answers from the generated map.
	for (const article of ARTICLES.slice(0, 20)) {
		assert.deepEqual(
			tagsFor("article", article.slug),
			ARTICLE_TAG_MAP[article.slug] ?? ["nen-tang-core"],
		);
	}
});

test("shell/home import graph stays free of the content corpus", () => {
	const corpusImport =
		/from "\.\/(content|guides|products|policies|module-articles)"/;
	for (const file of [
		"apps/web/components/site/SiteShell.tsx",
		"apps/web/components/site/explorer.tsx",
		"apps/web/components/site/ContactForm.tsx",
		"apps/web/components/site/not-found-view.tsx",
		"apps/web/app/not-found.tsx",
	]) {
		assert.doesNotMatch(read(file), corpusImport, file);
	}
	// The palette corpus loads lazily, never statically.
	const explorer = read("apps/web/components/site/explorer.tsx");
	assert.match(explorer, /import\("\.\/palette-index"\)/);
	assert.doesNotMatch(explorer, /from "\.\/palette-index"(?!;)/);
	// Corpus chunk isolation stays configured.
	assert.match(read("apps/web/next.config.mjs"), /merCorpus/);
});

test("nginx apex serves public GETs from the proxy cache", () => {
	const nginx = read("infra/nginx/nginx.conf");
	assert.match(nginx, /proxy_cache_path \/var\/cache\/nginx\/mer/);
	assert.match(nginx, /keys_zone=mer_cache:10m/);
	assert.match(nginx, /gzip_comp_level 5/);
	// RSC/encoding variants are part of the cache key (nginx does
	// not split entries by Vary).
	assert.match(nginx, /map \$http_accept_encoding \$mer_ae/);
	const template = read("infra/nginx/templates/mer.conf.template");
	assert.match(template, /proxy_cache mer_cache;/);
	assert.match(template, /\$mer_rsc/);
	assert.match(template, /proxy_cache_background_update on;/);
	assert.match(template, /proxy_cache_use_stale updating/);
	assert.match(template, /proxy_cache_valid 200 60s;/);
	assert.match(template, /location \/_next\/static\//);
	assert.match(template, /location = \/favicon\.ico/);
	assert.match(template, /add_header X-Cache-Status \$upstream_cache_status/);
	// Credential-shaped requests bypass the public cache.
	assert.match(template, /proxy_cache_bypass \$mer_cache_bypass_cookie/);
});

test("compose caps no longer throttle nginx/web; cache volume persists", () => {
	const compose = read("compose.prod.yaml");
	assert.match(compose, /MER_WEB_CPU:-1\.0/);
	assert.match(compose, /MER_NGINX_CPU:-0\.75/);
	assert.match(compose, /mer-nginx-cache:\/var\/cache\/nginx/);
	assert.match(compose, /mer-nginx-cache: \{ external: true, name: mer-cms_mer-nginx-cache \}/);
	assert.match(read("scripts/manage.sh"), /mer-cms_mer-nginx-cache/);
});

test("canonical host shape: apex https, www/http single-hop 301", () => {
	const template = read("infra/nginx/templates/mer.conf.template");
	// www over HTTP goes straight to https apex (one hop, no chain).
	assert.match(
		template,
		/server_name www\.\$\{DOMAIN\};\s*\n\s*\n\s*location \/ \{\s*\n\s*return 301 https:\/\/\$\{DOMAIN\}\$request_uri;/,
	);
	// www over HTTPS 301s to apex preserving path+query.
	assert.match(template, /return 301 https:\/\/\$\{DOMAIN\}\$request_uri;/);
	// No trailing-slash canonicals: Next strips them, sitemap and
	// metadata builders emit the apex origin without www/http.
	assert.match(read("apps/web/next.config.mjs"), /trailingSlash: false/);
	assert.match(
		read("apps/web/components/site/seo.ts"),
		/export const SITE_URL = "https:\/\/mercms\.shop";/,
	);
	assert.doesNotMatch(read("apps/web/app/sitemap.ts"), /http:\/\/mercms|www\.mercms/);
	assert.doesNotMatch(read("apps/web/app/robots.ts"), /http:\/\/mercms|www\.mercms/);
});
