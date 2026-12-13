import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchMerPlatformContent } from "../../../components/site/mer-platform";
import { TechDetailView } from "../../../components/site/pillars";
import {
	TECH_CATEGORIES,
	categoryOf,
	findPillarItem,
	itemCover,
	selectPillarItems,
	techProducts,
} from "../../../components/site/pillars-data";
import { SITE_URL, pageMetadata } from "../../../components/site/seo";
import { JsonLd } from "../../../components/site/jsonld";

const FALLBACK_IMAGE = "/images/mer-wide-img-electronics.svg";
const AVAILABILITY: Record<string, string> = {
	"in-stock": "https://schema.org/InStock",
	"low-stock": "https://schema.org/LimitedAvailability",
	"out-of-stock": "https://schema.org/OutOfStock",
	preorder: "https://schema.org/PreOrder",
};

async function loadProduct(slug: string) {
	const content = await fetchMerPlatformContent();
	const products = techProducts(content);
	return { products, product: findPillarItem(products, slug, "vi") };
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const { product } = await loadProduct(slug);
	if (!product) return { robots: { index: false, follow: true } };
	const category = categoryOf(TECH_CATEGORIES, product.category);
	return pageMetadata({
		title: `${product.title} — MER Tech`,
		description:
			product.summary ||
			`${product.title} đang đăng tại MER Tech${category ? `, danh mục ${category.label.vi}` : ""}. Xem giá, tình trạng, bảo hành và đặt hàng trực tiếp với MER tại Sài Gòn.`,
		path: `/mer-tech/${product.slug}`,
		section: category?.label.vi ?? "MER Tech",
		image: itemCover(product, TECH_CATEGORIES, FALLBACK_IMAGE),
		imageAlt: product.title,
		tags: product.tags,
	});
}

export default async function MerTechProductPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const { products, product } = await loadProduct(slug);
	if (!product) notFound();
	const category = categoryOf(TECH_CATEGORIES, product.category);
	const cover = itemCover(product, TECH_CATEGORIES, FALLBACK_IMAGE);
	const related = selectPillarItems(products, "vi")
		.filter(
			(item) =>
				item.slug !== product.slug &&
				item.category === product.category,
		)
		.slice(0, 6);
	return (
		<>
			{product.priceVnd ? (
				<JsonLd
					data={{
						"@context": "https://schema.org",
						"@type": "Product",
						name: product.title,
						description: product.summary || product.title,
						url: `${SITE_URL}/mer-tech/${product.slug}`,
						image: cover.startsWith("http")
							? cover
							: `${SITE_URL}${cover}`,
						...(product.brand
							? {
									brand: {
										"@type": "Brand",
										name: product.brand,
									},
								}
							: {}),
						...(category ? { category: category.label.vi } : {}),
						offers: {
							"@type": "Offer",
							url: `${SITE_URL}/mer-tech/${product.slug}`,
							priceCurrency: "VND",
							price: product.priceVnd,
							...(AVAILABILITY[product.stockStatus]
								? {
										availability:
											AVAILABILITY[product.stockStatus],
									}
								: {}),
							seller: {
								"@type": "Organization",
								name: "MER Tech",
							},
						},
					}}
				/>
			) : null}
			<TechDetailView
				product={product}
				related={related}
				items={products}
			/>
		</>
	);
}
