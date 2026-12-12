/**
 * Pricing-page content for /bang-gia, bilingual vi/en.
 *
 * Budget and timeline ranges mirror the estimator base ranges in
 * premium.tsx (EST_TYPES) before scale/design/feature factors:
 * website 15–45M VND / 2–5 weeks, e-commerce 35–120M / 4–10,
 * ERP 90–350M / 8–20, app 80–300M / 8–18, platform 180–700M / 12–30.
 * Every range is a reference only; the binding quote is issued after
 * a scope survey and the Figma design are agreed. No fixed prices,
 * no invented customers or reviews, no competitor comparisons.
 */
import type { Localized } from "./language";

export type { Localized };

export interface PricingLink {
	slug: string;
	label: Localized;
}

export interface PricingPackage {
	id: "starter" | "business" | "platform" | "erp";
	name: Localized;
	tagline: Localized;
	/** Reference budget in million VND, same base as the estimator. */
	budgetMillionVnd: [number, number];
	/** Reference timeline in weeks, same base as the estimator. */
	weeks: [number, number];
	estimatorType: Localized;
	popular?: boolean;
	forWhom: Localized;
	includes: Localized[];
	excludes: Localized[];
	/** Real module slugs from products.ts, linked to /san-pham/<slug>. */
	modules: PricingLink[];
	/** Real industry slugs from content.ts, linked to /giai-phap/<slug>. */
	industries: PricingLink[];
	maintenance: Localized;
}

const L = (vi: string, en: string): Localized => ({ vi, en });

export const PRICING_PACKAGES: PricingPackage[] = [
	{
		id: "starter",
		name: L("Starter", "Starter"),
		tagline: L(
			"Website giới thiệu / cửa hàng nhỏ, làm đúng ngay từ đầu",
			"Brochure site / small shop, built right from day one",
		),
		budgetMillionVnd: [3, 45],
		weeks: [2, 5],
		estimatorType: L("Website", "Website"),
		forWhom: L(
			"Doanh nghiệp, thương hiệu, nhà hàng, salon, showroom cần website giới thiệu chuyên nghiệp, có trang dịch vụ/sản phẩm, bài viết và kênh liên hệ rõ ràng — chưa cần bán hàng trực tuyến phức tạp.",
			"Businesses, brands, restaurants, salons and showrooms that need a professional brochure site with service/product pages, articles and clear contact channels — without complex online selling yet.",
		),
		includes: [
			L("Frontend code tay theo Figma riêng của bạn, không WordPress", "Hand-coded frontend from your own Figma design, no WordPress"),
			L("Trang giới thiệu, dịch vụ/sản phẩm, bài viết, liên hệ", "Company, service/product, article and contact pages"),
			L("Admin quản trị nội dung trên nền CORE của MER", "Content admin on the MER CORE foundation"),
			L("SEO chuẩn Google, tốc độ tải và hiển thị mobile được kiểm tra", "Google-ready SEO, checked load speed and mobile rendering"),
			L("Nút Zalo/Messenger và biểu mẫu liên hệ nhận yêu cầu", "Zalo/Messenger buttons and a lead-capture contact form"),
			L("Bàn giao kèm hướng dẫn sử dụng admin", "Handover with admin usage guidance"),
		],
		excludes: [
			L("Giỏ hàng, thanh toán trực tuyến, quản lý đơn hàng", "Cart, online payments and order management"),
			L("POS, kho, đa chi nhánh, phân quyền sâu", "POS, inventory, multi-branch and deep permissions"),
			L("Ứng dụng di động riêng", "A separate mobile app"),
		],
		modules: [
			{ slug: "content-cms", label: L("Quản trị nội dung", "Content CMS") },
			{ slug: "media-publishing", label: L("Thư viện media & xuất bản", "Media & publishing") },
			{ slug: "platform-seo", label: L("SEO nền tảng", "Platform SEO") },
			{ slug: "user-accounts", label: L("Tài khoản & phân quyền", "Accounts & permissions") },
		],
		industries: [
			{ slug: "tin-tuc-noi-dung", label: L("Tin tức & nội dung", "News & content") },
			{ slug: "fnb-dich-vu", label: L("F&B & dịch vụ", "F&B & services") },
			{ slug: "salon-spa", label: L("Salon & spa", "Salon & spa") },
			{ slug: "noi-that-gia-dung", label: L("Nội thất & gia dụng", "Furniture & home") },
		],
		maintenance: L(
			"Bảo hành hạng mục đã bàn giao theo thỏa thuận; bảo trì cơ bản gồm theo dõi vận hành, sao lưu định kỳ và hỗ trợ kỹ thuật. Điều kiện cụ thể ghi trong thỏa thuận dự án.",
			"Warranty on handed-over items per the agreement; basic maintenance covers operations monitoring, periodic backups and technical support. Specific terms are recorded in the project agreement.",
		),
	},
	{
		id: "business",
		name: L("Business", "Business"),
		tagline: L(
			"Thương mại điện tử / chuỗi cửa hàng / vận hành thật",
			"E-commerce / store chains / real operations",
		),
		budgetMillionVnd: [30, 150],
		weeks: [4, 10],
		estimatorType: L("Thương mại điện tử", "E-commerce"),
		popular: true,
		forWhom: L(
			"Cửa hàng và chuỗi bán lẻ muốn bán hàng trực tuyến thật: sản phẩm, giỏ hàng, thanh toán, đơn hàng, khách hàng, kho và kênh bán vận hành trên một hệ thống thay vì nhiều công cụ rời rạc.",
			"Shops and retail chains that want to truly sell online: products, cart, payments, orders, customers, inventory and sales channels running on one system instead of scattered tools.",
		),
		includes: [
			L("Mọi thứ của Starter, cộng nền bán hàng hoàn chỉnh", "Everything in Starter, plus a complete selling foundation"),
			L("Danh mục, sản phẩm, giỏ hàng, đặt hàng và quản lý đơn", "Catalog, products, cart, checkout and order management"),
			L("Thanh toán cổng/ví/QR ngân hàng và đối soát theo phạm vi chốt", "Gateway, wallet and bank-QR payments with reconciliation, per agreed scope"),
			L("CRM khách hàng, khuyến mãi và chăm sóc sau mua", "Customer CRM, promotions and after-sales care"),
			L("Kho, POS và bán đa kênh khi phạm vi yêu cầu", "Inventory, POS and omnichannel selling when the scope requires it"),
			L("Song ngữ Việt/Anh và SEO cho trang sản phẩm/danh mục", "Vietnamese/English bilingual content and SEO for product/category pages"),
		],
		excludes: [
			L("Kế toán, lương, sản xuất và quy trình ERP toàn doanh nghiệp", "Accounting, payroll, manufacturing and company-wide ERP processes"),
			L("Nền tảng đa website/đa thương hiệu cho nhiều khách hàng", "A multi-site, multi-brand platform for many tenants"),
			L("Ứng dụng di động riêng (báo giá theo phạm vi app)", "A separate mobile app (quoted under the app scope)"),
		],
		modules: [
			{ slug: "catalog-inventory", label: L("Danh mục & tồn kho", "Catalog & inventory") },
			{ slug: "pos-sales", label: L("POS bán hàng", "POS sales") },
			{ slug: "payment-gateways", label: L("Cổng thanh toán", "Payment gateways") },
			{ slug: "wallet-payments", label: L("Ví điện tử", "Wallet payments") },
			{ slug: "bank-qr-payments", label: L("QR ngân hàng", "Bank QR payments") },
			{ slug: "customer-crm", label: L("CRM khách hàng", "Customer CRM") },
			{ slug: "omnichannel", label: L("Bán đa kênh", "Omnichannel") },
			{ slug: "delivery-cod", label: L("Giao hàng & COD", "Delivery & COD") },
		],
		industries: [
			{ slug: "thuong-mai-dien-tu", label: L("Thương mại điện tử", "E-commerce") },
			{ slug: "thoi-trang", label: L("Thời trang", "Fashion") },
			{ slug: "my-pham-lam-dep", label: L("Mỹ phẩm & làm đẹp", "Cosmetics & beauty") },
			{ slug: "tap-hoa-sieu-thi-mini", label: L("Tạp hóa & siêu thị mini", "Grocery & mini supermarket") },
		],
		maintenance: L(
			"Bảo trì dài hạn theo thỏa thuận: theo dõi vận hành bán hàng, sao lưu dữ liệu định kỳ, cập nhật nền tảng theo đợt và tư vấn nâng cấp khi quy mô thay đổi.",
			"Long-term maintenance per the agreement: sales-operations monitoring, periodic data backups, platform updates in waves and upgrade advice as your scale changes.",
		),
	},
	{
		id: "platform",
		name: L("Platform", "Platform"),
		tagline: L(
			"Nền tảng riêng để dựng nhiều website/sản phẩm số",
			"Your own platform for building many websites/digital products",
		),
		budgetMillionVnd: [150, 1200],
		weeks: [12, 30],
		estimatorType: L("Nền tảng (platform)", "Platform"),
		forWhom: L(
			"Doanh nghiệp hoặc đơn vị sản phẩm muốn sở hữu một nền tảng riêng theo công thức CORE bắt buộc + pack ngành + module chọn thêm + frontend riêng theo Figma cho từng website, thêm/gỡ module theo nhu cầu mà không xây lại backend/admin.",
			"Companies or product teams that want their own platform built on the mandatory CORE + industry packs + add-on modules + a bespoke Figma frontend per site, adding or removing modules as needed without rebuilding the backend/admin.",
		),
		includes: [
			L("CORE nền tảng: tài khoản, phân quyền, cấu hình theo site", "Platform CORE: accounts, permissions, per-site configuration"),
			L("Pack ngành/blueprint và module nghiệp vụ chọn theo nhu cầu", "Industry packs/blueprints and business modules picked to need"),
			L("Frontend riêng theo Figma cho từng website/thương hiệu", "A bespoke Figma frontend for each website/brand"),
			L("API headless và điểm mở rộng cho tích hợp bên ngoài", "Headless API and extension points for external integrations"),
			L("Bật/tắt module theo site, tùy biến bằng cấu hình thay vì fork lõi", "Per-site module toggles, customization by configuration instead of forking the core"),
			L("Quy trình cấp phát site, checklist bàn giao và vận hành", "Site provisioning process, handover checklist and operations"),
		],
		excludes: [
			L("Nội dung, hình ảnh và vận hành kinh doanh của từng website con", "Content, imagery and business operations of each child site"),
			L("Ứng dụng di động riêng cho từng thương hiệu (báo giá theo phạm vi app)", "Separate mobile apps per brand (quoted under the app scope)"),
			L("Tích hợp bên thứ ba ngoài danh sách đã khảo sát và chốt", "Third-party integrations outside the surveyed, agreed list"),
		],
		modules: [
			{ slug: "platform-core", label: L("Lõi nền tảng", "Platform core") },
			{ slug: "site-builder", label: L("Dựng website", "Site builder") },
			{ slug: "website-packs", label: L("Pack website theo ngành", "Industry website packs") },
			{ slug: "customization-engine", label: L("Engine tùy biến", "Customization engine") },
			{ slug: "extension-sdk", label: L("SDK mở rộng", "Extension SDK") },
			{ slug: "headless-api", label: L("API headless", "Headless API") },
			{ slug: "site-operations", label: L("Vận hành site", "Site operations") },
		],
		industries: [
			{ slug: "nen-tang-tuy-bien", label: L("Nền tảng tùy biến", "Custom platform") },
			{ slug: "bat-dong-san", label: L("Bất động sản", "Real estate") },
			{ slug: "dang-tin-rao-vat", label: L("Đăng tin & rao vặt", "Classifieds") },
			{ slug: "tin-tuc-noi-dung", label: L("Tin tức & nội dung", "News & content") },
		],
		maintenance: L(
			"Đồng hành vận hành dài hạn theo thỏa thuận: cập nhật CORE/pack theo đợt, kiểm tra tính nguyên vẹn từng site, sao lưu và hỗ trợ mở rộng module khi nhu cầu tăng.",
			"Long-term operations partnership per the agreement: CORE/pack updates in waves, per-site integrity checks, backups and support for adding modules as needs grow.",
		),
	},
	{
		id: "erp",
		name: L("ERP doanh nghiệp", "Enterprise ERP"),
		tagline: L(
			"Vận hành doanh nghiệp trên một hệ thống: bán hàng, kho, tài chính, nhân sự",
			"Company operations on one system: sales, inventory, finance, HR",
		),
		budgetMillionVnd: [80, 2000],
		weeks: [8, 20],
		estimatorType: L("ERP", "ERP"),
		forWhom: L(
			"Doanh nghiệp bán lẻ, phân phối hoặc dịch vụ nhiều chi nhánh/kho đang vận hành bằng bảng tính và công cụ rời, cần một hệ thống thống nhất cho bán hàng, mua hàng, kho, kế toán/tài chính, nhân sự và báo cáo quản trị.",
			"Retail, distribution or service companies with multiple branches/warehouses running on spreadsheets and disconnected tools, needing one unified system for sales, purchasing, inventory, accounting/finance, HR and management reporting.",
		),
		includes: [
			L("Khảo sát quy trình và chọn module theo nghiệp vụ thật", "Process survey and module selection based on real operations"),
			L("Bán hàng/POS, mua hàng, kho và điều chuyển giữa chi nhánh", "Sales/POS, purchasing, inventory and inter-branch transfers"),
			L("Kế toán, công nợ/tài chính và báo cáo quản trị", "Accounting, receivables/finance and management reporting"),
			L("Nhân sự, lương và phân quyền theo vai trò/chi nhánh", "HR, payroll and role/branch-based permissions"),
			L("Admin nghiệp vụ chuyên nghiệp: dashboard, danh sách, chi tiết, cài đặt", "Professional business admin: dashboards, lists, detail pages, settings"),
			L("Dữ liệu thật trong cơ sở dữ liệu, sao lưu và kiểm thử theo module", "Real data in the database, backups and per-module testing"),
		],
		excludes: [
			L("Website bán hàng/ứng dụng khách hàng nếu không nằm trong phạm vi chốt", "Customer-facing storefront/app unless included in the agreed scope"),
			L("Chuyển đổi dữ liệu lịch sử ngoài phạm vi khảo sát đã thống nhất", "Historical data migration beyond the surveyed, agreed scope"),
			L("Phần cứng POS, máy in, thiết bị kho và chi phí dịch vụ bên thứ ba", "POS hardware, printers, warehouse devices and third-party service fees"),
		],
		modules: [
			{ slug: "pos-sales", label: L("POS bán hàng", "POS sales") },
			{ slug: "purchasing", label: L("Mua hàng", "Purchasing") },
			{ slug: "advanced-warehouse", label: L("Kho nâng cao", "Advanced warehouse") },
			{ slug: "accounting", label: L("Kế toán", "Accounting") },
			{ slug: "finance-receivables", label: L("Tài chính & công nợ", "Finance & receivables") },
			{ slug: "hrm-payroll", label: L("Nhân sự & lương", "HR & payroll") },
			{ slug: "reporting-alerts", label: L("Báo cáo & cảnh báo", "Reporting & alerts") },
			{ slug: "multi-company", label: L("Đa công ty/chi nhánh", "Multi-company/branch") },
		],
		industries: [
			{ slug: "ban-le-erp", label: L("Bán lẻ & ERP", "Retail & ERP") },
			{ slug: "dien-thoai-dien-may", label: L("Điện thoại & điện máy", "Phones & electronics") },
			{ slug: "nha-thuoc", label: L("Nhà thuốc", "Pharmacy") },
			{ slug: "vat-lieu-xay-dung", label: L("Vật liệu xây dựng", "Building materials") },
		],
		maintenance: L(
			"Bảo hành theo phạm vi bàn giao và thỏa thuận; bảo trì dài hạn gồm theo dõi vận hành, sao lưu định kỳ, cập nhật nền tảng và tư vấn mở rộng module khi doanh nghiệp lớn lên.",
			"Warranty per the handed-over scope and agreement; long-term maintenance covers operations monitoring, periodic backups, platform updates and module-expansion advice as the company grows.",
		),
	},
];

/** Interactive comparison table: one cell per package id. */
export interface ComparisonRow {
	label: Localized;
	cells: Record<PricingPackage["id"], Localized>;
}

const YES = L("Có", "Included");
const NO = L("—", "—");
const OPTION = L("Theo phạm vi chốt", "Per agreed scope");

export const PRICING_COMPARISON: ComparisonRow[] = [
	{
		label: L("Ngân sách tham khảo", "Reference budget"),
		cells: {
			starter: L("3–45 triệu VNĐ", "VND 3–45 million"),
			business: L("30–150 triệu VNĐ", "VND 30–150 million"),
			platform: L("150 triệu – 1,2 tỷ VNĐ", "VND 150 million – 1.2 billion"),
			erp: L("80 triệu – 2 tỷ VNĐ", "VND 80 million – 2 billion"),
		},
	},
	{
		label: L("Thời gian tham khảo", "Reference timeline"),
		cells: {
			starter: L("2–5 tuần", "2–5 weeks"),
			business: L("4–10 tuần", "4–10 weeks"),
			platform: L("12–30 tuần", "12–30 weeks"),
			erp: L("8–20 tuần", "8–20 weeks"),
		},
	},
	{
		label: L("Frontend code tay theo Figma, không WordPress", "Hand-coded Figma frontend, no WordPress"),
		cells: { starter: YES, business: YES, platform: YES, erp: OPTION },
	},
	{
		label: L("Admin quản trị nội dung (CORE)", "Content admin (CORE)"),
		cells: { starter: YES, business: YES, platform: YES, erp: YES },
	},
	{
		label: L("Bán hàng trực tuyến, giỏ hàng, đơn hàng", "Online selling, cart, orders"),
		cells: { starter: NO, business: YES, platform: OPTION, erp: OPTION },
	},
	{
		label: L("Thanh toán cổng/ví/QR và đối soát", "Gateway/wallet/QR payments & reconciliation"),
		cells: { starter: NO, business: OPTION, platform: OPTION, erp: OPTION },
	},
	{
		label: L("POS, kho, đa chi nhánh", "POS, inventory, multi-branch"),
		cells: { starter: NO, business: OPTION, platform: OPTION, erp: YES },
	},
	{
		label: L("Kế toán, tài chính, nhân sự, báo cáo quản trị", "Accounting, finance, HR, management reporting"),
		cells: { starter: NO, business: NO, platform: OPTION, erp: YES },
	},
	{
		label: L("Nhiều website/thương hiệu trên một nền tảng", "Many websites/brands on one platform"),
		cells: { starter: NO, business: NO, platform: YES, erp: OPTION },
	},
	{
		label: L("API và tích hợp bên ngoài", "API and external integrations"),
		cells: { starter: OPTION, business: OPTION, platform: YES, erp: OPTION },
	},
	{
		label: L("Song ngữ Việt/Anh, SEO chuẩn Google", "Vietnamese/English, Google-ready SEO"),
		cells: { starter: YES, business: YES, platform: YES, erp: OPTION },
	},
	{
		label: L("Bảo hành theo thỏa thuận, bảo trì dài hạn", "Warranty per agreement, long-term maintenance"),
		cells: { starter: YES, business: YES, platform: YES, erp: YES },
	},
];

/** What moves a quote up or down from the reference range. */
export const PRICE_FACTORS_UP: { title: Localized; body: Localized }[] = [
	{
		title: L("Quy mô và số lượng nghiệp vụ", "Scale and number of workflows"),
		body: L(
			"Nhiều chi nhánh/kho, nhiều vai trò phân quyền, nhiều trạng thái đơn hàng hay quy trình phê duyệt đều làm tăng khảo sát, phát triển và kiểm thử.",
			"More branches/warehouses, permission roles, order states or approval flows all increase survey, development and testing effort.",
		),
	},
	{
		title: L("Mức độ tùy biến thiết kế Figma", "Figma design customization level"),
		body: L(
			"Thiết kế riêng càng khác biệt, nhiều hiệu ứng và nhiều mẫu trang thì frontend càng tốn công code tay và kiểm tra hiển thị.",
			"The more distinctive the design, effects and page templates, the more hand-coding and visual QA the frontend needs.",
		),
	},
	{
		title: L("Tính năng cộng thêm", "Added features"),
		body: L(
			"Thanh toán, đặt lịch, song ngữ, SEO nâng cao, admin nghiệp vụ sâu hay ứng dụng di động đồng bộ (khoảng tham khảo app 80–300 triệu VNĐ, 8–18 tuần) đều là phạm vi riêng cần báo giá riêng.",
			"Payments, booking, bilingual content, advanced SEO, deep business admin or a synced mobile app (app reference range VND 80–300 million, 8–18 weeks) are each separate scope quoted separately.",
		),
	},
	{
		title: L("Tích hợp và chuyển đổi dữ liệu", "Integrations and data migration"),
		body: L(
			"Kết nối hệ thống sẵn có, hóa đơn, vận chuyển, sàn thương mại hoặc đưa dữ liệu cũ vào hệ thống mới cần khảo sát kỹ để không mất dữ liệu.",
			"Connecting existing systems, invoicing, shipping, marketplaces or migrating legacy data needs careful surveying so nothing is lost.",
		),
	},
];

export const PRICE_FACTORS_DOWN: { title: Localized; body: Localized }[] = [
	{
		title: L("Phạm vi gọn, chốt rõ từ đầu", "Lean scope, agreed clearly upfront"),
		body: L(
			"Bắt đầu bằng đúng phần doanh nghiệp cần hôm nay, để phần mở rộng cho đợt sau, giúp ngân sách đầu tiên nhẹ mà không phải làm lại.",
			"Starting with exactly what the business needs today and deferring expansion keeps the first budget light without rework later.",
		),
	},
	{
		title: L("Tận dụng CORE, pack ngành và module có sẵn", "Reusing CORE, industry packs and existing modules"),
		body: L(
			"Phần nghiệp vụ phổ biến đã có trong nền tảng MER nên không phải xây lại admin hay backend từ số không cho từng dự án.",
			"Common workflows already exist in the MER platform, so the admin and backend are not rebuilt from zero for every project.",
		),
	},
	{
		title: L("Nội dung và Figma sẵn sàng sớm", "Content and Figma ready early"),
		body: L(
			"Khi nội dung, hình ảnh và thiết kế được chốt sớm, team không phải chờ đợi hay sửa đi sửa lại, thời gian và chi phí đều giảm.",
			"When content, imagery and design are settled early, the team avoids waiting and repeated revisions, reducing both time and cost.",
		),
	},
	{
		title: L("Triển khai theo đợt", "Phased rollout"),
		body: L(
			"Chia dự án thành các đợt bàn giao dùng được thật giúp dòng tiền nhẹ hơn và sớm kiểm chứng nhu cầu trước khi đầu tư tiếp.",
			"Splitting the project into usable delivery waves eases cash flow and validates demand before investing further.",
		),
	},
];

/** The real cost of choosing cheap in the wrong place. */
export const CHEAP_TRAP_COSTS: { title: Localized; body: Localized }[] = [
	{
		title: L("Làm lại từ đầu", "Rebuilding from scratch"),
		body: L(
			"Website rẻ nhưng không đáp ứng được vận hành thật thường phải bỏ và làm lại khi doanh nghiệp lớn lên — trả tiền hai lần cho cùng một nhu cầu.",
			"A cheap site that cannot support real operations usually has to be discarded and rebuilt as the business grows — paying twice for the same need.",
		),
	},
	{
		title: L("Mất hoặc rối dữ liệu", "Lost or tangled data"),
		body: L(
			"Đơn hàng, khách hàng, tồn kho nằm rải rác trong bảng tính và công cụ rời khiến đối soát sai, thất thoát và không có một nguồn dữ liệu tin cậy.",
			"Orders, customers and stock scattered across spreadsheets and disconnected tools cause reconciliation errors, leakage and no single trusted data source.",
		),
	},
	{
		title: L("Không mở rộng được", "No room to grow"),
		body: L(
			"Thêm chi nhánh, kênh bán, tính năng hay ngôn ngữ mới mà hệ thống không đỡ nổi thì mỗi bước phát triển đều thành một dự án sửa chữa.",
			"When the system cannot handle a new branch, sales channel, feature or language, every growth step turns into a repair project.",
		),
	},
	{
		title: L("Phụ thuộc một người", "Depending on one person"),
		body: L(
			"Chỉ một cá nhân nắm code, tài khoản và cách vận hành thì khi người đó bận hoặc nghỉ, doanh nghiệp bị kẹt cùng website của mình.",
			"If only one individual holds the code, accounts and know-how, the business is stuck with its website whenever that person is busy or leaves.",
		),
	},
	{
		title: L("Rủi ro bảo mật", "Security risk"),
		body: L(
			"Phân quyền lỏng, không sao lưu, không cập nhật khiến dữ liệu khách hàng và doanh thu đứng trước rủi ro mất mát, gián đoạn hoặc bị xâm nhập.",
			"Loose permissions, no backups and no updates put customer data and revenue at risk of loss, downtime or intrusion.",
		),
	},
	{
		title: L("SEO và tốc độ yếu", "Weak SEO and speed"),
		body: L(
			"Trang chậm, cấu trúc SEO sai khiến khách hàng không tìm thấy bạn trên Google; sửa sau khi đã có nội dung thường tốn hơn làm đúng từ đầu.",
			"Slow pages and wrong SEO structure keep customers from finding you on Google; fixing it after content exists usually costs more than building it right first.",
		),
	},
];

/** Why hand-coded MER delivery lowers total cost of ownership. */
export const VALUE_POINTS: { title: Localized; body: Localized }[] = [
	{
		title: L("Code tay theo Figma, Frontend/Backend rõ ràng", "Hand-coded from Figma, clear Frontend/Backend"),
		body: L(
			"Leader team dev MER trực tiếp dẫn dắt dự án: frontend đúng thiết kế của bạn, backend có cấu trúc rõ ràng, không WordPress, không chắp vá plugin.",
			"The Leader of the MER dev team leads your project directly: a frontend true to your design and a clearly structured backend — no WordPress, no plugin patchwork.",
		),
	},
	{
		title: L("CORE + pack ngành + module chọn thêm", "CORE + industry packs + add-on modules"),
		body: L(
			"Phần nền dùng chung đã được kiểm chứng qua nhiều dự án; bạn chỉ trả cho phần riêng của mình và thêm/gỡ module khi nhu cầu thay đổi, không xây lại admin.",
			"The shared foundation is proven across many projects; you pay for what is uniquely yours and add or remove modules as needs change, without rebuilding the admin.",
		),
	},
	{
		title: L("Team đủ Design / Dev / QA", "A full Design / Dev / QA team"),
		body: L(
			"Thiết kế, phát triển và kiểm thử là ba vai trò riêng, nên lỗi được bắt trước khi bàn giao thay vì để khách hàng của bạn phát hiện.",
			"Design, development and testing are separate roles, so defects are caught before handover instead of by your customers.",
		),
	},
	{
		title: L("Bảo trì dài hạn sau bàn giao", "Long-term maintenance after handover"),
		body: L(
			"Theo dõi vận hành, sao lưu định kỳ, cập nhật nền tảng theo đợt và tư vấn nâng cấp — hệ thống lớn lên cùng doanh nghiệp thay vì bị bỏ rơi sau ngày ra mắt.",
			"Operations monitoring, periodic backups, platform updates in waves and upgrade advice — the system grows with your business instead of being abandoned after launch day.",
		),
	},
	{
		title: L("Gặp trực tiếp tại Sài Gòn", "Meet in person in Saigon"),
		body: L(
			"Trao đổi sâu về phạm vi, ngân sách và lộ trình có thể hẹn gặp trực tiếp tại Sài Gòn, bên cạnh Zalo và Messenger hằng ngày.",
			"Deep discussions on scope, budget and roadmap can happen face to face in Saigon, alongside everyday Zalo and Messenger chats.",
		),
	},
];

/** How a binding quote is produced. */
export const QUOTE_PROCESS: { title: Localized; body: Localized }[] = [
	{
		title: L("Trao đổi nhu cầu", "Discuss your needs"),
		body: L(
			"Nhắn Zalo 093.878.8091, Messenger hoặc đặt lịch tư vấn; kể ngắn gọn bạn đang bán gì, vướng ở đâu và muốn hệ thống làm được gì.",
			"Message Zalo 093.878.8091, Messenger or book a consultation; briefly share what you sell, where it hurts and what the system must do.",
		),
	},
	{
		title: L("Khảo sát phạm vi", "Scope survey"),
		body: L(
			"Team rà soát quy trình, dữ liệu, tính năng và tích hợp cần thiết, gợi ý gói và module phù hợp thay vì bán thừa tính năng.",
			"The team reviews your processes, data, features and integrations, suggesting the right package and modules instead of overselling features.",
		),
	},
	{
		title: L("Chốt Figma và hạng mục bàn giao", "Agree Figma and deliverables"),
		body: L(
			"Thiết kế frontend theo Figma và danh sách hạng mục bàn giao được thống nhất rõ ràng trước khi báo giá cuối.",
			"The Figma frontend design and the deliverables list are agreed clearly before the final quote.",
		),
	},
	{
		title: L("Báo giá và lộ trình theo giai đoạn", "Quote and phased roadmap"),
		body: L(
			"Báo giá chính xác kèm thời gian, các mốc bàn giao và điều kiện thanh toán theo tiến độ được ghi trong thỏa thuận để hai bên cùng theo dõi.",
			"An exact quote with timeline, delivery milestones and milestone-based payment terms recorded in the agreement for both sides to track.",
		),
	},
	{
		title: L("Triển khai, kiểm thử, bàn giao, bảo trì", "Build, test, hand over, maintain"),
		body: L(
			"Design/Dev/QA triển khai theo phạm vi đã chốt, bàn giao kèm hướng dẫn, bảo hành theo thỏa thuận và bảo trì dài hạn sau đó.",
			"Design/Dev/QA deliver the agreed scope, hand over with guidance, warranty per the agreement and long-term maintenance afterwards.",
		),
	},
];

export const PRICING_FAQ: { question: Localized; answer: Localized }[] = [
	{
		question: L(
			"Vì sao MER không báo một con số rẻ ngay từ đầu?",
			"Why doesn't MER quote one cheap number right away?",
		),
		answer: L(
			"Vì cùng một câu \"làm website bán hàng\" có thể là cửa hàng nhỏ vài chục sản phẩm hoặc chuỗi nhiều chi nhánh có kho, POS và đối soát. Báo rẻ ngay khi chưa khảo sát thường nghĩa là phạm vi bị cắt ngầm, rồi phát sinh hoặc làm lại về sau. MER đưa khoảng tham khảo minh bạch theo từng gói, sau đó khảo sát và chốt Figma để báo giá chính xác một lần, rõ hạng mục bàn giao.",
			"Because the same request, \"build me a shop website\", can mean a small store with a few dozen products or a multi-branch chain with inventory, POS and reconciliation. Quoting cheap before surveying usually means scope is silently cut, then extras or a rebuild follow. MER gives a transparent reference range per package, then surveys and agrees the Figma design to quote exactly once, with clear deliverables.",
		),
	},
	{
		question: L(
			"Khoảng ngân sách trên trang này có phải giá chốt không?",
			"Are the budget ranges on this page final prices?",
		),
		answer: L(
			"Không. Đây là khoảng tham khảo nhất quán với công cụ ước tính chi phí của MER, trước hệ số quy mô, mức tùy biến thiết kế và tính năng cộng thêm. Phạm vi thật có thể thấp hoặc cao hơn; báo giá chốt chỉ có sau khảo sát phạm vi và thống nhất Figma, ghi rõ hạng mục bàn giao trong thỏa thuận.",
			"No. These are reference ranges consistent with MER's cost estimator, before scale, design-customization and added-feature factors. Real scope may be lower or higher; the binding quote comes only after a scope survey and agreed Figma design, with deliverables recorded in the agreement.",
		),
	},
	{
		question: L(
			"Thanh toán theo giai đoạn như thế nào?",
			"How does milestone-based payment work?",
		),
		answer: L(
			"Theo chính sách thanh toán hiện có của MER, thanh toán gắn với tiến độ và kết quả bàn giao: các mốc thanh toán, phương thức và điều kiện nghiệm thu từng giai đoạn được ghi trong thỏa thuận hoặc hợp đồng, và bạn chỉ thanh toán cho các giai đoạn, hạng mục đã được xác nhận trong thỏa thuận. Tỷ lệ và số mốc cụ thể tùy quy mô dự án, thống nhất trước khi triển khai — xem thêm chính sách Thanh toán & hoàn tiền.",
			"Under MER's current payment policy, payment is tied to progress and delivered results: milestones, methods and acceptance conditions for each stage are recorded in the agreement or contract, and you only pay for stages and items confirmed in that agreement. The exact split and number of milestones depend on project scale and are agreed before work starts — see the Payment & Refunds policy for details.",
		),
	},
	{
		question: L(
			"Nếu giữa chừng muốn thay đổi hoặc thêm phạm vi thì sao?",
			"What if I want to change or expand the scope mid-project?",
		),
		answer: L(
			"Thay đổi được trao đổi minh bạch trước khi làm: team đánh giá ảnh hưởng tới thời gian và ngân sách, hai bên thống nhất hạng mục bổ sung trong thỏa thuận rồi mới triển khai. Phần đã chốt vẫn chạy đúng lộ trình; phần mới có thể đưa vào đợt bàn giao tiếp theo để không làm gián đoạn ngày ra mắt.",
			"Changes are discussed transparently before any work: the team assesses the impact on timeline and budget, both sides agree the added items in the agreement, then implementation starts. The agreed scope stays on track; new items can join the next delivery wave so launch day is not disrupted.",
		),
	},
	{
		question: L(
			"Bảo hành và bảo trì tính như thế nào?",
			"How are warranty and maintenance charged?",
		),
		answer: L(
			"Bảo hành áp dụng cho các hạng mục MER triển khai theo phạm vi đã bàn giao; thời hạn và điều kiện cụ thể ghi trong thỏa thuận của từng dự án, phù hợp quy mô của dự án đó. Bảo trì dài hạn — theo dõi vận hành, sao lưu định kỳ, cập nhật nền tảng, tư vấn nâng cấp — được thỏa thuận riêng theo quy mô website và mức hỗ trợ bạn mong muốn, thay vì một mức phí chung cho mọi khách hàng.",
			"Warranty covers items MER implemented within the handed-over scope; the specific term and conditions are recorded in each project's agreement, suited to that project's scale. Long-term maintenance — operations monitoring, periodic backups, platform updates, upgrade advice — is agreed separately based on your site's scale and the support level you want, rather than one flat fee for everyone.",
		),
	},
	{
		question: L(
			"Tôi chưa có Figma, chưa rõ cần gói nào thì bắt đầu từ đâu?",
			"I don't have a Figma design yet and don't know which package fits. Where do I start?",
		),
		answer: L(
			"Hãy dùng công cụ ước tính chi phí để có khoảng ngân sách và thời gian ban đầu, hoặc nhắn Zalo 093.878.8091 mô tả nhu cầu. Team Design/Dev/QA của MER sẽ tư vấn gói, module và hướng thiết kế phù hợp; Figma là một phần của quá trình chốt phạm vi trước báo giá chính xác.",
			"Use the cost estimator for an initial budget and timeline range, or message Zalo 093.878.8091 describing your needs. MER's Design/Dev/QA team will advise on the right package, modules and design direction; Figma is part of agreeing scope before the exact quote.",
		),
	},
	{
		question: L(
			"Có thể gặp trực tiếp tại Sài Gòn để bàn về báo giá không?",
			"Can we meet in person in Saigon to discuss the quote?",
		),
		answer: L(
			"Có. Leader team dev MER và team MER ở Sài Gòn, sẵn sàng hẹn gặp trực tiếp khi cần trao đổi sâu về phạm vi, ngân sách và lộ trình. Bạn có thể đặt lịch tư vấn trên website hoặc nhắn Zalo 093.878.8091 / Messenger để hẹn thời gian phù hợp.",
			"Yes. The MER dev team leader and the MER team are in Saigon and happy to meet in person for deeper discussions on scope, budget and roadmap. Book a consultation on this website or message Zalo 093.878.8091 / Messenger to arrange a time.",
		),
	},
	{
		question: L(
			"Dự án nhỏ có bị ép mua gói lớn không?",
			"Will a small project be pushed into a big package?",
		),
		answer: L(
			"Không. Nguyên tắc của MER là bắt đầu đúng quy mô hôm nay trên nền CORE có thể mở rộng: cửa hàng nhỏ bắt đầu với Starter hoặc Business gọn, khi lớn lên thì thêm module thay vì làm lại. Gợi ý gói dựa trên khảo sát nhu cầu thật, và bạn luôn thấy rõ hạng mục nào nằm trong, hạng mục nào nằm ngoài phạm vi.",
			"No. MER's principle is to start at today's true scale on an expandable CORE foundation: a small shop starts with Starter or a lean Business scope, then adds modules as it grows instead of rebuilding. Package suggestions come from surveying real needs, and you always see clearly what is inside and outside the scope.",
		),
	},
];

/** Page-level copy for the pricing view (kept out of the locales file). */
export const PRICING_COPY = {
	seoTitle: "Bảng giá tham khảo website, TMĐT, ERP | MER Platform",
	seoDescription:
		"Khoảng ngân sách tham khảo gói Starter, Business, Platform và ERP doanh nghiệp của MER: code tay theo Figma, không WordPress, Design/Dev/QA, bảo trì dài hạn. Báo giá chính xác sau khảo sát.",
	heroKicker: L("Bảng giá tham khảo", "Reference pricing"),
	heroTitle: L(
		"Đầu tư đúng ngay từ đầu, rẻ hơn làm lại về sau",
		"Investing right from the start is cheaper than rebuilding later",
	),
	heroLead: L(
		"MER không cạnh tranh bằng giá rẻ nhất. Leader team dev MER cùng team Design/Dev/QA code tay theo Figma, Frontend/Backend rõ ràng, không WordPress, trên nền CORE + pack ngành + module chọn thêm và bảo trì dài hạn. Dưới đây là khoảng ngân sách tham khảo minh bạch cho từng gói; báo giá chính xác chỉ chốt sau khảo sát phạm vi và thống nhất Figma.",
		"MER does not compete on being the cheapest. The Leader of the MER dev team and a full Design/Dev/QA team hand-code from Figma with a clear Frontend/Backend split, no WordPress, on CORE + industry packs + add-on modules with long-term maintenance. Below are transparent reference budget ranges per package; the exact quote is set only after a scope survey and agreed Figma design.",
	),
	heroNote: L(
		"Mọi khoảng giá trên trang là tham khảo, nhất quán với công cụ ước tính chi phí, trước hệ số quy mô/thiết kế/tính năng.",
		"Every range on this page is a reference, consistent with the cost estimator, before scale/design/feature factors.",
	),
	heroImageAlt: L(
		"Tiết kiệm chi phí dài hạn khi đầu tư đúng hệ thống ngay từ đầu cùng MER",
		"Long-term cost saving from investing in the right system from the start with MER",
	),
	budgetLabel: L("Ngân sách tham khảo", "Reference budget"),
	timeLabel: L("Thời gian tham khảo", "Reference timeline"),
	weeksUnit: L("tuần", "weeks"),
	millionUnit: L("triệu VNĐ", "million VND"),
	estimatorBase: L("Khoảng gốc của công cụ ước tính cho loại hình", "Estimator base range for"),
	forWhomLabel: L("Phù hợp với ai", "Who it fits"),
	includesLabel: L("Gồm những gì", "What's included"),
	excludesLabel: L("Không gồm", "Not included"),
	modulesLabel: L("Module gợi ý", "Suggested modules"),
	industriesLabel: L("Ngành gợi ý", "Suggested industries"),
	maintenanceLabel: L("Bảo hành & bảo trì", "Warranty & maintenance"),
	popularBadge: L("Được chọn nhiều", "Most chosen"),
	ctaZalo: L("Hỏi gói này qua Zalo", "Ask about this package on Zalo"),
	ctaForm: L("Gửi yêu cầu báo giá", "Request a quote"),
	ctaCompare: L("So sánh gói này", "Compare this package"),
	zaloMessage: L(
		"Chào MER, mình muốn tư vấn báo giá gói {name} (ngân sách tham khảo {budget}, thời gian tham khảo {weeks}). Nhu cầu của mình: ",
		"Hi MER, I'd like a quote consultation for the {name} package (reference budget {budget}, reference timeline {weeks}). My needs: ",
	),
	packagesKicker: L("Bốn gói theo quy mô", "Four packages by scale"),
	packagesTitle: L("Chọn gói theo quy mô hôm nay, mở rộng khi lớn lên", "Pick today's scale, expand as you grow"),
	packagesLead: L(
		"Gói không phải khuôn cứng: mỗi gói là điểm bắt đầu để khảo sát, module được chọn thêm hoặc bớt theo nghiệp vụ thật. Bắt đầu gọn trên nền CORE giúp bạn không phải làm lại khi doanh nghiệp phát triển.",
		"Packages are not rigid molds: each is a starting point for the survey, with modules added or removed per real workflows. Starting lean on the CORE foundation means no rebuild as the business grows.",
	),
	compareKicker: L("Bảng so sánh", "Comparison table"),
	compareTitle: L("So sánh bốn gói cạnh nhau", "Compare the four packages side by side"),
	compareLead: L(
		"Chọn một gói để làm nổi bật cột tương ứng. \"Theo phạm vi chốt\" nghĩa là hạng mục được đưa vào khi khảo sát cho thấy doanh nghiệp cần và hai bên thống nhất trong thỏa thuận.",
		"Select a package to highlight its column. \"Per agreed scope\" means the item is included when the survey shows the business needs it and both sides agree it in the agreement.",
	),
	compareCaption: L("Bảng so sánh gói Starter, Business, Platform và ERP doanh nghiệp", "Comparison of Starter, Business, Platform and Enterprise ERP packages"),
	trapKicker: L("Chi phí thật của rẻ sai chỗ", "The real cost of cheap in the wrong place"),
	trapTitle: L("Rẻ lúc ký, đắt lúc vận hành", "Cheap at signing, expensive in operations"),
	trapLead: L(
		"Một hệ thống rẻ nhưng không đỡ nổi vận hành thật không tiết kiệm được gì: nó chuyển chi phí sang làm lại, mất dữ liệu, kẹt mở rộng và rủi ro bảo mật. Đầu tư đúng là trả một lần cho nền tảng dùng được nhiều năm.",
		"A cheap system that cannot support real operations saves nothing: it moves the cost into rebuilds, lost data, blocked growth and security risk. Investing right means paying once for a platform that serves for years.",
	),
	trapImageAlt: L(
		"Bẫy chi phí khi chọn giải pháp rẻ sai chỗ cho website và hệ thống doanh nghiệp",
		"The cost trap of choosing a cheap solution in the wrong place for your website and business system",
	),
	valueKicker: L("Vì sao tổng chi phí sở hữu thấp hơn", "Why total cost of ownership is lower"),
	valueTitle: L("Code tay + CORE/pack/module + Design/Dev/QA + bảo trì dài hạn", "Hand-coded + CORE/packs/modules + Design/Dev/QA + long-term maintenance"),
	factorsKicker: L("Yếu tố ảnh hưởng giá", "What moves the price"),
	factorsTitle: L("Điều gì làm báo giá tăng hoặc giảm?", "What makes a quote go up or down?"),
	factorsUpTitle: L("Yếu tố làm tăng ngân sách", "Factors that increase the budget"),
	factorsDownTitle: L("Cách giữ ngân sách gọn mà vẫn đúng", "Ways to keep the budget lean and right"),
	processKicker: L("Quy trình báo giá", "Quotation process"),
	processTitle: L("Từ nhu cầu mơ hồ tới báo giá chính xác", "From a vague need to an exact quote"),
	faqKicker: L("Câu hỏi về giá", "Pricing questions"),
	faqTitle: L("Hỏi đáp trước khi quyết định đầu tư", "Questions before you decide to invest"),
	estimatorCta: L("Ước tính chi phí dự án của bạn", "Estimate your project cost"),
	bookingCta: L("Đặt lịch tư vấn", "Book a consultation"),
	finalTitle: L(
		"Kể MER nghe bài toán của bạn, nhận gợi ý gói và khoảng ngân sách thật",
		"Tell MER your problem, get a package suggestion and a realistic budget range",
	),
	finalLead: L(
		"Nhắn Zalo 093.878.8091 hoặc Messenger, hoặc hẹn gặp trực tiếp tại Sài Gòn. Tư vấn ban đầu giúp bạn biết mình cần gói nào, phần nào nên làm ngay và phần nào để đợt sau — trước khi cam kết bất cứ ngân sách nào.",
		"Message Zalo 093.878.8091 or Messenger, or meet in person in Saigon. The first consultation tells you which package you need, what to build now and what to defer — before committing to any budget.",
	),
	finalImageAlt: L(
		"Tư vấn trực tiếp tại Sài Gòn về phạm vi, ngân sách và lộ trình dự án cùng team MER",
		"In-person consultation in Saigon on project scope, budget and roadmap with the MER team",
	),
	zaloCta: L("Nhắn Zalo 093.878.8091", "Message Zalo 093.878.8091"),
	messengerCta: L("Nhắn Messenger", "Message on Messenger"),
	homeCrumb: L("Trang chủ", "Home"),
	pricingCrumb: L("Bảng giá", "Pricing"),
	paymentPolicyLink: L("Chính sách Thanh toán & hoàn tiền", "Payment & Refunds policy"),
	warrantyPolicyLink: L("Chính sách Bảo hành & hỗ trợ kỹ thuật", "Warranty & Technical Support policy"),
} as const;

/**
 * Customer-segment price ladder, low to high, anchored to the public
 * Vietnam market survey of 2026-12-12 (template/subscription floor,
 * hand-coded Figma SME range, multi-branch deployment, enterprise ERP).
 * Ranges are reference estimates only; customers add/remove scope and
 * the binding quote follows their actual requirements. No competitor
 * is named on the page.
 */
export interface PricingSegment {
	id: string;
	name: Localized;
	who: Localized;
	range: Localized;
	marketNote: Localized;
	typical: Localized[];
	cta: Localized;
}

export const PRICING_SEGMENTS: PricingSegment[] = [
	{
		id: "small",
		name: L("Cá nhân & hộ kinh doanh nhỏ", "Individuals & small household businesses"),
		who: L("Một cửa hàng, một điểm bán, cần hiện diện online gọn gàng và kênh chốt đơn rõ ràng.", "One shop, one selling point, needing a tidy online presence and a clear ordering channel."),
		range: L("Từ 3 triệu – khoảng 15 triệu năm đầu", "From VND 3M – about VND 15M in year one"),
		marketNote: L("Mặt bằng thị trường: landing/website mẫu sẵn 1–8 triệu một lần, phần mềm bán hàng thuê bao 170.000–490.000đ/tháng. MER bắt đầu từ 3 triệu với bản gọn code tay, bạn cộng thêm trang/tính năng khi cần.", "Market floor: template landing/websites VND 1–8M one-off, subscription POS VND 170k–490k/month. MER starts at VND 3M with a lean hand-coded build; add pages/features as you grow."),
		typical: [
			L("Landing hoặc website giới thiệu gọn, chuẩn SEO", "Lean landing or brochure site, SEO-ready"),
			L("Trang sản phẩm/dịch vụ, bài viết, nút Zalo/Messenger", "Product/service pages, articles, Zalo/Messenger buttons"),
			L("Tùy chọn cộng: đặt lịch, giỏ hàng cơ bản, VietQR", "Optional add-ons: booking, basic cart, VietQR"),
		],
		cta: L("Ước tính cho quy mô của tôi", "Estimate for my size"),
	},
	{
		id: "sme",
		name: L("SME đang lớn, một cơ sở", "Growing SME, one location"),
		who: L("Doanh nghiệp cần website riêng theo thương hiệu, bán hàng online và quản trị kho – đơn – khách hàng trong một admin.", "Businesses needing a branded website, online selling and inventory – orders – customers in one admin."),
		range: L("Khoảng 15 – 50 triệu xây dựng; duy trì 4 – 22 triệu/năm", "About VND 15–50M to build; VND 4–22M/year to run"),
		marketNote: L("Mặt bằng thị trường: website thiết kế riêng/Figma 12–30 triệu, bán hàng tùy biến thanh toán/vận chuyển 15–40 triệu. Bạn chọn module nào trả module đó, bỏ bớt là giá giảm tương ứng.", "Market range: custom/Figma websites VND 12–30M, customised e-commerce with payments/shipping VND 15–40M. You pay for the modules you pick; removing scope lowers the price accordingly."),
		typical: [
			L("Frontend code tay theo Figma riêng, song ngữ VI/EN", "Hand-coded frontend from your Figma, VI/EN bilingual"),
			L("Bán hàng, kho, CRM, thanh toán QR/ví, đối soát", "Sales, inventory, CRM, QR/wallet payments, reconciliation"),
			L("Tùy chọn cộng/trừ: tích hợp sàn, vận chuyển, hóa đơn điện tử", "Add/remove: marketplace, shipping, e-invoice integrations"),
		],
		cta: L("Tự cộng/trừ hạng mục xem giá", "Add/remove items to see the price"),
	},
	{
		id: "chain",
		name: L("Chuỗi 3 – 10 chi nhánh", "Chains of 3–10 branches"),
		who: L("Chuỗi bán lẻ, F&B, spa, giáo dục… mất kiểm soát kho – tiền – công nợ giữa các điểm bán.", "Retail, F&B, spa or education chains losing control of stock – cash – receivables across branches."),
		range: L("Khoảng 50 – 300 triệu triển khai riêng (hoặc thuê bao 10 – 40 triệu/năm nếu dùng nền tảng sẵn)", "About VND 50–300M for a dedicated deployment (or VND 10–40M/year on subscription platforms)"),
		marketNote: L("Mặt bằng thị trường: thương mại điện tử code tay tích hợp CRM/ERP 40–100+ triệu, ERP nhỏ/trung 49–149+ triệu năm đầu. MER đề xuất pilot 1 chi nhánh trước, đo hiệu quả rồi mới mở rộng — không ép mua cả chuỗi ngay.", "Market range: hand-coded e-commerce integrated with CRM/ERP VND 40–100M+, small/mid ERP VND 49–149M+ in year one. MER proposes a one-branch pilot first, measured before scaling — no forced chain-wide purchase."),
		typical: [
			L("POS đa chi nhánh, kho trung tâm, chuyển kho, kiểm kê", "Multi-branch POS, central warehouse, transfers, stocktake"),
			L("Kế toán, công nợ, phân quyền theo vai trò/chi nhánh", "Accounting, receivables, role/branch permissions"),
			L("Báo cáo hợp nhất toàn chuỗi, cảnh báo tồn kho/doanh thu", "Consolidated chain reporting, stock/revenue alerts"),
		],
		cta: L("Đặt lịch tư vấn pilot 1 chi nhánh", "Book a one-branch pilot consult"),
	},
	{
		id: "enterprise",
		name: L("Doanh nghiệp lớn & ERP", "Large enterprises & ERP"),
		who: L("Nhiều phòng ban, nhiều kho, sản xuất/phân phối, yêu cầu tích hợp và chuẩn hóa quy trình sâu.", "Many departments and warehouses, manufacturing/distribution, deep integration and process standardisation."),
		range: L("Khoảng 300 triệu – vài tỷ theo phạm vi phân hệ", "About VND 300M – several billion by module scope"),
		marketNote: L("Mặt bằng thị trường: ERP nhiều phân hệ 500 triệu – 6 tỷ, nền tảng riêng 80–500+ triệu. Giá thật phụ thuộc số phân hệ, tích hợp và dữ liệu cần chuyển đổi; MER khảo sát phạm vi rồi mới báo giá ràng buộc.", "Market range: multi-module ERP VND 500M–6B, bespoke platforms VND 80–500M+. The real price depends on modules, integrations and data migration; MER surveys scope before any binding quote."),
		typical: [
			L("CORE bắt buộc + pack ngành + module chọn thêm", "Mandatory CORE + industry pack + selectable modules"),
			L("Tích hợp kế toán, ngân hàng, sàn, đối tác qua API", "Accounting, banking, marketplace and partner API integrations"),
			L("Bảo trì dài hạn, SLA hỗ trợ theo thỏa thuận riêng", "Long-term maintenance, support SLA by agreement"),
		],
		cta: L("Trao đổi phạm vi qua Zalo", "Discuss scope on Zalo"),
	},
];

export const PRICING_SEGMENTS_COPY = {
	kicker: L("Giá theo phân khúc khách hàng", "Pricing by customer segment"),
	title: L("Bạn ở quy mô nào, trả theo quy mô đó — không ép gói", "Pay for your scale — no forced packages"),
	lead: L("Khoảng giá dưới đây dò theo mặt bằng thị trường Việt Nam 2025–2026, xếp thấp đến cao. Đây là ước tính tham khảo: bạn tự cộng/trừ trang, tính năng, module, tích hợp và bảo trì trong công cụ ước tính, giá thay đổi minh bạch theo lựa chọn của bạn. Giá thật chốt theo yêu cầu cụ thể sau khảo sát phạm vi và thiết kế Figma.", "Ranges below follow the Vietnam market in 2025–2026, low to high. They are reference estimates: add/remove pages, features, modules, integrations and maintenance in the estimator and the price changes transparently with your choices. The real price is agreed after a scope survey and Figma design."),
	approaches: [
		{
			title: L("Tiết kiệm", "Saving"),
			body: L("Bắt đầu bản gọn nhất đủ bán hàng/vận hành, hoãn tính năng chưa cần. Hợp khi ngân sách chặt hoặc muốn kiểm chứng thị trường trước.", "Start with the leanest build that sells/operates, defer non-essentials. Fits tight budgets or market validation first."),
		},
		{
			title: L("Cân bằng", "Balanced"),
			body: L("Đủ module lõi cho 12 tháng tới, giao diện Figma riêng, bảo trì cơ bản. Lựa chọn của đa số SME đang lớn.", "Core modules for the next 12 months, bespoke Figma UI, basic maintenance. The choice of most growing SMEs."),
		},
		{
			title: L("Mở rộng", "Expansion"),
			body: L("Đầu tư trước cho đa chi nhánh, tích hợp sâu và tự động hóa để không phải xây lại khi tăng trưởng.", "Invest ahead in multi-branch, deep integration and automation so growth never means rebuilding."),
		},
	],
};
