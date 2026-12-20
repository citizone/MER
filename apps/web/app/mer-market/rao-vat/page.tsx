import type { Metadata } from "next";
import { fetchMerPlatformContent } from "../../../components/site/mer-platform";
import { ClassifiedView } from "../../../components/site/pillars";
import {
	CLASSIFIED_CATEGORIES,
	classifiedListings,
} from "../../../components/site/pillars-data";
import { pageMetadata } from "../../../components/site/seo";
import {
	fetchClassifiedListings,
	mergeClassifiedListings,
} from "../../../components/site/storefront-api";
import { JsonLd, collectionJsonLd } from "../../../components/site/jsonld";

const TITLE = "MER Rao Vặt — Đăng tin mua bán quanh bạn | MER Market";
const DESCRIPTION =
	"MER Rao Vặt là nơi đăng tin mua bán điện tử, xe cộ, nhà đất, đồ gia dụng, thời trang, việc làm và dịch vụ; đăng tin miễn phí, mọi tin được MER duyệt trước khi hiển thị.";

export const metadata: Metadata = pageMetadata({
	title: TITLE,
	description: DESCRIPTION,
	path: "/mer-market/rao-vat",
	section: "MER Rao Vặt",
	image: "/images/mer-wide-img-classifieds.svg",
	imageAlt: "MER Rao Vặt — đăng tin mua bán quanh bạn",
});

export default async function MerRaoVatPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	const category = params["danh-muc"];
	const [content, backend] = await Promise.all([
		fetchMerPlatformContent(),
		fetchClassifiedListings(),
	]);
	// Approved classifieds listings win by slug; CMS items remain the
	// fallback when the backend board is empty or unreachable.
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
					path: "/mer-market/rao-vat",
					items: CLASSIFIED_CATEGORIES.map((item) => ({
						name: item.label.vi,
						path: `/mer-market/rao-vat?danh-muc=${item.slug}`,
					})),
				})}
			/>
			<ClassifiedView
				listings={listings}
				initialCategory={
					typeof category === "string" ? category : undefined
				}
			/>
		</>
	);
}
