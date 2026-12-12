// Nội dung nỗi đau khách hàng (đợt 3): chi phí & hiệu quả đầu tư, chọn
// team dev & tránh bẫy giá rẻ, bảo mật & dữ liệu doanh nghiệp. Song ngữ
// vi/en tương đương; khoảng chi phí chỉ là tham khảo theo phạm vi, không
// phải báo giá cố định và không cam kết con số tiết kiệm cụ thể.
import type { PainArticle, PainCategory } from "./pain-types";

export const PAIN_CATEGORIES_3: PainCategory[] = [
	{
		slug: "tiet-kiem-chi-phi-hieu-qua",
		name: {
			vi: "Tiết kiệm chi phí & hiệu quả đầu tư",
			en: "Cost saving & investment effectiveness",
		},
		description: {
			vi: "Tính đúng tổng chi phí sở hữu website, thương mại điện tử, ERP hay nền tảng trong 3–5 năm thay vì chỉ nhìn giá làm ban đầu: tự động hóa việc lặp lại, đầu tư module theo giai đoạn, không mua thừa tính năng và đo hiệu quả bằng chỉ số doanh nghiệp tự theo dõi được trên MER Platform.",
			en: "Work out the true 3–5 year total cost of owning a website, e-commerce store, ERP or platform instead of looking only at the build price: automate repetitive work, invest in modules stage by stage, avoid buying features you do not need, and measure results with indicators your business can track itself on MER Platform.",
		},
		image: "/images/mer-wide-pain-control-dashboard.svg",
		imageAlt: {
			vi: "Bảng điều khiển chi phí và hiệu quả đầu tư hệ thống",
			en: "Dashboard for system cost and investment effectiveness",
		},
	},
	{
		slug: "chon-team-dev-tranh-bay-gia-re",
		name: {
			vi: "Chọn team dev & tránh bẫy giá rẻ",
			en: "Choosing a dev team & avoiding the cheap trap",
		},
		description: {
			vi: "Cách nhận diện báo giá website, ERP hay app rẻ bất thường, phân biệt team Design/Dev/QA có bảo trì dài hạn với một người làm tất cả, và hiểu khác biệt giữa code tay theo Figma với theme/plugin chắp vá khi doanh nghiệp cần mở rộng lâu dài.",
			en: "How to spot an abnormally cheap quote for a website, ERP or app, tell a Design/Dev/QA team with long-term maintenance apart from one person doing everything, and understand hand-coding from Figma versus patchwork themes and plugins when your business needs to grow for years.",
		},
		image: "/images/mer-wide-pain-exec-meeting.svg",
		imageAlt: {
			vi: "Buổi họp đánh giá báo giá và chọn đội phát triển",
			en: "Meeting to review quotes and choose a development team",
		},
	},
	{
		slug: "bao-mat-du-lieu-doanh-nghiep",
		name: {
			vi: "Bảo mật & dữ liệu doanh nghiệp",
			en: "Business security & data",
		},
		description: {
			vi: "Bảo vệ dữ liệu khách hàng, đơn hàng và vận hành bằng sao lưu có kiểm tra khôi phục, phân quyền theo vai trò khi nhân viên thay đổi, nhật ký hoạt động rõ ràng và thỏa thuận minh bạch về quyền sở hữu dữ liệu, mã nguồn khi dùng nền tảng hay plugin bên ngoài.",
			en: "Protect customer, order and operations data with backups whose restore is actually tested, role-based permissions as staff change, clear activity logs, and transparent agreements on data and source-code ownership when using an external platform or plugins.",
		},
		image: "/images/mer-wide-pain-data-security.svg",
		imageAlt: {
			vi: "Lớp bảo vệ dữ liệu doanh nghiệp và phân quyền truy cập",
			en: "Protection layer for business data and access permissions",
		},
	},
];

export const PAIN_ARTICLES_3: PainArticle[] = [
	{
		slug: "tong-chi-phi-so-huu-website-3-5-nam-re-ban-dau-dat-ve-sau",
		categorySlug: "tiet-kiem-chi-phi-hieu-qua",
		title: {
			vi: "Tổng chi phí sở hữu website 3–5 năm: vì sao rẻ ban đầu thường đắt về sau?",
			en: "Total cost of owning a website over 3–5 years: why cheap at first often costs more later",
		},
		excerpt: {
			vi: "Giá làm website chỉ là khoản đầu tiên. Hosting, bảo trì, sửa lỗi, thêm tính năng, đào tạo lại và làm lại hệ thống mới là phần quyết định tổng chi phí thật trong 3–5 năm.",
			en: "The build price is only the first payment. Hosting, maintenance, fixes, new features, retraining and eventually rebuilding the system decide the real total over 3–5 years.",
		},
		date: "2026-12-11",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-finance-report.svg",
		imageAlt: {
			vi: "Báo cáo tổng chi phí sở hữu hệ thống qua nhiều năm",
			en: "Report of total system ownership cost over several years",
		},
		tags: ["bao-cao", "ke-toan-cong-no", "bao-hanh-ho-tro"],
		moduleSlugs: ["platform-core", "site-operations", "support-warranty", "bi-budgeting"],
		industrySlugs: ["nen-tang-tuy-bien", "thuong-mai-dien-tu", "ban-le-erp"],
		pain: {
			vi: "Nhiều doanh nghiệp chọn phương án rẻ nhất ở ngày ký, rồi mỗi năm lại trả thêm những khoản không nằm trong báo giá đầu: sửa lỗi phát sinh, vá tương thích, thuê người khác đọc lại mã nguồn cũ, nhập lại dữ liệu khi đổi hệ thống, và cuối cùng là làm lại gần như từ đầu khi website không mở rộng nổi. Cộng dồn 3–5 năm, tổng tiền và thời gian gián đoạn thường lớn hơn hẳn khoản chênh lệch ban đầu mà doanh nghiệp từng cố tiết kiệm, trong khi đội vận hành vẫn phải làm việc trên một hệ thống chắp vá.",
			en: "Many businesses pick the cheapest option on signing day, then pay every year for things that were never in the first quote: fixing new defects, patching compatibility, hiring someone else to re-read old code, re-entering data when changing systems, and finally rebuilding almost from scratch when the site cannot grow. Added up over 3–5 years, the money and disruption usually far exceed the initial saving, while the operations team still works on a patchwork system.",
		},
		rootCause: {
			vi: "Gốc rễ là so sánh báo giá chỉ trên một con số duy nhất: chi phí xây dựng. Một hệ thống còn có chi phí vận hành hạ tầng, bảo mật và sao lưu, bảo trì và nâng cấp, hỗ trợ người dùng, đào tạo khi nhân sự thay đổi, chi phí cơ hội khi hệ thống chậm hoặc lỗi vào mùa cao điểm, và chi phí thoát ra nếu dữ liệu hay mã nguồn bị khóa chặt. Khi các khoản này không được liệt kê ngay từ đầu, phương án “rẻ” chỉ đơn giản là phương án chưa tính đủ, chứ không phải phương án tiết kiệm thật.",
			en: "The root cause is comparing quotes on a single number: the build cost. A system also carries infrastructure, security and backup costs, maintenance and upgrades, user support, training when staff change, the opportunity cost of slowness or failures in peak season, and the exit cost if data or code is locked in. When those items are not listed up front, the “cheap” option is simply the incompletely costed one, not a genuinely economical one.",
		},
		trend: {
			vi: "Xu hướng bền vững là doanh nghiệp chuyển từ mua một website dùng vài năm rồi bỏ, sang sở hữu một nền tảng được nâng cấp theo đợt: lõi ổn định, module thêm dần theo nhu cầu, dữ liệu giữ nguyên qua các lần nâng cấp. Cách nhìn này biến chi phí công nghệ thành khoản đầu tư có lộ trình, dự toán được theo năm, thay vì những cú chi bất ngờ mỗi khi hệ thống cũ chạm giới hạn. Đừng chạy theo xu hướng giao diện ngắn hạn; hãy đầu tư vào nền móng dùng được lâu.",
			en: "The lasting trend is moving from buying a website for a few years and discarding it, to owning a platform upgraded in waves: a stable core, modules added as needs appear, and data preserved through every upgrade. This turns technology spending into a planned investment that can be budgeted year by year, instead of surprise bills whenever the old system hits its limits. Do not chase short-lived interface trends; invest in a foundation that lasts.",
		},
		solution: {
			vi: "MER Platform dựng hệ thống theo công thức CORE bắt buộc + pack ngành + module chọn thêm + frontend riêng code tay theo Figma, không WordPress, không theme/plugin chắp vá. Nhờ lõi dùng chung, nâng cấp bảo mật, sao lưu và module mới được đóng gói theo đợt qua site-operations và support-warranty, phần tùy biến riêng của khách được giữ nguyên, còn bi-budgeting giúp theo dõi ngân sách vận hành. Để hình dung quy mô, khoảng tham khảo hiện tại của MER là website 15–45 triệu, thương mại điện tử 35–120 triệu, ERP 90–350 triệu, app 80–300 triệu và platform 180–700 triệu tùy phạm vi — con số cụ thể chỉ chốt sau khi khảo sát nhu cầu thật, và nên được đặt cạnh chi phí vận hành 3–5 năm khi so sánh.",
			en: "MER Platform builds systems as a mandatory CORE + industry pack + optional modules + a bespoke frontend hand-coded from Figma — no WordPress, no patchwork themes or plugins. Because the core is shared, security updates, backups and new modules arrive in upgrade waves through site-operations and support-warranty, each client's custom layer is preserved, and bi-budgeting helps track operating budgets. For scale, MER's current reference ranges are 15–45 million VND for a website, 35–120 million for e-commerce, 90–350 million for ERP, 80–300 million for an app and 180–700 million for a platform, depending on scope — the exact figure is only fixed after a real needs survey, and should be weighed against 3–5 years of operating cost when comparing.",
		},
		benefits: {
			vi: [
				"Dự toán được chi phí theo năm thay vì chi bất ngờ khi hệ thống chạm giới hạn",
				"Nâng cấp theo đợt trên cùng một lõi, không phải làm lại và nhập lại dữ liệu",
				"Phần tùy biến riêng theo Figma được giữ qua các đợt nâng cấp nền tảng",
				"Có cơ sở so sánh báo giá công bằng: cùng phạm vi, cùng chi phí sở hữu",
			],
			en: [
				"Budget costs year by year instead of surprise spending when the system hits its limits",
				"Upgrade in waves on one core, without rebuilding or re-entering data",
				"Your bespoke Figma layer is preserved through platform upgrade waves",
				"A fair basis for comparing quotes: same scope, same ownership cost",
			],
		},
		cheapTrap: {
			vi: "Bẫy giá rẻ điển hình là báo giá chỉ gồm “làm website” mà không nói gì về bảo trì, sao lưu, bảo mật, đào tạo và chi phí thêm tính năng sau này. Năm đầu trông rất hời, nhưng mỗi thay đổi nhỏ đều tính phí riêng, lỗi không ai chịu trách nhiệm rõ ràng, và khi muốn mở rộng thì câu trả lời là làm lại. Tiết kiệm thật là giảm tổng chi phí sở hữu, không phải giảm con số trên báo giá đầu tiên bằng cách đẩy mọi chi phí sang tương lai.",
			en: "The classic cheap trap is a quote covering only “building the website”, silent on maintenance, backups, security, training and the cost of adding features later. Year one looks like a bargain, but every small change is billed separately, nobody clearly owns defects, and when you want to grow the answer is a rebuild. Real saving means lowering total ownership cost, not lowering the first quote by pushing every cost into the future.",
		},
		checklist: {
			vi: [
				"Liệt kê đủ chi phí 3–5 năm: xây dựng, hạ tầng, bảo trì, hỗ trợ, đào tạo, nâng cấp",
				"Hỏi rõ báo giá đã gồm sao lưu, bảo mật và sửa lỗi trong bao lâu, điều kiện nào",
				"Hỏi chi phí thêm một tính năng điển hình sau ra mắt được tính theo cách nào",
				"Xác nhận dữ liệu xuất ra được và phần tùy biến giữ nguyên khi nâng cấp",
				"So sánh các phương án trên cùng một bảng tổng chi phí, không so giá xây dựng đơn lẻ",
			],
			en: [
				"List full 3–5 year costs: build, infrastructure, maintenance, support, training, upgrades",
				"Ask exactly how long backups, security and defect fixes are included, and on what terms",
				"Ask how adding a typical feature after launch will be priced",
				"Confirm data can be exported and custom work survives upgrades",
				"Compare options on one total-cost table, not on build price alone",
			],
		},
		faq: [
			{
				question: {
					vi: "Khoảng tham khảo của MER có phải giá cố định không?",
					en: "Are MER's reference ranges fixed prices?",
				},
				answer: {
					vi: "Không. Đó là khoảng để doanh nghiệp hình dung quy mô đầu tư theo loại hệ thống. Giá cụ thể phụ thuộc phạm vi tính năng, dữ liệu cần chuyển đổi, tích hợp và mức tùy biến theo Figma, và được chốt rõ trong thỏa thuận sau khảo sát.",
					en: "No. They are ranges to help you picture investment scale by system type. The exact price depends on feature scope, data migration, integrations and Figma customisation, and is fixed clearly in the agreement after a survey.",
				},
			},
			{
				question: {
					vi: "Doanh nghiệp nhỏ có nên đầu tư nền tảng ngay từ đầu không?",
					en: "Should a small business invest in a platform from the start?",
				},
				answer: {
					vi: "Không nhất thiết phải làm lớn ngay. Cách hợp lý là bắt đầu với CORE và pack ngành đúng nhu cầu hiện tại, rồi thêm module theo giai đoạn khi doanh thu và quy trình đòi hỏi, thay vì mua thừa hoặc làm lại từ đầu.",
					en: "Not necessarily at full scale. The sensible path is starting with the CORE and the industry pack that fits today's needs, then adding modules in stages as revenue and processes demand, instead of over-buying or rebuilding from scratch.",
				},
			},
			{
				question: {
					vi: "Làm sao biết hệ thống hiện tại đã đắt hơn làm mới?",
					en: "How do we know the current system now costs more than rebuilding?",
				},
				answer: {
					vi: "Hãy cộng chi phí sửa chữa, thuê ngoài, thời gian nhân viên xử lý thủ công và doanh thu bị ảnh hưởng bởi lỗi hoặc chậm trong 12 tháng gần nhất, rồi đặt cạnh dự toán hệ thống mới cùng chi phí vận hành của nó. Nếu cần, MER có thể cùng rà soát trực tiếp tại Sài Gòn.",
					en: "Add up repair costs, outsourcing, staff time spent on manual workarounds and revenue affected by errors or slowness over the last 12 months, then set that beside the new system's estimate plus its operating cost. If helpful, MER can review this with you in person in Saigon.",
				},
			},
		],
	},
	{
		slug: "tu-dong-hoa-tiet-kiem-gio-lao-dong-lap-lai-do-bang-chi-so",
		categorySlug: "tiet-kiem-chi-phi-hieu-qua",
		title: {
			vi: "Tự động hóa việc lặp lại: tiết kiệm giờ lao động và đo bằng chỉ số tự theo dõi",
			en: "Automating repetitive work: saving labour hours and measuring it with your own indicators",
		},
		excerpt: {
			vi: "Nhập lại đơn, đối soát tay, nhắc công nợ, copy số liệu giữa các file — những giờ lao động lặp lại này đo được, và tự động hóa đúng chỗ sẽ trả lại thời gian cho việc tạo doanh thu.",
			en: "Re-entering orders, manual reconciliation, chasing receivables, copying figures between files — these repetitive hours can be measured, and automating the right spots gives time back to revenue work.",
		},
		date: "2026-12-10",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-automation.svg",
		imageAlt: {
			vi: "Quy trình tự động hóa các thao tác lặp lại trong vận hành",
			en: "Automation workflow for repetitive operations tasks",
		},
		tags: ["bao-cao", "nen-tang-core", "ke-toan-cong-no"],
		moduleSlugs: ["automation-api", "ai-copilot", "finance-receivables", "bi-budgeting"],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "nen-tang-tuy-bien"],
		pain: {
			vi: "Ở nhiều doanh nghiệp, nhân viên giỏi dành phần lớn ngày làm việc cho thao tác lặp lại: chép đơn từ kênh này sang hệ thống kia, đối chiếu thanh toán bằng mắt, nhắc khách trả công nợ từng người một, tổng hợp báo cáo cuối ngày từ nhiều file. Việc này không chỉ tốn giờ lao động mà còn sinh lỗi chép số, chậm phản hồi khách và khiến quản lý không biết đội của mình đang bận vì việc giá trị hay vì việc máy móc đáng lẽ hệ thống phải làm.",
			en: "In many businesses, good staff spend most of the day on repetitive operations: copying orders from one channel into another system, eyeballing payment reconciliation, reminding customers about receivables one by one, assembling end-of-day reports from many files. This not only burns labour hours but creates transcription errors, slows customer responses, and leaves managers unable to tell whether their team is busy with valuable work or with mechanical work the system should do.",
		},
		rootCause: {
			vi: "Nguyên nhân thường không phải nhân viên thiếu cố gắng, mà là dữ liệu nằm rời rạc ở nhiều công cụ không nói chuyện với nhau, nên con người trở thành “cầu nối” bằng tay. Quy trình cũng chưa được chuẩn hóa thành các bước có điều kiện rõ ràng để máy thực thi: khi nào nhắc nợ, khi nào cảnh báo tồn kho, ai duyệt ngoại lệ. Tự động hóa một quy trình rối chỉ làm cái rối chạy nhanh hơn; phải chuẩn hóa dữ liệu và quy tắc trước, rồi mới giao cho hệ thống.",
			en: "The cause is usually not a lack of staff effort, but data scattered across tools that do not talk to each other, turning people into manual bridges. Processes also lack the clear conditions a machine needs: when to remind about debt, when to warn on stock, who approves exceptions. Automating a messy process only makes the mess run faster; data and rules must be standardised first, then handed to the system.",
		},
		trend: {
			vi: "Hướng đi bền vững là tự động hóa theo quy tắc minh bạch kết hợp trợ lý AI hỗ trợ con người ở khâu đọc, tóm tắt và gợi ý, trong khi quyết định quan trọng vẫn do người chịu trách nhiệm. Doanh nghiệp cũng chuyển từ cảm tính “thấy đỡ bận hơn” sang đo bằng chỉ số tự theo dõi: số giờ thao tác lặp lại mỗi tuần, thời gian xử lý một đơn, tỷ lệ lỗi nhập liệu, số khoản công nợ quá hạn. Chỉ số do chính doanh nghiệp ghi nhận mới là bằng chứng tiết kiệm đáng tin, không phải con số quảng cáo của nhà cung cấp.",
			en: "The lasting direction is rule-based automation combined with an AI assistant helping people read, summarise and suggest, while important decisions stay with accountable humans. Businesses are also moving from a vague feeling of being “less busy” to indicators they track themselves: repetitive-task hours per week, processing time per order, data-entry error rate, overdue receivables count. Indicators recorded by the business itself are credible evidence of saving — not a vendor's advertising figure.",
		},
		solution: {
			vi: "Trên MER Platform, automation-api nối các module trên cùng lõi CORE để đơn hàng, tồn kho, thanh toán và công nợ tự chảy qua các bước đã định nghĩa, finance-receivables theo dõi và nhắc công nợ theo quy tắc, còn ai-copilot hỗ trợ tra cứu, tóm tắt và gợi ý xử lý trong phạm vi dữ liệu được phân quyền. MER không cam kết một tỷ lệ tiết kiệm chung cho mọi doanh nghiệp; thay vào đó, hai bên thống nhất chỉ số gốc trước khi triển khai — ví dụ giờ thao tác lặp lại mỗi tuần của một vị trí — rồi đo lại sau khi vận hành ổn định để doanh nghiệp tự kết luận hiệu quả.",
			en: "On MER Platform, automation-api connects modules on the shared CORE so orders, stock, payments and receivables flow through defined steps, finance-receivables tracks and reminds on receivables by rule, and ai-copilot helps look up, summarise and suggest actions within permissioned data. MER does not promise one saving rate for every business; instead, both sides agree baseline indicators before implementation — for example weekly repetitive-task hours for a role — then measure again once operations stabilise so the business can judge the effect itself.",
		},
		benefits: {
			vi: [
				"Giảm thao tác chép tay giữa các kênh và file rời, giảm lỗi nhập liệu theo đó",
				"Nhắc công nợ, cảnh báo và báo cáo chạy theo quy tắc, không phụ thuộc trí nhớ",
				"Nhân viên có thêm thời gian cho chăm sóc khách và việc tạo doanh thu",
				"Hiệu quả được đo bằng chỉ số gốc của chính doanh nghiệp, minh bạch để quyết định mở rộng",
			],
			en: [
				"Less manual copying between channels and loose files, and fewer entry errors with it",
				"Receivable reminders, alerts and reports run by rule, not by memory",
				"Staff gain time for customer care and revenue-generating work",
				"Results measured against your own baselines, transparently, to decide on expansion",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ ở đây là mua một công cụ tự động hóa rời hoặc hứa hẹn “AI làm thay tất cả” trong khi dữ liệu gốc vẫn rời rạc và sai lệch. Công cụ mới lại thành một đảo dữ liệu nữa, nhân viên phải nhập thêm một nơi, và sau vài tháng doanh nghiệp bỏ cuộc, kết luận tự động hóa không hợp với mình. Tự động hóa chỉ tiết kiệm khi nó nằm trên cùng lõi dữ liệu với nghiệp vụ thật và có người chịu trách nhiệm về quy tắc của nó.",
			en: "The cheap trap here is buying a standalone automation tool or believing “AI will do everything” while the underlying data stays scattered and inconsistent. The new tool becomes yet another data island, staff enter data in one more place, and after a few months the business gives up and concludes automation does not suit it. Automation only saves when it sits on the same data core as the real operations, with someone accountable for its rules.",
		},
		checklist: {
			vi: [
				"Liệt kê 5 việc lặp lại tốn giờ nhất và ghi số giờ mỗi tuần của từng việc",
				"Chuẩn hóa quy tắc: điều kiện kích hoạt, người duyệt ngoại lệ, nội dung thông báo",
				"Đưa dữ liệu về một lõi chung trước khi tự động hóa bất kỳ bước nào",
				"Thống nhất chỉ số gốc và thời điểm đo lại sau khi vận hành ổn định",
				"Bắt đầu từ một quy trình, chứng minh hiệu quả rồi mới mở rộng sang quy trình khác",
			],
			en: [
				"List the 5 most time-consuming repetitive tasks and record weekly hours for each",
				"Standardise rules: trigger conditions, who approves exceptions, message content",
				"Bring data onto one shared core before automating any step",
				"Agree baseline indicators and when to re-measure after operations stabilise",
				"Start with one process, prove the effect, then expand to others",
			],
		},
		faq: [
			{
				question: {
					vi: "Tự động hóa có làm giảm nhu cầu nhân sự không?",
					en: "Will automation reduce our need for staff?",
				},
				answer: {
					vi: "Mục tiêu đúng là chuyển giờ lao động từ việc máy móc sang việc cần con người như tư vấn, chăm sóc và xử lý ngoại lệ. Việc bố trí nhân sự là quyết định của doanh nghiệp dựa trên chỉ số đo được, MER không thay doanh nghiệp cam kết con số này.",
					en: "The right goal is shifting labour hours from mechanical work to work that needs people, such as advice, care and exception handling. Staffing decisions belong to the business, based on measured indicators; MER does not promise that number for you.",
				},
			},
			{
				question: {
					vi: "Quy trình nào nên tự động hóa trước?",
					en: "Which process should we automate first?",
				},
				answer: {
					vi: "Ưu tiên việc lặp lại nhiều, quy tắc rõ và lỗi gây hậu quả đo được, như đối soát thanh toán, nhắc công nợ hay cảnh báo tồn kho. Tránh bắt đầu bằng quy trình còn tranh cãi về cách làm, vì hệ thống không giải quyết được bất đồng quy trình.",
					en: "Prioritise high-frequency work with clear rules and measurable error impact, such as payment reconciliation, receivable reminders or stock alerts. Avoid starting with a process whose method is still disputed, because a system cannot settle a process disagreement.",
				},
			},
			{
				question: {
					vi: "AI trong hệ thống có tự quyết thay quản lý không?",
					en: "Does the AI in the system decide instead of managers?",
				},
				answer: {
					vi: "Không. ai-copilot của MER hỗ trợ tra cứu, tóm tắt và gợi ý trong phạm vi phân quyền; quyết định nghiệp vụ và phê duyệt vẫn thuộc về con người, và các thao tác quan trọng đều có nhật ký để rà soát.",
					en: "No. MER's ai-copilot supports lookup, summarising and suggestions within permissioned scope; business decisions and approvals remain human, and important actions are logged for review.",
				},
			},
		],
	},
	{
		slug: "dau-tu-module-theo-giai-doan-khong-mua-thua-tinh-nang",
		categorySlug: "tiet-kiem-chi-phi-hieu-qua",
		title: {
			vi: "Đầu tư module theo giai đoạn: đủ dùng hôm nay, mở rộng ngày mai, không mua thừa",
			en: "Investing in modules stage by stage: enough for today, room for tomorrow, nothing wasted",
		},
		excerpt: {
			vi: "Mua trọn bộ tính năng “cho chắc” thường là cách tốn tiền nhất: trả cho module chưa dùng, đào tạo phức tạp và quy trình nặng nề. Lộ trình theo giai đoạn trên một lõi chung mới là tiết kiệm thật.",
			en: "Buying a full feature set “just in case” is often the most expensive path: paying for unused modules, complex training and heavy processes. A staged roadmap on one shared core is the real saving.",
		},
		date: "2026-12-09",
		readingMinutes: 6,
		image: "/images/mer-wide-pain-cost-saving.svg",
		imageAlt: {
			vi: "Lộ trình đầu tư module theo từng giai đoạn tăng trưởng",
			en: "Roadmap for investing in modules at each growth stage",
		},
		tags: ["nen-tang-core", "bao-cao", "bao-hanh-ho-tro"],
		moduleSlugs: ["platform-core", "customization-engine", "extension-sdk", "site-operations"],
		industrySlugs: ["nen-tang-tuy-bien", "ban-le-erp", "thoi-trang"],
		pain: {
			vi: "Không ít doanh nghiệp mua hệ thống theo tâm lý sợ thiếu: chọn gói nhiều tính năng nhất, bật mọi module ngay từ đầu, rồi nhân viên đối diện một admin rối rắm với hàng loạt màn hình không ai dùng. Tiền đã trả cho tính năng thừa, thời gian đào tạo bị pha loãng, quy trình bị ép theo những bước chưa cần thiết, trong khi những nhu cầu thật của giai đoạn hiện tại lại chưa được làm sâu. Vài năm sau, doanh nghiệp vẫn phải trả thêm để tùy biến đúng thứ mình cần.",
			en: "Many businesses buy systems out of fear of missing out: the biggest feature package, every module switched on from day one, and staff facing a confusing admin full of screens nobody uses. Money is spent on surplus features, training time is diluted, processes are forced through steps not yet needed, while the real needs of the current stage are never built deeply. A few years later, the business still pays extra to customise what it actually needs.",
		},
		rootCause: {
			vi: "Nguyên nhân là thiếu một lộ trình gắn tính năng với mốc vận hành cụ thể: khi nào thêm chi nhánh, khi nào mở kênh online, khi nào cần quản lý công nợ hay chăm sóc khách thân thiết. Khi không có mốc rõ ràng, quyết định mua dựa trên danh sách tính năng dài nhất thay vì bài toán của giai đoạn này. Một phần nữa do nhiều hệ thống đóng gói cứng, không thêm bớt module được, nên doanh nghiệp buộc phải mua trước cả tương lai vì sợ sau này không mở rộng nổi.",
			en: "The cause is the lack of a roadmap tying features to concrete operating milestones: when a branch is added, when an online channel opens, when receivables or loyalty management becomes necessary. Without clear milestones, buying decisions follow the longest feature list instead of this stage's problem. It also comes from rigidly packaged systems that cannot add or remove modules, forcing businesses to pre-buy the future for fear of being unable to expand later.",
		},
		trend: {
			vi: "Cách đầu tư hiện đại là nền tảng mô-đun: lõi bắt buộc giữ ổn định, pack ngành mang nghiệp vụ sẵn có, module chọn thêm bật khi đến mốc, lớp tùy biến chứa phần riêng của từng doanh nghiệp. Nhờ vậy ngân sách đi theo tăng trưởng thật, đội ngũ học từng phần một cách chắc chắn, và mỗi đợt đầu tư đều có bài toán cụ thể để đánh giá hiệu quả. Đây cũng là cách tránh chạy theo xu hướng tính năng ngắn hạn mà thị trường thổi phồng.",
			en: "The modern way to invest is a modular platform: a mandatory core for stability, industry packs carrying ready workflows, optional modules switched on at each milestone, and a custom layer holding what is unique to the business. Budget then follows real growth, the team learns each part properly, and every investment wave has a concrete problem against which to judge it. It is also how you avoid chasing short-lived feature trends the market hypes up.",
		},
		solution: {
			vi: "MER Platform được thiết kế đúng theo công thức đó: platform-core là lõi bắt buộc, pack ngành và module nghiệp vụ chọn thêm theo nhu cầu, customization-engine chứa tùy biến riêng mà không fork lõi, extension-sdk mở đường tích hợp khi cần, và site-operations quản lý việc bật, nâng cấp module theo từng website. Frontend code tay theo Figma tách khỏi backend qua API nên thêm module phía sau không phải làm lại giao diện khách hàng. Team Design/Dev/QA của MER cùng doanh nghiệp vẽ lộ trình giai đoạn, và có thể gặp trực tiếp tại Sài Gòn để chốt mốc đầu tư theo kế hoạch kinh doanh thật.",
			en: "MER Platform is designed exactly on that formula: platform-core as the mandatory core, industry packs and business modules chosen as needed, customization-engine holding bespoke work without forking the core, extension-sdk opening integrations when required, and site-operations managing module activation and upgrades per website. The Figma frontend is hand-coded and separated from the backend by API, so adding backend modules does not mean rebuilding the customer interface. MER's Design/Dev/QA team maps the staged roadmap with you, and can meet in person in Saigon to fix investment milestones against your real business plan.",
		},
		benefits: {
			vi: [
				"Ngân sách đi theo mốc tăng trưởng, không trả trước cho tính năng chưa dùng",
				"Nhân viên học sâu phần việc hiện tại thay vì lạc trong admin quá tải",
				"Thêm module trên cùng lõi dữ liệu, không chuyển đổi hay nhập lại dữ liệu",
				"Mỗi giai đoạn có bài toán và chỉ số riêng để quyết định đầu tư tiếp",
			],
			en: [
				"Budget follows growth milestones, with no pre-payment for unused features",
				"Staff learn today's work deeply instead of getting lost in an overloaded admin",
				"Modules are added on the same data core, with no migration or re-entry",
				"Each stage has its own problem and indicators to decide the next investment",
			],
		},
		cheapTrap: {
			vi: "Có hai bẫy đối nghịch cùng tốn tiền: mua thừa gói lớn nhất vì sợ thiếu, và mua rẻ nhất có thể rồi mỗi lần mở rộng lại phải đổi hệ thống. Cả hai đều xuất phát từ việc không có lộ trình. Phương án tiết kiệm nằm ở giữa: nền móng đủ chắc để lớn lên, phạm vi giai đoạn đầu đủ gọn để vận hành tốt, và chi phí mở rộng được nói rõ ngay từ đầu thay vì để bất ngờ về sau.",
			en: "Two opposite traps both waste money: over-buying the biggest package for fear of missing out, and buying the cheapest possible thing, then changing systems at every expansion. Both come from having no roadmap. The economical path sits in between: a foundation solid enough to grow on, a first stage lean enough to run well, and expansion costs stated clearly up front instead of surprising you later.",
		},
		checklist: {
			vi: [
				"Viết ra bài toán của 12 tháng tới và tính năng thật sự phục vụ bài toán đó",
				"Gắn mỗi module dự kiến với một mốc vận hành: chi nhánh, kênh bán, quy mô đội",
				"Hỏi rõ module có bật/tắt và nâng cấp riêng được không, dữ liệu có giữ nguyên không",
				"Yêu cầu báo giá tách giai đoạn đầu và chi phí mở rộng dự kiến của giai đoạn sau",
				"Đánh giá hiệu quả từng giai đoạn trước khi quyết định đầu tư giai đoạn tiếp theo",
			],
			en: [
				"Write down the next 12 months' problems and the features that truly serve them",
				"Tie each planned module to an operating milestone: branch, channel, team size",
				"Ask whether modules can be enabled, disabled and upgraded individually with data intact",
				"Require quotes split into stage one and expected expansion cost for later stages",
				"Evaluate each stage's effect before deciding to invest in the next",
			],
		},
		faq: [
			{
				question: {
					vi: "Thêm module sau này có phải làm lại website không?",
					en: "Will adding modules later mean rebuilding the website?",
				},
				answer: {
					vi: "Với MER thì không, vì module mới lắp vào cùng CORE và admin dùng chung, frontend theo Figma chỉ bổ sung phần hiển thị liên quan nếu cần. Điều kiện là ngay từ đầu hệ thống được dựng trên nền tảng mô-đun thay vì mã chắp vá.",
					en: "With MER, no: new modules plug into the same CORE and shared admin, and the Figma frontend only gains related display parts if needed. The condition is building on a modular platform from the start rather than patchwork code.",
				},
			},
			{
				question: {
					vi: "Làm sao biết giai đoạn đầu nên gồm những gì?",
					en: "How do we know what stage one should include?",
				},
				answer: {
					vi: "Bắt đầu từ quy trình đang gây tốn thời gian hoặc mất doanh thu rõ nhất, cộng phần nền bắt buộc như tài khoản, phân quyền, sao lưu và SEO cơ bản. MER khảo sát quy trình thật rồi đề xuất phạm vi gọn nhất giải quyết được bài toán đó.",
					en: "Start from the process most clearly wasting time or losing revenue, plus mandatory foundations such as accounts, permissions, backups and basic SEO. MER surveys your real processes and proposes the leanest scope that solves that problem.",
				},
			},
			{
				question: {
					vi: "Tùy biến riêng có làm mất khả năng nâng cấp chung không?",
					en: "Does bespoke customisation block shared upgrades?",
				},
				answer: {
					vi: "Không, nếu tùy biến nằm ở lớp riêng qua customization-engine thay vì sửa thẳng vào lõi. Đó là nguyên tắc không fork lõi của MER: lõi nâng cấp theo đợt cho mọi website, phần riêng của từng khách được giữ và kiểm tra tương thích.",
					en: "No, provided customisation lives in its own layer via customization-engine instead of edits inside the core. That is MER's no-core-fork principle: the core upgrades in waves for every website, while each client's bespoke layer is preserved and checked for compatibility.",
				},
			},
		],
	},
	{
		slug: "dau-hieu-bao-gia-website-re-bat-thuong-va-he-qua",
		categorySlug: "chon-team-dev-tranh-bay-gia-re",
		title: {
			vi: "Dấu hiệu báo giá website rẻ bất thường và hệ quả doanh nghiệp phải gánh",
			en: "Signs of an abnormally cheap website quote — and the consequences businesses carry",
		},
		excerpt: {
			vi: "Báo giá thấp hơn hẳn mặt bằng thường không phải món hời: nó thường thiếu khảo sát, thiếu kiểm thử, thiếu bảo trì và thiếu người chịu trách nhiệm. Đây là cách nhận diện trước khi ký.",
			en: "A quote far below the going range is rarely a bargain: it usually lacks discovery, testing, maintenance and accountability. Here is how to spot it before signing.",
		},
		date: "2026-12-08",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-cheap-trap.svg",
		imageAlt: {
			vi: "Bẫy giá rẻ ẩn sau một báo giá website thấp bất thường",
			en: "The cheap trap hidden behind an abnormally low website quote",
		},
		tags: ["website-figma", "bao-hanh-ho-tro", "bao-cao"],
		moduleSlugs: ["support-warranty", "site-operations", "architecture-operations"],
		industrySlugs: ["nen-tang-tuy-bien", "thuong-mai-dien-tu", "tin-tuc-noi-dung"],
		pain: {
			vi: "Kịch bản quen thuộc: doanh nghiệp nhận một báo giá thấp hơn hẳn các phương án còn lại, ký nhanh vì sợ lỡ cơ hội, rồi dự án bắt đầu phát sinh. Tính năng tưởng đã gồm hóa ra tính phí riêng, tiến độ trượt không lời giải thích, website ra mắt còn lỗi mà không ai nhận sửa, và khi cần hỗ trợ thì người làm đã chuyển việc hoặc mất liên lạc. Khoản tiết kiệm ban đầu biến thành chi phí sửa chữa, chậm ra mắt và mất niềm tin của khách hàng vào thương hiệu.",
			en: "The familiar script: a business receives a quote far below the others, signs quickly for fear of missing out, and then the extras begin. Features assumed included are billed separately, deadlines slip without explanation, the site launches with defects nobody accepts fixing, and when support is needed the builder has moved on or gone silent. The initial saving turns into repair costs, a delayed launch and lost customer trust in the brand.",
		},
		rootCause: {
			vi: "Một báo giá tử tế phải chứa những phần việc vô hình: khảo sát quy trình, thiết kế, lập trình frontend và backend, kiểm thử, bảo mật, sao lưu, đào tạo, bảo hành và bảo trì. Khi con số thấp bất thường, gần như chắc chắn một hoặc nhiều phần việc đó đã bị cắt bỏ hoặc làm qua loa: dùng theme có sẵn thay vì thiết kế riêng, bỏ qua kiểm thử, không có kế hoạch sao lưu, không cam kết bảo trì. Giá rẻ không tự nhiên sinh ra; nó được tạo bằng cách bỏ bớt việc mà doanh nghiệp sẽ phải trả sau.",
			en: "A proper quote contains invisible work: process discovery, design, frontend and backend development, testing, security, backups, training, warranty and maintenance. When the number is abnormally low, one or more of those parts has almost certainly been cut or skimmed: a ready-made theme instead of bespoke design, skipped testing, no backup plan, no maintenance commitment. Cheapness does not appear by magic; it is created by removing work the business will pay for later.",
		},
		trend: {
			vi: "Doanh nghiệp ngày càng chuyển từ hỏi “làm website bao nhiêu tiền” sang hỏi “tổng chi phí sở hữu và ai chịu trách nhiệm trong 3–5 năm tới”. Báo giá minh bạch theo hạng mục, phạm vi và điều kiện bảo trì rõ ràng, có lộ trình mở rộng, đang trở thành chuẩn để so sánh. Đây là thay đổi lành mạnh: nó buộc mọi nhà cung cấp cạnh tranh bằng năng lực và trách nhiệm dài hạn thay vì bằng con số thấp nhất ở ngày ký.",
			en: "Businesses increasingly move from asking “how much is a website” to asking “what is the total ownership cost and who is accountable over the next 3–5 years”. Transparent itemised quotes with clear scope and maintenance terms, plus an expansion roadmap, are becoming the comparison standard. This is a healthy shift: it forces every provider to compete on capability and long-term accountability instead of the lowest number on signing day.",
		},
		solution: {
			vi: "MER báo giá dựa trên khảo sát nhu cầu thật và khoảng tham khảo theo loại hệ thống — website 15–45 triệu, thương mại điện tử 35–120 triệu, ERP 90–350 triệu, app 80–300 triệu, platform 180–700 triệu tùy phạm vi — rồi tách rõ phần CORE, pack ngành, module và tùy biến theo Figma để doanh nghiệp thấy tiền đi vào đâu. Hệ thống code tay, không WordPress, có QA kiểm thử trước bàn giao và bảo trì dài hạn sau ra mắt qua support-warranty cùng site-operations. Nếu một báo giá khác thấp hơn hẳn, hãy yêu cầu họ liệt kê cùng các hạng mục đó; phần thiếu sẽ tự lộ ra.",
			en: "MER quotes from a real needs survey and reference ranges by system type — 15–45 million VND for a website, 35–120 million for e-commerce, 90–350 million for ERP, 80–300 million for an app, 180–700 million for a platform, depending on scope — then itemises CORE, industry pack, modules and Figma customisation so you can see where the money goes. Systems are hand-coded, no WordPress, QA-tested before handover, with long-term maintenance after launch through support-warranty and site-operations. If another quote is far lower, ask them to itemise the same headings; the missing parts will reveal themselves.",
		},
		benefits: {
			vi: [
				"Nhìn thấy tiền đi vào hạng mục nào, không còn so sánh mù giữa các con số",
				"Phạm vi, bảo hành và bảo trì rõ ràng trước khi ký, giảm phát sinh tranh cãi",
				"Có người chịu trách nhiệm dài hạn thay vì bàn giao xong là hết liên lạc",
				"Lộ trình mở rộng nói rõ từ đầu, không bị khóa vào hệ thống không lớn nổi",
			],
			en: [
				"See where the money goes, instead of blindly comparing headline numbers",
				"Scope, warranty and maintenance clear before signing, reducing disputes",
				"Long-term accountability instead of silence after handover",
				"An expansion roadmap stated up front, with no lock-in to a system that cannot grow",
			],
		},
		cheapTrap: {
			vi: "Dấu hiệu báo động gồm: báo giá gửi ngay mà không hỏi gì về quy trình, cam kết mọi tính năng trong thời gian ngắn khó tin, không nhắc bảo trì, sao lưu hay bảo mật, không có hợp đồng hay điều kiện bàn giao rõ ràng, và thúc ép đặt cọc nhanh vì “ưu đãi sắp hết”. Đừng ham rẻ và đừng chạy theo lời hứa xu hướng ngắn hạn; một hệ thống doanh nghiệp dùng nhiều năm cần được chọn bằng sự tỉnh táo, không bằng áp lực khuyến mãi.",
			en: "Warning signs include: a quote sent immediately without asking about your processes, every feature promised in an implausibly short time, no mention of maintenance, backups or security, no clear contract or handover terms, and pressure to deposit quickly because an “offer is ending”. Do not chase cheapness or short-lived trend promises; a system your business will use for years should be chosen calmly, not under promotional pressure.",
		},
		checklist: {
			vi: [
				"Yêu cầu báo giá tách hạng mục: khảo sát, thiết kế, frontend, backend, kiểm thử, đào tạo",
				"Hỏi rõ bảo hành, bảo trì, sao lưu và bảo mật gồm những gì, trong bao lâu",
				"Hỏi ai là người chịu trách nhiệm khi có lỗi sau ra mắt và liên lạc bằng cách nào",
				"Kiểm tra điều kiện bàn giao: dữ liệu, tài khoản quản trị, tài liệu hướng dẫn",
				"So sánh tổng chi phí 3–5 năm giữa các phương án, không chỉ giá xây dựng",
			],
			en: [
				"Require an itemised quote: discovery, design, frontend, backend, testing, training",
				"Ask exactly what warranty, maintenance, backups and security include, and for how long",
				"Ask who is accountable for post-launch defects and how they are contacted",
				"Check handover terms: data, admin accounts, user documentation",
				"Compare 3–5 year total cost across options, not just build price",
			],
		},
		faq: [
			{
				question: {
					vi: "Báo giá rẻ có phải lúc nào cũng xấu không?",
					en: "Is a cheap quote always bad?",
				},
				answer: {
					vi: "Không. Nếu phạm vi thật sự nhỏ, dùng pack ngành sẵn có và điều kiện bảo trì rõ ràng, giá hợp lý thấp là bình thường. Vấn đề là giá thấp bất thường so với cùng phạm vi, hoặc thấp vì cắt bỏ những phần việc thiết yếu mà không nói rõ.",
					en: "No. If the scope is genuinely small, uses a ready industry pack and has clear maintenance terms, a reasonably low price is normal. The problem is a price abnormally low for the same scope, or low because essential work was cut without saying so.",
				},
			},
			{
				question: {
					vi: "Đã lỡ ký với bên giá rẻ và dự án đang dở dang thì sao?",
					en: "What if we already signed with a cheap provider and the project is stuck?",
				},
				answer: {
					vi: "Hãy rà soát lại phạm vi đã thỏa thuận, tình trạng dữ liệu và tài khoản quản trị đang do ai nắm, rồi quyết định tiếp tục, thu hẹp phạm vi hay chuyển đổi có kế hoạch. MER có thể cùng đánh giá hiện trạng, kể cả gặp trực tiếp tại Sài Gòn, trước khi đề xuất hướng xử lý.",
					en: "Review the agreed scope, the state of your data and who holds the admin accounts, then decide whether to continue, narrow the scope or migrate with a plan. MER can assess the current state with you, including in person in Saigon, before proposing a way forward.",
				},
			},
			{
				question: {
					vi: "Vì sao MER không giảm giá bằng cách cắt kiểm thử hay bảo trì?",
					en: "Why will MER not cut price by removing testing or maintenance?",
				},
				answer: {
					vi: "Vì đó là những phần giữ hệ thống ổn định và an toàn sau ra mắt; cắt chúng chỉ chuyển chi phí và rủi ro sang doanh nghiệp. MER giảm chi phí bằng cách tái sử dụng CORE và pack ngành đã kiểm chứng, và thu hẹp phạm vi giai đoạn đầu cho đúng nhu cầu.",
					en: "Because those parts keep the system stable and secure after launch; cutting them only transfers cost and risk to your business. MER lowers cost by reusing a proven CORE and industry packs, and by scoping stage one tightly to real needs.",
				},
			},
		],
	},
	{
		slug: "chon-team-dev-design-dev-qa-bao-tri-thay-vi-mot-nguoi-lam-tat-ca",
		categorySlug: "chon-team-dev-tranh-bay-gia-re",
		title: {
			vi: "Chọn team dev đủ Design/Dev/QA và bảo trì, thay vì một người làm tất cả",
			en: "Choosing a dev team with Design, Dev, QA and maintenance, instead of one person doing everything",
		},
		excerpt: {
			vi: "Một người giỏi có thể làm website nhỏ, nhưng hệ thống vận hành doanh nghiệp cần thiết kế, lập trình, kiểm thử và bảo trì là những vai trò khác nhau — và cần người thay thế khi có sự cố.",
			en: "One talented person can build a small website, but a business operations system needs design, development, testing and maintenance as distinct roles — plus cover when something goes wrong.",
		},
		date: "2026-12-07",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-saigon-consult.svg",
		imageAlt: {
			vi: "Gặp trực tiếp đội phát triển tại Sài Gòn để trao đổi dự án",
			en: "Meeting the development team in person in Saigon to discuss a project",
		},
		tags: ["website-figma", "bao-hanh-ho-tro", "nen-tang-core"],
		moduleSlugs: ["support-warranty", "architecture-operations", "site-operations"],
		industrySlugs: ["nen-tang-tuy-bien", "ban-le-erp", "my-pham-lam-dep"],
		pain: {
			vi: "Rất nhiều dự án bắt đầu thuận lợi với một cá nhân đa năng: vừa thiết kế, vừa code, vừa hỗ trợ. Khó khăn xuất hiện khi hệ thống lớn lên hoặc người đó bận, ốm, đổi việc: lỗi không ai xử lý kịp, tính năng mới chờ vô hạn, kiến thức về hệ thống nằm trong đầu một người và không có tài liệu. Doanh nghiệp khi đó mới nhận ra mình không chỉ mua một website, mà đang phụ thuộc vào lịch trình và trí nhớ của một cá nhân duy nhất.",
			en: "Many projects start smoothly with one versatile individual: designing, coding and supporting all at once. Trouble arrives when the system grows or that person is busy, ill or changes jobs: defects wait, new features queue indefinitely, and system knowledge lives in one head with no documentation. The business then realises it did not just buy a website — it depends on one individual's schedule and memory.",
		},
		rootCause: {
			vi: "Thiết kế trải nghiệm, lập trình frontend, lập trình backend, kiểm thử chất lượng và vận hành bảo trì là những chuyên môn khác nhau, và kiểm thử đặc biệt cần một đôi mắt không phải người vừa viết mã. Một người làm tất cả buộc phải cắt góc ở khâu nào đó: thường là kiểm thử, tài liệu và bảo mật — những thứ chỉ lộ hậu quả khi hệ thống đã vận hành thật. Thêm vào đó là rủi ro tập trung: không có người dự phòng, không có quy trình bàn giao nội bộ, không có ai kiểm tra chéo quyết định kỹ thuật.",
			en: "Experience design, frontend development, backend development, quality testing and maintenance operations are different specialisms, and testing especially needs eyes other than the person who just wrote the code. One person doing everything must cut corners somewhere: usually testing, documentation and security — the very things whose consequences only appear in real operation. Add concentration risk: no backup person, no internal handover process, nobody cross-checking technical decisions.",
		},
		trend: {
			vi: "Xu hướng bền vững là doanh nghiệp chọn đối tác theo năng lực đội ngũ và cam kết đồng hành dài hạn, thay vì chỉ nhìn giá hoặc một hồ sơ cá nhân ấn tượng. Đội đủ vai trò, quy trình rõ ràng, kiểm thử độc lập và bảo trì theo thỏa thuận giúp hệ thống ổn định qua nhiều năm và nhiều đợt mở rộng. Với dự án quan trọng, khả năng gặp trực tiếp, trao đổi thẳng thắn về rủi ro và lộ trình cũng là một phần của năng lực đó.",
			en: "The lasting trend is choosing a partner by team capability and long-term commitment, rather than price alone or one impressive individual profile. A team with full roles, clear process, independent testing and agreed maintenance keeps a system stable across years and expansion waves. For important projects, being able to meet in person and discuss risks and roadmaps frankly is part of that capability.",
		},
		solution: {
			vi: "MER vận hành theo mô hình team: Leader điều phối, Design dựng giao diện theo Figma, Dev code tay frontend và backend tách rõ qua API trên nền CORE + pack ngành + module thật, QA kiểm thử trước bàn giao, và bảo trì dài hạn sau ra mắt được theo dõi qua support-warranty cùng site-operations. Kiến thức hệ thống nằm trong mã nguồn có chuẩn, tài liệu module và quy trình của đội, không nằm trong trí nhớ một người. Doanh nghiệp ở Sài Gòn có thể gặp trực tiếp team để trao đổi nhu cầu, xem cách làm việc và chốt lộ trình trước khi quyết định.",
			en: "MER works as a team: a Leader coordinating, Design building the interface in Figma, Dev hand-coding frontend and backend cleanly separated by API on a CORE + industry pack + real modules foundation, QA testing before handover, and long-term maintenance after launch tracked through support-warranty and site-operations. System knowledge lives in standardised code, module documentation and team process, not in one person's memory. Businesses in Saigon can meet the team in person to discuss needs, see how we work and agree a roadmap before deciding.",
		},
		benefits: {
			vi: [
				"Mỗi khâu có người chuyên trách, kiểm thử độc lập với người viết mã",
				"Không phụ thuộc một cá nhân: có người thay thế khi sự cố hoặc vắng mặt",
				"Kiến thức hệ thống được ghi lại trong mã nguồn chuẩn và tài liệu module",
				"Bảo trì dài hạn có quy trình và người chịu trách nhiệm rõ ràng",
			],
			en: [
				"Each stage has a dedicated owner, with testing independent of the coder",
				"No single-person dependency: cover exists for incidents and absence",
				"System knowledge recorded in standardised code and module documentation",
				"Long-term maintenance with a clear process and accountable owners",
			],
		},
		cheapTrap: {
			vi: "Phương án một người làm tất cả thường rẻ hơn trên báo giá vì nó không chứa chi phí kiểm thử độc lập, tài liệu, dự phòng nhân sự và bảo trì bài bản. Doanh nghiệp tiết kiệm được một khoản nhỏ ở đầu, rồi trả bằng thời gian chờ đợi, lỗi lọt ra vận hành và rủi ro mất người giữ hệ thống. Với website giới thiệu đơn giản, mô hình gọn nhẹ có thể đủ; với hệ thống gắn với doanh thu và dữ liệu, đừng đánh đổi sự ổn định dài hạn lấy chênh lệch giá ban đầu.",
			en: "The one-person-does-everything option is usually cheaper on paper because it contains no cost for independent testing, documentation, staff cover or proper maintenance. The business saves a little up front, then pays in waiting time, defects reaching operations and the risk of losing the person who holds the system. For a simple brochure site a lean model may suffice; for a system tied to revenue and data, do not trade long-term stability for an initial price difference.",
		},
		checklist: {
			vi: [
				"Hỏi đội gồm những vai trò nào: thiết kế, frontend, backend, QA, bảo trì",
				"Hỏi ai kiểm thử và kiểm thử những trường hợp nào trước khi bàn giao",
				"Hỏi khi người phụ trách chính vắng mặt, ai xử lý sự cố và trong bao lâu",
				"Hỏi tài liệu bàn giao gồm gì: hướng dẫn sử dụng, tài khoản, sao lưu, quy trình hỗ trợ",
				"Ưu tiên đối tác gặp trực tiếp được và nói rõ rủi ro, không chỉ hứa hẹn",
			],
			en: [
				"Ask what roles the team includes: design, frontend, backend, QA, maintenance",
				"Ask who tests, and which cases are tested before handover",
				"Ask who handles incidents when the main person is away, and how quickly",
				"Ask what handover includes: user guides, accounts, backups, support process",
				"Prefer a partner you can meet in person who states risks plainly, not only promises",
			],
		},
		faq: [
			{
				question: {
					vi: "Dự án nhỏ có cần cả một team không?",
					en: "Does a small project need a whole team?",
				},
				answer: {
					vi: "Không cần đội lớn, nhưng vẫn cần đủ vai trò theo quy mô: thiết kế rõ ràng, lập trình có chuẩn, kiểm thử trước bàn giao và người chịu trách nhiệm bảo trì. MER thu hẹp phạm vi giai đoạn đầu cho dự án nhỏ thay vì cắt bỏ các vai trò thiết yếu.",
					en: "Not a large team, but the roles still need covering at the right scale: clear design, standardised development, testing before handover and an accountable maintainer. MER narrows stage-one scope for small projects instead of cutting essential roles.",
				},
			},
			{
				question: {
					vi: "Làm sao đánh giá năng lực QA của một team dev?",
					en: "How can we judge a dev team's QA capability?",
				},
				answer: {
					vi: "Hãy hỏi họ kiểm thử những gì ngoài trường hợp đúng: dữ liệu sai, phân quyền, thanh toán thất bại, tải dữ liệu lớn, và cách họ ghi nhận lỗi trước bàn giao. Team nghiêm túc sẽ trả lời cụ thể bằng quy trình, không trả lời chung chung là “đã test kỹ”.",
					en: "Ask what they test beyond the happy path: invalid data, permissions, failed payments, large data volumes, and how defects are recorded before handover. A serious team answers with a concrete process, not a vague “we test thoroughly”.",
				},
			},
			{
				question: {
					vi: "MER có gặp trực tiếp để trao đổi trước khi ký không?",
					en: "Can we meet MER in person before signing?",
				},
				answer: {
					vi: "Có. MER ở Sài Gòn và sẵn sàng gặp trực tiếp để nghe nhu cầu, rà soát hiện trạng và bàn lộ trình, đặc biệt với dự án gắn với vận hành thật. Buổi gặp giúp hai bên hiểu nhau trước khi bất kỳ báo giá nào được chốt.",
					en: "Yes. MER is in Saigon and happy to meet in person to hear your needs, review the current state and discuss a roadmap, especially for projects tied to real operations. A meeting helps both sides understand each other before any quote is fixed.",
				},
			},
		],
	},
	{
		slug: "code-tay-theo-figma-hay-theme-plugin-chap-va-khi-mo-rong",
		categorySlug: "chon-team-dev-tranh-bay-gia-re",
		title: {
			vi: "Code tay theo Figma hay theme/plugin chắp vá: khác biệt lộ rõ khi mở rộng",
			en: "Hand-coding from Figma versus patchwork themes and plugins: the difference shows when you grow",
		},
		excerpt: {
			vi: "Theme và plugin giúp ra mắt nhanh lúc đầu, nhưng khi cần nghiệp vụ riêng, tốc độ, SEO và bảo mật, phần chắp vá bắt đầu chống lại doanh nghiệp. Code tay trên nền tảng module là hướng đi dài hạn.",
			en: "Themes and plugins launch quickly at first, but when you need bespoke workflows, speed, SEO and security, the patchwork starts working against you. Hand-coding on a modular platform is the long-term path.",
		},
		date: "2026-12-06",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-scattered-data.svg",
		imageAlt: {
			vi: "Dữ liệu và tính năng rời rạc do chắp vá nhiều plugin",
			en: "Scattered data and features from patching together many plugins",
		},
		tags: ["website-figma", "nen-tang-core", "bao-mat-du-lieu"],
		moduleSlugs: ["customization-engine", "platform-seo", "content-cms", "extension-sdk"],
		industrySlugs: ["tin-tuc-noi-dung", "thuong-mai-dien-tu", "my-pham-lam-dep"],
		pain: {
			vi: "Nhiều website khởi đầu bằng theme có sẵn và một loạt plugin cho từng tính năng: bán hàng một plugin, thanh toán một plugin, SEO một plugin, bảo mật một plugin. Ban đầu mọi thứ chạy được, nhưng khi doanh nghiệp cần quy trình riêng — giá theo nhóm khách, tồn kho nhiều chi nhánh, duyệt nội dung nhiều cấp — các plugin không khớp nhau, cập nhật một cái làm lỗi cái khác, tốc độ giảm dần và không ai dám chạm vào hệ thống nữa. Website từ tài sản thành gánh nặng phải né tránh.",
			en: "Many websites start with a ready-made theme and a plugin for every feature: one for selling, one for payments, one for SEO, one for security. At first everything runs, but when the business needs its own workflows — customer-group pricing, multi-branch stock, multi-level content approval — the plugins do not fit together, updating one breaks another, speed decays, and nobody dares touch the system. The website turns from an asset into a burden to work around.",
		},
		rootCause: {
			vi: "Theme và plugin được viết cho nhu cầu chung của số đông, bởi nhiều tác giả khác nhau, với chu kỳ cập nhật và mức bảo trì khác nhau. Mỗi plugin nạp thêm mã, thêm bảng dữ liệu và thêm bề mặt tấn công, trong khi nghiệp vụ riêng của doanh nghiệp phải uốn theo cách plugin đã định sẵn. Không có một kiến trúc thống nhất và không có một đội chịu trách nhiệm toàn hệ thống, nên mỗi lần mở rộng là một lần thỏa hiệp thêm, và nợ kỹ thuật tích lũy âm thầm.",
			en: "Themes and plugins are written for the common needs of the many, by many different authors, with different update cycles and maintenance levels. Each plugin adds code, data tables and attack surface, while the business's own workflows must bend to how the plugin was designed. With no unified architecture and no single team accountable for the whole system, every expansion is another compromise, and technical debt accumulates quietly.",
		},
		trend: {
			vi: "Hướng đi bền vững là tách frontend và backend rõ ràng: giao diện riêng theo thương hiệu, backend là hệ module có kiến trúc thống nhất, hai bên nối qua API có hợp đồng rõ. Cách này giữ website nhẹ và nhanh, SEO được kiểm soát từ cấu trúc, nghiệp vụ riêng nằm ở lớp tùy biến có chủ đích, và mở rộng là thêm module chứ không phải chồng thêm plugin. Đừng chạy theo xu hướng giao diện ngắn hạn của theme bán sẵn; thương hiệu và quy trình của doanh nghiệp mới là thứ cần được thể hiện đúng.",
			en: "The lasting direction is a clean frontend–backend separation: a bespoke brand interface, a backend of modules under one architecture, connected by an API with a clear contract. This keeps the site light and fast, SEO controlled from the structure, bespoke workflows in a deliberate custom layer, and growth a matter of adding modules rather than stacking plugins. Do not chase the short-lived interface trends of ready-made themes; your brand and processes are what need expressing correctly.",
		},
		solution: {
			vi: "MER code tay toàn bộ, không WordPress: frontend dựng riêng theo Figma của từng khách, backend là CORE bắt buộc + pack ngành + module thật như content-cms cho nội dung, platform-seo cho SEO hệ thống, customization-engine cho nghiệp vụ riêng và extension-sdk cho tích hợp mở rộng. Mỗi dòng mã đều thuộc về một kiến trúc duy nhất và một team Design/Dev/QA chịu trách nhiệm, được kiểm thử trước bàn giao và bảo trì dài hạn sau ra mắt. Nhờ tái sử dụng nền tảng đã kiểm chứng, code tay không đồng nghĩa làm lại từ đầu hay chậm tiến độ.",
			en: "MER hand-codes everything, no WordPress: the frontend is built bespoke from each client's Figma, and the backend is a mandatory CORE + industry pack + real modules such as content-cms for content, platform-seo for system-wide SEO, customization-engine for bespoke workflows and extension-sdk for integrations. Every line of code belongs to one architecture and one accountable Design/Dev/QA team, tested before handover and maintained long-term after launch. Because a proven platform is reused, hand-coding does not mean starting from scratch or moving slowly.",
		},
		benefits: {
			vi: [
				"Giao diện đúng thương hiệu và quy trình riêng, không uốn theo theme có sẵn",
				"Website nhẹ, tốc độ và SEO kiểm soát được từ cấu trúc thay vì plugin vá víu",
				"Mở rộng bằng module trên cùng kiến trúc, không xung đột cập nhật chắp vá",
				"Một team chịu trách nhiệm toàn hệ thống, bảo trì dài hạn rõ ràng",
			],
			en: [
				"An interface true to your brand and workflows, not bent to a ready-made theme",
				"A light website with speed and SEO controlled from the structure, not patch plugins",
				"Growth through modules on one architecture, without patchwork update conflicts",
				"One team accountable for the whole system, with clear long-term maintenance",
			],
		},
		cheapTrap: {
			vi: "Theme/plugin chắp vá hấp dẫn vì giá khởi đầu thấp và ra mắt nhanh, nhưng chi phí thật nằm ở những năm sau: vá xung đột, thuê người gỡ rối, mất tốc độ và thứ hạng tìm kiếm, và cuối cùng làm lại khi không mở rộng nổi. Nếu nhu cầu chỉ là trang giới thiệu đơn giản ít thay đổi, cách làm gọn nhẹ có thể phù hợp; nhưng nếu website gắn với bán hàng, dữ liệu và tăng trưởng, ham rẻ ở khâu nền móng là khoản tiết kiệm đắt nhất.",
			en: "Patchwork themes and plugins tempt with low starting prices and fast launches, but the real cost sits in later years: fixing conflicts, hiring people to untangle, losing speed and search rankings, and finally rebuilding when growth becomes impossible. If the need is only a simple, rarely changed brochure page, a lean approach may fit; but if the website carries sales, data and growth, saving on the foundation is the most expensive saving of all.",
		},
		checklist: {
			vi: [
				"Liệt kê nghiệp vụ riêng mà theme/plugin có sẵn không đáp ứng đúng quy trình",
				"Hỏi hệ thống gồm bao nhiêu thành phần của bên thứ ba và ai bảo trì từng thành phần",
				"Hỏi khi cập nhật một thành phần làm lỗi thành phần khác, ai chịu trách nhiệm",
				"Đánh giá tốc độ, SEO và bảo mật trên cấu trúc thật, không chỉ giao diện mẫu",
				"Hỏi lộ trình mở rộng 2–3 năm tới sẽ thêm tính năng bằng cách nào",
			],
			en: [
				"List bespoke workflows that ready themes or plugins cannot match to your process",
				"Ask how many third-party components the system has and who maintains each",
				"Ask who is accountable when updating one component breaks another",
				"Judge speed, SEO and security on the real structure, not just a demo interface",
				"Ask how features will be added over the next 2–3 years of growth",
			],
		},
		faq: [
			{
				question: {
					vi: "Code tay theo Figma có chậm và đắt hơn dùng theme không?",
					en: "Is hand-coding from Figma slower and more expensive than a theme?",
				},
				answer: {
					vi: "Phần frontend riêng theo Figma cần thời gian thiết kế và lập trình thật, nhưng backend dùng lại CORE, pack ngành và module đã kiểm chứng nên tổng tiến độ không phải làm lại từ đầu. Chi phí nên so trên tổng chi phí sở hữu nhiều năm, không chỉ ngày ra mắt.",
					en: "A bespoke Figma frontend takes real design and development time, but the backend reuses a proven CORE, industry packs and modules, so the overall timeline is not a from-scratch build. Cost should be compared over years of ownership, not just launch day.",
				},
			},
			{
				question: {
					vi: "Website hiện tại đang chắp vá, có phải bỏ hết làm lại không?",
					en: "Our current site is patchwork — must we discard everything and rebuild?",
				},
				answer: {
					vi: "Chưa chắc. Cần rà soát dữ liệu, nội dung và phần nào còn giá trị để chuyển đổi có kế hoạch, giữ lại URL và SEO quan trọng. MER đánh giá hiện trạng trước rồi mới đề xuất chuyển đổi theo giai đoạn hay làm mới.",
					en: "Not necessarily. Data, content and anything still valuable should be reviewed for a planned migration, preserving important URLs and SEO. MER assesses the current state first, then proposes staged migration or a fresh build.",
				},
			},
			{
				question: {
					vi: "Không dùng plugin thì tích hợp bên ngoài xử lý thế nào?",
					en: "Without plugins, how are external integrations handled?",
				},
				answer: {
					vi: "Tích hợp được xây qua API và extension-sdk với hợp đồng rõ ràng, kiểm thử và ghi nhật ký, thay vì cài một plugin không rõ chất lượng. Cách này giúp doanh nghiệp biết chính xác dữ liệu nào đi đâu và ai chịu trách nhiệm khi tích hợp gặp sự cố.",
					en: "Integrations are built through APIs and extension-sdk with clear contracts, testing and logging, instead of installing a plugin of unknown quality. This lets the business know exactly which data goes where, and who is accountable when an integration fails.",
				},
			},
		],
	},
	{
		slug: "khong-backup-mat-du-lieu-khoi-phuc-the-nao",
		categorySlug: "bao-mat-du-lieu-doanh-nghiep",
		title: {
			vi: "Không backup, mất dữ liệu: khôi phục được bao nhiêu và phòng ngừa thế nào?",
			en: "No backup, lost data: how much can be recovered, and how to prevent it",
		},
		excerpt: {
			vi: "Sự cố ổ cứng, xóa nhầm, mã độc hay cập nhật lỗi đều có thể xóa sạch đơn hàng và dữ liệu khách. Backup chỉ có giá trị khi đã thử khôi phục thật.",
			en: "Disk failure, accidental deletion, malware or a bad update can wipe orders and customer data. A backup only has value when its restore has actually been tested.",
		},
		date: "2026-12-05",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-backup.svg",
		imageAlt: {
			vi: "Sao lưu dữ liệu và kiểm tra khôi phục hệ thống",
			en: "Data backup and system restore testing",
		},
		tags: ["bao-mat-du-lieu", "bao-hanh-ho-tro", "nen-tang-core"],
		moduleSlugs: ["site-operations", "architecture-operations", "audit-activity"],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "bat-dong-san"],
		pain: {
			vi: "Ngày dữ liệu biến mất thường đến không báo trước: máy chủ lỗi, nhân viên xóa nhầm một loạt bản ghi, mã độc mã hóa dữ liệu, hay một lần cập nhật hỏng làm hệ thống không khởi động được. Nếu không có bản sao lưu dùng được, doanh nghiệp mất đơn hàng đang xử lý, lịch sử khách hàng, công nợ và tồn kho — những thứ không thể tạo lại bằng cách làm lại website. Đội ngũ phải nhập lại từ giấy tờ, tin nhắn và trí nhớ, trong khi khách hàng vẫn đang chờ phản hồi.",
			en: "The day data disappears rarely announces itself: a server failure, a staff member bulk-deleting records, malware encrypting data, or a bad update leaving the system unable to start. Without a usable backup, the business loses orders in progress, customer history, receivables and stock — things that cannot be recreated by rebuilding a website. The team re-enters data from paperwork, messages and memory while customers are still waiting for answers.",
		},
		rootCause: {
			vi: "Nhiều doanh nghiệp nghĩ nhà cung cấp hạ tầng hoặc bên làm website “chắc đã lo backup”, nhưng không ai xác nhận backup gồm những gì, lưu ở đâu, giữ bao lâu và đã khôi phục thử chưa. Một bản sao lưu nằm cùng máy chủ với dữ liệu gốc, hoặc chưa từng được thử khôi phục, có thể hỏng đúng lúc cần nhất. Thiếu quy trình rõ ràng về tần suất sao lưu, nơi lưu tách biệt, người chịu trách nhiệm và kiểm tra định kỳ mới là gốc rễ, chứ không chỉ là sự cố kỹ thuật.",
			en: "Many businesses assume the infrastructure provider or website builder “must handle backups”, without confirming what is backed up, where it is stored, how long it is kept, or whether a restore has ever been tested. A backup sitting on the same server as the original data, or never restore-tested, can fail exactly when needed most. The root cause is the missing process — backup frequency, separate storage, an accountable owner and periodic checks — not only the technical incident.",
		},
		trend: {
			vi: "Chuẩn vận hành hiện đại coi sao lưu và khôi phục là một phần của sản phẩm, không phải việc phụ: sao lưu định kỳ tự động, lưu tách biệt khỏi hệ thống chính, giữ nhiều mốc thời gian, và kiểm tra khôi phục theo lịch để chắc chắn bản sao dùng được. Doanh nghiệp cũng cần xác định trước mức mất dữ liệu chấp nhận được và thời gian khôi phục mong muốn, để chọn tần suất sao lưu phù hợp với nhịp vận hành thật thay vì sao lưu cho có.",
			en: "Modern operations treat backup and recovery as part of the product, not an afterthought: scheduled automatic backups, storage separate from the main system, multiple restore points, and scheduled restore tests to prove copies work. Businesses should also decide in advance how much data loss is acceptable and how fast recovery must be, so backup frequency matches real operating rhythm instead of existing for show.",
		},
		solution: {
			vi: "Với MER Platform, vận hành website được quản lý qua site-operations và architecture-operations: sao lưu định kỳ, kiểm tra tính nguyên vẹn của từng website, nâng cấp theo đợt có ghi vết, và audit-activity lưu nhật ký thao tác quan trọng để truy vết khi có sự cố. Khi bàn giao, MER trao đổi rõ với khách hàng về phạm vi sao lưu, nơi lưu, thời gian giữ và quy trình khôi phục trong thỏa thuận dự án, đồng thời hướng dẫn đội vận hành cách phối hợp khi cần khôi phục. Mục tiêu là sự cố trở thành một quy trình đã chuẩn bị, không phải một thảm họa ứng biến.",
			en: "On MER Platform, website operations are managed through site-operations and architecture-operations: periodic backups, integrity checks per website, recorded upgrade waves, and audit-activity logging important actions for tracing when incidents occur. At handover, MER agrees clearly with the client on backup scope, storage location, retention and the restore process in the project agreement, and guides the operations team on how to coordinate a restore. The goal is for an incident to become a prepared procedure, not an improvised disaster.",
		},
		benefits: {
			vi: [
				"Khôi phục dữ liệu về mốc sao lưu gần nhất thay vì nhập lại từ trí nhớ",
				"Bản sao lưu được kiểm tra khôi phục, không phải niềm tin chưa kiểm chứng",
				"Nhật ký hoạt động giúp truy vết nguyên nhân và phạm vi ảnh hưởng",
				"Trách nhiệm sao lưu và khôi phục rõ ràng trong thỏa thuận vận hành",
			],
			en: [
				"Restore data to the latest backup point instead of re-entering from memory",
				"Backups that are restore-tested, not unverified hope",
				"Activity logs that help trace cause and scope of impact",
				"Clear backup and recovery responsibilities in the operating agreement",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là chọn gói hạ tầng hoặc báo giá làm website cắt bỏ sao lưu, giám sát và bảo trì để con số trông thấp, rồi coi đó là tiết kiệm. Chi phí sao lưu bài bản nhỏ hơn rất nhiều so với một lần mất dữ liệu đơn hàng và công nợ, nhưng khoản tiết kiệm giả này chỉ lộ ra vào ngày sự cố — lúc không còn cơ hội sửa sai. Đừng ham rẻ ở đúng phần bảo vệ tài sản dữ liệu của doanh nghiệp.",
			en: "The cheap trap is choosing hosting or a website quote that cuts backups, monitoring and maintenance to make the number look low, and calling that saving. Proper backups cost far less than one loss of order and receivables data, but this false saving only reveals itself on incident day — when there is no chance to redo it. Do not save money on the very part that protects your business's data assets.",
		},
		checklist: {
			vi: [
				"Xác nhận backup gồm dữ liệu, tệp tin và cấu hình nào, tần suất ra sao",
				"Đảm bảo bản sao lưu nằm tách biệt khỏi máy chủ chính và giữ nhiều mốc thời gian",
				"Yêu cầu khôi phục thử định kỳ và ghi lại kết quả, không chỉ xem lịch sao lưu",
				"Thống nhất mức mất dữ liệu chấp nhận được và thời gian khôi phục mong muốn",
				"Ghi rõ người chịu trách nhiệm sao lưu, khôi phục và cách liên lạc khi sự cố",
			],
			en: [
				"Confirm what data, files and configuration are backed up, and how often",
				"Ensure backups sit separately from the main server with multiple restore points",
				"Require periodic test restores with recorded results, not just a backup schedule",
				"Agree acceptable data loss and target recovery time",
				"Record who owns backup and recovery, and how to reach them in an incident",
			],
		},
		faq: [
			{
				question: {
					vi: "Mất dữ liệu rồi, không có backup thì còn khôi phục được không?",
					en: "If data is lost with no backup, can anything be recovered?",
				},
				answer: {
					vi: "Tùy nguyên nhân và hạ tầng, đôi khi còn dấu vết ở nhật ký, email xác nhận đơn, sao kê thanh toán hoặc bản xuất dữ liệu cũ. MER có thể hỗ trợ rà soát các nguồn còn lại, nhưng không ai nên cam kết khôi phục toàn bộ khi không có bản sao lưu — đó là lý do phòng ngừa quan trọng hơn chữa cháy.",
					en: "Depending on the cause and infrastructure, traces may remain in logs, order confirmation emails, payment statements or old data exports. MER can help review remaining sources, but nobody should promise full recovery without a backup — which is why prevention matters more than firefighting.",
				},
			},
			{
				question: {
					vi: "Sao lưu bao lâu một lần là đủ?",
					en: "How often should backups run?",
				},
				answer: {
					vi: "Phụ thuộc nhịp phát sinh dữ liệu: hệ thống nhiều đơn mỗi ngày cần mốc sao lưu dày hơn website ít thay đổi. Câu hỏi đúng là doanh nghiệp chấp nhận mất dữ liệu của bao lâu, từ đó suy ra tần suất và thời gian giữ bản sao.",
					en: "It depends on how fast data is created: a system with many daily orders needs denser restore points than a rarely changed website. The right question is how much data loss the business can accept; frequency and retention follow from that.",
				},
			},
			{
				question: {
					vi: "Backup có thay thế được bảo mật không?",
					en: "Do backups replace security?",
				},
				answer: {
					vi: "Không. Sao lưu giúp khôi phục sau sự cố, còn phân quyền, cập nhật bảo mật và nhật ký hoạt động giúp ngăn sự cố và truy vết. Hai lớp này bổ sung cho nhau và đều cần có trong vận hành dài hạn.",
					en: "No. Backups enable recovery after an incident, while permissions, security updates and activity logs help prevent incidents and trace them. The two layers complement each other and both belong in long-term operations.",
				},
			},
		],
	},
	{
		slug: "phan-quyen-bao-mat-du-lieu-khach-hang-nhan-vien-nghi-viec",
		categorySlug: "bao-mat-du-lieu-doanh-nghiep",
		title: {
			vi: "Phân quyền bảo mật dữ liệu khách hàng, nhất là khi nhân viên nghỉ việc",
			en: "Permissioning customer data securely, especially when staff leave",
		},
		excerpt: {
			vi: "Dùng chung một tài khoản quản trị, nhân viên nghỉ vẫn còn quyền truy cập, ai cũng xuất được danh sách khách — những lỗ hổng này nguy hiểm hơn nhiều so với hacker bên ngoài.",
			en: "One shared admin account, former staff still holding access, everyone able to export the customer list — these gaps are often more dangerous than outside hackers.",
		},
		date: "2026-12-04",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-approval-flow.svg",
		imageAlt: {
			vi: "Luồng phân quyền và phê duyệt truy cập dữ liệu khách hàng",
			en: "Permission and approval flow for customer data access",
		},
		tags: ["bao-mat-du-lieu", "nhan-su-phan-quyen", "khach-hang-crm"],
		moduleSlugs: ["user-accounts", "audit-activity", "platform-core"],
		industrySlugs: ["ban-le-erp", "my-pham-lam-dep", "bat-dong-san"],
		pain: {
			vi: "Ở nhiều doanh nghiệp, cả đội dùng chung một tài khoản quản trị, mật khẩu ghi ở nơi ai cũng biết, và nhân viên đã nghỉ vẫn đăng nhập được vào hệ thống chứa dữ liệu khách hàng, giá vốn và công nợ. Khi danh sách khách bị sao chép ra ngoài hoặc số liệu bị sửa mà không rõ ai sửa, doanh nghiệp không có cách truy vết và cũng không có cơ sở xử lý nội bộ. Rủi ro lớn nhất với dữ liệu thường không đến từ bên ngoài, mà từ quyền truy cập quá rộng và không thu hồi kịp thời.",
			en: "In many businesses, the whole team shares one admin account, the password is written where everyone knows it, and former staff can still sign in to the system holding customer data, cost prices and receivables. When a customer list is copied out or figures are changed with no idea who changed them, the business cannot trace it or handle it internally. The biggest data risk often comes not from outside, but from overly broad access that is not revoked in time.",
		},
		rootCause: {
			vi: "Nguyên nhân là phân quyền bị coi là việc kỹ thuật phụ, thay vì một phần của quản trị vận hành: không có vai trò rõ ràng theo vị trí, không có quy trình cấp và thu hồi quyền khi nhân sự thay đổi, không có nhật ký hoạt động để rà soát. Hệ thống chắp vá càng làm việc này khó hơn, vì mỗi công cụ một kiểu tài khoản và không nơi nào nhìn thấy toàn cảnh quyền truy cập của một con người trong doanh nghiệp.",
			en: "The cause is treating permissions as a minor technical detail instead of part of operational governance: no clear roles by position, no process to grant and revoke access as staff change, and no activity log to review. Patchwork systems make this harder, because every tool has its own account model and nowhere shows one person's full access across the business.",
		},
		trend: {
			vi: "Chuẩn quản trị hiện đại là nguyên tắc quyền tối thiểu: mỗi người chỉ thấy và sửa đúng phần việc của mình, tài khoản cá nhân thay cho tài khoản dùng chung, thao tác nhạy cảm như xuất dữ liệu hay sửa giá cần quyền riêng và được ghi nhật ký. Quy trình nhân sự và quy trình hệ thống phải đi cùng nhau: vào làm thì cấp quyền theo vai trò, chuyển vị trí thì điều chỉnh, nghỉ việc thì thu hồi ngay trong ngày.",
			en: "The modern governance standard is least-privilege: each person sees and edits only their part of the work, individual accounts replace shared ones, and sensitive actions such as exporting data or changing prices need specific permission and are logged. HR process and system process must move together: grant role-based access on joining, adjust on role change, revoke on the day someone leaves.",
		},
		solution: {
			vi: "MER Platform quản lý tài khoản và phân quyền theo vai trò qua user-accounts trên cùng lõi platform-core, để quyền truy cập nhất quán giữa các module thay vì mỗi nơi một kiểu. audit-activity ghi nhật ký thao tác quan trọng, giúp quản lý biết ai đã xem, sửa hay xuất dữ liệu nào và khi nào. Khi triển khai, MER cùng doanh nghiệp thiết kế ma trận vai trò theo vị trí thật — bán hàng, kho, kế toán, quản lý — và hướng dẫn quy trình cấp, thu hồi quyền gắn với thay đổi nhân sự, trong khuôn khổ bảo trì dài hạn sau bàn giao.",
			en: "MER Platform manages accounts and role-based permissions through user-accounts on the shared platform-core, so access is consistent across modules instead of differing per tool. audit-activity logs important actions, letting managers know who viewed, edited or exported which data and when. During implementation, MER designs the role matrix with you around real positions — sales, warehouse, accounting, management — and guides the grant-and-revoke process tied to staff changes, within long-term maintenance after handover.",
		},
		benefits: {
			vi: [
				"Mỗi nhân viên một tài khoản, quyền đúng phần việc, không dùng chung quản trị",
				"Thu hồi quyền ngay khi nghỉ việc hoặc chuyển vị trí, giảm rủi ro dữ liệu",
				"Thao tác nhạy cảm có nhật ký để truy vết và rà soát định kỳ",
				"Quyền nhất quán trên mọi module vì dùng chung một lõi tài khoản",
			],
			en: [
				"One account per person with role-right access, no shared admin",
				"Access revoked immediately on leaving or role change, reducing data risk",
				"Sensitive actions logged for tracing and periodic review",
				"Consistent permissions across modules from one shared account core",
			],
		},
		cheapTrap: {
			vi: "Hệ thống giá rẻ thường cắt bỏ phân quyền chi tiết và nhật ký hoạt động vì đó là phần “không nhìn thấy” khi demo. Doanh nghiệp chỉ phát hiện thiếu sót khi dữ liệu khách bị mang đi hoặc số liệu bị sửa không rõ thủ phạm, lúc đó không còn bằng chứng để xử lý. Bảo mật dữ liệu không phải tính năng trang trí; cắt nó để rẻ hơn là tiết kiệm bằng tài sản khách hàng của chính doanh nghiệp.",
			en: "Cheap systems often cut detailed permissions and activity logs because they are the invisible part in a demo. The business discovers the gap only when customer data walks out or figures change with no culprit, by which time there is no evidence to act on. Data security is not a decorative feature; cutting it to be cheaper means saving money with your own customer assets.",
		},
		checklist: {
			vi: [
				"Bỏ tài khoản dùng chung, mỗi nhân viên một tài khoản cá nhân có mật khẩu riêng",
				"Lập ma trận vai trò: vị trí nào xem, sửa, xuất được dữ liệu nào",
				"Gắn quy trình cấp và thu hồi quyền với vào làm, chuyển vị trí, nghỉ việc",
				"Bật nhật ký hoạt động cho thao tác nhạy cảm và rà soát định kỳ",
				"Rà soát toàn bộ tài khoản cũ, đặc biệt người đã nghỉ, ngay trong tuần này",
			],
			en: [
				"End shared accounts; give each person an individual account and password",
				"Build a role matrix: which position can view, edit and export which data",
				"Tie grant and revoke steps to joining, role changes and leaving",
				"Enable activity logging for sensitive actions and review it periodically",
				"Audit all old accounts this week, especially people who have left",
			],
		},
		faq: [
			{
				question: {
					vi: "Đội nhỏ vài người có cần phân quyền chi tiết không?",
					en: "Does a small team of a few people need detailed permissions?",
				},
				answer: {
					vi: "Vẫn cần tài khoản cá nhân và phân biệt quyền nhạy cảm như xuất dữ liệu, sửa giá, xem công nợ. Quy mô nhỏ giúp việc này đơn giản hơn, và thói quen đúng từ đầu tránh phải sửa lại khi đội lớn lên.",
					en: "Individual accounts and separation of sensitive rights such as data export, price changes and receivables viewing are still needed. Small scale makes this simpler, and right habits from the start avoid rework as the team grows.",
				},
			},
			{
				question: {
					vi: "Nhân viên nghỉ việc cần thu hồi những quyền gì?",
					en: "What access must be revoked when someone leaves?",
				},
				answer: {
					vi: "Tài khoản hệ thống, email công ty, quyền vào các công cụ bán hàng, kho dữ liệu và nhóm trao đổi nội bộ, đồng thời đổi mật khẩu các tài khoản dùng chung nếu còn tồn tại. Việc này nên hoàn tất trong ngày nghỉ việc và có người chịu trách nhiệm kiểm tra.",
					en: "System accounts, company email, access to sales tools, data stores and internal groups, plus changing passwords on any remaining shared accounts. This should complete on the leaving day, with someone accountable for checking it.",
				},
			},
			{
				question: {
					vi: "Nhật ký hoạt động có làm nhân viên khó chịu không?",
					en: "Will activity logs upset staff?",
				},
				answer: {
					vi: "Nếu được giải thích đúng, nhật ký bảo vệ cả nhân viên: khi có sai sót, dữ liệu cho thấy ai làm gì để xử lý công bằng thay vì nghi ngờ lẫn nhau. Minh bạch về mục đích rà soát là chìa khóa để đội ngũ chấp nhận.",
					en: "Explained properly, logs protect staff too: when something goes wrong, data shows who did what so it can be handled fairly instead of mutual suspicion. Transparency about the review purpose is the key to team acceptance.",
				},
			},
		],
	},
	{
		slug: "phu-thuoc-plugin-nen-tang-quyen-so-huu-du-lieu-ma-nguon",
		categorySlug: "bao-mat-du-lieu-doanh-nghiep",
		title: {
			vi: "Phụ thuộc plugin, nền tảng bên ngoài: quyền sở hữu dữ liệu và mã nguồn cần rõ từ đầu",
			en: "Depending on external plugins and platforms: data and source-code ownership must be clear from the start",
		},
		excerpt: {
			vi: "Dữ liệu khách, nội dung và quy trình của doanh nghiệp nằm trong hệ thống của ai, xuất ra được không, mã nguồn thuộc về ai — những câu hỏi này cần trả lời trong thỏa thuận, không phải khi muốn rời đi.",
			en: "Whose system holds your customer data, content and processes, can it be exported, and who owns the source code — these questions need answers in the agreement, not when you want to leave.",
		},
		date: "2026-12-03",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-maintenance.svg",
		imageAlt: {
			vi: "Bảo trì dài hạn và quyền kiểm soát hệ thống của doanh nghiệp",
			en: "Long-term maintenance and business control of its system",
		},
		tags: ["bao-mat-du-lieu", "nen-tang-core", "bao-hanh-ho-tro"],
		moduleSlugs: ["extension-sdk", "platform-core", "architecture-operations", "audit-activity"],
		industrySlugs: ["nen-tang-tuy-bien", "tin-tuc-noi-dung", "thuong-mai-dien-tu"],
		pain: {
			vi: "Nhiều doanh nghiệp chỉ đặt câu hỏi về quyền sở hữu khi đã muốn rời đi: dữ liệu khách và đơn hàng xuất ra có đầy đủ không, nội dung và hình ảnh lấy lại được không, tên miền và tài khoản quản trị do ai nắm, mã nguồn tùy biến có được bàn giao không. Nếu mọi thứ nằm trong nền tảng đóng hoặc plugin của bên thứ ba mà thỏa thuận không nói rõ, doanh nghiệp có thể phải trả phí để lấy lại dữ liệu của chính mình, hoặc chấp nhận mất một phần lịch sử vận hành khi chuyển đổi.",
			en: "Many businesses only ask about ownership when they already want to leave: can customer and order data be exported in full, can content and images be retrieved, who holds the domain and admin accounts, is bespoke source code handed over. If everything sits inside a closed platform or third-party plugins with an unclear agreement, the business may pay to retrieve its own data, or accept losing part of its operating history when migrating.",
		},
		rootCause: {
			vi: "Nguyên nhân là lúc ký kết, doanh nghiệp tập trung vào tính năng và giá, còn điều khoản về dữ liệu, mã nguồn, xuất dữ liệu và chấm dứt hợp tác bị bỏ qua vì “chưa cần”. Về kỹ thuật, hệ thống chắp vá plugin khiến dữ liệu nằm rải rác trong nhiều cấu trúc khác nhau, xuất ra không đồng nhất; nền tảng đóng thì giới hạn sẵn khả năng xuất và tích hợp. Khi không có thỏa thuận và không có kiến trúc mở, quyền kiểm soát thực tế thuộc về bên nắm hệ thống, bất kể doanh nghiệp nghĩ gì.",
			en: "The cause is that at signing, businesses focus on features and price, while clauses on data, source code, export and termination are skipped as “not needed yet”. Technically, patchwork plugin systems scatter data across many different structures with inconsistent export; closed platforms limit export and integration by design. Without an agreement and an open architecture, practical control belongs to whoever holds the system, whatever the business assumes.",
		},
		trend: {
			vi: "Xu hướng lành mạnh là minh bạch sở hữu ngay từ đầu: dữ liệu và nội dung của khách thuộc về khách, khả năng xuất dữ liệu được nói rõ, tích hợp qua API mở thay vì khóa chặt, và phạm vi quyền với mã nguồn nền tảng hay phần tùy biến được ghi trong thỏa thuận. Doanh nghiệp cũng ngày càng cân nhắc rủi ro phụ thuộc: nhà cung cấp ngừng sản phẩm, đổi chính sách giá, hay plugin bị bỏ bảo trì đều là kịch bản cần có đường lui.",
			en: "The healthy trend is ownership transparency from the start: customer data and content belong to the customer, export capability is stated clearly, integration happens through open APIs instead of lock-in, and rights over platform code versus bespoke work are written into the agreement. Businesses also increasingly weigh dependency risk: a provider discontinuing a product, changing pricing policy, or a plugin going unmaintained are scenarios that need an exit path.",
		},
		solution: {
			vi: "MER nêu rõ nguyên tắc trong chính sách của mình: dữ liệu, nội dung và thông tin kinh doanh của khách hàng thuộc về khách hàng, MER hỗ trợ xuất dữ liệu theo thỏa thuận khi dừng sử dụng; nền tảng MER, lõi CORE và thành phần dùng chung thuộc quyền của MER và được cung cấp sử dụng theo phạm vi dự án; frontend riêng theo Figma và nội dung khách cung cấp xử lý theo thỏa thuận bàn giao từng dự án. Về kỹ thuật, hệ thống code tay trên CORE + pack ngành + module thật, tích hợp qua API và extension-sdk có ghi nhật ký, giúp doanh nghiệp biết dữ liệu đi đâu và giữ đường chuyển đổi khả thi. Đây là nguyên tắc vận hành của MER, không phải tư vấn pháp lý; điều khoản cụ thể luôn được hai bên ghi rõ trong thỏa thuận của từng dự án.",
			en: "MER states its principles plainly in its own policies: customers' data, content and business information belong to the customers, and MER supports data export as agreed when use ends; the MER platform, CORE and shared components belong to MER and are provided for use within the project scope; the bespoke Figma frontend and customer-provided content are handled under each project's handover agreement. Technically, systems are hand-coded on CORE + industry packs + real modules, with integrations through APIs and extension-sdk with logging, so the business knows where data goes and keeps a feasible migration path. These are MER's operating principles, not legal advice; specific terms are always recorded by both sides in each project's agreement.",
		},
		benefits: {
			vi: [
				"Biết rõ dữ liệu thuộc về ai và xuất ra được ở mức nào ngay từ khi ký",
				"Giảm rủi ro bị khóa chặt khi nhà cung cấp đổi chính sách hoặc ngừng sản phẩm",
				"Tích hợp qua API mở có nhật ký, thay vì plugin không rõ dữ liệu đi đâu",
				"Thỏa thuận bàn giao rõ ràng cho frontend riêng và phần tùy biến của khách",
			],
			en: [
				"Know who owns the data and how far export goes, right from signing",
				"Lower lock-in risk if a provider changes policy or discontinues a product",
				"Integration through open, logged APIs instead of plugins with unclear data flows",
				"Clear handover terms for the bespoke frontend and client customisation",
			],
		},
		cheapTrap: {
			vi: "Nền tảng hoặc plugin giá rẻ, thậm chí miễn phí lúc đầu, thường thu hồi chi phí bằng cách khóa dữ liệu, tính phí xuất dữ liệu, hoặc buộc nâng cấp gói khi doanh nghiệp đã phụ thuộc. Cái giá thật chỉ xuất hiện khi muốn rời đi hoặc mở rộng vượt giới hạn của họ. Trước khi ham rẻ, hãy hỏi chi phí thoát ra là bao nhiêu; một hệ thống không cho bạn rời đi một cách tử tế thì không hề rẻ.",
			en: "Cheap or even free platforms and plugins often recover their cost by locking in data, charging for export, or forcing package upgrades once the business depends on them. The real price appears only when you want to leave or grow beyond their limits. Before chasing cheapness, ask what the exit cost is; a system that will not let you leave gracefully is not cheap at all.",
		},
		checklist: {
			vi: [
				"Hỏi dữ liệu và nội dung thuộc về ai, xuất ra được những gì, định dạng nào",
				"Xác nhận tên miền, tài khoản quản trị và hạ tầng do doanh nghiệp nắm giữ",
				"Ghi rõ trong thỏa thuận quyền với mã nguồn nền tảng và phần tùy biến riêng",
				"Hỏi kịch bản nhà cung cấp ngừng sản phẩm hoặc plugin hết bảo trì sẽ xử lý ra sao",
				"Ưu tiên tích hợp qua API mở có nhật ký thay vì phụ thuộc plugin đóng",
			],
			en: [
				"Ask who owns data and content, what can be exported and in which formats",
				"Confirm the domain, admin accounts and infrastructure are held by the business",
				"Record rights over platform code and bespoke customisation in the agreement",
				"Ask how provider discontinuation or unmaintained plugins would be handled",
				"Prefer open, logged API integration over closed plugin dependency",
			],
		},
		faq: [
			{
				question: {
					vi: "Dữ liệu của doanh nghiệp trên MER có xuất ra được không?",
					en: "Can our business data on MER be exported?",
				},
				answer: {
					vi: "Theo nguyên tắc MER công bố, dữ liệu của khách hàng thuộc về khách hàng và khi dừng sử dụng, MER hỗ trợ xuất dữ liệu theo thỏa thuận của dự án. Phạm vi và định dạng cụ thể nên được ghi rõ trong thỏa thuận ngay từ đầu để hai bên cùng yên tâm.",
					en: "Under MER's published principles, customer data belongs to the customer, and when use ends MER supports exporting it under the project agreement. The specific scope and formats should be recorded in the agreement from the start so both sides are clear.",
				},
			},
			{
				question: {
					vi: "Mã nguồn nền tảng MER có thuộc về khách hàng không?",
					en: "Does MER platform source code belong to the customer?",
				},
				answer: {
					vi: "Nền tảng MER, lõi CORE và thành phần dùng chung thuộc quyền của MER, được cung cấp cho khách sử dụng theo phạm vi dự án; frontend riêng theo Figma và nội dung của khách xử lý theo thỏa thuận bàn giao. MER nói rõ điều này từ đầu thay vì để doanh nghiệp tự suy đoán.",
					en: "The MER platform, CORE and shared components belong to MER and are provided for customer use within the project scope; the bespoke Figma frontend and customer content are handled under the handover agreement. MER states this up front instead of leaving businesses to assume.",
				},
			},
			{
				question: {
					vi: "Bài viết này có phải tư vấn pháp lý về quyền sở hữu không?",
					en: "Is this article legal advice on ownership rights?",
				},
				answer: {
					vi: "Không. Đây là chia sẻ nguyên tắc vận hành và những câu hỏi doanh nghiệp nên đặt ra khi chọn nền tảng. Điều khoản cụ thể cần được hai bên ghi trong thỏa thuận dự án, và với vấn đề pháp lý chuyên sâu, doanh nghiệp nên tham khảo ý kiến chuyên gia pháp lý của mình.",
					en: "No. This shares operating principles and questions businesses should ask when choosing a platform. Specific terms belong in the project agreement between both sides, and for in-depth legal questions businesses should consult their own legal advisers.",
				},
			},
		],
	},
];
