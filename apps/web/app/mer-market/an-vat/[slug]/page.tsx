import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchMerPlatformContent } from "../../../../components/site/mer-platform";
import { FoodDetailView } from "../../../../components/site/pillars";
import {
	FOOD_CATEGORIES,
	categoryOf,
	findPillarItem,
	foodItems,
	itemCover,
	selectPillarItems,
	slicePillarItemsForDetail,
	slicePillarItemsForList,
} from "../../../../components/site/pillars-data";
import {
	SITE_URL,
	pageMetadata,
	schemaImageUrl,
} from "../../../../components/site/seo";
import { JsonLd } from "../../../../components/site/jsonld";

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

const FALLBACK_IMAGE = "/images/mer-wide-img-cafe-fnb.svg";

async function loadItem(slug: string) {
	const content = await fetchMerPlatformContent();
	const items = foodItems(content);
	return { items, item: findPillarItem(items, slug, "vi") };
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const { item } = await loadItem(slug);
	if (!item) return { robots: { index: false, follow: true } };
	const category = categoryOf(FOOD_CATEGORIES, item.category);
	return pageMetadata({
		title: `${item.title} — MER Ăn Vặt`,
		description:
			item.summary ||
			`${item.title} đang nhận đặt tại MER Ăn Vặt${category ? `, danh mục ${category.label.vi}` : ""}. Xem giá, đơn vị và đặt món giao tận nơi với MER Market.`,
		path: `/mer-market/an-vat/${item.slug}`,
		section: category?.label.vi ?? "MER Ăn Vặt",
		image: itemCover(item, FOOD_CATEGORIES, FALLBACK_IMAGE),
		imageAlt: item.title,
		tags: item.tags,
	});
}

export default async function MerAnVatItemPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const { items, item } = await loadItem(slug);
	if (!item) notFound();
	const category = categoryOf(FOOD_CATEGORIES, item.category);
	const cover = itemCover(item, FOOD_CATEGORIES, FALLBACK_IMAGE);
	const related = selectPillarItems(items, "vi")
		.filter(
			(entry) =>
				entry.slug !== item.slug && entry.category === item.category,
		)
		.slice(0, 6);
	return (
		<>
			{item.priceVnd ? (
				<JsonLd
					data={{
						"@context": "https://schema.org",
						"@type": "Product",
						name: item.title,
						description: item.summary || item.title,
						url: `${SITE_URL}/mer-market/an-vat/${item.slug}`,
						image: schemaImageUrl(item.title, cover, "MER Ăn Vặt"),
						...(category ? { category: category.label.vi } : {}),
						offers: {
							"@type": "Offer",
							url: `${SITE_URL}/mer-market/an-vat/${item.slug}`,
							priceCurrency: "VND",
							price: item.priceVnd,
							...(item.available === true
								? { availability: "https://schema.org/InStock" }
								: item.available === false
									? {
											availability:
												"https://schema.org/OutOfStock",
										}
									: {}),
							seller: {
								"@type": "Organization",
								name: "MER Ăn Vặt",
							},
						},
					}}
				/>
			) : null}
			<FoodDetailView
				item={item}
				related={slicePillarItemsForList(related)}
				items={slicePillarItemsForDetail(items, item.slug)}
			/>
		</>
	);
}
