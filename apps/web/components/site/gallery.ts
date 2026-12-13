/**
 * Image gallery data for /thu-vien-hinh-anh.
 *
 * Every artwork here is an original MER illustration (earthy
 * espresso/wood/gold/cream palette) created for the MER Platform
 * site — no stock photos, no customer screenshots, no invented
 * figures. Each item links to the real module / industry / article
 * pages that explain the topic pictured, so the gallery works as a
 * visual index into the rest of the site.
 */
import type { Localized } from "./language";
import { ADMIN_SCREENS } from "./admin-screens";
import { PRODUCTS } from "./products";
import { moduleImageSrc } from "./images";

export type GalleryTopicId =
	| "crm-erp"
	| "kiem-soat"
	| "nhan-su"
	| "ban-hang"
	| "bao-mat"
	| "van-hanh"
	| "tang-truong"
	| "dong-hanh"
	| "admin";

export interface GalleryTopic {
	id: GalleryTopicId;
	label: Localized;
}

export const GALLERY_TOPICS: GalleryTopic[] = [
	{ id: "crm-erp", label: { vi: "CRM & ERP", en: "CRM & ERP" } },
	{ id: "kiem-soat", label: { vi: "Kiểm soát & tài chính", en: "Control & finance" } },
	{ id: "nhan-su", label: { vi: "Nhân sự", en: "People & HR" } },
	{ id: "ban-hang", label: { vi: "Bán hàng", en: "Sales" } },
	{ id: "bao-mat", label: { vi: "Bảo mật & dữ liệu", en: "Security & data" } },
	{ id: "van-hanh", label: { vi: "Vận hành", en: "Operations" } },
	{ id: "tang-truong", label: { vi: "Tăng trưởng", en: "Growth" } },
	{ id: "dong-hanh", label: { vi: "Đồng hành & bàn giao", en: "Support & handover" } },
	{ id: "admin", label: { vi: "Giao diện admin MER", en: "MER admin interface" } },
];

export interface GalleryLink {
	label: Localized;
	href: string;
}

export interface GalleryItem {
	id: string;
	src: string;
	title: Localized;
	caption: Localized;
	alt: Localized;
	topic: GalleryTopicId;
	/** True for the pain-point illustration set created for this gallery. */
	isNew?: boolean;
	links: GalleryLink[];
}

const moduleLink = (slug: string, vi: string, en: string): GalleryLink => ({
	label: { vi, en },
	href: `/san-pham/${slug}`,
});
const industryLink = (slug: string, vi: string, en: string): GalleryLink => ({
	label: { vi, en },
	href: `/giai-phap/${slug}`,
});
const articleLink = (slug: string, vi: string, en: string): GalleryLink => ({
	label: { vi, en },
	href: `/bai-viet/${slug}`,
});
const estimatorLink: GalleryLink = {
	label: { vi: "Ước tính chi phí", en: "Estimate the cost" },
	href: "/uoc-tinh-chi-phi",
};
const bookingLink: GalleryLink = {
	label: { vi: "Đặt lịch tư vấn", en: "Book a consultation" },
	href: "/dat-lich-tu-van",
};

export const GALLERY_ITEMS: GalleryItem[] = [
	{
		id: "hq-hero-team",
		src: "/images/mer-wide-hq-hero-team.svg",
		isNew: true,
		topic: "dong-hanh",
		title: { vi: "Team dev MER tại studio", en: "The MER dev team in studio" },
		caption: {
			vi: "Design, Frontend, Backend và QA cùng một team — nỗi lo bàn giao rời rạc được giải quyết bằng một đầu mối chịu trách nhiệm.",
			en: "Design, Frontend, Backend and QA in one team — fragmented handover worries solved by a single accountable crew.",
		},
		alt: {
			vi: "Team dev MER làm việc trong studio nâu vàng với dashboard ERP lớn phía sau",
			en: "MER dev team working in an espresso-and-gold studio with a large ERP dashboard behind them",
		},
		links: [bookingLink, estimatorLink],
	},
	{
		id: "hq-pricing",
		src: "/images/mer-wide-hq-pricing.svg",
		isNew: true,
		topic: "kiem-soat",
		title: { vi: "Đầu tư đúng, không làm lại", en: "Invest right, never rebuild" },
		caption: {
			vi: "Báo giá rõ phạm vi ngay từ đầu giúp tránh bẫy giá rẻ rồi trả gấp nhiều lần để sửa và làm lại.",
			en: "A clear-scope quote upfront avoids the cheap trap that costs multiples to fix and rebuild.",
		},
		alt: {
			vi: "Chủ doanh nghiệp bắt tay Leader team dev MER bên laptop trong văn phòng ấm",
			en: "Business owner shaking hands with the MER dev team leader beside a laptop in a warm office",
		},
		links: [{ label: { vi: "Bảng giá MER", en: "MER pricing" }, href: "/bang-gia" }, estimatorLink],
	},
	{
		id: "hq-estimator",
		src: "/images/mer-wide-hq-estimator.svg",
		isNew: true,
		topic: "van-hanh",
		title: { vi: "Ước tính rõ trước khi làm", en: "Clear estimates before building" },
		caption: {
			vi: "Chốt phạm vi, thời gian và khoảng ngân sách sơ bộ trước giúp doanh nghiệp chủ động kế hoạch, không đội chi phí bất ngờ.",
			en: "Agreeing scope, timeline and a rough budget first keeps the business in control with no surprise overruns.",
		},
		alt: {
			vi: "Khách hàng và tư vấn MER lập kế hoạch dự án với giấy ghi chú và laptop",
			en: "Client and MER consultant planning project scope with sticky notes and a laptop",
		},
		links: [estimatorLink, bookingLink],
	},
	{
		id: "hq-booking",
		src: "/images/mer-wide-hq-booking.svg",
		isNew: true,
		topic: "dong-hanh",
		title: { vi: "Gặp trực tiếp tại Sài Gòn", en: "Meet in person in Saigon" },
		caption: {
			vi: "Trao đổi trực tiếp với Leader giúp hiểu đúng nỗi lo vận hành trước khi chọn giải pháp, thay vì báo giá qua loa.",
			en: "Talking directly with the Leader surfaces the real operational pain before choosing a solution, instead of a rushed quote.",
		},
		alt: {
			vi: "Leader team dev MER tư vấn trực tiếp cho chủ doanh nghiệp tại quán cà phê Sài Gòn",
			en: "MER dev team leader consulting a business owner in person at a Saigon cafe",
		},
		links: [bookingLink],
	},
	{
		id: "crm-care",
		src: "/images/mer-wide-pain-crm-care.svg",
		isNew: true,
		topic: "crm-erp",
		title: { vi: "Chăm khách không sót một ai", en: "Care for every customer, miss none" },
		caption: {
			vi: "Hồ sơ khách, lịch sử mua và nhắc chăm sóc nằm chung một nơi thay vì rải trong sổ tay và tin nhắn.",
			en: "Customer profiles, purchase history and care reminders in one place instead of notebooks and scattered chats.",
		},
		alt: {
			vi: "Minh họa màn hình CRM với danh sách khách hàng, đánh giá sao và thông báo chăm sóc",
			en: "Illustration of a CRM screen with customer list, star ratings and care notifications",
		},
		links: [
			moduleLink("customer-crm", "Module CRM khách hàng", "Customer CRM module"),
			industryLink("ban-le-erp", "Giải pháp bán lẻ ERP", "Retail ERP solution"),
		],
	},
	{
		id: "erp-command",
		src: "/images/mer-wide-pain-erp-command.svg",
		isNew: true,
		topic: "crm-erp",
		title: { vi: "Một màn hình điều hành toàn doanh nghiệp", en: "One screen to run the whole business" },
		caption: {
			vi: "Doanh thu, đơn hàng, kho và dòng tiền cùng hiện trên một dashboard thay vì hỏi từng bộ phận.",
			en: "Revenue, orders, stock and cash flow on one dashboard instead of asking each department.",
		},
		alt: {
			vi: "Minh họa dashboard ERP với thẻ KPI, biểu đồ đường và biểu đồ tròn",
			en: "Illustration of an ERP dashboard with KPI cards, a line chart and a donut chart",
		},
		links: [
			moduleLink("executive-workspace", "Không gian điều hành", "Executive workspace"),
			industryLink("nen-tang-tuy-bien", "Nền tảng tùy biến MER", "MER customisable platform"),
		],
	},
	{
		id: "control-dashboard",
		src: "/images/mer-wide-pain-control-dashboard.svg",
		isNew: true,
		topic: "kiem-soat",
		title: { vi: "Nhìn rõ số liệu, kiểm soát kịp thời", en: "See the numbers, stay in control" },
		caption: {
			vi: "Báo cáo và cảnh báo tự động giúp chủ doanh nghiệp phát hiện lệch số trước khi thành thất thoát.",
			en: "Automatic reports and alerts help owners spot discrepancies before they become losses.",
		},
		alt: {
			vi: "Minh họa chủ doanh nghiệp xem dashboard biểu đồ cột với kính lúp kiểm tra số liệu",
			en: "Illustration of a business owner reviewing a bar-chart dashboard with a magnifier",
		},
		links: [
			moduleLink("reporting-alerts", "Báo cáo & cảnh báo", "Reporting & alerts"),
			moduleLink("audit-activity", "Nhật ký kiểm soát", "Audit activity log"),
		],
	},
	{
		id: "staff-kpi",
		src: "/images/mer-wide-pain-staff-kpi.svg",
		isNew: true,
		topic: "nhan-su",
		title: { vi: "KPI nhân viên minh bạch, công bằng", en: "Transparent, fair staff KPIs" },
		caption: {
			vi: "Mục tiêu, kết quả và xếp hạng theo dữ liệu thật — hết tranh cãi cuối tháng ai làm tốt hơn ai.",
			en: "Goals, results and rankings from real data — no more end-of-month arguments about who performed best.",
		},
		alt: {
			vi: "Minh họa bục vinh danh nhân viên, bia mục tiêu và bảng xếp hạng KPI",
			en: "Illustration of a staff podium, a target and a KPI leaderboard",
		},
		links: [
			moduleLink("hrm-payroll", "Nhân sự & lương", "HR & payroll"),
			moduleLink("strategy-okr", "OKR & chiến lược", "Strategy & OKR"),
		],
	},
	{
		id: "warehouse-loss",
		src: "/images/mer-wide-pain-warehouse-loss.svg",
		isNew: true,
		topic: "van-hanh",
		title: { vi: "Kho hết thất thoát âm thầm", en: "Stop silent warehouse losses" },
		caption: {
			vi: "Quét mã, kiểm kê và đối chiếu tồn kho theo thời gian thực để ô trống trên kệ được phát hiện ngay.",
			en: "Barcode scanning, stocktaking and real-time inventory checks so an empty shelf slot is caught at once.",
		},
		alt: {
			vi: "Minh họa kệ kho với một ô hàng thiếu được đánh dấu và nhân viên quét mã bằng điện thoại",
			en: "Illustration of warehouse shelves with one missing slot flagged and staff scanning with a phone",
		},
		links: [
			moduleLink("advanced-warehouse", "Kho nâng cao", "Advanced warehouse"),
			moduleLink("catalog-inventory", "Danh mục & tồn kho", "Catalog & inventory"),
		],
	},
	{
		id: "omnichannel",
		src: "/images/mer-wide-pain-omnichannel.svg",
		isNew: true,
		topic: "ban-hang",
		title: { vi: "Bán mọi kênh, quản một nơi", en: "Sell everywhere, manage in one place" },
		caption: {
			vi: "Cửa hàng, website, sàn và mạng xã hội dùng chung tồn kho và đơn hàng, không còn bán trùng hay hết hàng oan.",
			en: "Store, website, marketplaces and social share one inventory and order pool — no overselling, no false stock-outs.",
		},
		alt: {
			vi: "Minh họa dashboard trung tâm kết nối cửa hàng, website, giao hàng và điện thoại",
			en: "Illustration of a central dashboard connected to store, website, delivery and phone",
		},
		links: [
			moduleLink("omnichannel", "Bán hàng đa kênh", "Omnichannel sales"),
			industryLink("thuong-mai-dien-tu", "Giải pháp thương mại điện tử", "E-commerce solution"),
		],
	},
	{
		id: "data-security",
		src: "/images/mer-wide-pain-data-security.svg",
		isNew: true,
		topic: "bao-mat",
		title: { vi: "Dữ liệu doanh nghiệp được khóa chặt", en: "Business data, locked down" },
		caption: {
			vi: "Phân quyền theo vai trò, nhật ký thao tác và xác thực nhiều lớp bảo vệ dữ liệu khách hàng và tài chính.",
			en: "Role-based permissions, activity logs and multi-factor authentication protect customer and financial data.",
		},
		alt: {
			vi: "Minh họa khiên bảo mật và ổ khóa giữa các biểu tượng quyền truy cập, khóa và tài liệu",
			en: "Illustration of a security shield and padlock among access, key and document icons",
		},
		links: [
			moduleLink("user-accounts", "Tài khoản & phân quyền", "Accounts & permissions"),
			moduleLink("audit-activity", "Nhật ký kiểm soát", "Audit activity log"),
		],
	},
	{
		id: "backup",
		src: "/images/mer-wide-pain-backup.svg",
		isNew: true,
		topic: "bao-mat",
		title: { vi: "Sao lưu tự động, khôi phục yên tâm", en: "Automatic backups, calm recovery" },
		caption: {
			vi: "Bản sao dữ liệu theo lịch và các mốc khôi phục rõ ràng để sự cố không biến thành mất trắng.",
			en: "Scheduled data copies and clear restore points so an incident never becomes a total loss.",
		},
		alt: {
			vi: "Minh họa đám mây sao lưu kết nối máy chủ và các mốc khôi phục theo thời gian",
			en: "Illustration of a backup cloud connected to servers and timed restore points",
		},
		links: [
			moduleLink("site-operations", "Vận hành hệ thống", "Site operations"),
			articleLink(
				"bao-tri-dai-han-va-cap-nhat-mer-platform",
				"Bài: bảo trì dài hạn",
				"Article: long-term maintenance",
			),
		],
	},
	{
		id: "staff-training",
		src: "/images/mer-wide-pain-staff-training.svg",
		isNew: true,
		topic: "nhan-su",
		title: { vi: "Đào tạo nhân viên dùng hệ thống thật nhanh", en: "Train staff on the system, fast" },
		caption: {
			vi: "Giao diện quen thuộc, hướng dẫn tại chỗ và checklist thao tác giúp đội ngũ làm chủ phần mềm sau bàn giao.",
			en: "A familiar interface, on-site guidance and task checklists help the team master the software after handover.",
		},
		alt: {
			vi: "Minh họa buổi đào tạo với bảng biểu đồ, checklist và nhân viên ngồi học",
			en: "Illustration of a training session with a chart board, checklist and seated staff",
		},
		links: [
			moduleLink("hrm-payroll", "Nhân sự & lương", "HR & payroll"),
			bookingLink,
		],
	},
	{
		id: "exec-meeting",
		src: "/images/mer-wide-pain-exec-meeting.svg",
		isNew: true,
		topic: "kiem-soat",
		title: { vi: "Họp điều hành bằng số thật", en: "Executive meetings run on real numbers" },
		caption: {
			vi: "Màn hình họp chiếu thẳng số liệu từ hệ thống — quyết định dựa trên dữ liệu, không dựa trên cảm tính.",
			en: "The meeting screen shows live system data — decisions based on evidence, not gut feeling.",
		},
		alt: {
			vi: "Minh họa cuộc họp điều hành quanh bàn với màn hình biểu đồ doanh thu",
			en: "Illustration of an executive meeting around a table with a revenue chart screen",
		},
		links: [
			moduleLink("executive-workspace", "Không gian điều hành", "Executive workspace"),
			moduleLink("bi-budgeting", "BI & ngân sách", "BI & budgeting"),
		],
	},
	{
		id: "finance-report",
		src: "/images/mer-wide-pain-finance-report.svg",
		isNew: true,
		topic: "kiem-soat",
		title: { vi: "Báo cáo tài chính rõ từng dòng", en: "Financial reports, clear line by line" },
		caption: {
			vi: "Thu chi, công nợ và lợi nhuận đối chiếu tự động, cuối kỳ không còn cảnh gom số từ nhiều file rời.",
			en: "Income, expenses, receivables and profit reconciled automatically — no more gathering numbers from loose files.",
		},
		alt: {
			vi: "Minh họa báo cáo tài chính dạng bảng, máy tính và đồng xu",
			en: "Illustration of a tabular financial report with a calculator and coins",
		},
		links: [
			moduleLink("accounting", "Kế toán", "Accounting"),
			moduleLink("finance-receivables", "Tài chính & công nợ", "Finance & receivables"),
		],
	},
	{
		id: "automation",
		src: "/images/mer-wide-pain-automation.svg",
		isNew: true,
		topic: "van-hanh",
		title: { vi: "Tự động hóa việc lặp lại mỗi ngày", en: "Automate the daily repetitive work" },
		caption: {
			vi: "Thông báo, phê duyệt, đồng bộ đơn và nhắc việc chạy tự động để nhân viên tập trung vào khách hàng.",
			en: "Notifications, approvals, order sync and reminders run themselves so staff can focus on customers.",
		},
		alt: {
			vi: "Minh họa bánh răng tự động hóa kết nối thông báo, tài liệu, tin nhắn và phê duyệt",
			en: "Illustration of automation gears connecting notifications, documents, messages and approvals",
		},
		links: [
			moduleLink("automation-api", "Tự động hóa & API", "Automation & API"),
			moduleLink("notifications", "Thông báo", "Notifications"),
		],
	},
	{
		id: "ai-ops",
		src: "/images/mer-wide-pain-ai-ops.svg",
		isNew: true,
		topic: "van-hanh",
		title: { vi: "Trợ lý AI hỗ trợ vận hành", en: "An AI assistant for operations" },
		caption: {
			vi: "Hỏi đáp số liệu, gợi ý hành động và tóm tắt tình hình kinh doanh ngay trong hệ thống quản trị.",
			en: "Ask about your numbers, get suggested actions and business summaries right inside the admin.",
		},
		alt: {
			vi: "Minh họa mạng nơ-ron và khung chat trợ lý AI với thẻ gợi ý hành động",
			en: "Illustration of a neural network and an AI assistant chat with a suggested-action card",
		},
		links: [
			moduleLink("ai-copilot", "Trợ lý AI Copilot", "AI Copilot"),
			moduleLink("growth-ai", "AI tăng trưởng", "Growth AI"),
		],
	},
	{
		id: "branch-expansion",
		src: "/images/mer-wide-pain-branch-expansion.svg",
		isNew: true,
		topic: "tang-truong",
		title: { vi: "Mở thêm chi nhánh, vẫn một hệ thống", en: "Open more branches, keep one system" },
		caption: {
			vi: "Trụ sở và từng cửa hàng dùng chung dữ liệu, giá và tồn kho — mở rộng mà không nhân đôi rối ren.",
			en: "Head office and every store share data, prices and stock — expand without multiplying the chaos.",
		},
		alt: {
			vi: "Minh họa bản đồ các cửa hàng chi nhánh kết nối về trụ sở trung tâm",
			en: "Illustration of a map of branch stores connected to a central head office",
		},
		links: [
			moduleLink("multi-company", "Đa chi nhánh / đa công ty", "Multi-company"),
			{
				label: { vi: "Ví dụ: ERP bán lẻ đa chi nhánh", en: "Example: multi-branch retail ERP" },
				href: "/vi-du/he-thong-ban-le-erp-da-chi-nhanh",
			},
		],
	},
	{
		id: "ecommerce-growth",
		src: "/images/mer-wide-pain-ecommerce-growth.svg",
		isNew: true,
		topic: "tang-truong",
		title: { vi: "Website bán hàng tăng trưởng đều", en: "An online store that keeps growing" },
		caption: {
			vi: "Gian hàng trên điện thoại, đóng gói và biểu đồ doanh số đi cùng nhau trong một quy trình khép kín.",
			en: "Mobile storefront, packing and sales charts move together in one closed-loop workflow.",
		},
		alt: {
			vi: "Minh họa cửa hàng trên điện thoại, biểu đồ doanh số tăng và thùng hàng đóng gói",
			en: "Illustration of a phone storefront, a rising sales chart and packing boxes",
		},
		links: [
			industryLink("thuong-mai-dien-tu", "Giải pháp thương mại điện tử", "E-commerce solution"),
			moduleLink("logistics-fulfilment", "Đóng gói & giao hàng", "Fulfilment & delivery"),
		],
	},
	{
		id: "maintenance",
		src: "/images/mer-wide-pain-maintenance.svg",
		isNew: true,
		topic: "dong-hanh",
		title: { vi: "Bảo trì dài hạn sau bàn giao", en: "Long-term maintenance after handover" },
		caption: {
			vi: "Theo dõi sức khỏe hệ thống, cập nhật và xử lý sự cố để phần mềm chạy ổn định năm này qua năm khác.",
			en: "System health monitoring, updates and incident handling keep the software stable year after year.",
		},
		alt: {
			vi: "Minh họa tủ máy chủ, cờ lê bảo trì và thẻ nhịp sức khỏe hệ thống",
			en: "Illustration of a server rack, a maintenance wrench and a system-health pulse card",
		},
		links: [
			moduleLink("assets-maintenance", "Tài sản & bảo trì", "Assets & maintenance"),
			articleLink(
				"bao-tri-dai-han-va-cap-nhat-mer-platform",
				"Bài: bảo trì dài hạn",
				"Article: long-term maintenance",
			),
		],
	},
	{
		id: "handover-training",
		src: "/images/mer-wide-pain-handover-training.svg",
		isNew: true,
		topic: "dong-hanh",
		title: { vi: "Bàn giao kèm đào tạo tận tay", en: "Handover with hands-on training" },
		caption: {
			vi: "Checklist bàn giao, trao quyền quản trị và hướng dẫn đội ngũ cho tới khi tự vận hành được.",
			en: "A handover checklist, admin rights transfer and team coaching until you can run it yourselves.",
		},
		alt: {
			vi: "Minh họa bảng checklist bàn giao và chiếc chìa khóa trao tay giữa hai người",
			en: "Illustration of a handover checklist board and a key passed between two people",
		},
		links: [bookingLink, estimatorLink],
	},
	{
		id: "saigon-consult",
		src: "/images/mer-wide-pain-saigon-consult.svg",
		isNew: true,
		topic: "dong-hanh",
		title: { vi: "Gặp trực tiếp tại Sài Gòn để tư vấn", en: "Meet in person in Saigon for advice" },
		caption: {
			vi: "Đội MER ở Sài Gòn, sẵn sàng ngồi cùng bạn phân tích bài toán trước khi viết dòng code đầu tiên.",
			en: "The MER team is in Saigon, ready to sit down and analyse your problem before the first line of code.",
		},
		alt: {
			vi: "Minh họa đường chân trời Sài Gòn buổi tối và bàn cà phê tư vấn hai người",
			en: "Illustration of the Saigon skyline at dusk and a two-person coffee consultation table",
		},
		links: [bookingLink, { label: { vi: "Liên hệ MER", en: "Contact MER" }, href: "/lien-he" }],
	},
	{
		id: "slow-reply",
		src: "/images/mer-wide-pain-slow-reply.svg",
		isNew: true,
		topic: "ban-hang",
		title: { vi: "Trả lời chậm là mất khách", en: "Slow replies lose customers" },
		caption: {
			vi: "Hộp thư hợp nhất, mẫu trả lời nhanh và nhắc việc giúp không tin nhắn nào bị bỏ quên quá lâu.",
			en: "A unified inbox, quick-reply templates and reminders mean no message waits too long.",
		},
		alt: {
			vi: "Minh họa khách chờ tin nhắn với đồng hồ, đồng hồ cát và các bong bóng chat chưa trả lời",
			en: "Illustration of a customer waiting with a clock, hourglass and unanswered chat bubbles",
		},
		links: [
			moduleLink("customer-crm", "Module CRM khách hàng", "Customer CRM module"),
			moduleLink("notifications", "Thông báo", "Notifications"),
		],
	},
	{
		id: "scattered-data",
		src: "/images/mer-wide-pain-scattered-data.svg",
		isNew: true,
		topic: "bao-mat",
		title: { vi: "Từ dữ liệu rời rạc thành một nguồn thật", en: "From scattered data to one source of truth" },
		caption: {
			vi: "Gom bảng tính, sổ sách và file rời vào một hệ thống duy nhất để mọi báo cáo khớp nhau.",
			en: "Bring spreadsheets, ledgers and loose files into one system so every report agrees.",
		},
		alt: {
			vi: "Minh họa giấy tờ rời rạc được gom thành một dashboard thống nhất",
			en: "Illustration of scattered papers being gathered into one unified dashboard",
		},
		links: [
			moduleLink("platform-core", "Lõi nền tảng MER", "MER platform core"),
			industryLink("nen-tang-tuy-bien", "Nền tảng tùy biến MER", "MER customisable platform"),
		],
	},
	{
		id: "approval-flow",
		src: "/images/mer-wide-pain-approval-flow.svg",
		isNew: true,
		topic: "van-hanh",
		title: { vi: "Phê duyệt rõ người, rõ bước", en: "Approvals with clear owners and steps" },
		caption: {
			vi: "Đề xuất đi qua đúng người duyệt, có nhắc việc và dấu xác nhận — không còn chờ ký giấy vòng vòng.",
			en: "Requests flow to the right approvers with reminders and a clear sign-off — no more paper chasing.",
		},
		alt: {
			vi: "Minh họa quy trình phê duyệt bốn bước từ tài liệu tới dấu xác nhận",
			en: "Illustration of a four-step approval flow from document to sign-off stamp",
		},
		links: [
			moduleLink("documents-approvals", "Tài liệu & phê duyệt", "Documents & approvals"),
			moduleLink("projects-tasks", "Dự án & công việc", "Projects & tasks"),
		],
	},
	{
		id: "cost-saving",
		src: "/images/mer-wide-pain-cost-saving.svg",
		isNew: true,
		topic: "kiem-soat",
		title: { vi: "Tiết kiệm chi phí vận hành mỗi tháng", en: "Save operating costs every month" },
		caption: {
			vi: "Tự động hóa và kiểm soát thất thoát giúp chi phí đi xuống trong khi doanh thu vẫn đi lên.",
			en: "Automation and loss control bring costs down while revenue keeps climbing.",
		},
		alt: {
			vi: "Minh họa heo đất tiết kiệm và biểu đồ chi phí giảm dần",
			en: "Illustration of a piggy bank and a declining cost chart",
		},
		links: [estimatorLink, moduleLink("bi-budgeting", "BI & ngân sách", "BI & budgeting")],
	},
	{
		id: "cheap-trap",
		src: "/images/mer-wide-pain-cheap-trap.svg",
		isNew: true,
		topic: "dong-hanh",
		title: { vi: "Rẻ lúc đầu, đắt về sau", en: "Cheap at first, costly later" },
		caption: {
			vi: "Phần mềm chắp vá giá rẻ thường nứt vỡ khi doanh nghiệp lớn lên; nền tảng vững giúp tránh làm lại từ đầu.",
			en: "Patchwork bargain software tends to crack as the business grows; a solid platform avoids starting over.",
		},
		alt: {
			vi: "Minh họa thùng hàng nứt vỡ với thẻ giá rẻ, biển cảnh báo và tòa nhà nền tảng vững chắc",
			en: "Illustration of a cracked bargain box with a price tag, warning sign and a solid platform building",
		},
		links: [
			articleLink(
				"vi-sao-mer-khong-dung-wordpress",
				"Bài: vì sao MER không dùng WordPress",
				"Article: why MER does not use WordPress",
			),
			estimatorLink,
		],
	},
	{
		id: "seo-growth",
		src: "/images/mer-wide-pain-seo-growth.svg",
		isNew: true,
		topic: "tang-truong",
		title: { vi: "Lên top tìm kiếm, khách tự tìm đến", en: "Rank on search, let customers find you" },
		caption: {
			vi: "Cấu trúc trang chuẩn SEO, tốc độ nhanh và nội dung song ngữ giúp website được Google ghi nhận tốt hơn.",
			en: "SEO-ready page structure, fast loading and bilingual content help Google surface your website.",
		},
		alt: {
			vi: "Minh họa kết quả tìm kiếm đứng đầu kèm tên lửa tăng trưởng",
			en: "Illustration of a top search result with a growth rocket",
		},
		links: [
			moduleLink("platform-seo", "SEO nền tảng", "Platform SEO"),
			moduleLink("product-seo", "SEO sản phẩm", "Product SEO"),
		],
	},
	/* ---- Selected existing MER artwork ---- */
	{
		id: "erp-dashboard",
		src: "/images/mer-wide-img-erp-dashboard.svg",
		topic: "crm-erp",
		title: { vi: "Dashboard ERP tổng quan", en: "ERP overview dashboard" },
		caption: {
			vi: "Hình minh họa màn hình quản trị MER với số liệu kinh doanh tập trung.",
			en: "MER admin illustration with centralised business figures.",
		},
		alt: { vi: "Minh họa dashboard ERP của MER Platform", en: "MER Platform ERP dashboard illustration" },
		links: [moduleLink("executive-workspace", "Không gian điều hành", "Executive workspace")],
	},
	{
		id: "retail-pos",
		src: "/images/mer-wide-img-retail-pos.svg",
		topic: "ban-hang",
		title: { vi: "Điểm bán lẻ tại quầy", en: "Retail point of sale" },
		caption: {
			vi: "Bán hàng tại quầy nhanh, đồng bộ tồn kho và hóa đơn với toàn hệ thống.",
			en: "Fast counter sales with stock and invoices synced across the system.",
		},
		alt: { vi: "Minh họa quầy bán lẻ và máy POS", en: "Illustration of a retail counter and POS terminal" },
		links: [
			moduleLink("pos-sales", "Bán hàng POS", "POS sales"),
			industryLink("ban-le-erp", "Giải pháp bán lẻ ERP", "Retail ERP solution"),
		],
	},
	{
		id: "warehouse",
		src: "/images/mer-wide-img-warehouse.svg",
		topic: "van-hanh",
		title: { vi: "Kho hàng ngăn nắp", en: "An orderly warehouse" },
		caption: {
			vi: "Sơ đồ vị trí, nhập xuất và kiểm kê giúp kho luôn khớp số trên hệ thống.",
			en: "Bin locations, in/out movements and stocktaking keep the warehouse matching the system.",
		},
		alt: { vi: "Minh họa kho hàng với kệ và thùng hàng", en: "Illustration of a warehouse with shelves and boxes" },
		links: [moduleLink("advanced-warehouse", "Kho nâng cao", "Advanced warehouse")],
	},
	{
		id: "ecommerce-packing",
		src: "/images/mer-wide-img-ecommerce-packing.svg",
		topic: "ban-hang",
		title: { vi: "Đóng gói đơn thương mại điện tử", en: "Packing e-commerce orders" },
		caption: {
			vi: "Từ đơn hàng tới thùng đóng gói và vận đơn trong một quy trình liền mạch.",
			en: "From order to packed box and shipping label in one smooth workflow.",
		},
		alt: { vi: "Minh họa đóng gói đơn hàng thương mại điện tử", en: "Illustration of packing e-commerce orders" },
		links: [industryLink("thuong-mai-dien-tu", "Giải pháp thương mại điện tử", "E-commerce solution")],
	},
	{
		id: "qr-payment",
		src: "/images/mer-wide-img-qr-payment.svg",
		topic: "kiem-soat",
		title: { vi: "Thanh toán QR, đối soát tự động", en: "QR payments, automatic reconciliation" },
		caption: {
			vi: "Khách quét QR, hệ thống tự khớp giao dịch với đơn hàng và công nợ.",
			en: "Customers scan a QR code; the system matches the payment to orders and receivables.",
		},
		alt: { vi: "Minh họa thanh toán bằng mã QR", en: "Illustration of QR-code payment" },
		links: [
			moduleLink("bank-qr-payments", "Thanh toán QR ngân hàng", "Bank QR payments"),
			articleLink(
				"thanh-toan-vi-dien-tu-qr-ngan-hang-doi-soat",
				"Bài: thanh toán & đối soát",
				"Article: payments & reconciliation",
			),
		],
	},
	{
		id: "design-figma",
		src: "/images/mer-wide-img-design-figma.svg",
		topic: "dong-hanh",
		title: { vi: "Thiết kế theo Figma riêng từng khách", en: "Design from each client's Figma" },
		caption: {
			vi: "Giao diện được code tay theo bản thiết kế Figma, không dùng mẫu dựng sẵn.",
			en: "Interfaces hand-coded from the Figma design, never from a ready-made template.",
		},
		alt: { vi: "Minh họa thiết kế giao diện trên Figma", en: "Illustration of interface design in Figma" },
		links: [
			articleLink("tu-figma-den-ngay-ra-mat", "Bài: từ Figma tới ngày ra mắt", "Article: from Figma to launch"),
			industryLink("nen-tang-tuy-bien", "Nền tảng tùy biến MER", "MER customisable platform"),
		],
	},
	{
		id: "backend-server",
		src: "/images/mer-wide-img-backend-server.svg",
		topic: "bao-mat",
		title: { vi: "Backend chắc, website nhanh", en: "Solid backend, fast website" },
		caption: {
			vi: "Kiến trúc máy chủ và API được xây để chịu tải và mở rộng lâu dài.",
			en: "Server and API architecture built to handle load and scale over time.",
		},
		alt: { vi: "Minh họa máy chủ backend của MER", en: "Illustration of the MER backend server" },
		links: [
			articleLink(
				"backend-chac-website-nhanh-nghia-la-gi",
				"Bài: backend chắc nghĩa là gì",
				"Article: what a solid backend means",
			),
			moduleLink("architecture-operations", "Kiến trúc & vận hành", "Architecture & operations"),
		],
	},
	{
		id: "handover",
		src: "/images/mer-wide-img-handover.svg",
		topic: "dong-hanh",
		title: { vi: "Bàn giao sản phẩm hoàn chỉnh", en: "Delivering the finished product" },
		caption: {
			vi: "Nghiệm thu, bàn giao tài khoản quản trị và tài liệu vận hành đầy đủ.",
			en: "Acceptance, admin account handover and complete operating documentation.",
		},
		alt: { vi: "Minh họa bàn giao sản phẩm phần mềm", en: "Illustration of software product handover" },
		links: [bookingLink],
	},
	{
		id: "team-leader",
		src: "/images/mer-wide-img-team-leader.svg",
		topic: "dong-hanh",
		title: { vi: "Leader cùng đội Design, Dev, QA", en: "A leader with Design, Dev and QA" },
		caption: {
			vi: "Một đầu mối chịu trách nhiệm, đội ngũ đủ vai trò từ thiết kế tới kiểm thử.",
			en: "One accountable lead, with a full team from design to QA.",
		},
		alt: { vi: "Minh họa leader và đội ngũ phát triển MER", en: "Illustration of the MER leader and development team" },
		links: [{ label: { vi: "Hồ sơ leader", en: "Leader profile" }, href: "/portfolio" }],
	},
	{
		id: "mini-supermarket",
		src: "/images/mer-wide-img-mini-supermarket.svg",
		topic: "ban-hang",
		title: { vi: "Siêu thị mini, tạp hóa hiện đại", en: "Modern mini-supermarkets and grocers" },
		caption: {
			vi: "Quản lý hàng nghìn mặt hàng, hạn dùng và giá bán trong một hệ thống.",
			en: "Manage thousands of SKUs, expiry dates and prices in one system.",
		},
		alt: { vi: "Minh họa siêu thị mini", en: "Illustration of a mini supermarket" },
		links: [industryLink("tap-hoa-sieu-thi-mini", "Giải pháp tạp hóa & siêu thị mini", "Grocery & mini-supermarket solution")],
	},
	{
		id: "real-estate",
		src: "/images/mer-wide-img-real-estate.svg",
		topic: "tang-truong",
		title: { vi: "Website dự án bất động sản", en: "Real-estate project websites" },
		caption: {
			vi: "Giới thiệu dự án, giỏ hàng căn hộ và thu lead tư vấn trên cùng nền tảng.",
			en: "Project showcase, unit inventory and lead capture on one platform.",
		},
		alt: { vi: "Minh họa dự án bất động sản", en: "Illustration of a real-estate project" },
		links: [
			industryLink("bat-dong-san", "Giải pháp bất động sản", "Real-estate solution"),
			moduleLink("real-estate", "Module bất động sản", "Real-estate module"),
		],
	},
	{
		id: "newsroom",
		src: "/images/mer-wide-img-newsroom.svg",
		topic: "tang-truong",
		title: { vi: "Tòa soạn và trang tin tức", en: "Newsrooms and news sites" },
		caption: {
			vi: "Quy trình biên tập, duyệt bài và xuất bản nhanh cho đội nội dung.",
			en: "Editorial workflow, article approval and fast publishing for content teams.",
		},
		alt: { vi: "Minh họa tòa soạn báo điện tử", en: "Illustration of an online newsroom" },
		links: [
			industryLink("tin-tuc-noi-dung", "Giải pháp tin tức & nội dung", "News & content solution"),
			moduleLink("content-cms", "CMS nội dung", "Content CMS"),
		],
	},
	{
		id: "delivery",
		src: "/images/mer-wide-img-delivery.svg",
		topic: "van-hanh",
		title: { vi: "Giao hàng và thu hộ COD", en: "Delivery and cash on delivery" },
		caption: {
			vi: "Theo dõi chuyến giao, đối soát tiền thu hộ và xử lý hoàn hàng rõ ràng.",
			en: "Track deliveries, reconcile COD cash and handle returns clearly.",
		},
		alt: { vi: "Minh họa giao hàng tận nơi", en: "Illustration of doorstep delivery" },
		links: [moduleLink("delivery-cod", "Giao hàng & COD", "Delivery & COD")],
	},
	{
		id: "qa-testing",
		src: "/images/mer-wide-img-qa-testing.svg",
		topic: "van-hanh",
		title: { vi: "Kiểm thử kỹ trước khi ra mắt", en: "Thorough testing before launch" },
		caption: {
			vi: "Đội QA rà soát chức năng, giao diện và hiệu năng trên nhiều thiết bị.",
			en: "The QA team checks features, interface and performance across devices.",
		},
		alt: { vi: "Minh họa kiểm thử chất lượng phần mềm", en: "Illustration of software quality testing" },
		links: [moduleLink("release-progress", "Phát hành & tiến độ", "Release & progress")],
	},
	/* ---- MER admin interface illustrations (fictional data) ---- */
	...ADMIN_SCREENS.map((screen): GalleryItem => ({
		id: screen.id,
		src: screen.src,
		isNew: true,
		topic: "admin",
		title: screen.title,
		caption: {
			vi: `${screen.solution.vi} (Giao diện admin MER — minh họa, dữ liệu giả lập.)`,
			en: `${screen.solution.en} (MER admin interface — illustration, simulated data.)`,
		},
		alt: screen.alt,
		links: [{ label: screen.hrefLabel, href: screen.href }],
	})),
];

export function galleryTopicLabel(topic: GalleryTopicId): Localized {
	return GALLERY_TOPICS.find((item) => item.id === topic)?.label ?? { vi: topic, en: topic };
}

/* One illustration per MER module (67), linked to its module page. */
const MODULE_GALLERY_ITEMS: GalleryItem[] = PRODUCTS.map((product) => ({
	id: `module-${product.slug}`,
	src: moduleImageSrc(product.slug),
	title: { vi: product.nameVi, en: product.nameEn },
	caption: { vi: product.descVi, en: product.descEn },
	alt: {
		vi: `Hình minh họa chức năng ${product.nameVi}`,
		en: `Illustration of ${product.nameEn}`,
	},
	topic: "crm-erp",
	links: [moduleLink(product.slug, product.nameVi, product.nameEn)],
}));
GALLERY_ITEMS.push(...MODULE_GALLERY_ITEMS);
