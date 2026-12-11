import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidesView } from "../../../../components/site/views-extra";
import { GUIDE_CATEGORIES } from "../../../../components/site/guides";
import { pageMetadata } from "../../../../components/site/seo";
import { landingText } from "../../../../components/landing/locales";

export function generateStaticParams() {
	return GUIDE_CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const category = GUIDE_CATEGORIES.find((item) => item.slug === slug);
	if (!category) return {};
	return pageMetadata({
		title: `${landingText.vi["mer.landing.seoGuidePrefix"]} ${category.name.vi} | MER Platform`,
		description: category.description.vi,
		path: `/huong-dan/danh-muc/${category.slug}`,
	});
}

export default async function GuideCategoryPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!GUIDE_CATEGORIES.some((item) => item.slug === slug)) notFound();
	return <GuidesView categorySlug={slug} />;
}
