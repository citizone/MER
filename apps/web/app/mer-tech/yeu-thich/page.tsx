import type { Metadata } from "next";
import { TechWishlistView } from "../../../components/site/tech-lists";
import { pageMetadata } from "../../../components/site/seo";

// Personal saved list (guest token): noIndex, follow links.
export const metadata: Metadata = pageMetadata({
	title: "Sản phẩm đã lưu MER Tech | MER",
	description:
		"Danh sách sản phẩm MER Tech bạn đã lưu: giá và tình trạng hàng cập nhật theo hệ thống, chuyển nhanh vào giỏ khi sẵn sàng mua.",
	path: "/mer-tech/yeu-thich",
	section: "MER Tech",
	image: "/images/mer-wide-img-electronics.svg",
	imageAlt: "Sản phẩm đã lưu MER Tech",
	noIndex: true,
});

export default function MerTechWishlistPage() {
	return <TechWishlistView />;
}
