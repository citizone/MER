import type { PainArticle } from "./pain-types";
import { MODULE_COUNT, formatRouteCount } from "./platform-stats";

/**
 * Inventory sync 2026-12-12 (luồng R): the last two MER fanpage pieces that
 * had no equivalent article on mercms.shop yet — the pinned MER Platform
 * introduction post and the "Chủ đi vắng, mọi việc đứng hình?" reel —
 * expanded into full bilingual customer-pain articles. Every other fanpage
 * post already lives in pain-articles-1..6 (11 posts in luồng O, 6 industry
 * posts in luồng P) or in the base articles in content.ts.
 * Structured data on purpose: these objects are the seed defaults for
 * the future MER Platform content module (admin-editable articles).
 */
export const PAIN_ARTICLES_7: PainArticle[] = [
	{
		slug: "chu-di-vang-moi-viec-dung-hinh",
		categorySlug: "quan-tri-noi-bo-doanh-nghiep",
		title: {
			vi: "Chủ đi vắng, mọi việc đứng hình? Vận hành không thể dựa vào trí nhớ một người",
			en: "Owner away, everything frozen? Operations cannot run on one person's memory",
		},
		excerpt: {
			vi: "Chờ duyệt giá, chờ kiểm kho, chờ báo cáo — chỉ cần chủ đi vắng vài ngày là doanh nghiệp chậm lại. Cách đưa phê duyệt, tồn kho và báo cáo lên điện thoại để việc vẫn chạy.",
			en: "Waiting for price approvals, stock checks and reports — a few days of the owner being away and the business slows down. How to put approvals, stock and reports on a phone so work keeps moving.",
		},
		date: "2026-12-13",
		readingMinutes: 6,
		image: "/images/mer-wide-pain-control-dashboard.svg",
		imageAlt: {
			vi: "Hình thước phim fanpage MER: chủ đi vắng, mọi việc đứng hình, phê duyệt và báo cáo ngay trên điện thoại",
			en: "MER fanpage reel artwork: owner away, everything frozen, approvals and reports right on the phone",
		},
		tags: ["quan-tri-noi-bo", "kiem-soat-van-hanh", "noi-lo-khach-hang"],
		moduleSlugs: [
			"documents-approvals",
			"catalog-inventory",
			"platform-admin",
			"pos-sales",
		],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "fnb-dich-vu"],
		pain: {
			vi: "Chủ đi công tác, đi du lịch hay chỉ đơn giản là bận việc khác vài ngày — và mọi thứ bắt đầu đứng hình. Nhân viên chờ duyệt giá mới dám báo khách, kho chờ chủ về mới dám kiểm và xử lý chênh lệch, báo cáo doanh thu chờ cuối tuần mới có người tổng hợp. Điện thoại của chủ rung liên tục với những câu hỏi lẽ ra hệ thống phải trả lời được: còn hàng không, giá này duyệt được không, hôm nay bán được bao nhiêu. Doanh nghiệp không thể vận hành bằng trí nhớ của một người.",
			en: "The owner travels for work, takes a holiday, or is simply busy elsewhere for a few days — and everything starts to freeze. Staff wait for a price approval before quoting customers, the warehouse waits for the owner to return before checking and resolving discrepancies, and revenue reports wait until the weekend for someone to compile them. The owner's phone buzzes constantly with questions a system should answer: is it in stock, can this price be approved, how much did we sell today. A business cannot run on one person's memory.",
		},
		rootCause: {
			vi: "Nguyên nhân gốc không phải nhân viên thiếu chủ động, mà là doanh nghiệp chưa có một nơi duy nhất chứa sự thật: giá và hạn mức duyệt nằm trong đầu chủ hoặc trong tin nhắn chat, tồn kho nằm trong file Excel của một người, báo cáo phải ghép tay từ nhiều nguồn. Khi thông tin không nằm trong hệ thống có phân quyền rõ ràng, mọi quyết định đều phải quay về một người — và người đó thành nút cổ chai của cả doanh nghiệp.",
			en: "The root cause is not a lack of initiative from staff; it is that the business has no single place holding the truth: prices and approval limits live in the owner's head or in chat messages, stock lives in one person's spreadsheet, and reports are assembled by hand from many sources. When information does not live in a system with clear permissions, every decision has to return to one person — and that person becomes the bottleneck of the whole business.",
		},
		trend: {
			vi: "Xu hướng bền vững là quản trị theo hệ thống thay vì theo con người: quy trình phê duyệt có hạn mức rõ ràng, dữ liệu kho và bán hàng cập nhật theo thời gian thực, báo cáo tự sinh từ dữ liệu thật. Chủ doanh nghiệp khi đó chỉ xử lý ngoại lệ — những việc thật sự cần quyết định của chủ — thay vì trả lời từng câu hỏi vận hành. Đây cũng là điều kiện để mở thêm chi nhánh mà không nhân đôi sự rối.",
			en: "The lasting trend is managing by system instead of by person: approval workflows with clear limits, inventory and sales data updated in real time, and reports generated automatically from real data. The owner then handles only exceptions — the decisions that truly need the owner — instead of answering every operational question. It is also the precondition for opening more branches without doubling the chaos.",
		},
		solution: {
			vi: "Trên MER Platform, phê duyệt giá, chi phí và đơn hàng đi qua module documents-approvals với hạn mức theo vai trò, ai duyệt việc gì đều có vết kiểm tra; tồn kho theo từng kho và chi nhánh nằm ở catalog-inventory, nhân viên tra cứu thay vì gọi hỏi chủ; dashboard trong platform-admin tổng hợp doanh thu, đơn hàng và cảnh báo theo thời gian thực để chủ xem ngay trên điện thoại ở bất cứ đâu. Frontend code tay theo Figma, backend chắc, mở rộng theo quy mô và bảo trì dài hạn sau bàn giao.",
			en: "On MER Platform, price, expense and order approvals flow through the documents-approvals module with role-based limits, and every approval leaves an audit trail; stock per warehouse and branch lives in catalog-inventory, so staff look it up instead of calling the owner; and the platform-admin dashboard summarises revenue, orders and alerts in real time so the owner can check from a phone anywhere. The frontend is hand-coded from Figma, the backend is solid, it scales with the business and is maintained long-term after handover.",
		},
		benefits: {
			vi: [
				"Chủ đi vắng vẫn duyệt giá, xem tồn kho và báo cáo ngay trên điện thoại",
				"Nhân viên tự tra cứu và xử lý trong hạn mức, không chờ một người duy nhất",
				"Mọi phê duyệt có vết kiểm tra: ai duyệt, duyệt khi nào, vì sao",
				"Báo cáo tự sinh từ dữ liệu thật, không ghép tay cuối tuần hay cuối tháng",
			],
			en: [
				"The owner approves prices and checks stock and reports from a phone while away",
				"Staff look things up and act within their limits instead of waiting for one person",
				"Every approval leaves an audit trail: who approved, when, and why",
				"Reports generate automatically from real data, not assembled by hand at week or month end",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ ở đây là thêm một nhóm chat nữa, thêm một file Excel nữa, hay mua một phần mềm rời chỉ để duyệt việc. Nó rẻ hôm nay nhưng dữ liệu vẫn rời rạc: duyệt một nơi, kho một nơi, báo cáo một nơi, và chủ vẫn là người nối duy nhất giữa chúng. Khi doanh nghiệp lớn lên, chi phí thật là những đơn hàng chậm, những quyết định trễ và những ngày chủ không dám đi đâu.",
			en: "The cheap trap here is one more chat group, one more spreadsheet, or a standalone tool just for approvals. It is cheap today but the data stays scattered: approvals in one place, stock in another, reports in a third, and the owner remains the only connector between them. As the business grows, the real cost is slow orders, late decisions, and an owner who never dares to go anywhere.",
		},
		checklist: {
			vi: [
				"Liệt kê những việc chỉ chủ mới quyết được; việc nào có hạn mức rõ ràng thì giao cho cấp dưới kèm vết kiểm tra",
				"Đưa tồn kho về một nơi duy nhất, cập nhật theo đơn bán và phiếu nhập xuất thật",
				"Đặt báo cáo tự động hằng ngày: doanh thu, đơn hàng, tồn kho thấp, việc chờ duyệt",
				"Thử một ngày chủ không trả lời câu hỏi vận hành nào; ghi lại mọi chỗ bị đứng hình để sửa quy trình",
				"Xem demo admin MER và nhắn Zalo 093.878.8091 để team tư vấn lộ trình đưa vận hành lên hệ thống",
			],
			en: [
				"List the decisions only the owner can make; delegate those with clear limits, with an audit trail",
				"Bring stock into one place, updated by real sales orders and stock movements",
				"Set up daily automatic reports: revenue, orders, low stock, pending approvals",
				"Try one day where the owner answers no operational questions; note every freeze point and fix the process",
				"See the MER admin demo and message Zalo 093.878.8091 for a roadmap to systemise operations",
			],
		},
		faq: [
			{
				question: {
					vi: "Doanh nghiệp nhỏ có cần hệ thống phê duyệt và báo cáo tự động không?",
					en: "Does a small business need approval workflows and automatic reports?",
				},
				answer: {
					vi: "Cần khi chủ bắt đầu thành nút cổ chai: nhân viên chờ duyệt, báo cáo chờ tổng hợp, kho chờ kiểm. MER triển khai theo module và giai đoạn, bắt đầu từ phê duyệt, kho và báo cáo cốt lõi rồi mở rộng dần, không mua thừa tính năng ngay từ đầu.",
					en: "Yes, once the owner becomes the bottleneck: staff waiting for approvals, reports waiting to be compiled, stock waiting to be checked. MER rolls out by module and phase, starting with approvals, inventory and core reports, then expanding — without buying surplus features up front.",
				},
			},
			{
				question: {
					vi: "Chủ xem và duyệt việc trên điện thoại được không?",
					en: "Can the owner view and approve work from a phone?",
				},
				answer: {
					vi: "Được. Admin MER hiển thị tốt trên điện thoại: dashboard doanh thu, tồn kho, danh sách chờ duyệt và cảnh báo đều xem và xử lý được ở bất cứ đâu, với phân quyền và vết kiểm tra đầy đủ.",
					en: "Yes. The MER admin works well on phones: the revenue dashboard, stock levels, pending approvals and alerts can all be viewed and handled anywhere, with full permissions and audit trails.",
				},
			},
			{
				question: {
					vi: "Bắt đầu từ đâu để chủ đi vắng mà việc vẫn chạy?",
					en: "Where do we start so work keeps moving while the owner is away?",
				},
				answer: {
					vi: "Nhắn Zalo 093.878.8091, team MER tư vấn miễn phí, xem demo admin và ước tính chi phí theo đúng quy mô hiện tại; bạn cũng có thể xem bảng giá và công cụ ước tính ngay trên website này trước khi trao đổi.",
					en: "Message Zalo 093.878.8091 for a free consultation, an admin demo and a cost estimate matched to your current scale; you can also check pricing and the estimator tool on this website before talking.",
				},
			},
		],
		fanpageSection: {
			heading: {
				vi: "Từ thước phim fanpage MER: chủ đi vắng, mọi việc đứng hình?",
				en: "From the MER fanpage reel: owner away, everything frozen?",
			},
			paragraphs: [
				{
					vi: "Thước phim trên fanpage MER Platform đặt câu hỏi thẳng: chờ duyệt giá, chờ kiểm kho, chờ báo cáo… doanh nghiệp không thể vận hành bằng trí nhớ của một người. Chỉ cần chủ vắng mặt vài ngày, những việc tưởng nhỏ sẽ nối nhau đứng hình.",
					en: "The reel on the MER Platform fanpage asks it plainly: waiting for price approvals, stock checks and reports… a business cannot run on one person's memory. A few days of the owner being away and small tasks freeze one after another.",
				},
				{
					vi: "MER Platform giúp chủ doanh nghiệp phê duyệt, xem tồn kho và báo cáo ngay trên điện thoại, ở bất cứ đâu — code tay theo Figma, mở rộng theo quy mô, bảo trì dài hạn sau bàn giao. Nhắn Zalo 093.878.8091 để được tư vấn miễn phí.",
					en: "MER Platform lets owners approve, check stock and read reports right on their phone, anywhere — hand-coded from Figma, scaling with the business, maintained long-term after handover. Message Zalo 093.878.8091 for a free consultation.",
				},
			],
			bullets: {
				vi: [
					"Chờ duyệt giá mới dám báo khách",
					"Chờ kiểm kho mới biết còn hàng hay không",
					"Chờ báo cáo mới biết hôm nay bán được bao nhiêu",
				],
				en: [
					"Waiting for a price approval before quoting customers",
					"Waiting for a stock check to know what is available",
					"Waiting for a report to know today's sales",
				],
			},
		},
	},
	{
		slug: "mer-platform-la-gi-code-tay-theo-figma",
		categorySlug: "chon-team-dev-tranh-bay-gia-re",
		title: {
			vi: "MER Platform là gì? Code tay theo Figma, backend chắc, website nhanh",
			en: "What is MER Platform? Hand-coded from Figma, solid backend, fast website",
		},
		excerpt: {
			vi: "Giới thiệu MER Platform: team đủ Design, Dev, QA code tay theo Figma, không WordPress, một nền tảng cho website, thương mại điện tử và ERP/CRM — mở rộng theo nhu cầu, bảo trì dài hạn.",
			en: "Introducing MER Platform: a full Design, Dev and QA team hand-coding from Figma, no WordPress, one platform for websites, e-commerce and ERP/CRM — scaling on demand, maintained long-term.",
		},
		date: "2026-12-12",
		readingMinutes: 6,
		image: "/images/mer-wide-pain-erp-command.svg",
		imageAlt: {
			vi: "Hình fanpage MER: MER Platform, code tay theo Figma, backend chắc, website nhanh, team dev làm việc cùng nhau",
			en: "MER fanpage artwork: MER Platform, hand-coded from Figma, solid backend, fast website, a dev team working together",
		},
		tags: ["website-figma", "nen-tang-core", "crm-erp"],
		moduleSlugs: ["platform-core", "platform-admin", "pos-sales", "platform-seo"],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "nen-tang-tuy-bien"],
		pain: {
			vi: "Nhiều doanh nghiệp đã từng làm website rồi lại phải làm lại: website chậm, khó sửa, thêm tính năng là vỡ, phụ thuộc một người duy nhất và người đó nghỉ là hệ thống đứng. Khi bán hàng tăng, cần thêm kho, CRM, thanh toán, chi nhánh thì nền tảng cũ không gánh nổi, còn mua nhiều phần mềm rời thì dữ liệu rời rạc, không ai nắm toàn bộ bức tranh. Nỗi lo thật không phải là chưa có website, mà là chưa có một nền tảng đi cùng doanh nghiệp lâu dài.",
			en: "Many businesses have built a website only to rebuild it: slow, hard to change, breaking whenever a feature is added, dependent on a single person whose departure freezes the system. When sales grow and inventory, CRM, payments and branches are needed, the old foundation cannot carry them, while buying many standalone tools leaves data scattered with nobody seeing the whole picture. The real pain is not lacking a website; it is lacking a platform that grows with the business for the long term.",
		},
		rootCause: {
			vi: "Nguyên nhân gốc thường nằm ở cách làm ban đầu: dùng theme và plugin chắp vá cho nhanh, frontend và backend dính chặt vào nhau, không có chuẩn module, không kiểm thử tự động và không ai chịu trách nhiệm bảo trì dài hạn. Mỗi lần mở rộng lại là một lần vá, đến lúc chi phí vá vượt chi phí làm đúng từ đầu thì doanh nghiệp buộc phải đập đi xây lại, mất cả dữ liệu lẫn thời gian.",
			en: "The root cause usually sits in how it was first built: patched-together themes and plugins for speed, frontend and backend glued together, no module standard, no automated tests, and nobody responsible for long-term maintenance. Every expansion becomes another patch, until patching costs more than building it right from the start and the business is forced to tear it down and rebuild, losing both data and time.",
		},
		trend: {
			vi: "Xu hướng bền vững là một nền tảng lõi dùng chung, thêm module theo giai đoạn: bắt đầu từ website và bán hàng, khi cần thì bật thêm kho, CRM, kế toán, nhân sự hay pack theo ngành mà không xây lại backend và admin. Thiết kế riêng theo Figma cho từng thương hiệu, dữ liệu một lõi duy nhất, song ngữ Việt–Anh và tìm kiếm không dấu ngay từ nền tảng.",
			en: "The lasting trend is one shared core platform with modules added in phases: start with the website and sales, then switch on inventory, CRM, accounting, HR or an industry pack when needed, without rebuilding the backend and admin. Bespoke Figma design for each brand, one single data core, Vietnamese–English bilingual support and accent-insensitive search built into the foundation.",
		},
		solution: {
			vi: `MER Platform do Leader team dev MER cùng đội Design, Dev, QA xây dựng: code tay theo thiết kế Figma, Frontend và Backend rõ ràng qua REST API, không dùng WordPress. Nền tảng hiện có ${MODULE_COUNT} module và ${formatRouteCount("vi")} route API cùng một chuẩn kiểm thử, nhận xây website doanh nghiệp, thương mại điện tử, bất động sản, tin tức, rao vặt, hệ thống ERP/CRM quản trị nội bộ, app mobile và nâng cấp website cũ chậm, khó mở rộng. Team ở Sài Gòn, gặp trực tiếp trao đổi được, báo giá minh bạch theo phạm vi và bảo trì dài hạn sau bàn giao.`,
			en: `MER Platform is built by the MER dev team lead together with a full Design, Dev and QA team: hand-coded from Figma designs, frontend and backend cleanly separated through a REST API, no WordPress. The platform currently runs ${MODULE_COUNT} modules and ${formatRouteCount("en")} API routes held to one testing standard, covering corporate websites, e-commerce, real estate, news, classifieds, internal ERP/CRM systems, mobile apps and upgrades of slow, hard-to-extend legacy sites. The team is based in Saigon for in-person meetings, quotes transparently by scope, and maintains the system long-term after handover.`,
		},
		benefits: {
			vi: [
				"Thiết kế riêng theo Figma từng khách, không dùng mẫu đại trà",
				"Thêm module theo giai đoạn, không xây lại backend và admin khi mở rộng",
				"Dữ liệu một lõi: website, bán hàng, kho, CRM và báo cáo cùng một hệ thống",
				"Team đủ Design, Dev, QA và bảo trì dài hạn sau bàn giao, gặp trực tiếp tại Sài Gòn",
			],
			en: [
				"Bespoke Figma design for each client, no mass-market templates",
				"Modules added in phases, with no backend or admin rebuild when scaling",
				"One data core: website, sales, inventory, CRM and reports in a single system",
				"A full Design, Dev and QA team with long-term maintenance, meeting in person in Saigon",
			],
		},
		cheapTrap: {
			vi: "Đừng ham rẻ sai chỗ: website rẻ làm lại nhiều lần, mất dữ liệu, không mở rộng được mới là đắt nhất. Giá ban đầu thấp nhưng mỗi lần sửa, mỗi lần thêm tính năng và mỗi lần hệ thống đứng đều tính tiền — bằng chi phí thật và bằng doanh thu đã mất. Đầu tư đúng nền tảng từ đầu, theo đúng phạm vi cần thiết, luôn rẻ hơn làm lại từ đầu.",
			en: "Do not save money in the wrong place: a cheap website rebuilt many times, losing data and unable to scale, is the most expensive of all. The initial price is low, but every fix, every added feature and every freeze costs money — in real fees and in lost revenue. Investing in the right foundation from the start, scoped to what is actually needed, is always cheaper than starting over.",
		},
		checklist: {
			vi: [
				"Xác định nhu cầu giai đoạn đầu: website, bán hàng hay quản trị nội bộ, tránh mua thừa tính năng",
				"Xem dự án thật và demo admin MER để kiểm chứng năng lực trước khi quyết định",
				"Xem bảng giá và dùng công cụ ước tính chi phí trên website để nắm khoảng đầu tư",
				"Hỏi rõ về sở hữu tên miền, dữ liệu, mã nguồn và cam kết bảo trì sau bàn giao",
				"Nhắn Zalo 093.878.8091 để team MER tư vấn và ước tính chi phí miễn phí",
			],
			en: [
				"Define the first-phase need: website, sales or internal management, avoiding surplus features",
				"Review real projects and the MER admin demo to verify capability before deciding",
				"Check pricing and use the cost estimator on this website to gauge the investment range",
				"Ask clearly about domain, data and source-code ownership and the maintenance commitment after handover",
				"Message Zalo 093.878.8091 for a free consultation and cost estimate from the MER team",
			],
		},
		faq: [
			{
				question: {
					vi: "MER Platform khác gì so với làm website WordPress thông thường?",
					en: "How is MER Platform different from a typical WordPress website?",
				},
				answer: {
					vi: "MER code tay 100% theo Figma, frontend và backend tách rõ qua REST API, module theo chuẩn chung và kiểm thử tự động. Khi cần bán hàng, kho, CRM hay ERP, hệ thống mở rộng trên cùng nền tảng thay vì chắp thêm plugin và vá lỗi.",
					en: "MER is 100% hand-coded from Figma, with frontend and backend cleanly separated through a REST API, modules built to one standard and automated tests. When sales, inventory, CRM or ERP are needed, the system expands on the same platform instead of bolting on plugins and patching errors.",
				},
			},
			{
				question: {
					vi: "Chi phí làm website hoặc hệ thống với MER khoảng bao nhiêu?",
					en: "How much does a website or system with MER cost?",
				},
				answer: {
					vi: "Báo giá minh bạch theo phạm vi, từ website nhỏ tới hệ thống doanh nghiệp lớn, và linh hoạt theo ngân sách thay vì ép một mức giá cố định. Bạn xem bảng giá, dùng công cụ ước tính trên website hoặc nhắn Zalo 093.878.8091 để được ước tính miễn phí theo nhu cầu thật.",
					en: "Quotes are transparent by scope, from small websites to large enterprise systems, and flexible by budget rather than one fixed price. Check the pricing page, use the estimator on this website, or message Zalo 093.878.8091 for a free estimate based on your real needs.",
				},
			},
			{
				question: {
					vi: "Sau bàn giao, MER có bảo trì và đồng hành dài hạn không?",
					en: "Does MER maintain and support the system long-term after handover?",
				},
				answer: {
					vi: "Có. Team đủ Design, Dev, QA hỗ trợ bảo trì dài hạn sau bàn giao, cập nhật và mở rộng module theo giai đoạn phát triển của doanh nghiệp. Team ở Sài Gòn nên gặp trực tiếp trao đổi được khi cần.",
					en: "Yes. The full Design, Dev and QA team provides long-term maintenance after handover, updating and expanding modules as the business grows. The team is in Saigon, so in-person meetings are available when needed.",
				},
			},
		],
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: MER Platform — code tay theo Figma",
				en: "From the MER fanpage: MER Platform — hand-coded from Figma",
			},
			paragraphs: [
				{
					vi: "Bài giới thiệu ghim trên fanpage MER Platform mở đầu thẳng: Leader team dev MER chuyên nhận code tay theo thiết kế Figma, Frontend và Backend rõ ràng, không dùng WordPress. Team đủ Design, Dev, QA, hỗ trợ bảo trì dài hạn sau bàn giao và ở Sài Gòn, gặp trực tiếp trao đổi được.",
					en: "The pinned introduction post on the MER Platform fanpage opens plainly: the MER dev team lead hand-codes from Figma designs, with frontend and backend cleanly separated and no WordPress. The team covers Design, Dev and QA, maintains systems long-term after handover, and is based in Saigon for in-person meetings.",
				},
				{
					vi: "Bạn đang có ý tưởng website, app hay hệ thống quản trị? Inbox fanpage hoặc nhắn Zalo 093.878.8091, team MER tư vấn và ước tính chi phí miễn phí. Xem dự án, bảng giá và ước tính chi phí ngay trên website này.",
					en: "Have an idea for a website, app or management system? Message the fanpage or Zalo 093.878.8091 and the MER team will consult and estimate the cost for free. See projects, pricing and the cost estimator right on this website.",
				},
			],
			bullets: {
				vi: [
					"Website doanh nghiệp, thương mại điện tử, bất động sản, tin tức, rao vặt",
					"Hệ thống ERP/CRM quản trị nội bộ, kiểm soát kho, nhân viên, chi nhánh",
					"App mobile và hệ thống theo yêu cầu riêng",
					"Nâng cấp, làm lại website cũ chậm, khó mở rộng",
				],
				en: [
					"Corporate websites, e-commerce, real estate, news and classifieds",
					"Internal ERP/CRM systems controlling inventory, staff and branches",
					"Mobile apps and bespoke systems",
					"Upgrades and rebuilds of slow, hard-to-extend legacy websites",
				],
			},
		},
	},
];
