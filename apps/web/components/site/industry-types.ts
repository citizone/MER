import type { Localized } from "./content";

/**
 * Per-industry hub content for /giai-phap/[slug]. Every industry gets
 * its own layout variant, section order, interactive tool and side
 * articles written for that industry's customers — benefit first,
 * then the pain, then how MER solves it. Seed defaults live in
 * industry-content-*.ts so the MER Platform admin module can seed and
 * edit them as first-class fields.
 */
export type IndustryVariant =
	| "listing"
	| "menu"
	| "lookbook"
	| "booking"
	| "catalog"
	| "care"
	| "newsroom"
	| "platform";

export type IndustryTool = "loan-tax" | "margin" | "booking" | "stock" | "quote";

export interface IndustrySideArticle {
	slug: string;
	title: Localized;
	excerpt: Localized;
	/** 3-5 short paragraphs per language, benefit-first, no fluff. */
	body: { vi: string[]; en: string[] };
	/** Public source for legal/market summaries (label + URL). */
	source?: { label: string; url: string };
	/** ISO date the summary was last checked. */
	updated?: string;
}

export interface IndustryHub {
	variant: IndustryVariant;
	/** One line under the hero, in this industry's own language. */
	heroNote: Localized;
	/** Benefit/effect for the customer FIRST (3 items). */
	benefits: { title: Localized; body: Localized }[];
	/** The industry's real pains (3 items), after benefits. */
	pains: Localized[];
	/** How the system solves each pain (3 items). */
	solutions: Localized[];
	/** Interactive checklist items (4-6). */
	checklist: Localized[];
	tool: IndustryTool;
	toolTitle: Localized;
	toolNote: Localized;
	/** Heading for the side-article cluster, industry-specific. */
	sideTitle: Localized;
	articles: IndustrySideArticle[];
}
