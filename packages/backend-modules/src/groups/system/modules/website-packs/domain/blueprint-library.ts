/**
 * Blueprint library: the market website packages of the MER Platform
 * Framework, beyond the original news/ecommerce packs.
 *
 * Every package follows the same formula the platform is built on:
 * CORE website (platform-core + site-builder + content-cms +
 * headless-api) plus the business modules that kind of website needs,
 * its own CMS content types, theme tokens, Vietnamese sample entries,
 * sample roles and menu. Choosing a package provisions a ready site;
 * only the per-customer frontend (from Figma) and later customization
 * (customization-engine / extension-sdk) differ. Module slugs are
 * real MER catalog modules — commerce, booking, CRM, POS… are reused,
 * never duplicated per industry.
 *
 * See docs/website-packages.md for the full package catalogue and how
 * to add a new package.
 */
import type { ContentFieldDefinition } from "../../content-cms/domain/content-cms";
import type { ThemeTokens } from "../../site-builder/domain/site-builder";
import {
	CORE_WEBSITE_MODULES,
	type BlueprintContentType,
	type BlueprintMenuItem,
	type BlueprintRole,
	type BlueprintSampleEntry,
	type WebsiteBlueprint,
} from "./website-packs";

// ── Small factories so each package stays declarative ───────────────

const f = {
	text: (
		key: string,
		label: string,
		required = false,
	): ContentFieldDefinition => ({
		key,
		label,
		type: "text",
		required,
	}),
	rich: (
		key: string,
		label: string,
		required = false,
	): ContentFieldDefinition => ({
		key,
		label,
		type: "richtext",
		required,
	}),
	num: (
		key: string,
		label: string,
		required = false,
	): ContentFieldDefinition => ({
		key,
		label,
		type: "number",
		required,
	}),
	bool: (
		key: string,
		label: string,
		required = false,
	): ContentFieldDefinition => ({
		key,
		label,
		type: "boolean",
		required,
	}),
	date: (
		key: string,
		label: string,
		required = false,
	): ContentFieldDefinition => ({
		key,
		label,
		type: "date",
		required,
	}),
	media: (
		key: string,
		label: string,
		required = false,
	): ContentFieldDefinition => ({
		key,
		label,
		type: "media",
		required,
	}),
	select: (
		key: string,
		label: string,
		options: string[],
		required = false,
	): ContentFieldDefinition => ({
		key,
		label,
		type: "select",
		required,
		options,
	}),
};

const ct = (
	code: string,
	name: string,
	fields: ContentFieldDefinition[],
): BlueprintContentType => ({ code, name, fields });

const sample = (
	typeCode: string,
	slug: string,
	title: string,
	fields: Record<string, unknown>,
): BlueprintSampleEntry => ({ typeCode, slug, title, fields });

const role = (
	code: string,
	name: string,
	permissions: string[],
): BlueprintRole => ({
	code,
	name,
	permissions,
});

const menu = (...items: [string, string][]): BlueprintMenuItem[] =>
	items.map(([label, path]) => ({ label, path }));

const theme = (
	primary: string,
	accent: string,
	background: string,
	text: string,
	fontFamily: string,
	fontSizeBase: number,
	radius: number,
	spacingUnit = 8,
): ThemeTokens => ({
	colors: { primary, accent, background, text },
	fontFamily,
	fontSizeBase,
	radius,
	spacingUnit,
});

const SANS = "Be Vietnam Pro, Inter, system-ui, sans-serif";
const SERIF = "Noto Serif, Georgia, serif";
/**
 * Sample-entry artwork: real MER illustrations served from the
 * production site (apps/web/public/images), never a fake CDN host.
 */
const PACK_ARTWORK: Record<string, string> = {
	corporate: "mer-wide-img-team-leader.svg",
	landing: "mer-wide-img-design-figma.svg",
	portfolio: "mer-wide-img-cafe-fnb.svg",
	restaurant: "mer-wide-img-cafe-fnb.svg",
	spa: "mer-wide-img-salon-spa.svg",
	clinic: "mer-wide-img-healthcare.svg",
	education: "mer-wide-img-bookstore.svg",
	hotel: "mer-wide-img-furniture.svg",
	marketplace: "mer-wide-img-classifieds.svg",
	jobs: "mer-wide-img-team-leader.svg",
	nonprofit: "mer-wide-img-flower-gift.svg",
	saas: "mer-wide-img-erp-dashboard.svg",
	b2b: "mer-wide-img-building-materials.svg",
	interior: "mer-wide-img-sofa.svg",
	automotive: "mer-wide-img-garage.svg",
	events: "mer-wide-img-handover.svg",
	fashion: "mer-wide-img-fashion-boutique.svg",
	cosmetics: "mer-wide-img-cosmetics.svg",
};
const img = (pack: string, _name: string) =>
	`https://mercms.shop/images/${PACK_ARTWORK[pack] ?? "mer-wide-img-erp-dashboard.svg"}`;

/** Content-manager role every package starts from, plus its own roles. */
const contentRole = (extra: string[] = []): BlueprintRole =>
	role("quan-tri-noi-dung", "Quản trị nội dung", [
		"content-cms.read",
		"content-cms.manage",
		"site-builder.read",
		"website-packs.read",
		...extra,
	]);

interface PackageSpec {
	code: string;
	name: string;
	description: string;
	/** Business modules on top of the CORE website floor. */
	modules: string[];
	contentTypes: BlueprintContentType[];
	theme: ThemeTokens;
	sampleEntries: BlueprintSampleEntry[];
	roles: BlueprintRole[];
	menu: BlueprintMenuItem[];
}

const pack = (spec: PackageSpec): WebsiteBlueprint => ({
	code: spec.code,
	name: spec.name,
	version: "1.0.0",
	description: spec.description,
	modules: [...CORE_WEBSITE_MODULES, ...spec.modules],
	contentTypes: spec.contentTypes,
	theme: spec.theme,
	sampleEntries: spec.sampleEntries,
	roles: spec.roles,
	menu: spec.menu,
});

// ── 1. Corporate / giới thiệu doanh nghiệp ──────────────────────────

export const CORPORATE_BLUEPRINT = pack({
	code: "corporate",
	name: "Website giới thiệu doanh nghiệp",
	description:
		"Trang giới thiệu công ty/tập đoàn: dịch vụ, dự án tiêu biểu, đội ngũ lãnh đạo, đối tác và tin tức doanh nghiệp trên CMS + SEO, khách tiềm năng đổ về CRM. Frontend theo Figma, admin dùng chung.",
	modules: ["platform-seo", "customer-crm", "documents-approvals"],
	contentTypes: [
		ct("dich-vu", "Dịch vụ", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung chi tiết", true),
			f.media("anh", "Ảnh minh họa"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("du-an-tieu-bieu", "Dự án tiêu biểu", [
			f.text("khach-hang", "Khách hàng", true),
			f.text("linh-vuc", "Lĩnh vực"),
			f.rich("mo-ta", "Mô tả dự án", true),
			f.media("anh", "Ảnh dự án"),
			f.date("nam-hoan-thanh", "Ngày hoàn thành"),
		]),
		ct("lanh-dao", "Đội ngũ lãnh đạo", [
			f.text("chuc-vu", "Chức vụ", true),
			f.rich("tieu-su", "Tiểu sử"),
			f.media("anh-chan-dung", "Ảnh chân dung"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("trang-tinh", "Trang tĩnh", [
			f.text("mo-ta", "Mô tả ngắn"),
			f.rich("noi-dung", "Nội dung", true),
		]),
	],
	theme: theme("#1e3a5f", "#c9a227", "#ffffff", "#1f2937", SANS, 16, 6),
	sampleEntries: [
		sample(
			"dich-vu",
			"tu-van-chien-luoc",
			"Tư vấn chiến lược doanh nghiệp",
			{
				"mo-ta":
					"Đồng hành cùng ban lãnh đạo xây dựng chiến lược tăng trưởng 3–5 năm.",
				"noi-dung":
					"<p>Dịch vụ mẫu từ gói corporate: khảo sát hiện trạng, định vị thị trường và lộ trình triển khai.</p>",
				anh: img("corporate", "tu-van"),
				"thu-tu": 1,
			},
		),
		sample(
			"du-an-tieu-bieu",
			"chuyen-doi-so-tap-doan-abc",
			"Chuyển đổi số cho Tập đoàn ABC",
			{
				"khach-hang": "Tập đoàn ABC",
				"linh-vuc": "Sản xuất",
				"mo-ta":
					"<p>Dự án mẫu: số hóa quy trình vận hành cho 12 nhà máy trong 18 tháng.</p>",
				anh: img("corporate", "du-an-abc"),
			},
		),
		sample("trang-tinh", "ve-chung-toi", "Về chúng tôi", {
			"mo-ta": "Hơn 15 năm đồng hành cùng doanh nghiệp Việt.",
			"noi-dung":
				"<p>Trang giới thiệu mẫu từ gói corporate, sửa nội dung trong admin dùng chung.</p>",
		}),
	],
	roles: [
		contentRole(["customer-crm.read"]),
		role("phat-trien-kinh-doanh", "Phát triển kinh doanh", [
			"customer-crm.read",
			"customer-crm.manage",
			"content-cms.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Về chúng tôi", "/trang/ve-chung-toi"],
		["Dịch vụ", "/dich-vu"],
		["Dự án", "/du-an"],
		["Lãnh đạo", "/lanh-dao"],
		["Liên hệ", "/lien-he"],
	),
});

// ── 2. Landing page / chiến dịch ────────────────────────────────────

export const LANDING_PAGE_BLUEPRINT = pack({
	code: "landing-page",
	name: "Landing page chiến dịch",
	description:
		"Trang đích cho chiến dịch quảng cáo/ra mắt sản phẩm: ưu đãi, cảm nhận khách hàng, hỏi đáp và thu lead về CRM + marketing automation để nuôi dưỡng chuyển đổi.",
	modules: [
		"marketing-automation",
		"customer-crm",
		"platform-seo",
		"growth-ai",
	],
	contentTypes: [
		ct("chien-dich", "Chiến dịch", [
			f.text("thong-diep", "Thông điệp chính", true),
			f.rich("noi-dung", "Nội dung thuyết phục", true),
			f.media("anh-hero", "Ảnh hero"),
			f.date("ngay-ket-thuc", "Ngày kết thúc"),
			f.text("cta", "Nút kêu gọi hành động"),
		]),
		ct("uu-dai", "Ưu đãi", [
			f.text("mo-ta", "Mô tả ưu đãi", true),
			f.num("gia-tri", "Giá trị ưu đãi (%)"),
			f.text("ma-uu-dai", "Mã ưu đãi"),
			f.bool("dang-ap-dung", "Đang áp dụng"),
		]),
		ct("cam-nhan", "Cảm nhận khách hàng", [
			f.text("ten-khach", "Tên khách hàng", true),
			f.text("chuc-danh", "Chức danh / công ty"),
			f.rich("noi-dung", "Nội dung cảm nhận", true),
			f.num("diem", "Điểm đánh giá (1–5)"),
		]),
		ct("hoi-dap", "Hỏi đáp", [
			f.rich("tra-loi", "Câu trả lời", true),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
	],
	theme: theme("#7c3aed", "#f97316", "#ffffff", "#111827", SANS, 17, 16),
	sampleEntries: [
		sample(
			"chien-dich",
			"ra-mat-san-pham-moi",
			"Ra mắt sản phẩm mới — ưu đãi 30% tuần đầu",
			{
				"thong-diep":
					"Giải pháp mới giúp đội ngũ của bạn làm việc nhanh gấp đôi.",
				"noi-dung":
					"<p>Trang chiến dịch mẫu từ gói landing-page: đăng ký ngay để nhận ưu đãi ra mắt.</p>",
				"anh-hero": img("landing", "hero"),
				cta: "Đăng ký nhận ưu đãi",
			},
		),
		sample(
			"uu-dai",
			"giam-30-ra-mat",
			"Giảm 30% cho khách hàng đăng ký sớm",
			{
				"mo-ta":
					"Áp dụng cho 100 khách hàng đầu tiên trong tuần ra mắt.",
				"gia-tri": 30,
				"ma-uu-dai": "RAMAT30",
				"dang-ap-dung": true,
			},
		),
		sample(
			"cam-nhan",
			"chi-lan-giam-doc-van-hanh",
			"Chị Lan — Giám đốc vận hành",
			{
				"ten-khach": "Chị Lan",
				"chuc-danh": "Giám đốc vận hành, Công ty XYZ",
				"noi-dung":
					"<p>Đội ngũ của chúng tôi tiết kiệm 10 giờ mỗi tuần ngay từ tháng đầu tiên.</p>",
				diem: 5,
			},
		),
	],
	roles: [
		contentRole(["marketing-automation.read"]),
		role("chuyen-vien-marketing", "Chuyên viên marketing", [
			"marketing-automation.read",
			"marketing-automation.manage",
			"customer-crm.read",
			"growth-ai.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Ưu đãi", "/uu-dai"],
		["Cảm nhận", "/cam-nhan"],
		["Hỏi đáp", "/hoi-dap"],
		["Đăng ký", "/dang-ky"],
	),
});

// ── 3. Portfolio / hồ sơ năng lực ────────────────────────────────────

export const PORTFOLIO_BLUEPRINT = pack({
	code: "portfolio",
	name: "Website hồ sơ năng lực / portfolio",
	description:
		"Trang cá nhân, freelancer, studio hoặc agency giới thiệu dự án, kỹ năng, chứng chỉ và bài viết chuyên môn; khách liên hệ đổ về CRM.",
	modules: ["platform-seo", "marketing-automation", "customer-crm"],
	contentTypes: [
		ct("du-an-ca-nhan", "Dự án", [
			f.text("vai-tro", "Vai trò", true),
			f.select(
				"linh-vuc",
				"Lĩnh vực",
				["thiet-ke", "phat-trien", "marketing", "noi-dung", "khac"],
				true,
			),
			f.rich("mo-ta", "Mô tả dự án", true),
			f.media("anh", "Ảnh dự án"),
			f.text("lien-ket", "Liên kết dự án"),
			f.bool("noi-bat", "Dự án nổi bật"),
		]),
		ct("ky-nang", "Kỹ năng", [
			f.num("muc-do", "Mức độ (1–100)", true),
			f.text("nhom", "Nhóm kỹ năng"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("chung-chi", "Chứng chỉ / giải thưởng", [
			f.text("to-chuc-cap", "Tổ chức cấp", true),
			f.date("ngay-cap", "Ngày cấp"),
			f.media("anh", "Ảnh chứng chỉ"),
		]),
		ct("bai-viet-chuyen-mon", "Bài viết chuyên môn", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
		]),
	],
	theme: theme("#0f172a", "#38bdf8", "#f8fafc", "#0f172a", SANS, 16, 10),
	sampleEntries: [
		sample(
			"du-an-ca-nhan",
			"thiet-ke-thuong-hieu-cafe",
			"Thiết kế thương hiệu chuỗi cà phê",
			{
				"vai-tro": "Giám đốc sáng tạo",
				"linh-vuc": "thiet-ke",
				"mo-ta":
					"<p>Dự án mẫu từ gói portfolio: hệ nhận diện cho chuỗi 20 cửa hàng.</p>",
				anh: img("portfolio", "cafe"),
				"noi-bat": true,
			},
		),
		sample("ky-nang", "thiet-ke-giao-dien", "Thiết kế giao diện", {
			"muc-do": 92,
			nhom: "Thiết kế",
			"thu-tu": 1,
		}),
		sample(
			"bai-viet-chuyen-mon",
			"tu-duy-thiet-ke-he-thong",
			"Tư duy thiết kế hệ thống",
			{
				"mo-ta":
					"Bài viết mẫu chia sẻ kinh nghiệm xây dựng design system.",
				"noi-dung":
					"<p>Nội dung mẫu từ gói portfolio, sửa hoặc xóa trong admin.</p>",
			},
		),
	],
	roles: [
		contentRole(["customer-crm.read"]),
		role("chu-so-huu", "Chủ sở hữu portfolio", [
			"content-cms.read",
			"content-cms.manage",
			"site-builder.read",
			"site-builder.manage",
			"customer-crm.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Dự án", "/du-an"],
		["Kỹ năng", "/ky-nang"],
		["Bài viết", "/bai-viet"],
		["Liên hệ", "/lien-he"],
	),
});

// ── 4. Restaurant / nhà hàng F&B ────────────────────────────────────

export const RESTAURANT_BLUEPRINT = pack({
	code: "restaurant",
	name: "Website nhà hàng / F&B",
	description:
		"Website nhà hàng, quán ăn, chuỗi F&B: thực đơn, món nổi bật, chi nhánh, khuyến mãi; vận hành bếp và bán tại quầy tái dùng fnb-kitchen + POS + kho hiện có.",
	modules: [
		"fnb-kitchen",
		"pos-sales",
		"catalog-inventory",
		"customer-crm",
		"marketing-automation",
	],
	contentTypes: [
		ct("thuc-don", "Nhóm thực đơn", [
			f.text("mo-ta", "Mô tả nhóm món", true),
			f.media("anh", "Ảnh nhóm món"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("mon-an", "Món ăn", [
			f.text("nhom", "Nhóm thực đơn", true),
			f.num("gia", "Giá (VNĐ)", true),
			f.rich("mo-ta", "Mô tả món"),
			f.media("anh", "Ảnh món"),
			f.bool("mon-noi-bat", "Món nổi bật"),
			f.bool("cay", "Món cay"),
		]),
		ct("chi-nhanh", "Chi nhánh", [
			f.text("dia-chi", "Địa chỉ", true),
			f.text("dien-thoai", "Điện thoại"),
			f.text("gio-mo-cua", "Giờ mở cửa"),
			f.media("anh", "Ảnh chi nhánh"),
		]),
		ct("khuyen-mai", "Khuyến mãi", [
			f.text("mo-ta", "Mô tả khuyến mãi", true),
			f.date("ngay-ket-thuc", "Ngày kết thúc"),
			f.media("anh", "Ảnh khuyến mãi"),
		]),
	],
	theme: theme("#9a3412", "#eab308", "#fffbf5", "#292524", SERIF, 16, 8),
	sampleEntries: [
		sample("thuc-don", "mon-chinh", "Món chính", {
			"mo-ta": "Các món chính đặc trưng của bếp trưởng.",
			anh: img("restaurant", "mon-chinh"),
			"thu-tu": 1,
		}),
		sample("mon-an", "pho-bo-dac-biet", "Phở bò đặc biệt", {
			nhom: "Món chính",
			gia: 85000,
			"mo-ta":
				"<p>Nước dùng ninh xương 12 giờ, thịt bò tái chín, quẩy giòn.</p>",
			anh: img("restaurant", "pho-bo"),
			"mon-noi-bat": true,
			cay: false,
		}),
		sample("chi-nhanh", "chi-nhanh-trung-tam", "Chi nhánh trung tâm", {
			"dia-chi": "123 Đường Lê Lợi, Quận 1, TP. Hồ Chí Minh",
			"dien-thoai": "0901234567",
			"gio-mo-cua": "07:00 – 22:00 hằng ngày",
		}),
	],
	roles: [
		contentRole(["fnb-kitchen.read"]),
		role("quan-ly-nha-hang", "Quản lý nhà hàng", [
			"fnb-kitchen.read",
			"fnb-kitchen.manage",
			"pos-sales.read",
			"pos-sales.manage",
			"catalog-inventory.read",
			"customer-crm.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Thực đơn", "/thuc-don"],
		["Món nổi bật", "/mon-noi-bat"],
		["Chi nhánh", "/chi-nhanh"],
		["Khuyến mãi", "/khuyen-mai"],
		["Đặt bàn", "/dat-ban"],
	),
});

// ── 5. Spa / salon đặt lịch ─────────────────────────────────────────

export const SPA_BOOKING_BLUEPRINT = pack({
	code: "spa-booking",
	name: "Website spa / salon đặt lịch",
	description:
		"Website spa, salon, thẩm mỹ viện: dịch vụ, liệu trình, chuyên viên, khuyến mãi và đặt lịch hẹn trên services-booking, khách hàng chăm sóc bằng CRM.",
	modules: [
		"services-booking",
		"customer-crm",
		"pos-sales",
		"marketing-automation",
	],
	contentTypes: [
		ct("dich-vu-spa", "Dịch vụ spa", [
			f.num("gia", "Giá (VNĐ)", true),
			f.num("thoi-luong-phut", "Thời lượng (phút)"),
			f.rich("mo-ta", "Mô tả dịch vụ", true),
			f.media("anh", "Ảnh dịch vụ"),
		]),
		ct("lieu-trinh", "Liệu trình", [
			f.num("so-buoi", "Số buổi", true),
			f.num("gia", "Giá trọn gói (VNĐ)", true),
			f.rich("mo-ta", "Mô tả liệu trình"),
			f.media("anh", "Ảnh liệu trình"),
		]),
		ct("chuyen-vien", "Chuyên viên", [
			f.text("chuyen-mon", "Chuyên môn", true),
			f.num("kinh-nghiem-nam", "Kinh nghiệm (năm)"),
			f.media("anh-chan-dung", "Ảnh chân dung"),
		]),
		ct("khuyen-mai", "Khuyến mãi", [
			f.text("mo-ta", "Mô tả khuyến mãi", true),
			f.date("ngay-ket-thuc", "Ngày kết thúc"),
			f.media("anh", "Ảnh khuyến mãi"),
		]),
	],
	theme: theme("#0d9488", "#f9a8d4", "#fdfcf9", "#134e4a", SERIF, 16, 20),
	sampleEntries: [
		sample(
			"dich-vu-spa",
			"massage-thu-gian",
			"Massage thư giãn toàn thân",
			{
				gia: 450000,
				"thoi-luong-phut": 60,
				"mo-ta":
					"<p>Liệu pháp mẫu từ gói spa-booking: massage tinh dầu thư giãn 60 phút.</p>",
				anh: img("spa", "massage"),
			},
		),
		sample(
			"lieu-trinh",
			"cham-soc-da-10-buoi",
			"Liệu trình chăm sóc da 10 buổi",
			{
				"so-buoi": 10,
				gia: 4900000,
				"mo-ta":
					"<p>Trọn gói 10 buổi chăm sóc da chuyên sâu, tặng buổi đầu trải nghiệm.</p>",
			},
		),
		sample("chuyen-vien", "chuyen-vien-minh-anh", "Minh Anh", {
			"chuyen-mon": "Chăm sóc da và trị liệu",
			"kinh-nghiem-nam": 6,
		}),
	],
	roles: [
		contentRole(["services-booking.read"]),
		role("le-tan-spa", "Lễ tân spa", [
			"services-booking.read",
			"services-booking.manage",
			"customer-crm.read",
			"customer-crm.manage",
			"pos-sales.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Dịch vụ", "/dich-vu"],
		["Liệu trình", "/lieu-trinh"],
		["Chuyên viên", "/chuyen-vien"],
		["Khuyến mãi", "/khuyen-mai"],
		["Đặt lịch", "/dat-lich"],
	),
});

// ── 6. Clinic / phòng khám ──────────────────────────────────────────

export const CLINIC_BLUEPRINT = pack({
	code: "clinic",
	name: "Website phòng khám / y tế",
	description:
		"Website phòng khám, nha khoa, bệnh viện tư: chuyên khoa, bác sĩ, dịch vụ khám, bài viết sức khỏe và đặt lịch khám trên services-booking + CRM chăm sóc bệnh nhân.",
	modules: [
		"services-booking",
		"customer-crm",
		"documents-approvals",
		"reporting-alerts",
	],
	contentTypes: [
		ct("chuyen-khoa", "Chuyên khoa", [
			f.text("mo-ta", "Mô tả chuyên khoa", true),
			f.media("anh", "Ảnh chuyên khoa"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("bac-si", "Bác sĩ", [
			f.text("chuyen-khoa", "Chuyên khoa", true),
			f.text("hoc-vi", "Học vị / chức danh"),
			f.num("kinh-nghiem-nam", "Kinh nghiệm (năm)"),
			f.rich("tieu-su", "Tiểu sử chuyên môn"),
			f.media("anh-chan-dung", "Ảnh chân dung"),
		]),
		ct("dich-vu-kham", "Dịch vụ khám", [
			f.num("gia", "Giá tham khảo (VNĐ)"),
			f.rich("mo-ta", "Mô tả dịch vụ", true),
			f.bool("can-dat-lich", "Cần đặt lịch trước"),
		]),
		ct("bai-viet-suc-khoe", "Bài viết sức khỏe", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.text("bac-si-tu-van", "Bác sĩ tư vấn"),
			f.media("anh-bia", "Ảnh bìa"),
		]),
	],
	theme: theme("#0369a1", "#22c55e", "#f8fcff", "#0c2d48", SANS, 16, 10),
	sampleEntries: [
		sample("chuyen-khoa", "noi-tong-quat", "Nội tổng quát", {
			"mo-ta": "Khám và điều trị các bệnh lý nội khoa thường gặp.",
			anh: img("clinic", "noi-tong-quat"),
			"thu-tu": 1,
		}),
		sample("bac-si", "bs-nguyen-van-an", "BS. Nguyễn Văn An", {
			"chuyen-khoa": "Nội tổng quát",
			"hoc-vi": "Thạc sĩ, Bác sĩ",
			"kinh-nghiem-nam": 12,
			"tieu-su":
				"<p>Bác sĩ mẫu từ gói clinic: 12 năm kinh nghiệm khám nội khoa.</p>",
		}),
		sample(
			"dich-vu-kham",
			"kham-suc-khoe-tong-quat",
			"Khám sức khỏe tổng quát",
			{
				gia: 1500000,
				"mo-ta":
					"<p>Gói khám mẫu: xét nghiệm máu, siêu âm, điện tim và tư vấn bác sĩ.</p>",
				"can-dat-lich": true,
			},
		),
	],
	roles: [
		contentRole(["services-booking.read"]),
		role("dieu-phoi-kham", "Điều phối khám", [
			"services-booking.read",
			"services-booking.manage",
			"customer-crm.read",
			"customer-crm.manage",
			"documents-approvals.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Chuyên khoa", "/chuyen-khoa"],
		["Bác sĩ", "/bac-si"],
		["Dịch vụ khám", "/dich-vu-kham"],
		["Sức khỏe", "/bai-viet-suc-khoe"],
		["Đặt lịch khám", "/dat-lich"],
	),
});

// ── 7. Education / giáo dục ─────────────────────────────────────────

export const EDUCATION_BLUEPRINT = pack({
	code: "education",
	name: "Website giáo dục / khóa học",
	description:
		"Website trung tâm đào tạo, trường học, khóa học online: khóa học, giảng viên, lịch khai giảng, cảm nhận học viên; tư vấn tuyển sinh đổ về CRM + marketing.",
	modules: [
		"customer-crm",
		"marketing-automation",
		"platform-seo",
		"documents-approvals",
	],
	contentTypes: [
		ct("khoa-hoc", "Khóa học", [
			f.select(
				"cap-do",
				"Cấp độ",
				["co-ban", "trung-cap", "nang-cao", "chuyen-sau"],
				true,
			),
			f.num("hoc-phi", "Học phí (VNĐ)"),
			f.num("so-buoi", "Số buổi"),
			f.rich("mo-ta", "Mô tả khóa học", true),
			f.media("anh", "Ảnh khóa học"),
		]),
		ct("giang-vien", "Giảng viên", [
			f.text("chuyen-mon", "Chuyên môn", true),
			f.rich("tieu-su", "Tiểu sử"),
			f.media("anh-chan-dung", "Ảnh chân dung"),
		]),
		ct("lich-khai-giang", "Lịch khai giảng", [
			f.text("khoa-hoc", "Khóa học", true),
			f.date("ngay-khai-giang", "Ngày khai giảng", true),
			f.text("hinh-thuc", "Hình thức học"),
			f.num("si-so", "Sĩ số tối đa"),
		]),
		ct("cam-nhan-hoc-vien", "Cảm nhận học viên", [
			f.text("ten-hoc-vien", "Tên học viên", true),
			f.text("khoa-hoc", "Khóa học đã học"),
			f.rich("noi-dung", "Nội dung cảm nhận", true),
		]),
	],
	theme: theme("#1d4ed8", "#f59e0b", "#ffffff", "#172554", SANS, 16, 12),
	sampleEntries: [
		sample(
			"khoa-hoc",
			"tieng-anh-giao-tiep",
			"Tiếng Anh giao tiếp cho người đi làm",
			{
				"cap-do": "co-ban",
				"hoc-phi": 3900000,
				"so-buoi": 24,
				"mo-ta":
					"<p>Khóa học mẫu từ gói education: 24 buổi luyện nói theo tình huống công việc.</p>",
				anh: img("education", "tieng-anh"),
			},
		),
		sample("giang-vien", "co-thu-ha", "Cô Thu Hà", {
			"chuyen-mon": "Tiếng Anh giao tiếp và luyện thi",
			"tieu-su": "<p>10 năm giảng dạy, chứng chỉ TESOL quốc tế.</p>",
		}),
		sample(
			"lich-khai-giang",
			"khai-giang-thang-toi",
			"Khai giảng lớp giao tiếp tháng tới",
			{
				"khoa-hoc": "Tiếng Anh giao tiếp cho người đi làm",
				"ngay-khai-giang": "2027-01-15",
				"hinh-thuc": "Trực tiếp tại trung tâm",
				"si-so": 16,
			},
		),
	],
	roles: [
		contentRole(["customer-crm.read"]),
		role("tu-van-tuyen-sinh", "Tư vấn tuyển sinh", [
			"customer-crm.read",
			"customer-crm.manage",
			"marketing-automation.read",
			"content-cms.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Khóa học", "/khoa-hoc"],
		["Giảng viên", "/giang-vien"],
		["Lịch khai giảng", "/lich-khai-giang"],
		["Cảm nhận học viên", "/cam-nhan"],
		["Đăng ký tư vấn", "/dang-ky"],
	),
});

// ── 8. Hotel / travel ───────────────────────────────────────────────

export const HOTEL_TRAVEL_BLUEPRINT = pack({
	code: "hotel-travel",
	name: "Website khách sạn / du lịch",
	description:
		"Website khách sạn, resort, công ty du lịch: phòng, tour, điểm đến, ưu đãi và đặt phòng/tour trên services-booking, bán tại quầy bằng POS, khách quay lại chăm sóc bằng CRM.",
	modules: [
		"services-booking",
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"marketing-automation",
	],
	contentTypes: [
		ct("phong", "Phòng", [
			f.num("gia-dem", "Giá mỗi đêm (VNĐ)", true),
			f.num("suc-chua", "Sức chứa (khách)"),
			f.num("dien-tich", "Diện tích (m²)"),
			f.rich("mo-ta", "Mô tả phòng", true),
			f.media("anh", "Ảnh phòng"),
		]),
		ct("tour", "Tour du lịch", [
			f.text("diem-den", "Điểm đến", true),
			f.num("so-ngay", "Số ngày"),
			f.num("gia", "Giá tour (VNĐ)", true),
			f.rich("lich-trinh", "Lịch trình"),
			f.media("anh", "Ảnh tour"),
		]),
		ct("diem-den", "Điểm đến", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Giới thiệu điểm đến"),
			f.media("anh", "Ảnh điểm đến"),
		]),
		ct("uu-dai", "Ưu đãi", [
			f.text("mo-ta", "Mô tả ưu đãi", true),
			f.date("ngay-ket-thuc", "Ngày kết thúc"),
			f.media("anh", "Ảnh ưu đãi"),
		]),
	],
	theme: theme("#0e7490", "#facc15", "#fffdf5", "#164e63", SERIF, 16, 14),
	sampleEntries: [
		sample("phong", "phong-deluxe-huong-bien", "Phòng Deluxe hướng biển", {
			"gia-dem": 1800000,
			"suc-chua": 2,
			"dien-tich": 38,
			"mo-ta":
				"<p>Phòng mẫu từ gói hotel-travel: ban công hướng biển, bữa sáng buffet.</p>",
			anh: img("hotel", "deluxe"),
		}),
		sample("tour", "tour-da-lat-3-ngay", "Tour Đà Lạt 3 ngày 2 đêm", {
			"diem-den": "Đà Lạt",
			"so-ngay": 3,
			gia: 3200000,
			"lich-trinh":
				"<p>Lịch trình mẫu: hồ Xuân Hương, vườn hoa, đồi chè Cầu Đất.</p>",
			anh: img("hotel", "da-lat"),
		}),
		sample("diem-den", "da-lat", "Đà Lạt — thành phố ngàn hoa", {
			"mo-ta":
				"Khí hậu mát mẻ quanh năm, điểm đến yêu thích của du khách.",
			"noi-dung": "<p>Giới thiệu mẫu từ gói hotel-travel.</p>",
		}),
	],
	roles: [
		contentRole(["services-booking.read"]),
		role("le-tan-dat-phong", "Lễ tân / đặt phòng", [
			"services-booking.read",
			"services-booking.manage",
			"pos-sales.read",
			"customer-crm.read",
			"customer-crm.manage",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Phòng", "/phong"],
		["Tour", "/tour"],
		["Điểm đến", "/diem-den"],
		["Ưu đãi", "/uu-dai"],
		["Đặt phòng", "/dat-phong"],
	),
});

// ── 9. Marketplace / sàn đa người bán ───────────────────────────────

export const MARKETPLACE_BLUEPRINT = pack({
	code: "marketplace",
	name: "Sàn thương mại đa người bán",
	description:
		"Sàn marketplace nhiều gian hàng: gian hàng, danh mục sản phẩm, chương trình bán hàng; vận hành tái dùng classifieds (tin đăng/kiểm duyệt), omnichannel, catalog/kho, POS, giao hàng COD và cổng nhà cung cấp.",
	modules: [
		"classifieds",
		"omnichannel",
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"delivery-cod",
		"supplier-portal",
	],
	contentTypes: [
		ct("gian-hang", "Gian hàng", [
			f.text("nganh-hang", "Ngành hàng", true),
			f.rich("gioi-thieu", "Giới thiệu gian hàng"),
			f.media("anh-bia", "Ảnh bìa gian hàng"),
			f.bool("gian-hang-uy-tin", "Gian hàng uy tín"),
		]),
		ct("danh-muc-san-pham", "Danh mục sản phẩm", [
			f.text("mo-ta", "Mô tả danh mục"),
			f.media("anh", "Ảnh danh mục"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("chuong-trinh-ban-hang", "Chương trình bán hàng", [
			f.text("mo-ta", "Mô tả chương trình", true),
			f.date("ngay-bat-dau", "Ngày bắt đầu"),
			f.date("ngay-ket-thuc", "Ngày kết thúc"),
			f.media("anh", "Ảnh chương trình"),
		]),
		ct("bai-viet-huong-dan", "Bài viết hướng dẫn", [
			f.select(
				"doi-tuong",
				"Đối tượng",
				["nguoi-mua", "nguoi-ban", "chung"],
				true,
			),
			f.rich("noi-dung", "Nội dung", true),
		]),
	],
	theme: theme("#ea580c", "#2563eb", "#ffffff", "#1c1917", SANS, 15, 8),
	sampleEntries: [
		sample("gian-hang", "gian-hang-mau", "Gian hàng mẫu", {
			"nganh-hang": "Điện tử gia dụng",
			"gioi-thieu":
				"<p>Gian hàng mẫu từ gói marketplace, thay bằng gian hàng thật khi vận hành.</p>",
			"anh-bia": img("marketplace", "gian-hang"),
			"gian-hang-uy-tin": true,
		}),
		sample("danh-muc-san-pham", "dien-tu-gia-dung", "Điện tử gia dụng", {
			"mo-ta": "Thiết bị điện tử và đồ gia dụng chính hãng.",
			anh: img("marketplace", "dien-tu"),
			"thu-tu": 1,
		}),
		sample(
			"chuong-trinh-ban-hang",
			"sale-cuoi-thang",
			"Sale cuối tháng — freeship toàn sàn",
			{
				"mo-ta":
					"Miễn phí vận chuyển cho đơn từ 200.000đ trong chương trình mẫu.",
				"ngay-bat-dau": "2027-01-25",
				"ngay-ket-thuc": "2027-01-31",
			},
		),
	],
	roles: [
		contentRole(["classifieds.read"]),
		role("van-hanh-san", "Vận hành sàn", [
			"classifieds.read",
			"classifieds.manage",
			"omnichannel.read",
			"catalog-inventory.read",
			"delivery-cod.read",
			"supplier-portal.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Danh mục", "/danh-muc"],
		["Gian hàng", "/gian-hang"],
		["Khuyến mãi", "/chuong-trinh"],
		["Bán hàng cùng sàn", "/nguoi-ban"],
		["Hướng dẫn", "/huong-dan"],
	),
});

// ── 10. Directory / danh bạ ─────────────────────────────────────────

export const DIRECTORY_BLUEPRINT = pack({
	code: "directory",
	name: "Website danh bạ / liệt kê",
	description:
		"Danh bạ doanh nghiệp, địa điểm, dịch vụ theo ngành và khu vực: hồ sơ liệt kê kiểm duyệt bằng classifieds, SEO nền tảng và CRM quản lý khách đăng ký niêm yết.",
	modules: [
		"classifieds",
		"platform-seo",
		"customer-crm",
		"marketing-automation",
	],
	contentTypes: [
		ct("ho-so-liet-ke", "Hồ sơ liệt kê", [
			f.text("nganh", "Ngành nghề", true),
			f.text("khu-vuc", "Khu vực", true),
			f.text("dia-chi", "Địa chỉ"),
			f.text("dien-thoai", "Điện thoại"),
			f.rich("gioi-thieu", "Giới thiệu"),
			f.media("anh", "Ảnh đại diện"),
			f.bool("noi-bat", "Hồ sơ nổi bật"),
		]),
		ct("danh-muc-nganh", "Danh mục ngành", [
			f.text("mo-ta", "Mô tả danh mục"),
			f.media("anh", "Ảnh danh mục"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("khu-vuc", "Khu vực", [
			f.text("mo-ta", "Mô tả khu vực"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("bai-viet", "Bài viết", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
		]),
	],
	theme: theme("#15803d", "#0ea5e9", "#fcfefc", "#14532d", SANS, 15, 8),
	sampleEntries: [
		sample("ho-so-liet-ke", "cong-ty-mau", "Công ty mẫu", {
			nganh: "Dịch vụ doanh nghiệp",
			"khu-vuc": "TP. Hồ Chí Minh",
			"dia-chi": "456 Đường Nguyễn Huệ, Quận 1",
			"dien-thoai": "0901234567",
			"gioi-thieu": "<p>Hồ sơ liệt kê mẫu từ gói directory.</p>",
			"noi-bat": true,
		}),
		sample(
			"danh-muc-nganh",
			"dich-vu-doanh-nghiep",
			"Dịch vụ doanh nghiệp",
			{
				"mo-ta":
					"Kế toán, pháp lý, nhân sự và các dịch vụ hỗ trợ doanh nghiệp.",
				"thu-tu": 1,
			},
		),
		sample("khu-vuc", "tp-ho-chi-minh", "TP. Hồ Chí Minh", {
			"mo-ta": "Doanh nghiệp và địa điểm tại TP. Hồ Chí Minh.",
			"thu-tu": 1,
		}),
	],
	roles: [
		contentRole(["classifieds.read"]),
		role("kiem-duyet-danh-ba", "Kiểm duyệt danh bạ", [
			"classifieds.read",
			"classifieds.manage",
			"customer-crm.read",
			"content-cms.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Danh mục ngành", "/danh-muc"],
		["Khu vực", "/khu-vuc"],
		["Hồ sơ nổi bật", "/noi-bat"],
		["Đăng ký niêm yết", "/dang-ky"],
		["Bài viết", "/bai-viet"],
	),
});

// ── 11. Jobs / tuyển dụng ───────────────────────────────────────────

export const JOBS_BLUEPRINT = pack({
	code: "jobs",
	name: "Website tuyển dụng / việc làm",
	description:
		"Cổng việc làm hoặc trang tuyển dụng doanh nghiệp: tin tuyển dụng, hồ sơ công ty, ngành nghề, bài viết nghề nghiệp; ứng viên và nhà tuyển dụng quản lý qua CRM + nhân sự.",
	modules: [
		"hrm-payroll",
		"customer-crm",
		"platform-seo",
		"documents-approvals",
	],
	contentTypes: [
		ct("tin-tuyen-dung", "Tin tuyển dụng", [
			f.text("cong-ty", "Công ty", true),
			f.text("dia-diem", "Địa điểm làm việc", true),
			f.select(
				"hinh-thuc",
				"Hình thức",
				["toan-thoi-gian", "ban-thoi-gian", "thuc-tap", "tu-xa"],
				true,
			),
			f.text("muc-luong", "Mức lương"),
			f.rich("mo-ta-cong-viec", "Mô tả công việc", true),
			f.date("han-nop", "Hạn nộp hồ sơ"),
		]),
		ct("cong-ty", "Công ty tuyển dụng", [
			f.text("nganh", "Ngành nghề", true),
			f.text("quy-mo", "Quy mô nhân sự"),
			f.rich("gioi-thieu", "Giới thiệu công ty"),
			f.media("logo", "Logo"),
		]),
		ct("nganh-nghe", "Ngành nghề", [
			f.text("mo-ta", "Mô tả ngành"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("bai-viet-nghe-nghiep", "Bài viết nghề nghiệp", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
		]),
	],
	theme: theme("#2563eb", "#16a34a", "#ffffff", "#1e293b", SANS, 15, 10),
	sampleEntries: [
		sample(
			"tin-tuyen-dung",
			"nhan-vien-kinh-doanh",
			"Nhân viên kinh doanh",
			{
				"cong-ty": "Công ty mẫu",
				"dia-diem": "Hà Nội",
				"hinh-thuc": "toan-thoi-gian",
				"muc-luong": "15 – 25 triệu",
				"mo-ta-cong-viec":
					"<p>Tin tuyển dụng mẫu từ gói jobs: phát triển khách hàng doanh nghiệp.</p>",
				"han-nop": "2027-02-28",
			},
		),
		sample("cong-ty", "cong-ty-mau", "Công ty mẫu", {
			nganh: "Công nghệ thông tin",
			"quy-mo": "50 – 100 nhân sự",
			"gioi-thieu": "<p>Hồ sơ công ty mẫu từ gói jobs.</p>",
			logo: img("jobs", "logo"),
		}),
		sample("nganh-nghe", "cong-nghe-thong-tin", "Công nghệ thông tin", {
			"mo-ta": "Việc làm lập trình, dữ liệu, hạ tầng và sản phẩm số.",
			"thu-tu": 1,
		}),
	],
	roles: [
		contentRole(["hrm-payroll.read"]),
		role("chuyen-vien-tuyen-dung", "Chuyên viên tuyển dụng", [
			"hrm-payroll.read",
			"hrm-payroll.manage",
			"customer-crm.read",
			"customer-crm.manage",
			"content-cms.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Việc làm", "/viec-lam"],
		["Công ty", "/cong-ty"],
		["Ngành nghề", "/nganh-nghe"],
		["Cẩm nang nghề nghiệp", "/bai-viet"],
		["Nhà tuyển dụng", "/nha-tuyen-dung"],
	),
});

// ── 12. Nonprofit / phi lợi nhuận ───────────────────────────────────

export const NONPROFIT_BLUEPRINT = pack({
	code: "nonprofit",
	name: "Website phi lợi nhuận / quỹ",
	description:
		"Website tổ chức phi lợi nhuận, quỹ từ thiện, cộng đồng thiện nguyện: chương trình, dự án, nhà tài trợ, tin tức hoạt động; nhà hảo tâm và khoản đóng góp theo dõi bằng CRM + tài chính.",
	modules: [
		"customer-crm",
		"marketing-automation",
		"finance-receivables",
		"platform-seo",
	],
	contentTypes: [
		ct("chuong-trinh", "Chương trình", [
			f.text("mo-ta", "Mô tả chương trình", true),
			f.num("muc-tieu-quy", "Mục tiêu gây quỹ (VNĐ)"),
			f.num("da-quyen-gop", "Đã quyên góp (VNĐ)"),
			f.media("anh", "Ảnh chương trình"),
			f.bool("dang-dien-ra", "Đang diễn ra"),
		]),
		ct("du-an-thien-nguyen", "Dự án thiện nguyện", [
			f.text("dia-ban", "Địa bàn", true),
			f.rich("noi-dung", "Nội dung dự án", true),
			f.media("anh", "Ảnh dự án"),
			f.date("ngay-bat-dau", "Ngày bắt đầu"),
		]),
		ct("nha-tai-tro", "Nhà tài trợ", [
			f.select(
				"hang-tai-tro",
				"Hạng tài trợ",
				["vang", "bac", "dong", "dong-hanh"],
				true,
			),
			f.media("logo", "Logo"),
			f.text("lien-ket", "Liên kết"),
		]),
		ct("tin-tuc-hoat-dong", "Tin tức hoạt động", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
		]),
	],
	theme: theme("#16a34a", "#f59e0b", "#fffef8", "#14532d", SANS, 16, 14),
	sampleEntries: [
		sample(
			"chuong-trinh",
			"hoc-bong-vuot-kho",
			"Học bổng vượt khó cho học sinh vùng cao",
			{
				"mo-ta":
					"Trao 200 suất học bổng cho học sinh có hoàn cảnh khó khăn.",
				"muc-tieu-quy": 500000000,
				"da-quyen-gop": 125000000,
				anh: img("nonprofit", "hoc-bong"),
				"dang-dien-ra": true,
			},
		),
		sample(
			"du-an-thien-nguyen",
			"xay-cau-dan-sinh",
			"Xây cầu dân sinh tại đồng bằng sông Cửu Long",
			{
				"dia-ban": "Đồng Tháp",
				"noi-dung":
					"<p>Dự án mẫu từ gói nonprofit: cầu dân sinh giúp học sinh đến trường an toàn.</p>",
			},
		),
		sample(
			"tin-tuc-hoat-dong",
			"tong-ket-chuong-trinh-nam",
			"Tổng kết chương trình năm qua",
			{
				"mo-ta":
					"Báo cáo minh bạch kết quả và tài chính của chương trình mẫu.",
				"noi-dung":
					"<p>Nội dung mẫu từ gói nonprofit, thay bằng báo cáo thật khi vận hành.</p>",
			},
		),
	],
	roles: [
		contentRole(["customer-crm.read"]),
		role("dieu-phoi-quy", "Điều phối quỹ", [
			"customer-crm.read",
			"customer-crm.manage",
			"finance-receivables.read",
			"marketing-automation.read",
			"content-cms.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Chương trình", "/chuong-trinh"],
		["Dự án", "/du-an"],
		["Nhà tài trợ", "/nha-tai-tro"],
		["Tin tức", "/tin-tuc"],
		["Ủng hộ", "/ung-ho"],
	),
});

// ── 13. SaaS / phần mềm thuê bao ────────────────────────────────────

export const SAAS_BLUEPRINT = pack({
	code: "saas",
	name: "Website SaaS / phần mềm thuê bao",
	description:
		"Website sản phẩm phần mềm thuê bao: tính năng, bảng giá, câu chuyện khách hàng, tài liệu hướng dẫn; đăng ký dùng thử đổ về CRM + marketing, hỗ trợ khách hàng và API mở rộng cho đối tác.",
	modules: [
		"customer-crm",
		"marketing-automation",
		"platform-seo",
		"support-warranty",
		"automation-api",
	],
	contentTypes: [
		ct("tinh-nang", "Tính năng", [
			f.text("mo-ta", "Mô tả tính năng", true),
			f.rich("noi-dung", "Chi tiết tính năng"),
			f.media("anh", "Ảnh minh họa"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("bang-gia", "Gói giá", [
			f.num("gia-thang", "Giá mỗi tháng (VNĐ)", true),
			f.rich("quyen-loi", "Quyền lợi gói", true),
			f.bool("pho-bien", "Gói phổ biến"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("cau-chuyen-khach-hang", "Câu chuyện khách hàng", [
			f.text("ten-khach", "Khách hàng", true),
			f.text("nganh", "Ngành nghề"),
			f.rich("noi-dung", "Câu chuyện", true),
			f.media("logo", "Logo khách hàng"),
		]),
		ct("tai-lieu-huong-dan", "Tài liệu hướng dẫn", [
			f.select(
				"nhom",
				"Nhóm tài liệu",
				["bat-dau", "nang-cao", "api", "cau-hoi-thuong-gap"],
				true,
			),
			f.rich("noi-dung", "Nội dung hướng dẫn", true),
		]),
	],
	theme: theme("#4f46e5", "#06b6d4", "#ffffff", "#1e1b4b", SANS, 16, 14),
	sampleEntries: [
		sample("tinh-nang", "tu-dong-hoa-quy-trinh", "Tự động hóa quy trình", {
			"mo-ta":
				"Thiết lập luồng phê duyệt và nhắc việc tự động cho cả đội.",
			"noi-dung": "<p>Tính năng mẫu từ gói saas.</p>",
			anh: img("saas", "tu-dong-hoa"),
			"thu-tu": 1,
		}),
		sample("bang-gia", "goi-tang-truong", "Gói Tăng trưởng", {
			"gia-thang": 499000,
			"quyen-loi":
				"<p>Tối đa 20 người dùng, báo cáo nâng cao, hỗ trợ ưu tiên.</p>",
			"pho-bien": true,
			"thu-tu": 2,
		}),
		sample(
			"cau-chuyen-khach-hang",
			"chuoi-ban-le-abc",
			"Chuỗi bán lẻ ABC giảm 40% thời gian xử lý đơn",
			{
				"ten-khach": "Chuỗi bán lẻ ABC",
				nganh: "Bán lẻ",
				"noi-dung": "<p>Câu chuyện khách hàng mẫu từ gói saas.</p>",
			},
		),
	],
	roles: [
		contentRole(["marketing-automation.read"]),
		role("tang-truong-san-pham", "Tăng trưởng sản phẩm", [
			"marketing-automation.read",
			"marketing-automation.manage",
			"customer-crm.read",
			"support-warranty.read",
			"automation-api.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Tính năng", "/tinh-nang"],
		["Bảng giá", "/bang-gia"],
		["Khách hàng", "/khach-hang"],
		["Tài liệu", "/tai-lieu"],
		["Dùng thử miễn phí", "/dung-thu"],
	),
});

// ── 14. B2B wholesale / bán sỉ đại lý ───────────────────────────────

export const B2B_WHOLESALE_BLUEPRINT = pack({
	code: "b2b-wholesale",
	name: "Website bán sỉ / đại lý B2B",
	description:
		"Website nhà phân phối, bán sỉ và mạng lưới đại lý: nhóm sản phẩm sỉ, chính sách đại lý, danh sách đại lý, tài liệu kỹ thuật; vận hành tái dùng b2b-sales, catalog/kho, cổng nhà cung cấp và công nợ.",
	modules: [
		"b2b-sales",
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"supplier-portal",
		"finance-receivables",
	],
	contentTypes: [
		ct("nhom-san-pham-si", "Nhóm sản phẩm sỉ", [
			f.text("mo-ta", "Mô tả nhóm sản phẩm", true),
			f.text("don-hang-toi-thieu", "Đơn hàng tối thiểu"),
			f.media("anh", "Ảnh nhóm sản phẩm"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("chinh-sach-dai-ly", "Chính sách đại lý", [
			f.select(
				"cap-dai-ly",
				"Cấp đại lý",
				["cap-1", "cap-2", "nha-phan-phoi"],
				true,
			),
			f.rich("noi-dung", "Nội dung chính sách", true),
			f.num("chiet-khau", "Chiết khấu (%)"),
		]),
		ct("dai-ly", "Đại lý", [
			f.text("khu-vuc", "Khu vực", true),
			f.text("dia-chi", "Địa chỉ"),
			f.text("dien-thoai", "Điện thoại"),
			f.bool("dai-ly-chinh-thuc", "Đại lý chính thức"),
		]),
		ct("tai-lieu-ky-thuat", "Tài liệu kỹ thuật", [
			f.text("mo-ta", "Mô tả tài liệu", true),
			f.media("tep-dinh-kem", "Tệp đính kèm"),
			f.select(
				"loai",
				"Loại tài liệu",
				["catalog", "huong-dan", "chung-chi", "bang-gia"],
				true,
			),
		]),
	],
	theme: theme("#334155", "#f97316", "#f8fafc", "#0f172a", SANS, 15, 6),
	sampleEntries: [
		sample(
			"nhom-san-pham-si",
			"vat-lieu-xay-dung",
			"Vật liệu xây dựng bán sỉ",
			{
				"mo-ta":
					"Xi măng, thép, gạch và vật liệu hoàn thiện giá sỉ cho đại lý.",
				"don-hang-toi-thieu": "Từ 10 triệu đồng/đơn",
				anh: img("b2b", "vat-lieu"),
				"thu-tu": 1,
			},
		),
		sample(
			"chinh-sach-dai-ly",
			"chinh-sach-cap-1",
			"Chính sách đại lý cấp 1",
			{
				"cap-dai-ly": "cap-1",
				"noi-dung":
					"<p>Chính sách mẫu từ gói b2b-wholesale: chiết khấu theo doanh số quý.</p>",
				"chiet-khau": 12,
			},
		),
		sample("dai-ly", "dai-ly-ha-noi", "Đại lý Hà Nội", {
			"khu-vuc": "Hà Nội và miền Bắc",
			"dia-chi": "Khu công nghiệp mẫu, Hà Nội",
			"dien-thoai": "0901234567",
			"dai-ly-chinh-thuc": true,
		}),
	],
	roles: [
		contentRole(["b2b-sales.read"]),
		role("quan-ly-kenh-phan-phoi", "Quản lý kênh phân phối", [
			"b2b-sales.read",
			"b2b-sales.manage",
			"catalog-inventory.read",
			"finance-receivables.read",
			"supplier-portal.read",
			"customer-crm.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Sản phẩm sỉ", "/san-pham-si"],
		["Chính sách đại lý", "/chinh-sach-dai-ly"],
		["Mạng lưới đại lý", "/dai-ly"],
		["Tài liệu", "/tai-lieu"],
		["Đăng ký đại lý", "/dang-ky-dai-ly"],
	),
});

// ── 15. Interior / construction ─────────────────────────────────────

export const INTERIOR_CONSTRUCTION_BLUEPRINT = pack({
	code: "interior-construction",
	name: "Website nội thất / xây dựng",
	description:
		"Website công ty nội thất, kiến trúc, xây dựng: dự án đã thi công, phong cách thiết kế, vật liệu, bài viết tư vấn; thi công quản lý bằng dự án/công việc, báo giá và khách hàng bằng CRM.",
	modules: [
		"projects-tasks",
		"catalog-inventory",
		"customer-crm",
		"documents-approvals",
		"platform-seo",
	],
	contentTypes: [
		ct("du-an-noi-that", "Dự án nội thất / xây dựng", [
			f.select(
				"loai-cong-trinh",
				"Loại công trình",
				["can-ho", "nha-pho", "biet-thu", "van-phong", "thuong-mai"],
				true,
			),
			f.text("dia-diem", "Địa điểm"),
			f.num("dien-tich", "Diện tích (m²)"),
			f.rich("mo-ta", "Mô tả dự án", true),
			f.media("anh", "Ảnh dự án"),
		]),
		ct("phong-cach", "Phong cách thiết kế", [
			f.text("mo-ta", "Mô tả phong cách", true),
			f.media("anh", "Ảnh minh họa"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("vat-lieu", "Vật liệu", [
			f.text("nhom", "Nhóm vật liệu", true),
			f.rich("mo-ta", "Mô tả vật liệu"),
			f.media("anh", "Ảnh vật liệu"),
		]),
		ct("bai-viet-tu-van", "Bài viết tư vấn", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
		]),
	],
	theme: theme("#78350f", "#a16207", "#fdfaf5", "#292524", SERIF, 16, 4),
	sampleEntries: [
		sample(
			"du-an-noi-that",
			"can-ho-hien-dai-quan-2",
			"Căn hộ hiện đại tại Quận 2",
			{
				"loai-cong-trinh": "can-ho",
				"dia-diem": "TP. Thủ Đức",
				"dien-tich": 86,
				"mo-ta":
					"<p>Dự án mẫu từ gói interior-construction: thi công trọn gói 45 ngày.</p>",
				anh: img("interior", "can-ho"),
			},
		),
		sample("phong-cach", "phong-cach-toi-gian", "Phong cách tối giản", {
			"mo-ta":
				"Không gian gọn gàng, màu trung tính và ánh sáng tự nhiên.",
			anh: img("interior", "toi-gian"),
			"thu-tu": 1,
		}),
		sample(
			"bai-viet-tu-van",
			"du-toan-thi-cong-can-ho",
			"Dự toán thi công căn hộ cần chuẩn bị những gì?",
			{
				"mo-ta":
					"Bài tư vấn mẫu giúp khách ước lượng ngân sách trước khi thi công.",
				"noi-dung": "<p>Nội dung mẫu từ gói interior-construction.</p>",
			},
		),
	],
	roles: [
		contentRole(["projects-tasks.read"]),
		role("quan-ly-du-an-thi-cong", "Quản lý dự án thi công", [
			"projects-tasks.read",
			"projects-tasks.manage",
			"catalog-inventory.read",
			"customer-crm.read",
			"documents-approvals.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Dự án", "/du-an"],
		["Phong cách", "/phong-cach"],
		["Vật liệu", "/vat-lieu"],
		["Tư vấn", "/bai-viet"],
		["Nhận báo giá", "/bao-gia"],
	),
});

// ── 16. Automotive / ô tô xe máy ────────────────────────────────────

export const AUTOMOTIVE_BLUEPRINT = pack({
	code: "automotive",
	name: "Website ô tô / xe máy",
	description:
		"Website đại lý ô tô, xe máy, gara: mẫu xe, dịch vụ bảo dưỡng, showroom, tin tức xe; bán xe và phụ tùng tái dùng catalog/POS, lịch bảo dưỡng bằng đặt lịch, thu cũ đổi mới bằng trade-in.",
	modules: [
		"catalog-inventory",
		"services-booking",
		"customer-crm",
		"pos-sales",
		"trade-in",
	],
	contentTypes: [
		ct("mau-xe", "Mẫu xe", [
			f.select(
				"loai-xe",
				"Loại xe",
				["o-to", "xe-may", "xe-dien", "xe-tai"],
				true,
			),
			f.num("gia-tu", "Giá từ (VNĐ)"),
			f.text("dong-co", "Động cơ / pin"),
			f.rich("mo-ta", "Mô tả mẫu xe", true),
			f.media("anh", "Ảnh xe"),
			f.bool("xe-moi-ra-mat", "Xe mới ra mắt"),
		]),
		ct("dich-vu-bao-duong", "Dịch vụ bảo dưỡng", [
			f.num("gia-tu", "Giá từ (VNĐ)"),
			f.rich("mo-ta", "Mô tả dịch vụ", true),
			f.num("thoi-gian-phut", "Thời gian dự kiến (phút)"),
		]),
		ct("showroom", "Showroom", [
			f.text("dia-chi", "Địa chỉ", true),
			f.text("dien-thoai", "Điện thoại"),
			f.text("gio-mo-cua", "Giờ mở cửa"),
			f.media("anh", "Ảnh showroom"),
		]),
		ct("tin-tuc-xe", "Tin tức xe", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
		]),
	],
	theme: theme("#111827", "#dc2626", "#f9fafb", "#111827", SANS, 16, 6),
	sampleEntries: [
		sample("mau-xe", "mau-suv-gia-dinh", "SUV gia đình 7 chỗ", {
			"loai-xe": "o-to",
			"gia-tu": 899000000,
			"dong-co": "2.0L xăng, hộp số tự động 8 cấp",
			"mo-ta":
				"<p>Mẫu xe mẫu từ gói automotive: 7 chỗ, gói an toàn chủ động.</p>",
			anh: img("automotive", "suv"),
			"xe-moi-ra-mat": true,
		}),
		sample("dich-vu-bao-duong", "bao-duong-dinh-ky", "Bảo dưỡng định kỳ", {
			"gia-tu": 650000,
			"mo-ta":
				"<p>Thay dầu, kiểm tra phanh, lốp và hệ thống điện theo mốc km.</p>",
			"thoi-gian-phut": 90,
		}),
		sample("showroom", "showroom-trung-tam", "Showroom trung tâm", {
			"dia-chi": "789 Đại lộ mẫu, TP. Hồ Chí Minh",
			"dien-thoai": "0901234567",
			"gio-mo-cua": "08:00 – 20:00 hằng ngày",
		}),
	],
	roles: [
		contentRole(["catalog-inventory.read"]),
		role("tu-van-ban-xe", "Tư vấn bán xe", [
			"catalog-inventory.read",
			"pos-sales.read",
			"pos-sales.manage",
			"customer-crm.read",
			"customer-crm.manage",
			"services-booking.read",
			"trade-in.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Mẫu xe", "/mau-xe"],
		["Bảo dưỡng", "/bao-duong"],
		["Showroom", "/showroom"],
		["Tin tức xe", "/tin-tuc"],
		["Đăng ký lái thử", "/lai-thu"],
	),
});

// ── 17. Events / sự kiện vé ─────────────────────────────────────────

export const EVENTS_BLUEPRINT = pack({
	code: "events",
	name: "Website sự kiện / vé",
	description:
		"Website sự kiện, hội nghị, biểu diễn: sự kiện, diễn giả/nghệ sĩ, nhà tài trợ, địa điểm; đăng ký và bán vé tái dùng đặt lịch + POS, nhắc lịch và chăm sóc người tham dự bằng marketing + CRM.",
	modules: [
		"services-booking",
		"pos-sales",
		"marketing-automation",
		"customer-crm",
	],
	contentTypes: [
		ct("su-kien", "Sự kiện", [
			f.date("ngay-dien-ra", "Ngày diễn ra", true),
			f.text("dia-diem", "Địa điểm", true),
			f.num("gia-ve-tu", "Giá vé từ (VNĐ)"),
			f.rich("mo-ta", "Mô tả sự kiện", true),
			f.media("anh", "Ảnh sự kiện"),
			f.bool("noi-bat", "Sự kiện nổi bật"),
		]),
		ct("dien-gia", "Diễn giả / nghệ sĩ", [
			f.text("chuc-danh", "Chức danh / vai trò", true),
			f.rich("tieu-su", "Tiểu sử"),
			f.media("anh-chan-dung", "Ảnh chân dung"),
		]),
		ct("nha-tai-tro-su-kien", "Nhà tài trợ sự kiện", [
			f.select(
				"hang-tai-tro",
				"Hạng tài trợ",
				["kim-cuong", "vang", "bac", "dong-hanh"],
				true,
			),
			f.media("logo", "Logo"),
		]),
		ct("dia-diem", "Địa điểm tổ chức", [
			f.text("dia-chi", "Địa chỉ", true),
			f.num("suc-chua", "Sức chứa (khách)"),
			f.media("anh", "Ảnh địa điểm"),
		]),
	],
	theme: theme("#be185d", "#7c3aed", "#fff7fb", "#500724", SANS, 16, 16),
	sampleEntries: [
		sample(
			"su-kien",
			"hoi-nghi-cong-nghe",
			"Hội nghị công nghệ thường niên",
			{
				"ngay-dien-ra": "2027-03-20",
				"dia-diem": "Trung tâm hội nghị mẫu, Hà Nội",
				"gia-ve-tu": 500000,
				"mo-ta":
					"<p>Sự kiện mẫu từ gói events: 20 diễn giả, 1.000 người tham dự.</p>",
				anh: img("events", "hoi-nghi"),
				"noi-bat": true,
			},
		),
		sample("dien-gia", "dien-gia-mau", "Diễn giả mẫu", {
			"chuc-danh": "Giám đốc sản phẩm",
			"tieu-su": "<p>Tiểu sử diễn giả mẫu từ gói events.</p>",
		}),
		sample("dia-diem", "trung-tam-hoi-nghi-mau", "Trung tâm hội nghị mẫu", {
			"dia-chi": "Số 1 Đường mẫu, Hà Nội",
			"suc-chua": 1200,
		}),
	],
	roles: [
		contentRole(["services-booking.read"]),
		role("ban-to-chuc-su-kien", "Ban tổ chức sự kiện", [
			"services-booking.read",
			"services-booking.manage",
			"pos-sales.read",
			"marketing-automation.read",
			"customer-crm.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Sự kiện", "/su-kien"],
		["Diễn giả", "/dien-gia"],
		["Nhà tài trợ", "/nha-tai-tro"],
		["Địa điểm", "/dia-diem"],
		["Mua vé", "/mua-ve"],
	),
});

// ── 18. Membership / thành viên cộng đồng ───────────────────────────

export const MEMBERSHIP_BLUEPRINT = pack({
	code: "membership",
	name: "Website thành viên / cộng đồng",
	description:
		"Website câu lạc bộ, hội viên, cộng đồng trả phí: gói thành viên, quyền lợi, sự kiện thành viên, câu chuyện thành viên; cổng tự phục vụ cho hội viên và chăm sóc bằng CRM + marketing.",
	modules: [
		"customer-self-service",
		"customer-crm",
		"marketing-automation",
		"pos-sales",
	],
	contentTypes: [
		ct("goi-thanh-vien", "Gói thành viên", [
			f.num("gia-nam", "Giá mỗi năm (VNĐ)", true),
			f.rich("quyen-loi", "Quyền lợi gói", true),
			f.bool("pho-bien", "Gói phổ biến"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("quyen-loi", "Quyền lợi hội viên", [
			f.text("mo-ta", "Mô tả quyền lợi", true),
			f.media("anh", "Ảnh minh họa"),
			f.num("thu-tu", "Thứ tự hiển thị"),
		]),
		ct("su-kien-thanh-vien", "Sự kiện thành viên", [
			f.date("ngay-dien-ra", "Ngày diễn ra", true),
			f.text("dia-diem", "Địa điểm"),
			f.rich("mo-ta", "Mô tả sự kiện", true),
			f.bool("chi-thanh-vien", "Chỉ dành cho thành viên"),
		]),
		ct("cau-chuyen-thanh-vien", "Câu chuyện thành viên", [
			f.text("ten-thanh-vien", "Tên thành viên", true),
			f.rich("noi-dung", "Câu chuyện", true),
			f.media("anh-chan-dung", "Ảnh chân dung"),
		]),
	],
	theme: theme("#065f46", "#d97706", "#f7fdf9", "#022c22", SERIF, 16, 12),
	sampleEntries: [
		sample("goi-thanh-vien", "goi-vang", "Gói Vàng", {
			"gia-nam": 5000000,
			"quyen-loi":
				"<p>Tham dự mọi sự kiện, phòng chờ riêng và ưu đãi đối tác.</p>",
			"pho-bien": true,
			"thu-tu": 2,
		}),
		sample(
			"su-kien-thanh-vien",
			"gap-mat-thanh-vien",
			"Gặp mặt thành viên đầu năm",
			{
				"ngay-dien-ra": "2027-01-10",
				"dia-diem": "Câu lạc bộ mẫu, TP. Hồ Chí Minh",
				"mo-ta":
					"<p>Sự kiện mẫu từ gói membership dành cho hội viên.</p>",
				"chi-thanh-vien": true,
			},
		),
		sample(
			"cau-chuyen-thanh-vien",
			"thanh-vien-mau",
			"Anh Tuấn — thành viên 3 năm",
			{
				"ten-thanh-vien": "Anh Tuấn",
				"noi-dung":
					"<p>Câu chuyện thành viên mẫu từ gói membership.</p>",
			},
		),
	],
	roles: [
		contentRole(["customer-crm.read"]),
		role("quan-ly-hoi-vien", "Quản lý hội viên", [
			"customer-crm.read",
			"customer-crm.manage",
			"customer-self-service.read",
			"marketing-automation.read",
			"pos-sales.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Gói thành viên", "/goi-thanh-vien"],
		["Quyền lợi", "/quyen-loi"],
		["Sự kiện", "/su-kien"],
		["Cộng đồng", "/cong-dong"],
		["Đăng ký thành viên", "/dang-ky"],
	),
});

// ── 19. Fashion store / thời trang ──────────────────────────────────

export const FASHION_STORE_BLUEPRINT = pack({
	code: "fashion-store",
	name: "Website thời trang",
	description:
		"Shop thời trang, giày dép, phụ kiện: bộ sưu tập, lookbook, bài viết phong cách, ưu đãi; bán hàng tái dùng catalog/kho, POS, CRM, SEO sản phẩm, marketing và bán đa kênh omnichannel.",
	modules: [
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"product-seo",
		"marketing-automation",
		"omnichannel",
	],
	contentTypes: [
		ct("bo-suu-tap", "Bộ sưu tập", [
			f.select(
				"mua",
				"Mùa",
				["xuan-he", "thu-dong", "le-hoi", "gioi-han"],
				true,
			),
			f.rich("mo-ta", "Mô tả bộ sưu tập", true),
			f.media("anh", "Ảnh bộ sưu tập"),
			f.bool("dang-mo-ban", "Đang mở bán"),
		]),
		ct("lookbook", "Lookbook", [
			f.text("bo-suu-tap", "Bộ sưu tập", true),
			f.rich("mo-ta", "Mô tả phối đồ"),
			f.media("anh", "Ảnh lookbook"),
		]),
		ct("bai-viet-phong-cach", "Bài viết phong cách", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
		]),
		ct("uu-dai", "Ưu đãi", [
			f.text("mo-ta", "Mô tả ưu đãi", true),
			f.date("ngay-ket-thuc", "Ngày kết thúc"),
			f.media("anh", "Ảnh ưu đãi"),
		]),
	],
	theme: theme("#18181b", "#e11d48", "#ffffff", "#18181b", SANS, 15, 2),
	sampleEntries: [
		sample("bo-suu-tap", "bo-suu-tap-xuan-he", "Bộ sưu tập Xuân – Hè", {
			mua: "xuan-he",
			"mo-ta":
				"<p>Bộ sưu tập mẫu từ gói fashion-store: chất liệu thoáng mát, màu pastel.</p>",
			anh: img("fashion", "xuan-he"),
			"dang-mo-ban": true,
		}),
		sample("lookbook", "phoi-do-di-lam", "Phối đồ đi làm thanh lịch", {
			"bo-suu-tap": "Bộ sưu tập Xuân – Hè",
			"mo-ta":
				"<p>Lookbook mẫu: blazer sáng màu phối quần tây ống đứng.</p>",
			anh: img("fashion", "lookbook"),
		}),
		sample("uu-dai", "sale-cuoi-mua", "Sale cuối mùa đến 50%", {
			"mo-ta":
				"Giảm giá bộ sưu tập mùa trước, áp dụng online và tại cửa hàng.",
			"ngay-ket-thuc": "2027-02-15",
		}),
	],
	roles: [
		contentRole(["catalog-inventory.read"]),
		role("quan-ly-cua-hang-thoi-trang", "Quản lý cửa hàng thời trang", [
			"catalog-inventory.read",
			"catalog-inventory.manage",
			"pos-sales.read",
			"pos-sales.manage",
			"omnichannel.read",
			"customer-crm.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Bộ sưu tập", "/bo-suu-tap"],
		["Sản phẩm", "/san-pham"],
		["Lookbook", "/lookbook"],
		["Phong cách", "/bai-viet"],
		["Ưu đãi", "/uu-dai"],
	),
});

// ── 20. Cosmetics store / mỹ phẩm làm đẹp ───────────────────────────

export const COSMETICS_STORE_BLUEPRINT = pack({
	code: "cosmetics-store",
	name: "Website mỹ phẩm / làm đẹp",
	description:
		"Shop mỹ phẩm, chăm sóc da, làm đẹp: dòng sản phẩm, liệu trình làm đẹp, chuyên gia, bài viết làm đẹp; bán hàng tái dùng catalog/POS/CRM/SEO/marketing, đặt lịch tư vấn và livestream bán hàng.",
	modules: [
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"product-seo",
		"marketing-automation",
		"services-booking",
		"social-live-commerce",
	],
	contentTypes: [
		ct("dong-san-pham", "Dòng sản phẩm", [
			f.select(
				"nhom",
				"Nhóm sản phẩm",
				[
					"cham-soc-da",
					"trang-diem",
					"cham-soc-toc",
					"nuoc-hoa",
					"thuc-pham-chuc-nang",
				],
				true,
			),
			f.rich("mo-ta", "Mô tả dòng sản phẩm", true),
			f.media("anh", "Ảnh dòng sản phẩm"),
		]),
		ct("lieu-trinh-lam-dep", "Liệu trình làm đẹp", [
			f.num("so-buoi", "Số buổi"),
			f.num("gia", "Giá tham khảo (VNĐ)"),
			f.rich("mo-ta", "Mô tả liệu trình", true),
			f.media("anh", "Ảnh liệu trình"),
		]),
		ct("chuyen-gia-lam-dep", "Chuyên gia làm đẹp", [
			f.text("chuyen-mon", "Chuyên môn", true),
			f.rich("tieu-su", "Tiểu sử"),
			f.media("anh-chan-dung", "Ảnh chân dung"),
		]),
		ct("bai-viet-lam-dep", "Bài viết làm đẹp", [
			f.text("mo-ta", "Mô tả ngắn", true),
			f.rich("noi-dung", "Nội dung", true),
			f.media("anh-bia", "Ảnh bìa"),
			f.text("tac-gia", "Tác giả"),
		]),
	],
	theme: theme("#9d174d", "#f59e0b", "#fffafc", "#500724", SERIF, 16, 18),
	sampleEntries: [
		sample(
			"dong-san-pham",
			"cham-soc-da-nhay-cam",
			"Chăm sóc da nhạy cảm",
			{
				nhom: "cham-soc-da",
				"mo-ta":
					"<p>Dòng sản phẩm mẫu từ gói cosmetics-store: dịu nhẹ, không hương liệu.</p>",
				anh: img("cosmetics", "da-nhay-cam"),
			},
		),
		sample(
			"lieu-trinh-lam-dep",
			"phuc-hoi-da-6-buoi",
			"Liệu trình phục hồi da 6 buổi",
			{
				"so-buoi": 6,
				gia: 3600000,
				"mo-ta":
					"<p>Liệu trình mẫu: cấp ẩm và phục hồi hàng rào bảo vệ da.</p>",
			},
		),
		sample(
			"bai-viet-lam-dep",
			"chong-nang-dung-cach",
			"Chống nắng đúng cách mỗi ngày",
			{
				"mo-ta":
					"Bài viết mẫu hướng dẫn lượng kem chống nắng và thời điểm thoa lại.",
				"noi-dung":
					"<p>Nội dung mẫu từ gói cosmetics-store, sửa trong admin dùng chung.</p>",
				"tac-gia": "Chuyên gia làm đẹp",
			},
		),
	],
	roles: [
		contentRole(["catalog-inventory.read"]),
		role("quan-ly-cua-hang-my-pham", "Quản lý cửa hàng mỹ phẩm", [
			"catalog-inventory.read",
			"catalog-inventory.manage",
			"pos-sales.read",
			"pos-sales.manage",
			"customer-crm.read",
			"services-booking.read",
			"social-live-commerce.read",
		]),
	],
	menu: menu(
		["Trang chủ", "/"],
		["Sản phẩm", "/san-pham"],
		["Dòng sản phẩm", "/dong-san-pham"],
		["Liệu trình", "/lieu-trinh"],
		["Chuyên gia", "/chuyen-gia"],
		["Làm đẹp", "/bai-viet"],
	),
});

/**
 * The market package library registered into WebsitePacksService at
 * startup, alongside the original news/ecommerce packs. Industry
 * modules (media-publishing, real-estate, classifieds) register their
 * own blueprints (news-pro, real-estate, classifieds) separately.
 */
export const BLUEPRINT_LIBRARY: readonly WebsiteBlueprint[] = [
	CORPORATE_BLUEPRINT,
	LANDING_PAGE_BLUEPRINT,
	PORTFOLIO_BLUEPRINT,
	RESTAURANT_BLUEPRINT,
	SPA_BOOKING_BLUEPRINT,
	CLINIC_BLUEPRINT,
	EDUCATION_BLUEPRINT,
	HOTEL_TRAVEL_BLUEPRINT,
	MARKETPLACE_BLUEPRINT,
	DIRECTORY_BLUEPRINT,
	JOBS_BLUEPRINT,
	NONPROFIT_BLUEPRINT,
	SAAS_BLUEPRINT,
	B2B_WHOLESALE_BLUEPRINT,
	INTERIOR_CONSTRUCTION_BLUEPRINT,
	AUTOMOTIVE_BLUEPRINT,
	EVENTS_BLUEPRINT,
	MEMBERSHIP_BLUEPRINT,
	FASHION_STORE_BLUEPRINT,
	COSMETICS_STORE_BLUEPRINT,
];
