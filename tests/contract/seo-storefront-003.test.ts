import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/**
 * MER-003-003 gate: Nuxt storefront SEO must match the public API
 * contract and the Next.js policy — sitemap-slugs shape
 * { tech, food, classified, articles }, personal pages noindex and
 * out of the sitemap, seed/demo rows refused on list AND detail,
 * canonical/OG on every page, Product JSON-LD only with a real
 * price. The Next.js sitemap advertises its indexable article
 * pagination pages.
 */
const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

test("nuxt sitemap parses sitemap-slugs shape, drops personal/seed urls", () => {
	const sitemap = read("apps/storefront/server/routes/sitemap.xml.ts");
	assert.match(sitemap, /add\(data\.tech, "\/mer-tech"\)/);
	assert.match(sitemap, /add\(data\.classified, "\/mer-market"\)/);
	assert.doesNotMatch(sitemap, /data\.slugs/);
	assert.doesNotMatch(sitemap, /"\/tra-cuu"|"\/gio-hang"/);
	assert.match(sitemap, /SEED_SLUG\.test\(slug\)/);
	assert.match(sitemap, /xmlEscape/);
	assert.match(sitemap, /"\/giai-phap"/);
	assert.match(sitemap, /"\/lien-he"/);
});

test("nuxt personal pages are noindex, detail pages canonical + schema", () => {
	for (const page of ["tra-cuu", "gio-hang"]) {
		assert.match(
			read(`apps/storefront/app/pages/${page}.vue`),
			/noIndex: true/,
			`${page} must be noindex`,
		);
	}
	const seo = read("apps/storefront/app/composables/useMerSeo.ts");
	assert.match(seo, /rel: "canonical"/);
	assert.match(seo, /ogUrl: canonical/);
	assert.match(seo, /noindex, follow/);
	for (const page of ["mer-tech/[slug]", "mer-market/[slug]"]) {
		const detail = read(`apps/storefront/app/pages/${page}.vue`);
		assert.match(detail, /useMerSeo\(/);
		assert.match(detail, /priceVnd \? \{/);
		assert.match(detail, /"@type": "Product"/);
		assert.match(detail, /priceCurrency: "VND"/);
	}
});

test("nuxt api client refuses seed/demo on list and detail", () => {
	const api = read("apps/storefront/app/composables/useMerApi.ts");
	assert.match(api, /function isSeedRow/);
	// list products, list listings, product detail, listing detail
	assert.equal(api.match(/isSeedRow\(/g)?.length, 5);
	assert.doesNotMatch(api, /coverUrl: text\(row/);
});

test("next sitemap advertises indexable article pagination", () => {
	const sitemap = read("apps/web/app/sitemap.ts");
	assert.match(sitemap, /articleTotalPages\(ARTICLES\.length\)/);
	assert.match(sitemap, /`\/bai-viet\/trang\/\$\{index \+ 2\}`/);
	assert.match(
		sitemap,
		/`\/bai-viet\/danh-muc\/\$\{item\.slug\}\/trang\/\$\{index \+ 2\}`/,
	);
});
