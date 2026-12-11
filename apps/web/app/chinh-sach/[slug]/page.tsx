import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PolicyDetailView } from "../../../components/site/views-extra";
import { POLICIES } from "../../../components/site/policies";
import { pageMetadata } from "../../../components/site/seo";

export function generateStaticParams() {
	return POLICIES.map((policy) => ({ slug: policy.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const policy = POLICIES.find((item) => item.slug === slug);
	if (!policy) return {};
	return pageMetadata({
		title: `${policy.name.vi} — MER Platform`,
		description: policy.summary.vi,
		path: `/chinh-sach/${policy.slug}`,
	});
}

export default async function PolicyPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!POLICIES.some((item) => item.slug === slug)) notFound();
	return <PolicyDetailView slug={slug} />;
}
