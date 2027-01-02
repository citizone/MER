import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	LANDING_SLICE_SPEC,
	publishedArticles,
	resolveMerPlatformContent,
	sliceArticlesForCards,
	sliceMerPlatformContent,
	sliceMerPlatformContentForLanding,
	type MerPlatformFallback,
	type MerPlatformPublicContent,
} from "../../apps/web/components/site/mer-platform";
import {
	classifiedListings,
	foodItems,
	slicePillarItemsForDetail,
	slicePillarItemsForList,
} from "../../apps/web/components/site/pillars-data";

const root = join(__dirname, "..", "..");
const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));

/** Corpus fixture: 60 articles + 40 food + 40 listings, big bodies. */
function corpus(): MerPlatformPublicContent {
	const body = "noi dung ".repeat(400); // ~3.6KB per body
	const item = (kind: string, slug: string, locale: string) => ({
		kind,
		slug,
		locale,
		title: `${kind} ${slug}`,
		summary: `summary ${slug}`,
		body,
		data: {
			category: "an-vat",
			categorySlug: "van-hanh",
			priceVnd: 50000,
			coverImageUrl: "/images/x.svg",
			date: "2027-01-01",
			readingMinutes: 5,
			unit: "phan",
			available: true,
			area: "Sai Gon",
			junk: body,
		},
		sortOrder: 0,
	});
	const many = (kind: string, count: number) =>
		Array.from({ length: count }, (_, i) => [
			item(kind, `${kind}-${i}`, "vi"),
			item(kind, `${kind}-${i}`, "en"),
		]).flat();
	return {
		siteKey: "mercms",
		domain: "mercms.com",
		siteName: "MER",
		version: 1,
		settings: {
			siteKey: "mercms",
			domain: "mercms.com",
			siteName: "MER",
			theme: {
				primaryColor: "#111",
				accentColor: "#222",
				backgroundColor: "#fff",
				logoUrl: "",
				bannerUrl: "",
				heroImageUrl: "",
			},
			contact: {
				zaloPhone: "0900",
				zaloUrl: "",
				messengerUrl: "",
				facebookUrl: "",
				email: "",
				hotline: "0900",
				addressVi: "",
				addressEn: "",
			},
			home: {
				heroKickerVi: "k",
				heroKickerEn: "k",
				heroTitleVi: "t",
				heroTitleEn: "t",
				heroLeadVi: "l",
				heroLeadEn: "l",
				ctaLabelVi: "c",
				ctaLabelEn: "c",
				ctaHref: "/lien-he",
			},
			footer: { textVi: "f", textEn: "f", copyrightVi: "", copyrightEn: "" },
			operations: {
				demoEnabled: true,
				announcementEnabled: false,
				announcementVi: "",
				announcementEn: "",
				announcementHref: "",
				maintenanceEnabled: false,
				maintenanceVi: "",
				maintenanceEn: "",
			},
			seo: {
				titleVi: "s",
				titleEn: "s",
				descriptionVi: "d",
				descriptionEn: "d",
				ogImageUrl: "",
			},
		},
		items: {
			article: many("article", 60),
			"food-item": many("food-item", 40),
			"classified-listing": many("classified-listing", 40),
			"site-copy": many("site-copy", 11),
			faq: [item("faq", "q1", "vi")],
		},
	};
}

const fallback: MerPlatformFallback = {
	heroKicker: "k",
	heroTitle: "t",
	heroLead: "l",
	ctaLabel: "c",
	ctaHref: "/x",
	zaloUrl: "",
	zaloLabel: "Zalo",
	messengerUrl: "",
	seoTitle: "s",
	seoDescription: "d",
	ogImageUrl: "",
	faq: [],
	pricing: [],
};

test("generic slicer equals the landing slicer and resolves identically", () => {
	const content = corpus();
	const generic = sliceMerPlatformContent(content, LANDING_SLICE_SPEC);
	assert.deepEqual(generic, sliceMerPlatformContentForLanding(content));
	for (const locale of ["vi", "en"] as const) {
		assert.deepEqual(
			resolveMerPlatformContent(fallback, generic, locale),
			resolveMerPlatformContent(fallback, content, locale),
		);
	}
	assert.ok(bytes(generic) < 32_000, `landing slice ${bytes(generic)}B`);
	assert.equal(sliceMerPlatformContent(null, LANDING_SLICE_SPEC), null);
});

test("article list payload: card slice drops bodies, keeps card fields", () => {
	const articles = publishedArticles(corpus(), "vi");
	assert.equal(articles.length, 60);
	const sliced = sliceArticlesForCards(articles);
	assert.ok(bytes(articles) > 200_000, `before ${bytes(articles)}B`);
	assert.ok(bytes(sliced) < 32_000, `after ${bytes(sliced)}B`);
	for (const [index, card] of sliced.entries()) {
		assert.equal(card.body, "");
		assert.deepEqual(
			{ ...card, body: articles[index].body },
			articles[index],
		);
	}
});

test("article detail payload: only the current slug keeps its body", () => {
	const articles = publishedArticles(corpus(), "vi");
	const sliced = sliceArticlesForCards(articles, "article-7");
	assert.equal(
		sliced.find((a) => a.slug === "article-7")?.body,
		articles.find((a) => a.slug === "article-7")?.body,
	);
	assert.ok(sliced.every((a) => a.slug === "article-7" || a.body === ""));
	assert.ok(bytes(sliced) < 40_000, `after ${bytes(sliced)}B`);
});

test("market list/detail payloads: bodies sliced, fields preserved", () => {
	const content = corpus();
	for (const [label, items] of [
		["food", foodItems(content)],
		["classified", classifiedListings(content)],
	] as const) {
		assert.equal(items.length, 80, label);
		const list = slicePillarItemsForList(items);
		assert.ok(bytes(items) > 250_000, `${label} before ${bytes(items)}B`);
		assert.ok(bytes(list) < 64_000, `${label} after ${bytes(list)}B`);
		assert.ok(list.every((item) => item.body === ""));
		const detail = slicePillarItemsForDetail(items, items[0].slug);
		assert.ok(
			detail
				.filter((item) => item.slug === items[0].slug)
				.every((item) => item.body.length > 0),
		);
		assert.ok(
			detail
				.filter((item) => item.slug !== items[0].slug)
				.every((item) => item.body === ""),
		);
		// Non-body fields untouched by either slice.
		assert.deepEqual(
			list.map(({ body: _body, ...rest }) => rest),
			items.map(({ body: _body, ...rest }) => rest),
		);
	}
});

test("no page passes unsliced corpus into a client component", () => {
	const appDir = join(root, "apps/web/app");
	const pages: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name === "page.tsx") pages.push(path);
		}
	};
	walk(appDir);
	assert.ok(pages.length > 30);
	const banned = [
		/initialArticles=\{publishedArticles\(/,
		/items=\{items\}/,
		/items=\{listings\}/,
		/products=\{products\}/,
		/food=\{foodItems\(/,
		/listings=\{listings\}/,
		/related=\{related\}/,
		/platformContent=\{await fetchMerPlatformContent/,
	];
	for (const page of pages) {
		const source = readFileSync(page, "utf8");
		for (const pattern of banned) {
			assert.ok(!pattern.test(source), `${page} matches ${pattern}`);
		}
	}
	// LanguageProvider must fetch the site-copy kind only, never the
	// full corpus, on every page for every visitor.
	const language = readFileSync(
		join(root, "apps/web/components/site/language.tsx"),
		"utf8",
	);
	assert.ok(!language.includes("fetchMerPlatformContent("));
	assert.ok(language.includes('fetchMerPlatformItems("site-copy"'));
});

test("public SEO surfaces point at mercms.com, never .shop canonical", () => {
	for (const file of [
		"apps/web/components/site/seo.ts",
		"apps/web/app/sitemap.ts",
		"apps/web/app/robots.ts",
		"apps/web/components/site/jsonld.tsx",
	]) {
		const source = readFileSync(join(root, file), "utf8");
		assert.ok(
			!/https:\/\/(www\.)?mercms\.shop/.test(source),
			`${file} hardcodes a .shop URL`,
		);
	}
	const seo = readFileSync(
		join(root, "apps/web/components/site/seo.ts"),
		"utf8",
	);
	assert.ok(seo.includes('"https://mercms.com"'));
});
