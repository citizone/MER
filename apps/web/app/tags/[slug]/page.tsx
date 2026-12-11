import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TagDetailView } from "../../../components/site/views-extra";
import { TAGS } from "../../../components/site/tags";
import { pageMetadata } from "../../../components/site/seo";
import { landingText } from "../../../components/landing/locales";

export function generateStaticParams() {
	return TAGS.map((tag) => ({ slug: tag.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const tag = TAGS.find((item) => item.slug === slug);
	if (!tag) return {};
	return pageMetadata({
		title: `${landingText.vi["mer.landing.seoTopicPrefix"]} ${tag.name.vi} | MER Platform`,
		description: `${tag.description.vi} ${landingText.vi["mer.landing.seoTagDescSuffix"]}`,
		path: `/tags/${tag.slug}`,
	});
}

export default async function TagPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!TAGS.some((item) => item.slug === slug)) notFound();
	return <TagDetailView slug={slug} />;
}
