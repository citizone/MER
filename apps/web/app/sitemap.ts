import type { MetadataRoute } from "next";
import {
	ARTICLE_CATEGORIES,
	ARTICLES,
	CATEGORIES,
	EXAMPLES,
} from "../components/site/content";
import { GUIDE_CATEGORIES, GUIDES } from "../components/site/guides";
import {
	articleImage,
	categoryImage,
	exampleImage,
	guideImage,
	lookupImage,
	productImage,
	projectImage,
} from "../components/site/images";
import { POLICIES } from "../components/site/policies";
import { PRODUCTS } from "../components/site/products";
import { TAGS } from "../components/site/tags";
import { PROJECTS } from "../components/site/projects";
import { MODULE_ARTICLES } from "../components/site/module-articles";
import { SITE_MODIFIED_DATE, SITE_URL } from "../components/site/seo";
import { fetchSitemapSlugs } from "../components/site/storefront-api";
import { articleTotalPages } from "../components/site/article-pagination";

/**
 * Every public, indexable route — and only those. /da-luu is
 * excluded (noindex), filter/search query variants are excluded
 * (their canonical is the clean page). lastModified is the real
 * content date where one exists (articles) and the published
 * content-set date elsewhere; it is never "today", so Google can
 * trust it as a recrawl signal. Page artwork is declared as image
 * sitemap entries to help Google Images index the illustrations.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	// P0-3MANG: dynamic slugs from the live backends (catalog tech
	// products, CMS food items/articles, approved classifieds). The
	// fetch is total — API empty/down still returns the full static
	// sitemap below, never an error. Article slugs come from the
	// same published CMS source the /bai-viet listing, category
	// pages and related strips server-render from
	// (fetchMerPlatformContent + publishedArticles), so a URL only
	// enters this sitemap once those pages link to it — the old
	// client-only listing left API articles orphaned here.
	const dynamic = await fetchSitemapSlugs();
	// A dynamic slug that collides with a static sibling route
	// advertises THAT page instead of the product/dish/article:
	// /mer-tech/gio-hang is the noindex cart, /mer-market/an-vat/
	// tra-cuu-don the noindex order lookup, /bai-viet/module the
	// module index. Such rows must never enter the sitemap (the
	// detail route itself is shadowed by the static segment).
	const RESERVED: Record<"tech" | "food" | "classified" | "articles", ReadonlySet<string>> = {
		tech: new Set(["gio-hang", "thanh-toan", "tra-cuu-don", "yeu-thich", "so-sanh"]),
		food: new Set(["tra-cuu-don"]),
		classified: new Set(),
		articles: new Set(["module", "danh-muc", "trang"]),
	};
	const dynamicEntries = [
		...dynamic.tech
			.filter((row) => !RESERVED.tech.has(row.slug))
			.map((row) => ({
			path: `/mer-tech/${row.slug}`,
			priority: 0.8,
			changeFrequency: "weekly" as const,
			...(row.updatedAt
				? { lastModified: new Date(row.updatedAt).toISOString() }
				: {}),
		})),
		...dynamic.food
			.filter((row) => !RESERVED.food.has(row.slug))
			.map((row) => ({
			path: `/mer-market/an-vat/${row.slug}`,
			priority: 0.8,
			changeFrequency: "weekly" as const,
			...(row.updatedAt
				? { lastModified: new Date(row.updatedAt).toISOString() }
				: {}),
		})),
		...dynamic.classified
			.filter((row) => !RESERVED.classified.has(row.slug))
			.map((row) => ({
			path: `/mer-market/rao-vat/${row.slug}`,
			priority: 0.7,
			changeFrequency: "daily" as const,
			...(row.updatedAt
				? { lastModified: new Date(row.updatedAt).toISOString() }
				: {}),
		})),
		...dynamic.articles
			.filter((row) => !RESERVED.articles.has(row.slug))
			.map((row) => ({
			path: `/bai-viet/${row.slug}`,
			priority: 0.7,
			changeFrequency: "monthly" as const,
			...(row.updatedAt
				? { lastModified: new Date(row.updatedAt).toISOString() }
				: {}),
		})),
	];
	type Entry = {
		path: string;
		priority: number;
		changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
		lastModified?: string;
		images?: string[];
	};
	const img = (src?: string) =>
		src ? [/^https?:\/\//i.test(src) ? src : `${SITE_URL}${src}`] : undefined;
	const entries: Entry[] = [
		{ path: "/", priority: 1, changeFrequency: "weekly" },
		{ path: "/gioi-thieu", priority: 0.8, changeFrequency: "monthly" },
		{ path: "/portfolio", priority: 0.9, changeFrequency: "monthly" },
		{ path: "/bang-gia", priority: 0.9, changeFrequency: "monthly" },
		{ path: "/gia-tri", priority: 0.8, changeFrequency: "monthly" },
		{ path: "/demo-admin", priority: 0.8, changeFrequency: "monthly" },
		{ path: "/cau-hinh-giai-phap", priority: 0.85, changeFrequency: "monthly" },
		{ path: "/uoc-tinh-chi-phi", priority: 0.8, changeFrequency: "monthly" },
		{ path: "/dat-lich-tu-van", priority: 0.8, changeFrequency: "monthly" },
		{ path: "/lien-he", priority: 0.8, changeFrequency: "monthly" },
		{ path: "/thu-vien-hinh-anh", priority: 0.6, changeFrequency: "monthly" },
		{ path: "/giai-phap", priority: 0.9, changeFrequency: "monthly" },
		...CATEGORIES.map((item) => ({
			path: `/giai-phap/${item.slug}`,
			priority: 0.8,
			changeFrequency: "monthly" as const,
			images: img(lookupImage(categoryImage, item.slug).src),
		})),
		{
			path: "/mer-tech",
			priority: 0.9,
			changeFrequency: "weekly",
			images: img("/images/mer-wide-img-electronics.svg"),
		},
		{
			path: "/mer-market",
			priority: 0.9,
			changeFrequency: "weekly",
			images: img("/images/mer-wide-img-classifieds.svg"),
		},
		{
			path: "/mer-market/an-vat",
			priority: 0.9,
			changeFrequency: "weekly",
			images: img("/images/mer-wide-img-cafe-fnb.svg"),
		},
		{
			path: "/mer-market/rao-vat",
			priority: 0.9,
			changeFrequency: "weekly",
			images: img("/images/mer-wide-img-classifieds.svg"),
		},
		{ path: "/san-pham", priority: 0.9, changeFrequency: "weekly" },
		...PRODUCTS.map((item) => ({
			path: `/san-pham/${item.slug}`,
			priority: 0.8,
			changeFrequency: "monthly" as const,
			images: img(productImage(item.slug, item.groupVi).src),
		})),
		{ path: "/vi-du", priority: 0.8, changeFrequency: "monthly" },
		...EXAMPLES.map((item) => ({
			path: `/vi-du/${item.slug}`,
			priority: 0.7,
			changeFrequency: "monthly" as const,
			images: img(lookupImage(exampleImage, item.slug).src),
		})),
		{ path: "/bai-viet", priority: 0.9, changeFrequency: "weekly" },
		// Crawlable pagination pages are indexable with their own
		// canonical (page 2+; page 1 is the listing itself), so the
		// sitemap advertises them like every other indexable route.
		...Array.from(
			{ length: Math.max(0, articleTotalPages(ARTICLES.length) - 1) },
			(_, index) => ({
				path: `/bai-viet/trang/${index + 2}`,
				priority: 0.6,
				changeFrequency: "weekly" as const,
			}),
		),
		...ARTICLE_CATEGORIES.map((item) => ({
			path: `/bai-viet/danh-muc/${item.slug}`,
			priority: 0.7,
			changeFrequency: "weekly" as const,
		})),
		...ARTICLE_CATEGORIES.flatMap((item) =>
			Array.from(
				{
					length: Math.max(
						0,
						articleTotalPages(
							ARTICLES.filter(
								(article) => article.categorySlug === item.slug,
							).length,
						) - 1,
					),
				},
				(_, index) => ({
					path: `/bai-viet/danh-muc/${item.slug}/trang/${index + 2}`,
					priority: 0.5,
					changeFrequency: "weekly" as const,
				}),
			),
		),
		...ARTICLES.map((item) => ({
			path: `/bai-viet/${item.slug}`,
			priority: 0.7,
			changeFrequency: "monthly" as const,
			lastModified: item.date,
			images: img(item.image ?? lookupImage(articleImage, item.slug).src),
		})),
		{ path: "/bai-viet/module", priority: 0.8, changeFrequency: "weekly" },
		...MODULE_ARTICLES.map((item) => ({
			path: `/bai-viet/module/${item.slug}`,
			priority: 0.7,
			changeFrequency: "monthly" as const,
			images: img(productImage(item.slug, item.product.groupVi).src),
		})),
		{ path: "/huong-dan", priority: 0.8, changeFrequency: "monthly" },
		...GUIDE_CATEGORIES.map((item) => ({
			path: `/huong-dan/danh-muc/${item.slug}`,
			priority: 0.6,
			changeFrequency: "monthly" as const,
		})),
		...GUIDES.map((item) => ({
			path: `/huong-dan/${item.slug}`,
			priority: 0.7,
			changeFrequency: "monthly" as const,
			images: img(lookupImage(guideImage, item.slug).src),
		})),
		{ path: "/chinh-sach", priority: 0.5, changeFrequency: "yearly" },
		...POLICIES.map((item) => ({
			path: `/chinh-sach/${item.slug}`,
			priority: 0.5,
			changeFrequency: "yearly" as const,
		})),
		{ path: "/tags", priority: 0.6, changeFrequency: "weekly" },
		...TAGS.map((item) => ({
			path: `/tags/${item.slug}`,
			priority: 0.6,
			changeFrequency: "weekly" as const,
		})),
		{ path: "/du-an", priority: 0.9, changeFrequency: "monthly" },
		...PROJECTS.map((item) => ({
			path: `/du-an/${item.slug}`,
			priority: 0.8,
			changeFrequency: "monthly" as const,
			images: img(lookupImage(projectImage, item.slug).src),
		})),
		...dynamicEntries,
	];
	const seen = new Set<string>();
	return entries
		.filter((entry) => {
			if (seen.has(entry.path)) return false;
			seen.add(entry.path);
			return true;
		})
		.map((entry) => ({
			// Home canonical renders without a trailing slash; match it.
			url: entry.path === "/" ? SITE_URL : `${SITE_URL}${entry.path}`,
			lastModified: new Date(entry.lastModified ?? SITE_MODIFIED_DATE),
			changeFrequency: entry.changeFrequency,
			priority: entry.priority,
			...(entry.images ? { images: entry.images } : {}),
		}));
}
