import type { Metadata } from "next";
import { fetchMerPlatformContent } from "../../components/site/mer-platform";
import { MarketView } from "../../components/site/pillars";
import {
	classifiedListings,
	foodItems,
	slicePillarItemsForList,
} from "../../components/site/pillars-data";
import {
	fetchClassifiedListings,
	mergeClassifiedListings,
} from "../../components/site/storefront-api";
import { pageMetadata } from "../../components/site/seo";
import { JsonLd, collectionJsonLd } from "../../components/site/jsonld";

// ISR 60s: public detail/list data already revalidates at 60s in
// the storefront fetch layer; keep the HTML cacheable too.
export const revalidate = 60;

const TITLE = "MER Market — Chợ online ăn vặt & rao vặt | MER";
const DESCRIPTION =
	"MER Market là chợ online của MER: MER Ăn Vặt giao đồ ăn, hải sản, đặc sản tận nơi; MER Rao Vặt đăng tin mua bán quanh bạn, mọi tin được duyệt trước khi hiển thị.";

export const metadata: Metadata = pageMetadata({
	title: TITLE,
	description: DESCRIPTION,
	path: "/mer-market",
	section: "MER Market",
	image: "/images/mer-wide-img-classifieds.svg",
	imageAlt: "MER Market — chợ online ăn vặt và rao vặt",
});

export default async function MerMarketPage() {
	// Same classifieds source as /mer-market/rao-vat (approved
	// backend listings merged over CMS), so the Market home can
	// never disagree with the board about what is published.
	const [content, backend] = await Promise.all([
		fetchMerPlatformContent(),
		fetchClassifiedListings(),
	]);
	const listings = mergeClassifiedListings(
		classifiedListings(content),
		backend,
	);
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: TITLE,
					description: DESCRIPTION,
					path: "/mer-market",
					items: [
						{ name: "MER Ăn Vặt", path: "/mer-market/an-vat" },
						{ name: "MER Rao Vặt", path: "/mer-market/rao-vat" },
					],
				})}
			/>
			<MarketView
				food={slicePillarItemsForList(foodItems(content))}
				listings={slicePillarItemsForList(listings)}
			/>
		</>
	);
}
