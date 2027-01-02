import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchMerPlatformContent } from "../../../../components/site/mer-platform";
import { ListingDetailView } from "../../../../components/site/pillars";
import {
	CLASSIFIED_CATEGORIES,
	categoryOf,
	classifiedListings,
	findPillarItem,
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
import {
	fetchClassifiedListing,
	fetchClassifiedListings,
	mergeClassifiedListings,
} from "../../../../components/site/storefront-api";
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

const FALLBACK_IMAGE = "/images/mer-wide-img-classifieds.svg";

async function loadListing(slug: string) {
	const [content, backend, detail] = await Promise.all([
		fetchMerPlatformContent(),
		fetchClassifiedListings(),
		fetchClassifiedListing(slug),
	]);
	const merged = mergeClassifiedListings(
		classifiedListings(content),
		backend,
	);
	const listings = detail
		? [detail, ...merged.filter((item) => item.slug !== detail.slug)]
		: merged;
	return {
		listings,
		listing: detail ?? findPillarItem(listings, slug, "vi"),
	};
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const { listing } = await loadListing(slug);
	if (!listing) return { robots: { index: false, follow: true } };
	const category = categoryOf(CLASSIFIED_CATEGORIES, listing.category);
	return pageMetadata({
		title: `${listing.title} — MER Rao Vặt`,
		description:
			listing.summary ||
			`${listing.title} đang đăng tại MER Rao Vặt${listing.area ? `, khu vực ${listing.area}` : ""}. Tin đã được MER kiểm tra; liên hệ người bán, gặp xem hàng rồi mới thanh toán.`,
		path: `/mer-market/rao-vat/${listing.slug}`,
		section: category?.label.vi ?? "MER Rao Vặt",
		image: itemCover(listing, CLASSIFIED_CATEGORIES, FALLBACK_IMAGE),
		imageAlt: listing.title,
		tags: listing.tags,
	});
}

export default async function MerRaoVatListingPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const { listings, listing } = await loadListing(slug);
	if (!listing) notFound();
	const category = categoryOf(CLASSIFIED_CATEGORIES, listing.category);
	const cover = itemCover(listing, CLASSIFIED_CATEGORIES, FALLBACK_IMAGE);
	const related = selectPillarItems(listings, "vi")
		.filter(
			(item) =>
				item.slug !== listing.slug &&
				item.category === listing.category,
		)
		.slice(0, 6);
	return (
		<>
			{listing.priceVnd ? (
				<JsonLd
					data={{
						"@context": "https://schema.org",
						"@type": "Product",
						name: listing.title,
						description: listing.summary || listing.title,
						url: `${SITE_URL}/mer-market/rao-vat/${listing.slug}`,
						image: schemaImageUrl(listing.title, cover, "MER Rao Vặt"),
						...(category ? { category: category.label.vi } : {}),
						offers: {
							"@type": "Offer",
							url: `${SITE_URL}/mer-market/rao-vat/${listing.slug}`,
							priceCurrency: "VND",
							price: listing.priceVnd,
							availability: "https://schema.org/InStock",
						...(listing.expiresAt
							? {
									validThrough: new Date(
										listing.expiresAt,
									).toISOString(),
								}
							: {}),
						},
					}}
				/>
			) : null}
			<ListingDetailView
				listing={listing}
				related={slicePillarItemsForList(related)}
				items={slicePillarItemsForDetail(listings, listing.slug)}
			/>
		</>
	);
}
