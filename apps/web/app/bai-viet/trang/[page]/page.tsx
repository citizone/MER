import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArticlesView } from "../../../../components/site/views";
import { ARTICLES } from "../../../../components/site/content";
import { articleTotalPages } from "../../../../components/site/article-pagination";
import { pageMetadata } from "../../../../components/site/seo";
import { landingText } from "../../../../components/landing/locales";

/**
 * Crawlable pagination for /bai-viet (page 2+; page 1 is the
 * listing itself). Every static article sits on exactly one
 * listing page with a dofollow anchor, instead of hiding behind a
 * load-more button crawlers never click.
 */
export function generateStaticParams() {
	const totalPages = articleTotalPages(ARTICLES.length);
	return Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => ({
		page: String(index + 2),
	}));
}

function parsePage(value: string): number {
	return /^\d+$/.test(value) ? Number(value) : NaN;
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ page: string }>;
}): Promise<Metadata> {
	const { page } = await params;
	const pageNumber = parsePage(page);
	if (!Number.isFinite(pageNumber) || pageNumber < 2) return {};
	return pageMetadata({
		title: `${landingText.vi["mer.landing.seoArticlesTitle"]} — Trang ${pageNumber}`,
		description: landingText.vi["mer.landing.seoArticlesDesc"],
		path: `/bai-viet/trang/${pageNumber}`,
	});
}

export default async function ArticlesPaginationPage({
	params,
}: {
	params: Promise<{ page: string }>;
}) {
	const { page } = await params;
	const pageNumber = parsePage(page);
	if (pageNumber === 1) redirect("/bai-viet");
	if (
		!Number.isFinite(pageNumber) ||
		pageNumber > articleTotalPages(ARTICLES.length)
	)
		notFound();
	return <ArticlesView page={pageNumber} />;
}
