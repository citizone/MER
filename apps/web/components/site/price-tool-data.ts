/**
 * Flexible pricing data for /bang-gia and /uoc-tinh-chi-phi.
 *
 * Ranges were re-checked against public Vietnamese market price
 * pages on 2026-12-12 (template sites a few million VND, bespoke
 * company sites roughly 12-35M, e-commerce 8-50M for common scopes
 * and 60-300M+ for enterprise platforms, apps 25-500M by scope,
 * custom business software 50-200M+). MER hand-codes from Figma
 * (no WordPress), so MER bands sit in the bespoke/custom part of
 * the market, while the budget slider still starts at 3M so a
 * small first phase is always an honest option. Nothing here is a
 * fixed package the customer must accept: the customer picks a
 * budget and features, and buildFlexPlans() suggests 3 ways to
 * spend that budget (lean / balanced / expanded), including what
 * to defer to a later phase. All figures are rough reference
 * estimates; the binding quote follows a scope survey and an
 * agreed Figma design.
 *
 * SETTING HOOK (MER Platform module): every number/copy block the
 * tool renders comes from DEFAULT_FLEX_PRICING_CONFIG below.
 * The admin setting module can persist a partial override with
 * the same shape (FlexPricingConfig) and pass it through
 * mergeFlexPricingConfig(); unknown/missing fields fall back to
 * these defaults, so the public tool never breaks on bad config.
 */
import type { Localized } from "./language";
import { roundTo } from "@mer/i18n";

export type { Localized };

const L = (vi: string, en: string): Localized => ({ vi, en });

export interface PriceType {
	id: string;
	icon: string;
	name: Localized;
	desc: Localized;
	/** Reference budget range, million VND. */
	budget: [number, number];
	/** Reference timeline range, weeks. */
	weeks: [number, number];
	/** Real industry slug under /giai-phap, when one exists. */
	slug?: string;
	/** Feature ids that usually matter first for this type. */
	recommended: string[];
	/** What the lean first phase already includes. */
	core: Localized;
}

export const PRICE_TYPES: PriceType[] = [
	{
		id: "landing",
		icon: "tag",
		name: L("Landing page chiến dịch", "Campaign landing page"),
		desc: L("Một trang tập trung chuyển đổi cho sản phẩm/chiến dịch, form bắt lead về Zalo.", "One conversion-focused page for a product/campaign, leads straight to Zalo."),
		budget: [3, 20],
		weeks: [1, 3],
		recommended: ["seo", "crm"],
		core: L("Một trang bán hàng/giới thiệu, form liên hệ và nút Zalo/gọi ngay.", "One sales/intro page, contact form and instant Zalo/call buttons."),
	},
	{
		id: "company",
		icon: "building",
		name: L("Website giới thiệu doanh nghiệp", "Company / brochure website"),
		desc: L("Trang giới thiệu, dịch vụ, bài viết và liên hệ, code tay theo Figma.", "Company, service, article and contact pages, hand-coded from Figma."),
		budget: [8, 45],
		weeks: [1, 6],
		recommended: ["seo", "multilang", "crm"],
		core: L("Trang giới thiệu/dịch vụ, bài viết, form liên hệ và admin sửa nội dung.", "Company/service pages, articles, contact form and a content admin."),
	},
	{
		id: "ecom",
		icon: "cart",
		name: L("Website thương mại điện tử", "E-commerce website"),
		desc: L("Danh mục, giỏ hàng, đặt hàng, khách hàng và quản lý đơn thật.", "Catalog, cart, checkout, customers and real order management."),
		budget: [15, 120],
		weeks: [4, 12],
		slug: "thuong-mai-dien-tu",
		recommended: ["payment", "shipping", "inventory", "crm"],
		core: L("Danh mục, giỏ hàng, đặt hàng COD/chuyển khoản và quản lý đơn.", "Catalog, cart, COD/bank-transfer checkout and order management."),
	},
	{
		id: "realestate",
		icon: "home",
		name: L("Website bất động sản", "Real estate website"),
		desc: L("Dự án, tin đăng, tìm kiếm/lọc theo khu vực và nhận lead tư vấn.", "Projects, listings, area search/filters and consultation leads."),
		budget: [12, 90],
		weeks: [3, 10],
		slug: "bat-dong-san",
		recommended: ["crm", "seo", "multilang"],
		core: L("Danh sách dự án/tin, lọc khu vực-giá và form nhận lead.", "Project/listing catalog, area-price filters and lead forms."),
	},
	{
		id: "news",
		icon: "news",
		name: L("Website tin tức & nội dung", "News & content website"),
		desc: L("Tòa soạn số: chuyên mục, bài viết, tác giả, SEO và xuất bản nhanh.", "Digital newsroom: sections, articles, authors, SEO and fast publishing."),
		budget: [8, 60],
		weeks: [2, 6],
		slug: "tin-tuc-noi-dung",
		recommended: ["seo", "multilang", "reporting"],
		core: L("Chuyên mục, bài viết, tác giả và đăng bài nhanh chuẩn SEO.", "Sections, articles, authors and fast SEO-ready publishing."),
	},
	{
		id: "classifieds",
		icon: "tag",
		name: L("Website rao vặt & đăng tin", "Classifieds website"),
		desc: L("Đăng tin, duyệt tin, tìm kiếm, gói tin và quản trị người dùng.", "Posting, moderation, search, listing packages and user management."),
		budget: [20, 120],
		weeks: [4, 12],
		slug: "dang-tin-rao-vat",
		recommended: ["payment", "crm", "reporting"],
		core: L("Đăng tin, duyệt tin, tìm kiếm và quản trị người dùng.", "Posting, moderation, search and user management."),
	},
	{
		id: "fnb",
		icon: "cup",
		name: L("Website nhà hàng, F&B & dịch vụ", "Restaurant, F&B & services"),
		desc: L("Thực đơn/dịch vụ, đặt bàn/đặt lịch và kênh liên hệ rõ ràng.", "Menu/services, table or appointment booking and clear contact channels."),
		budget: [8, 45],
		weeks: [2, 6],
		slug: "fnb-dich-vu",
		recommended: ["booking", "payment", "crm"],
		core: L("Thực đơn/dịch vụ, đặt bàn/đặt lịch và kênh liên hệ rõ.", "Menu/services, table/appointment booking and clear contact channels."),
	},
	{
		id: "travel",
		icon: "pin",
		name: L("Website du lịch & khách sạn", "Travel & hotel website"),
		desc: L("Tour/phòng, lịch khởi hành, đặt chỗ và nhận yêu cầu tư vấn.", "Tours/rooms, departure schedules, reservations and enquiry capture."),
		budget: [15, 90],
		weeks: [4, 12],
		recommended: ["booking", "payment", "multilang"],
		core: L("Tour/phòng, lịch khởi hành và nhận yêu cầu đặt chỗ.", "Tours/rooms, schedules and reservation enquiries."),
	},
	{
		id: "education",
		icon: "book",
		name: L("Website giáo dục & khóa học", "Education & courses website"),
		desc: L("Khóa học, lịch khai giảng, đăng ký học và quản trị học viên.", "Courses, class schedules, enrolment and student management."),
		budget: [15, 90],
		weeks: [3, 10],
		recommended: ["booking", "payment", "crm"],
		core: L("Khóa học, lịch khai giảng và đăng ký học.", "Courses, class schedules and enrolment."),
	},
	{
		id: "health",
		icon: "heart",
		name: L("Website y tế & phòng khám", "Healthcare & clinic website"),
		desc: L("Dịch vụ, bác sĩ, đặt lịch khám và chăm sóc khách hàng sau khám.", "Services, doctors, appointment booking and after-visit care."),
		budget: [12, 70],
		weeks: [3, 8],
		slug: "nha-thuoc",
		recommended: ["booking", "crm", "seo"],
		core: L("Dịch vụ, bác sĩ và đặt lịch khám.", "Services, doctors and appointment booking."),
	},
	{
		id: "erp",
		icon: "grid",
		name: L("Hệ thống ERP / CRM doanh nghiệp", "Enterprise ERP / CRM system"),
		desc: L("Bán hàng, kho, mua hàng, tài chính, nhân sự và báo cáo quản trị.", "Sales, inventory, purchasing, finance, HR and management reporting."),
		budget: [50, 600],
		weeks: [8, 24],
		slug: "ban-le-erp",
		recommended: ["inventory", "crm", "reporting", "admin"],
		core: L("Một đến hai nghiệp vụ lõi chạy thật, phân quyền và báo cáo cơ bản.", "One or two core workflows running for real, permissions and basic reports."),
	},
	{
		id: "app",
		icon: "phone",
		name: L("Ứng dụng di động (app)", "Mobile app"),
		desc: L("App khách hàng hoặc nội bộ, đồng bộ dữ liệu với hệ thống MER.", "Customer or internal app, synced with the MER system data."),
		budget: [25, 400],
		weeks: [6, 20],
		recommended: ["payment", "crm", "reporting"],
		core: L("App iOS/Android một luồng chính kèm trang quản trị cơ bản.", "iOS/Android app with one main flow and a basic admin."),
	},
	{
		id: "platform",
		icon: "layers",
		name: L("Nền tảng riêng nhiều website", "Custom multi-site platform"),
		desc: L("CORE + pack ngành + module chọn thêm, frontend riêng từng site.", "CORE + industry packs + add-on modules, bespoke frontend per site."),
		budget: [120, 2000],
		weeks: [12, 36],
		slug: "nen-tang-tuy-bien",
		recommended: ["admin", "integration", "reporting", "multibranch"],
		core: L("CORE dùng chung, một pack ngành và frontend riêng cho site đầu tiên.", "Shared CORE, one industry pack and a bespoke frontend for the first site."),
	},
];

export type FeatureGroup = "commerce" | "operations" | "experience" | "integration";

export interface PriceFeature {
	id: string;
	group: FeatureGroup;
	name: Localized;
	desc: Localized;
	/** Reference add-on budget, million VND. */
	budget: number;
	/** Reference add-on timeline, weeks. */
	weeks: number;
	/** 1 = usually first, 3 = can wait for a later phase. */
	priority: 1 | 2 | 3;
	/** Plain-language benefit: where the money goes. */
	benefit: Localized;
}

export const PRICE_FEATURES: PriceFeature[] = [
	{ id: "payment", group: "commerce", name: L("Thanh toán trực tuyến", "Online payments"), desc: L("Cổng thanh toán, ví điện tử, QR ngân hàng và đối soát.", "Gateways, e-wallets, bank QR and reconciliation."), budget: 12, weeks: 1, priority: 1, benefit: L("Khách trả tiền ngay trên web, tiền về rõ ràng, đỡ chốt tay qua tin nhắn.", "Customers pay on the site, money is traceable, less manual closing in chat.") },
	{ id: "shipping", group: "commerce", name: L("Vận chuyển & COD", "Shipping & COD"), desc: L("Phí ship, trạng thái giao hàng và thu hộ đối soát.", "Shipping fees, delivery states and COD reconciliation."), budget: 12, weeks: 1, priority: 2, benefit: L("Phí ship và trạng thái giao tự cập nhật, khách đỡ hỏi 'đơn em đâu'.", "Shipping fees and delivery status update automatically, fewer 'where is my order' messages.") },
	{ id: "inventory", group: "operations", name: L("Kho & POS bán hàng", "Inventory & POS"), desc: L("Tồn kho thật, nhập/xuất, bán tại quầy đồng bộ online.", "Real stock, in/out movements, in-store POS synced online."), budget: 35, weeks: 3, priority: 1, benefit: L("Biết chính xác còn bao nhiêu hàng, bán online và tại quầy không lệch nhau.", "Know exactly what is in stock; online and in-store sales never drift apart.") },
	{ id: "crm", group: "operations", name: L("CRM khách hàng", "Customer CRM"), desc: L("Hồ sơ khách, lịch sử mua, chăm sóc và khuyến mãi.", "Customer profiles, purchase history, care and promotions."), budget: 25, weeks: 2, priority: 2, benefit: L("Nhớ từng khách đã mua gì để chăm sóc và bán lại, không phụ thuộc trí nhớ nhân viên.", "Remember what each customer bought to care and resell, without relying on staff memory.") },
	{ id: "multibranch", group: "operations", name: L("Đa chi nhánh / đa kho", "Multi-branch / multi-warehouse"), desc: L("Phân quyền theo chi nhánh, điều chuyển và báo cáo gộp.", "Branch permissions, transfers and consolidated reporting."), budget: 30, weeks: 3, priority: 3, benefit: L("Mỗi chi nhánh thấy đúng phần của mình, chủ xem báo cáo gộp toàn hệ thống.", "Each branch sees only its part; owners see consolidated reports.") },
	{ id: "admin", group: "operations", name: L("Admin nghiệp vụ chuyên sâu", "Deep business admin"), desc: L("Dashboard, phê duyệt, phân quyền sâu, nhật ký vận hành.", "Dashboards, approvals, deep permissions, audit logs."), budget: 45, weeks: 3, priority: 3, benefit: L("Duyệt việc, phân quyền sâu và truy vết ai làm gì khi có sự cố.", "Approvals, deep permissions and an audit trail when something goes wrong.") },
	{ id: "booking", group: "experience", name: L("Đặt lịch / đặt bàn / đặt phòng", "Booking & reservations"), desc: L("Lịch trống thật, nhắc hẹn và quản lý lượt đặt.", "Real availability, reminders and reservation management."), budget: 10, weeks: 1, priority: 1, benefit: L("Khách tự chọn giờ còn trống, giảm trùng lịch và cuộc gọi qua lại.", "Customers pick real free slots themselves, fewer clashes and phone tag.") },
	{ id: "multilang", group: "experience", name: L("Song ngữ Việt / Anh", "Vietnamese / English"), desc: L("Nội dung hai ngôn ngữ, tìm kiếm không dấu chuẩn xác.", "Two-language content, accurate accent-insensitive search."), budget: 8, weeks: 1, priority: 2, benefit: L("Khách nước ngoài đọc được, tìm kiếm tiếng Việt có dấu/không dấu đều ra.", "Foreign customers can read it; Vietnamese search works with or without accents.") },
	{ id: "mobile", group: "experience", name: L("App di động đồng bộ", "Synced mobile app"), desc: L("App khách hàng/nội bộ dùng chung dữ liệu hệ thống.", "Customer/internal app sharing the system data."), budget: 90, weeks: 6, priority: 3, benefit: L("Khách mở app nhanh hơn web, nhận thông báo đẩy khi có ưu đãi/đơn mới.", "Customers open the app faster than the web and get push offers/order updates.") },
	{ id: "seo", group: "experience", name: L("SEO nâng cao", "Advanced SEO"), desc: L("Cấu trúc SEO, tốc độ, dữ liệu có cấu trúc chuẩn Google.", "SEO structure, speed and Google-ready structured data."), budget: 10, weeks: 1, priority: 2, benefit: L("Google hiểu đúng nội dung, trang tải nhanh, dễ được tìm thấy hơn.", "Google understands the content, pages load fast and are easier to find.") },
	{ id: "integration", group: "integration", name: L("Tích hợp bên ngoài", "External integrations"), desc: L("Hóa đơn điện tử, sàn TMĐT, API đối tác theo khảo sát.", "E-invoices, marketplaces, partner APIs per survey."), budget: 15, weeks: 2, priority: 3, benefit: L("Dữ liệu tự chảy sang hóa đơn/sàn/API đối tác, bớt nhập tay hai nơi.", "Data flows to invoices/marketplaces/partner APIs, less double entry.") },
	{ id: "reporting", group: "integration", name: L("Báo cáo & KPI quản trị", "Reporting & KPI"), desc: L("Báo cáo doanh thu, tồn kho, hiệu suất và cảnh báo.", "Revenue, stock and performance reports with alerts."), budget: 18, weeks: 2, priority: 2, benefit: L("Nhìn một màn hình biết doanh thu, tồn kho và chỗ đang rò tiền.", "One screen shows revenue, stock and where money is leaking.") },
];

export const FEATURE_GROUPS: { id: FeatureGroup | "all"; label: Localized }[] = [
	{ id: "all", label: L("Tất cả", "All") },
	{ id: "commerce", label: L("Thương mại", "Commerce") },
	{ id: "operations", label: L("Quản trị vận hành", "Operations") },
	{ id: "experience", label: L("Trải nghiệm", "Experience") },
	{ id: "integration", label: L("Tích hợp & báo cáo", "Integration & reporting") },
];

/** Scale/design factors kept from the previous estimator. */
export const PRICE_SCALES = [
	{ id: "small", label: L("Nhỏ / khởi đầu", "Small / starting"), factor: 1 },
	{ id: "medium", label: L("Vừa / đang vận hành", "Medium / operating"), factor: 1.35 },
	{ id: "large", label: L("Lớn / nhiều chi nhánh", "Large / multi-branch"), factor: 2 },
] as const;

export const PRICE_DESIGNS = [
	{ id: "template", label: L("Mẫu chỉnh sửa theo thương hiệu", "Adapted template"), factor: 0.85 },
	{ id: "custom", label: L("Thiết kế riêng theo Figma", "Bespoke Figma design"), factor: 1 },
	{ id: "premium", label: L("Thiết kế cao cấp, nhiều hiệu ứng", "Premium design, rich motion"), factor: 1.25 },
] as const;

export const WORK_PROCESS: { title: Localized; body: Localized }[] = [
	{
		title: L("Tư vấn & phân tích nhu cầu", "Consultation & needs analysis"),
		body: L("Leader team dev MER cùng bạn rà soát bài toán, quy mô và ngân sách để gợi ý gói/module đúng sức, không bán thừa tính năng.", "The Leader of the MER dev team reviews your problem, scale and budget with you to suggest the right-sized package and modules, without overselling."),
	},
	{
		title: L("Thiết kế giao diện UI/UX trên Figma", "UI/UX design in Figma"),
		body: L("Team Design dựng giao diện riêng theo thương hiệu; bạn duyệt Figma trước khi code để tránh sửa đi sửa lại tốn kém.", "The Design team crafts a bespoke interface for your brand; you approve the Figma before coding to avoid costly rework."),
	},
	{
		title: L("Lập trình Frontend & Backend", "Frontend & Backend development"),
		body: L("Code tay theo Figma, Frontend/Backend rõ ràng, không WordPress; nghiệp vụ chạy trên CORE + pack ngành + module chọn thêm.", "Hand-coded from Figma with a clear Frontend/Backend split, no WordPress; workflows run on CORE + industry packs + add-on modules."),
	},
	{
		title: L("Kiểm thử QA & tối ưu", "QA testing & optimization"),
		body: L("Team QA kiểm thử chức năng, hiển thị mobile, tốc độ và SEO; lỗi được bắt trước khi bàn giao thay vì để khách của bạn phát hiện.", "The QA team tests features, mobile rendering, speed and SEO; defects are caught before handover, not by your customers."),
	},
	{
		title: L("Triển khai & bàn giao", "Launch & handover"),
		body: L("Đưa hệ thống lên vận hành thật, bàn giao kèm hướng dẫn sử dụng admin và danh sách hạng mục đã thống nhất.", "The system goes live, handed over with admin usage guidance and the agreed deliverables list."),
	},
	{
		title: L("Hỗ trợ & bảo trì dài hạn", "Support & long-term maintenance"),
		body: L("Theo dõi vận hành, sao lưu định kỳ, cập nhật nền tảng theo đợt và tư vấn thêm module khi doanh nghiệp lớn lên.", "Operations monitoring, periodic backups, platform updates in waves and module-expansion advice as your business grows."),
	},
];

/** Technology actually used to build and run MER systems. */
export const TECH_STACK: { name: string; role: Localized }[] = [
	{ name: "Next.js", role: L("Frontend & SEO", "Frontend & SEO") },
	{ name: "React", role: L("Giao diện tương tác", "Interactive UI") },
	{ name: "TypeScript", role: L("Code chặt chẽ, ít lỗi", "Strict, low-defect code") },
	{ name: "Node.js", role: L("Backend & API", "Backend & API") },
	{ name: "PostgreSQL", role: L("Dữ liệu thật, tin cậy", "Real, reliable data") },
	{ name: "REST API", role: L("Tích hợp mở rộng", "Open integrations") },
	{ name: "Docker", role: L("Triển khai ổn định", "Stable deployment") },
	{ name: "Figma", role: L("Thiết kế trước khi code", "Design before code") },
];

export const PRICE_COPY = {
	heroKicker: L("Bảng giá & ước tính chi phí", "Pricing & cost estimator"),
	heroTitleA: L("Bạn chọn ngân sách, MER gợi ý cách làm", "You pick the budget, MER suggests the build"),
	heroTitleB: L("Không ép gói cố định", "No fixed package forced on you"),
	heroLead: L(
		"Chọn loại hình, kéo ngân sách theo khả năng của bạn và bật/tắt tính năng bạn muốn — hệ thống gợi ý ngay 2–3 phương án vừa ngân sách, ghi rõ phần nào làm ngay, phần nào để giai đoạn sau. Đây là ước tính sơ tham khảo theo thang giá thị trường; báo giá chốt sau khảo sát và thống nhất Figma.",
		"Pick a type, drag the budget to what suits you and toggle the features you want — you instantly get 2–3 plans that fit, with what is built now and what waits for a later phase. This is a rough market-anchored estimate; the binding quote follows a survey and agreed Figma design.",
	),
	heroCtaTool: L("Tính giá ngay", "Calculate now"),
	heroCtaPackages: L("Xem gói dịch vụ", "View service packages"),
	typesTitle: L("Chọn loại website phù hợp với nhu cầu của bạn", "Choose the website type that fits your needs"),
	typesLead: L("Giá hiển thị là khoảng tham khảo cho phạm vi điển hình của từng loại, trước hệ số quy mô/thiết kế và tính năng bổ sung.", "Prices shown are reference ranges for a typical scope of each type, before scale/design factors and add-on features."),
	fromLabel: L("từ", "from"),
	weeksUnit: L("tuần", "weeks"),
	detailLink: L("Xem giải pháp ngành", "View industry solution"),
	featuresTitle: L("Tính năng bổ sung", "Add-on features"),
	featuresLead: L("Chọn thêm tính năng doanh nghiệp thật sự cần; tổng ước tính cập nhật trực tiếp. Bỏ chọn bất cứ lúc nào để thấy chênh lệch.", "Add only the features your business truly needs; the estimate updates live. Unselect anytime to see the difference."),
	scaleLabel: L("Quy mô doanh nghiệp", "Business scale"),
	designLabel: L("Mức độ thiết kế", "Design level"),
	totalKicker: L("Tổng ước tính tham khảo", "Reference estimate total"),
	totalBudget: L("Khoảng ngân sách ước tính", "Estimated budget range"),
	totalTime: L("Thời gian triển khai ước tính", "Estimated delivery time"),
	totalNote: L(
		"Ước tính sơ để chuẩn bị ngân sách, không phải báo giá chốt. Giá thật phụ thuộc yêu cầu cụ thể, dữ liệu, tích hợp và Figma đã thống nhất; MER khảo sát miễn phí rồi báo giá chính xác bằng văn bản, rõ hạng mục bàn giao.",
		"A rough estimate for budget preparation, not a final quote. The real price depends on exact requirements, data, integrations and the agreed Figma design; MER surveys for free, then quotes exactly in writing with clear deliverables.",
	),
	selectedType: L("Loại website", "Website type"),
	selectedFeatures: L("Tính năng bổ sung", "Add-on features"),
	noneSelected: L("Chưa chọn tính năng bổ sung", "No add-on features selected"),
	sendZalo: L("Gửi ước tính qua Zalo 093.878.8091", "Send estimate via Zalo 093.878.8091"),
	sendForm: L("Nhận báo giá kèm ước tính này", "Get a quote with this estimate"),
	messenger: L("Nhắn Messenger", "Message on Messenger"),
	summaryHead: L("Chào MER, mình vừa dùng công cụ tính giá website online. Ước tính sơ của mình:", "Hi MER, I just used your online website price calculator. My rough estimate:"),
	packagesKicker: L("Gói dịch vụ", "Service packages"),
	packagesTitle: L("Mốc tham khảo theo quy mô — không bắt buộc chọn gói", "Reference milestones by scale — no package required"),
	packagesLead: L("Bốn mốc dưới đây chỉ để bạn hình dung quy mô, không phải khuôn phải theo: bạn hoàn toàn có thể bắt đầu nhỏ hơn, lớn hơn hoặc trộn tính năng theo ý mình. Module thêm/bớt theo nghiệp vụ thật trên nền CORE, nên bắt đầu gọn hôm nay không phải làm lại ngày mai.", "The four milestones below only help you picture scale; they are not molds to follow. Start smaller, bigger, or mix features your way. Modules are added or removed per real workflows on the CORE foundation, so starting lean today means no rebuild tomorrow."),
	processKicker: L("Quy trình làm việc", "How we work"),
	processTitle: L("Quy trình làm việc tại MER", "Working process at MER"),
	processLead: L("Design / Dev / QA là ba vai trò riêng, Leader team dev MER dẫn dắt dự án và bảo trì dài hạn sau bàn giao.", "Design / Dev / QA are separate roles, the Leader of the MER dev team leads the project, with long-term maintenance after handover."),
	techKicker: L("Hệ sinh thái công nghệ", "Technology ecosystem"),
	techTitle: L("Công nghệ MER dùng để xây và vận hành hệ thống", "Technology MER uses to build and run systems"),
	faqKicker: L("Câu hỏi thường gặp", "Frequently asked questions"),
	faqTitle: L("Hỏi đáp về giá và ước tính", "Questions about pricing and estimates"),
	contactKicker: L("Liên hệ báo giá", "Request a quote"),
	contactTitle: L("Liên hệ để nhận tư vấn và giải pháp phù hợp cho doanh nghiệp của bạn", "Contact us for advice and the right solution for your business"),
	contactLead: L("Gửi kèm kết quả ước tính để team MER tư vấn đúng gói, đúng phạm vi ngay từ đầu. Hoặc nhắn Zalo 093.878.8091 / Messenger, hẹn gặp trực tiếp tại Sài Gòn khi cần trao đổi sâu.", "Send your estimate along so the MER team can advise the right package and scope from the start. Or message Zalo 093.878.8091 / Messenger, and meet in person in Saigon for deeper discussion."),
	contactSubject: L("Yêu cầu báo giá kèm ước tính online", "Quote request with online estimate"),
	stickyLabel: L("Ước tính sơ", "Rough estimate"),
	stickyCta: L("Nhận báo giá", "Get quote"),
	homeCrumb: L("Trang chủ", "Home"),
} as const;

/* ------------------------------------------------------------------ */
/* Flexible budget config — the setting-module contract.              */
/* ------------------------------------------------------------------ */

export interface RunningCost {
	id: string;
	name: Localized;
	/** Reference range, million VND per year unless unit says else. */
	range: [number, number];
	unit: Localized;
	note: Localized;
}

export interface FlexPricingConfig {
	version: number;
	/** Budget slider bounds, million VND (log scale in the UI). */
	budgetMinMillion: number;
	budgetMaxMillion: number;
	budgetDefaultMillion: number;
	/** Quick-pick budget chips, million VND. */
	budgetPresetsMillion: number[];
	types: PriceType[];
	features: PriceFeature[];
	runningCosts: RunningCost[];
	paymentStages: { title: Localized; body: Localized }[];
}

/**
 * Running costs re-checked on the same market pages (2026-12-12):
 * domain 0.25-1.2M/yr, shared hosting 0.5-1.2M/yr, VPS/cloud
 * 1.5-6M/yr, technical maintenance 0.3-0.8M/mo, managed
 * content/SEO operation commonly 2.5-10M/mo by volume.
 */
export const RUNNING_COSTS: RunningCost[] = [
	{ id: "domain", name: L("Tên miền", "Domain"), range: [0.3, 1.2], unit: L("triệu/năm", "million/yr"), note: L(".com rẻ hơn, .vn/.com.vn uy tín trong nước hơn.", ".com is cheaper, .vn/.com.vn reads more established locally.") },
	{ id: "hosting", name: L("Hosting / máy chủ", "Hosting / server"), range: [0.6, 6], unit: L("triệu/năm", "million/yr"), note: L("Web nhỏ dùng hosting nhẹ; hệ thống nhiều người dùng cần VPS/cloud riêng.", "Small sites run on light hosting; busy systems need their own VPS/cloud.") },
	{ id: "maintenance", name: L("Bảo trì kỹ thuật", "Technical maintenance"), range: [0.3, 0.8], unit: L("triệu/tháng", "million/mo"), note: L("Sao lưu, vá bảo mật, theo dõi vận hành; MER bảo trì dài hạn sau bàn giao.", "Backups, security patches, uptime watching; MER maintains long-term after handover.") },
	{ id: "content-seo", name: L("Nội dung & SEO vận hành", "Content & SEO operation"), range: [2.5, 10], unit: L("triệu/tháng", "million/mo"), note: L("Tùy số bài/sản phẩm mỗi tháng; tự làm được nếu có người phụ trách.", "Depends on articles/products per month; doable in-house with an owner.") },
];

export const PAYMENT_STAGES: FlexPricingConfig["paymentStages"] = [
	{ title: L("Khảo sát & chốt Figma", "Survey & Figma sign-off"), body: L("Thống nhất phạm vi, Figma và báo giá văn bản trước khi code; không chốt giá miệng.", "Scope, Figma and a written quote are agreed before coding; no verbal-only prices.") },
	{ title: L("Bản chạy thử để nghiệm thu", "Working build for review"), body: L("Bạn dùng thử bản thật theo từng hạng mục đã thống nhất, góp ý trên sản phẩm chạy được.", "You try the real build against the agreed items and comment on a working product.") },
	{ title: L("Bàn giao & bảo trì", "Handover & maintenance"), body: L("Thanh toán chia theo các mốc bàn giao này, tỷ lệ cụ thể ghi trong hợp đồng hai bên cùng thống nhất — không bắt buộc một khuôn cố định.", "Payment is split across these delivery milestones, with the exact split agreed in the contract — no fixed mold imposed.") },
];

export const DEFAULT_FLEX_PRICING_CONFIG: FlexPricingConfig = {
	version: 1,
	budgetMinMillion: 3,
	budgetMaxMillion: 3000,
	budgetDefaultMillion: 50,
	budgetPresetsMillion: [5, 10, 20, 50, 100, 200, 500, 1000],
	types: PRICE_TYPES,
	features: PRICE_FEATURES,
	runningCosts: RUNNING_COSTS,
	paymentStages: PAYMENT_STAGES,
};

/**
 * Merge a partial override coming from the MER Platform setting
 * module over the defaults. Invalid shapes fall back field by
 * field so the public tool always renders.
 */
export function mergeFlexPricingConfig(
	override?: Partial<FlexPricingConfig> | null,
): FlexPricingConfig {
	if (!override || typeof override !== "object") return DEFAULT_FLEX_PRICING_CONFIG;
	const num = (value: unknown, fallback: number) =>
		typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
	const list = <T,>(value: unknown, fallback: T[]) =>
		Array.isArray(value) && value.length > 0 ? (value as T[]) : fallback;
	return {
		version: num(override.version, DEFAULT_FLEX_PRICING_CONFIG.version),
		budgetMinMillion: num(override.budgetMinMillion, DEFAULT_FLEX_PRICING_CONFIG.budgetMinMillion),
		budgetMaxMillion: num(override.budgetMaxMillion, DEFAULT_FLEX_PRICING_CONFIG.budgetMaxMillion),
		budgetDefaultMillion: num(override.budgetDefaultMillion, DEFAULT_FLEX_PRICING_CONFIG.budgetDefaultMillion),
		budgetPresetsMillion: list(override.budgetPresetsMillion, DEFAULT_FLEX_PRICING_CONFIG.budgetPresetsMillion),
		types: list(override.types, DEFAULT_FLEX_PRICING_CONFIG.types),
		features: list(override.features, DEFAULT_FLEX_PRICING_CONFIG.features),
		runningCosts: list(override.runningCosts, DEFAULT_FLEX_PRICING_CONFIG.runningCosts),
		paymentStages: list(override.paymentStages, DEFAULT_FLEX_PRICING_CONFIG.paymentStages),
	};
}

/* ------------------------------------------------------------------ */
/* Plan suggestion: respect the customer's budget, never force it.    */
/* ------------------------------------------------------------------ */

export interface FlexPlan {
	id: "lean" | "balanced" | "expanded";
	/** Estimated range, million VND. */
	budget: [number, number];
	weeks: [number, number];
	/** Feature ids included in this phase. */
	included: string[];
	/** Feature ids honestly deferred to a later phase. */
	deferred: string[];
	/** True when even the lean scope exceeds the chosen budget. */
	overBudget: boolean;
	/** Smaller type id suggested as a first phase, when relevant. */
	starterTypeId?: string;
}

const roundM = (value: number) =>
	value < 20 ? Math.max(3, roundTo(value)) : value < 100 ? roundTo(value / 5) * 5 : roundTo(value / 10) * 10;

/**
 * Build lean / balanced / expanded plans for a chosen type,
 * customer budget (million VND) and wanted features.
 * - Lean: smallest honest first phase (adapted design, core scope,
 *   priority-1 wanted features that fit), rest deferred.
 * - Balanced: bespoke Figma, wanted features added by priority
 *   while they fit the budget.
 * - Expanded: everything wanted plus recommended extras, shown
 *   with its real range even when it exceeds the budget, so the
 *   customer sees what the extra money buys and can phase it.
 */
export function buildFlexPlans(input: {
	config?: FlexPricingConfig;
	typeId: string;
	budgetMillion: number;
	wantedFeatureIds: string[];
	scaleFactor: number;
}): FlexPlan[] {
	const config = input.config ?? DEFAULT_FLEX_PRICING_CONFIG;
	const type = config.types.find((item) => item.id === input.typeId) ?? config.types[0]!;
	const byId = new Map(config.features.map((item) => [item.id, item]));
	const wanted = input.wantedFeatureIds
		.map((id) => byId.get(id))
		.filter((item): item is PriceFeature => Boolean(item))
		.sort((a, b) => a.priority - b.priority || a.budget - b.budget);
	const budget = Math.max(config.budgetMinMillion, input.budgetMillion);

	const compose = (
		designFactor: number,
		scaleOverride: number | undefined,
		candidates: PriceFeature[],
		fitToBudget: boolean,
	): Omit<FlexPlan, "id"> => {
		const base: [number, number] = [
			type.budget[0] * (scaleOverride ?? input.scaleFactor) * designFactor,
			type.budget[1] * (scaleOverride ?? input.scaleFactor) * designFactor,
		];
		const included: PriceFeature[] = [];
		const deferred: PriceFeature[] = [];
		let extra = 0;
		for (const feature of candidates) {
			// Fit test uses the low end: a phase is "within budget"
			// when its starting scope fits; the range stays honest.
			if (!fitToBudget || base[0] + extra + feature.budget <= budget) {
				included.push(feature);
				extra += feature.budget;
			} else {
				deferred.push(feature);
			}
		}
		const weeksExtra = included.reduce((sum, item) => sum + item.weeks, 0);
		const low = roundM(base[0] + extra);
		// A fitted plan's range stays anchored near the customer's
		// budget instead of quoting the type's full market ceiling.
		const high = fitToBudget
			? roundM(Math.max(low * 1.4, Math.min(base[1] + extra, budget * 1.25, low * 2.2)))
			: roundM(base[1] + extra);
		return {
			budget: [low, Math.max(low, high)],
			weeks: [
				Math.max(1, Math.round(type.weeks[0] * (scaleOverride ?? input.scaleFactor)) + weeksExtra),
				type.weeks[1] + weeksExtra + 2,
			],
			included: included.map((item) => item.id),
			deferred: deferred.map((item) => item.id),
			overBudget: roundM(base[0] + extra) > budget,
		};
	};

	const lean = compose(0.85, Math.min(1, input.scaleFactor), wanted.filter((item) => item.priority === 1), true);
	lean.deferred = [...lean.deferred, ...wanted.filter((item) => item.priority > 1).map((item) => item.id)];
	if (lean.overBudget) {
		const starter = [...config.types]
			.filter((item) => item.id !== type.id && item.budget[0] <= budget)
			.sort((a, b) => b.budget[0] - a.budget[0])[0];
		if (starter) lean.starterTypeId = starter.id;
	}
	const balancedDesign = type.budget[0] * input.scaleFactor > budget ? 0.85 : 1;
	const balanced = compose(balancedDesign, undefined, wanted, true);
	const extras = type.recommended
		.filter((id) => !input.wantedFeatureIds.includes(id))
		.map((id) => byId.get(id))
		.filter((item): item is PriceFeature => Boolean(item));
	const expanded = compose(1.15, undefined, [...wanted, ...extras], false);
	return [
		{ id: "lean", ...lean },
		{ id: "balanced", ...balanced },
		{ id: "expanded", ...expanded },
	];
}

export const FLEX_COPY = {
	budgetTitle: L("Ngân sách bạn muốn dành cho dự án", "The budget you want to spend"),
	budgetLead: L("Kéo thanh ngân sách theo khả năng của bạn — từ vài triệu cho một trang đầu tiên tới vài tỷ cho hệ thống lớn. MER gợi ý cách dùng số tiền đó hiệu quả nhất, không ép bạn vào gói cố định nào.", "Drag the budget to what suits you — from a few million for a first page to billions for a large system. MER suggests the best use of that money, without forcing any fixed package."),
	budgetYours: L("Ngân sách của bạn", "Your budget"),
	plansTitle: L("Ba cách triển khai trong ngân sách của bạn", "Three ways to build within your budget"),
	plansLead: L("Bạn chọn cách nào cũng được, hoặc trộn lại theo ý mình. Tính năng chưa làm ngay sẽ ghi rõ để làm ở giai đoạn sau, không mất đi đâu.", "Pick any of them, or mix them your way. Features not built now are listed clearly for a later phase — nothing is lost."),
	planLean: L("Tiết kiệm — bắt đầu gọn", "Lean — start small"),
	planBalanced: L("Cân bằng — vừa ngân sách", "Balanced — fits your budget"),
	planExpanded: L("Mở rộng — làm đầy đủ hơn", "Expanded — the fuller build"),
	planLeanWhy: L("Phạm vi cốt lõi chạy thật trước, tiền dồn vào phần khách hàng nhìn thấy và dùng hằng ngày.", "The core scope runs for real first; money goes to what customers see and use daily."),
	planBalancedWhy: L("Thiết kế riêng theo Figma và các tính năng bạn chọn theo thứ tự ưu tiên, vừa trong ngân sách.", "Bespoke Figma design plus your chosen features in priority order, within budget."),
	planExpandedWhy: L("Thêm tính năng được khuyến nghị cho loại hình này; nếu vượt ngân sách, phần vượt có thể tách thành giai đoạn 2.", "Adds the recommended features for this type; anything over budget can become phase 2."),
	planCore: L("Đã gồm phạm vi cốt lõi", "Core scope included"),
	planIncluded: L("Tính năng làm ngay", "Features built now"),
	planDeferred: L("Để giai đoạn sau", "Deferred to a later phase"),
	planNone: L("Chưa thêm tính năng bổ sung", "No add-on features yet"),
	planWithin: L("Vừa ngân sách của bạn", "Within your budget"),
	planOver: L("Vượt ngân sách hiện chọn — có thể tách giai đoạn", "Above the selected budget — can be phased"),
	planStarter: L("Ngân sách này chưa đủ cho phạm vi tối thiểu của loại hình trên. Bạn vẫn bắt đầu được ngay bằng phạm vi nhỏ hơn:", "This budget does not yet cover the minimum scope above. You can still start right away with a smaller first phase:"),
	planPick: L("Chọn phương án này", "Choose this plan"),
	planPicked: L("Phương án bạn đang chọn", "Your selected plan"),
	whereTitle: L("Tiền của bạn đi đâu?", "Where does your money go?"),
	whereLead: L("Mỗi lựa chọn đều có lý do dễ hiểu. Bỏ chọn tính năng nào, tổng giảm ngay bấy nhiêu — bạn luôn là người quyết định.", "Every choice has a plain reason. Unselect a feature and the total drops by that amount — you always decide."),
	runningTitle: L("Chi phí duy trì sau bàn giao (tham khảo thị trường)", "Running costs after handover (market reference)"),
	runningLead: L("Ngoài chi phí làm ban đầu, website nào cũng có các khoản duy trì này. Biết trước để không bất ngờ; MER báo rõ khoản nào bắt buộc, khoản nào tùy chọn.", "Beyond the build cost, every website has these running costs. Know them upfront; MER states clearly which are required and which are optional."),
	paymentTitle: L("Thanh toán theo giai đoạn bàn giao", "Payment by delivery milestones"),
	marketTitle: L("Thang giá thị trường nói chung", "The general market price ladder"),
	marketLead: L("Để bạn tự đối chiếu: web theo mẫu sẵn thường từ vài triệu, thiết kế riêng/code tay theo Figma ở khoảng giữa, hệ thống riêng nhiều nghiệp vụ ở khoảng cao. MER thuộc nhóm code tay theo Figma, nhưng vẫn chia giai đoạn để bạn bắt đầu ở mức ngân sách thoải mái nhất.", "For your own comparison: template sites usually start at a few million, bespoke Figma/hand-coded sites sit in the middle, and custom multi-workflow systems at the top. MER is in the hand-coded-from-Figma group, yet still phases work so you can start at your most comfortable budget."),
	marketTemplate: L("Mẫu sẵn / chỉnh nhẹ", "Ready template / light edits"),
	marketTemplateRange: L("khoảng 2–15 triệu", "about VND 2–15 million"),
	marketCustom: L("Thiết kế riêng, code tay theo Figma", "Bespoke design, hand-coded from Figma"),
	marketCustomRange: L("khoảng 12–100 triệu tùy loại hình", "about VND 12–100 million by type"),
	marketSystem: L("Hệ thống riêng (ERP/app/nền tảng)", "Custom system (ERP/app/platform)"),
	marketSystemRange: L("khoảng 50 triệu – vài tỷ tùy nghiệp vụ", "about VND 50 million – billions by workflow"),
	budgetLabel: L("Ngân sách mong muốn", "Desired budget"),
	planLabel: L("Phương án gợi ý", "Suggested plan"),
} as const;
