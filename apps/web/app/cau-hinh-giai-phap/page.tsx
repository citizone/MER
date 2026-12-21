import type { Metadata } from "next";
import { SolutionComposerView } from "../../components/site/solution-composer";
import { pageMetadata } from "../../components/site/seo";
import {
	JsonLd,
	breadcrumbJsonLd,
	webPageJsonLd,
} from "../../components/site/jsonld";

const TITLE = "Cấu hình giải pháp MER Platform theo ngành & quy mô | MER";
const DESCRIPTION =
	"Tự cấu hình hệ thống MER Platform: chọn ngành, quy mô chi nhánh và module cần dùng để nhận cấu hình thật, gói đề xuất và lộ trình triển khai. Giá chốt sau khảo sát phạm vi, không báo giá ảo.";

export const metadata: Metadata = pageMetadata({
	title: TITLE,
	description: DESCRIPTION,
	path: "/cau-hinh-giai-phap",
	section: "MER Platform",
	image: "/images/mer-wide-img-erp-dashboard.svg",
	imageAlt: "Cấu hình giải pháp MER Platform theo ngành và quy mô",
});

export default function SolutionComposerPage() {
	return (
		<>
			<JsonLd
				data={webPageJsonLd({
					type: "WebPage",
					name: TITLE,
					description: DESCRIPTION,
					path: "/cau-hinh-giai-phap",
				})}
			/>
			<JsonLd
				data={breadcrumbJsonLd([
					{ href: "/", label: "Trang chủ" },
					{ href: "/bang-gia", label: "Bảng giá" },
					{
						href: "/cau-hinh-giai-phap",
						label: "Cấu hình giải pháp",
					},
				])}
			/>
			<SolutionComposerView />
		</>
	);
}
