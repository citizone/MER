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
import {
	fetchCatalogProduct,
	fetchCatalogProducts,
	mergeTechProducts,
} from "../../../components/site/storefront-api";
import { JsonLd } from "../../../components/site/jsonld";

const FALLBACK_IMAGE = "/images/mer-wide-img-electronics.svg";
const AVAILABILITY: Record<string, string> = {
	"in-stock": "https://schema.org/InStock",
	"low-stock": "https://schema.org/LimitedAvailability",
	"out-of-stock": "https://schema.org/OutOfStock",
	preorder: "https://schema.org/PreOrder",
};

/* schema.org itemCondition, only for conditions the admin published. */
const ITEM_CONDITION: Record<string, string> = {
	new: "https://schema.org/NewCondition",
	used: "https://schema.org/UsedCondition",
	refurbished: "https://schema.org/RefurbishedCondition",
	"like-new": "https://schema.org/UsedCondition",
};

async function loadProduct(slug: string) {
	const [content, catalog, detail] = await Promise.all([
		fetchMerPlatformContent(),
		fetchCatalogProducts(),
		fetchCatalogProduct(slug),
	]);
	const merged = mergeTechProducts(techProducts(content), catalog);
	const products = detail
		? [detail, ...merged.filter((item) => item.slug !== detail.slug)]
		: merged;
	return {
		products,
		product: detail ?? findPillarItem(products, slug, "vi"),
	};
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
	const productUrl = `${SITE_URL}/mer-tech/${product.slug}`;
	const imageUrl = cover.startsWith("http") ? cover : `${SITE_URL}${cover}`;
	return (
		<>
			{/* Product structured data from published admin fields only:
			    no price means no offer, and ratings/reviews are never
			    invented. */}
			<JsonLd
				data={{
					"@context": "https://schema.org",
					"@type": "Product",
					name: product.title,
					description: product.summary || product.title,
					url: productUrl,
					image: imageUrl,
					...(product.sku ? { sku: product.sku } : {}),
					...(product.brand
						? {
								brand: {
									"@type": "Brand",
									name: product.brand,
								},
							}
						: {}),
					...(category ? { category: category.label.vi } : {}),
					...(product.priceVnd
						? {
								offers: {
									"@type": "Offer",
									url: productUrl,
									priceCurrency: "VND",
									price: product.priceVnd,
									...(AVAILABILITY[product.stockStatus]
										? {
												availability:
													AVAILABILITY[
														product.stockStatus
													],
											}
										: {}),
									...(ITEM_CONDITION[product.condition]
										? {
												itemCondition:
													ITEM_CONDITION[
														product.condition
													],
											}
										: {}),
									seller: {
										"@type": "Organization",
										name: "MER Tech",
									},
								},
							}
						: {}),
				}}
			/>
			<JsonLd
				data={{
					"@context": "https://schema.org",
					"@type": "BreadcrumbList",
					itemListElement: [
						{
							"@type": "ListItem",
							position: 1,
							name: "Trang chủ",
							item: SITE_URL,
						},
						{
							"@type": "ListItem",
							position: 2,
							name: "MER Tech",
							item: `${SITE_URL}/mer-tech`,
						},
						...(category
							? [
									{
										"@type": "ListItem",
										position: 3,
										name: category.label.vi,
										item: `${SITE_URL}/mer-tech?danh-muc=${category.slug}`,
									},
								]
							: []),
						{
							"@type": "ListItem",
							position: category ? 4 : 3,
							name: product.title,
							item: productUrl,
						},
					],
				}}
			/>
			<TechDetailView
				product={product}
				related={related}
				items={products}
			/>
		</>
	);
}
