import type { Metadata } from "next";
import { TechView } from "../../components/site/pillars";
import {
	TECH_CATEGORIES,
	slicePillarItemsForList,
} from "../../components/site/pillars-data";
import { pageMetadata } from "../../components/site/seo";
import { fetchCatalogProducts } from "../../components/site/storefront-api";
import { JsonLd, collectionJsonLd } from "../../components/site/jsonld";

const TITLE = "MER Tech — Linh kiện, laptop, PC, điện thoại | MER";
const DESCRIPTION =
	"MER Tech bán linh kiện, laptop, PC, máy bàn, điện thoại và máy tính bảng tại Sài Gòn: tư vấn đúng cấu hình, giá và tình trạng rõ ràng, build PC, nâng cấp, sửa chữa.";

export const metadata: Metadata = pageMetadata({
	title: TITLE,
	description: DESCRIPTION,
	path: "/mer-tech",
	section: "MER Tech",
	image: "/images/mer-wide-img-electronics.svg",
	imageAlt: "MER Tech — linh kiện, laptop, PC và thiết bị số",
});

// ISR: ?danh-muc is read client-side (useCategoryFilter), so the
// page stays cacheable instead of dynamic no-store per request.
export const revalidate = 60;

export default async function MerTechPage() {
	// CATALOG-FIX-2012: catalog only — legacy CMS tech-products are
	// migrated into the catalog server-side; an empty catalog shows
	// the honest empty state, never stale CMS rows.
	const products = (await fetchCatalogProducts()) ?? [];
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: TITLE,
					description: DESCRIPTION,
					path: "/mer-tech",
					items: TECH_CATEGORIES.map((item) => ({
						name: item.label.vi,
						path: `/mer-tech?danh-muc=${item.slug}`,
					})),
				})}
			/>
			<TechView
				products={slicePillarItemsForList(products)}
			/>
		</>
	);
}
