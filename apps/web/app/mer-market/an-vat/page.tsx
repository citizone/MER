import type { Metadata } from "next";
import { fetchMerPlatformContent } from "../../../components/site/mer-platform";
import { FoodView } from "../../../components/site/pillars";
import {
	FOOD_CATEGORIES,
	foodItems,
} from "../../../components/site/pillars-data";
import { pageMetadata } from "../../../components/site/seo";
import { JsonLd, collectionJsonLd } from "../../../components/site/jsonld";

const TITLE = "MER Ăn Vặt — Đồ ăn vặt, hải sản, đặc sản | MER Market";
const DESCRIPTION =
	"MER Ăn Vặt nhận đặt đồ ăn vặt, đồ ăn nhà làm, hải sản rõ nguồn gốc, đặc sản vùng miền và đồ uống giao tận nơi; MER xác nhận món, tổng tiền và giờ giao trước khi chuẩn bị.";

export const metadata: Metadata = pageMetadata({
	title: TITLE,
	description: DESCRIPTION,
	path: "/mer-market/an-vat",
	section: "MER Ăn Vặt",
	image: "/images/mer-wide-img-cafe-fnb.svg",
	imageAlt: "MER Ăn Vặt — đồ ăn vặt, hải sản và đặc sản",
});

export default async function MerAnVatPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	const category = params["danh-muc"];
	const content = await fetchMerPlatformContent();
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: TITLE,
					description: DESCRIPTION,
					path: "/mer-market/an-vat",
					items: FOOD_CATEGORIES.map((item) => ({
						name: item.label.vi,
						path: `/mer-market/an-vat?danh-muc=${item.slug}`,
					})),
				})}
			/>
			<FoodView
				items={foodItems(content)}
				initialCategory={
					typeof category === "string" ? category : undefined
				}
			/>
		</>
	);
}
