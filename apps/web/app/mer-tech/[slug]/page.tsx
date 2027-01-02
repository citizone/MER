import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TechDetailView } from "../../../components/site/pillars";
import {
	TECH_CATEGORIES,
	categoryOf,
	findPillarItem,
	itemCover,
	selectPillarItems,
	slicePillarItemsForDetail,
	slicePillarItemsForList,
} from "../../../components/site/pillars-data";
import {
	SITE_URL,
	pageMetadata,
	schemaImageUrl,
} from "../../../components/site/seo";
import {
	fetchCatalogProduct,
	fetchCatalogProducts,
} from "../../../components/site/storefront-api";
import { JsonLd } from "../../../components/site/jsonld";

// ISR 60s: public detail/list data already revalidates at 60s in
// the storefront fetch layer; keep the HTML cacheable too.
export const revalidate = 60;

// No slugs are known at build time (real listings/products arrive
// from the admin); generate each detail page on first request and
// serve it from the ISR cache for 60s instead of rendering every
// hit against the API.
export function generateStaticParams() {
	return [];
}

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
	// CATALOG-FIX-2012: permalink /mer-tech/{slug} resolves against
	// the catalog only (legacy CMS rows were migrated into it).
	const [catalog, detail] = await Promise.all([
		fetchCatalogProducts(),
		fetchCatalogProduct(slug),
	]);
	const list = catalog ?? [];
	const products = detail
		? [detail, ...list.filter((item) => item.slug !== detail.slug)]
		: list;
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
	const metadata = pageMetadata({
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
	return product.seoIndex === false
		? { ...metadata, robots: { index: false, follow: true } }
		: metadata;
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
	const pool = selectPillarItems(products, "vi").filter(
		(item) => item.slug !== product.slug,
	);
	const linkedSlugs = [
		...(product.relatedSlugs ?? []),
		...(product.upSellSlugs ?? []),
		...(product.crossSellSlugs ?? []),
	];
	const linked = linkedSlugs
		.map((linkedSlug) => pool.find((item) => item.slug === linkedSlug))
		.filter((item) => item !== undefined);
	const related = [
		...linked,
		...pool.filter(
			(item) =>
				item.category === product.category &&
				!linked.some((row) => row.slug === item.slug),
		),
	].slice(0, 6);
	const productUrl = `${SITE_URL}/mer-tech/${product.slug}`;
	const imageUrl = schemaImageUrl(product.title, cover, "MER Tech");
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
				related={slicePillarItemsForList(related)}
				items={slicePillarItemsForDetail(products, product.slug)}
			/>
		</>
	);
}
