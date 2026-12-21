import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModuleArticleView } from "../../../../components/site/views-extra";
import { MODULE_ARTICLES } from "../../../../components/site/module-articles";
import { pageMetadata } from "../../../../components/site/seo";

export function generateStaticParams() {
	return MODULE_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const article = MODULE_ARTICLES.find((item) => item.slug === slug);
	if (!article) return {};
	return pageMetadata({
		title: `${article.title.vi} — MER Platform`,
		description: article.description.vi,
		path: `/bai-viet/module/${article.slug}`,
		type: "article",
		section: article.product.groupVi,
	});
}

export default async function ModuleArticlePage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!MODULE_ARTICLES.some((item) => item.slug === slug)) notFound();
	return <ModuleArticleView slug={slug} />;
}
