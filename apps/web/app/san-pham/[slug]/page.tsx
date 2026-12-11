import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailView } from "../../../components/site/views";
import { PRODUCTS } from "../../../components/site/products";
import { pageMetadata } from "../../../components/site/seo";
import { landingText } from "../../../components/landing/locales";

export function generateStaticParams() {
	return PRODUCTS.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const product = PRODUCTS.find((item) => item.slug === slug);
	if (!product) return {};
	return pageMetadata({
		title: `${landingText.vi["mer.landing.seoModulePrefix"]} ${product.nameVi} — MER Platform`,
		description: product.descVi,
		path: `/san-pham/${product.slug}`,
	});
}

export default async function ProductPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!PRODUCTS.some((item) => item.slug === slug)) notFound();
	return <ProductDetailView slug={slug} />;
}
