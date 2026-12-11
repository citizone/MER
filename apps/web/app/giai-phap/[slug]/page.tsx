import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryDetailView } from "../../../components/site/views";
import { CATEGORIES } from "../../../components/site/content";
import { pageMetadata } from "../../../components/site/seo";
import { landingText } from "../../../components/landing/locales";

export function generateStaticParams() {
	return CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const category = CATEGORIES.find((item) => item.slug === slug);
	if (!category) return {};
	return pageMetadata({
		title: `${landingText.vi["mer.landing.seoSolutionPrefix"]} ${category.name.vi} — MER Platform`,
		description: category.description.vi,
		path: `/giai-phap/${category.slug}`,
	});
}

export default async function CategoryPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!CATEGORIES.some((item) => item.slug === slug)) notFound();
	return <CategoryDetailView slug={slug} />;
}
