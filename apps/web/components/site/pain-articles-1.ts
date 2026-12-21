import type { PainArticle, PainCategory } from "./pain-types";

export const PAIN_CATEGORIES_1: PainCategory[] = [
	{
		slug: "giai-quyet-noi-lo-khach-hang",
		name: { vi: "Giải quyết nỗi lo khách hàng", en: "Solving customer worries" },
		description: {
			vi: "Mất khách vì trả lời chậm, dữ liệu khách nằm rải rác trong Excel và Zalo, nhân viên nghỉ việc mang theo lịch sử chăm sóc, website rẻ phải làm lại nhiều lần — chuyên mục này gọi đúng từng nỗi lo của chủ doanh nghiệp và chỉ ra cách MER Platform xử lý tận gốc bằng CRM, dữ liệu tập trung và một nền tảng code tay bền vững, thay vì vá víu ngắn hạn.",
			en: "Losing customers to slow replies, customer data scattered across Excel and Zalo, staff departures taking care history with them, cheap websites rebuilt again and again — this category names each worry business owners actually carry and shows how MER Platform fixes it at the root with CRM, centralised data and a durable hand-coded platform instead of short-term patchwork.",
		},
		image: "/images/mer-wide-pain-crm-care.svg",
		imageAlt: {
			vi: "Đội chăm sóc khách hàng theo dõi hồ sơ khách tập trung trên một màn hình CRM",
			en: "A customer care team following centralised customer profiles on one CRM screen",
		},
	},
	{
		slug: "xu-huong-2026-2027",
		name: { vi: "Xu hướng 2026–2027 và những năm sau", en: "Trends for 2026–2027 and beyond" },
		description: {
			vi: "AI hỗ trợ vận hành, dashboard thời gian thực, tự động hóa, bán hàng đa kênh và cách người dùng tìm kiếm thông tin đang thay đổi — nhưng xu hướng chỉ có giá trị khi đứng trên nền dữ liệu và kỹ thuật vững. Chuyên mục này phân tích xu hướng CRM, ERP, omnichannel và SEO 2026–2027 theo hướng bền: chọn đúng thứ doanh nghiệp cần, tránh chạy theo trào lưu rồi trả giá dài hạn.",
			en: "AI-assisted operations, real-time dashboards, automation, multichannel selling and changing search behaviour — but a trend only pays off when it stands on solid data and engineering. This category analyses CRM, ERP, omnichannel and SEO trends for 2026–2027 the durable way: adopt what the business truly needs and avoid chasing hype that costs more in the long run.",
		},
		image: "/images/mer-wide-pain-ai-ops.svg",
		imageAlt: {
			vi: "Dashboard vận hành có AI hỗ trợ, biểu đồ và cảnh báo cập nhật theo thời gian thực",
			en: "An AI-assisted operations dashboard with charts and alerts updating in real time",
		},
	},
	{
		slug: "crm-erp-doanh-nghiep",
		name: { vi: "CRM & ERP cho doanh nghiệp", en: "CRM & ERP for businesses" },
		description: {
			vi: "CRM là gì, khi nào doanh nghiệp thật sự cần CRM, ERP cho doanh nghiệp vừa triển khai thế nào để không quá sức, và vì sao CRM + ERP trên một lõi dữ liệu thắng các phần mềm rời rạc — chuyên mục này giải thích thẳng, dễ hiểu, gắn với module thật của MER Platform để chủ doanh nghiệp ra quyết định đầu tư đúng ngay từ đầu.",
			en: "What CRM is, when a business truly needs it, how mid-sized companies should roll out ERP without overreaching, and why CRM + ERP on one data core beats disconnected software — this category explains it plainly, tied to real MER Platform modules, so owners can make the right investment decision from the start.",
		},
		image: "/images/mer-wide-pain-erp-command.svg",
		imageAlt: {
			vi: "Trung tâm điều hành ERP hiển thị bán hàng, kho và tài chính trên cùng một hệ thống",
			en: "An ERP command centre showing sales, inventory and finance in one system",
		},
	},
];

export const PAIN_ARTICLES_1: PainArticle[] = [
	{
		slug: "mat-khach-vi-tra-loi-cham-du-lieu-khach-rai-rac",
		categorySlug: "giai-quyet-noi-lo-khach-hang",
		title: {
			vi: "Mất khách vì trả lời chậm: khi dữ liệu khách nằm rải rác trong Excel và Zalo",
			en: "Losing customers to slow replies: when customer data is scattered across Excel and Zalo",
		},
		excerpt: {
			vi: "Khách hỏi một câu đơn giản mà nhân viên phải lục ba file Excel, hai đoạn chat mới dám trả lời. Chậm không phải lỗi nhân viên — dữ liệu khách chưa có nhà chung.",
			en: "A customer asks a simple question and staff must dig through three Excel files and two chat threads before daring to answer. That slowness is not the staff's fault — it is a sign customer data has no single home yet.",
		},
		date: "2026-12-11",
		updatedDate: "2026-12-12",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-slow-reply.svg",
		imageAlt: {
			vi: "Hình fanpage MER: mất khách không phải vì giá cao mà vì trả lời chậm, dữ liệu khách rải rác nhiều kênh",
			en: "MER fanpage artwork: customers are lost not to high prices but to slow replies and scattered data",
		},
		tags: ["tra-loi-cham", "du-lieu-khach-hang", "crm", "cham-soc-khach-hang", "excel-zalo"],
		moduleSlugs: ["customer-crm", "omnichannel", "notifications", "marketing-automation"],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "my-pham-lam-dep"],
		pain: {
			vi: "Khách nhắn hỏi đơn của mình đến đâu, còn bảo hành không, lần trước mua mã nào — và chờ. Nhân viên mở file Excel đơn hàng, kéo tìm trong lịch sử Zalo của đồng nghiệp, hỏi lại kho, rồi mới trả lời được một câu đáng lẽ chỉ mất vài giây. Trong lúc chờ, khách đã nhắn cho một nơi khác. Đau hơn là những khách không hề phàn nàn: họ chỉ lặng lẽ không quay lại, và chủ doanh nghiệp không biết mình đã mất họ ở khoảnh khắc nào.",
			en: "A customer asks where their order is, whether the warranty still applies, which model they bought last time — and waits. Staff open the orders spreadsheet, scroll through a colleague's Zalo history, check with the warehouse, and only then answer a question that should take seconds. While waiting, the customer has already messaged somewhere else. Worse are the customers who never complain: they simply do not come back, and the owner never learns the exact moment they were lost.",
		},
		rootCause: {
			vi: "Gốc rễ không nằm ở thái độ phục vụ mà ở chỗ dữ liệu khách không có một nguồn sự thật duy nhất. Số điện thoại nằm trong điện thoại nhân viên, lịch sử mua nằm trong file Excel của kế toán, nội dung tư vấn nằm trong Zalo cá nhân, còn trạng thái đơn nằm ở một phần mềm khác. Mỗi lần trả lời là một lần ghép nối thủ công giữa các mảnh rời, nên càng đông khách, đội ngũ càng chậm — và thông tin càng dễ sai, trùng hoặc thất lạc.",
			en: "The root cause is not service attitude; it is that customer data has no single source of truth. Phone numbers live on staff phones, purchase history sits in accounting's spreadsheet, consultation notes are buried in personal Zalo accounts, and order status lives in yet another tool. Every reply becomes manual stitching between fragments, so the busier it gets, the slower the team becomes — and the easier it is for information to be wrong, duplicated or lost.",
		},
		trend: {
			vi: "Kỳ vọng của khách về tốc độ phản hồi chỉ tăng lên: họ quen với việc nhắn là có người trả lời kèm đúng ngữ cảnh, không phải kể lại từ đầu mỗi lần. Doanh nghiệp bền vững trong những năm tới không phải nơi có nhiều kênh nhất, mà là nơi mọi kênh đổ về một hồ sơ khách duy nhất, để ai trực ca cũng trả lời nhanh và nhất quán. Đó là hướng đi dài hạn, không phải mẹo chăm sóc theo mùa.",
			en: "Customer expectations for response speed only rise: people are used to messaging and getting an answer with full context, without retelling their story each time. The businesses that last in the coming years will not be those with the most channels, but those where every channel flows into one customer profile, so whoever is on shift answers quickly and consistently. That is a long-term direction, not a seasonal service trick.",
		},
		solution: {
			vi: "MER Platform gom khách về một lõi dữ liệu: module customer-crm giữ hồ sơ, lịch sử mua, ghi chú chăm sóc và phân loại khách; omnichannel đưa các kênh bán và nhắn tin về cùng một hàng đợi xử lý; notifications nhắc việc chăm sóc đúng hẹn; marketing-automation gửi tin đúng người, đúng thời điểm thay vì nhắn tay từng khách. Tất cả chạy trên CORE chung của MER, frontend riêng theo Figma nếu doanh nghiệp cần mặt tiền thương hiệu, và đội Design/Dev/QA bảo trì dài hạn sau bàn giao.",
			en: "MER Platform brings customers into one data core: the customer-crm module holds profiles, purchase history, care notes and segmentation; omnichannel routes sales and messaging channels into one handling queue; notifications remind staff of care tasks on time; and marketing-automation sends the right message to the right person instead of manual one-by-one texting. Everything runs on MER's shared CORE, with a bespoke Figma frontend when the brand needs its own storefront, maintained long-term by the Design/Dev/QA team after handover.",
		},
		benefits: {
			vi: [
				"Ai trực ca cũng mở được hồ sơ khách đầy đủ trong vài giây, không phụ thuộc người giữ file",
				"Khách không phải kể lại lịch sử mỗi lần liên hệ, trải nghiệm liền mạch qua mọi kênh",
				"Việc chăm sóc, nhắc hẹn, bảo hành được hệ thống nhắc thay vì nhớ bằng đầu",
				"Chủ doanh nghiệp nhìn thấy toàn cảnh khách hàng để quyết định, thay vì hỏi từng nhân viên",
			],
			en: [
				"Whoever is on shift opens the full customer profile in seconds, with no dependence on who holds the file",
				"Customers never retell their history, and the experience stays consistent across channels",
				"Care tasks, reminders and warranty follow-ups are prompted by the system, not memory",
				"The owner sees the whole customer picture to decide, instead of asking each staff member",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ ở đây là thêm một file Excel “chuẩn hơn”, một nhóm chat “quy củ hơn” hay một công cụ nhắn tin giá rẻ không nối được với dữ liệu đơn hàng. Nó rẻ hôm nay nhưng giữ nguyên bệnh cũ: dữ liệu vẫn rời, người vẫn phải ghép nối bằng tay, và khi lượng khách tăng, doanh nghiệp lại trả giá bằng chính những khách đã mất. Ham rẻ ở khâu dữ liệu là khoản tiết kiệm đắt nhất.",
			en: "The cheap trap here is one more “better” spreadsheet, one more “tidier” chat group, or a low-cost messaging tool that cannot connect to order data. It is cheap today but keeps the same disease: data stays fragmented, people still stitch it together by hand, and when customer volume grows, the business pays with the very customers it loses. Saving money on the data layer is the most expensive saving of all.",
		},
		checklist: {
			vi: [
				"Liệt kê mọi nơi đang giữ dữ liệu khách: file, điện thoại, chat, phần mềm bán hàng",
				"Chốt một hồ sơ khách duy nhất làm nguồn sự thật, các kênh còn lại chỉ là cửa vào",
				"Quy định trường thông tin bắt buộc khi tạo khách mới để dữ liệu không rỗng, không trùng",
				"Đặt quy tắc phân công và thời gian phản hồi cho từng kênh, có nhắc việc tự động",
				"Đào tạo đội ngũ ghi chú chăm sóc ngay trong hồ sơ khách, không ghi ở nơi riêng",
			],
			en: [
				"List every place customer data currently lives: files, phones, chats, sales software",
				"Declare one customer profile as the source of truth; other channels are only entry points",
				"Define mandatory fields for new customers so records are never empty or duplicated",
				"Set assignment and response-time rules per channel, backed by automatic reminders",
				"Train the team to log care notes inside the customer profile, nowhere else",
			],
		},
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: mất khách không phải vì giá cao, mà vì trả lời chậm",
				en: "From the MER fanpage: lost to slow replies, not high prices",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform vẽ đúng cảnh quen thuộc: khách nhắn Zalo một nhân viên, gọi điện một số khác, đặt hàng trên website, hỏi lại trên fanpage — mỗi nơi một mảnh thông tin, không ai nắm toàn bộ lịch sử khách hàng. Khách phải nhắc lại từ đầu, chờ đợi lâu, rồi lặng lẽ mua của đối thủ.",
					en: "The original MER Platform fanpage post paints the familiar scene: the customer messages one staff member on Zalo, calls another number, orders on the website, asks again on the fanpage — a fragment of information in each place, nobody holding the full customer history. The customer repeats everything, waits, then quietly buys from a competitor.",
				},
				{
					vi: "CRM đúng nghĩa là mọi tương tác của khách nằm trên một hồ sơ duy nhất: đã hỏi gì, đã mua gì, đang chờ gì, ai đang phụ trách. MER Platform giúp doanh nghiệp chăm khách nhanh hơn, không bỏ sót khách và bán lại hiệu quả hơn. Nhắn Zalo 093.878.8091 để team MER tư vấn.",
					en: "True CRM means every customer interaction lives on one profile: what they asked, what they bought, what they await, who owns them. MER Platform helps businesses care for customers faster, miss nobody and sell again more effectively. Message Zalo 093.878.8091 for advice from the MER team.",
				},
			],
			bullets: {
				vi: [
					"Khách nhắn Zalo một nhân viên, gọi điện một số khác",
					"Đặt hàng trên website, hỏi lại trên fanpage",
					"Mỗi nơi một mảnh thông tin, không ai nắm toàn bộ lịch sử",
					"Khách phải nhắc lại từ đầu, chờ lâu rồi mua của đối thủ",
				],
				en: [
					"The customer messages one person on Zalo, calls another number",
					"Orders on the website, asks again on the fanpage",
					"A fragment of information in each place, no full history anywhere",
					"The customer repeats everything, waits, then buys elsewhere",
				],
			},
		},
		faq: [
			{
				question: {
					vi: "Doanh nghiệp nhỏ, khách chưa nhiều, có cần CRM ngay không?",
					en: "We are small with few customers — do we need CRM right away?",
				},
				answer: {
					vi: "Càng ít khách càng dễ đưa dữ liệu về một mối, vì chưa phải dọn một núi file cũ. Bắt đầu sớm với hồ sơ khách chuẩn giúp đội ngũ hình thành thói quen ghi chép đúng ngay từ đầu, thay vì đợi đến khi rối mới sửa.",
					en: "Fewer customers makes centralising data easier, because there is no mountain of old files to clean up. Starting early with proper customer profiles builds good recording habits from day one, instead of fixing a mess later.",
				},
			},
			{
				question: {
					vi: "Dữ liệu đang nằm trong Excel và Zalo thì chuyển vào MER thế nào?",
					en: "Our data sits in Excel and Zalo — how does it move into MER?",
				},
				answer: {
					vi: "Đội MER rà soát, làm sạch và nhập dữ liệu khách, đơn hàng lịch sử vào hệ thống theo đợt, đối chiếu trước khi vận hành chính thức. Phần nội dung chat quan trọng được tóm tắt thành ghi chú chăm sóc trong hồ sơ khách, không để mất ngữ cảnh.",
					en: "The MER team reviews, cleans and imports customer data and order history in batches, reconciling everything before go-live. Important chat context is summarised into care notes inside each customer profile so nothing meaningful is lost.",
				},
			},
			{
				question: {
					vi: "Nhân viên quen nhắn Zalo cá nhân, có ép chuyển kênh được không?",
					en: "Staff are used to personal Zalo — can they really switch channels?",
				},
				answer: {
					vi: "Không cần cấm đoán cực đoan; điều cần là mọi trao đổi quan trọng đều được ghi về hồ sơ khách và các kênh chính thức đổ về một hàng đợi chung. Khi hệ thống giúp họ trả lời nhanh hơn và đỡ bị khách dí ngoài giờ, đội ngũ tự thấy lợi ích.",
					en: "No extreme bans are needed; what matters is that important exchanges are logged back to the customer profile and official channels flow into one queue. When the system helps staff reply faster and shields them from after-hours chasing, the team sees the benefit themselves.",
				},
			},
		],
	},
	{
		slug: "nhan-vien-nghi-viec-mat-du-lieu-khach-lich-su-cham-soc",
		categorySlug: "giai-quyet-noi-lo-khach-hang",
		title: {
			vi: "Nhân viên nghỉ việc, dữ liệu khách và lịch sử chăm sóc cũng đi theo?",
			en: "When staff leave, do customer data and care history leave with them?",
		},
		excerpt: {
			vi: "Một nhân viên kinh doanh giỏi nghỉ việc và mang theo trong đầu — cùng trong điện thoại — toàn bộ quan hệ khách hàng. Doanh nghiệp còn lại gì ngoài vài file Excel không ai hiểu?",
			en: "A good salesperson resigns and takes in their head — and on their phone — the entire customer relationship. What is left for the business besides a few spreadsheets nobody understands?",
		},
		date: "2026-12-10",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-data-security.svg",
		imageAlt: {
			vi: "Bàn giao công việc và đào tạo nhân viên mới trên hệ thống dữ liệu khách chung",
			en: "Work handover and new-staff training on a shared customer data system",
		},
		tags: ["nhan-vien-nghi-viec", "ban-giao", "du-lieu-khach-hang", "crm", "phan-quyen"],
		moduleSlugs: ["customer-crm", "executive-workspace", "reporting-alerts"],
		industrySlugs: ["ban-le-erp", "fnb-dich-vu", "salon-spa"],
		pain: {
			vi: "Nhân viên phụ trách nhóm khách quan trọng nhất xin nghỉ. Tuần sau, khách gọi đến hỏi tiếp câu chuyện đang dở và không ai trong công ty biết đã hứa gì, báo giá nào, chăm sóc đến đâu. Số điện thoại khách nằm trong máy cá nhân của người đã nghỉ, ghi chú nằm trong sổ tay, còn file Excel bàn giao chỉ có tên và số tiền. Doanh nghiệp không chỉ mất một nhân sự — mất luôn trí nhớ về khách hàng mà mình đã tốn nhiều năm gây dựng.",
			en: "The staff member handling your most important customers resigns. The next week, a customer calls to continue an unfinished conversation and nobody knows what was promised, which quote was sent, or where care left off. Customer numbers live on the departed employee's personal phone, notes sit in a notebook, and the handover spreadsheet holds only names and amounts. The business has not just lost a person — it has lost its memory of customers built over years.",
		},
		rootCause: {
			vi: "Nguyên nhân là quan hệ khách hàng đang được “sở hữu” bởi cá nhân thay vì thuộc về hệ thống của doanh nghiệp. Khi không có hồ sơ khách tập trung, không có lịch sử tương tác bắt buộc ghi lại, không phân quyền theo vai trò, thì kiến thức về khách chỉ tồn tại trong đầu và thiết bị của từng người. Doanh nghiệp tưởng mình có tệp khách, nhưng thực ra chỉ đang mượn tệp khách của nhân viên.",
			en: "The cause is that customer relationships are “owned” by individuals instead of belonging to the company's system. Without centralised customer profiles, mandatory interaction logging and role-based permissions, knowledge about customers exists only in each person's head and devices. The business thinks it owns a customer base, but in reality it is only borrowing its employees'.",
		},
		trend: {
			vi: "Biến động nhân sự là chuyện bình thường của mọi doanh nghiệp, và khách hàng ngày càng kỳ vọng được phục vụ liên tục bất kể ai phụ trách. Xu hướng bền vững là biến chăm sóc khách thành quy trình của hệ thống: hồ sơ, lịch sử, nhắc việc và phân quyền rõ ràng, để người mới vào tiếp nối được ngay và người ra đi không mang theo tài sản của công ty. Đây là nền tảng quản trị, không phải thủ thuật giữ người.",
			en: "Staff turnover is normal for every business, and customers increasingly expect continuous service no matter who serves them. The durable trend is turning customer care into a system process: clear profiles, history, reminders and permissions, so newcomers pick up instantly and leavers cannot take company assets with them. This is a management foundation, not a retention trick.",
		},
		solution: {
			vi: "Trên MER Platform, module customer-crm giữ toàn bộ hồ sơ, lịch sử mua, ghi chú và trạng thái chăm sóc của từng khách trong lõi dữ liệu chung; phân quyền theo vai trò quyết định ai xem được gì, ai xuất được dữ liệu; executive-workspace cho chủ doanh nghiệp nhìn tổng quan tình hình khách và đội ngũ; reporting-alerts cảnh báo khách lâu chưa được chăm sóc hoặc việc bàn giao còn dang dở. Nhân viên thay đổi, nhưng trí nhớ khách hàng ở lại với doanh nghiệp.",
			en: "On MER Platform, the customer-crm module keeps every profile, purchase history, note and care status in the shared data core; role-based permissions decide who can view or export what; executive-workspace gives the owner an overview of customers and team; and reporting-alerts flags customers left unattended or handovers still unfinished. People change, but the customer memory stays with the business.",
		},
		benefits: {
			vi: [
				"Nhân viên mới mở hồ sơ là biết ngay khách là ai, đã mua gì, đang chờ điều gì",
				"Bàn giao trở thành chuyển quyền phụ trách trong hệ thống, không còn phụ thuộc file cá nhân",
				"Phân quyền và nhật ký thao tác giúp dữ liệu khách không bị mang đi lặng lẽ",
				"Chủ doanh nghiệp chủ động phát hiện khách bị bỏ quên thay vì chờ khách phàn nàn",
			],
			en: [
				"New staff open a profile and immediately know who the customer is, what they bought and what they await",
				"Handover becomes reassigning ownership in the system, not chasing personal files",
				"Permissions and activity logs stop customer data from quietly walking away",
				"The owner proactively spots neglected customers instead of waiting for complaints",
			],
		},
		cheapTrap: {
			vi: "Cách vá rẻ tiền thường thấy là bắt nhân viên nộp file Excel mỗi tuần hoặc dùng chung một tài khoản nhắn tin. File nộp lên không ai kiểm chứng, tài khoản dùng chung không biết ai đã hứa gì với khách, và khi sự cố xảy ra vẫn không truy được trách nhiệm. Tiết kiệm một hệ thống quản trị đúng nghĩa để rồi mất tệp khách khi một người nghỉ việc là phép tính lỗ nhất.",
			en: "The common cheap patch is forcing staff to submit a spreadsheet every week or sharing one messaging account. Submitted files are never verified, a shared account hides who promised what, and when something goes wrong nobody can be held accountable. Saving on a proper management system only to lose the customer base when one person resigns is the worst trade of all.",
		},
		checklist: {
			vi: [
				"Đưa toàn bộ khách về hồ sơ tập trung, mỗi khách có người phụ trách rõ ràng trong hệ thống",
				"Quy định mọi hứa hẹn, báo giá, ghi chú chăm sóc phải ghi vào hồ sơ khách trong ngày",
				"Phân quyền theo vai trò: ai xem, ai sửa, ai xuất dữ liệu — và có nhật ký thao tác",
				"Khi nhân viên nghỉ, chuyển quyền phụ trách và rà soát việc dang dở ngay trong hệ thống",
				"Định kỳ kiểm tra khách lâu chưa tương tác và phân công chăm sóc lại",
			],
			en: [
				"Move all customers into central profiles, each with a clearly assigned owner in the system",
				"Require every promise, quote and care note to be logged in the profile the same day",
				"Set role-based permissions for viewing, editing and exporting, with an activity log",
				"When someone leaves, reassign ownership and review open items directly in the system",
				"Regularly review customers with no recent interaction and reassign care",
			],
		},
		faq: [
			{
				question: {
					vi: "Làm sao biết nhân viên có ghi chép đầy đủ vào hệ thống không?",
					en: "How do we know staff actually log everything into the system?",
				},
				answer: {
					vi: "Hệ thống ghi lại lịch sử tương tác, việc chăm sóc và thời điểm cập nhật theo từng hồ sơ, nên quản lý nhìn thấy khách nào đang bị bỏ trống thông tin. Khi ghi chép là một phần của quy trình bán hàng và chăm sóc, thiếu ghi chép sẽ lộ ra ngay trong báo cáo.",
					en: "The system records interaction history, care tasks and update times per profile, so managers can see which customers lack information. When logging is part of the sales and care process, missing records show up immediately in reports.",
				},
			},
			{
				question: {
					vi: "Phân quyền chặt có làm nhân viên khó làm việc không?",
					en: "Will strict permissions make staff work harder?",
				},
				answer: {
					vi: "Phân quyền đúng là mỗi người thấy đủ phần việc của mình và không thấy phần không liên quan. Nhân viên vẫn tra cứu, chăm sóc khách của mình nhanh như thường; chỉ những thao tác nhạy cảm như xuất toàn bộ dữ liệu mới bị giới hạn.",
					en: "Done right, permissions mean each person sees everything their job needs and nothing irrelevant. Staff still look up and care for their customers as fast as before; only sensitive actions like exporting the whole database are restricted.",
				},
			},
			{
				question: {
					vi: "Khách quen chỉ tin một nhân viên cụ thể thì xử lý sao?",
					en: "What if loyal customers only trust one specific staff member?",
				},
				answer: {
					vi: "Niềm tin cá nhân vẫn quý, nhưng hồ sơ đầy đủ giúp người thay thế không làm khách phải kể lại từ đầu và giữ đúng mọi cam kết trước đó. Doanh nghiệp cũng nên cho khách thấy cả đội ngũ cùng chăm sóc, để quan hệ thuộc về thương hiệu chứ không chỉ một cá nhân.",
					en: "Personal trust still matters, but a complete profile lets the replacement honour every prior commitment without making the customer start over. The business should also show customers that a whole team cares for them, so the relationship belongs to the brand, not one individual.",
				},
			},
		],
	},
	{
		slug: "website-re-lam-lai-nhieu-lan-ton-hon-dau-tu-dung-tu-dau",
		categorySlug: "giai-quyet-noi-lo-khach-hang",
		title: {
			vi: "Website rẻ làm lại nhiều lần: cái giá thật của việc ham rẻ ban đầu",
			en: "Cheap websites rebuilt again and again: the real price of saving at the start",
		},
		excerpt: {
			vi: "Website giá rẻ: một năm sau sửa không được, hai năm sau làm lại từ đầu. Cộng các lần “rẻ” lại, doanh nghiệp trả nhiều hơn đầu tư đúng mà vẫn không có nền tảng.",
			en: "A cheap website that cannot be fixed a year later and must be rebuilt from scratch in two. Add those “cheap” rounds together and the business has paid more than one proper investment — without owning a platform to grow on.",
		},
		date: "2026-12-09",
		updatedDate: "2026-12-12",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-cheap-trap.svg",
		imageAlt: {
			vi: "Hình fanpage MER: website rẻ nhất thường là website đắt nhất khi phải làm lại nhiều lần",
			en: "MER fanpage artwork: the cheapest website is usually the most expensive when rebuilt again and again",
		},
		tags: ["website-gia-re", "lam-lai-website", "dau-tu-dung", "nen-tang-ben-vung", "bao-tri-dai-han"],
		moduleSlugs: ["site-builder", "website-packs", "platform-core", "customization-engine"],
		industrySlugs: ["nen-tang-tuy-bien", "thuong-mai-dien-tu", "bat-dong-san"],
		pain: {
			vi: "Kịch bản quen thuộc: website làm nhanh, giá mềm, giao diện nhìn tạm ổn. Rồi doanh nghiệp cần thêm bán hàng, thêm chi nhánh, thêm ngôn ngữ, sửa một chỗ thì vỡ chỗ khác; đơn vị làm cũ không còn hỗ trợ hoặc báo giá sửa gần bằng làm mới. Thế là đập đi xây lại, mất dữ liệu, mất thứ hạng tìm kiếm đã gây dựng, mất cả thời gian đội ngũ. Vòng lặp đó lặp lại vài lần trong đời một doanh nghiệp, và mỗi lần đều bắt đầu bằng câu “lần này làm cho rẻ thôi”.",
			en: "The familiar script: a fast, low-priced website that looks acceptable. Then the business needs e-commerce, another branch, another language; fixing one place breaks another; the original maker no longer supports it or quotes repairs near the price of a rebuild. So it is torn down and rebuilt, losing data, search rankings and team time. The loop repeats several times in a business's life, each time starting with “let's just keep it cheap this time”.",
		},
		rootCause: {
			vi: "Gốc rễ là website rẻ thường chỉ mua được phần nhìn thấy: giao diện. Phần không nhìn thấy — kiến trúc dữ liệu, backend, phân quyền, khả năng mở rộng, tài liệu và người chịu trách nhiệm bảo trì — bị cắt bỏ để hạ giá. Khi nghiệp vụ lớn lên, phần nền yếu đó không gánh nổi, và vì không ai nắm trọn mã nguồn, lựa chọn duy nhất còn lại là làm lại. Rẻ ở bề mặt luôn đắt ở nền móng.",
			en: "The root is that a cheap website usually buys only what is visible: the interface. The invisible parts — data architecture, backend, permissions, extensibility, documentation and someone accountable for maintenance — are cut to lower the price. When operations grow, that weak foundation cannot carry them, and because nobody fully owns the code, the only remaining option is a rebuild. Cheap on the surface is always expensive in the foundation.",
		},
		trend: {
			vi: "Website ngày nay không còn là tờ rơi trên mạng; nó là một phần của hệ vận hành: bán hàng, chăm sóc khách, nội dung, dữ liệu. Hướng bền vững là xây website trên một nền tảng có lõi dùng chung, module rõ ràng và khả năng tùy biến theo từng doanh nghiệp, để mỗi lần mở rộng là lắp thêm chứ không đập đi. Đầu tư đúng một lần, nâng cấp dần theo nhu cầu thật.",
			en: "A website today is no longer an online leaflet; it is part of the operating system: sales, customer care, content, data. The durable direction is building on a platform with a shared core, clear modules and per-business customisation, so every expansion adds on instead of tearing down. Invest properly once, then upgrade gradually as real needs appear.",
		},
		solution: {
			vi: "MER Platform dựng website theo công thức CORE bắt buộc + pack ngành + module chọn thêm + frontend riêng code tay theo Figma của từng khách. Module platform-core giữ nền chung, site-builder và website-packs lắp nhanh cấu trúc theo ngành, customization-engine tùy biến nghiệp vụ riêng mà không phá lõi. Đội Design/Dev/QA của MER đi cùng từ thiết kế đến vận hành và bảo trì dài hạn sau bàn giao, nên website lớn lên cùng doanh nghiệp thay vì bị thay thế.",
			en: "MER Platform builds websites with a clear formula: mandatory CORE + industry pack + optional modules + a hand-coded frontend from each client's Figma design. The platform-core module holds the shared foundation, site-builder and website-packs assemble industry structures quickly, and customization-engine adapts unique workflows without breaking the core. MER's Design/Dev/QA team stays from design through operations and long-term maintenance after handover, so the website grows with the business instead of being replaced.",
		},
		benefits: {
			vi: [
				"Mở rộng tính năng bằng cách lắp thêm module, không đập đi xây lại từ đầu",
				"Dữ liệu, nội dung và thứ hạng tìm kiếm được giữ nguyên qua các đợt nâng cấp",
				"Một đội chịu trách nhiệm trọn vẹn từ Figma, code tay đến bảo trì dài hạn",
				"Chi phí dàn theo nhu cầu thật từng giai đoạn thay vì trả lại từ đầu mỗi lần làm lại",
			],
			en: [
				"Expand features by adding modules, never tearing down and starting over",
				"Data, content and search rankings survive every upgrade wave",
				"One accountable team from Figma and hand-coding through long-term maintenance",
				"Spending follows real needs stage by stage instead of restarting from zero each rebuild",
			],
		},
		cheapTrap: {
			vi: "Bẫy nằm ở chỗ báo giá rẻ chỉ tính ngày ra mắt, không tính những năm sau đó: sửa lỗi, thêm tính năng, bảo mật, tốc độ khi dữ liệu lớn, và chi phí cơ hội khi website không theo kịp kinh doanh. Đừng ham rẻ hay chạy theo xu hướng giao diện ngắn hạn; hệ quả dài hạn là một hệ thống không ai dám chạm vào. Giá đúng cho một nền tảng dùng nhiều năm luôn rẻ hơn ba lần làm lại.",
			en: "The trap is that a cheap quote only prices launch day, not the years after: bug fixes, new features, security, speed as data grows, and the opportunity cost when the website cannot keep up with the business. Do not chase cheap prices or short-lived design trends; the long-term consequence is a system nobody dares to touch. The right price for a platform used for years is always cheaper than three rebuilds.",
		},
		checklist: {
			vi: [
				"Hỏi rõ website chạy trên nền tảng gì, ai nắm mã nguồn và tài liệu bàn giao gồm những gì",
				"Liệt kê nhu cầu 2–3 năm tới: bán hàng, chi nhánh, ngôn ngữ, tích hợp — nền có gánh nổi không",
				"Yêu cầu báo giá tách bạch phần nền tảng, phần tùy biến và phần bảo trì dài hạn",
				"Kiểm tra khả năng mở rộng bằng module thay vì sửa chắp vá vào mã cũ",
				"Chốt cam kết bảo trì, sao lưu và hỗ trợ sau bàn giao bằng văn bản rõ ràng",
			],
			en: [
				"Ask what platform the site runs on, who holds the source code and what handover documents include",
				"List needs for the next 2–3 years — sales, branches, languages, integrations — and whether the foundation carries them",
				"Require quotes that separate platform, customisation and long-term maintenance",
				"Check that expansion happens through modules, not patches into old code",
				"Put maintenance, backup and post-handover support commitments in clear writing",
			],
		},
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: website rẻ nhất thường là website đắt nhất",
				en: "From the MER fanpage: the cheapest website is usually the dearest",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform liệt kê cái giá thật của website giá rẻ: chậm, lỗi, khó sửa; không mở rộng được khi bán hàng tăng; phụ thuộc một người, người đó nghỉ là hệ thống đứng; bảo mật yếu, mất dữ liệu khách hàng; và cuối cùng làm lại từ đầu tốn gấp nhiều lần.",
					en: "The original MER Platform fanpage post lists the real price of a cheap website: slow, buggy, hard to fix; unable to scale as sales grow; dependent on one person whose departure stalls the system; weak security losing customer data; and finally a rebuild costing many times more.",
				},
				{
					vi: "Rẻ sai chỗ không tiết kiệm được tiền — nó chỉ dời chi phí sang tương lai, kèm theo rủi ro lớn hơn. MER Platform code tay theo Figma, Frontend/Backend rõ ràng, nền tảng mở rộng theo nhu cầu và bảo trì dài hạn. Nhắn Zalo 093.878.8091 hoặc xem bảng giá trên website này để đầu tư đúng ngay từ đầu.",
					en: "Saving in the wrong place saves nothing — it only moves the cost into the future with bigger risk attached. MER Platform hand-codes from Figma with a clear Frontend/Backend split, scales with demand and is maintained long-term. Message Zalo 093.878.8091 or see pricing on this website to invest right from the start.",
				},
			],
			bullets: {
				vi: [
					"Chậm, lỗi, khó sửa",
					"Không mở rộng được khi bán hàng tăng",
					"Phụ thuộc một người, người đó nghỉ là hệ thống đứng",
					"Bảo mật yếu, mất dữ liệu khách hàng",
					"Làm lại từ đầu tốn gấp nhiều lần",
				],
				en: [
					"Slow, buggy, hard to fix",
					"Cannot scale as sales grow",
					"Dependent on one person; they leave and the system stalls",
					"Weak security, lost customer data",
					"Rebuilding from scratch costs many times more",
				],
			},
		},
		faq: [
			{
				question: {
					vi: "Ngân sách đang eo hẹp, có cách nào bắt đầu đúng mà không quá tay?",
					en: "Our budget is tight — can we start right without overspending?",
				},
				answer: {
					vi: "Có: bắt đầu với CORE và pack ngành phù hợp, chỉ bật module cần ngay, frontend theo Figma ở mức vừa đủ cho giai đoạn đầu. Nền đúng ngay từ đầu giúp các đợt mở rộng sau là lắp thêm, không phải làm lại.",
					en: "Yes: start with the CORE and the right industry pack, enable only the modules needed now, and keep the Figma frontend scoped to the first stage. A correct foundation makes later expansion an addition, not a rebuild.",
				},
			},
			{
				question: {
					vi: "Website cũ đang chạy, chuyển sang MER có mất dữ liệu và SEO không?",
					en: "Our old website is live — will moving to MER lose data and SEO?",
				},
				answer: {
					vi: "Đội MER kiểm kê nội dung, dữ liệu và đường dẫn hiện có, chuyển đổi theo kế hoạch và giữ chuyển hướng cho các trang quan trọng. Mục tiêu là giữ nguyên giá trị đã gây dựng trong khi thay phần nền yếu phía dưới.",
					en: "The MER team inventories existing content, data and URLs, migrates to a plan and preserves redirects for important pages. The goal is keeping the value already built while replacing the weak foundation underneath.",
				},
			},
			{
				question: {
					vi: "Làm sao phân biệt báo giá rẻ thật với báo giá cắt xén nền tảng?",
					en: "How do we tell a genuinely good price from one that cuts the foundation?",
				},
				answer: {
					vi: "Hãy hỏi về backend, phân quyền, sao lưu, khả năng thêm module và ai bảo trì sau bàn giao. Nếu câu trả lời chỉ xoay quanh giao diện và thời gian giao nhanh, phần nền nhiều khả năng đã bị cắt.",
					en: "Ask about the backend, permissions, backups, adding modules and who maintains the site after handover. If answers revolve only around the interface and fast delivery, the foundation has most likely been cut.",
				},
			},
		],
	},
	{
		slug: "xu-huong-crm-erp-2026-2027-ai-dashboard-tu-dong-hoa",
		categorySlug: "xu-huong-2026-2027",
		title: {
			vi: "Xu hướng CRM & ERP 2026–2027: AI, dashboard thời gian thực, tự động hóa — và cách không chạy theo trend",
			en: "CRM & ERP trends 2026–2027: AI, real-time dashboards, automation — without chasing the trend",
		},
		excerpt: {
			vi: "AI, dashboard real-time và tự động hóa sẽ định hình CRM/ERP những năm tới. Nhưng doanh nghiệp hưởng lợi không phải nơi mua nhiều công nghệ nhất, mà nơi có nền dữ liệu sạch để công nghệ phát huy.",
			en: "AI, real-time dashboards and automation will shape CRM/ERP in the coming years. But the winners will not be those buying the most technology — they will be those with clean data for technology to work on.",
		},
		date: "2026-12-08",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-control-dashboard.svg",
		imageAlt: {
			vi: "Dashboard điều hành hiển thị chỉ số kinh doanh cập nhật theo thời gian thực",
			en: "An executive dashboard showing business indicators updated in real time",
		},
		tags: ["xu-huong-2026-2027", "ai-trong-erp", "dashboard-thoi-gian-thuc", "tu-dong-hoa", "crm-erp"],
		moduleSlugs: ["ai-copilot", "executive-workspace", "automation-api", "reporting-alerts"],
		industrySlugs: ["ban-le-erp", "nen-tang-tuy-bien", "thuong-mai-dien-tu"],
		pain: {
			vi: "Chủ doanh nghiệp nghe khắp nơi về AI, dashboard thời gian thực, tự động hóa, và cảm thấy mình đang tụt lại. Nhưng khi nhìn vào nhà mình: dữ liệu khách còn rải rác, báo cáo cuối tháng mới có, quy trình mỗi chi nhánh một kiểu. Nỗi lo thật không phải thiếu công nghệ mới, mà là mua công nghệ mới về đặt lên một nền dữ liệu cũ kỹ — rồi thất vọng vì nó không tạo ra điều kỳ diệu nào.",
			en: "Owners hear everywhere about AI, real-time dashboards and automation, and feel they are falling behind. Yet at home, customer data is still scattered, reports arrive at month-end, and each branch runs its own process. The real worry is not lacking new technology; it is buying new technology to place on an old data foundation — then feeling let down when no miracle happens.",
		},
		rootCause: {
			vi: "AI và tự động hóa khuếch đại những gì đã có: dữ liệu sạch, quy trình rõ thì chúng tăng tốc đúng hướng; dữ liệu rối, quy trình tùy tiện thì chúng chỉ làm cái rối chạy nhanh hơn. Nhiều doanh nghiệp bỏ qua khâu nền — chuẩn hóa dữ liệu khách, đơn hàng, kho, tài chính trên một lõi chung — vì khâu đó không hào nhoáng bằng một tính năng AI mới. Đó chính là chỗ xu hướng bị hiểu sai.",
			en: "AI and automation amplify whatever already exists: with clean data and clear processes they accelerate in the right direction; with messy data and ad-hoc processes they only make the mess run faster. Many businesses skip the foundation work — standardising customer, order, inventory and finance data on one core — because it is less glamorous than a new AI feature. That is exactly where the trend gets misunderstood.",
		},
		trend: {
			vi: "Trong 2026–2027 và những năm sau, ba chuyển động sẽ rõ dần: AI hỗ trợ ra quyết định và chăm sóc khách ngay trong hệ thống quản trị, dashboard cập nhật theo thời gian thực thay cho báo cáo cuối kỳ, và tự động hóa các việc lặp lại như nhắc việc, cảnh báo, đồng bộ dữ liệu giữa các bộ phận. Doanh nghiệp chuẩn bị nền dữ liệu từ bây giờ sẽ đón được cả ba; doanh nghiệp chạy theo từng trào lưu rời rạc sẽ phải làm lại nền sau mỗi đợt sóng.",
			en: "Through 2026–2027 and beyond, three shifts will become clear: AI assisting decisions and customer care inside the management system, real-time dashboards replacing end-of-period reports, and automation of repetitive work such as reminders, alerts and data syncing between departments. Businesses preparing their data foundation now will ride all three; those chasing each separate fad will rebuild the foundation after every wave.",
		},
		solution: {
			vi: "MER Platform tiếp cận xu hướng từ nền lên: CORE và các module nghiệp vụ giữ dữ liệu khách, đơn hàng, kho, tài chính nhất quán trên một lõi; executive-workspace đưa chỉ số điều hành lên dashboard thời gian thực; reporting-alerts cảnh báo sớm bất thường; automation-api tự động hóa luồng việc và kết nối hệ thống ngoài; ai-copilot hỗ trợ phân tích và chăm sóc khách dựa trên chính dữ liệu thật của doanh nghiệp. Công nghệ mới được lắp vào nền đã vững, không thay thế nền.",
			en: "MER Platform approaches trends from the foundation up: the CORE and business modules keep customer, order, inventory and finance data consistent on one core; executive-workspace surfaces management indicators on a real-time dashboard; reporting-alerts warns early about anomalies; automation-api automates workflows and connects external systems; and ai-copilot supports analysis and customer care based on the business's own real data. New technology is fitted onto a solid foundation, never used as a substitute for one.",
		},
		benefits: {
			vi: [
				"Chủ doanh nghiệp thấy tình hình kinh doanh ngay trong ngày, không chờ báo cáo cuối tháng",
				"AI trả lời dựa trên dữ liệu thật của doanh nghiệp thay vì đoán mò chung chung",
				"Việc lặp lại được tự động hóa, đội ngũ dành thời gian cho khách hàng và quyết định",
				"Mỗi công nghệ mới lắp thêm vào nền cũ, không phải thay hệ thống sau mỗi xu hướng",
			],
			en: [
				"The owner sees business performance within the day, not in a month-end report",
				"AI answers from the business's real data instead of generic guesswork",
				"Repetitive work is automated, freeing the team for customers and decisions",
				"Each new technology plugs into the existing foundation instead of replacing the system per trend",
			],
		},
		cheapTrap: {
			vi: "Bẫy trend là mua một công cụ AI giá rẻ, một dashboard đẹp mắt tách rời khỏi dữ liệu vận hành thật. Nó trình diễn rất hay trong buổi demo, nhưng số liệu phải nhập tay, không khớp với đơn hàng và kho thật, nên vài tuần sau không ai mở nữa. Đừng ham xu hướng ngắn hạn: hệ quả dài hạn là thêm một lớp công cụ bỏ hoang và đội ngũ mất niềm tin vào chuyển đổi số.",
			en: "The trend trap is buying a cheap AI tool or a pretty dashboard disconnected from real operational data. It demos beautifully, but figures must be typed in by hand and never match real orders and stock, so within weeks nobody opens it. Do not chase short-term trends: the long-term consequence is another layer of abandoned tools and a team that stops believing in digital transformation.",
		},
		checklist: {
			vi: [
				"Chuẩn hóa dữ liệu khách, sản phẩm, đơn hàng, kho trên một lõi chung trước khi nghĩ đến AI",
				"Chốt bộ chỉ số điều hành thật sự cần xem hằng ngày, tránh dashboard phô diễn",
				"Liệt kê việc lặp lại tốn thời gian nhất để tự động hóa trước, đo hiệu quả rồi mở rộng",
				"Yêu cầu mọi tính năng AI phải dựa trên dữ liệu của chính doanh nghiệp và kiểm chứng được",
				"Đánh giá nhà cung cấp ở khả năng bảo trì dài hạn, không chỉ ở tính năng mới nhất",
			],
			en: [
				"Standardise customer, product, order and inventory data on one core before thinking about AI",
				"Agree the management indicators genuinely needed daily; avoid showpiece dashboards",
				"List the most time-consuming repetitive tasks, automate those first, measure, then expand",
				"Require every AI feature to run on the business's own data and be verifiable",
				"Judge providers on long-term maintenance capability, not only on the newest feature",
			],
		},
		faq: [
			{
				question: {
					vi: "Doanh nghiệp vừa có cần AI trong CRM/ERP ngay lúc này không?",
					en: "Does a mid-sized business need AI in its CRM/ERP right now?",
				},
				answer: {
					vi: "Cần chuẩn bị nền dữ liệu ngay, còn AI nên vào khi dữ liệu đã đủ sạch và quy trình đủ rõ để nó hỗ trợ đúng việc. MER lắp ai-copilot trên cùng lõi dữ liệu vận hành, nên doanh nghiệp có thể bắt đầu từ dashboard và tự động hóa rồi thêm AI khi sẵn sàng.",
					en: "The data foundation is needed now; AI should arrive once data is clean and processes clear enough for it to help with the right tasks. MER fits ai-copilot onto the same operational data core, so businesses can start with dashboards and automation, then add AI when ready.",
				},
			},
			{
				question: {
					vi: "Dashboard thời gian thực khác gì báo cáo Excel cuối tháng?",
					en: "How is a real-time dashboard different from a month-end Excel report?",
				},
				answer: {
					vi: "Báo cáo cuối tháng cho biết điều đã xảy ra khi đã quá muộn để can thiệp; dashboard thời gian thực cho thấy doanh số, tồn kho, công nợ và cảnh báo ngay khi chúng thay đổi. Quyết định vì thế được đưa ra trong ngày, dựa trên số liệu cùng một nguồn với vận hành.",
					en: "A month-end report shows what happened when it is too late to intervene; a real-time dashboard shows sales, stock, receivables and alerts as they change. Decisions can then be made within the day, from figures drawn from the same source as operations.",
				},
			},
			{
				question: {
					vi: "Làm sao tránh mua công nghệ theo trend rồi bỏ hoang?",
					en: "How do we avoid buying trend technology that ends up abandoned?",
				},
				answer: {
					vi: "Hãy hỏi mỗi công nghệ mới giải quyết nỗi đau vận hành cụ thể nào, dùng dữ liệu nào và ai chịu trách nhiệm bảo trì. Nếu câu trả lời mơ hồ, đó là trend; nếu gắn chặt với quy trình và dữ liệu thật, đó là đầu tư.",
					en: "Ask which specific operational pain each new technology solves, what data it uses and who maintains it. Vague answers mean a trend; tight links to real processes and data mean an investment.",
				},
			},
		],
	},
	{
		slug: "ban-hang-da-kenh-omnichannel-xu-huong-va-nen-du-lieu",
		categorySlug: "xu-huong-2026-2027",
		title: {
			vi: "Bán hàng đa kênh (omnichannel): xu hướng không thể tránh và nền dữ liệu quyết định thắng thua",
			en: "Omnichannel selling: the unavoidable trend, and the data foundation that decides who wins",
		},
		excerpt: {
			vi: "Khách xem trên mạng xã hội, hỏi qua tin nhắn, mua tại cửa hàng, đổi trả qua website. Bán đa kênh không còn là lựa chọn — câu hỏi là dữ liệu các kênh có gặp nhau ở một nơi hay không.",
			en: "Customers browse on social media, ask by message, buy in store and return via the website. Multichannel selling is no longer optional — the question is whether channel data ever meets in one place.",
		},
		date: "2026-12-07",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-omnichannel.svg",
		imageAlt: {
			vi: "Các kênh bán hàng trực tuyến và cửa hàng cùng đổ về một hệ thống dữ liệu chung",
			en: "Online sales channels and physical stores flowing into one shared data system",
		},
		tags: ["omnichannel", "ban-hang-da-kenh", "dong-bo-ton-kho", "du-lieu-khach-hang", "xu-huong-ban-le"],
		moduleSlugs: ["omnichannel", "customer-crm", "notifications"],
		industrySlugs: ["thuong-mai-dien-tu", "thoi-trang", "tap-hoa-sieu-thi-mini"],
		pain: {
			vi: "Website báo còn hàng, cửa hàng đã bán hết; khách đặt online rồi ra cửa hàng đổi size, nhân viên không thấy đơn đâu; chương trình khuyến mãi mỗi kênh một giá, khách chụp màn hình hỏi vì sao khác nhau. Doanh nghiệp mở thêm kênh để bán nhiều hơn, nhưng mỗi kênh lại là một đảo dữ liệu riêng, và đội ngũ phải chèo chống giữa các đảo đó bằng điện thoại và file Excel.",
			en: "The website says in stock while the store has sold out; a customer orders online then visits the store to exchange a size and staff cannot find the order; promotions differ per channel and customers screenshot the mismatch. The business opened more channels to sell more, but each channel became its own data island, and the team rows between islands with phones and spreadsheets.",
		},
		rootCause: {
			vi: "Vấn đề không phải số kênh, mà là mỗi kênh giữ một bản sao dữ liệu riêng về sản phẩm, tồn kho, giá và khách hàng. Khi không có lõi dữ liệu chung, mọi thay đổi phải cập nhật thủ công ở nhiều nơi, sai lệch là điều chắc chắn. Đa kênh mà thiếu nền dữ liệu thì chỉ là nhiều cửa hàng rời rạc đội chung một thương hiệu.",
			en: "The problem is not the number of channels; it is that each channel keeps its own copy of product, stock, price and customer data. Without a shared data core, every change must be updated manually in many places, and discrepancies are guaranteed. Multichannel without a data foundation is just several disconnected shops sharing one brand.",
		},
		trend: {
			vi: "Hành vi mua sắm đã trộn lẫn trực tuyến và trực tiếp thành một hành trình duy nhất, và xu hướng này chỉ sâu thêm trong những năm tới. Doanh nghiệp thắng không phải nơi hiện diện ở nhiều kênh nhất, mà nơi khách cảm thấy một thương hiệu nhất quán: giá đúng, tồn kho đúng, lịch sử mua được nhận diện ở mọi điểm chạm. Omnichannel thật sự là câu chuyện dữ liệu, không phải câu chuyện mở thêm gian hàng.",
			en: "Shopping behaviour has blended online and offline into a single journey, and that will only deepen in the coming years. The winners will not be those present on the most channels, but those where customers feel one consistent brand: correct prices, correct stock, and purchase history recognised at every touchpoint. True omnichannel is a data story, not a story of opening more storefronts.",
		},
		solution: {
			vi: "Module omnichannel của MER Platform đưa website, cửa hàng và các kênh bán về cùng một lõi dữ liệu với customer-crm: sản phẩm, giá, tồn kho và hồ sơ khách dùng chung một nguồn, đơn từ kênh nào cũng vào một quy trình xử lý, notifications cập nhật trạng thái cho khách và đội ngũ. Frontend từng kênh được code tay theo Figma để giữ bản sắc thương hiệu, còn phía sau là một hệ thống duy nhất do đội MER bảo trì dài hạn.",
			en: "MER Platform's omnichannel module brings the website, stores and sales channels onto one data core with customer-crm: products, prices, stock and customer profiles share a single source, orders from any channel enter one handling process, and notifications keep customers and staff updated. Each channel's frontend is hand-coded from Figma to keep the brand identity, while behind it sits one system maintained long-term by the MER team.",
		},
		benefits: {
			vi: [
				"Tồn kho và giá nhất quán mọi kênh, hết cảnh bán trùng hoặc báo sai hàng",
				"Khách được nhận diện xuyên kênh, lịch sử mua và chăm sóc không bị đứt đoạn",
				"Đơn hàng mọi kênh xử lý trong một quy trình, đội ngũ không phải đối chiếu thủ công",
				"Mở kênh mới là lắp thêm mặt tiền, không xây lại hệ thống phía sau",
			],
			en: [
				"Stock and prices stay consistent across channels, ending overselling and wrong availability",
				"Customers are recognised across channels, with unbroken purchase and care history",
				"Orders from every channel follow one process, with no manual reconciliation",
				"Opening a new channel adds a storefront, not a whole new back-end system",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là mở thêm kênh bằng công cụ rời, giá mềm, không đồng bộ được tồn kho và khách hàng với hệ thống chính. Ban đầu doanh số có thể nhích lên, nhưng sai lệch dữ liệu, hủy đơn và khách bực bội sẽ ăn mòn uy tín nhanh hơn. Đừng ham mở kênh cho nhanh; một kênh chạy đúng trên nền dữ liệu chung đáng giá hơn ba kênh rời rạc.",
			en: "The cheap trap is adding channels with disconnected low-cost tools that cannot sync stock and customers with the main system. Sales may tick up at first, but data mismatches, cancelled orders and frustrated customers erode trust faster. Do not rush to open channels; one channel running correctly on a shared data core is worth more than three disconnected ones.",
		},
		checklist: {
			vi: [
				"Chốt một nguồn dữ liệu duy nhất cho sản phẩm, giá, tồn kho và khách hàng",
				"Chuẩn hóa mã sản phẩm và quy tắc giá, khuyến mãi áp dụng xuyên kênh",
				"Thiết kế quy trình đơn hàng chung: đặt, giữ hàng, giao, đổi trả ở mọi kênh",
				"Đào tạo đội ngũ tra cứu khách và đơn theo hồ sơ chung thay vì hỏi nhau",
				"Đo sai lệch tồn kho và tỷ lệ hủy đơn sau khi đồng bộ để kiểm chứng hiệu quả",
			],
			en: [
				"Declare one data source for products, prices, stock and customers",
				"Standardise product codes and pricing/promotion rules across channels",
				"Design one shared order process: ordering, reservation, delivery, returns on every channel",
				"Train staff to look up customers and orders in the shared profile instead of asking around",
				"Measure stock discrepancies and cancellation rates after syncing to verify the effect",
			],
		},
		faq: [
			{
				question: {
					vi: "Đang bán tốt ở cửa hàng, có nhất thiết phải lên đa kênh không?",
					en: "Our store sells well — must we really go multichannel?",
				},
				answer: {
					vi: "Khách của bạn đã ở trên nhiều kênh rồi, kể cả khi bạn chưa bán ở đó: họ tìm hiểu, so giá và hỏi han trực tuyến trước khi đến cửa hàng. Có mặt nhất quán trên các kênh đó, trên cùng nền dữ liệu, giúp không mất khách ngay từ bước tìm hiểu.",
					en: "Your customers are already on many channels even if you do not sell there: they research, compare prices and ask questions online before visiting. Being present consistently on those channels, on one data foundation, stops you losing them at the research stage.",
				},
			},
			{
				question: {
					vi: "Đồng bộ tồn kho đa kênh có làm chậm bán hàng tại quầy không?",
					en: "Will multichannel stock syncing slow down counter sales?",
				},
				answer: {
					vi: "Ngược lại: khi tồn kho là một nguồn duy nhất cập nhật theo giao dịch thật, nhân viên quầy không phải gọi điện kiểm tra kho hay chi nhánh khác. Quy trình bán tại quầy giữ nguyên tốc độ, chỉ khác là số liệu phía sau luôn đúng.",
					en: "The opposite: when stock is a single source updated by real transactions, counter staff no longer phone the warehouse or other branches to check. Counter speed stays the same; only the numbers behind it become always correct.",
				},
			},
			{
				question: {
					vi: "Nên mở kênh nào trước nếu nguồn lực có hạn?",
					en: "Which channel should we open first with limited resources?",
				},
				answer: {
					vi: "Hãy bắt đầu từ kênh khách của bạn đang hỏi mua nhiều nhất, nhưng đặt nó ngay trên lõi dữ liệu chung. Một kênh đầu tiên chạy đúng sẽ làm mẫu cho các kênh sau, thay vì mỗi kênh một kiểu rồi phải hợp nhất lại.",
					en: "Start with the channel where your customers already ask to buy most, but place it on the shared data core from day one. One channel running correctly becomes the template for the rest, instead of each channel doing its own thing and needing reunification later.",
				},
			},
		],
	},
	{
		slug: "website-seo-xu-huong-tim-kiem-moi-nen-tang-ky-thuat-ben",
		categorySlug: "xu-huong-2026-2027",
		title: {
			vi: "Website & SEO trước xu hướng tìm kiếm mới: nội dung tốt cần nền kỹ thuật bền",
			en: "Websites & SEO amid new search trends: good content needs a durable technical foundation",
		},
		excerpt: {
			vi: "Người dùng tìm kiếm bằng câu hỏi dài, bằng giọng nói, và nhận câu trả lời tổng hợp ngay trên trang kết quả. Website muốn được tìm thấy phải vừa có nội dung đáng tin, vừa có nền kỹ thuật sạch, nhanh, rõ cấu trúc.",
			en: "People search with long questions and voice, and get synthesised answers right on the results page. To be found, a website needs trustworthy content on a clean, fast, well-structured technical foundation.",
		},
		date: "2026-12-06",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-seo-growth.svg",
		imageAlt: {
			vi: "Biểu đồ tăng trưởng lượng truy cập tự nhiên từ nội dung và SEO kỹ thuật vững chắc",
			en: "A growth chart of organic traffic driven by content and solid technical SEO",
		},
		tags: ["seo", "xu-huong-tim-kiem", "noi-dung-website", "seo-ky-thuat", "website-ben-vung"],
		moduleSlugs: ["content-cms", "platform-seo", "product-seo", "headless-api"],
		industrySlugs: ["tin-tuc-noi-dung", "thuong-mai-dien-tu", "bat-dong-san"],
		pain: {
			vi: "Doanh nghiệp viết bài đều đặn mà lượng truy cập tự nhiên vẫn lẹt đẹt; trang sản phẩm tải chậm, tiêu đề trùng lặp, đường dẫn rối, nội dung hay nhưng máy tìm kiếm không hiểu website đang nói về điều gì. Trong khi đó cách người dùng tìm kiếm đã đổi: họ hỏi cả câu, mong câu trả lời thẳng và đáng tin. Website chậm và cấu trúc mờ sẽ bị bỏ lại phía sau dù nội dung có tâm huyết đến đâu.",
			en: "The business publishes regularly yet organic traffic stays flat; product pages load slowly, titles duplicate, URLs are tangled, and despite good content, search engines cannot tell what the site is about. Meanwhile search behaviour has changed: people ask full questions and expect direct, trustworthy answers. A slow site with murky structure gets left behind no matter how heartfelt the content is.",
		},
		rootCause: {
			vi: "Nguyên nhân thường nằm ở nền kỹ thuật chứ không chỉ ở bài viết: mã nguồn chắp vá làm trang nặng, dữ liệu có cấu trúc thiếu hoặc sai, sitemap và thẻ mô tả không nhất quán, nội dung quản trị rời rạc không gắn với sản phẩm và danh mục. SEO bị xem như việc của người viết bài, trong khi một nửa cuộc chơi nằm ở kiến trúc website mà doanh nghiệp đã chọn từ đầu.",
			en: "The cause usually sits in the technical foundation, not just the writing: patchwork code makes pages heavy, structured data is missing or wrong, sitemaps and meta tags are inconsistent, and content is managed apart from products and categories. SEO is treated as the writer's job, while half the game lies in the website architecture chosen at the start.",
		},
		trend: {
			vi: "Tìm kiếm đang chuyển từ khớp từ khóa sang hiểu ý định và độ tin cậy: nội dung trả lời đúng câu hỏi thật, có cấu trúc rõ, tải nhanh và nhất quán trên toàn site sẽ được ưu tiên. Xu hướng này không thưởng cho mẹo ngắn hạn; nó thưởng cho doanh nghiệp xây nội dung và nền kỹ thuật tử tế, bền bỉ. Website trở thành tài sản tích lũy uy tín theo năm tháng, không phải chiến dịch theo mùa.",
			en: "Search is shifting from keyword matching to understanding intent and trustworthiness: content that truly answers real questions, with clear structure, fast loading and site-wide consistency, gets favoured. This trend does not reward short-term tricks; it rewards businesses that build content and technical foundations properly and patiently. The website becomes an asset that accumulates authority over years, not a seasonal campaign.",
		},
		solution: {
			vi: "MER Platform đặt SEO vào kiến trúc ngay từ đầu: content-cms quản trị bài viết gắn với danh mục và sản phẩm, platform-seo lo nền kỹ thuật toàn site như cấu trúc đường dẫn, sitemap, dữ liệu có cấu trúc và tốc độ, product-seo tối ưu từng trang sản phẩm, headless-api cho phép frontend code tay theo Figma hiển thị nhanh mà backend vẫn kỷ luật. Nội dung đội ngũ viết ra được nền kỹ thuật nâng đỡ thay vì kéo xuống.",
			en: "MER Platform builds SEO into the architecture from the start: content-cms manages articles tied to categories and products, platform-seo handles site-wide technical foundations such as URL structure, sitemaps, structured data and speed, product-seo optimises each product page, and headless-api lets the hand-coded Figma frontend render fast while the backend stays disciplined. The content your team writes is lifted by the technical foundation instead of dragged down by it.",
		},
		benefits: {
			vi: [
				"Trang tải nhanh, cấu trúc rõ giúp máy tìm kiếm hiểu và xếp hạng đúng nội dung",
				"Bài viết, danh mục, sản phẩm liên kết chặt chẽ, uy tín tích lũy trên toàn site",
				"Đội nội dung tập trung viết hay, phần kỹ thuật SEO do nền tảng đảm nhiệm nhất quán",
				"Nâng cấp giao diện theo Figma không làm mất thứ hạng và dữ liệu đã gây dựng",
			],
			en: [
				"Fast pages and clear structure help search engines understand and rank content correctly",
				"Articles, categories and products interlink tightly, accumulating authority site-wide",
				"The content team focuses on writing well while the platform handles technical SEO consistently",
				"Redesigning the Figma frontend does not lose rankings or accumulated data",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ trong SEO là mua gói “lên top nhanh”, nhồi từ khóa, mua liên kết rác hoặc dùng website giá rẻ rồi gắn thêm công cụ tối ưu chắp vá. Hạng có thể nhích lên một thời gian ngắn, nhưng khi thuật toán siết lại, website tụt sâu hơn điểm xuất phát và uy tín tên miền bị tổn thương lâu dài. Đừng ham kết quả ngắn hạn; SEO bền là tài sản, SEO mẹo là khoản nợ.",
			en: "The cheap SEO trap is buying “fast ranking” packages, keyword stuffing, junk links, or bolting optimisation tools onto a cheap website. Rankings may tick up briefly, but when algorithms tighten, the site falls below where it started and domain trust is damaged for a long time. Do not chase short-term results; durable SEO is an asset, trick SEO is a debt.",
		},
		checklist: {
			vi: [
				"Kiểm tra tốc độ tải và trải nghiệm di động của các trang quan trọng nhất",
				"Chuẩn hóa tiêu đề, mô tả, đường dẫn và dữ liệu có cấu trúc cho bài viết, sản phẩm, danh mục",
				"Xây nội dung trả lời câu hỏi thật của khách, gắn với sản phẩm và dịch vụ liên quan",
				"Đảm bảo sitemap, chuyển hướng và liên kết nội bộ luôn đúng khi thêm hoặc sửa nội dung",
				"Đo lượng truy cập tự nhiên và chuyển đổi theo tháng, cải tiến dựa trên dữ liệu thật",
			],
			en: [
				"Check load speed and mobile experience on the most important pages",
				"Standardise titles, descriptions, URLs and structured data for articles, products and categories",
				"Build content answering customers' real questions, tied to related products and services",
				"Keep sitemaps, redirects and internal links correct whenever content is added or edited",
				"Measure organic traffic and conversion monthly, improving from real data",
			],
		},
		faq: [
			{
				question: {
					vi: "Nội dung tốt mà website chậm thì có sao không?",
					en: "Our content is good but the website is slow — does it matter?",
				},
				answer: {
					vi: "Có. Người đọc bỏ đi trước khi kịp đọc, và máy tìm kiếm cũng đánh giá thấp trải nghiệm chậm, nhất là trên di động. Nền kỹ thuật nhanh, sạch là điều kiện để nội dung tốt được nhìn thấy.",
					en: "Yes. Readers leave before reading, and search engines rate slow experiences poorly, especially on mobile. A fast, clean technical foundation is what allows good content to be seen at all.",
				},
			},
			{
				question: {
					vi: "Bao lâu thì SEO bền mới thấy kết quả?",
					en: "How long until durable SEO shows results?",
				},
				answer: {
					vi: "SEO bền tích lũy theo thời gian: nền kỹ thuật đúng giúp nội dung mới được ghi nhận nhanh và đúng hơn, uy tín tăng dần qua từng bài viết chất lượng. Đây là khoản đầu tư dài hạn, và chính vì vậy nó khó bị đối thủ sao chép trong một sớm một chiều.",
					en: "Durable SEO compounds over time: a correct technical foundation helps new content get recognised faster and more accurately, and authority grows with each quality article. It is a long-term investment, which is exactly why competitors cannot copy it overnight.",
				},
			},
			{
				question: {
					vi: "Đổi giao diện website có làm mất SEO không?",
					en: "Will redesigning the website hurt our SEO?",
				},
				answer: {
					vi: "Nếu nền tảng giữ nguyên cấu trúc đường dẫn, dữ liệu và chuyển hướng đúng, việc thay frontend theo Figma mới không làm mất thứ hạng. Rủi ro chỉ xuất hiện khi làm lại website trên nền khác mà không có kế hoạch chuyển đổi.",
					en: "If the platform keeps URL structure, data and redirects intact, replacing the frontend with a new Figma design does not lose rankings. Risk appears only when rebuilding on a different foundation without a migration plan.",
				},
			},
		],
	},
	{
		slug: "crm-la-gi-khi-nao-doanh-nghiep-can-crm",
		categorySlug: "crm-erp-doanh-nghiep",
		title: {
			vi: "CRM là gì? Khi nào doanh nghiệp thật sự cần CRM thay vì Excel và trí nhớ?",
			en: "What is CRM? When does a business truly need it instead of Excel and memory?",
		},
		excerpt: {
			vi: "CRM không phải phần mềm lưu số điện thoại. Đó là cách doanh nghiệp ghi nhớ, chăm sóc và phát triển quan hệ khách hàng một cách có hệ thống — và dấu hiệu cần đến nó thường xuất hiện sớm hơn bạn nghĩ.",
			en: "CRM is not software for storing phone numbers. It is how a business remembers, cares for and grows customer relationships systematically — and the signs you need it usually appear earlier than you think.",
		},
		date: "2026-12-05",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-scattered-data.svg",
		imageAlt: {
			vi: "Dữ liệu khách hàng rời rạc được gom về một hồ sơ CRM thống nhất",
			en: "Scattered customer data being gathered into one unified CRM profile",
		},
		tags: ["crm-la-gi", "quan-ly-khach-hang", "cham-soc-khach-hang", "khi-nao-can-crm"],
		moduleSlugs: ["customer-crm", "marketing-automation", "notifications"],
		industrySlugs: ["ban-le-erp", "my-pham-lam-dep", "me-va-be"],
		pain: {
			vi: "Doanh nghiệp bắt đầu bằng vài chục khách quen, chủ nhớ hết trong đầu. Rồi khách tăng, nhân viên tăng, và những câu hỏi quen thuộc xuất hiện: khách này đã mua gì, ai đang chăm, lần cuối liên hệ khi nào, vì sao khách cũ không quay lại. Excel trả lời được một phần, trí nhớ trả lời phần còn lại — cho đến ngày cả hai cùng không đủ, và doanh nghiệp nhận ra mình đang chăm sóc khách bằng may rủi.",
			en: "The business starts with a few dozen familiar customers the owner remembers by heart. Then customers and staff grow, and familiar questions appear: what has this customer bought, who is caring for them, when were they last contacted, why have old customers not returned. Excel answers part of it, memory the rest — until the day both fall short and the business realises it is caring for customers by luck.",
		},
		rootCause: {
			vi: "Vấn đề không phải thiếu thiện chí chăm sóc, mà là quan hệ khách hàng chưa được hệ thống hóa: không hồ sơ thống nhất, không lịch sử tương tác, không nhắc việc, không phân loại khách để chăm sóc khác nhau. Khi mọi thứ phụ thuộc trí nhớ cá nhân, chất lượng chăm sóc dao động theo người trực ca và doanh nghiệp không học được gì từ chính tệp khách của mình.",
			en: "The problem is not a lack of goodwill; it is that customer relationships have not been systematised: no unified profiles, no interaction history, no reminders, no segmentation for differentiated care. When everything depends on individual memory, care quality swings with whoever is on shift and the business learns nothing from its own customer base.",
		},
		trend: {
			vi: "Khách hàng ngày càng so sánh trải nghiệm chăm sóc giữa các thương hiệu, và kỳ vọng được nhớ đến, được nhắc đúng lúc, được đối xử nhất quán. CRM vì thế chuyển từ “phần mềm cho đội kinh doanh” thành nền tảng quan hệ khách hàng của toàn doanh nghiệp, gắn với bán hàng, marketing và dịch vụ sau bán. Doanh nghiệp xây nền CRM sớm sẽ tích lũy được tài sản dữ liệu khách mà đối thủ không mua được.",
			en: "Customers increasingly compare care experiences across brands and expect to be remembered, reminded at the right moment and treated consistently. CRM is therefore shifting from “sales team software” to the customer-relationship foundation of the whole business, tied to sales, marketing and after-sales service. Businesses building that foundation early accumulate a customer data asset competitors cannot buy.",
		},
		solution: {
			vi: "Module customer-crm của MER Platform là nơi mọi khách hàng có một hồ sơ sống: thông tin liên hệ, lịch sử mua, ghi chú chăm sóc, phân loại và trạng thái quan hệ. notifications nhắc việc chăm sóc, sinh nhật, bảo hành đúng hẹn; marketing-automation gửi nội dung đúng nhóm khách thay vì gửi đại trà. CRM chạy trên cùng CORE với bán hàng và kho, nên dữ liệu khách luôn khớp với giao dịch thật, và đội MER đồng hành bảo trì, đào tạo dài hạn sau bàn giao.",
			en: "MER Platform's customer-crm module gives every customer a living profile: contact details, purchase history, care notes, segmentation and relationship status. Notifications prompt care tasks, birthdays and warranty follow-ups on time; marketing-automation sends content to the right customer groups instead of blasting everyone. CRM runs on the same CORE as sales and inventory, so customer data always matches real transactions, with the MER team providing long-term maintenance and training after handover.",
		},
		benefits: {
			vi: [
				"Mọi nhân viên nhìn thấy cùng một hồ sơ khách đầy đủ, chăm sóc nhất quán",
				"Không khách nào bị quên: hệ thống nhắc việc chăm sóc theo lịch và trạng thái",
				"Phân loại khách giúp chăm sóc và marketing đúng người, đúng nhu cầu",
				"Chủ doanh nghiệp hiểu tệp khách của mình bằng dữ liệu thay vì cảm tính",
			],
			en: [
				"Every staff member sees the same complete customer profile, so care stays consistent",
				"No customer is forgotten: the system prompts care tasks by schedule and status",
				"Segmentation makes care and marketing reach the right people with the right needs",
				"The owner understands the customer base through data instead of gut feeling",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là dùng một ứng dụng lưu danh bạ, một file Excel “CRM tự chế” hoặc công cụ giá rẻ không nối với đơn hàng và kho. Nó lưu được số điện thoại nhưng không trả lời được khách đã mua gì, đang ở giai đoạn nào, cần chăm sóc ra sao. Khi doanh nghiệp lớn lên, lại phải chuyển hệ thống và dọn dữ liệu từ đầu — khoản rẻ ban đầu thành chi phí chuyển đổi đắt đỏ.",
			en: "The cheap trap is a contacts app, a homemade “Excel CRM”, or a low-cost tool disconnected from orders and inventory. It stores phone numbers but cannot say what a customer bought, which stage they are in, or what care they need. As the business grows, the system must be replaced and data cleaned from scratch — the initial saving becomes an expensive migration.",
		},
		checklist: {
			vi: [
				"Kiểm tra dấu hiệu: khách hỏi lại thông tin cũ, nhân viên không biết ai đang chăm khách nào",
				"Định nghĩa hồ sơ khách chuẩn: thông tin bắt buộc, phân loại, trạng thái chăm sóc",
				"Đưa dữ liệu khách hiện có vào hệ thống, làm sạch trùng lặp ngay từ đầu",
				"Thiết lập nhắc việc chăm sóc và quy tắc phân công người phụ trách rõ ràng",
				"Xem lại báo cáo khách hàng định kỳ để điều chỉnh cách chăm sóc và marketing",
			],
			en: [
				"Check the signs: customers repeating old information, staff unsure who cares for whom",
				"Define the standard customer profile: mandatory fields, segments, care statuses",
				"Bring existing customer data into the system and clean duplicates from the start",
				"Set up care reminders and clear ownership assignment rules",
				"Review customer reports regularly to adjust care and marketing approaches",
			],
		},
		faq: [
			{
				question: {
					vi: "CRM khác gì phần mềm bán hàng hay quản lý đơn hàng?",
					en: "How is CRM different from sales or order management software?",
				},
				answer: {
					vi: "Phần mềm bán hàng tập trung vào giao dịch: đơn, tiền, hàng. CRM tập trung vào quan hệ: khách là ai, lịch sử tương tác, nhu cầu và hành trình chăm sóc trước, trong và sau khi mua. Trên MER, hai phần dùng chung một lõi dữ liệu nên bổ trợ nhau thay vì tách rời.",
					en: "Sales software focuses on transactions: orders, money, goods. CRM focuses on the relationship: who the customer is, interaction history, needs and the care journey before, during and after purchase. On MER both share one data core, so they complement rather than duplicate each other.",
				},
			},
			{
				question: {
					vi: "Ít khách thì dùng Excel có sao không?",
					en: "With few customers, is Excel really a problem?",
				},
				answer: {
					vi: "Excel ổn cho danh sách tĩnh, nhưng không nhắc việc, không ghi lịch sử tương tác theo thời gian, không phân quyền và dễ trùng, dễ mất. Ngay khi có nhiều người cùng chăm sóc khách, CRM bắt đầu đáng giá — và bắt đầu sớm thì dữ liệu sạch ngay từ đầu.",
					en: "Excel works for a static list, but it cannot remind, log interaction history over time, enforce permissions, or prevent duplicates and loss. As soon as several people care for customers together, CRM earns its keep — and starting early keeps data clean from day one.",
				},
			},
			{
				question: {
					vi: "Nhân viên có ngại nhập dữ liệu vào CRM không?",
					en: "Will staff resist entering data into CRM?",
				},
				answer: {
					vi: "Nhân viên ngại khi hệ thống bắt nhập nhiều mà không giúp ích gì cho họ. Khi CRM giúp tra cứu nhanh, nhắc việc đúng lúc và giảm bị khách hỏi dồn, việc ghi chép trở thành thói quen tự nhiên, nhất là khi được đào tạo và có quy trình rõ ràng.",
					en: "Staff resist when a system demands lots of input and gives nothing back. When CRM enables fast lookup, timely reminders and fewer frantic customer chases, logging becomes a natural habit, especially with training and a clear process.",
				},
			},
		],
	},
	{
		slug: "erp-cho-doanh-nghiep-vua-tranh-trien-khai-qua-suc",
		categorySlug: "crm-erp-doanh-nghiep",
		title: {
			vi: "ERP cho doanh nghiệp vừa: triển khai vừa sức, đừng ôm đồm rồi bỏ dở",
			en: "ERP for mid-sized businesses: roll out within your strength, do not overreach and abandon",
		},
		excerpt: {
			vi: "Nhiều dự án ERP thất bại không vì phần mềm dở, mà vì triển khai quá nhiều, quá nhanh, quá sức đội ngũ. Doanh nghiệp vừa cần một lộ trình theo giai đoạn, module nào đau thì chữa trước.",
			en: "Many ERP projects fail not because the software is bad, but because they roll out too much, too fast, beyond the team's strength. Mid-sized businesses need a phased roadmap: fix what hurts first.",
		},
		date: "2026-12-04",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-staff-training.svg",
		imageAlt: {
			vi: "Đào tạo đội ngũ vận hành ERP theo từng giai đoạn phù hợp với doanh nghiệp vừa",
			en: "Training the team to operate ERP in phases suited to a mid-sized business",
		},
		tags: ["erp-doanh-nghiep-vua", "trien-khai-erp", "lo-trinh-theo-giai-doan", "quan-tri-van-hanh"],
		moduleSlugs: ["platform-core", "industry-packs", "executive-workspace"],
		industrySlugs: ["ban-le-erp", "vat-lieu-xay-dung", "dien-thoai-dien-may"],
		pain: {
			vi: "Doanh nghiệp vừa lớn lên đến ngưỡng mà Excel và phần mềm rời không còn gánh nổi: kho lệch với bán hàng, công nợ đối chiếu thủ công, báo cáo mỗi phòng một số. Chủ doanh nghiệp quyết định làm ERP, nhưng nghe tư vấn ôm trọn mọi phân hệ cùng lúc, đội ngũ vừa chạy kinh doanh vừa học hệ thống mới, quy trình chưa chuẩn đã bị đóng cứng vào phần mềm. Vài tháng sau, dự án ì ạch, nhân viên quay về Excel, và ERP trở thành nỗi ám ảnh mỗi khi nhắc đến chuyển đổi số.",
			en: "A mid-sized business reaches the point where Excel and disconnected tools no longer cope: stock disagrees with sales, receivables are reconciled by hand, and every department reports different numbers. The owner decides on ERP, but is advised to swallow every module at once; the team must run the business while learning a new system, and unstandardised processes get frozen into software. Months later the project stalls, staff return to Excel, and ERP becomes a byword for failed digital transformation.",
		},
		rootCause: {
			vi: "Gốc rễ nằm ở cách triển khai, không phải ở bản thân ERP: phạm vi quá rộng ngay từ đầu, không ưu tiên nỗi đau cấp thiết nhất, dữ liệu gốc chưa làm sạch, và thiếu người đồng hành đào tạo, điều chỉnh sau khi hệ thống lên sóng. ERP là thay đổi cách vận hành, không chỉ cài một phần mềm; doanh nghiệp vừa có nguồn lực hữu hạn nên càng phải đi theo giai đoạn có kiểm soát.",
			en: "The root lies in the rollout approach, not ERP itself: scope too wide from the start, no priority on the most urgent pain, master data not cleaned, and nobody accompanying training and adjustment after go-live. ERP changes how the business operates, not just installs software; with finite resources, a mid-sized business must move in controlled phases.",
		},
		trend: {
			vi: "Hướng triển khai hiện đại là nền tảng module hóa: lõi chung vững chắc, bật từng module theo nhu cầu và mức sẵn sàng của đội ngũ, dữ liệu vẫn liền mạch ngay từ giai đoạn đầu. Doanh nghiệp vừa nhờ đó hưởng lợi của ERP — một nguồn số liệu, quy trình rõ ràng — mà không phải đánh cược toàn bộ vận hành vào một lần chuyển đổi lớn. Lớn đến đâu, hệ thống lớn theo đến đó.",
			en: "The modern approach is a modular platform: a solid shared core, modules switched on according to need and team readiness, with data staying seamless from the first phase. Mid-sized businesses thus gain ERP's benefits — one source of numbers, clear processes — without betting the whole operation on one big-bang switch. The system grows exactly as far as the business does.",
		},
		solution: {
			vi: "MER Platform triển khai ERP theo công thức CORE bắt buộc + pack ngành + module chọn thêm: platform-core giữ lõi dữ liệu và phân quyền, industry-packs mang sẵn quy trình đặc thù của ngành, các module nghiệp vụ được bật theo giai đoạn ưu tiên, executive-workspace cho lãnh đạo theo dõi chỉ số ngay từ đầu. Đội Design/Dev/QA của MER khảo sát quy trình, làm sạch dữ liệu, đào tạo theo vai trò và bảo trì dài hạn, để mỗi giai đoạn chạy thật rồi mới mở rộng tiếp.",
			en: "MER Platform rolls out ERP with the formula of mandatory CORE + industry pack + optional modules: platform-core holds the data core and permissions, industry-packs bring ready industry-specific workflows, business modules are enabled in priority phases, and executive-workspace lets leadership track indicators from the start. MER's Design/Dev/QA team surveys processes, cleans data, trains by role and maintains the system long-term, so each phase truly runs before the next expansion.",
		},
		benefits: {
			vi: [
				"Giải quyết nỗi đau cấp thiết nhất trước, đội ngũ thấy hiệu quả sớm và tin vào hệ thống",
				"Dữ liệu liền mạch ngay từ giai đoạn đầu nhờ lõi chung, không phải hợp nhất lại sau này",
				"Chi phí và công sức dàn theo giai đoạn, phù hợp nguồn lực doanh nghiệp vừa",
				"Quy trình được chuẩn hóa dần cùng hệ thống, thay vì đóng cứng cái rối vào phần mềm",
			],
			en: [
				"The most urgent pain is solved first, so the team sees results early and trusts the system",
				"Data stays seamless from phase one thanks to the shared core, with no later reunification",
				"Cost and effort spread across phases, matching a mid-sized business's resources",
				"Processes standardise gradually with the system instead of freezing chaos into software",
			],
		},
		cheapTrap: {
			vi: "Hai cái bẫy đối nghịch đều đắt: mua gói ERP khổng lồ giá “hời” gồm mọi phân hệ rồi không dùng nổi, hoặc mua phần mềm rẻ chỉ giải quyết một khâu và không nối được với phần còn lại. Cả hai đều kết thúc bằng việc làm lại. Đừng ham rẻ, cũng đừng ham hoành tráng; hãy đầu tư đúng phạm vi doanh nghiệp thật sự vận hành được, trên nền mở rộng được về sau.",
			en: "Two opposite traps are equally costly: buying a giant “bargain” ERP bundle with every module and being unable to use it, or buying cheap software that solves one step and cannot connect to the rest. Both end in a redo. Do not chase cheap, and do not chase grandeur; invest in exactly the scope the business can truly operate, on a foundation that expands later.",
		},
		checklist: {
			vi: [
				"Xếp hạng nỗi đau vận hành: khâu nào đang gây thiệt hại rõ nhất thì triển khai trước",
				"Làm sạch dữ liệu gốc — khách, sản phẩm, tồn kho, công nợ — trước khi đưa vào hệ thống",
				"Chốt lộ trình theo giai đoạn với tiêu chí nghiệm thu rõ ràng cho từng giai đoạn",
				"Đào tạo theo vai trò và cử người phụ trách hệ thống trong nội bộ doanh nghiệp",
				"Đánh giá hiệu quả sau mỗi giai đoạn rồi mới quyết định mở rộng module tiếp theo",
			],
			en: [
				"Rank operational pains: whichever step causes the clearest damage goes first",
				"Clean master data — customers, products, stock, receivables — before loading it in",
				"Agree a phased roadmap with clear acceptance criteria for each phase",
				"Train by role and appoint an internal system owner inside the business",
				"Evaluate results after each phase before deciding the next module expansion",
			],
		},
		faq: [
			{
				question: {
					vi: "Doanh nghiệp vừa có thật sự cần ERP, hay phần mềm bán hàng là đủ?",
					en: "Does a mid-sized business really need ERP, or is sales software enough?",
				},
				answer: {
					vi: "Khi bán hàng, kho, mua hàng, công nợ và nhân sự bắt đầu phụ thuộc lẫn nhau và số liệu giữa các bộ phận không khớp, phần mềm đơn lẻ không còn đủ. ERP trên nền module hóa cho phép bắt đầu từ phần đau nhất và mở rộng dần, không cần ôm trọn ngay từ đầu.",
					en: "When sales, inventory, purchasing, receivables and staffing start depending on each other and departmental numbers stop matching, standalone software is no longer enough. Modular ERP lets you start with the sorest point and expand gradually, without swallowing everything at once.",
				},
			},
			{
				question: {
					vi: "Triển khai ERP có làm gián đoạn kinh doanh đang chạy không?",
					en: "Will ERP rollout disrupt the running business?",
				},
				answer: {
					vi: "Triển khai theo giai đoạn, chạy song song có kiểm soát ở khâu chuyển đổi và đào tạo trước khi lên sóng giúp vận hành không bị đứt quãng. Rủi ro lớn nhất đến từ việc chuyển đổi toàn bộ trong một đêm mà chưa chuẩn bị dữ liệu và con người.",
					en: "Phased rollout, controlled parallel running during transition and training before go-live keep operations uninterrupted. The biggest risk comes from switching everything overnight without preparing data and people.",
				},
			},
			{
				question: {
					vi: "Sau khi ERP chạy ổn, doanh nghiệp cần chuẩn bị gì tiếp?",
					en: "Once ERP runs stably, what should the business prepare next?",
				},
				answer: {
					vi: "Đó là lúc mở rộng module theo nhu cầu mới, khai thác dashboard điều hành và tự động hóa các việc lặp lại. Vì dữ liệu đã nằm trên một lõi chung, mỗi bước mở rộng đều kế thừa nền cũ thay vì bắt đầu lại.",
					en: "That is when to expand modules for new needs, exploit the executive dashboard and automate repetitive work. Because data already sits on one shared core, every expansion inherits the existing foundation instead of starting over.",
				},
			},
		],
	},
	{
		slug: "crm-erp-mot-loi-du-lieu-vs-phan-mem-roi-rac",
		categorySlug: "crm-erp-doanh-nghiep",
		title: {
			vi: "CRM + ERP trên một lõi dữ liệu, hay mỗi phòng một phần mềm rời rạc?",
			en: "CRM + ERP on one data core, or a separate tool for every department?",
		},
		excerpt: {
			vi: "Kinh doanh dùng một phần mềm, kho dùng một phần mềm, kế toán dùng một phần mềm, chăm sóc khách dùng file Excel. Mỗi phòng đều có công cụ, nhưng doanh nghiệp thì không có một sự thật chung.",
			en: "Sales uses one tool, the warehouse another, accounting a third, customer care a spreadsheet. Every department has software, yet the business has no single shared truth.",
		},
		date: "2026-12-03",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-automation.svg",
		imageAlt: {
			vi: "CRM và ERP kết nối trên một lõi dữ liệu, tự động đồng bộ giữa các bộ phận",
			en: "CRM and ERP connected on one data core, syncing automatically between departments",
		},
		tags: ["crm-erp", "mot-loi-du-lieu", "phan-mem-roi-rac", "dong-bo-du-lieu", "nen-tang-mer"],
		moduleSlugs: ["platform-core", "customer-crm", "automation-api", "extension-sdk"],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "nen-tang-tuy-bien"],
		pain: {
			vi: "Cuối tháng, ba phòng ban báo ba con số doanh thu khác nhau và cuộc họp biến thành buổi truy tìm xem số nào đúng. Khách đã thanh toán nhưng kho chưa biết để giao, đội chăm sóc hứa một đằng trong khi tồn kho thực tế một nẻo, nhân viên nhập cùng một thông tin vào ba hệ thống. Doanh nghiệp không thiếu phần mềm — doanh nghiệp thiếu một lõi dữ liệu chung để các phần mềm đó nói cùng một ngôn ngữ.",
			en: "At month-end, three departments report three different revenue figures and the meeting becomes a hunt for which number is right. A customer has paid but the warehouse does not know to ship; customer care promises one thing while actual stock says another; staff type the same information into three systems. The business does not lack software — it lacks one shared data core so those tools speak the same language.",
		},
		rootCause: {
			vi: "Mỗi phần mềm rời rạc tự giữ một bản sao dữ liệu về khách, sản phẩm, đơn hàng, và các bản sao đó lệch nhau theo thời gian. Việc “tích hợp” chắp vá bằng xuất nhập file chỉ chuyển cái lệch từ nơi này sang nơi khác. Khi không có lõi chung và quy tắc dữ liệu thống nhất, con người trở thành cầu nối thủ công giữa các hệ thống — chậm, sai và không mở rộng nổi.",
			en: "Each disconnected tool keeps its own copy of customer, product and order data, and those copies drift apart over time. Patchwork “integration” by exporting and importing files only moves the discrepancy from one place to another. Without a shared core and unified data rules, people become the manual bridge between systems — slow, error-prone and impossible to scale.",
		},
		trend: {
			vi: "Doanh nghiệp hiện đại vận hành theo hành trình khách hàng xuyên phòng ban: marketing, bán hàng, kho, giao hàng, chăm sóc sau bán là một chuỗi liên tục. Chuỗi đó chỉ trơn tru khi CRM và ERP dùng chung một lõi dữ liệu, để mọi bộ phận nhìn thấy cùng một khách, cùng một đơn, cùng một tồn kho. Đây là xu hướng nền tảng của quản trị số, không phải lựa chọn công nghệ nhất thời.",
			en: "Modern businesses operate along a customer journey that crosses departments: marketing, sales, warehouse, delivery and after-sales care form one continuous chain. That chain only runs smoothly when CRM and ERP share one data core, so every department sees the same customer, the same order, the same stock. This is a foundational trend of digital management, not a passing technology choice.",
		},
		solution: {
			vi: "MER Platform được xây đúng theo nguyên tắc một lõi: platform-core giữ dữ liệu và phân quyền chung, customer-crm quản trị quan hệ khách hàng, các module ERP vận hành bán hàng, kho, tài chính trên cùng dữ liệu đó, automation-api tự động hóa luồng việc giữa các bộ phận và kết nối hệ thống ngoài khi cần, extension-sdk mở rộng tính năng riêng mà không phá vỡ lõi. Frontend riêng theo Figma cho từng mặt tiền, phía sau là một hệ thống nhất quán do đội Design/Dev/QA bảo trì dài hạn.",
			en: "MER Platform is built on exactly that one-core principle: platform-core holds shared data and permissions, customer-crm manages customer relationships, ERP modules run sales, inventory and finance on that same data, automation-api automates workflows between departments and connects external systems when needed, and extension-sdk adds bespoke features without breaking the core. Each storefront gets its own Figma frontend, while behind it sits one consistent system maintained long-term by the Design/Dev/QA team.",
		},
		benefits: {
			vi: [
				"Một con số duy nhất cho doanh thu, tồn kho, công nợ — họp để quyết định, không để cãi số",
				"Khách, đơn, hàng hóa chảy xuyên phòng ban không cần nhập lại hay đối chiếu thủ công",
				"Chăm sóc khách dựa trên giao dịch và tồn kho thật, hứa đúng điều làm được",
				"Thêm module hay kênh bán mới vẫn dùng chung lõi, hệ thống lớn lên không rối thêm",
			],
			en: [
				"One single figure for revenue, stock and receivables — meetings decide instead of arguing numbers",
				"Customers, orders and goods flow across departments with no re-typing or manual reconciliation",
				"Customer care works from real transactions and stock, promising only what can be delivered",
				"New modules or sales channels still share the core, so growth does not add chaos",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là mua từng phần mềm nhỏ giá mềm cho từng phòng vì thấy “vừa túi tiền”, rồi trả giá bằng nhân sự nhập liệu trùng, sai lệch số liệu và những quyết định dựa trên dữ liệu không đáng tin. Cộng tổng chi phí sở hữu và thiệt hại vận hành, hệ rời rạc thường đắt hơn một nền tảng thống nhất — chỉ là chi phí của nó bị giấu trong lương và sai sót hằng ngày.",
			en: "The cheap trap is buying small low-priced tools department by department because each feels affordable, then paying through duplicate data entry, mismatched numbers and decisions based on untrustworthy data. Adding total ownership cost and operational damage, the disconnected stack usually costs more than one unified platform — its price is just hidden in payroll and daily errors.",
		},
		checklist: {
			vi: [
				"Kiểm kê mọi phần mềm và file đang giữ dữ liệu khách, sản phẩm, đơn hàng, kho",
				"Chỉ ra những điểm số liệu giữa các phòng thường xuyên lệch nhau nhất",
				"Chốt kiến trúc một lõi dữ liệu, các module và kênh bán dùng chung nguồn sự thật",
				"Lên kế hoạch chuyển đổi theo giai đoạn, ưu tiên luồng khách — đơn — kho — tiền",
				"Quy định rõ ai chịu trách nhiệm dữ liệu gốc và quy tắc cập nhật trong hệ thống chung",
			],
			en: [
				"Inventory every tool and file holding customer, product, order and stock data",
				"Pinpoint where departmental numbers most often disagree",
				"Commit to a one-core architecture where modules and channels share the source of truth",
				"Plan a phased migration, prioritising the customer — order — stock — money flow",
				"Define clearly who owns master data and the update rules in the shared system",
			],
		},
		faq: [
			{
				question: {
					vi: "Đang dùng vài phần mềm rời mà vẫn chạy được, có nên đổi không?",
					en: "Our disconnected tools still work — should we change?",
				},
				answer: {
					vi: "Hãy tính chi phí ẩn: giờ nhập liệu trùng, sai lệch tồn kho, khách chờ vì các phòng không thấy dữ liệu của nhau. Nếu những chi phí đó đang lớn dần theo quy mô, chuyển về một lõi dữ liệu là đầu tư có lãi, và có thể chuyển theo giai đoạn để không xáo trộn vận hành.",
					en: "Count the hidden costs: hours of duplicate entry, stock discrepancies, customers waiting because departments cannot see each other's data. If those costs grow with scale, moving to one data core pays off, and it can be phased to avoid disrupting operations.",
				},
			},
			{
				question: {
					vi: "Một lõi dữ liệu có nghĩa là mọi nhân viên thấy hết mọi thứ không?",
					en: "Does one data core mean every employee sees everything?",
				},
				answer: {
					vi: "Không. Dữ liệu chung một nguồn nhưng phân quyền theo vai trò quyết định ai thấy và sửa được gì. Thống nhất về dữ liệu đi cùng kiểm soát chặt về quyền truy cập và nhật ký thao tác.",
					en: "No. Data shares one source, but role-based permissions decide who can see and edit what. Unified data goes together with strict access control and activity logging.",
				},
			},
			{
				question: {
					vi: "Sau này cần tính năng đặc thù riêng thì lõi chung có cản trở không?",
					en: "Will a shared core block us when we need bespoke features later?",
				},
				answer: {
					vi: "Ngược lại, lõi chung giúp tính năng riêng được xây trên dữ liệu đã chuẩn, qua lớp tùy biến và extension-sdk, thay vì phải tự dựng lại nền. Doanh nghiệp vừa giữ được nhất quán, vừa có không gian khác biệt theo quy trình của mình.",
					en: "The opposite: a shared core lets bespoke features build on already-standardised data through the customisation layer and extension-sdk, instead of rebuilding the foundation. The business keeps consistency while retaining room to differ according to its own processes.",
				},
			},
		],
	},
];
