import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	resolveMerPlatformContent,
	sliceMerPlatformContentForLanding,
	type MerPlatformFallback,
	type MerPlatformPublicContent,
} from "../../apps/web/components/site/mer-platform";

const root = join(__dirname, "..", "..");

const fallback: MerPlatformFallback = {
	heroKicker: "kicker",
	heroTitle: "title",
	heroLead: "lead",
	ctaLabel: "cta",
	ctaHref: "/uoc-tinh-chi-phi",
	zaloUrl: "https://zalo.me/0",
	zaloLabel: "Zalo",
	messengerUrl: "https://m.me/x",
	seoTitle: "seo",
	seoDescription: "desc",
	ogImageUrl: "/og.svg",
	faq: [{ question: "fq", answer: "fa" }],
	pricing: [],
};

/** Full-corpus shape: huge site-copy/article kinds the landing never reads. */
function fullContent(): MerPlatformPublicContent {
	const big = "x".repeat(700_000);
	const item = (
		kind: string,
		slug: string,
		locale: string,
		extra: Record<string, unknown> = {},
	) => ({
		kind,
		slug,
		locale,
		title: `${kind}-${slug}-${locale}`,
		summary: `summary ${slug}`,
		body: `body ${slug}`,
		data: {},
		sortOrder: 0,
		...extra,
	});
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
				zaloUrl: "https://zalo.me/0900",
				messengerUrl: "https://m.me/mer",
				facebookUrl: "",
				email: "",
				hotline: "0900",
				addressVi: "",
				addressEn: "",
			},
			home: {
				heroKickerVi: "kicker vi",
				heroKickerEn: "kicker en",
				heroTitleVi: "title vi",
				heroTitleEn: "title en",
				heroLeadVi: "lead vi",
				heroLeadEn: "lead en",
				ctaLabelVi: "cta vi",
				ctaLabelEn: "cta en",
				ctaHref: "/lien-he",
			},
			footer: { textVi: "f vi", textEn: "f en", copyrightVi: "", copyrightEn: "" },
			operations: {
				demoEnabled: true,
				announcementEnabled: true,
				announcementVi: "ann vi",
				announcementEn: "ann en",
				announcementHref: "/x",
				maintenanceEnabled: false,
				maintenanceVi: "",
				maintenanceEn: "",
			},
			seo: {
				titleVi: "seo vi",
				titleEn: "seo en",
				descriptionVi: "desc vi",
				descriptionEn: "desc en",
				ogImageUrl: "/og2.svg",
			},
		},
		items: {
			"site-copy": [item("site-copy", "landing", "vi", { body: big })],
			article: [item("article", "a1", "vi", { body: big })],
			faq: [item("faq", "q1", "vi"), item("faq", "q1", "en")],
			"pricing-plan": [
				item("pricing-plan", "p1", "vi", {
					data: { features: ["f1"], popular: true, ctaHref: "/c", priceLabel: "1tr", junk: big },
				}),
			],
			seo: [
				item("seo", "home", "vi", { data: { path: "/", ogImageUrl: "/og3.svg" } }),
				item("seo", "other", "vi", { data: { path: "/du-an", ogImageUrl: "/og4.svg" } }),
			],
			"menu-item": [item("menu-item", "m1", "vi", { data: { href: "/du-an", junk: big } })],
		},
	};
}

test("homepage slice: resolve output identical vi/en, payload capped", () => {
	const full = fullContent();
	const sliced = sliceMerPlatformContentForLanding(full);
	assert.ok(sliced);
	for (const locale of ["vi", "en"] as const) {
		assert.deepEqual(
			resolveMerPlatformContent(fallback, sliced, locale),
			resolveMerPlatformContent(fallback, full, locale),
		);
	}
	const before = Buffer.byteLength(JSON.stringify(full));
	const after = Buffer.byteLength(JSON.stringify(sliced));
	assert.ok(before > 1_000_000, `fixture should be corpus-sized, got ${before}`);
	// Ceiling: settings + faq/pricing/seo/menu both locales. Live page
	// was 1.41MB inline RSC; the slice must stay two orders smaller.
	assert.ok(after < 32_768, `landing slice ${after}B exceeds 32KB ceiling`);
	assert.deepEqual(Object.keys(sliced.items).sort(), [
		"faq",
		"menu-item",
		"pricing-plan",
		"seo",
	]);
	assert.equal(sliced.items.seo?.length, 1, "only the / seo item ships");
	assert.equal(sliceMerPlatformContentForLanding(null), null);
});

test("homepage ships the slice, not the full corpus", () => {
	const page = readFileSync(join(root, "apps/web/app/page.tsx"), "utf8");
	assert.match(page, /sliceMerPlatformContentForLanding\(\s*await fetchMerPlatformContent\(\)/);
});

test("tech-cart GA4 purchase fires after the confirmed order exists", () => {
	const src = readFileSync(
		join(root, "apps/web/components/site/tech-cart.tsx"),
		"utf8",
	);
	const orderAt = src.indexOf("const order = placedResult.data.order;");
	const purchaseAt = src.indexOf('trackGaEvent("purchase"');
	assert.ok(orderAt >= 0 && purchaseAt > orderAt, "purchase must follow order");
	assert.equal(src.split('trackGaEvent("purchase"').length - 1, 1);
});

test("web typecheck is wired and cannot be silently disabled", () => {
	const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
	assert.match(
		pkg.scripts?.["typecheck:web"] ?? "",
		/tsc -p apps\/web\/tsconfig\.json/,
	);
	const nextConfig = readFileSync(
		join(root, "apps/web/next.config.mjs"),
		"utf8",
	);
	assert.doesNotMatch(nextConfig, /ignoreBuildErrors\s*:\s*true/);
});
