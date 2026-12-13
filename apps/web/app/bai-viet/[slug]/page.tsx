import type { Metadata } from "next";
import { ArticleDetailView } from "../../../components/site/views";
import { ManagedArticleDetail } from "../../../components/site/managed-articles";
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
	// API-only article slug: metadata comes from the static set when
	// known; unknown slugs stay out of the index until published
	// content is also reflected in static metadata.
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
	// A published API article overrides the static one of the same
	// slug (client merge); API-only slugs render from the API, and
	// unknown slugs show a not-published notice instead of a hard
	// 404 so newly published articles work without a rebuild.
	return (
		<ManagedArticleDetail
			slug={slug}
			staticDetail={hasStatic ? <ArticleDetailView slug={slug} /> : null}
		/>
	);
}
