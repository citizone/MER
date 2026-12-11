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
 * Customer-pain article: pain -> root cause -> lasting trend/solution ->
 * concrete MER Platform answer -> measurable benefits -> cheap-trap ->
 * action checklist -> FAQ. Rendered into the shared article system.
 */
export interface PainArticle {
	slug: string;
	categorySlug: string;
	title: Localized;
	excerpt: Localized;
	date: string;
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
}
