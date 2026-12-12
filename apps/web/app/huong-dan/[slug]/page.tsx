import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideDetailView } from "../../../components/site/views-extra";
import { GUIDE_CATEGORIES, GUIDES } from "../../../components/site/guides";
import { pageMetadata } from "../../../components/site/seo";

export function generateStaticParams() {
	return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const guide = GUIDES.find((item) => item.slug === slug);
	if (!guide) return {};
	return pageMetadata({
		title: `${guide.title.vi} | MER Platform`,
		description: guide.excerpt.vi,
		path: `/huong-dan/${guide.slug}`,
		type: "article",
		section: GUIDE_CATEGORIES.find(
			(item) => item.slug === guide.categorySlug,
		)?.name.vi,
	});
}

export default async function GuidePage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!GUIDES.some((item) => item.slug === slug)) notFound();
	return <GuideDetailView slug={slug} />;
}
