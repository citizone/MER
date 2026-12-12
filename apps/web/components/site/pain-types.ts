import type { Localized } from "./content";

export interface PainCategory {
	slug: string;
	name: Localized;
	description: Localized;
	image: string;
	imageAlt: Localized;
}

export interface PainFaq {
	question: Localized;
	answer: Localized;
}

/**
 * Optional extra section carrying the original MER fanpage post that
 * this article was expanded from (2026-12-12 fanpage sync). Kept as
 * structured data — not baked into prose — so the future MER Platform
 * content module can seed/edit it as a first-class field alongside
 * title/excerpt/faq (seed defaults = PAIN_ARTICLES in content.ts).
 */
export interface FanpageSection {
	heading: Localized;
	paragraphs: Localized[];
	bullets: { vi: string[]; en: string[] };
}

/**
 * Customer-pain article: pain -> root cause -> lasting trend/solution ->
 * concrete MER Platform answer -> measurable benefits -> cheap-trap ->
 * action checklist -> FAQ. Rendered into the shared article system.
 */
export interface PainArticle {
	slug: string;
	categorySlug: string;
	title: Localized;
	excerpt: Localized;
	/** ISO date (YYYY-MM-DD) first published. */
	date: string;
	/** ISO date of the latest content upgrade, when newer than `date`. */
	updatedDate?: string;
	readingMinutes: number;
	image: string;
	imageAlt: Localized;
	tags: string[];
	moduleSlugs: string[];
	industrySlugs: string[];
	pain: Localized;
	rootCause: Localized;
	trend: Localized;
	solution: Localized;
	benefits: { vi: string[]; en: string[] };
	cheapTrap: Localized;
	checklist: { vi: string[]; en: string[] };
	faq: PainFaq[];
	fanpageSection?: FanpageSection;
}
