import type { Metadata } from "next";
import { TechCompareView } from "../../../components/site/tech-lists";
import { pageMetadata } from "../../../components/site/seo";

// Personal comparison (guest token): noIndex, follow links.
export const metadata: Metadata = pageMetadata({
	title: "So sánh sản phẩm MER Tech | MER",
	description:
		"So sánh tối đa 4 sản phẩm MER Tech theo giá hiện tại, thông số, phiên bản và đánh giá thật từ khách đã mua.",
	path: "/mer-tech/so-sanh",
	section: "MER Tech",
	image: "/images/mer-wide-img-electronics.svg",
	imageAlt: "So sánh sản phẩm MER Tech",
	noIndex: true,
});

export default function MerTechComparePage() {
	return <TechCompareView />;
}
