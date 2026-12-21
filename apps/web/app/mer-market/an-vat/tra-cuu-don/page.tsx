import type { Metadata } from "next";
import { FoodTrackPageView } from "../../../../components/site/food-track";
import { pageMetadata } from "../../../../components/site/seo";

// Order lookup needs code + phone: noIndex, follow links.
export const metadata: Metadata = pageMetadata({
	title: "Tra cứu đơn món MER Ăn Vặt | MER Market",
	description:
		"Tra cứu trạng thái bếp của đơn MER Ăn Vặt bằng mã đơn và số điện thoại đặt hàng: chờ xác nhận, đang chuẩn bị, đang giao, đã giao xong.",
	path: "/mer-market/an-vat/tra-cuu-don",
	section: "MER Ăn Vặt",
	image: "/images/mer-wide-img-cafe-fnb.svg",
	imageAlt: "Tra cứu đơn món MER Ăn Vặt",
	noIndex: true,
});

export default function MerFoodTrackPage() {
	return <FoodTrackPageView />;
}
