/**
 * Site-copy overrides for the shipped content structures
 * (Muse 010 wave 2): the published mer-platform items kind
 * "site-copy" with slugs "content", "articles", "value" and
 * "pillars" (one per locale) carry the bilingual text of
 * content.ts, value-content.ts and pillars-data.ts in data.copy,
 * projected per locale (Localized leaves become the locale string).
 *
 * The built-in structures stay the shape authority: the merge walks
 * them and only ever replaces a Localized leaf (or a localized
 * string list) when the DB tree carries a non-empty string at the
 * exact same path. Unknown keys, type mismatches, empty strings
 * and arrays whose length differs are ignored field by field
 * (fail-closed), so a missing/unpublished/invalid item renders the
 * shipped copy exactly. Plain strings that are identifiers or
 * artwork (slug, icon path, href, image, date, id, stat value)
 * and numbers are never in the tree and never overridden — SEO,
 * sitemap and canonicals keep deriving from the built-in data.
 * {{moduleCount}} / {{routeCount}} tokens resolve from
 * platform-stats at apply time, so counts never drift.
 *
 * Applied once the public content loads (LanguageProvider), in
 * place on the module constants every view already imports; the
 * provider re-renders the tree right after, so visitors see the
 * database copy without any view changing its imports. Server
 * rendering and metadata keep the built-in copy, exactly like the
 * landing dictionary.
 */
import {
	ARTICLE_CATEGORIES,
	ARTICLES,
	CATEGORIES,
	EXAMPLES,
	PAIN_CATEGORIES,
} from "./content";
import type {
	MerPlatformLocale,
	MerPlatformPublicContent,
} from "./mer-platform";
import { MODULE_COUNT, formatRouteCount } from "./platform-stats";
import {
	CLASSIFIED_CATEGORIES,
	CONDITION_LABELS,
	FOOD_CATEGORIES,
	PILLARS,
	PILLAR_NAV_TEXT,
	STOCK_LABELS,
	TECH_CATEGORIES,
} from "./pillars-data";
import { GUIDE_CATEGORIES, GUIDES } from "./guides";
import { INDUSTRY_HUBS_A } from "./industry-content-a";
import { INDUSTRY_HUBS_B } from "./industry-content-b";
import { INDUSTRY_HUBS_C } from "./industry-content-c";
import { MODULE_ARTICLE_GROUP_CONTEXT } from "./module-articles";
import { POLICIES } from "./policies";
import {
	CHEAP_TRAP_COSTS,
	PRICE_FACTORS_DOWN,
	PRICE_FACTORS_UP,
	PRICING_COMPARISON,
	PRICING_COPY,
	PRICING_FAQ,
	PRICING_PACKAGES,
	PRICING_SEGMENTS,
	PRICING_SEGMENTS_COPY,
	QUOTE_PROCESS,
	VALUE_POINTS,
} from "./pricing";
import { PROJECTS } from "./projects";
import {
	CHECKLIST,
	COMPARE_HEADS,
	COMPARE_ROWS,
	HIDDEN_COSTS,
	INVESTMENT_LEVELS,
	MONEY_FAQ,
	PROOF_CARDS,
	PROOF_STATS,
	VALUE_COPY,
	VALUE_SECTIONS,
} from "./value-content";

const TARGETS: Record<string, Record<string, unknown>> = {
	content: {
		categories: CATEGORIES,
		examples: EXAMPLES,
		articleCategories: ARTICLE_CATEGORIES,
		painCategories: PAIN_CATEGORIES,
	},
	articles: { articles: ARTICLES },
	value: {
		valueCopy: VALUE_COPY,
		hiddenCosts: HIDDEN_COSTS,
		investmentLevels: INVESTMENT_LEVELS,
		proofStats: PROOF_STATS,
		proofCards: PROOF_CARDS,
		compareRows: COMPARE_ROWS,
		compareHeads: COMPARE_HEADS,
		checklist: CHECKLIST,
		moneyFaq: MONEY_FAQ,
		valueSections: VALUE_SECTIONS,
	},
	industry: {
		hubs: { ...INDUSTRY_HUBS_A, ...INDUSTRY_HUBS_B, ...INDUSTRY_HUBS_C },
	},
	guides: { categories: GUIDE_CATEGORIES, guides: GUIDES },
	policies: { policies: POLICIES },
	pricing: {
		packages: PRICING_PACKAGES,
		comparison: PRICING_COMPARISON,
		factorsUp: PRICE_FACTORS_UP,
		factorsDown: PRICE_FACTORS_DOWN,
		cheapTrapCosts: CHEAP_TRAP_COSTS,
		valuePoints: VALUE_POINTS,
		quoteProcess: QUOTE_PROCESS,
		faq: PRICING_FAQ,
		copy: PRICING_COPY,
		segments: PRICING_SEGMENTS,
		segmentsCopy: PRICING_SEGMENTS_COPY,
	},
	projects: { projects: PROJECTS },
	"module-articles": {
		groupContext: Object.values(MODULE_ARTICLE_GROUP_CONTEXT),
	},
	pillars: {
		techCategories: TECH_CATEGORIES,
		foodCategories: FOOD_CATEGORIES,
		classifiedCategories: CLASSIFIED_CATEGORIES,
		stockLabels: STOCK_LABELS,
		conditionLabels: CONDITION_LABELS,
		pillars: PILLARS,
		pillarNavText: PILLAR_NAV_TEXT,
	},
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === "object" && !Array.isArray(value);
}

function isLocalized(
	value: unknown,
): value is { vi: unknown; en: unknown } {
	if (!isRecord(value)) return false;
	const keys = Object.keys(value);
	return keys.length === 2 && keys.includes("vi") && keys.includes("en");
}

function resolveTokens(value: string, locale: MerPlatformLocale): string {
	return value
		.split("{{moduleCount}}")
		.join(String(MODULE_COUNT))
		.split("{{routeCount}}")
		.join(formatRouteCount(locale));
}

/**
 * Deep-merge one locale tree into a built-in structure. Returns the
 * number of text leaves replaced. Only Localized leaves are
 * writable; everything else is walked read-only for shape.
 */
function mergeTree(
	target: unknown,
	override: unknown,
	locale: MerPlatformLocale,
	seen: WeakSet<object>,
): number {
	if (isLocalized(target)) {
		// Shared Localized objects (e.g. PILLARS tech links reuse
		// TECH_CATEGORIES labels, ARTICLES reuse pain-article
		// fields) appear at several paths with the same shipped
		// text in the tree; the first write wins so a later path
		// cannot overwrite an admin edit back to the seed value.
		if (seen.has(target)) return 0;
		seen.add(target);
		const leaf = target[locale];
		if (typeof leaf === "string") {
			if (typeof override === "string" && override.trim()) {
				target[locale] = resolveTokens(override, locale);
				return 1;
			}
			return 0;
		}
		if (Array.isArray(leaf) && leaf.every((x) => typeof x === "string")) {
			if (
				Array.isArray(override) &&
				override.length === leaf.length &&
				override.every((x) => typeof x === "string" && x.trim())
			) {
				target[locale] = (override as string[]).map((x) =>
					resolveTokens(x, locale),
				);
				return override.length;
			}
			return 0;
		}
		return 0;
	}
	if (Array.isArray(target)) {
		if (!Array.isArray(override) || override.length !== target.length) {
			return 0;
		}
		let applied = 0;
		target.forEach((entry, index) => {
			applied += mergeTree(entry, override[index], locale, seen);
		});
		return applied;
	}
	if (isRecord(target)) {
		if (!isRecord(override)) return 0;
		let applied = 0;
		for (const key of Object.keys(target)) {
			if (key in override) {
				applied += mergeTree(target[key], override[key], locale, seen);
			}
		}
		return applied;
	}
	return 0;
}

/**
 * Apply every published site-copy slug present in the payload
 * (one locale when the fetch is locale-filtered) onto the
 * built-in structures. Returns the
 * number of text leaves replaced; 0 when content is missing or
 * nothing valid is published (built-in copy renders unchanged).
 */
export function applySiteCopyOverrides(
	content: MerPlatformPublicContent | null | undefined,
): number {
	const items = content?.items?.["site-copy"];
	if (!Array.isArray(items)) return 0;
	let applied = 0;
	const seen: Record<MerPlatformLocale, WeakSet<object>> = {
		vi: new WeakSet(),
		en: new WeakSet(),
	};
	for (const [slug, groups] of Object.entries(TARGETS)) {
		for (const locale of ["vi", "en"] as const) {
			const item = items.find(
				(entry) =>
					entry && entry.slug === slug && entry.locale === locale,
			);
			const copy = (item?.data as { copy?: unknown } | undefined)?.copy;
			if (!isRecord(copy)) continue;
			for (const [group, target] of Object.entries(groups)) {
				applied += mergeTree(target, copy[group], locale, seen[locale]);
			}
		}
	}
	return applied;
}
