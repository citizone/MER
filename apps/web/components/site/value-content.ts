/**
 * Value-story content for the MER public site, bilingual vi/en.
 *
 * Purpose (owner brief 2026-12-12): a dev team should not present like
 * an ordinary business. Every block answers, in plain everyday
 * language for non-technical owners: what painful problem → how MER
 * solves it → what measurable benefit → what real proof → next step.
 *
 * Honesty rules: only real known numbers (24 real projects, 67
 * modules/routes from platform-stats, reference budget ranges mirrored from
 * pricing.ts / the estimator). No invented testimonials, no promised
 * percentages, no competitor names.
 */
import type { Localized } from "./language";
import { MODULE_COUNT, formatRouteCount } from "./platform-stats";

export type { Localized };
const L = (vi: string, en: string): Localized => ({ vi, en });

export const VALUE_COPY = {
	seoTitle: L(
		"Vì sao đáng đầu tư với team dev MER | MER Platform",
		"Why investing with the MER dev team is worth it | MER Platform",
	),
	seoDescription: L(
		`Chi phí ẩn của làm rẻ rồi làm lại, bạn nhận được gì ở từng mức đầu tư từ 3 triệu đến vài tỷ, bằng chứng 24 dự án thật, ${MODULE_COUNT} module, demo admin xem thật — giải thích dễ hiểu cho chủ doanh nghiệp.`,
		`The hidden cost of building cheap then rebuilding, what you get at each investment level from VND 3 million to several billion, proof from 35 real projects and ${MODULE_COUNT} modules, and a real admin demo — explained plainly for business owners.`,
	),
	heroKicker: L("Không bán website · Bán sự yên tâm vận hành", "Not selling a website · Selling peace of mind"),
	heroTitle: L(
		"Bạn không trả tiền cho vài trang web. Bạn trả tiền để doanh nghiệp chạy nhẹ hơn mỗi ngày.",
		"You are not paying for a few web pages. You are paying for a business that runs lighter every day.",
	),
	heroLead: L(
		"Trang này giải thích thẳng, bằng ngôn ngữ đời thường: tiền của bạn đi đâu, nhận lại gì ở từng mức đầu tư, MER đã làm được gì thật, và vì sao bạn có thể kiểm chứng trước khi quyết định.",
		"This page explains it straight, in everyday language: where your money goes, what you get at each investment level, what MER has really built, and how you can verify it before deciding.",
	),
};

/** 1 — Why it is worth it: hidden costs vs investing right once. */
export interface HiddenCost {
	id: string;
	title: Localized;
	pain: Localized;
	mer: Localized;
	benefit: Localized;
	example: Localized;
}
export const HIDDEN_COSTS: HiddenCost[] = [
	{
		id: "rebuild",
		title: L("Làm rẻ trước, làm lại sau — trả tiền hai lần", "Cheap first, rebuild later — paying twice"),
		pain: L(
			"Website làm vội vài triệu thường chỉ đẹp lúc bàn giao. Vài tháng sau muốn thêm bán hàng, thêm chi nhánh, thêm báo cáo là phải đập đi làm lại từ đầu, mất cả tiền lẫn thời gian chờ.",
			"A rushed few-million website often only looks good at handover. Months later, adding online sales, a branch or reports means tearing it down and starting over — losing money and months of waiting.",
		),
		mer: L(
			"MER xây trên nền CORE + module theo ngành: hôm nay làm website giới thiệu, mai gắn thêm bán hàng, kho, POS, CRM vào cùng một hệ thống, không xây lại backend/admin.",
			"MER builds on a CORE + industry-module foundation: start with a brochure site today, attach sales, inventory, POS and CRM to the same system tomorrow — no backend/admin rebuild.",
		),
		benefit: L(
			"Mỗi đồng đầu tư cộng dồn thành tài sản, thay vì bị xóa sổ khi doanh nghiệp lớn lên.",
			"Every dong invested compounds into an asset instead of being written off as you grow.",
		),
		example: L(
			"Ví dụ: quán cà phê 1 chi nhánh hôm nay, mở thêm 3 chi nhánh năm sau chỉ cần bật thêm module kho/POS, dữ liệu cũ giữ nguyên.",
			"Example: a one-branch café today opens three more next year by switching on inventory/POS modules — existing data stays intact.",
		),
	},
	{
		id: "data",
		title: L("Mất dữ liệu, bị khóa chặt vào một nơi", "Losing your data, locked into one vendor"),
		pain: L(
			"Nhiều nơi giữ luôn tài khoản, mã nguồn và dữ liệu khách hàng. Muốn đổi nhà cung cấp là mất lịch sử đơn hàng, danh sách khách, hoặc phải năn nỉ xin lại chính dữ liệu của mình.",
			"Many vendors keep the accounts, source code and customer data. Switching means losing order history and customer lists — or begging for your own data back.",
		),
		mer: L(
			"MER bàn giao rõ ràng phạm vi, dữ liệu nằm trong hệ thống của bạn, frontend/backend tách bạch, có bảo trì dài hạn sau bàn giao thay vì 'xong là hết trách nhiệm'.",
			"MER hands over a clear scope, your data lives in your system, frontend/backend are cleanly separated, and long-term maintenance continues after handover instead of 'done means gone'.",
		),
		benefit: L(
			"Dữ liệu khách hàng và đơn hàng — tài sản quý nhất của doanh nghiệp — luôn thuộc về bạn.",
			"Customer and order data — your business's most valuable asset — always belongs to you.",
		),
		example: L(
			"Ví dụ: shop thời trang đổi đội vận hành vẫn giữ nguyên 3 năm lịch sử mua hàng để chăm sóc khách cũ.",
			"Example: a fashion shop changing its operations team still keeps three years of purchase history to care for returning customers.",
		),
	},
	{
		id: "slow",
		title: L("Web chậm, lỗi vặt — khách lặng lẽ bỏ đi", "Slow pages and small bugs — customers quietly leave"),
		pain: L(
			"Trang tải chậm, nút đặt hàng lỗi trên điện thoại, giá hiển thị sai: khách không phàn nàn, họ chỉ mua ở nơi khác. Bạn mất doanh thu mà không biết mất ở đâu.",
			"Slow loading, a broken order button on mobile, wrong prices shown: customers don't complain, they just buy elsewhere. You lose revenue without knowing where.",
		),
		mer: L(
			"Frontend code tay theo Figma riêng của bạn (không WordPress chắp vá), backend kiểm tra đầu vào/đầu ra chặt, QA test trước bàn giao, tìm kiếm tiếng Việt có dấu/không dấu đều ra đúng.",
			"Hand-coded frontend from your own Figma (no patched-together WordPress), strict input/output validation, QA testing before handover, and Vietnamese search that works with or without diacritics.",
		),
		benefit: L(
			"Khách vào là thấy đúng sản phẩm, bấm là đặt được — mỗi lượt truy cập có cơ hội thành đơn hàng thật.",
			"Visitors see the right product and can actually order — every visit has a real chance to become revenue.",
		),
		example: L(
			"Ví dụ: khách gõ 'dien thoai' hay 'Điện thoại' đều ra đúng sản phẩm, không bỏ đi vì tìm không thấy.",
			"Example: typing 'dien thoai' or 'Điện thoại' both find the right product, so shoppers don't leave empty-handed.",
		),
	},
	{
		id: "manual",
		title: L("Nhân viên làm tay, chủ không nhìn thấy số", "Staff doing manual work, owner flying blind"),
		pain: L(
			"Đơn hàng ghi sổ, tồn kho hỏi nhau qua tin nhắn, cuối tháng mới biết lãi lỗ. Chủ doanh nghiệp quyết định bằng cảm tính vì không có số liệu kịp thời.",
			"Orders in a notebook, stock checked over chat, profit known only at month-end. Decisions run on gut feeling because numbers arrive too late.",
		),
		mer: L(
			"Admin quản trị thật theo từng module — đơn hàng, kho, khách hàng, báo cáo, biểu đồ — số liệu lấy từ cơ sở dữ liệu thật, không phải số giả để trưng bày.",
			"A real admin per module — orders, inventory, customers, reports, charts — with numbers from the real database, never fake display data.",
		),
		benefit: L(
			"Mở điện thoại là thấy hôm nay bán bao nhiêu, hàng nào sắp hết, chi nhánh nào đang yếu — quyết định bằng số thật.",
			"Open your phone and see today's sales, what's running low, which branch is weak — decide on real numbers.",
		),
		example: L(
			"Ví dụ: chuỗi bán lẻ thấy ngay mặt hàng tồn kho lâu ở chi nhánh này để chuyển sang chi nhánh đang cần.",
			"Example: a retail chain spots slow stock at one branch and moves it to the branch that needs it.",
		),
	},
];

/** 2 — What you get at each investment level (ranges mirror pricing.ts). */
export interface InvestmentLevel {
	id: string;
	range: Localized;
	name: Localized;
	gets: Localized[];
	example: Localized;
	nextStep: Localized;
}
export const INVESTMENT_LEVELS: InvestmentLevel[] = [
	{
		id: "starter",
		range: L("3–45 triệu VNĐ", "VND 3–45 million"),
		name: L("Hiện diện chuyên nghiệp, làm đúng từ đầu", "Professional presence, done right from day one"),
		gets: [
			L("Website giới thiệu code tay theo Figma riêng, không dùng mẫu chắp vá", "Brochure website hand-coded from your own Figma, no patched template"),
			L("Trang dịch vụ/sản phẩm, bài viết, liên hệ/Zalo/Messenger rõ ràng", "Service/product pages, articles, clear contact/Zalo/Messenger"),
			L("Nền móng sẵn để sau này gắn bán hàng, đặt lịch, quản trị mà không làm lại", "A foundation ready to attach sales, booking and admin later without a rebuild"),
		],
		example: L("Hợp với: nhà hàng, salon, showroom, thương hiệu mới cần khách tin ngay từ lần xem đầu.", "Fits: restaurants, salons, showrooms and new brands that need trust at first glance."),
		nextStep: L("Xem bảng giá tham khảo", "See reference pricing"),
	},
	{
		id: "business",
		range: L("30–150 triệu VNĐ", "VND 30–150 million"),
		name: L("Bán hàng và vận hành trên một hệ thống", "Selling and operating on one system"),
		gets: [
			L("Bán hàng trực tuyến: sản phẩm, giỏ hàng, thanh toán, vận chuyển", "Online selling: products, cart, payments, shipping"),
			L("Admin quản lý đơn, kho, khách hàng bằng dữ liệu thật", "Admin for orders, inventory and customers on real data"),
			L("Song ngữ Việt/Anh, SEO chuẩn Google, tìm kiếm không dấu", "Vietnamese/English, Google-standard SEO, diacritic-free search"),
		],
		example: L("Hợp với: shop thời trang, mỹ phẩm, thực phẩm muốn thoát cảnh chốt đơn qua tin nhắn rời rạc.", "Fits: fashion, beauty and food shops escaping scattered chat-based ordering."),
		nextStep: L("Ước tính chi phí của bạn", "Estimate your cost"),
	},
	{
		id: "platform",
		range: L("150 triệu – 1,2 tỷ VNĐ", "VND 150 million – 1.2 billion"),
		name: L("Nền tảng riêng theo mô hình kinh doanh của bạn", "A platform shaped around your business model"),
		gets: [
			L("Nhiều chi nhánh/kho, phân quyền nhân viên, báo cáo theo thời gian thực", "Multi-branch/warehouse, staff permissions, real-time reporting"),
			L("Module chọn thêm theo ngành: POS, CRM, đặt lịch, thành viên…", "Add-on industry modules: POS, CRM, booking, membership…"),
			L("Frontend riêng theo Figma cho từng thương hiệu/kênh bán", "A dedicated Figma frontend per brand or sales channel"),
		],
		example: L("Hợp với: chuỗi bán lẻ, phòng khám, bất động sản cần hệ thống lớn dần cùng doanh nghiệp.", "Fits: retail chains, clinics and real estate that need a system growing with the business."),
		nextStep: L("Đặt lịch tư vấn lộ trình", "Book a roadmap consultation"),
	},
	{
		id: "erp",
		range: L("80 triệu – 2 tỷ VNĐ", "VND 80 million – 2 billion"),
		name: L("ERP quản trị toàn diện, thay nhiều phần mềm rời rạc", "Full ERP management, replacing scattered software"),
		gets: [
			L(`${MODULE_COUNT} module đã có sẵn: bán hàng, kho, nhân sự, kế toán, chăm sóc khách…`, `${MODULE_COUNT} ready modules: sales, inventory, HR, accounting, customer care…`),
			L("Quy trình phê duyệt, phân quyền, nhật ký kiểm tra rõ ràng", "Approval workflows, permissions and clear audit trails"),
			L("Bảo trì dài hạn, nâng cấp module theo nhu cầu, không xây lại từ đầu", "Long-term maintenance and module upgrades without starting over"),
		],
		example: L("Hợp với: doanh nghiệp muốn một hệ thống duy nhất thay cho Excel + nhiều phần mềm không nối nhau.", "Fits: businesses wanting one system instead of Excel plus disconnected tools."),
		nextStep: L("Vào xem demo admin thật", "Open the real admin demo"),
	},
];

/** 3 — Real proof. Numbers are the known real ones only. */
export const PROOF_STATS = [
	{ value: "24", label: L("dự án thật đã làm cho khách", "real client projects delivered"), href: "/du-an" },
	{ value: `${MODULE_COUNT}`, label: L("module nghiệp vụ đã xây dựng", "business modules built"), href: "/san-pham" },
	{ value: `${formatRouteCount("vi")}`, label: L("màn hình/chức năng (route) trong hệ thống", "screens/features (routes) in the system"), href: "/san-pham" },
	{ value: "3", label: L("vai trò đủ trong team: Design · Dev · QA", "roles in-house: Design · Dev · QA"), href: "/gioi-thieu" },
];
export const PROOF_CARDS = [
	{
		title: L("Xem dự án thật, không xem ảnh mẫu", "See real projects, not stock mockups"),
		body: L(
			"24 dự án thật thuộc nhiều ngành: bán lẻ, F&B, y tế, bất động sản, nội thất… Mỗi dự án bấm vào xem chi tiết được, không phải hình minh họa cho đẹp.",
			"35 real projects across retail, F&B, healthcare, real estate, interiors and more. Each one opens to real detail — not decorative mockups.",
		),
		cta: L("Xem 24 dự án thật", "View the 24 real projects"),
		href: "/du-an",
	},
	{
		title: L("Vào tận admin xem thật trước khi tin", "Step inside the real admin before you trust"),
		body: L(
			"Đừng tin lời giới thiệu. Hãy bấm vào demo admin, tự mở dashboard, danh sách đơn hàng, báo cáo — đó là hệ thống thật đang chạy, không phải bản vẽ trình diễn.",
			"Don't take our word for it. Open the admin demo and explore the dashboard, order lists and reports yourself — it's the real running system, not a presentation drawing.",
		),
		cta: L("Vào demo admin", "Open the admin demo"),
		href: "/demo-admin",
	},
	{
		title: L("Quy trình rõ ràng: Design → Dev → QA", "A clear process: Design → Dev → QA"),
		body: L(
			"Thiết kế Figma thống nhất trước, code tay Frontend/Backend tách bạch, QA kiểm thử rồi mới bàn giao. Bạn biết mình nhận gì trước khi trả tiền cho phần còn lại.",
			"Figma design agreed first, hand-coded frontend/backend kept cleanly separate, QA testing before handover. You know what you'll receive before paying for the rest.",
		),
		cta: L("Xem cách MER làm việc", "See how MER works"),
		href: "/gioi-thieu",
	},
	{
		title: L("Bảo trì dài hạn, gặp trực tiếp ở Sài Gòn", "Long-term maintenance, meet in person in Saigon"),
		body: L(
			"Bàn giao không phải là kết thúc. MER bảo trì dài hạn, nâng cấp theo nhu cầu. Team ở Sài Gòn — cần bàn sâu về phạm vi và ngân sách, gặp trực tiếp được.",
			"Handover is not the end. MER maintains long-term and upgrades as you grow. The team is in Saigon — for deeper scope and budget talks, we can meet in person.",
		),
		cta: L("Đặt lịch gặp/tư vấn", "Book a meeting/consultation"),
		href: "/dat-lich-tu-van",
	},
];

/** 4 — Three ways to build, no competitor names. */
export const COMPARE_ROWS: { criterion: Localized; template: Localized; freelance: Localized; mer: Localized }[] = [
	{ criterion: L("Chi phí ban đầu", "Upfront cost"), template: L("Thấp nhất", "Lowest"), freelance: L("Trung bình, khó đoán", "Medium, hard to predict"), mer: L("Minh bạch theo khoảng, báo giá sau khảo sát", "Transparent ranges, quoted after survey") },
	{ criterion: L("Đúng mô hình kinh doanh của bạn", "Fits your business model"), template: L("Bạn phải theo mẫu có sẵn", "You adapt to the template"), freelance: L("Tùy tay nghề từng người", "Depends on the individual"), mer: L("Code tay theo Figma + module theo ngành", "Hand-coded from Figma + industry modules") },
	{ criterion: L("Khi doanh nghiệp lớn lên", "When you grow"), template: L("Thường phải làm lại", "Usually a rebuild"), freelance: L("Phụ thuộc người cũ còn làm không", "Depends if they're still around"), mer: L("Gắn thêm module, không xây lại nền", "Attach modules, keep the foundation") },
	{ criterion: L("Kiểm thử & chất lượng", "Testing & quality"), template: L("Tự bạn kiểm tra", "You check it yourself"), freelance: L("Hiếm khi có QA riêng", "Rarely a dedicated QA"), mer: L("Design/Dev/QA đủ vai trò", "Full Design/Dev/QA roles") },
	{ criterion: L("Sau bàn giao", "After handover"), template: L("Tự xoay xở", "You're on your own"), freelance: L("Khó tìm lại khi cần sửa", "Hard to reach for fixes"), mer: L("Bảo trì dài hạn, gặp trực tiếp Sài Gòn", "Long-term maintenance, meet in Saigon") },
	{ criterion: L("Dữ liệu của bạn", "Your data"), template: L("Nằm trên nền tảng của họ", "Lives on their platform"), freelance: L("Thường nằm ở tài khoản của họ", "Often in their accounts"), mer: L("Trong hệ thống của bạn, bàn giao rõ ràng", "In your system, clearly handed over") },
];
export const COMPARE_HEADS = {
	criterion: L("Tiêu chí", "Criterion"),
	template: L("Mẫu có sẵn / nền tảng đóng gói", "Ready template / packaged platform"),
	freelance: L("Thuê lẻ từng người", "Hiring individuals piecemeal"),
	mer: L("Team dev MER", "MER dev team"),
};

/** 5 — Checklist for choosing any dev team (MER answers included). */
export const CHECKLIST: { question: Localized; why: Localized; merAnswer: Localized }[] = [
	{
		question: L("Có xem được sản phẩm thật đang chạy không?", "Can you see a real running product?"),
		why: L("Ảnh chụp màn hình ai cũng làm đẹp được; hệ thống thật mới chứng minh năng lực.", "Screenshots can flatter anyone; a live system proves capability."),
		merAnswer: L("MER: demo admin vào xem thật + 24 dự án thật bấm xem chi tiết.", "MER: a real admin demo + 35 real projects with detail pages."),
	},
	{
		question: L("Báo giá có ghi rõ nhận được gì, không nhận gì không?", "Does the quote state what's included and excluded?"),
		why: L("Giá rẻ mà phạm vi mập mờ là nguồn gốc của phát sinh và tranh cãi.", "A cheap price with fuzzy scope is where extras and disputes are born."),
		merAnswer: L("MER: khoảng giá tham khảo công khai, báo giá chính xác sau khảo sát + Figma thống nhất.", "MER: public reference ranges, exact quote after survey + agreed Figma."),
	},
	{
		question: L("Ai thiết kế, ai code, ai kiểm thử?", "Who designs, who codes, who tests?"),
		why: L("Một người làm tất cả thường bỏ qua kiểm thử — lỗi sẽ do khách của bạn phát hiện.", "One person doing everything usually skips testing — your customers find the bugs."),
		merAnswer: L("MER: đủ Design/Dev/QA, Frontend/Backend tách bạch, không WordPress.", "MER: full Design/Dev/QA, clean frontend/backend split, no WordPress."),
	},
	{
		question: L("Sau bàn giao, ai bảo trì và trong bao lâu?", "After handover, who maintains it and for how long?"),
		why: L("Website là tài sản vận hành nhiều năm, không phải món hàng mua đứt.", "A website is a multi-year operating asset, not a one-off purchase."),
		merAnswer: L("MER: bảo trì dài hạn sau bàn giao, nâng cấp module theo nhu cầu.", "MER: long-term maintenance after handover, module upgrades as needed."),
	},
	{
		question: L("Dữ liệu và hệ thống có thuộc về bạn không?", "Do the data and system belong to you?"),
		why: L("Bị khóa dữ liệu nghĩa là bạn không thật sự sở hữu doanh nghiệp số của mình.", "Locked-in data means you don't truly own your digital business."),
		merAnswer: L("MER: dữ liệu trong hệ thống của bạn, phạm vi bàn giao ghi rõ.", "MER: data in your system, handover scope in writing."),
	},
	{
		question: L("Gặp trực tiếp để bàn việc lớn được không?", "Can you meet in person for big decisions?"),
		why: L("Quyết định đầu tư lớn cần nhìn mặt, hỏi thẳng, chốt rõ — không chỉ qua tin nhắn.", "Big investment decisions deserve face-to-face, direct questions, clear commitments."),
		merAnswer: L("MER: team ở Sài Gòn, đặt lịch gặp trực tiếp được.", "MER: based in Saigon, in-person meetings available."),
	},
];

/** 6 — Money-worry FAQ. */
export const MONEY_FAQ: { q: Localized; a: Localized }[] = [
	{
		q: L("Ngân sách của tôi nhỏ, có nên bắt đầu không?", "My budget is small — should I even start?"),
		a: L(
			"Nên bắt đầu đúng quy mô. Mức 3–45 triệu đã có website chuyên nghiệp trên nền móng mở rộng được. Quan trọng là đừng mua rẻ đến mức phải làm lại — bắt đầu nhỏ nhưng đúng nền thì mỗi bước sau đều cộng dồn.",
			"Start at the right scale. VND 3–45 million already gets a professional website on an expandable foundation. What matters is not buying so cheap you must rebuild — start small on the right foundation and every next step compounds.",
		),
	},
	{
		q: L("Vì sao không báo một giá cố định ngay từ đầu?", "Why not one fixed price from the start?"),
		a: L(
			"Vì cùng một câu 'làm web bán hàng' có thể là shop vài chục sản phẩm hoặc chuỗi nhiều chi nhánh có kho/POS/đối soát. Báo rẻ trước khi khảo sát thường là cắt ngầm phạm vi. MER công khai khoảng giá tham khảo, khảo sát + chốt Figma rồi báo giá chính xác một lần, ghi rõ bàn giao.",
			"Because 'build me a shop website' can mean a small store or a multi-branch chain with inventory/POS/reconciliation. Quoting cheap before surveying usually means silently cutting scope. MER publishes reference ranges, then surveys and agrees the Figma to quote exactly once, with clear deliverables.",
		),
	},
	{
		q: L("Làm với MER có đắt hơn mẫu có sẵn không?", "Is MER more expensive than a ready template?"),
		a: L(
			"Ban đầu thường cao hơn — vì bạn trả cho thiết kế riêng, code tay, QA và nền tảng mở rộng được. Hãy so tổng chi phí 2–3 năm: mẫu rẻ + làm lại + mất dữ liệu + nhân viên làm tay thường đắt hơn đầu tư đúng một lần.",
			"Upfront, usually yes — you pay for custom design, hand-coding, QA and an expandable platform. Compare the 2–3 year total: cheap template + rebuild + lost data + manual staff work usually costs more than investing right once.",
		),
	},
	{
		q: L("Tôi chưa chắc chắn, kiểm chứng bằng cách nào trước khi chi tiền?", "I'm not sure yet — how can I verify before spending?"),
		a: L(
			"Ba bước không tốn tiền: xem 24 dự án thật, vào demo admin tự thao tác, dùng công cụ ước tính để thấy khoảng ngân sách của mình. Sau đó đặt lịch tư vấn (gặp trực tiếp ở Sài Gòn nếu muốn) để chốt phạm vi.",
			"Three free steps: view the 24 real projects, operate the admin demo yourself, and use the estimator to see your budget range. Then book a consultation (in person in Saigon if you like) to agree scope.",
		),
	},
	{
		q: L("Sau bàn giao phát sinh nhu cầu mới thì sao?", "What if new needs appear after handover?"),
		a: L(
			"Đó là lý do MER xây theo module: cần thêm bán hàng, kho, CRM hay báo cáo thì gắn thêm vào hệ thống hiện có, dữ liệu cũ giữ nguyên, không xây lại backend/admin. Bảo trì dài hạn đi kèm để hệ thống luôn chạy ổn.",
			"That's why MER builds modularly: need sales, inventory, CRM or reports later? Attach them to the existing system, keep your data, no backend/admin rebuild. Long-term maintenance keeps it running smoothly.",
		),
	},
];

/** Section headings + CTA copy. */
export const VALUE_SECTIONS = {
	whyKicker: L("Vì sao đáng tiền", "Why it's worth it"),
	whyTitle: L("Chi phí ẩn của 'làm rẻ' thường đắt hơn đầu tư đúng", "The hidden cost of 'cheap' usually exceeds investing right"),
	whyLead: L("Bốn cái bẫy tiền bạc phổ biến nhất — và cách MER gỡ từng cái.", "The four most common money traps — and how MER removes each one."),
	levelsKicker: L("Minh bạch từng mức đầu tư", "Transparent at every level"),
	levelsTitle: L("Bạn nhận được gì theo từng mức đầu tư", "What you get at each investment level"),
	levelsLead: L("Từ 3 triệu đến vài tỷ: mỗi mức ghi rõ nhận gì, hợp với ai. Khoảng giá tham khảo, báo giá chính xác sau khảo sát và chốt Figma.", "From VND 3 million to several billion: each level states what you get and who it fits. Reference ranges; exact quote after survey and agreed Figma."),
	proofKicker: L("Bằng chứng thật", "Real proof"),
	proofTitle: L("Đã làm được gì — tự kiểm chứng, đừng tin lời nói", "What we've built — verify it yourself, don't take our word"),
	compareKicker: L("So sánh giá trị", "Value comparison"),
	compareTitle: L("Ba cách làm website/hệ thống, nhìn thẳng vào tổng chi phí", "Three ways to build, looking honestly at total cost"),
	checkKicker: L("Checklist chọn team dev", "Dev-team checklist"),
	checkTitle: L("Sáu câu hỏi nên hỏi bất kỳ team dev nào — kể cả MER", "Six questions to ask any dev team — including MER"),
	faqKicker: L("Nỗi lo tiền bạc", "Money worries"),
	faqTitle: L("Câu hỏi về tiền, trả lời thẳng", "Money questions, answered straight"),
	ctaTitle: L("Bước tiếp theo không tốn tiền: tự kiểm chứng trước", "Your next step is free: verify first"),
	ctaLead: L("Ước tính ngân sách, vào demo admin xem thật, hoặc đặt lịch gặp team ở Sài Gòn. Quyết định sau khi đã thấy tận mắt.", "Estimate your budget, step into the real admin demo, or book a meeting in Saigon. Decide after seeing it with your own eyes."),
	ctaEstimate: L("Ước tính chi phí", "Estimate my cost"),
	ctaDemo: L("Vào demo admin thật", "Open the real admin demo"),
	ctaBook: L("Đặt lịch tư vấn", "Book a consultation"),
	ctaPricing: L("Xem bảng giá", "See pricing"),
	painLabel: L("Vấn đề khó", "The painful problem"),
	merLabel: L("MER giải quyết", "How MER solves it"),
	benefitLabel: L("Lợi ích bạn nhận", "Benefit you get"),
};
