import type { Metadata } from "next";
import { OrderTrackPageView } from "../../../components/site/tech-track";
import { pageMetadata } from "../../../components/site/seo";

// Order lookup needs code + phone: noIndex, follow links.
export const metadata: Metadata = pageMetadata({
	title: "Tra cứu đơn hàng MER Tech | MER",
	description:
		"Tra cứu trạng thái đơn hàng MER Tech bằng mã đơn và số điện thoại đặt hàng: trạng thái, vận đơn và tổng tiền.",
	path: "/mer-tech/tra-cuu-don",
	section: "MER Tech",
	image: "/images/mer-wide-img-electronics.svg",
	imageAlt: "Tra cứu đơn hàng MER Tech",
	noIndex: true,
});

export default function MerTechTrackPage() {
	return <OrderTrackPageView />;
}
