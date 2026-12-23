/**
 * Command-palette search index (PERF-2312).
 *
 * This module statically imports the full bilingual content sets
 * (articles, guides, products, projects, policies, module
 * articles) to build the Ctrl/Cmd+K index. It used to live inside
 * explorer.tsx, which SiteShell renders on EVERY page — so the
 * whole corpus (~1.35MB JS, ~406KB gzip) shipped and parsed on
 * first load even though the palette is opened rarely. The index
 * now lives here and explorer.tsx dynamic-imports it on first
 * palette open (or PaletteButton hover/focus), keeping it out of
 * the initial bundle while search behaviour stays identical.
 */
import { ARTICLES, CATEGORIES, EXAMPLES } from "./content";
import { GUIDES } from "./guides";
import { POLICIES } from "./policies";
import { PROJECTS } from "./projects";
import { landingText } from "../landing/locales";
import { MODULE_ARTICLES } from "./module-articles";
import { PRODUCTS } from "./products";
import type { TaggedKind } from "./tags";

export interface PaletteItem {
	href: string;
	titleVi: string;
	titleEn: string;
	kind: TaggedKind;
	haystack: string;
}

export function buildIndex(): PaletteItem[] {
	const items: PaletteItem[] = [];
	for (const product of PRODUCTS)
		items.push({
			href: `/san-pham/${product.slug}`,
			titleVi: product.nameVi,
			titleEn: product.nameEn,
			kind: "product",
			haystack: `${product.nameVi} ${product.nameEn} ${product.descVi} ${product.descEn} ${product.slug}`,
		});
	for (const category of CATEGORIES)
		items.push({
			href: `/giai-phap/${category.slug}`,
			titleVi: category.name.vi,
			titleEn: category.name.en,
			kind: "category",
			haystack: `${category.name.vi} ${category.name.en} ${category.tagline.vi} ${category.tagline.en}`,
		});
	for (const example of EXAMPLES)
		items.push({
			href: `/vi-du/${example.slug}`,
			titleVi: example.name.vi,
			titleEn: example.name.en,
			kind: "example",
			haystack: `${example.name.vi} ${example.name.en} ${example.summary.vi} ${example.summary.en}`,
		});
	for (const article of ARTICLES)
		items.push({
			href: `/bai-viet/${article.slug}`,
			titleVi: article.title.vi,
			titleEn: article.title.en,
			kind: "article",
			haystack: `${article.title.vi} ${article.title.en} ${article.excerpt.vi} ${article.excerpt.en}`,
		});
	for (const guide of GUIDES)
		items.push({
			href: `/huong-dan/${guide.slug}`,
			titleVi: guide.title.vi,
			titleEn: guide.title.en,
			kind: "guide",
			haystack: `${guide.title.vi} ${guide.title.en} ${guide.excerpt.vi} ${guide.excerpt.en}`,
		});
	for (const project of PROJECTS)
		items.push({
			href: `/du-an/${project.slug}`,
			titleVi: project.name.vi,
			titleEn: project.name.en,
			kind: "project",
			haystack: `${project.name.vi} ${project.name.en} ${project.summary.vi} ${project.summary.en} ${project.type.vi} ${project.type.en}`,
		});
	for (const article of MODULE_ARTICLES)
		items.push({
			href: `/bai-viet/module/${article.slug}`,
			titleVi: article.title.vi,
			titleEn: article.title.en,
			kind: "article",
			haystack: `${article.title.vi} ${article.title.en} ${article.description.vi}`,
		});
	items.push(
		{
			href: "/uoc-tinh-chi-phi",
			titleVi: landingText.vi["mer.landing.estimatorSeoTitle"],
			titleEn: landingText.en["mer.landing.estimatorSeoTitle"],
			kind: "guide",
			haystack: "uoc tinh chi phi bao gia ngan sach estimate cost price budget",
		},
		{
			href: "/bang-gia",
			titleVi: landingText.vi["mer.landing.pricingPaletteTitle"],
			titleEn: landingText.en["mer.landing.pricingPaletteTitle"],
			kind: "guide",
			haystack: "bang gia bao gia goi starter business platform erp chi phi pricing packages cost",
		},
		{
			href: "/thu-vien-hinh-anh",
			titleVi: landingText.vi["mer.landing.galleryPaletteTitle"],
			titleEn: landingText.en["mer.landing.galleryPaletteTitle"],
			kind: "guide",
			haystack: "thu vien hinh anh gallery minh hoa crm erp dashboard image library",
		},
		{
			href: "/dat-lich-tu-van",
			titleVi: landingText.vi["mer.landing.bookingSeoTitle"],
			titleEn: landingText.en["mer.landing.bookingSeoTitle"],
			kind: "guide",
			haystack: "dat lich tu van hen gap sai gon booking consultation",
		},
	);
	items.push({
		href: "/portfolio",
		titleVi: "Leader team dev MER",
		titleEn: "MER dev team leader",
		kind: "project",
		haystack: "portfolio leader team dev mer tech lead",
	});
	for (const policy of POLICIES)
		items.push({
			href: `/chinh-sach/${policy.slug}`,
			titleVi: policy.name.vi,
			titleEn: policy.name.en,
			kind: "policy",
			haystack: `${policy.name.vi} ${policy.name.en} ${policy.summary.vi} ${policy.summary.en}`,
		});
	return items;
}
