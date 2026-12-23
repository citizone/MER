import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArticlesView } from "../../../../../../components/site/views";
import { ARTICLE_CATEGORIES, ARTICLES } from "../../../../../../components/site/content";
import { articleTotalPages } from "../../../../../../components/site/article-pagination";
import { pageMetadata } from "../../../../../../components/site/seo";
import { landingText } from "../../../../../../components/landing/locales";

/**
 * Crawlable pagination for an article category (page 2+; page 1 is
 * the category page itself, which also carries the API articles of
 * that category). Large categories (nganh-nghe: 60 articles) link
 * every article from a category listing page in SSR HTML.
 */
function categoryTotalPages(slug: string): number {
	return articleTotalPages(
		ARTICLES.filter((article) => article.categorySlug === slug).length,
	);
}

export function generateStaticParams() {
	return ARTICLE_CATEGORIES.flatMap((category) =>
		Array.from(
			{ length: Math.max(0, categoryTotalPages(category.slug) - 1) },
			(_, index) => ({ slug: category.slug, page: String(index + 2) }),
		),
	);
}

function parsePage(value: string): number {
	return /^\d+$/.test(value) ? Number(value) : NaN;
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string; page: string }>;
}): Promise<Metadata> {
	const { slug, page } = await params;
	const category = ARTICLE_CATEGORIES.find((item) => item.slug === slug);
	const pageNumber = parsePage(page);
	if (!category || !Number.isFinite(pageNumber) || pageNumber < 2) return {};
	return pageMetadata({
		title: `${landingText.vi["mer.landing.seoArticlePrefix"]} ${category.name.vi} — Trang ${pageNumber} — MER Platform`,
		description: category.description.vi,
		path: `/bai-viet/danh-muc/${category.slug}/trang/${pageNumber}`,
		image: category.image,
		imageAlt: category.imageAlt?.vi,
	});
}

export default async function ArticleCategoryPaginationPage({
	params,
}: {
	params: Promise<{ slug: string; page: string }>;
}) {
	const { slug, page } = await params;
	if (!ARTICLE_CATEGORIES.some((item) => item.slug === slug)) notFound();
	const pageNumber = parsePage(page);
	if (pageNumber === 1) redirect(`/bai-viet/danh-muc/${slug}`);
	if (!Number.isFinite(pageNumber) || pageNumber > categoryTotalPages(slug))
		notFound();
	return <ArticlesView categorySlug={slug} page={pageNumber} />;
}
