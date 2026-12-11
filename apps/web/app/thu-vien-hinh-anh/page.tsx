import type { Metadata } from "next";
import { GalleryView } from "../../components/site/gallery-view";
import { GALLERY_ITEMS } from "../../components/site/gallery";
import { JsonLd } from "../../components/site/jsonld";
import { pageMetadata, SITE_URL } from "../../components/site/seo";

export const metadata: Metadata = pageMetadata({
	title: "Thư viện hình ảnh MER — Minh họa nỗi đau doanh nghiệp & giải pháp ERP",
	description:
		"Thư viện hình minh họa do MER tự sáng tạo về CRM, ERP, kho, nhân sự, bảo mật và tăng trưởng, kèm đường dẫn tới module và giải pháp xử lý từng vấn đề.",
	path: "/thu-vien-hinh-anh",
	image: "/images/mer-pain-erp-command.svg",
	imageAlt: "Minh họa dashboard ERP điều hành doanh nghiệp của MER Platform",
});

/**
 * ImageGallery structured data listing every original MER artwork on
 * the page. The BreadcrumbList JSON-LD is emitted by the Breadcrumb
 * component inside GalleryView, matching the other inner pages.
 */
const imageGalleryJsonLd = {
	"@context": "https://schema.org",
	"@type": "ImageGallery",
	name: "Thư viện hình ảnh MER Platform",
	description:
		"Hình minh họa gốc do đội MER sáng tạo về các nỗi đau quản trị doanh nghiệp và giải pháp ERP, CRM, bán hàng đa kênh, bảo mật dữ liệu.",
	url: `${SITE_URL}/thu-vien-hinh-anh`,
	inLanguage: ["vi", "en"],
	author: { "@type": "Organization", name: "MER Platform", url: SITE_URL },
	numberOfItems: GALLERY_ITEMS.length,
	associatedMedia: GALLERY_ITEMS.map((item) => ({
		"@type": "ImageObject",
		name: item.title.vi,
		description: item.caption.vi,
		contentUrl: `${SITE_URL}${item.src}`,
		width: 800,
		height: 600,
		creator: { "@type": "Organization", name: "MER Platform" },
	})),
};

export default function GalleryPage() {
	return (
		<>
			<JsonLd data={imageGalleryJsonLd} />
			<GalleryView />
		</>
	);
}
