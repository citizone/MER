import { applyRate, roundTo } from "@mer/backend-platform/src/core";
import type { JsonLdObject } from "./json-ld";
import { formatPrice } from "./metadata";

/**
 * Landing pages (SEO-11..13): the page types that make a storefront
 * eligible for Google's brand-result enhancements beyond plain
 * product/category pages — heavyweight category pages (checked for
 * sitelink fitness), brand landing pages and the trade-in/used-goods
 * service landing page. Landing data is owned by this module;
 * products, categories and trade-in grades are referenced by id /
 * by the owning modules' published values, never copied.
 */

/** Minimum intro length for a category page to count as "heavy". */
export const CATEGORY_MIN_INTRO_WORDS = 30;

/** A category page must sit within this many clicks of home. */
export const CATEGORY_MAX_CLICKS_FROM_HOME = 2;

export function countWords(text: string | undefined): number {
	if (!text) return 0;
	return text
		.trim()
		.split(/\s+/)
		.filter((word) => word.length > 0).length;
}

export interface LandingCheck {
	key: string;
	passed: boolean;
	detail: string;
	/** Locale key (mer.system.seoLanding.*) for `detail`. */
	detailKey?: string;
	detailParams?: Record<string, string | number>;
}

/**
 * Sitelink fitness of one category page (SEO-11), evaluated against
 * the PSEO-16 sitelink preconditions: own unique title, own H1 and
 * description, intro content above the thin-content threshold,
 * within reach of home / the main menu, self-referencing canonical,
 * present in the sitemap, and real outbound coverage (child
 * categories and/or published products to link to).
 */
export interface CategorySitelinkFitness {
	categoryId: string;
	slug: string;
	score: number;
	checks: LandingCheck[];
}

export function evaluateCategorySitelinkFitness(input: {
	categoryId: string;
	slug: string;
	/** Rendered SEO title of this category page. */
	title: string;
	/** Titles of every other category page of the tenant. */
	otherTitles: readonly string[];
	/** H1 source: the category's own display name. */
	h1: string;
	description?: string;
	/** Clicks from home: 1 for a root (main-menu) category, +1 per level. */
	clicksFromHome: number;
	canonicalUrl: string;
	expectedCanonicalUrl: string;
	inSitemap: boolean;
	childCategoryCount: number;
	publishedProductCount: number;
}): CategorySitelinkFitness {
	const checks: LandingCheck[] = [];
	const title = input.title.trim();
	checks.push({
		key: "own-title",
		passed:
			title.length > 0 &&
			!input.otherTitles.some(
				(other) => other.trim().toLowerCase() === title.toLowerCase(),
			),
		detail:
			title.length === 0
				? "no rendered title"
				: input.otherTitles.some(
							(other) =>
								other.trim().toLowerCase() ===
								title.toLowerCase(),
					  )
					? `title "${title}" is shared with another category page`
					: `own title "${title}"`,
		detailKey:
			title.length === 0
				? "mer.system.seoLanding.noTitle"
				: input.otherTitles.some(
							(other) =>
								other.trim().toLowerCase() === title.toLowerCase(),
					  )
					? "mer.system.seoLanding.sharedTitle"
					: "mer.system.seoLanding.ownTitle",
		detailParams: { v0: title },
	});
	checks.push({
		key: "own-h1",
		passed: input.h1.trim().length > 0,
		detail:
			input.h1.trim().length > 0
				? `own H1 "${input.h1.trim()}"`
				: "no H1 (category name missing)",
	});
	const introWords = countWords(input.description);
	checks.push({
		key: "own-description",
		passed: introWords > 0,
		detail:
			introWords > 0
				? "own meta description present"
				: "no own description; the template fallback would be used",
	});
	checks.push({
		key: "intro-thickness",
		passed: introWords >= CATEGORY_MIN_INTRO_WORDS,
		detail: `${introWords} intro word(s), minimum ${CATEGORY_MIN_INTRO_WORDS}`,
		detailKey: "mer.system.seoLanding.introThickness",
		detailParams: { v0: introWords, v1: CATEGORY_MIN_INTRO_WORDS },
	});
	checks.push({
		key: "depth",
		passed: input.clicksFromHome <= CATEGORY_MAX_CLICKS_FROM_HOME,
		detail: `${input.clicksFromHome} click(s) from home (max ${CATEGORY_MAX_CLICKS_FROM_HOME}); root categories sit in the main menu at 1 click`,
		detailKey: "mer.system.seoLanding.depth",
		detailParams: { v0: input.clicksFromHome, v1: CATEGORY_MAX_CLICKS_FROM_HOME },
	});
	checks.push({
		key: "canonical",
		passed: input.canonicalUrl === input.expectedCanonicalUrl,
		detail:
			input.canonicalUrl === input.expectedCanonicalUrl
				? "canonical is self-referencing"
				: `canonical ${input.canonicalUrl} != ${input.expectedCanonicalUrl}`,
		detailKey:
			input.canonicalUrl === input.expectedCanonicalUrl
				? "mer.system.seoLanding.canonicalSelf"
				: "mer.system.seoLanding.canonicalMismatch",
		detailParams: { v0: input.canonicalUrl, v1: input.expectedCanonicalUrl },
	});
	checks.push({
		key: "sitemap",
		passed: input.inSitemap,
		detail: input.inSitemap
			? "present in the sitemap"
			: "absent from the sitemap",
		detailKey: input.inSitemap
			? "mer.system.seoLanding.sitemapPresent"
			: "mer.system.seoLanding.sitemapAbsent",
	});
	checks.push({
		key: "link-coverage",
		passed: input.childCategoryCount + input.publishedProductCount > 0,
		detail: `${input.childCategoryCount} child categor(ies), ${input.publishedProductCount} published product(s) linked from this page`,
		detailKey: "mer.system.seoLanding.linkCoverage",
		detailParams: {
			v0: input.childCategoryCount,
			v1: input.publishedProductCount,
		},
	});
	const passed = checks.filter((check) => check.passed).length;
	return {
		categoryId: input.categoryId,
		slug: input.slug,
		score: Math.round((passed / checks.length) * 100),
		checks,
	};
}

// ---------------------------------------------------------------
// Brand landing pages (SEO-12)
// ---------------------------------------------------------------

export type LandingStatus = "draft" | "published";

/**
 * One brand landing page (SEO-12): products grouped by brand with
 * brand-owned intro content. The role split against category pages
 * is structural — brand pages live under /brands/<slug> with their
 * own title pattern ("<Brand> chính hãng"), so the two page types
 * never share a canonical or a primary title (no cannibalization).
 */
export interface BrandLanding {
	id: string;
	tenantId: string;
	/** Brand name exactly as it appears on published products. */
	brand: string;
	slug: string;
	logoUrl?: string;
	/** Brand introduction content. */
	intro: string;
	seoTitle?: string;
	seoDescription?: string;
	/** Featured products, referenced by published-product id. */
	featuredProductIds: string[];
	status: LandingStatus;
	createdAt: number;
	updatedAt: number;
}

/** Default brand-page title; deliberately unlike any category title. */
export function defaultBrandTitle(brand: string, storefront: string): string {
	return `${brand} genuine | ${storefront}`;
}

// ---------------------------------------------------------------
// Trade-in / used-goods landing page (SEO-13)
// ---------------------------------------------------------------

/**
 * Condition grades of the trade-in module (modules-trade-in domain:
 * TRADE_IN_CONDITION_GRADES + DEFAULT_CONDITION_FACTORS). The
 * landing page quotes reference buy prices from these published
 * factors; the trade-in module stays the system of record and the
 * pilot keeps the two in sync through its configuration.
 */
export const TRADE_IN_CONDITION_GRADES = ["A", "B", "C", "D"] as const;
export type TradeInConditionGrade = (typeof TRADE_IN_CONDITION_GRADES)[number];

export const TRADE_IN_CONDITION_FACTORS: Record<TradeInConditionGrade, number> =
	{ A: 0.85, B: 0.7, C: 0.5, D: 0.3 };

/** Reference buy price for one model line at one condition grade. */
export function tradeInBuyPrice(
	referencePrice: number,
	grade: TradeInConditionGrade,
): number {
	return applyRate(referencePrice, TRADE_IN_CONDITION_FACTORS[grade]);
}

export interface TradeInPriceRow {
	/** Model line, e.g. "iPhone 15". */
	modelLine: string;
	/** Reference (grade-A baseline) price in the row's currency. */
	referencePrice: number;
	currency: string;
}

/** The single trade-in/used-goods landing page of a tenant (SEO-13). */
export interface TradeInLandingConfig {
	tenantId: string;
	title: string;
	description: string;
	/** Service introduction content. */
	intro: string;
	/** CTA target: the trade-in module's public flow path. */
	ctaPath: string;
	/** Path of the used-products category, when the tenant has one. */
	usedCategoryPath?: string;
	priceRows: TradeInPriceRow[];
	status: LandingStatus;
	updatedAt: number;
}

export const TRADE_IN_LANDING_PATH = "/trade-in";

/** Service + Offer JSON-LD for the trade-in landing page (SEO-13). */
export function buildTradeInServiceJsonLd(input: {
	name: string;
	url: string;
	description?: string;
	providerName: string;
	priceRows: readonly TradeInPriceRow[];
}): JsonLdObject {
	const offers = input.priceRows.flatMap((row) =>
		TRADE_IN_CONDITION_GRADES.map((grade) => ({
			"@type": "Offer",
			name: `${row.modelLine} — condition ${grade}`,
			price: roundTo(tradeInBuyPrice(row.referencePrice, grade), 2).toFixed(2),
			priceCurrency: row.currency,
			availability: "https://schema.org/InStock",
			itemCondition:
				grade === "A"
					? "https://schema.org/RefurbishedCondition"
					: "https://schema.org/UsedCondition",
		})),
	);
	const jsonLd: JsonLdObject = {
		"@context": "https://schema.org",
		"@type": "Service",
		name: input.name,
		url: input.url,
		serviceType: "Trade-in",
		provider: { "@type": "Organization", name: input.providerName },
		areaServed: "VN",
		offers,
	};
	if (input.description) jsonLd.description = input.description;
	return jsonLd;
}

/** Human-readable price table rows with per-grade buy prices. */
export function tradeInPriceTable(rows: readonly TradeInPriceRow[]) {
	return rows.map((row) => ({
		modelLine: row.modelLine,
		currency: row.currency,
		referencePrice: formatPrice(row.referencePrice, row.currency),
		byGrade: Object.fromEntries(
			TRADE_IN_CONDITION_GRADES.map((grade) => [
				grade,
				formatPrice(
					tradeInBuyPrice(row.referencePrice, grade),
					row.currency,
				),
			]),
		),
	}));
}

// ---------------------------------------------------------------
// Landing store
// ---------------------------------------------------------------

/**
 * Storage contract for landing pages (SEO-12/13). Only landing data
 * owned by this module lives here; products and categories stay in
 * their own stores and are referenced by id.
 */
export interface LandingPageStore {
	saveBrandLanding(landing: BrandLanding): void;
	findBrandLanding(tenantId: string, slug: string): BrandLanding | undefined;
	listBrandLandings(tenantId: string): BrandLanding[];
	saveTradeInConfig(config: TradeInLandingConfig): void;
	findTradeInConfig(tenantId: string): TradeInLandingConfig | undefined;
}

export class InMemoryLandingPageStore implements LandingPageStore {
	private readonly brandLandings = new Map<string, BrandLanding>();
	private readonly tradeInConfigs = new Map<string, TradeInLandingConfig>();

	saveBrandLanding(landing: BrandLanding): void {
		this.brandLandings.set(`${landing.tenantId}:${landing.slug}`, landing);
	}

	findBrandLanding(tenantId: string, slug: string): BrandLanding | undefined {
		return this.brandLandings.get(`${tenantId}:${slug}`);
	}

	listBrandLandings(tenantId: string): BrandLanding[] {
		return [...this.brandLandings.values()]
			.filter((landing) => landing.tenantId === tenantId)
			.sort((a, b) => a.slug.localeCompare(b.slug));
	}

	saveTradeInConfig(config: TradeInLandingConfig): void {
		this.tradeInConfigs.set(config.tenantId, config);
	}

	findTradeInConfig(tenantId: string): TradeInLandingConfig | undefined {
		return this.tradeInConfigs.get(tenantId);
	}
}
