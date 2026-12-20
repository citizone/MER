import type { Metadata } from "next";
import { fetchMerPlatformContent } from "../../components/site/mer-platform";
import { TechView } from "../../components/site/pillars";
import {
	TECH_CATEGORIES,
	techProducts,
} from "../../components/site/pillars-data";
import { pageMetadata } from "../../components/site/seo";
import {
	fetchCatalogProducts,
	mergeTechProducts,
} from "../../components/site/storefront-api";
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

export default async function MerTechPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	const category = params["danh-muc"];
	// No locale filter: the view resolves vi/en client-side, so both
	// languages of every published product arrive in one payload.
	const [content, catalog] = await Promise.all([
		fetchMerPlatformContent(),
		fetchCatalogProducts(),
	]);
	// Live catalog (price/stock/variants) wins by slug; CMS items are
	// the fallback when the catalog API is empty or unreachable.
	const products = mergeTechProducts(techProducts(content), catalog);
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
				products={products}
				initialCategory={
					typeof category === "string" ? category : undefined
				}
			/>
		</>
	);
}
