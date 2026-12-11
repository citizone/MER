// Hệ chủ đề (tags) song ngữ cho toàn site MER Platform.
// Tag gắn cho module, ngành nghề, ví dụ, bài viết, hướng dẫn và chính
// sách; dùng để lọc tại trang danh sách và sinh trang /tags/[slug].
import { ARTICLES, type Localized } from "./content";

export interface SiteTag {
	slug: string;
	name: Localized;
	description: Localized;
}

const tag = (
	slug: string,
	vi: string,
	en: string,
	descVi: string,
	descEn: string,
): SiteTag => ({
	slug,
	name: { vi, en },
	description: { vi: descVi, en: descEn },
});

export const TAGS: SiteTag[] = [
	tag("pos-ban-hang", "POS & bán hàng", "POS & sales", "Bán tại quầy, hóa đơn và quy trình thu ngân.", "Counter sales, invoices and checkout workflows."),
	tag("kho-ton-kho", "Kho & tồn kho", "Inventory & stock", "Nhập, xuất, kiểm kê, chuyển kho và cảnh báo tồn.", "Receiving, issuing, counts, transfers and stock alerts."),
	tag("thanh-toan-qr", "Thanh toán & QR", "Payments & QR", "Ví điện tử, QR ngân hàng, COD và đối soát.", "E-wallets, bank QR, COD and reconciliation."),
	tag("khach-hang-crm", "Khách hàng & CRM", "Customers & CRM", "Hồ sơ khách, thành viên, tích điểm và chăm sóc.", "Customer profiles, membership, loyalty and care."),
	tag("ke-toan-cong-no", "Kế toán & công nợ", "Accounting & receivables", "Sổ sách, thu chi, công nợ và hóa đơn.", "Books, cash flow, receivables and invoicing."),
	tag("bao-cao", "Báo cáo", "Reporting", "Doanh thu, lãi lỗ và chỉ số vận hành.", "Revenue, profit and operating metrics."),
	tag("website-figma", "Website & Figma", "Website & Figma", "Frontend riêng theo Figma, CMS và SEO.", "Bespoke Figma frontends, CMS and SEO."),
	tag("nen-tang-core", "Nền tảng CORE", "CORE platform", "Lõi bắt buộc, module, extension và API.", "Mandatory core, modules, extensions and API."),
	tag("bao-hanh-ho-tro", "Bảo hành & hỗ trợ", "Warranty & support", "Bảo hành, bảo trì dài hạn và hỗ trợ kỹ thuật.", "Warranty, long-term maintenance and technical support."),
	tag("dat-lich", "Đặt lịch", "Booking", "Đặt bàn, đặt lịch dịch vụ và nhắc hẹn.", "Reservations, service booking and reminders."),
	tag("da-kenh", "Bán đa kênh", "Omnichannel", "Tại quầy, online, sàn, mạng xã hội và livestream.", "In store, online, marketplaces, social and livestream."),
	tag("nhan-su-phan-quyen", "Nhân sự & phân quyền", "Staff & permissions", "Nhân viên, ca làm, lương và quyền theo vai trò.", "Staff, shifts, payroll and role permissions."),
	tag("nha-thuoc", "Nhà thuốc", "Pharmacy", "Lô, hạn dùng và tư vấn tại nhà thuốc.", "Batches, expiry dates and pharmacy advice."),
	tag("thoi-trang", "Thời trang", "Fashion", "Size, màu, mùa vụ và boutique.", "Sizes, colours, seasons and boutiques."),
	tag("dien-may", "Điện máy", "Electronics", "Seri, IMEI, bảo hành và trả góp.", "Serials, IMEI, warranty and instalments."),
	tag("xay-dung", "Xây dựng", "Construction", "Vật liệu, công trình và công nợ nhà thầu.", "Materials, job sites and contractor credit."),
	tag("gara", "Gara", "Garage", "Lịch bảo dưỡng, phụ tùng và lịch sử xe.", "Maintenance schedules, parts and vehicle history."),
	tag("me-va-be", "Mẹ và bé", "Mother & baby", "Size, độ tuổi và chăm sóc theo giai đoạn.", "Sizes, age stages and stage-based care."),
	tag("salon-spa", "Salon & spa", "Salon & spa", "Kỹ thuật viên, gói liệu trình và nhắc hẹn.", "Technicians, treatment packages and reminders."),
	tag("bat-dong-san", "Bất động sản", "Real estate", "Dự án, căn hộ và khách tiềm năng.", "Projects, units and leads."),
	tag("tin-tuc", "Tin tức", "News", "Tòa soạn, chuyên mục và xuất bản.", "Newsrooms, sections and publishing."),
	tag("rao-vat", "Rao vặt", "Classifieds", "Tin đăng, kiểm duyệt và gói nổi bật.", "Listings, moderation and featured plans."),
	tag("fnb", "F&B", "F&B", "Nhà hàng, cafe, bếp và gọi món.", "Restaurants, cafés, kitchens and ordering."),
	tag("my-pham", "Mỹ phẩm", "Beauty", "Làm đẹp, biến thể và khách thân thiết.", "Beauty, variants and loyal customers."),
	tag("bao-mat-du-lieu", "Bảo mật dữ liệu", "Data security", "Bảo mật, sao lưu và quyền với dữ liệu.", "Security, backups and data rights."),
	tag("noi-lo-khach-hang", "Nỗi lo khách hàng", "Customer pain points", "Khó khăn thật của doanh nghiệp và cách giải quyết dứt điểm.", "Real business pain points and how to solve them for good."),
	tag("xu-huong-2026-2027", "Xu hướng 2026–2027", "2026–2027 trends", "Xu hướng CRM, ERP, AI và vận hành những năm tới.", "CRM, ERP, AI and operations trends for the coming years."),
	tag("crm-erp", "CRM & ERP", "CRM & ERP", "Quản trị khách hàng và nguồn lực doanh nghiệp trên một lõi.", "Customer and enterprise resource management on one core."),
	tag("quan-tri-noi-bo", "Quản trị nội bộ", "Internal management", "Phân quyền, phê duyệt, audit và điều hành nội bộ.", "Permissions, approvals, audit and internal operations."),
	tag("kiem-soat-van-hanh", "Kiểm soát vận hành", "Operations control", "Dashboard, cảnh báo và kiểm soát mọi thứ theo thời gian thực.", "Dashboards, alerts and real-time control of everything."),
	tag("hieu-suat-nhan-vien", "Hiệu suất nhân viên", "Staff performance", "KPI, OKR và đánh giá chất lượng bằng dữ liệu thật.", "KPIs, OKRs and quality reviews from real data."),
	tag("tiet-kiem-chi-phi", "Tiết kiệm chi phí", "Cost saving", "Tổng chi phí sở hữu và hiệu quả đầu tư dài hạn.", "Total cost of ownership and long-term investment efficiency."),
	tag("tranh-bay-gia-re", "Tránh bẫy giá rẻ", "Avoiding the cheap trap", "Chọn team dev và tránh hệ quả dài hạn của rẻ sai chỗ.", "Choosing a dev team and avoiding long-term cheap-trap fallout."),
	tag("song-ngu", "Song ngữ", "Bilingual", "Tiếng Việt, English và tìm kiếm không dấu.", "Vietnamese, English and accent-free search."),
];

export const tagBySlug = (slug: string) => TAGS.find((t) => t.slug === slug);

const PRODUCT_TAGS: Record<string, string[]> = {
	"pos-sales": ["pos-ban-hang", "da-kenh"],
	"catalog-inventory": ["kho-ton-kho", "pos-ban-hang"],
	"advanced-warehouse": ["kho-ton-kho"],
	"catalog": ["website-figma", "da-kenh"],
	"product-pim": ["kho-ton-kho", "website-figma"],
	"customer-crm": ["khach-hang-crm"],
	"customer-self-service": ["khach-hang-crm", "dat-lich"],
	"purchasing": ["kho-ton-kho", "ke-toan-cong-no"],
	"accounting": ["ke-toan-cong-no", "bao-cao"],
	"finance-receivables": ["ke-toan-cong-no", "bao-cao"],
	"reporting-alerts": ["bao-cao"],
	"bi-budgeting": ["bao-cao", "ke-toan-cong-no"],
	"executive-workspace": ["bao-cao"],
	"payment-gateways": ["thanh-toan-qr"],
	"wallet-payments": ["thanh-toan-qr"],
	"bank-qr-payments": ["thanh-toan-qr"],
	"delivery-cod": ["da-kenh", "thanh-toan-qr"],
	"logistics-fulfilment": ["kho-ton-kho", "da-kenh"],
	"omnichannel": ["da-kenh", "pos-ban-hang"],
	"social-live-commerce": ["da-kenh", "my-pham"],
	"marketing-automation": ["khach-hang-crm", "da-kenh"],
	"growth-ai": ["bao-cao", "khach-hang-crm"],
	"ai-copilot": ["nen-tang-core", "bao-cao"],
	"hrm-payroll": ["nhan-su-phan-quyen"],
	"user-accounts": ["nhan-su-phan-quyen", "bao-mat-du-lieu"],
	"platform-core": ["nen-tang-core"],
	"platform-admin": ["nen-tang-core", "nhan-su-phan-quyen"],
	"industry-packs": ["nen-tang-core"],
	"website-packs": ["website-figma", "nen-tang-core"],
	"site-builder": ["website-figma"],
	"site-operations": ["website-figma", "bao-hanh-ho-tro"],
	"headless-api": ["nen-tang-core", "website-figma"],
	"extension-sdk": ["nen-tang-core"],
	"customization-engine": ["nen-tang-core", "website-figma"],
	"content-cms": ["tin-tuc", "website-figma"],
	"media-publishing": ["tin-tuc", "website-figma"],
	"platform-seo": ["website-figma", "tin-tuc"],
	"product-seo": ["website-figma", "da-kenh"],
	"classifieds": ["rao-vat", "da-kenh"],
	"real-estate": ["bat-dong-san", "khach-hang-crm"],
	"fnb-kitchen": ["fnb", "kho-ton-kho"],
	"services-booking": ["dat-lich", "salon-spa"],
	"support-warranty": ["bao-hanh-ho-tro", "dien-may"],
	"trade-in": ["dien-may", "pos-ban-hang"],
	"b2b-sales": ["ke-toan-cong-no", "xay-dung"],
	"supplier-portal": ["kho-ton-kho", "ke-toan-cong-no"],
	"integrations-invoicing": ["ke-toan-cong-no", "thanh-toan-qr"],
	"notifications": ["khach-hang-crm", "dat-lich"],
	"documents-approvals": ["ke-toan-cong-no", "nhan-su-phan-quyen"],
	"multi-company": ["ke-toan-cong-no", "bao-cao"],
	"assets-maintenance": ["gara", "bao-hanh-ho-tro"],
	"projects-tasks": ["xay-dung", "bao-cao"],
	"manufacturing-quality": ["kho-ton-kho", "bao-cao"],
	"strategy-okr": ["bao-cao", "nhan-su-phan-quyen"],
	"automation-api": ["nen-tang-core"],
	"architecture-operations": ["nen-tang-core", "bao-mat-du-lieu"],
	"audit-activity": ["bao-mat-du-lieu", "nhan-su-phan-quyen"],
	"performance": ["nen-tang-core", "website-figma"],
	"release-progress": ["bao-hanh-ho-tro", "nen-tang-core"],
};

const CATEGORY_TAGS: Record<string, string[]> = {
	"ban-le-erp": ["pos-ban-hang", "kho-ton-kho", "bao-cao"],
	"thuong-mai-dien-tu": ["da-kenh", "thanh-toan-qr", "website-figma"],
	"tin-tuc-noi-dung": ["tin-tuc", "website-figma", "song-ngu"],
	"bat-dong-san": ["bat-dong-san", "khach-hang-crm"],
	"dang-tin-rao-vat": ["rao-vat", "da-kenh"],
	"my-pham-lam-dep": ["my-pham", "khach-hang-crm", "da-kenh"],
	"fnb-dich-vu": ["fnb", "dat-lich", "thanh-toan-qr"],
	"nen-tang-tuy-bien": ["nen-tang-core", "website-figma"],
	"thoi-trang": ["thoi-trang", "pos-ban-hang", "da-kenh"],
	"tap-hoa-sieu-thi-mini": ["pos-ban-hang", "kho-ton-kho"],
	"nha-thuoc": ["nha-thuoc", "kho-ton-kho"],
	"dien-thoai-dien-may": ["dien-may", "bao-hanh-ho-tro", "pos-ban-hang"],
	"vat-lieu-xay-dung": ["xay-dung", "ke-toan-cong-no", "kho-ton-kho"],
	"noi-that-gia-dung": ["website-figma", "da-kenh", "dat-lich"],
	"salon-spa": ["salon-spa", "dat-lich", "khach-hang-crm"],
	"gara-o-to-xe-may": ["gara", "dat-lich", "bao-hanh-ho-tro"],
	"me-va-be": ["me-va-be", "khach-hang-crm", "da-kenh"],
	"sach-van-phong-pham": ["pos-ban-hang", "kho-ton-kho", "da-kenh"],
};

const ARTICLE_TAGS: Record<string, string[]> = {
	"backend-chac-website-nhanh-nghia-la-gi": ["nen-tang-core", "website-figma"],
	"vi-sao-mer-khong-dung-wordpress": ["website-figma", "nen-tang-core"],
	"core-pack-nganh-dung-website-khong-xay-lai-admin": ["nen-tang-core"],
	"tu-figma-den-ngay-ra-mat": ["website-figma"],
	"them-go-module-khong-fork-loi": ["nen-tang-core"],
	"song-ngu-viet-anh-va-tim-kiem-khong-dau": ["song-ngu", "website-figma"],
	"thanh-toan-vi-dien-tu-qr-ngan-hang-doi-soat": ["thanh-toan-qr", "ke-toan-cong-no"],
	"bao-tri-dai-han-va-cap-nhat-mer-platform": ["bao-hanh-ho-tro", "nen-tang-core"],
	"quan-ly-nha-thuoc-lo-han-dung": ["nha-thuoc", "kho-ton-kho"],
	"ban-vat-lieu-xay-dung-cong-no-nha-thau": ["xay-dung", "ke-toan-cong-no"],
	"gara-hen-lich-bao-duong-phu-tung": ["gara", "dat-lich"],
	"me-va-be-giu-khach-theo-do-tuoi": ["me-va-be", "khach-hang-crm"],
	"salon-dat-lich-goi-lieu-trinh": ["salon-spa", "dat-lich"],
	"dien-may-bao-hanh-seri-tra-gop": ["dien-may", "bao-hanh-ho-tro"],
};

const PAIN_CATEGORY_TAGS: Record<string, string[]> = {
	"giai-quyet-noi-lo-khach-hang": ["noi-lo-khach-hang", "khach-hang-crm"],
	"xu-huong-2026-2027": ["xu-huong-2026-2027", "crm-erp"],
	"crm-erp-doanh-nghiep": ["crm-erp", "khach-hang-crm", "bao-cao"],
	"quan-tri-noi-bo-doanh-nghiep": ["quan-tri-noi-bo", "nhan-su-phan-quyen"],
	"kiem-soat-van-hanh": ["kiem-soat-van-hanh", "bao-cao", "kho-ton-kho"],
	"hieu-suat-nhan-vien": ["hieu-suat-nhan-vien", "nhan-su-phan-quyen"],
	"tiet-kiem-chi-phi-hieu-qua": ["tiet-kiem-chi-phi", "ke-toan-cong-no"],
	"chon-team-dev-tranh-bay-gia-re": ["tranh-bay-gia-re", "website-figma"],
	"bao-mat-du-lieu-doanh-nghiep": ["bao-mat-du-lieu", "nhan-su-phan-quyen"],
};

for (const article of ARTICLES) {
	if (!article.tagSlugs && !PAIN_CATEGORY_TAGS[article.categorySlug]) continue;
	const known = new Set(TAGS.map((entry) => entry.slug));
	ARTICLE_TAGS[article.slug] = [
		...new Set([
			...(PAIN_CATEGORY_TAGS[article.categorySlug] ?? []),
			...(article.tagSlugs ?? []).filter((slug) => known.has(slug)),
		]),
	];
}

const GUIDE_CATEGORY_TAGS: Record<string, string[]> = {
	"bat-dau": ["nen-tang-core", "song-ngu"],
	"ban-hang-pos": ["pos-ban-hang"],
	"kho-san-pham": ["kho-ton-kho"],
	"khach-hang-crm": ["khach-hang-crm", "dat-lich"],
	"thanh-toan": ["thanh-toan-qr"],
	"bao-cao": ["bao-cao"],
	"website-noi-dung": ["website-figma", "tin-tuc"],
	"tai-khoan-phan-quyen": ["nhan-su-phan-quyen", "bao-mat-du-lieu"],
};

const PROJECT_TAGS: Record<string, string[]> = {
	"ottima-cheese": ["fnb", "da-kenh", "website-figma"],
	"sofa-company": ["website-figma", "da-kenh"],
	blingerie: ["thoi-trang", "da-kenh", "website-figma"],
	"heart-of-darkness": ["fnb", "da-kenh"],
	"nespresso-vietnam": ["fnb", "da-kenh", "khach-hang-crm"],
	"victoria-healthcare": ["dat-lich", "website-figma"],
	"efi-esbjerg": ["da-kenh", "kho-ton-kho"],
	"dream-shop": ["thoi-trang", "da-kenh"],
	sencibio: ["my-pham", "da-kenh", "website-figma"],
	batdongsan68: ["bat-dong-san", "rao-vat"],
	"trang-sakia": ["salon-spa", "dat-lich", "website-figma"],
	wifiprovn: ["dien-may", "da-kenh"],
	"mer-erp-platform": ["nen-tang-core", "pos-ban-hang", "da-kenh", "song-ngu"],
	"noi-that-tam-dan": ["website-figma", "da-kenh"],
	"odms-badudstyr": ["kho-ton-kho", "da-kenh"],
	"bite-mobile-center": ["dien-may", "pos-ban-hang"],
	"gk-concept": ["xay-dung", "website-figma"],
	weconstruction: ["website-figma", "tin-tuc", "xay-dung"],
	picaverse: ["tin-tuc", "da-kenh"],
	baive: ["fnb", "dat-lich"],
	"baive-management": ["fnb", "bao-cao"],
	"dispatch-kpop": ["tin-tuc"],
	ogori: ["kho-ton-kho", "bao-mat-du-lieu"],
	bukkii: ["salon-spa", "dat-lich"],
	bookas: ["tin-tuc", "da-kenh"],
	doholic: ["da-kenh", "website-figma"],
	totliving: ["website-figma", "da-kenh"],
};

const POLICY_TAGS: Record<string, string[]> = {
	"bao-mat-thong-tin": ["bao-mat-du-lieu"],
	"dieu-khoan-su-dung": ["nen-tang-core", "bao-mat-du-lieu"],
	"bao-hanh-ho-tro": ["bao-hanh-ho-tro"],
	"thanh-toan-hoan-tien": ["thanh-toan-qr", "ke-toan-cong-no"],
	"an-toan-sao-luu-du-lieu": ["bao-mat-du-lieu", "bao-hanh-ho-tro"],
	"trien-khai-ban-giao": ["website-figma", "bao-hanh-ho-tro"],
};

export type TaggedKind =
	| "product"
	| "category"
	| "example"
	| "article"
	| "guide"
	| "policy"
	| "project";

export function tagsFor(
	kind: TaggedKind,
	slug: string,
	categorySlug?: string,
): string[] {
	switch (kind) {
		case "product":
			return PRODUCT_TAGS[slug] ?? ["nen-tang-core"];
		case "category":
			return CATEGORY_TAGS[slug] ?? ["nen-tang-core"];
		case "example":
			return CATEGORY_TAGS[categorySlug ?? ""] ?? ["nen-tang-core"];
		case "article":
			return ARTICLE_TAGS[slug] ?? ["nen-tang-core"];
		case "guide":
			return GUIDE_CATEGORY_TAGS[categorySlug ?? ""] ?? ["nen-tang-core"];
		case "policy":
			return POLICY_TAGS[slug] ?? ["bao-hanh-ho-tro"];
		case "project":
			return PROJECT_TAGS[slug] ?? ["website-figma"];
	}
}
