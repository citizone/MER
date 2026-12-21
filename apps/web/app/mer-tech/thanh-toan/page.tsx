import type { Metadata } from "next";
import { TechCheckoutView } from "../../../components/site/tech-cart";
import { pageMetadata } from "../../../components/site/seo";

// Checkout carries personal order details: keep it out of search
// indexes (noIndex) while still following its links.
export const metadata: Metadata = pageMetadata({
	title: "Thanh toán MER Tech | MER",
	description:
		"Thanh toán đơn MER Tech: điền thông tin nhận hàng, chọn COD, chuyển khoản hoặc chốt qua Zalo. MER liên hệ xác nhận hàng, phí giao và tổng tiền trước khi bạn thanh toán.",
	path: "/mer-tech/thanh-toan",
	section: "MER Tech",
	image: "/images/mer-wide-img-electronics.svg",
	imageAlt: "Thanh toán MER Tech",
	noIndex: true,
});

export default function MerTechCheckoutPage() {
	return <TechCheckoutView />;
}
