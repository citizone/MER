import type { Metadata } from "next";
import { TechCartView } from "../../../components/site/tech-cart";
import { pageMetadata } from "../../../components/site/seo";

// The cart is personal, localStorage-backed state: keep it out of
// search indexes (noIndex) while still following its links.
export const metadata: Metadata = pageMetadata({
	title: "Giỏ hàng MER Tech | MER",
	description:
		"Giỏ hàng MER Tech: kiểm tra linh kiện, laptop, PC, điện thoại và máy tính bảng bạn đã chọn, chỉnh số lượng và chuyển sang thanh toán. MER xác nhận hàng và phí giao trước khi bạn trả tiền.",
	path: "/mer-tech/gio-hang",
	section: "MER Tech",
	image: "/images/mer-wide-img-electronics.svg",
	imageAlt: "Giỏ hàng MER Tech",
	noIndex: true,
});

export default function MerTechCartPage() {
	return <TechCartView />;
}
