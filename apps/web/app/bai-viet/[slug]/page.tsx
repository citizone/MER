import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleDetailView } from "../../../components/site/views";
import { ManagedArticleDetail } from "../../../components/site/managed-articles";
import { ARTICLE_CATEGORIES, ARTICLES } from "../../../components/site/content";
import {
	fetchMerPlatformContent,
	publishedArticles,
	resolveArticleCategorySlug,
	sliceArticlesForCards,
	type MerPlatformArticle,
} from "../../../components/site/mer-platform";
import { TAGS } from "../../../components/site/tags";
import { pageMetadata } from "../../../components/site/seo";

export function generateStaticParams() {
	return ARTICLES.map((article) => ({ slug: article.slug }));
}

/**
 * Published API article for this slug, resolved on the server.
 * `content` is null only when the API is unreachable, which callers
 * distinguish from "API answered and has no such article".
 */
async function resolveApiArticle(slug: string): Promise<{
	content: Awaited<ReturnType<typeof fetchMerPlatformContent>>;
	article: MerPlatformArticle | null;
}> {
	const content = await fetchMerPlatformContent();
	const article =
		publishedArticles(content, "vi").find((item) => item.slug === slug) ??
		null;
	return { content, article };
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const article = ARTICLES.find((item) => item.slug === slug);
	const { article: apiArticle } = await resolveApiArticle(slug);
	// A published API article is what the page renders (it overrides
	// a static article of the same slug), so its title/summary/cover
	// own the metadata too — API-only articles are indexable with a
	// canonical instead of the old noindex empty shell that still
	// sat in sitemap.xml.
	if (apiArticle) {
		return pageMetadata({
			title: `${apiArticle.title} — MER Platform`,
			description:
				apiArticle.summary ||
				article?.excerpt.vi ||
				`${apiArticle.title} — MER Platform`,
			path: `/bai-viet/${apiArticle.slug}`,
			type: "article",
			publishedTime: apiArticle.date || article?.date || undefined,
			modifiedTime:
				apiArticle.date || article?.updatedDate || article?.date || undefined,
			section: ARTICLE_CATEGORIES.find(
				(item) =>
					item.slug ===
					(resolveArticleCategorySlug(apiArticle, ARTICLE_CATEGORIES) ||
						article?.categorySlug),
			)?.name.vi,
			image: apiArticle.coverImageUrl || article?.image,
			imageAlt: apiArticle.title,
		});
	}
	if (!article) return { robots: { index: false, follow: true } };
	return pageMetadata({
		title: `${article.title.vi} — MER Platform`,
		description: article.excerpt.vi,
		path: `/bai-viet/${article.slug}`,
		type: "article",
		publishedTime: article.date,
		modifiedTime: article.updatedDate ?? article.date,
		section: ARTICLE_CATEGORIES.find(
			(item) => item.slug === article.categorySlug,
		)?.name.vi,
		tags: (article.tagSlugs ?? [])
			.map((tagSlug) => TAGS.find((tag) => tag.slug === tagSlug)?.name.vi)
			.filter((name): name is string => Boolean(name)),
		image: article.image,
		imageAlt: article.imageAlt?.vi,
	});
}

export default async function ArticlePage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const hasStatic = ARTICLES.some((item) => item.slug === slug);
	const { content, article: apiArticle } = await resolveApiArticle(slug);
	// Unknown slug + API answered = a real 404 (no more soft-404
	// 200 shell). When the API is unreachable we cannot prove the
	// slug is unknown, so the client notice stays as the fallback.
	if (!hasStatic && !apiArticle && content) notFound();
	return (
		<ManagedArticleDetail
			slug={slug}
			staticDetail={hasStatic ? <ArticleDetailView slug={slug} /> : null}
			initialArticle={apiArticle}
			initialArticles={sliceArticlesForCards(publishedArticles(content, "vi"), slug)}
		/>
	);
}
