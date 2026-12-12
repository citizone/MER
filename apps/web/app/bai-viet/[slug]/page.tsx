import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleDetailView } from "../../../components/site/views";
import { ARTICLE_CATEGORIES, ARTICLES } from "../../../components/site/content";
import { TAGS } from "../../../components/site/tags";
import { pageMetadata } from "../../../components/site/seo";

export function generateStaticParams() {
	return ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const article = ARTICLES.find((item) => item.slug === slug);
	if (!article) return {};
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
	if (!ARTICLES.some((item) => item.slug === slug)) notFound();
	return <ArticleDetailView slug={slug} />;
}
