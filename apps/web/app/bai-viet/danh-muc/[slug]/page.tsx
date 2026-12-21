import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticlesView } from "../../../../components/site/views";
import { ARTICLE_CATEGORIES } from "../../../../components/site/content";
import { pageMetadata } from "../../../../components/site/seo";
import { landingText } from "../../../../components/landing/locales";

export function generateStaticParams() {
	return ARTICLE_CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const category = ARTICLE_CATEGORIES.find((item) => item.slug === slug);
	if (!category) return {};
	return pageMetadata({
		title: `${landingText.vi["mer.landing.seoArticlePrefix"]} ${category.name.vi} — MER Platform`,
		description: category.description.vi,
		path: `/bai-viet/danh-muc/${category.slug}`,
		image: category.image,
		imageAlt: category.imageAlt?.vi,
	});
}

export default async function ArticleCategoryPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!ARTICLE_CATEGORIES.some((item) => item.slug === slug)) notFound();
	return <ArticlesView categorySlug={slug} />;
}
