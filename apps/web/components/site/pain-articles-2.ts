// Nhóm nội dung nỗi đau khách hàng (đợt 2): quản trị nội bộ, kiểm soát
// vận hành và hiệu suất nhân viên. Song ngữ Việt – Anh, không bịa số liệu,
// không nêu đối thủ; giải pháp bám module thật của MER Platform.
import type { PainArticle, PainCategory } from "./pain-types";

export const PAIN_CATEGORIES_2: PainCategory[] = [
	{
		slug: "quan-tri-noi-bo-doanh-nghiep",
		name: {
			vi: "Quản trị nội bộ doanh nghiệp",
			en: "Internal Business Governance",
		},
		description: {
			vi: "Quản trị nội bộ là phần việc ít ai nhìn thấy nhưng quyết định doanh nghiệp có lớn lên trật tự hay không: ai được xem và sửa dữ liệu nào, chi phí và đơn hàng do ai phê duyệt, mở thêm chi nhánh hay công ty thì hệ thống có giữ được một nguồn sự thật duy nhất. MER Platform đặt phân quyền theo vai trò, nhật ký kiểm toán (audit log), quy trình phê duyệt và quản trị đa chi nhánh, đa công ty ngay trong lõi CORE, để chủ doanh nghiệp kiểm soát được con người và dòng tiền mà không phải đứng sau lưng từng nhân viên.",
			en: "Internal governance is the invisible work that decides whether a business grows in order or in chaos: who may view and change which data, who approves spending and orders, and whether adding a branch or a company keeps one single source of truth. MER Platform builds role-based permissions, audit logs, approval workflows and multi-branch, multi-company management into its CORE, so owners control people and money without standing behind every employee.",
		},
		image: "/images/mer-wide-pain-erp-command.svg",
		imageAlt: {
			vi: "Trung tâm điều hành quản trị nội bộ doanh nghiệp trên một hệ thống ERP",
			en: "An ERP command centre for internal business governance",
		},
	},
	{
		slug: "kiem-soat-van-hanh",
		name: {
			vi: "Kiểm soát mọi thứ trong vận hành",
			en: "Control Over Every Operation",
		},
		description: {
			vi: "Kho lệch mà không biết lệch ở đâu, cuối tháng mới biết lãi hay lỗ, bán đa kênh thì tồn kho sai và phải hủy đơn của khách — đó là dấu hiệu vận hành đang chạy bằng trí nhớ và file rời thay vì dữ liệu thật. Nhóm bài này đi vào cách MER Platform kiểm soát kho, báo cáo thời gian thực và tồn kho đa kênh trên cùng một lõi dữ liệu, để mọi con số ở quầy, trong kho, trên sàn và trên báo cáo luôn khớp nhau và truy vết được đến từng chứng từ.",
			en: "Stock that drifts with no known cause, profit or loss revealed only at month-end, omnichannel selling that oversells and forces order cancellations — these are signs operations run on memory and scattered files instead of real data. This series shows how MER Platform controls inventory, real-time reporting and omnichannel stock on one data core, so figures at the till, in the warehouse, on marketplaces and in reports always agree and trace back to each document.",
		},
		image: "/images/mer-wide-pain-control-dashboard.svg",
		imageAlt: {
			vi: "Bảng điều khiển kiểm soát kho, doanh thu và vận hành theo thời gian thực",
			en: "A control dashboard for inventory, revenue and real-time operations",
		},
	},
	{
		slug: "hieu-suat-nhan-vien",
		name: {
			vi: "Đánh giá chất lượng & hiệu suất nhân viên",
			en: "Employee Quality & Performance",
		},
		description: {
			vi: "Không biết nhân viên nào thật sự làm tốt, KPI đặt theo cảm tính khiến người giỏi bất mãn và người yếu vẫn yên vị, mục tiêu quý treo trên tường còn việc hằng ngày đi một đường khác. MER Platform gắn đánh giá hiệu suất vào dữ liệu vận hành thật — đơn hàng, công việc, ca làm, mục tiêu OKR và quá trình đào tạo người mới — để ghi nhận đúng người, đúng việc, minh bạch mà không biến quản trị thành giám sát cực đoan.",
			en: "Not knowing who truly performs, gut-feel KPIs that frustrate strong staff while weak performers stay comfortable, quarterly goals on the wall while daily work goes another way. MER Platform ties performance review to real operational data — orders, tasks, shifts, OKR goals and new-hire training — so recognition goes to the right person for the right work, transparently, without turning management into extreme surveillance.",
		},
		image: "/images/mer-wide-pain-exec-meeting.svg",
		imageAlt: {
			vi: "Ban điều hành đánh giá hiệu suất nhân viên bằng dữ liệu thật",
			en: "An executive team reviewing employee performance with real data",
		},
	},
];

export const PAIN_ARTICLES_2: PainArticle[] = [
	{
		slug: "phan-quyen-audit-log-ai-da-lam-gi-trong-he-thong",
		categorySlug: "quan-tri-noi-bo-doanh-nghiep",
		title: {
			vi: "Giá sửa bị đổi, đơn bị xóa: ai đã làm gì trong hệ thống của bạn?",
			en: "A price changed, an order deleted: who did what in your system?",
		},
		excerpt: {
			vi: "Khi mọi người dùng chung một tài khoản quản trị, mọi sai lệch đều không có chủ. Phân quyền theo vai trò và audit log biến câu hỏi “ai làm?” thành một lần tra cứu.",
			en: "When everyone shares one admin account, every discrepancy has no owner. Role-based permissions and audit logs turn “who did this?” into a single lookup.",
		},
		date: "2026-12-11",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-data-security.svg",
		imageAlt: {
			vi: "Phân quyền tài khoản và nhật ký kiểm toán bảo vệ dữ liệu doanh nghiệp",
			en: "Account permissions and audit logs protecting business data",
		},
		tags: ["nhan-su-phan-quyen", "bao-mat-du-lieu"],
		moduleSlugs: ["user-accounts", "audit-activity", "platform-admin"],
		industrySlugs: ["ban-le-erp", "nen-tang-tuy-bien"],
		pain: {
			vi: "Giá bán của một mặt hàng bỗng thấp hơn giá niêm yết, một đơn hàng biến mất khỏi danh sách, số tồn kho được sửa tay mà không ai nhận. Chủ doanh nghiệp hỏi thì cả đội đều lắc đầu, vì tất cả đang đăng nhập bằng cùng một tài khoản “admin” truyền tay nhau từ ngày mở cửa hàng. Không truy được người, bạn không phân biệt nổi đó là nhầm lẫn, là quy trình lỏng, hay là gian lận — và lần sau nó vẫn lặp lại y như vậy.",
			en: "A product's selling price suddenly sits below the list price, an order vanishes from the list, stock figures are edited by hand and nobody owns up. The owner asks around and the whole team shakes their heads, because everyone logs in with the same “admin” account passed around since opening day. With no way to trace who acted, you cannot tell a mistake from a loose process or from fraud — and next time it repeats exactly the same way.",
		},
		rootCause: {
			vi: "Gốc rễ không nằm ở con người mà ở cách hệ thống được dựng: tài khoản dùng chung, quyền mở toang cho tiện, và không có nhật ký ghi lại ai đã tạo, sửa hay xóa bản ghi nào, vào lúc nào, giá trị cũ và mới ra sao. Nhiều phần mềm rẻ tiền bỏ qua lớp này vì nó không bán được tính năng, nhưng thiếu nó thì mọi báo cáo phía trên đều đứng trên dữ liệu không ai chịu trách nhiệm.",
			en: "The root cause is not people but how the system was built: shared accounts, wide-open permissions for convenience, and no log recording who created, changed or deleted which record, when, and from what value to what value. Plenty of cheap software skips this layer because it does not sell features, yet without it every report above stands on data nobody is accountable for.",
		},
		trend: {
			vi: "Xu hướng bền vững trong quản trị hiện đại là “quyền tối thiểu cần thiết” kết hợp truy vết đầy đủ: mỗi người một tài khoản, mỗi vai trò chỉ chạm được phần việc của mình, và mọi thao tác quan trọng đều để lại dấu vết không sửa được. Cách làm này không làm chậm vận hành; nó làm cho việc kiểm tra, đối soát và xử lý sự cố nhanh hơn hẳn vì bằng chứng đã có sẵn.",
			en: "The lasting trend in modern governance is least-privilege access combined with full traceability: one account per person, each role touching only its own work, and every important action leaving a tamper-evident trail. This does not slow operations down; it makes checking, reconciliation and incident handling far faster because the evidence already exists.",
		},
		solution: {
			vi: "Trên MER Platform, module tài khoản người dùng và quản trị nền tảng nằm trong lõi CORE: phân quyền theo vai trò và theo chi nhánh, thu ngân không sửa được giá vốn, kho không duyệt được chi phí, nhân viên nghỉ việc bị khóa tài khoản ngay. Module nhật ký hoạt động ghi lại ai làm gì trên từng chứng từ, lọc theo người, thời gian và loại thao tác. Vì frontend và admin được code tay trên cùng một lõi, quyền được kiểm tra ở backend chứ không chỉ ẩn nút trên giao diện.",
			en: "On MER Platform, user accounts and platform administration live in the CORE: permissions by role and by branch, cashiers cannot edit cost prices, warehouse staff cannot approve spending, and departing employees lose access immediately. The activity-audit module records who did what on each document, filterable by person, time and action type. Because the frontend and admin are hand-coded on one core, permissions are enforced in the backend, not merely hidden as buttons in the interface.",
		},
		benefits: {
			vi: [
				"Mọi thay đổi giá, tồn kho, đơn hàng đều truy được người thực hiện và thời điểm",
				"Nhân viên chỉ thấy và sửa đúng phần việc của vai trò và chi nhánh mình",
				"Khóa tài khoản ngay khi nhân viên nghỉ, không còn mật khẩu dùng chung trôi nổi",
				"Đối soát và xử lý tranh chấp dựa trên bằng chứng hệ thống, không dựa trí nhớ",
			],
			en: [
				"Every price, stock or order change traces to a person and a timestamp",
				"Staff see and edit only what their role and branch require",
				"Accounts are disabled the moment someone leaves; no shared passwords drifting around",
				"Reconciliation and disputes rest on system evidence, not on memory",
			],
		},
		cheapTrap: {
			vi: "Ham rẻ ở lớp phân quyền là khoản tiết kiệm đắt nhất: hệ thống giá thấp thường chỉ có một cấp quản trị, không audit log, hoặc log sửa được bởi chính người bị kiểm tra. Đến khi xảy ra thất thoát, bạn mất cả tiền lẫn khả năng chứng minh, rồi phải thay hệ thống và nhập lại dữ liệu từ đầu. Đừng đánh đổi nền móng quản trị lấy vài tính năng trình diễn ngắn hạn.",
			en: "Saving money on the permission layer is the most expensive saving of all: low-priced systems often offer a single admin level, no audit log, or logs editable by the very people being audited. When a loss happens, you lose both the money and the ability to prove anything, then replace the system and re-enter data from scratch. Do not trade the foundation of governance for a few short-lived demo features.",
		},
		checklist: {
			vi: [
				"Liệt kê mọi tài khoản đang dùng và xóa bỏ tài khoản dùng chung",
				"Định nghĩa vai trò theo công việc thật: thu ngân, kho, kế toán, quản lý, chủ",
				"Giới hạn quyền theo chi nhánh, đặc biệt với giá vốn và chi phí",
				"Bật nhật ký kiểm toán cho giá, tồn kho, đơn hàng và phê duyệt",
				"Quy định khóa tài khoản trong ngày nhân viên nghỉ việc",
			],
			en: [
				"List every account in use and eliminate shared accounts",
				"Define roles around real jobs: cashier, warehouse, accountant, manager, owner",
				"Scope permissions by branch, especially for cost prices and spending",
				"Enable audit logging for prices, stock, orders and approvals",
				"Make same-day account deactivation part of the leaving process",
			],
		},
		faq: [
			{
				question: {
					vi: "Đội nhỏ vài người có cần phân quyền chặt vậy không?",
					en: "Does a small team of a few people really need strict permissions?",
				},
				answer: {
					vi: "Càng nhỏ càng nên làm từ đầu, vì sửa thói quen dùng chung tài khoản khi đã đông người khó hơn nhiều. Phân quyền theo vai trò trên MER chỉ là cấu hình sẵn trong CORE, không phải dự án riêng.",
					en: "Small teams benefit most from starting early, because breaking the shared-account habit is much harder once headcount grows. Role permissions on MER are configuration inside the CORE, not a separate project.",
				},
			},
			{
				question: {
					vi: "Audit log có làm nhân viên cảm thấy bị theo dõi không?",
					en: "Will audit logs make staff feel watched?",
				},
				answer: {
					vi: "Nhật ký ghi thao tác trên chứng từ, không ghi đời tư. Nó cũng bảo vệ nhân viên làm đúng: khi có sai lệch, người không liên quan được minh oan bằng chính dữ liệu hệ thống.",
					en: "The log records actions on documents, not private life. It also protects honest staff: when something is off, uninvolved people are cleared by the system data itself.",
				},
			},
			{
				question: {
					vi: "Nhân viên cũ còn giữ mật khẩu thì xử lý thế nào?",
					en: "What if a former employee still knows a password?",
				},
				answer: {
					vi: "Vì mỗi người một tài khoản, bạn chỉ cần khóa đúng tài khoản đó; mật khẩu của người khác không bị ảnh hưởng và lịch sử thao tác cũ vẫn tra cứu được.",
					en: "Because each person has their own account, you simply disable that one; everyone else's password is unaffected and past activity remains searchable.",
				},
			},
		],
	},
	{
		slug: "phe-duyet-chi-phi-don-hang-khong-ket-trong-chat",
		categorySlug: "quan-tri-noi-bo-doanh-nghiep",
		title: {
			vi: "Phê duyệt chi phí, đơn hàng kẹt trong chat: tiền đi mà không ai chịu trách nhiệm",
			en: "Approvals stuck in chat: money moves and nobody is accountable",
		},
		excerpt: {
			vi: "“Anh duyệt nhé” trong nhóm chat không phải là quy trình. Khi chứng từ, hạn mức và người duyệt nằm trong hệ thống, chi phí không còn chờ tin nhắn và cũng không lọt qua khe hở.",
			en: "“Approved” in a chat group is not a process. When documents, limits and approvers live in the system, spending stops waiting on messages and stops slipping through gaps.",
		},
		date: "2026-12-10",
		readingMinutes: 6,
		image: "/images/mer-wide-pain-approval-flow.svg",
		imageAlt: {
			vi: "Quy trình phê duyệt chi phí và đơn hàng nhiều cấp trong hệ thống",
			en: "A multi-level approval workflow for spending and orders in the system",
		},
		tags: ["ke-toan-cong-no", "nhan-su-phan-quyen"],
		moduleSlugs: ["documents-approvals", "finance-receivables", "purchasing"],
		industrySlugs: ["ban-le-erp", "vat-lieu-xay-dung", "fnb-dich-vu"],
		pain: {
			vi: "Đề xuất mua hàng gửi vào nhóm chat lúc sáng, đến chiều bị trôi giữa hàng trăm tin nhắn; nhà cung cấp chờ, kho chờ, còn người đề xuất không biết đã được duyệt hay chưa. Ngược lại, có khoản chi được “duyệt miệng” rồi thanh toán luôn, cuối tháng kế toán mới phát hiện không có chứng từ, không rõ ai đồng ý và vì sao. Cả hai chiều đều đau: việc đúng thì kẹt, việc sai thì lọt.",
			en: "A purchase request posted to the chat group in the morning is buried under hundreds of messages by afternoon; the supplier waits, the warehouse waits, and the requester does not know whether it was approved. Meanwhile another expense gets a verbal “okay”, is paid immediately, and accounting discovers at month-end that there is no document, no record of who agreed or why. Both directions hurt: legitimate work stalls, questionable work slips through.",
		},
		rootCause: {
			vi: "Chat sinh ra để trao đổi, không để ra quyết định tài chính: nó không gắn với chứng từ gốc, không có hạn mức theo cấp, không nhắc việc, không lưu trạng thái và không đối chiếu được với sổ sách. Khi phê duyệt sống ngoài hệ thống, dữ liệu kế toán luôn đến sau sự việc, và trách nhiệm của người duyệt tan vào lịch sử tin nhắn không ai lục lại.",
			en: "Chat was built for conversation, not financial decisions: it is not attached to the source document, has no approval limits by level, no reminders, no status tracking and no reconciliation with the books. When approval lives outside the system, accounting data always arrives after the fact, and the approver's responsibility dissolves into message history nobody digs through.",
		},
		trend: {
			vi: "Doanh nghiệp vận hành tốt chuyển phê duyệt vào ngay trên chứng từ: đề xuất, hóa đơn, đơn mua hàng mang theo luồng duyệt theo hạn mức, người duyệt thấy đủ ngữ cảnh trong một màn hình và quyết định được ghi vết. Xu hướng này không phải “số hóa cho sang” mà là cách duy nhất để tốc độ và kiểm soát cùng tăng khi quy mô lớn dần.",
			en: "Well-run businesses move approval onto the document itself: requests, invoices and purchase orders carry an approval flow by limit, approvers see full context on one screen, and every decision is recorded. This is not digitisation for show; it is the only way speed and control grow together as the business scales.",
		},
		solution: {
			vi: "Module chứng từ và phê duyệt của MER gắn luồng duyệt trực tiếp vào đề xuất chi, đơn mua hàng và chứng từ thanh toán: cấu hình cấp duyệt theo giá trị và phòng ban, nhắc việc khi quá hạn chờ, trả lại kèm lý do thay vì im lặng. Khi được duyệt, chứng từ chảy thẳng sang module mua hàng, tài chính và kế toán trên cùng lõi dữ liệu, không nhập lại, không lệch số. Lớp tùy biến của MER Platform cho phép uốn luồng duyệt theo đúng quy chế nội bộ của từng doanh nghiệp.",
			en: "MER's documents-and-approvals module attaches the approval flow directly to expense requests, purchase orders and payment documents: configure approval levels by value and department, reminders when a request waits too long, and returns with a stated reason instead of silence. Once approved, the document flows straight into purchasing, finance and accounting on the same data core — no re-entry, no mismatched figures. MER Platform's custom layer bends the flow to each company's internal regulations.",
		},
		benefits: {
			vi: [
				"Mọi khoản chi đều có chứng từ, người đề xuất và người duyệt rõ ràng",
				"Hạn mức theo cấp giúp việc nhỏ đi nhanh, việc lớn được kiểm soát",
				"Không còn đề xuất bị trôi trong chat hay duyệt miệng không dấu vết",
				"Kế toán nhận chứng từ đã duyệt sẵn, đối soát cuối tháng nhẹ hơn hẳn",
			],
			en: [
				"Every expense has a document, a requester and a named approver",
				"Limits by level let small items move fast and big ones stay controlled",
				"No more requests buried in chat or verbal approvals without a trace",
				"Accounting receives pre-approved documents, making month-end far lighter",
			],
		},
		cheapTrap: {
			vi: "Nhiều công cụ rẻ tiền quảng cáo “phê duyệt” nhưng chỉ là nút bấm gửi thông báo, không gắn chứng từ, không hạn mức, không nối sổ sách. Bạn tưởng đã có quy trình, thực ra chỉ đổi chỗ kẹt từ nhóm chat sang một ứng dụng khác. Khi doanh nghiệp lớn lên, luồng duyệt giả này vỡ trước tiên và chi phí làm lại cao hơn nhiều so với dựng đúng từ đầu.",
			en: "Many cheap tools advertise “approvals” that are really just a button sending a notification — no document attached, no limits, no link to the books. You think you have a process; you have only moved the bottleneck from chat to another app. As the business grows, this fake workflow breaks first, and rebuilding it costs far more than building it properly from the start.",
		},
		checklist: {
			vi: [
				"Liệt kê các loại chi và đơn hàng cần phê duyệt trong doanh nghiệp",
				"Đặt hạn mức duyệt theo cấp quản lý và theo phòng ban",
				"Bắt buộc đính chứng từ gốc trước khi gửi duyệt",
				"Quy định thời gian phản hồi và cách trả lại kèm lý do",
				"Nối chứng từ đã duyệt thẳng vào mua hàng và kế toán, bỏ nhập lại",
			],
			en: [
				"List the expense and order types that require approval",
				"Set approval limits by management level and department",
				"Require the source document to be attached before submission",
				"Define response times and how returns state their reason",
				"Feed approved documents straight into purchasing and accounting, no re-entry",
			],
		},
		faq: [
			{
				question: {
					vi: "Phê duyệt trong hệ thống có chậm hơn nhắn chat không?",
					en: "Is in-system approval slower than a chat message?",
				},
				answer: {
					vi: "Ngược lại: người duyệt thấy chứng từ, số tiền và lịch sử liên quan trong một màn hình, bấm duyệt là xong, không phải hỏi qua lại. Việc nhỏ dưới hạn mức còn có thể duyệt tự động theo quy chế bạn đặt.",
					en: "Quite the opposite: approvers see the document, amount and related history on one screen and approve in one tap, with no back-and-forth. Small items under a limit can even auto-approve under rules you set.",
				},
			},
			{
				question: {
					vi: "Chủ doanh nghiệp đi vắng thì luồng duyệt có đứng hình?",
					en: "Does approval freeze when the owner is away?",
				},
				answer: {
					vi: "Bạn cấu hình người duyệt thay thế và hạn mức ủy quyền theo thời gian; mọi quyết định thay thế vẫn ghi vết đầy đủ để kiểm tra lại sau.",
					en: "You configure substitute approvers and delegated limits for defined periods; every substitute decision is still fully recorded for later review.",
				},
			},
			{
				question: {
					vi: "Quy chế duyệt của công ty tôi khá riêng, hệ thống có theo được không?",
					en: "Our approval rules are quite specific — can the system follow them?",
				},
				answer: {
					vi: "Đó chính là vai trò của lớp tùy biến trên MER Platform: CORE và module phê duyệt có sẵn, còn cấp bậc, hạn mức và điều kiện riêng được cấu hình và code tay theo quy chế của bạn, không phải uốn doanh nghiệp theo phần mềm.",
					en: "That is exactly the role of MER Platform's custom layer: the CORE and approval module are ready-made, while levels, limits and specific conditions are configured and hand-coded to your rules, instead of bending the business to fit the software.",
				},
			},
		],
	},
	{
		slug: "mo-them-chi-nhanh-he-thong-khong-vo",
		categorySlug: "quan-tri-noi-bo-doanh-nghiep",
		title: {
			vi: "Mở thêm chi nhánh mà hệ thống không vỡ: bài toán đa chi nhánh, đa công ty",
			en: "Opening new branches without breaking the system: multi-branch, multi-company",
		},
		excerpt: {
			vi: "Chi nhánh thứ hai thường là lúc file Excel và phần mềm một cửa hàng bắt đầu vỡ. Nền tảng đúng cho phép nhân bản vận hành mà vẫn giữ một lõi dữ liệu chung.",
			en: "The second branch is usually when spreadsheets and single-store software start to crack. The right platform replicates operations while keeping one shared data core.",
		},
		date: "2026-12-09",
		updatedDate: "2026-12-12",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-branch-expansion.svg",
		imageAlt: {
			vi: "Hình fanpage MER: mở chi nhánh thứ 2, quy trình rối gấp đôi nếu chưa chuẩn hoá hệ thống",
			en: "MER fanpage artwork: opening a second branch doubles the process chaos without a standardised system",
		},
		tags: ["pos-ban-hang", "kho-ton-kho", "bao-cao"],
		moduleSlugs: ["multi-company", "platform-admin", "catalog-inventory", "pos-sales"],
		industrySlugs: ["tap-hoa-sieu-thi-mini", "thoi-trang", "nha-thuoc"],
		pain: {
			vi: "Cửa hàng đầu tiên chạy ổn bằng một phần mềm bán hàng đơn giản. Mở chi nhánh thứ hai, mọi thứ bắt đầu lệch: giá mỗi nơi một khác, tồn kho không biết kho nào còn hàng để chuyển, doanh thu cuối ngày gom bằng tin nhắn, nhân viên chi nhánh này xem được số liệu chi nhánh kia. Đến chi nhánh thứ ba, chủ doanh nghiệp dành phần lớn thời gian để đối chiếu số thay vì phát triển kinh doanh.",
			en: "The first store runs fine on simple sales software. Open a second branch and everything starts to drift: prices differ by location, nobody knows which warehouse still has stock to transfer, daily revenue is collected by message, and staff at one branch can see another branch's numbers. By the third branch, the owner spends most of the day reconciling figures instead of growing the business.",
		},
		rootCause: {
			vi: "Hệ thống một cửa hàng không có khái niệm chi nhánh, kho theo địa điểm, phân quyền theo phạm vi và báo cáo hợp nhất. Khi mở rộng, doanh nghiệp thường cài thêm một bản phần mềm riêng cho mỗi nơi rồi nối bằng tay, tạo ra nhiều “sự thật” cùng tồn tại. Lỗi không nằm ở đội vận hành; kiến trúc ban đầu chưa từng được thiết kế để lớn lên.",
			en: "Single-store systems have no concept of branches, location-based warehouses, scoped permissions or consolidated reporting. When expanding, businesses often install a separate copy per location and stitch them together manually, creating several competing versions of the truth. The fault is not the operations team; the original architecture was never designed to grow.",
		},
		trend: {
			vi: "Chuỗi bán lẻ và dịch vụ hiện đại vận hành trên một nền tảng đa chi nhánh: danh mục và giá quản trị tập trung nhưng cho phép điều chỉnh theo địa điểm, tồn kho nhìn xuyên kho, chuyển kho có chứng từ, báo cáo tách từng chi nhánh và hợp nhất toàn hệ thống trong cùng một màn hình. Mở điểm mới trở thành việc cấu hình, không phải dự án công nghệ mới.",
			en: "Modern retail and service chains run on one multi-branch platform: catalogue and pricing managed centrally with local adjustments allowed, stock visible across warehouses, transfers documented, and reporting split by branch or consolidated across the chain on one screen. Opening a new location becomes configuration, not a new technology project.",
		},
		solution: {
			vi: "MER Platform dựng sẵn đa chi nhánh và đa công ty trong lõi: mỗi chi nhánh có kho, ca bán hàng, nhân viên và phân quyền riêng, trong khi danh mục, khách hàng và sổ sách dùng chung một nguồn dữ liệu. Module đa công ty tách pháp nhân khi cần nhưng vẫn cho báo cáo hợp nhất cho chủ sở hữu. Nhờ công thức CORE bắt buộc cộng pack ngành và module chọn thêm, chi nhánh mới chỉ bật đúng module cần thiết, frontend và admin giữ nguyên, không xây lại hệ thống.",
			en: "MER Platform builds multi-branch and multi-company into the core: each branch has its own warehouse, sales shifts, staff and permissions, while catalogue, customers and books share one data source. The multi-company module separates legal entities when needed yet still gives owners consolidated reporting. With the formula of mandatory CORE plus industry pack and optional modules, a new branch simply enables the modules it needs — same frontend, same admin, no rebuild.",
		},
		benefits: {
			vi: [
				"Giá và danh mục thống nhất toàn chuỗi, điều chỉnh cục bộ có kiểm soát",
				"Nhìn tồn kho xuyên chi nhánh để chuyển hàng thay vì nhập mới",
				"Báo cáo từng chi nhánh và hợp nhất toàn hệ thống từ một nguồn số liệu",
				"Mở chi nhánh mới bằng cấu hình và đào tạo, không triển khai lại phần mềm",
			],
			en: [
				"Consistent pricing and catalogue across the chain, with controlled local adjustments",
				"Stock visibility across branches, so transfers replace unnecessary new purchases",
				"Per-branch and consolidated reporting from one source of figures",
				"New branches open through configuration and training, not a fresh software rollout",
			],
		},
		cheapTrap: {
			vi: "Chọn phần mềm rẻ cho một cửa hàng rồi “tính sau” khi mở chuỗi là cái bẫy kinh điển: dữ liệu khách hàng, lịch sử bán hàng và tồn kho bị khóa trong hệ thống không mở rộng được, chuyển đổi giữa lúc đang mở chi nhánh là thời điểm tệ nhất để thay nền móng. Hệ quả dài hạn của lựa chọn ngắn hạn này thường lớn hơn nhiều khoản chênh lệch giá ban đầu.",
			en: "Picking cheap single-store software and “figuring it out later” when building a chain is the classic trap: customer data, sales history and stock get locked inside a system that cannot scale, and migrating mid-expansion is the worst possible moment to replace foundations. The long-term consequence of that short-term choice usually dwarfs the initial price difference.",
		},
		checklist: {
			vi: [
				"Chuẩn hóa danh mục, mã hàng và chính sách giá trước khi mở điểm mới",
				"Định nghĩa kho, ca làm và phân quyền riêng cho từng chi nhánh",
				"Thiết lập quy trình chuyển kho có chứng từ giữa các điểm",
				"Quyết định báo cáo nào xem theo chi nhánh, báo cáo nào hợp nhất",
				"Đào tạo đội chi nhánh mới trên cùng quy trình với chi nhánh đầu tiên",
			],
			en: [
				"Standardise catalogue, SKUs and pricing policy before opening a new site",
				"Define warehouses, shifts and permissions per branch",
				"Set up documented stock transfers between locations",
				"Decide which reports are per-branch and which are consolidated",
				"Train the new branch team on the same process as the first branch",
			],
		},
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: mở chi nhánh 2, quy trình rối gấp đôi?",
				en: "From the MER fanpage: a second branch, double the chaos?",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform mô tả đúng bước ngoặt: một cửa hàng quản lý bằng trí nhớ và Excel còn tạm ổn, mở thêm chi nhánh thứ hai thì mọi thứ bắt đầu rối — mỗi chi nhánh một cách bán hàng, một cách báo cáo, không biết chi nhánh nào lãi, chi nhánh nào lỗ, hàng điều chuyển qua lại không ai theo dõi rõ.",
					en: "The original MER Platform fanpage post describes the turning point exactly: one store managed by memory and Excel is tolerable, but a second branch makes everything tangle — each branch sells and reports differently, nobody knows which branch profits or loses, and stock transfers go untracked.",
				},
				{
					vi: "Bí quyết mở rộng bền vững là chuẩn hoá quy trình và hệ thống trước khi mở thêm điểm bán: một phần mềm duy nhất cho mọi chi nhánh, phân quyền rõ ràng, báo cáo theo từng chi nhánh theo thời gian thực. Doanh nghiệp bạn đang có mấy chi nhánh? Nhắn Zalo 093.878.8091, team MER tư vấn lộ trình chuẩn hoá trước khi mở rộng.",
					en: "Sustainable expansion means standardising process and system before adding locations: one software for every branch, clear permissions, real-time reporting per branch. How many branches does your business run? Message Zalo 093.878.8091 and the MER team will advise on a standardisation roadmap before you expand.",
				},
			],
			bullets: {
				vi: [
					"Mỗi chi nhánh một cách bán hàng, một cách báo cáo",
					"Không biết chi nhánh nào đang lãi, chi nhánh nào đang lỗ",
					"Hàng hóa điều chuyển qua lại không ai theo dõi rõ",
					"Chủ doanh nghiệp phải chạy đi chạy lại để kiểm soát",
				],
				en: [
					"Each branch sells and reports its own way",
					"No visibility into which branch profits or loses",
					"Stock transfers between branches go untracked",
					"The owner must run back and forth to stay in control",
				],
			},
		},
		faq: [
			{
				question: {
					vi: "Mỗi chi nhánh là một công ty riêng thì hệ thống xử lý sao?",
					en: "What if each branch is a separate legal company?",
				},
				answer: {
					vi: "Module đa công ty tách sổ sách và chứng từ theo pháp nhân để đúng nghĩa vụ kế toán, đồng thời vẫn cho chủ sở hữu xem báo cáo hợp nhất và điều chuyển hàng giữa các công ty có chứng từ rõ ràng.",
					en: "The multi-company module separates books and documents by legal entity for correct accounting, while still giving owners consolidated reporting and documented stock movements between companies.",
				},
			},
			{
				question: {
					vi: "Chi nhánh ở tỉnh, mạng không ổn định thì bán hàng thế nào?",
					en: "How do branches with unstable internet keep selling?",
				},
				answer: {
					vi: "Quy trình bán hàng và đồng bộ được thiết kế theo điều kiện thực tế của từng chuỗi trong lớp tùy biến; đội MER khảo sát hạ tầng từng điểm trước khi chốt phương án, thay vì hứa một tính năng chung chung.",
					en: "Sales and synchronisation flows are designed around each chain's real conditions in the custom layer; the MER team surveys each site's infrastructure before committing to an approach, rather than promising a generic feature.",
				},
			},
			{
				question: {
					vi: "Đang dùng phần mềm cũ cho một cửa hàng, chuyển sang MER có mất dữ liệu không?",
					en: "We run old software for one store — will moving to MER lose data?",
				},
				answer: {
					vi: "Danh mục, khách hàng và tồn kho đầu kỳ được chuyển đổi có kiểm chứng trong quá trình triển khai, đối chiếu số trước và sau khi chuyển. Thời điểm chuyển đổi tốt nhất là trước khi mở chi nhánh mới, không phải sau.",
					en: "Catalogue, customers and opening stock are migrated with verification during implementation, reconciling figures before and after. The best moment to migrate is before opening the new branch, not after.",
				},
			},
		],
	},
	{
		slug: "kho-lech-that-thoat-khong-biet-nguyen-nhan",
		categorySlug: "kiem-soat-van-hanh",
		title: {
			vi: "Kho lệch, hàng thất thoát mà không biết nguyên nhân: tiền đang rò ở đâu?",
			en: "Stock discrepancies and shrinkage with no known cause: where is money leaking?",
		},
		excerpt: {
			vi: "Kiểm kê cuối kỳ mới phát hiện thiếu hàng thì đã quá muộn để truy vết. Kiểm soát kho đúng nghĩa là mọi biến động đều có chứng từ và mọi lệch đều có lý do.",
			en: "Discovering missing stock at period-end counts is too late to trace. Real inventory control means every movement has a document and every variance has a reason.",
		},
		date: "2026-12-08",
		updatedDate: "2026-12-12",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-warehouse-loss.svg",
		imageAlt: {
			vi: "Hình fanpage MER: kho lệch, hàng thất thoát mà không biết nguyên nhân, kiểm soát bằng hệ thống không bằng trí nhớ",
			en: "MER fanpage artwork: stock discrepancies and shrinkage with no known cause — control by system, not memory",
		},
		tags: ["kho-ton-kho", "bao-cao"],
		moduleSlugs: ["advanced-warehouse", "catalog-inventory", "audit-activity"],
		industrySlugs: ["dien-thoai-dien-may", "noi-that-gia-dung", "ban-le-erp"],
		pain: {
			vi: "Trên hệ thống còn mười chiếc, ra kệ đếm chỉ còn bảy. Không ai biết ba chiếc đi đâu: bán mà chưa xuất kho, chuyển chi nhánh không ghi, hàng lỗi bỏ quên góc kho, hay mất thật. Mỗi lần kiểm kê là một lần tranh cãi, rồi số liệu được “điều chỉnh cho khớp” và vòng lặp bắt đầu lại. Thất thoát nhỏ lẻ cộng dồn thành khoản lỗ không tên mà chủ doanh nghiệp gánh hết.",
			en: "The system says ten units; the shelf holds seven. Nobody knows where three went: sold without a stock issue, transferred without a record, damaged goods forgotten in a corner, or genuinely missing. Every stocktake becomes an argument, figures get “adjusted to match”, and the cycle restarts. Small shrinkages add up into an unnamed loss the owner absorbs entirely.",
		},
		rootCause: {
			vi: "Kho lệch gần như luôn do biến động không chứng từ: xuất hàng bằng miệng, sửa tồn trực tiếp, nhập hàng không đối chiếu đơn mua, hàng trả về không qua kiểm tra tình trạng. Khi hệ thống cho phép sửa số tồn như sửa một ô Excel, nó không còn là hệ thống kiểm soát mà chỉ là bảng ghi chép, và không bảng ghi chép nào trả lời được câu hỏi “vì sao lệch”.",
			en: "Stock discrepancies almost always come from undocumented movements: verbal issues, direct stock edits, receipts never matched to purchase orders, returns never inspected. When a system lets you edit stock like a spreadsheet cell, it stops being a control system and becomes a notebook — and no notebook can answer “why is this off?”.",
		},
		trend: {
			vi: "Quản trị kho hiện đại coi tồn kho là kết quả của chứng từ, không phải con số gõ tay: nhập, xuất, chuyển, kiểm kê, xử lý hàng lỗi đều là giao dịch có người thực hiện, thời gian và lý do. Kiểm kê vòng theo khu vực thay cho kiểm kê toàn kho cuối kỳ giúp phát hiện lệch sớm, khi dấu vết còn nóng và truy được đến ca làm việc cụ thể.",
			en: "Modern warehouse management treats stock as the result of documents, not typed numbers: receiving, issuing, transfers, counts and damaged-goods handling are all transactions with an actor, a timestamp and a reason. Cycle counting by zone instead of one full count at period-end surfaces variances early, while the trail is warm and traceable to a specific shift.",
		},
		solution: {
			vi: "Module kho nâng cao và danh mục – tồn kho của MER khóa chặt nguyên tắc này: tồn kho chỉ thay đổi qua chứng từ, điều chỉnh kiểm kê phải ghi lý do và qua phê duyệt, hàng theo lô, hạn dùng hay số seri được theo dõi đến từng đơn vị. Nhật ký hoạt động cho biết ai đã chạm vào bản ghi nào, còn báo cáo lệch kho theo mặt hàng, kho và ca giúp khoanh vùng nguyên nhân thay vì nghi ngờ cả đội. Pack ngành của MER mang sẵn quy trình kho đặc thù cho từng lĩnh vực, lớp tùy biến chỉnh theo cách vận hành thật của bạn.",
			en: "MER's advanced-warehouse and catalogue-inventory modules enforce this principle: stock changes only through documents, count adjustments require a reason and approval, and batch, expiry or serial-tracked goods are followed unit by unit. The activity log shows who touched which record, and variance reports by item, warehouse and shift narrow down causes instead of casting suspicion on the whole team. MER industry packs bring sector-specific warehouse workflows, and the custom layer adapts them to how you actually operate.",
		},
		benefits: {
			vi: [
				"Mọi biến động kho đều có chứng từ, người thực hiện và lý do rõ ràng",
				"Phát hiện lệch sớm theo khu vực và ca làm, truy vết khi dấu vết còn mới",
				"Hàng lỗi, hàng trả, hàng hết hạn được tách khỏi tồn bán được",
				"Kiểm kê trở thành đối chiếu số liệu thay vì tranh cãi tìm người chịu trách nhiệm",
			],
			en: [
				"Every stock movement carries a document, an actor and a clear reason",
				"Variances surface early by zone and shift, traceable while the trail is fresh",
				"Damaged, returned and expired goods are separated from sellable stock",
				"Stocktakes become reconciliation instead of arguments over blame",
			],
		},
		cheapTrap: {
			vi: "Phần mềm kho giá rẻ thường cho sửa tồn tự do vì “tiện cho người dùng”, và đó chính là lỗ hổng nuốt tiền của bạn. Tiện hôm nay đổi lấy mất kiểm soát ngày mai: không chứng từ thì không đối soát, không đối soát thì thất thoát thành chi phí cố định. Đừng chọn hệ thống theo độ dễ sửa số; hãy chọn theo khả năng giải thích mọi con số.",
			en: "Cheap inventory software often allows free stock editing because it is “convenient for users”, and that is exactly the hole swallowing your money. Convenience today trades away control tomorrow: no documents means no reconciliation, and no reconciliation turns shrinkage into a fixed cost. Do not choose a system by how easily numbers can be edited; choose by how well it explains every number.",
		},
		checklist: {
			vi: [
				"Cấm sửa tồn trực tiếp; mọi thay đổi phải qua chứng từ",
				"Đối chiếu nhập kho với đơn mua hàng và hóa đơn nhà cung cấp",
				"Tách quy trình hàng trả về, hàng lỗi khỏi tồn bán được",
				"Kiểm kê vòng theo khu vực thay vì dồn vào cuối kỳ",
				"Xem báo cáo lệch kho theo mặt hàng và ca làm mỗi tuần",
			],
			en: [
				"Ban direct stock edits; every change goes through a document",
				"Match goods receipts against purchase orders and supplier invoices",
				"Separate returns and damaged goods from sellable stock",
				"Cycle-count by zone instead of piling counts into period-end",
				"Review variance reports by item and shift every week",
			],
		},
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: kiểm soát bằng hệ thống, không bằng trí nhớ",
				en: "From the MER fanpage: control by system, not by memory",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform mở đầu bằng cảnh rất quen: cuối tháng kiểm kho mới phát hiện thiếu hàng, hỏi nhân viên thì không ai nhớ, xem lại sổ sách, Excel, tin nhắn Zalo thì mỗi nơi một số liệu khác nhau. Đây là nỗi lo của rất nhiều chủ shop và doanh nghiệp khi bán hàng đa kênh, nhiều chi nhánh, nhiều nhân viên cùng thao tác.",
					en: "The original MER Platform fanpage post opens with a familiar scene: month-end stocktaking reveals missing goods, staff remember nothing, and ledgers, Excel and Zalo chats each show different numbers. This worries many shop owners and businesses selling across channels, branches and many staff hands.",
				},
				{
					vi: "Giải pháp là kiểm soát bằng hệ thống: mọi phiếu nhập, xuất, điều chỉnh kho đều có người tạo, thời gian, lý do; tồn kho cập nhật theo thời gian thực cho từng chi nhánh; phân quyền theo vai trò, việc nhạy cảm phải qua phê duyệt. Doanh nghiệp của bạn đang quản lý kho bằng Excel hay phần mềm rời rạc? Nhắn Zalo 093.878.8091, team MER tư vấn giải pháp phù hợp quy mô của bạn.",
					en: "The fix is control by system: every stock-in, stock-out and adjustment carries its creator, time and reason; inventory updates in real time per branch; roles govern permissions and sensitive actions need approval. Is your business managing stock with Excel or disconnected software? Message Zalo 093.878.8091 and the MER team will advise on a solution for your scale.",
				},
			],
			bullets: {
				vi: [
					"Nhập/xuất kho ghi tay, quên ghi hoặc ghi trùng",
					"Bán online, tại quầy, qua sàn nhưng tồn kho không đồng bộ",
					"Không phân quyền rõ: ai được sửa tồn, hủy đơn, xuất kho",
					"Không có lịch sử thao tác để truy vết khi chênh lệch",
				],
				en: [
					"Manual stock entries, forgotten or duplicated",
					"Online, counter and marketplace sales with unsynchronised stock",
					"Unclear permissions: who may edit stock, cancel orders, issue goods",
					"No activity history to trace when discrepancies appear",
				],
			},
		},
		faq: [
			{
				question: {
					vi: "Kho hiện đang lệch nhiều, bắt đầu dọn từ đâu?",
					en: "Our stock is badly off already — where do we start cleaning up?",
				},
				answer: {
					vi: "Chốt một mốc kiểm kê toàn kho làm số đầu kỳ có phê duyệt, từ mốc đó mọi biến động đi qua chứng từ. MER hỗ trợ quy trình chốt mốc này trong triển khai để số cũ không ám số mới.",
					en: "Freeze one full stocktake as the approved opening balance, and from that point every movement goes through documents. MER supports this cut-over during implementation so old figures do not haunt the new ones.",
				},
			},
			{
				question: {
					vi: "Hàng giá trị cao theo số seri có theo dõi riêng được không?",
					en: "Can high-value serialised goods be tracked individually?",
				},
				answer: {
					vi: "Được. Tồn kho theo seri, lô và hạn dùng là năng lực sẵn có của module kho, phù hợp điện máy, nhà thuốc và các ngành cần truy xuất từng đơn vị hàng.",
					en: "Yes. Stock by serial, batch and expiry is built into the warehouse module, suited to electronics, pharmacies and any sector needing unit-level traceability.",
				},
			},
			{
				question: {
					vi: "Quy trình chứng từ có làm kho chậm đi không?",
					en: "Will document-based processes slow the warehouse down?",
				},
				answer: {
					vi: "Chứng từ trên MER được tạo ngay từ đơn bán, đơn mua và phiếu chuyển, nhân viên kho chỉ xác nhận thực tế thay vì nhập lại. Nhanh hơn cách ghi sổ tay, và số liệu khớp ngay lập tức.",
					en: "Documents on MER are generated from sales orders, purchase orders and transfers; warehouse staff simply confirm reality instead of re-typing. It is faster than notebook recording, and figures match immediately.",
				},
			},
		],
	},
	{
		slug: "bao-cao-cham-cuoi-thang-moi-biet-lo",
		categorySlug: "kiem-soat-van-hanh",
		title: {
			vi: "Báo cáo chậm, cuối tháng mới biết lỗ: điều hành bằng gương chiếu hậu",
			en: "Slow reports, losses revealed at month-end: driving by the rear-view mirror",
		},
		excerpt: {
			vi: "Doanh thu hôm nay mà tuần sau mới thấy thì mọi quyết định đều muộn. Dashboard thời gian thực biến báo cáo từ tổng kết thành công cụ điều hành.",
			en: "If today's revenue only appears next week, every decision arrives late. Real-time dashboards on real data turn reporting from bookkeeping into a management tool.",
		},
		date: "2026-12-07",
		updatedDate: "2026-12-12",
		readingMinutes: 6,
		image: "/images/mer-wide-pain-finance-report.svg",
		imageAlt: {
			vi: "Hình fanpage MER: cuối tháng mới biết doanh nghiệp lỗ thì đã quá muộn, cần báo cáo theo thời gian thực",
			en: "MER fanpage artwork: learning the business lost money at month-end is too late — real-time reporting needed",
		},
		tags: ["bao-cao", "ke-toan-cong-no"],
		moduleSlugs: ["executive-workspace", "reporting-alerts", "accounting", "bi-budgeting"],
		industrySlugs: ["ban-le-erp", "fnb-dich-vu"],
		pain: {
			vi: "Chủ doanh nghiệp hỏi “tháng này lãi hay lỗ” và nhận câu trả lời “đợi kế toán chốt sổ”. Doanh thu từng chi nhánh nằm trong tin nhắn cuối ngày, chi phí nằm trong file của một người, công nợ nằm trong sổ tay của người khác. Đến khi báo cáo hoàn chỉnh ra đời, cơ hội cắt chi phí, đẩy mặt hàng đang bán tốt hay xử lý chi nhánh yếu đã trôi qua vài tuần.",
			en: "The owner asks “are we profitable this month?” and hears “wait for accounting to close the books”. Branch revenue lives in end-of-day messages, expenses in one person's file, receivables in someone else's notebook. By the time a complete report exists, the chance to cut costs, push a fast-selling line or fix a weak branch passed weeks ago.",
		},
		rootCause: {
			vi: "Báo cáo chậm không phải lỗi của kế toán; nó là hệ quả của dữ liệu phân tán và nhập liệu dồn cuối kỳ. Khi bán hàng, kho, mua hàng và chi phí nằm ở nhiều nơi không nối nhau, mỗi báo cáo là một dự án gom số thủ công, và số gom tay thì vừa chậm vừa không ai dám tin hoàn toàn để ra quyết định.",
			en: "Slow reporting is not accounting's fault; it is the result of scattered data and period-end data entry. When sales, inventory, purchasing and expenses live in disconnected places, every report becomes a manual number-gathering project — and hand-gathered numbers are both slow and never fully trusted for decisions.",
		},
		trend: {
			vi: "Chuẩn điều hành hiện nay là số liệu vận hành cập nhật liên tục: doanh thu, tồn kho, công nợ và dòng tiền xem được bất cứ lúc nào, cảnh báo tự động khi chỉ số vượt ngưỡng, còn chốt sổ kế toán là việc kiểm chứng chứ không phải lần đầu tiên nhìn thấy con số. Doanh nghiệp ra quyết định trong ngày thay vì trong tháng.",
			en: "The current management standard is continuously updated operational figures: revenue, stock, receivables and cash flow visible at any moment, automatic alerts when indicators cross thresholds, and book closing as verification rather than the first sight of the numbers. Businesses decide within the day instead of within the month.",
		},
		solution: {
			vi: "Trên MER Platform, bán hàng, kho, mua hàng, tài chính và kế toán chạy trên cùng một lõi dữ liệu nên dashboard điều hành và module báo cáo – cảnh báo đọc số thật ngay khi chứng từ phát sinh, không chờ đồng bộ chắp vá. Chủ doanh nghiệp xem doanh thu theo chi nhánh, mặt hàng chậm luân chuyển, công nợ quá hạn và tiến độ ngân sách trong một không gian điều hành duy nhất; cảnh báo chủ động đẩy về khi có bất thường. Vì frontend admin được code tay theo nhu cầu từng doanh nghiệp, chỉ số quan trọng nhất luôn nằm ngay màn hình đầu tiên.",
			en: "On MER Platform, sales, inventory, purchasing, finance and accounting run on one data core, so the executive workspace and reporting-alerts module read real figures the moment documents are created, with no patchwork syncing. Owners see revenue by branch, slow-moving items, overdue receivables and budget progress in a single executive space, with proactive alerts when something looks off. Because the admin frontend is hand-coded to each business, the metrics that matter most sit on the first screen.",
		},
		benefits: {
			vi: [
				"Doanh thu, tồn kho, công nợ xem được bất cứ lúc nào, không chờ chốt sổ",
				"Cảnh báo tự động khi chi phí, tồn kho hay công nợ vượt ngưỡng đặt trước",
				"So sánh chi nhánh, mặt hàng và kênh bán trên cùng một nguồn số liệu",
				"Kế toán chuyển từ gom số sang kiểm chứng và phân tích",
			],
			en: [
				"Revenue, stock and receivables visible anytime, without waiting for book closing",
				"Automatic alerts when costs, stock or receivables cross preset thresholds",
				"Branch, product and channel comparisons from one source of figures",
				"Accounting shifts from gathering numbers to verifying and analysing them",
			],
		},
		cheapTrap: {
			vi: "Dashboard đẹp mà số liệu giả hoặc cập nhật chậm còn nguy hiểm hơn không có dashboard, vì nó tạo cảm giác kiểm soát trong khi quyết định vẫn dựa trên số cũ. Nhiều gói rẻ tiền trình diễn biểu đồ bắt mắt trên dữ liệu mẫu, đến khi vận hành thật mới lộ chuyện nhập tay và lệch số. Hãy hỏi một câu duy nhất: con số này sinh ra từ chứng từ nào, cập nhật lúc nào?",
			en: "A beautiful dashboard fed by fake or stale data is more dangerous than none, because it creates a feeling of control while decisions still rest on old numbers. Many cheap packages demo eye-catching charts on sample data; real operations expose manual entry and mismatched figures. Ask one question only: which document produced this number, and when was it updated?",
		},
		checklist: {
			vi: [
				"Liệt kê năm chỉ số chủ doanh nghiệp cần xem mỗi ngày",
				"Đưa bán hàng, kho, chi phí về cùng một hệ thống dữ liệu",
				"Đặt ngưỡng cảnh báo cho công nợ, tồn kho và chi phí bất thường",
				"Quy định nhập chứng từ trong ngày, không dồn cuối kỳ",
				"Họp điều hành tuần bằng dashboard thật thay vì báo cáo gom tay",
			],
			en: [
				"List the five indicators the owner needs to see daily",
				"Bring sales, inventory and expenses into one data system",
				"Set alert thresholds for receivables, stock and unusual costs",
				"Require same-day document entry, never period-end pile-ups",
				"Run the weekly management meeting from the real dashboard, not hand-gathered reports",
			],
		},
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: cuối tháng mới biết lỗ là đã quá muộn",
				en: "From the MER fanpage: month-end losses are learned too late",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform gọi thẳng vấn đề: cuối tháng mới biết doanh nghiệp lỗ thì đã quá muộn để sửa. Khi doanh thu, chi phí, kho và công nợ nằm rời rạc, chủ doanh nghiệp chỉ nhìn thấy kết quả sau khi mọi quyết định trong tháng đã trôi qua.",
					en: "The original MER Platform fanpage post names it directly: learning at month-end that the business lost money is too late to fix. When revenue, costs, stock and receivables sit apart, the owner sees results only after every decision that month has passed.",
				},
				{
					vi: "MER Platform đưa doanh thu, chi phí, kho, công nợ lên một hệ thống với dashboard điều hành và cảnh báo sớm, để lỗ được nhìn thấy ngay khi nó bắt đầu hình thành chứ không phải cuối tháng. Nhắn Zalo 093.878.8091 để team MER tư vấn, hoặc ước tính chi phí ngay trên website này.",
					en: "MER Platform puts revenue, costs, stock and receivables in one system with an executive dashboard and early alerts, so losses are seen as they form, not at month-end. Message Zalo 093.878.8091 for advice from the MER team, or estimate your cost right on this website.",
				},
			],
			bullets: {
				vi: [
					"Doanh thu, chi phí, kho, công nợ nằm ở nhiều nơi rời rạc",
					"Báo cáo tổng hợp thủ công nên luôn chậm hơn thực tế",
					"Không có cảnh báo sớm khi chi phí vượt ngưỡng",
					"Quyết định trong tháng dựa trên cảm giác thay vì số liệu",
				],
				en: [
					"Revenue, costs, stock and receivables scattered in many places",
					"Manual report consolidation always lags reality",
					"No early alert when costs cross thresholds",
					"In-month decisions made on gut feeling instead of numbers",
				],
			},
		},
		faq: [
			{
				question: {
					vi: "Dashboard thời gian thực có thay thế báo cáo kế toán không?",
					en: "Does a real-time dashboard replace accounting reports?",
				},
				answer: {
					vi: "Không thay thế mà bổ sung: dashboard phục vụ điều hành hằng ngày, báo cáo kế toán phục vụ nghĩa vụ pháp lý và kiểm chứng cuối kỳ. Trên MER cả hai đọc cùng một dữ liệu nên không còn cảnh hai con số khác nhau cho cùng một tháng.",
					en: "It complements rather than replaces: dashboards serve daily management, accounting reports serve legal obligations and period-end verification. On MER both read the same data, so one month no longer produces two different numbers.",
				},
			},
			{
				question: {
					vi: "Dữ liệu cũ trong file Excel có đưa lên dashboard được không?",
					en: "Can historical spreadsheet data feed the dashboard?",
				},
				answer: {
					vi: "Số liệu lịch sử quan trọng được chuyển đổi có đối chiếu khi triển khai; từ ngày vận hành trên MER, dashboard đọc trực tiếp chứng từ thật nên độ tin cậy tăng dần theo thời gian.",
					en: "Important historical figures are migrated with reconciliation during implementation; from go-live on MER, the dashboard reads real documents directly, so trust grows over time.",
				},
			},
			{
				question: {
					vi: "Tôi chỉ cần xem số trên điện thoại khi đi công tác, được không?",
					en: "I only need figures on my phone while travelling — is that possible?",
				},
				answer: {
					vi: "Không gian điều hành của MER hiển thị tốt trên thiết bị di động với phân quyền riêng cho chủ doanh nghiệp và quản lý; bạn xem số thật mọi lúc mà không cần chờ ai gửi báo cáo.",
					en: "MER's executive workspace works well on mobile with dedicated permissions for owners and managers; you see real figures anytime without waiting for anyone to send a report.",
				},
			},
		],
	},
	{
		slug: "ban-da-kenh-ton-kho-sai-huy-don-mat-uy-tin",
		categorySlug: "kiem-soat-van-hanh",
		title: {
			vi: "Bán đa kênh mà tồn kho sai: hủy đơn, mất uy tín, khách không quay lại",
			en: "Omnichannel selling with wrong stock: cancellations, lost trust, customers gone",
		},
		excerpt: {
			vi: "Cùng một sản phẩm bán ở quầy, website và sàn thương mại nhưng mỗi nơi một số tồn. Đa kênh chỉ mạnh khi mọi kênh trừ chung một kho thật.",
			en: "The same product sells in store, on the website and on marketplaces, each with its own stock count. Omnichannel only works when every channel draws from one real inventory.",
		},
		date: "2026-12-06",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-omnichannel.svg",
		imageAlt: {
			vi: "Bán hàng đa kênh đồng bộ tồn kho giữa cửa hàng, website và sàn",
			en: "Omnichannel selling with stock synced across store, website and marketplaces",
		},
		tags: ["da-kenh", "kho-ton-kho", "pos-ban-hang"],
		moduleSlugs: ["omnichannel", "catalog-inventory", "pos-sales"],
		industrySlugs: ["thuong-mai-dien-tu", "thoi-trang", "ban-le-erp"],
		pain: {
			vi: "Khách đặt hàng trên sàn, hệ thống báo còn hàng, nhân viên xuống kho mới biết chiếc cuối cùng đã bán ở quầy sáng nay. Đơn bị hủy, khách để lại đánh giá xấu, gian hàng bị trừ điểm hiển thị. Ngược lại, có mặt hàng tồn đầy kho nhưng kênh online báo hết nên không bán được. Mỗi lần như vậy, doanh nghiệp mất không chỉ một đơn hàng mà cả niềm tin tích lũy bấy lâu.",
			en: "A customer orders on a marketplace, the system shows stock, and staff discover the last unit sold at the counter this morning. The order is cancelled, the customer leaves a bad review, and the shop's visibility score drops. In reverse, shelves are full while the online channel shows out of stock and sells nothing. Each time, the business loses not just one order but trust accumulated over years.",
		},
		rootCause: {
			vi: "Mỗi kênh bán dùng một công cụ riêng với một bản tồn kho riêng, đồng bộ bằng tay hoặc theo lịch thưa thớt. Giữa hai lần đồng bộ là khoảng trống để bán vượt tồn, và không kênh nào biết kênh kia vừa bán gì. Vấn đề không phải nhân viên bất cẩn; kiến trúc nhiều nguồn sự thật tự nó sinh ra sai lệch.",
			en: "Each channel runs its own tool with its own copy of stock, synced manually or on a sparse schedule. Between syncs lies a gap where overselling happens, and no channel knows what another just sold. The problem is not careless staff; an architecture with multiple sources of truth manufactures discrepancies by itself.",
		},
		trend: {
			vi: "Bán lẻ hiện đại hợp nhất tồn kho về một lõi duy nhất: mọi kênh đọc và trừ cùng một số tồn theo thời gian thực, có giữ hàng cho đơn đang xử lý và phân bổ tồn theo kênh khi cần. Website thương hiệu, quầy bán và sàn thương mại trở thành các mặt tiền khác nhau của cùng một kho, thay vì ba cửa hàng riêng lẻ dùng chung một cái tên.",
			en: "Modern retail unifies stock into a single core: every channel reads and deducts from the same real-time inventory, with reservations for orders in progress and per-channel allocation when needed. The brand website, the counter and marketplaces become different storefronts of one warehouse, instead of three separate shops sharing a name.",
		},
		solution: {
			vi: "Module đa kênh của MER nối POS tại quầy, website bán hàng dựng frontend riêng theo Figma và các kênh trực tuyến vào cùng module danh mục – tồn kho trong lõi CORE. Đơn từ bất kỳ kênh nào cũng trừ tồn ngay, giữ hàng trong lúc chờ thanh toán hoặc đóng gói, và hoàn tồn đúng quy trình khi hủy hoặc trả hàng. Vì backend và admin dùng chung, giá, khuyến mãi và tồn kho không bao giờ lệch nhau giữa các kênh, còn đội vận hành chỉ xử lý đơn trong một màn hình duy nhất.",
			en: "MER's omnichannel module connects counter POS, a bespoke Figma-built storefront and online channels into the same catalogue-inventory module in the CORE. Orders from any channel deduct stock immediately, reserve units while awaiting payment or packing, and return stock through a proper process on cancellation or returns. With a shared backend and admin, prices, promotions and stock never diverge between channels, and operations handle every order on one screen.",
		},
		benefits: {
			vi: [
				"Mọi kênh trừ chung một tồn kho thật, hết cảnh bán vượt và hủy đơn",
				"Giữ hàng cho đơn đang xử lý, hoàn tồn chuẩn khi hủy hoặc đổi trả",
				"Giá và khuyến mãi thống nhất giữa quầy, website và kênh online",
				"Xử lý đơn đa kênh trong một admin, không nhảy qua lại nhiều công cụ",
			],
			en: [
				"All channels draw from one real inventory, ending overselling and cancellations",
				"Stock reserved for orders in progress and restored properly on cancels or returns",
				"Consistent pricing and promotions across counter, website and online channels",
				"Omnichannel orders handled in one admin, no hopping between tools",
			],
		},
		cheapTrap: {
			vi: "Giải pháp đồng bộ giá rẻ thường chỉ “đẩy số tồn” theo lịch và không xử lý giữ hàng, hủy đơn hay đổi trả xuyên kênh. Lúc ít đơn thì trông ổn, đến mùa cao điểm là vỡ trận và uy tín gian hàng gánh hậu quả. Đừng mua thêm một lớp đồng bộ chắp vá; hãy hợp nhất về một lõi dữ liệu ngay từ kiến trúc.",
			en: "Cheap sync tools usually just “push stock numbers” on a schedule and ignore reservations, cancellations and cross-channel returns. They look fine at low volume and collapse in peak season, with your shop's reputation paying the price. Do not buy another patchwork sync layer; unify onto one data core at the architecture level.",
		},
		checklist: {
			vi: [
				"Kiểm kê và chốt tồn kho thật trước khi nối thêm kênh bán",
				"Thống nhất mã hàng, giá và khuyến mãi trên mọi kênh",
				"Định nghĩa quy tắc giữ hàng và hoàn tồn khi hủy, đổi trả",
				"Quyết định kênh nào được ưu tiên khi hàng sắp hết",
				"Theo dõi tỷ lệ hủy đơn do tồn kho như một chỉ số vận hành cố định",
			],
			en: [
				"Count and freeze real stock before connecting more channels",
				"Unify SKUs, pricing and promotions across every channel",
				"Define reservation and stock-restoration rules for cancels and returns",
				"Decide which channel gets priority when stock runs low",
				"Track stock-related cancellations as a standing operations metric",
			],
		},
		faq: [
			{
				question: {
					vi: "Tôi bán chủ yếu trên sàn, có cần website riêng không?",
					en: "I sell mainly on marketplaces — do I need my own website?",
				},
				answer: {
					vi: "Website riêng là tài sản thương hiệu và kênh khách hàng thuộc về bạn, trong khi sàn là kênh thuê mặt bằng. MER dựng website theo Figma trên cùng lõi tồn kho, nên thêm kênh này không tạo thêm một bản số liệu nào.",
					en: "Your own website is a brand asset and a customer channel you own, while marketplaces are rented space. MER builds the site from Figma on the same inventory core, so adding the channel creates no extra copy of your data.",
				},
			},
			{
				question: {
					vi: "Hàng bán ở quầy có trừ tồn online ngay không?",
					en: "Does a counter sale deduct online stock immediately?",
				},
				answer: {
					vi: "Có, vì POS và kênh online đọc cùng một tồn kho trong lõi MER. Chiếc cuối cùng bán ở quầy thì kênh online ngừng nhận đơn cho mặt hàng đó ngay lập tức.",
					en: "Yes, because POS and online channels read the same inventory in the MER core. When the last unit sells at the counter, online channels stop taking orders for it immediately.",
				},
			},
			{
				question: {
					vi: "Đổi trả hàng mua online tại cửa hàng xử lý thế nào?",
					en: "How are online purchases returned in store handled?",
				},
				answer: {
					vi: "Đơn hàng đa kênh nằm trong một hệ thống nên cửa hàng tra được đơn gốc, kiểm tra tình trạng hàng và hoàn tồn hoặc đổi hàng theo đúng quy trình, không cần đối chiếu thủ công với kênh online.",
					en: "Omnichannel orders live in one system, so the store can find the original order, inspect the item and restore stock or exchange it through the proper process, with no manual cross-checking against the online channel.",
				},
			},
		],
	},
	{
		slug: "kpi-cam-tinh-khong-biet-ai-lam-tot",
		categorySlug: "hieu-suat-nhan-vien",
		title: {
			vi: "Không biết nhân viên nào làm tốt: KPI cảm tính đang làm người giỏi nản lòng",
			en: "Not knowing who performs well: gut-feel KPIs are demoralising your best people",
		},
		excerpt: {
			vi: "Thưởng theo cảm nhận của quản lý khiến người làm thật thấy bất công và người khéo nói được lợi. KPI chỉ công bằng khi nó sinh ra từ dữ liệu vận hành thật.",
			en: "Rewards based on a manager's impression feel unfair to those who do the work and favour those who talk well. KPIs are only fair when they come from real operational data.",
		},
		date: "2026-12-05",
		readingMinutes: 6,
		image: "/images/mer-wide-pain-staff-kpi.svg",
		imageAlt: {
			vi: "Bảng KPI nhân viên dựa trên dữ liệu bán hàng và công việc thật",
			en: "An employee KPI board based on real sales and task data",
		},
		tags: ["nhan-su-phan-quyen", "bao-cao"],
		moduleSlugs: ["hrm-payroll", "projects-tasks", "reporting-alerts"],
		industrySlugs: ["salon-spa", "gara-o-to-xe-may", "fnb-dich-vu"],
		pain: {
			vi: "Cuối tháng xét thưởng, quản lý nhớ ai hay ở lại muộn, ai nói năng khéo, còn người lặng lẽ xử lý nhiều đơn khó nhất lại không được nhắc tên. Nhân viên giỏi bắt đầu so sánh, bất mãn tích tụ, rồi một ngày họ nghỉ việc và doanh nghiệp mới biết mình vừa mất người quan trọng nhất đội. Trong khi đó, nhân viên yếu vẫn yên vị vì không có dữ liệu nào chỉ ra điều ngược lại.",
			en: "At bonus time, the manager remembers who stayed late and who talks well, while the quiet person who handled the hardest orders goes unmentioned. Strong staff start comparing, resentment builds, and one day they resign — and only then does the business realise it lost its most important person. Meanwhile weak performers stay comfortable because no data says otherwise.",
		},
		rootCause: {
			vi: "Công việc thật của nhân viên không được ghi lại ở đâu: đơn hàng không gắn người xử lý, công việc giao bằng miệng, ca làm chấm công một nơi, doanh số tính một nơi khác. Thiếu dữ liệu, đánh giá buộc phải dựa trí nhớ và cảm tính, mà trí nhớ thì thiên vị những gì nhìn thấy gần đây và những người hay xuất hiện trước mặt quản lý.",
			en: "Employees' real work is recorded nowhere: orders carry no handler, tasks are assigned verbally, attendance lives in one place and sales figures in another. Without data, evaluation falls back on memory and gut feel, and memory favours recent events and people who are often in front of the manager.",
		},
		trend: {
			vi: "Quản trị nhân sự hiện đại gắn KPI vào chính dòng công việc: mỗi đơn hàng, mỗi công việc, mỗi ca trực đều mang tên người thực hiện và kết quả, hệ thống tự tổng hợp thành chỉ số theo vai trò. Đánh giá khi đó là cuộc trò chuyện dựa trên bằng chứng hai bên cùng nhìn thấy, thay vì phán quyết một chiều vào cuối kỳ.",
			en: "Modern people management attaches KPIs to the work itself: every order, task and shift carries its handler and outcome, and the system aggregates them into role-based indicators. Evaluation becomes a conversation over evidence both sides can see, instead of a one-way verdict at period-end.",
		},
		solution: {
			vi: "Trên MER Platform, nhân sự và tiền lương, công việc – dự án và báo cáo – cảnh báo dùng chung một lõi dữ liệu với bán hàng và vận hành, nên KPI của từng vai trò được tổng hợp từ chứng từ thật: doanh số và độ chính xác của thu ngân, đơn hoàn thành và tỷ lệ làm lại của kỹ thuật viên, tiến độ công việc của đội văn phòng. Chỉ số hiển thị minh bạch cho chính nhân viên xem trong kỳ, không đợi cuối tháng mới biết mình đang ở đâu. Lớp tùy biến cho phép định nghĩa KPI đúng đặc thù ngành và quy chế thưởng của doanh nghiệp bạn.",
			en: "On MER Platform, HR and payroll, projects and tasks, and reporting share one data core with sales and operations, so each role's KPIs aggregate from real documents: a cashier's sales and accuracy, a technician's completed jobs and rework rate, an office team's task progress. Indicators are visible to employees themselves during the period, not revealed at month-end. The custom layer defines KPIs around your industry's specifics and your bonus policy.",
		},
		benefits: {
			vi: [
				"KPI sinh ra từ đơn hàng và công việc thật, không từ trí nhớ quản lý",
				"Nhân viên xem được chỉ số của mình trong kỳ để tự điều chỉnh",
				"Thưởng phạt có bằng chứng rõ ràng, giảm tranh cãi và bất mãn",
				"Phát hiện sớm người giỏi để ghi nhận và người yếu để hỗ trợ đào tạo",
			],
			en: [
				"KPIs come from real orders and tasks, not a manager's memory",
				"Employees see their own indicators during the period and self-correct",
				"Rewards and sanctions carry clear evidence, reducing disputes and resentment",
				"Strong performers are spotted early for recognition, weak ones for training support",
			],
		},
		cheapTrap: {
			vi: "Mua một phần mềm chấm công rẻ tiền rồi gọi đó là quản trị hiệu suất là hiểu lầm phổ biến: biết ai đến đúng giờ không nói lên ai tạo ra giá trị. KPI tách rời dữ liệu vận hành chỉ tạo thêm việc nhập liệu và những con số không ai tin. Hiệu suất phải đo ngay trên dòng công việc thật, nếu không nó chỉ là hình thức.",
			en: "Buying cheap time-attendance software and calling it performance management is a common misunderstanding: knowing who arrived on time says nothing about who creates value. KPIs detached from operational data only add data entry and numbers nobody trusts. Performance must be measured on the real flow of work, or it is mere formality.",
		},
		checklist: {
			vi: [
				"Định nghĩa KPI theo từng vai trò, gắn với kết quả công việc thật",
				"Gắn người xử lý vào mọi đơn hàng, công việc và ca trực",
				"Công khai cách tính KPI cho toàn đội trước khi áp dụng",
				"Cho nhân viên xem chỉ số của mình liên tục trong kỳ",
				"Dùng dữ liệu để đào tạo người yếu trước khi nghĩ đến kỷ luật",
			],
			en: [
				"Define KPIs per role, tied to real work outcomes",
				"Attach a handler to every order, task and shift",
				"Publish how KPIs are calculated before applying them",
				"Let employees see their indicators continuously during the period",
				"Use data to train weak performers before considering discipline",
			],
		},
		faq: [
			{
				question: {
					vi: "KPI theo dữ liệu có làm nhân viên chạy theo số mà bỏ chất lượng?",
					en: "Will data-driven KPIs make staff chase numbers and drop quality?",
				},
				answer: {
					vi: "Chỉ khi KPI thiết kế một chiều. MER cho phép kết hợp chỉ số số lượng với chất lượng như tỷ lệ hủy đơn, làm lại, khiếu nại, để người làm tốt thật sự mới đạt điểm cao.",
					en: "Only if KPIs are designed one-dimensionally. MER lets you combine quantity with quality indicators such as cancellations, rework and complaints, so genuinely good work scores highest.",
				},
			},
			{
				question: {
					vi: "Ngành dịch vụ như salon, gara đo KPI thế nào cho công bằng?",
					en: "How do service businesses like salons and garages measure KPIs fairly?",
				},
				answer: {
					vi: "Mỗi lượt khách, mỗi lệnh sửa chữa đều gắn kỹ thuật viên thực hiện, doanh thu và đánh giá của khách; pack ngành của MER mang sẵn cấu trúc này và lớp tùy biến chỉnh theo quy chế của từng cơ sở.",
					en: "Every client visit and repair order carries the technician, revenue and customer rating; MER industry packs provide this structure and the custom layer adapts it to each establishment's rules.",
				},
			},
			{
				question: {
					vi: "Nhân viên phản đối việc đo lường thì sao?",
					en: "What if employees resist being measured?",
				},
				answer: {
					vi: "Phản đối thường đến từ KPI mờ ám. Khi cách tính công khai, dữ liệu minh bạch và người làm tốt được ghi nhận đúng, chính nhân viên giỏi sẽ là người ủng hộ hệ thống nhất.",
					en: "Resistance usually comes from opaque KPIs. When calculations are public, data is transparent and good work is recognised properly, your strongest employees become the system's biggest supporters.",
				},
			},
		],
	},
	{
		slug: "danh-gia-hieu-suat-bang-du-lieu-that",
		categorySlug: "hieu-suat-nhan-vien",
		title: {
			vi: "Đánh giá hiệu suất bằng dữ liệu thật, không giám sát cực đoan",
			en: "Performance review with real data, without extreme surveillance",
		},
		excerpt: {
			vi: "Theo dõi từng cú nhấp chuột không làm đội ngũ tốt hơn, chỉ làm mất niềm tin. Đo kết quả công việc trong hệ thống mới là đánh giá văn minh, chính xác.",
			en: "Tracking every mouse click does not improve a team; it only destroys trust. Measuring work outcomes inside the operations system is the civilised, accurate way to review performance.",
		},
		date: "2026-12-04",
		updatedDate: "2026-12-12",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-exec-meeting.svg",
		imageAlt: {
			vi: "Hình fanpage MER: muốn nhân viên làm tốt hơn, trước hết phải đo đúng hiệu suất bằng dữ liệu thật",
			en: "MER fanpage artwork: to help staff perform better, first measure performance correctly with real data",
		},
		tags: ["nhan-su-phan-quyen", "bao-mat-du-lieu", "bao-cao"],
		moduleSlugs: ["hrm-payroll", "projects-tasks", "executive-workspace"],
		industrySlugs: ["ban-le-erp", "salon-spa", "nen-tang-tuy-bien"],
		pain: {
			vi: "Nghe nói phần mềm giám sát màn hình giúp quản lý nhân viên, một số doanh nghiệp cài đặt theo dõi từng thao tác, chụp màn hình liên tục. Kết quả là nhân viên tìm cách đối phó, không khí làm việc nặng nề, người giỏi rời đi vì cảm thấy không được tôn trọng — trong khi câu hỏi thật sự “ai đang tạo ra kết quả tốt” vẫn không có lời đáp.",
			en: "Hearing that screen-monitoring software helps manage staff, some businesses install tools that track every action and capture screens continuously. Employees find ways around it, the atmosphere turns heavy, and strong people leave feeling disrespected — while the real question, “who is producing good results?”, remains unanswered.",
		},
		rootCause: {
			vi: "Giám sát cực đoan đo sự hiện diện và thao tác, không đo kết quả. Nó xuất phát từ việc doanh nghiệp không có dữ liệu công việc đáng tin: không biết việc gì đã giao, ai làm, xong khi nào, chất lượng ra sao, nên đành nhìn vào màn hình thay vì nhìn vào kết quả. Càng giám sát chặt, dữ liệu thu về càng ít giá trị quản trị.",
			en: "Extreme surveillance measures presence and clicks, not outcomes. It stems from lacking trustworthy work data: not knowing what was assigned, who did it, when it finished or how well, so managers watch screens instead of results. The tighter the surveillance, the less management value the collected data holds.",
		},
		trend: {
			vi: "Xu hướng quản trị bền vững là đo kết quả và minh bạch hai chiều: mục tiêu rõ ràng, công việc có trạng thái, kết quả tự tổng hợp từ hệ thống vận hành, nhân viên xem được dữ liệu của chính mình và phản hồi được khi số liệu chưa phản ánh đúng thực tế. Niềm tin và dữ liệu cùng tăng, thay vì đánh đổi cái này lấy cái kia.",
			en: "The sustainable management trend is outcome measurement with two-way transparency: clear goals, work with visible status, results aggregated automatically from the operations system, and employees able to see their own data and respond when figures do not reflect reality. Trust and data grow together instead of trading one for the other.",
		},
		solution: {
			vi: "MER Platform đánh giá hiệu suất từ chính dữ liệu vận hành: công việc và dự án ghi nhận tiến độ, hạn hoàn thành và chất lượng bàn giao; bán hàng, dịch vụ và kho gắn kết quả với người thực hiện; nhân sự và tiền lương tổng hợp thành hồ sơ hiệu suất theo kỳ. Không chụp màn hình, không theo dõi đời tư — chỉ kết quả công việc mà hai bên cùng kiểm chứng được. Đội Design, Dev và QA của MER triển khai cùng doanh nghiệp bộ chỉ số phù hợp văn hóa từng nơi, và bảo trì dài hạn để chỉ số luôn khớp quy trình khi doanh nghiệp thay đổi.",
			en: "MER Platform reviews performance from operational data itself: projects and tasks record progress, deadlines and handover quality; sales, services and inventory attach outcomes to the people who produced them; HR and payroll aggregate everything into periodic performance records. No screen capture, no private-life tracking — only work outcomes both sides can verify. MER's Design, Dev and QA team implements indicators suited to each company's culture, with long-term maintenance so metrics keep matching processes as the business changes.",
		},
		benefits: {
			vi: [
				"Đo kết quả công việc thật thay vì thao tác và sự hiện diện",
				"Nhân viên xem được dữ liệu của mình, đánh giá trở nên hai chiều",
				"Giữ được niềm tin và người giỏi trong khi vẫn kiểm soát được chất lượng",
				"Quản lý dành thời gian hỗ trợ thay vì ngồi xem màn hình nhân viên",
			],
			en: [
				"Measures real work outcomes instead of clicks and presence",
				"Employees see their own data, making review a two-way process",
				"Preserves trust and strong staff while still controlling quality",
				"Managers spend time supporting people instead of watching their screens",
			],
		},
		cheapTrap: {
			vi: "Phần mềm giám sát giá rẻ bán cảm giác kiểm soát tức thì nhưng để lại hậu quả dài: văn hóa đối phó, mất người giỏi và rủi ro pháp lý về riêng tư. Nó cũng không trả lời được câu hỏi kinh doanh nào. Đầu tư vào dữ liệu công việc đúng nghĩa tốn công ban đầu hơn, nhưng là tài sản quản trị dùng được nhiều năm.",
			en: "Cheap surveillance software sells an instant feeling of control and leaves long consequences: a culture of evasion, loss of strong staff and privacy-related legal risk. It also answers no business question. Investing in proper work data takes more initial effort, but it becomes a management asset usable for years.",
		},
		checklist: {
			vi: [
				"Định nghĩa kết quả mong đợi cho từng vai trò trước khi đo lường",
				"Đưa giao việc và tiến độ vào hệ thống thay vì giao miệng",
				"Công khai chỉ số và cho nhân viên xem dữ liệu của chính họ",
				"Loại bỏ mọi hình thức theo dõi không liên quan kết quả công việc",
				"Rà soát chỉ số định kỳ cùng đội ngũ để tránh đo sai điều quan trọng",
			],
			en: [
				"Define expected outcomes per role before measuring anything",
				"Put assignments and progress in the system instead of verbal delegation",
				"Publish indicators and let employees see their own data",
				"Remove any tracking unrelated to work outcomes",
				"Review indicators periodically with the team to avoid measuring the wrong thing",
			],
		},
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: muốn nhân viên làm tốt hơn, trước hết phải đo đúng",
				en: "From the MER fanpage: better staff start with correct measurement",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform đặt vấn đề: doanh nghiệp thường chỉ biết nhân viên nào “có vẻ chăm chỉ”, nhưng không biết ai tạo ra doanh thu thật, ai chăm khách tốt nhất, ai xử lý đơn nhanh nhất, khâu nào đang làm chậm cả đội.",
					en: "The original MER Platform fanpage post frames it well: businesses often only know who “looks hardworking”, not who creates real revenue, who cares for customers best, who processes orders fastest, or which step slows the whole team.",
				},
				{
					vi: "Khi mọi công việc nằm trên hệ thống, hiệu suất không còn là cảm giác — đó là con số rõ ràng để đào tạo đúng người, thưởng đúng người và cải thiện đúng chỗ. MER Platform giúp kiểm soát vận hành, đánh giá nhân viên và ra quyết định bằng dữ liệu thật. Nhắn Zalo 093.878.8091 hoặc ước tính chi phí trên website này.",
					en: "When all work lives in the system, performance stops being a feeling — it becomes clear numbers to train the right people, reward the right people and improve the right places. MER Platform controls operations, evaluates staff and supports decisions with real data. Message Zalo 093.878.8091 or estimate your cost on this website.",
				},
			],
			bullets: {
				vi: [
					"Ai tạo ra doanh thu thật?",
					"Ai chăm khách tốt nhất?",
					"Ai xử lý đơn nhanh nhất?",
					"Khâu nào đang làm chậm cả đội?",
				],
				en: [
					"Who creates real revenue?",
					"Who cares for customers best?",
					"Who processes orders fastest?",
					"Which step is slowing the whole team?",
				],
			},
		},
		faq: [
			{
				question: {
					vi: "Không giám sát thì làm sao biết nhân viên có làm việc thật không?",
					en: "Without surveillance, how do we know people are really working?",
				},
				answer: {
					vi: "Kết quả công việc trong hệ thống trả lời câu đó tốt hơn màn hình: đơn hoàn thành, việc đúng hạn, khách hài lòng. Người không tạo kết quả sẽ lộ rõ qua dữ liệu, không cần theo dõi từng phút.",
					en: "Work outcomes in the system answer that better than screens: completed orders, on-time tasks, satisfied customers. People producing no results show up clearly in the data, with no need to watch every minute.",
				},
			},
			{
				question: {
					vi: "Dữ liệu hiệu suất có dùng để tính lương thưởng tự động được không?",
					en: "Can performance data feed payroll and bonuses automatically?",
				},
				answer: {
					vi: "Module nhân sự và tiền lương của MER tổng hợp chỉ số hiệu suất vào kỳ lương theo quy chế bạn cấu hình, vẫn có bước kiểm tra của quản lý trước khi chốt để tránh máy móc.",
					en: "MER's HR and payroll module aggregates performance indicators into the pay period under rules you configure, with a manager review step before finalising to avoid blind automation.",
				},
			},
			{
				question: {
					vi: "Nhân viên làm việc từ xa thì đánh giá thế nào?",
					en: "How are remote employees evaluated?",
				},
				answer: {
					vi: "Chính dữ liệu kết quả giúp việc từ xa công bằng: mục tiêu, tiến độ và bàn giao đều nằm trong hệ thống, không phụ thuộc việc ai ngồi ở văn phòng lâu hơn.",
					en: "Outcome data is exactly what makes remote work fair: goals, progress and handovers all live in the system, independent of who sits in the office longest.",
				},
			},
		],
	},
	{
		slug: "okr-gan-voi-viec-hang-ngay-va-dao-tao-nguoi-moi",
		categorySlug: "hieu-suat-nhan-vien",
		title: {
			vi: "OKR treo trên tường, việc hằng ngày một nẻo: gắn mục tiêu vào vận hành và đào tạo người mới",
			en: "OKRs on the wall, daily work elsewhere: tying goals to operations and new-hire training",
		},
		excerpt: {
			vi: "Mục tiêu quý chỉ có ý nghĩa khi mỗi công việc hằng ngày biết mình đang đóng góp vào đâu, và nhân viên mới nhìn thấy con đường đó ngay từ tuần đầu tiên.",
			en: "Quarterly goals only matter when every daily task knows what it contributes to, and new hires can see that path from their first week.",
		},
		date: "2026-12-03",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-staff-training.svg",
		imageAlt: {
			vi: "Đào tạo nhân viên mới gắn với mục tiêu và quy trình vận hành thật",
			en: "Training new employees around real goals and operating processes",
		},
		tags: ["nhan-su-phan-quyen", "bao-cao", "bao-hanh-ho-tro"],
		moduleSlugs: ["strategy-okr", "projects-tasks", "hrm-payroll"],
		industrySlugs: ["nen-tang-tuy-bien", "ban-le-erp", "fnb-dich-vu"],
		pain: {
			vi: "Đầu quý, ban điều hành công bố mục tiêu tăng trưởng đầy khí thế. Ba tháng sau tổng kết, không ai giải thích được đội mình đã đóng góp gì, vì công việc hằng ngày vẫn giao qua chat, ưu tiên thay đổi theo cảm hứng và tiến độ nằm trong đầu từng người. Nhân viên mới vào càng lạc lõng: không biết việc nào quan trọng, học quy trình bằng cách hỏi người bên cạnh, sai rồi mới được sửa.",
			en: "At the quarter's start, leadership announces ambitious growth goals. Three months later, nobody can explain what their team contributed, because daily work is still assigned over chat, priorities shift on impulse and progress lives in people's heads. New hires feel it most: they do not know which work matters, learn processes by asking neighbours, and get corrected only after mistakes.",
		},
		rootCause: {
			vi: "Mục tiêu, công việc và đào tạo đang sống ở ba nơi khác nhau: OKR trong slide trình chiếu, công việc trong chat và trí nhớ, đào tạo trong kinh nghiệm truyền miệng. Khi ba lớp này không nối nhau, mục tiêu không điều hướng được việc hằng ngày, và người mới không có bản đồ để đi từ ngày đầu đến khi làm việc độc lập.",
			en: "Goals, work and training live in three different places: OKRs in presentation slides, work in chat and memory, training in word-of-mouth experience. When these layers are disconnected, goals cannot steer daily work, and new hires have no map from day one to working independently.",
		},
		trend: {
			vi: "Doanh nghiệp trưởng thành vận hành một chuỗi liên tục: mục tiêu công ty tách xuống mục tiêu đội và cá nhân, mỗi công việc gắn với kết quả then chốt mà nó phục vụ, tiến độ tự cập nhật từ dữ liệu vận hành. Đào tạo người mới cũng đi theo chuỗi đó: lộ trình học việc gắn với quy trình thật trên hệ thống, có người hướng dẫn và mốc kiểm tra rõ ràng.",
			en: "Mature businesses run one continuous chain: company goals cascade to team and individual goals, every task links to the key result it serves, and progress updates itself from operational data. New-hire training follows the same chain: an onboarding path tied to real processes in the system, with a mentor and clear checkpoints.",
		},
		solution: {
			vi: "Module chiến lược và OKR của MER quản lý mục tiêu nhiều cấp và nối trực tiếp với module công việc – dự án: mỗi nhiệm vụ biết mình thuộc kết quả then chốt nào, tiến độ mục tiêu đọc từ công việc và số liệu vận hành thật thay vì báo cáo cảm tính cuối kỳ. Hồ sơ nhân sự theo dõi lộ trình đào tạo người mới, kỹ năng đã đạt và người hướng dẫn, để quản lý biết ai sẵn sàng nhận việc độc lập. Vì tất cả nằm trên cùng lõi CORE với bán hàng, kho và tài chính, mục tiêu kinh doanh và vận hành hằng ngày cuối cùng cũng nói cùng một ngôn ngữ số liệu.",
			en: "MER's strategy-and-OKR module manages multi-level goals and connects directly to projects and tasks: every assignment knows which key result it belongs to, and goal progress reads from real work and operational figures instead of gut-feel period-end reports. HR records track each new hire's training path, skills achieved and mentor, so managers know who is ready for independent work. With everything on the same CORE as sales, inventory and finance, business goals and daily operations finally speak the same language of numbers.",
		},
		benefits: {
			vi: [
				"Mỗi công việc hằng ngày gắn rõ với mục tiêu mà nó đóng góp",
				"Tiến độ OKR cập nhật từ dữ liệu thật, không chờ tổng kết cuối kỳ",
				"Nhân viên mới có lộ trình đào tạo, người hướng dẫn và mốc kiểm tra",
				"Quản lý thấy đội nào đang lệch mục tiêu để hỗ trợ kịp thời",
			],
			en: [
				"Every daily task links clearly to the goal it contributes to",
				"OKR progress updates from real data, not period-end summaries",
				"New hires get a training path, a mentor and clear checkpoints",
				"Managers see which teams drift from goals and support them in time",
			],
		},
		cheapTrap: {
			vi: "Chạy theo xu hướng quản trị bằng một ứng dụng OKR rời rạc, tách khỏi hệ thống vận hành, thường kết thúc bằng thêm một nơi phải nhập liệu và cập nhật tay. Sau vài quý hào hứng, dữ liệu mục tiêu chết dần vì không ai nuôi nó. Mục tiêu chỉ sống khi nó đọc dữ liệu từ chính công việc hằng ngày, không phải từ thiện chí cập nhật của nhân viên.",
			en: "Chasing management trends with a standalone OKR app, detached from the operations system, usually ends with one more place demanding manual updates. After a few enthusiastic quarters, goal data dies because nobody feeds it. Goals only stay alive when they read data from daily work itself, not from employees' goodwill in updating them.",
		},
		checklist: {
			vi: [
				"Tách mục tiêu công ty xuống đội và cá nhân với kết quả đo được",
				"Gắn mỗi công việc quan trọng với kết quả then chốt tương ứng",
				"Xem tiến độ mục tiêu hằng tuần bằng dữ liệu hệ thống thật",
				"Xây lộ trình đào tạo người mới theo quy trình vận hành thật",
				"Chỉ định người hướng dẫn và mốc đánh giá cho từng nhân viên mới",
			],
			en: [
				"Cascade company goals to teams and individuals with measurable results",
				"Link every important task to its corresponding key result",
				"Review goal progress weekly using real system data",
				"Build new-hire training paths around real operating processes",
				"Assign a mentor and evaluation checkpoints for each new employee",
			],
		},
		faq: [
			{
				question: {
					vi: "Doanh nghiệp nhỏ có cần OKR không hay quá hình thức?",
					en: "Do small businesses need OKRs, or is that overkill?",
				},
				answer: {
					vi: "Quy mô nhỏ càng cần ít mục tiêu nhưng rõ: vài kết quả then chốt gắn thẳng vào công việc hằng ngày trên MER là đủ, không cần bộ máy báo cáo cồng kềnh như tập đoàn lớn.",
					en: "Small businesses need fewer but clearer goals: a handful of key results linked straight to daily work on MER is enough, without a large corporation's reporting machinery.",
				},
			},
			{
				question: {
					vi: "Đào tạo người mới trên hệ thống có thay được người hướng dẫn không?",
					en: "Does system-based training replace a human mentor?",
				},
				answer: {
					vi: "Không thay thế mà hỗ trợ: hệ thống giữ lộ trình, tài liệu quy trình và mốc kiểm tra, còn người hướng dẫn tập trung vào phần kinh nghiệm thực tế. MER cũng đào tạo đội của bạn khi bàn giao và bảo trì dài hạn sau đó.",
					en: "It supports rather than replaces: the system holds the path, process documents and checkpoints, while mentors focus on practical experience. MER also trains your team at handover and maintains the system long-term afterwards.",
				},
			},
			{
				question: {
					vi: "Mục tiêu thay đổi giữa kỳ thì dữ liệu cũ xử lý sao?",
					en: "What happens to old data when goals change mid-period?",
				},
				answer: {
					vi: "Mục tiêu được điều chỉnh có ghi vết lý do và thời điểm, công việc đã làm vẫn gắn với kết quả then chốt gốc để tổng kết công bằng, thay vì xóa sạch làm lại.",
					en: "Goal changes are recorded with reason and timestamp, and completed work stays linked to the original key result for a fair review, instead of being wiped and restarted.",
				},
			},
		],
	},
];
