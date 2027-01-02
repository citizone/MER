import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import test from "node:test";

/**
 * i18n guard: English-source code, exactly two language files (en/vi),
 * and no hardcoded Vietnamese UI text creeping back into frontend source.
 * Allowlisted paths hold data values (seed/demo/template data), the
 * Vietnamese dictionary itself, language autonyms, the default base
 * unit value sent to the API, QC input-parsing regexes that accept
 * Vietnamese input, and the diacritic-detection regex.
 * systemLabels.ts holds seeded-name lookup tables and legacy-string
 * parsing regexes (matching old stored Vietnamese text), not UI copy.
 */
const ALLOWLIST = [
	"apps/web/components/landing/locales.ts",
	// Bilingual { vi, en } content data for the public MER Platform
	// site (categories, products, examples, articles); UI strings
	// still live in the landing dictionary above.
	"apps/web/components/site/content.ts",
	// Generated slim nav/tag data derived from the bilingual
	// content sets above (generate-nav-data.ts); same { vi, en }
	// pairs, kept out of the initial JS corpus.
	"apps/web/components/site/nav-data.ts",
	"apps/web/components/site/article-tags.ts",
	"apps/web/components/site/products.ts",
	"apps/web/components/site/guides.ts",
	"apps/web/components/site/policies.ts",
	"apps/web/components/site/tags.ts",
	"apps/web/components/site/projects.ts",
	"apps/web/components/site/module-articles.ts",
	// Bilingual { vi, en } customer-pain articles, pricing packages
	// and image-library data/views for the public MER site.
	"apps/web/components/site/pain-articles-1.ts",
	"apps/web/components/site/pain-articles-2.ts",
	"apps/web/components/site/pain-articles-3.ts",
	"apps/web/components/site/pricing.ts",
	"apps/web/components/site/pricing-view.tsx",
	"apps/web/components/site/gallery.ts",
	"apps/web/components/site/gallery-view.tsx",
	"apps/web/app/bang-gia/",
	"apps/web/app/thu-vien-hinh-anh/",
	"apps/web/components/site/estimator-guide.tsx",
	"apps/web/components/site/pain-articles-4.ts",
	"apps/web/components/site/pain-articles-5.ts",
	"apps/web/components/site/pain-articles-6.ts",
	"apps/web/components/site/pain-articles-7.ts",
	// 2026-12-12 streams: bilingual { vi, en } data/views (admin
	// showcase, demo guide, value story, price tool, related
	// articles) and Vietnamese server SEO/OG metadata (canonical
	// surface is vi; en renders client-side from the same pairs).
	"apps/web/components/site/admin-screens.ts",
	"apps/web/components/site/admin-showcase.tsx",
	"apps/web/components/site/demo-admin-view.tsx",
	"apps/web/components/site/value-content.ts",
	"apps/web/components/site/price-tool-data.ts",
	"apps/web/components/site/price-tool.tsx",
	"apps/web/components/site/related-articles.ts",
	"apps/web/components/site/RelatedArticles.tsx",
	"apps/web/components/site/premium-views.tsx",
	"apps/web/components/site/views.tsx",
	"apps/web/components/site/seo.ts",
	"apps/web/components/site/jsonld.tsx",
	"apps/web/components/site/og-card.tsx",
	"apps/web/app/demo-admin/",
	"apps/web/app/gia-tri/",
	"apps/web/app/manifest.ts",
	"apps/web/app/og/",
	"apps/web/app/opengraph-image.tsx",
	"apps/web/app/twitter-image.tsx",
	"frontend/src/common/data/",
	"frontend/src/components/Common/data/country.ts",
	"frontend/src/components/Common/data/languages.ts",
	"frontend/src/components/Common/data/mailbox.ts",
	"frontend/src/components/mer/catalog/CatalogSection.tsx",
	"frontend/src/components/mer/manufacturing/ManufacturingSection.tsx",
	"frontend/src/components/mer/profile/ProfileSection.tsx",
	"frontend/src/lib/mer/api.ts",
	"frontend/src/lib/mer/text.ts",
	"frontend/src/lib/mer/systemLabels.ts",
	// Luong Q: bilingual { vi, en } pairs for the one-touch demo
	// entry + public error surface, and the standalone global-error
	// documents (root layout failed: no i18n provider exists there,
	// so both languages are rendered inline by design).
	"apps/web/components/site/demo-enter.tsx",
	"apps/web/app/error.tsx",
	"apps/web/app/global-error.tsx",
	// 2026-12-12 industry stream: bilingual { vi, en } industry
	// content data + hub view pairs (same pattern as pain-articles).
	"apps/web/components/site/industry-content-a.ts",
	"apps/web/components/site/industry-content-b.ts",
	"apps/web/components/site/industry-content-c.ts",
	"apps/web/components/site/industry-hub.tsx",
	// 2026-12-13 three pillars: bilingual { vi, en } taxonomy/views/
	// forms for MER Tech + MER Market and their Vietnamese server
	// SEO metadata; BlogSection holds the language autonym option.
	"apps/web/components/site/pillars-data.ts",
	"apps/web/components/site/pillars.tsx",
	// MER Tech cart/checkout: bilingual { vi, en } pairs via pick(),
	// same pattern as pillars.tsx; SEO metadata vi canonical.
	"apps/web/components/site/tech-cart.tsx",
	// TECH-P0-2112: wishlist/compare/reviews + order tracking views,
	// same bilingual { vi, en } pick() pattern as tech-cart.tsx.
	"apps/web/components/site/tech-lists.tsx",
	"apps/web/components/site/tech-track.tsx",
	// MARK3: MER An Vat food cart, same bilingual pick() pattern.
	"apps/web/components/site/food-cart.tsx",
	"apps/web/app/mer-tech/gio-hang/",
	"apps/web/app/mer-tech/thanh-toan/",
	"apps/web/components/site/pillar-forms.tsx",
	"apps/web/app/mer-tech/",
	"apps/web/app/mer-market/",
	"frontend/src/components/mer/platform/BlogSection.tsx",
	"frontend/src/app/global-error.tsx",
	// CONT-2112: public solution composer + food order tracking,
	// same bilingual { vi, en } pick() pattern as pillars.tsx.
	"apps/web/components/site/solution-composer.tsx",
	"apps/web/components/site/food-track.tsx",
	"apps/web/app/cau-hinh-giai-phap/",
	"apps/web/components/site/home-pillars.tsx",
];

const VIETNAMESE = /[\u00c0-\u00d6\u00d8-\u1ef9]/;

test("i18n guard: en/vi parity, placeholders, referenced keys exist", () => {
	const en = JSON.parse(
		readFileSync("frontend/src/components/Common/locales/en.json", "utf8"),
	) as Record<string, string>;
	const vi = JSON.parse(
		readFileSync("frontend/src/components/Common/locales/vi.json", "utf8"),
	) as Record<string, string>;
	assert.deepEqual(Object.keys(en).sort(), Object.keys(vi).sort());
	for (const key of Object.keys(en)) {
		assert.ok(en[key]?.trim(), `en[${key}] empty`);
		assert.ok(vi[key]?.trim(), `vi[${key}] empty`);
		const placeholders = (s: string) =>
			[...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
		assert.deepEqual(
			placeholders(en[key]!),
			placeholders(vi[key]!),
			`placeholder mismatch ${key}`,
		);
	}
	const files = execFileSync(
		"git",
		["ls-files", "frontend/src", "apps/web"],
		{ encoding: "utf8" },
	)
		.split("\n")
		.filter((f) => /\.(ts|tsx)$/.test(f));
	const referenced = new Set<string>();
	for (const file of files) {
		const source = readFileSync(file, "utf8");
		for (const match of source.matchAll(/["'`](mer\.[\w.]+)["'`]/g)) {
			referenced.add(match[1]!);
		}
	}
	for (const key of referenced) {
		if (key.startsWith("mer.landing.")) continue; // apps/web dictionary
		// Template-literal prefixes (t(`mer.commerce.cartStatus.${s}`))
		// extract as the bare prefix; the concrete keys exist below it.
		if (!en[key] && Object.keys(en).some((k) => k.startsWith(`${key}.`)))
			continue;
		assert.ok(en[key], `referenced key missing in en.json: ${key}`);
		assert.ok(vi[key], `referenced key missing in vi.json: ${key}`);
	}
});

test("i18n guard: no hardcoded Vietnamese in frontend source", () => {
	const files = execFileSync(
		"git",
		["ls-files", "frontend/src", "apps/web"],
		{ encoding: "utf8" },
	)
		.split("\n")
		.filter((f) => /\.(ts|tsx)$/.test(f))
		.filter((f) => !ALLOWLIST.some((a) => f.startsWith(a)));
	const offenders: string[] = [];
	for (const file of files) {
		readFileSync(file, "utf8")
			.split("\n")
			.forEach((line, i) => {
				if (VIETNAMESE.test(line)) offenders.push(`${file}:${i + 1}`);
			});
	}
	assert.deepEqual(offenders, []);
});

test("i18n guard: no hardcoded English UI text bypassing i18n", () => {
	// Technical tokens that are identical in both languages or are
	// field identifiers shown as-is by design.
	const ALLOWED = new Set([
		"Email",
		"SKU",
		"LCP ms",
		"INP ms",
		"CLS",
		"entityId",
		"entityType",
		"regionCode",
		"visitorId",
		"module",
		// Brand / product names, identical in vi and en.
		"MER",
		"MER Tech",
		"MER Market",
		"Zalo",
		"SEO",
		"gtm",
		// TypeScript generic names caught by the JSX-text pattern
		// (`=> Promise<...>`), not UI copy.
		"Promise",
		"Record",
		"Result",
	]);
	const files = execFileSync(
		"git",
		["ls-files", "frontend/src", "apps/web"],
		{ encoding: "utf8" },
	)
		.split("\n")
		.filter((f) => /\.(ts|tsx)$/.test(f))
		.filter((f) => !f.includes("/locales/"))
		.filter((f) => !ALLOWLIST.some((a) => f.startsWith(a)));
	const offenders: string[] = [];
	// label/title/alt attributes and single-word or acronym-led JSX
	// text are UI copy too: a lone "Warehouse"/"Kho"/"API keys"
	// header bypassed the multi-word pattern before (work 032).
	const attr =
		/(?:placeholder|aria-label|title|label|alt)="([A-Za-z][A-Za-z ]{1,30})"/g;
	const jsxText = />\s*([A-Z][a-z]+(?: [A-Za-z]+){1,5})\s*</g;
	const jsxSingleWord = />\s*([A-Z][a-z]{2,})\s*</g;
	const jsxAcronymText = />\s*([A-Z]{2,}(?: [A-Za-z]+){1,3})\s*</g;
	for (const file of files) {
		readFileSync(file, "utf8")
			.split("\n")
			.forEach((line, i) => {
				for (const pattern of [attr, jsxText, jsxSingleWord, jsxAcronymText]) {
					pattern.lastIndex = 0;
					for (const match of line.matchAll(pattern)) {
						if (!ALLOWED.has(match[1]!.trim())) {
							offenders.push(`${file}:${i + 1}: ${match[1]}`);
						}
					}
				}
			});
	}
	assert.deepEqual(offenders, []);
});

test("search normalization parity: frontend and backend agree", async () => {
	const fe = await import("../../frontend/src/lib/mer/text.js");
	const be =
		await import("../../packages/backend-platform/src/text-normalize.js");
	const cases = [
		"  dien   thoai ",
		"Điện thoại",
		"DIEN THOAI",
		"Đơn-hàng #123!",
		"Khách   Hàng",
		"",
		null,
		123,
	];
	for (const value of cases) {
		assert.equal(
			fe.normalizeSearchText(value),
			be.normalizeSearchText(value),
			`normalize mismatch for ${String(value)}`,
		);
	}
	assert.ok(fe.matchesSearch("  dien   thoai ", "Điện thoại"));
	assert.ok(be.matchesSearch("DIEN THOAI", "điện-thoại"));
	assert.ok(fe.matchesSearch("điện thoại", "dien thoai"));
});

test("i18n guard: landing dictionary vi/en parity", async () => {
	// The public site dictionary (mer.landing.*) is skipped by the
	// referenced-key check above, so guard its parity directly:
	// identical keys, non-empty values, identical placeholders.
	const { landingText } = await import(
		"../../apps/web/components/landing/locales.js"
	);
	const vi = landingText.vi as Record<string, string>;
	const en = landingText.en as Record<string, string>;
	assert.deepEqual(Object.keys(en).sort(), Object.keys(vi).sort());
	const placeholders = (text: string) =>
		[...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
	for (const key of Object.keys(vi)) {
		assert.ok(vi[key]?.trim(), `landing vi[${key}] empty`);
		assert.ok(en[key]?.trim(), `landing en[${key}] empty`);
		assert.deepEqual(
			placeholders(en[key]!),
			placeholders(vi[key]!),
			`landing placeholder mismatch ${key}`,
		);
	}
});
