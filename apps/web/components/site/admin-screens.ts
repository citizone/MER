/**
 * MER admin showcase screens: nine admin interfaces the MER team builds
 * (executive dashboard, POS, multi-branch warehouse, CRM, e-commerce
 * orders, revenue/profit reports, HR/KPI, permissions/audit, module
 * settings). Artwork is original illustration with fictional data —
 * three AI-generated screens embedded as base64 JPEG in SVG wrappers
 * (same mechanism as the rest of the site artwork) and six
 * programmatic SVG screens (POS included: pure MER branding, generic
 * Vietnamese product names, role labels instead of person names) —
 * never customer screenshots or real data, no external brand.
 * Every screen is labelled on-site "Giao diện admin MER (minh họa)" /
 * "MER admin interface (illustration)" and links to the real module
 * page that explains the capability pictured.
 */
import type { Localized } from "./language";
import { MODULE_COUNT } from "./platform-stats";

export interface AdminScreen {
	id: string;
	src: string;
	/** Short tab label. */
	tab: Localized;
	title: Localized;
	/** The business pain this screen answers. */
	pain: Localized;
	/** How the MER admin solves it. */
	solution: Localized;
	alt: Localized;
	/** Destination when the artwork / CTA is clicked. */
	href: string;
	hrefLabel: Localized;
}

export const ADMIN_ILLUSTRATION_LABEL: Localized = {
	vi: "Giao diện admin MER (minh họa)",
	en: "MER admin interface (illustration)",
};

export const ADMIN_SCREENS: AdminScreen[] = [
	{
		id: "admin-dashboard",
		src: "/images/mer-admin-dashboard.svg",
		tab: { vi: "Dashboard điều hành", en: "Executive dashboard" },
		title: { vi: "Một màn hình điều hành toàn doanh nghiệp", en: "One screen to run the whole business" },
		pain: {
			vi: "Nỗi lo: muốn biết hôm nay bán được bao nhiêu phải hỏi từng bộ phận, số mỗi nơi một kiểu.",
			en: "The pain: knowing today's sales means asking every department, and each number differs.",
		},
		solution: {
			vi: "Giải pháp: doanh thu, đơn hàng, khách hàng và tồn kho cùng hiện trên một dashboard điều hành, cập nhật từ dữ liệu thật của hệ thống.",
			en: "The fix: revenue, orders, customers and stock on one executive dashboard, updated from real system data.",
		},
		alt: {
			vi: "Minh họa dashboard điều hành admin MER với thẻ KPI, biểu đồ doanh thu và bảng đơn hàng gần đây",
			en: "Illustration of the MER admin executive dashboard with KPI cards, a revenue chart and a recent-orders table",
		},
		href: "/san-pham/executive-workspace",
		hrefLabel: { vi: "Module Không gian điều hành", en: "Executive workspace module" },
	},
	{
		id: "admin-pos",
		src: "/images/mer-admin-pos.svg",
		tab: { vi: "POS bán hàng", en: "POS sales" },
		title: { vi: "Thu ngân nhanh, không xếp hàng chờ", en: "Fast checkout, no queues" },
		pain: {
			vi: "Nỗi lo: giờ cao điểm khách xếp hàng, thu ngân bấm chậm, cuối ca lệch tiền không rõ vì sao.",
			en: "The pain: peak-hour queues, slow checkout, and end-of-shift cash that never quite balances.",
		},
		solution: {
			vi: "Giải pháp: màn hình POS chọn món/sản phẩm một chạm, quét mã vạch, thanh toán QR và đối soát cuối ca tự động.",
			en: "The fix: a one-tap POS screen with barcode scanning, QR payment and automatic end-of-shift reconciliation.",
		},
		alt: {
			vi: "Minh họa màn hình POS admin MER với lưới sản phẩm và panel đơn hàng thanh toán QR",
			en: "Illustration of the MER admin POS screen with a product grid and a QR-payment order panel",
		},
		href: "/san-pham/pos-sales",
		hrefLabel: { vi: "Module Bán hàng POS", en: "POS sales module" },
	},
	{
		id: "admin-warehouse",
		src: "/images/mer-admin-warehouse.svg",
		tab: { vi: "Kho đa chi nhánh", en: "Multi-branch warehouse" },
		title: { vi: "Kho mọi chi nhánh, nhìn một chỗ", en: "Every branch's stock, in one view" },
		pain: {
			vi: "Nỗi lo: chi nhánh này hết hàng trong khi chi nhánh kia tồn đầy, thất thoát kho không ai phát hiện.",
			en: "The pain: one branch stocks out while another overflows, and warehouse losses go unnoticed.",
		},
		solution: {
			vi: "Giải pháp: tồn kho theo từng chi nhánh/kho, cảnh báo sắp hết, chuyển kho và kiểm kê đối chiếu theo thời gian thực.",
			en: "The fix: stock per branch and warehouse, low-stock alerts, transfers and real-time stocktaking checks.",
		},
		alt: {
			vi: "Minh họa màn hình kho đa chi nhánh admin MER với biểu đồ tồn kho theo chi nhánh và bảng SKU",
			en: "Illustration of the MER admin multi-branch warehouse screen with stock-by-branch chart and SKU table",
		},
		href: "/san-pham/advanced-warehouse",
		hrefLabel: { vi: "Module Kho nâng cao", en: "Advanced warehouse module" },
	},
	{
		id: "admin-crm",
		src: "/images/mer-admin-crm.svg",
		tab: { vi: "CRM khách hàng", en: "Customer CRM" },
		title: { vi: "Chăm khách không sót một ai", en: "Care for every customer, miss none" },
		pain: {
			vi: "Nỗi lo: hồ sơ khách nằm trong sổ tay và tin nhắn, nhân viên nghỉ là mất luôn lịch sử chăm sóc.",
			en: "The pain: customer records live in notebooks and chats; when staff leave, the care history leaves too.",
		},
		solution: {
			vi: "Giải pháp: hồ sơ, lịch sử mua và nhắc chăm sóc tự động nằm chung một nơi cho cả đội cùng thấy.",
			en: "The fix: profiles, purchase history and automatic care reminders in one place the whole team can see.",
		},
		alt: {
			vi: "Minh họa màn hình CRM admin MER với thẻ KPI khách hàng và bảng danh sách chăm sóc",
			en: "Illustration of the MER admin CRM screen with customer KPI cards and a care list table",
		},
		href: "/san-pham/customer-crm",
		hrefLabel: { vi: "Module CRM khách hàng", en: "Customer CRM module" },
	},
	{
		id: "admin-orders",
		src: "/images/mer-admin-orders.svg",
		tab: { vi: "Đơn hàng TMĐT", en: "E-commerce orders" },
		title: { vi: "Bán mọi kênh, xử lý một hàng đợi", en: "Sell everywhere, process one queue" },
		pain: {
			vi: "Nỗi lo: đơn từ website, sàn và mạng xã hội mỗi nơi một kiểu, bán trùng hàng rồi phải hủy đơn xin lỗi khách.",
			en: "The pain: orders from website, marketplaces and social each look different; overselling ends in cancelled orders and apologies.",
		},
		solution: {
			vi: "Giải pháp: mọi kênh đổ về một hàng đợi đơn hàng, dùng chung tồn kho, đối soát COD và QR tự động.",
			en: "The fix: every channel feeds one order queue sharing the same inventory, with automatic COD and QR reconciliation.",
		},
		alt: {
			vi: "Minh họa màn hình đơn hàng thương mại điện tử admin MER với trạng thái xử lý từng kênh bán",
			en: "Illustration of the MER admin e-commerce orders screen with processing status per sales channel",
		},
		href: "/san-pham/omnichannel",
		hrefLabel: { vi: "Module Bán hàng đa kênh", en: "Omnichannel sales module" },
	},
	{
		id: "admin-reports",
		src: "/images/mer-admin-reports.svg",
		tab: { vi: "Báo cáo doanh thu", en: "Revenue reports" },
		title: { vi: "Doanh thu và lợi nhuận rõ từng dòng", en: "Revenue and profit, clear line by line" },
		pain: {
			vi: "Nỗi lo: cuối tháng gom số từ nhiều file rời, bán nhiều mà không biết thật sự lãi bao nhiêu.",
			en: "The pain: month-end means gathering numbers from loose files; lots of sales, no idea of the real profit.",
		},
		solution: {
			vi: "Giải pháp: báo cáo doanh thu, chi phí, lợi nhuận và biên lợi nhuận theo tháng/sản phẩm/chi nhánh, xuất file một chạm.",
			en: "The fix: revenue, cost, profit and margin reports by month, product and branch, exported in one tap.",
		},
		alt: {
			vi: "Minh họa màn hình báo cáo doanh thu lợi nhuận admin MER với biểu đồ cột và bảng tổng hợp tháng",
			en: "Illustration of the MER admin revenue and profit report screen with a bar chart and monthly summary table",
		},
		href: "/san-pham/reporting-alerts",
		hrefLabel: { vi: "Module Báo cáo & cảnh báo", en: "Reporting & alerts module" },
	},
	{
		id: "admin-hr",
		src: "/images/mer-admin-hr.svg",
		tab: { vi: "Nhân sự & KPI", en: "HR & KPI" },
		title: { vi: "KPI minh bạch, lương tính tự động", en: "Transparent KPIs, automatic payroll" },
		pain: {
			vi: "Nỗi lo: chấm công giấy, KPI cảm tính, cuối tháng tranh cãi ai làm tốt hơn ai và tính lương mất nhiều ngày.",
			en: "The pain: paper timesheets, gut-feel KPIs, month-end arguments and days spent calculating payroll.",
		},
		solution: {
			vi: "Giải pháp: chấm công, mục tiêu và xếp hạng theo dữ liệu thật; bảng lương tự tính từ công và KPI.",
			en: "The fix: attendance, goals and rankings from real data; payroll calculated automatically from attendance and KPI.",
		},
		alt: {
			vi: "Minh họa màn hình nhân sự KPI admin MER với thanh tiến độ phòng ban và bảng xếp hạng nhân viên",
			en: "Illustration of the MER admin HR and KPI screen with department progress bars and a staff leaderboard",
		},
		href: "/san-pham/hrm-payroll",
		hrefLabel: { vi: "Module Nhân sự & lương", en: "HR & payroll module" },
	},
	{
		id: "admin-permissions",
		src: "/images/mer-admin-permissions.svg",
		tab: { vi: "Phân quyền & audit", en: "Permissions & audit" },
		title: { vi: "Ai được xem gì, ai đã sửa gì", en: "Who can see what, who changed what" },
		pain: {
			vi: "Nỗi lo: nhân viên xem được giá vốn và lương của nhau, số liệu bị sửa mà không biết ai sửa lúc nào.",
			en: "The pain: staff can see cost prices and each other's salaries, and figures change with no trace of who did it.",
		},
		solution: {
			vi: "Giải pháp: phân quyền theo vai trò, xác thực hai lớp và nhật ký kiểm soát ghi vết mọi thao tác quan trọng.",
			en: "The fix: role-based permissions, two-factor authentication and an audit log tracing every important action.",
		},
		alt: {
			vi: "Minh họa màn hình phân quyền và nhật ký kiểm soát admin MER với bảng thao tác gần đây",
			en: "Illustration of the MER admin permissions and audit screen with a recent-actions table",
		},
		href: "/san-pham/user-accounts",
		hrefLabel: { vi: "Module Tài khoản & phân quyền", en: "Accounts & permissions module" },
	},
	{
		id: "admin-modules",
		src: "/images/mer-admin-modules.svg",
		tab: { vi: "Cài đặt module", en: "Module settings" },
		title: { vi: "Bật đúng module doanh nghiệp cần", en: "Switch on exactly the modules you need" },
		pain: {
			vi: "Nỗi lo: mua phần mềm đóng gói sẵn thì thừa tính năng, thiếu đúng phần mình cần, muốn thêm lại phải làm lại từ đầu.",
			en: "The pain: off-the-shelf software brings bloat yet misses what you need, and adding anything means starting over.",
		},
		solution: {
			vi: `Giải pháp: ${MODULE_COUNT} module thật của MER Platform — CORE bắt buộc, pack ngành và module chọn thêm, thêm/gỡ theo nhu cầu mà không xây lại backend hay admin.`,
			en: `The fix: MER Platform's ${MODULE_COUNT} real modules — mandatory CORE, industry packs and optional modules, added or removed without rebuilding the backend or admin.`,
		},
		alt: {
			vi: "Minh họa màn hình cài đặt module admin MER với danh sách module và nút bật tắt",
			en: "Illustration of the MER admin module settings screen with a module list and on/off toggles",
		},
		href: "/san-pham",
		hrefLabel: { vi: `Xem ${MODULE_COUNT} module MER`, en: `Browse MER's ${MODULE_COUNT} modules` },
	},
];
