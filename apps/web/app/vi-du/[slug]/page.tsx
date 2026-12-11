import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExampleDetailView } from "../../../components/site/views";
import { EXAMPLES } from "../../../components/site/content";
import { pageMetadata } from "../../../components/site/seo";

export function generateStaticParams() {
	return EXAMPLES.map((example) => ({ slug: example.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const example = EXAMPLES.find((item) => item.slug === slug);
	if (!example) return {};
	return pageMetadata({
		title: `${example.name.vi} — MER Platform`,
		description: example.summary.vi,
		path: `/vi-du/${example.slug}`,
	});
}

export default async function ExamplePage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!EXAMPLES.some((item) => item.slug === slug)) notFound();
	return <ExampleDetailView slug={slug} />;
}
