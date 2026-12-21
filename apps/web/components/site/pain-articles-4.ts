// Nội dung nỗi đau khách hàng (đợt 4): giá làm website, app và ERP tại
// Việt Nam — "ngon bổ rẻ", vì sao báo giá chênh nhau nhiều lần, và tiền
// nằm ở đâu từ mức vài triệu tới vài tỷ. Song ngữ vi/en tương đương;
// khoảng giá thị trường chỉ là bối cảnh tham khảo theo phạm vi, không
// nêu tên đơn vị nào, không phải báo giá cố định và không cam kết con
// số tiết kiệm cụ thể.
import type { PainArticle } from "./pain-types";

export const PAIN_ARTICLES_4: PainArticle[] = [
	{
		slug: "ngon-bo-re-lam-website-rui-ro-gi",
		categorySlug: "chon-team-dev-tranh-bay-gia-re",
		title: {
			vi: "“Ngon bổ rẻ” khi làm website: rủi ro thật nằm ở đâu?",
			en: "“Good, rich and cheap” when building a website: where does the real risk sit?",
		},
		excerpt: {
			vi: "Giá rẻ không tự nó là xấu — một phạm vi hẹp làm đúng vẫn rẻ và tốt. Rủi ro nằm ở chỗ báo giá rẻ nhưng hứa phạm vi rộng: phần bị cắt thường là thiết kế riêng, kiểm thử, bảo mật, SEO và bảo trì, đúng những thứ lộ ra sau ngày bàn giao.",
			en: "A low price is not bad in itself — a narrow scope done properly can still be cheap and good. The risk is a cheap quote promising a wide scope: what gets cut is usually bespoke design, testing, security, SEO and maintenance, exactly what surfaces after handover day.",
		},
		date: "2026-12-11",
		readingMinutes: 7,
		image: "/images/mer-wide-pain-cheap-trap.svg",
		imageAlt: {
			vi: "Cái bẫy giá rẻ khi làm website và chi phí phát sinh về sau",
			en: "The cheap-price trap in website building and the costs that follow",
		},
		tags: ["tranh-bay-gia-re", "tiet-kiem-chi-phi", "gia-lam-website", "website-gia-re"],
		moduleSlugs: ["platform-core", "customization-engine", "platform-seo", "support-warranty"],
		industrySlugs: ["nen-tang-tuy-bien", "thuong-mai-dien-tu", "ban-le-erp"],
		pain: {
			vi: "Câu chuyện quen thuộc: doanh nghiệp nhận báo giá website chỉ vài triệu, kèm lời hứa đủ thứ — giao diện đẹp như mẫu tham khảo, bán hàng, thanh toán, SEO, bảo hành dài. Ngày bàn giao, trang chủ nhìn cũng ổn. Nhưng vài tuần sau, sửa một dòng chữ phải chờ, thêm sản phẩm thì vỡ bố cục trên điện thoại, khách đặt hàng mà không ai nhận được thông báo, Google không thấy trang, và khi hỏi sửa thì câu trả lời là tính phí thêm hoặc “cái này không nằm trong gói”. Tiền rẻ ban đầu không mất đi; nó chuyển thành thời gian chờ, doanh thu hụt và cuối cùng là chi phí làm lại. Điều khiến chủ doanh nghiệp khó chịu nhất không phải số tiền đã trả, mà là cảm giác mình đã mua một thứ không dùng được cho việc kinh doanh thật.",
			en: "The familiar story: a business receives a website quote of only a few million VND, with promises of everything — a design as nice as the reference, selling, payments, SEO, long warranty. On handover day the homepage looks fine. But weeks later, changing one line of text means waiting, adding products breaks the mobile layout, customers place orders nobody is notified about, Google cannot find the pages, and asking for fixes brings extra charges or “that is not in the package”. The cheap money does not disappear; it turns into waiting time, lost revenue and eventually a rebuild. What frustrates owners most is not the amount paid, but the feeling of having bought something unusable for real business.",
		},
		rootCause: {
			vi: "Gốc rễ nằm ở phép tính đơn giản: một website tử tế tốn giờ của người thiết kế, lập trình viên và người kiểm thử. Khi báo giá thấp hơn nhiều so với số giờ đó, ai đó phải cắt bớt ở đâu đó — thường là dùng theme và plugin dựng sẵn chắp vá thay vì code theo thiết kế riêng, bỏ qua kiểm thử trên nhiều thiết bị, không làm SEO kỹ thuật, không sao lưu và bảo mật đúng cách, và không để lại người chịu trách nhiệm bảo trì. Trên thị trường Việt Nam hiện nay, website mẫu dựng sẵn thường ở khoảng 2–7,5 triệu, tầm trung khoảng 10–30 triệu, còn thiết kế riêng bài bản từ khoảng 40–100 triệu trở lên tùy phạm vi. Khoảng giá nào cũng có thể hợp lý; vấn đề chỉ xuất hiện khi một báo giá ở khoảng thấp nhất lại hứa kết quả của khoảng cao hơn. “Ngon bổ rẻ” vì thế không phải một mức giá, mà là một sự không khớp giữa giá và phạm vi được hứa.",
			en: "The root cause is simple arithmetic: a decent website takes hours from a designer, developers and a tester. When a quote sits far below those hours, something must be cut somewhere — usually patchwork themes and plugins instead of coding to a bespoke design, skipped testing across devices, no technical SEO, no proper backups or security, and nobody left accountable for maintenance. On today's Vietnamese market, template-based sites often sit around 2–7.5 million VND, mid-range builds around 10–30 million, and properly bespoke design from roughly 40–100 million upward depending on scope. Any of those ranges can be reasonable; trouble starts only when a quote from the lowest range promises the outcome of a higher one. “Good, rich and cheap” is therefore not a price level, but a mismatch between price and promised scope.",
		},
		trend: {
			vi: "Hướng đi bền vững không phải là “cứ đắt mới tốt”, mà là minh bạch phạm vi: rẻ vì phạm vi hẹp và nói rõ hẹp ở đâu, đắt vì có thiết kế riêng, nghiệp vụ riêng và bảo trì dài hạn. Doanh nghiệp ngày càng hỏi kỹ hơn trước khi ký: ai thiết kế, ai code, ai kiểm thử, bàn giao gồm những gì, sau bàn giao ai sửa lỗi và trong bao lâu. Đồng thời, cách làm nền tảng — lõi dùng chung, module chọn thêm, frontend riêng theo Figma — giúp một phạm vi nhỏ vẫn nằm trên nền móng mở rộng được, thay vì một website mẫu rẻ hôm nay rồi bỏ đi khi lớn lên. Rẻ đúng chỗ là tiết kiệm; rẻ bằng cách cắt nền móng là vay tiền của tương lai.",
			en: "The lasting direction is not “expensive means good”, but transparent scope: cheap because the scope is narrow and stated as such, expensive because there is bespoke design, bespoke workflows and long-term maintenance. Businesses increasingly ask sharper questions before signing: who designs, who codes, who tests, what exactly is handed over, and who fixes defects afterwards and for how long. At the same time, the platform approach — a shared core, optional modules, a bespoke Figma frontend — lets even a small scope sit on foundations that can grow, instead of a cheap template site thrown away when the business grows up. Cheap in the right place is saving; cheap by cutting foundations is borrowing from the future.",
		},
		solution: {
			vi: "MER nói thẳng khoảng neo của mình: rẻ nhất từ khoảng 3 triệu cho một phạm vi thật hẹp — ví dụ một trang giới thiệu gọn trên nền tảng có sẵn, nội dung và hình ảnh do khách chuẩn bị — và tăng dần theo phạm vi, tới vài tỷ cho ERP lớn nhiều module, nhiều chi nhánh và tích hợp sâu. Con số ước tính ban đầu chỉ để hình dung quy mô, không phải giá chốt; giá thật phụ thuộc yêu cầu cụ thể và được chốt rõ sau khảo sát. Cách MER giữ giá hợp lý không phải cắt kiểm thử hay bảo trì, mà là tái sử dụng platform-core và pack ngành đã có, chỉ code tay phần frontend theo Figma và tùy biến riêng qua customization-engine, kèm platform-seo cho nền SEO kỹ thuật và support-warranty cho bảo hành, bảo trì sau bàn giao. Team đủ Design/Dev/QA, ở Sài Gòn gặp trực tiếp được, để doanh nghiệp biết rõ mình trả tiền cho phần nào và phần nào chưa gồm.",
			en: "MER states its anchor plainly: from around 3 million VND at the cheapest for a genuinely narrow scope — for example a compact introduction page on the existing platform, with content and images prepared by the client — rising with scope, up to several billion for a large ERP with many modules, branches and deep integrations. Any initial estimate only pictures the scale; it is not a final price, and the real price depends on concrete requirements, fixed clearly after a survey. MER keeps prices reasonable not by cutting testing or maintenance, but by reusing the existing platform-core and industry packs, hand-coding only the Figma frontend and bespoke parts through customization-engine, with platform-seo for the technical SEO foundation and support-warranty for post-handover warranty and maintenance. The team covers Design/Dev/QA and can meet in person in Saigon, so you know exactly which parts you are paying for and which are not yet included.",
		},
		benefits: {
			vi: [
				"Biết rõ giá rẻ vì phạm vi hẹp ở đâu, không rẻ vì cắt kiểm thử và bảo trì",
				"Website nhỏ vẫn nằm trên nền tảng mở rộng được, không phải bỏ đi làm lại khi lớn lên",
				"Có team Design/Dev/QA chịu trách nhiệm rõ ràng sau bàn giao",
				"Ước tính sơ để hình dung quy mô, giá chốt minh bạch theo yêu cầu thật",
			],
			en: [
				"Know exactly where a low price comes from narrow scope, not cut testing and maintenance",
				"Even a small site sits on a platform that can grow, instead of being discarded later",
				"A Design/Dev/QA team clearly accountable after handover",
				"A rough estimate to picture scale, with the final price transparent to real requirements",
			],
		},
		cheapTrap: {
			vi: "Bẫy “ngon bổ rẻ” nguy hiểm nhất là lời hứa miệng không nằm trong văn bản: hứa SEO lên top, hứa bán hàng như sàn lớn, hứa sửa miễn phí trọn đời, nhưng hợp đồng chỉ ghi “làm website theo mẫu”. Khi sự cố xảy ra, mọi lời hứa đều biến thành tranh cãi. Một dấu hiệu khác là báo giá không tách được các phần: thiết kế, lập trình, nội dung, hosting, bảo trì đều gộp một con số tròn, để doanh nghiệp không biết mình thiếu phần nào. Nếu một mức giá nghe tốt đến mức không cần hỏi thêm, đó chính là lúc cần hỏi kỹ nhất: phần nào đã bị cắt để có giá này, và ai chịu trách nhiệm khi phần đó lộ ra?",
			en: "The most dangerous “good, rich and cheap” trap is verbal promises absent from writing: promises of top SEO rankings, marketplace-level selling, free lifetime fixes, while the contract only says “build a website from a template”. When something breaks, every promise becomes an argument. Another sign is a quote that cannot be split into parts: design, development, content, hosting and maintenance bundled into one round number, so you cannot tell what is missing. If a price sounds so good it needs no further questions, that is exactly when to ask hardest: what was cut to reach this price, and who is accountable when that cut shows?",
		},
		checklist: {
			vi: [
				"Yêu cầu báo giá tách rõ thiết kế, lập trình, nội dung, hosting và bảo trì",
				"Hỏi thẳng phần nào chưa gồm trong giá và chi phí bổ sung dự kiến là bao nhiêu",
				"Xác nhận ai thiết kế, ai code, ai kiểm thử và ai sửa lỗi sau bàn giao, trong bao lâu",
				"Kiểm tra website mẫu trên điện thoại, thử đặt hàng và tìm kiếm trên Google trước khi ký",
				"Đưa mọi lời hứa quan trọng vào văn bản, kèm điều kiện và thời hạn cụ thể",
			],
			en: [
				"Require the quote to split design, development, content, hosting and maintenance",
				"Ask directly what is not included and what adding it would likely cost",
				"Confirm who designs, who codes, who tests and who fixes defects after handover, and for how long",
				"Check sample sites on a phone, test ordering and Google visibility before signing",
				"Put every important promise in writing, with concrete conditions and timeframes",
			],
		},
		faq: [
			{
				question: {
					vi: "Website vài triệu có bao giờ là lựa chọn đúng không?",
					en: "Can a website costing a few million VND ever be the right choice?",
				},
				answer: {
					vi: "Có, khi nhu cầu thật sự hẹp: một trang giới thiệu, một landing page chạy chiến dịch, nội dung đã sẵn sàng và không kỳ vọng bán hàng hay SEO sâu. Điều quan trọng là phạm vi hẹp được nói rõ từ đầu và nền tảng bên dưới vẫn mở rộng được khi nhu cầu lớn lên, thay vì phải bỏ đi làm lại.",
					en: "Yes, when the need is genuinely narrow: an introduction page, a campaign landing page, content already prepared, and no expectation of deep selling or SEO. What matters is that the narrow scope is stated up front and the platform underneath can still expand as needs grow, instead of being thrown away.",
				},
			},
			{
				question: {
					vi: "Làm sao phân biệt rẻ vì hiệu quả với rẻ vì cắt xén?",
					en: "How do we tell cheap-through-efficiency from cheap-through-cutting?",
				},
				answer: {
					vi: "Rẻ vì hiệu quả giải thích được: tái sử dụng nền tảng và module có sẵn, phạm vi gọn, quy trình rõ. Rẻ vì cắt xén thường mơ hồ: không tách được báo giá, không nói ai kiểm thử và bảo trì, hứa nhiều hơn văn bản. Hãy hỏi “giá này rẻ nhờ đâu” và nghe xem câu trả lời có cụ thể không.",
					en: "Cheap through efficiency can be explained: reusing an existing platform and modules, a lean scope, a clear process. Cheap through cutting is usually vague: the quote cannot be split, nobody is named for testing and maintenance, promises exceed the paperwork. Ask “what makes this price low?” and listen for a concrete answer.",
				},
			},
			{
				question: {
					vi: "MER có nhận phạm vi nhỏ từ khoảng 3 triệu không?",
					en: "Does MER accept small scopes from around 3 million VND?",
				},
				answer: {
					vi: "Có, với phạm vi hẹp được thống nhất rõ, ví dụ trang giới thiệu gọn trên nền tảng sẵn có. Đó là mức neo thấp nhất để hình dung, không phải giá chốt cho mọi yêu cầu; phạm vi rộng hơn sẽ được ước tính theo đúng phần việc và chốt sau khảo sát nhu cầu thật.",
					en: "Yes, for a clearly agreed narrow scope, such as a compact introduction page on the existing platform. That is the lowest anchor for picturing scale, not a fixed price for every request; wider scopes are estimated by the actual work and fixed after a real needs survey.",
				},
			},
		],
	},
	{
		slug: "vi-sao-bao-gia-website-chenh-nhau-muoi-lan",
		categorySlug: "chon-team-dev-tranh-bay-gia-re",
		title: {
			vi: "Vì sao báo giá website chênh nhau 10 lần mà nhìn qua tưởng giống nhau?",
			en: "Why do website quotes differ tenfold when they look the same at a glance?",
		},
		excerpt: {
			vi: "Hai báo giá cùng ghi “website bán hàng” nhưng một bên là theme dựng sẵn, một bên là thiết kế riêng code tay nối kho, thanh toán và CRM. Phần nhìn thấy giống nhau; phần quyết định giá nằm ở những thứ không hiện trên trang chủ.",
			en: "Two quotes both say “e-commerce website”, but one is a ready-made theme and the other is bespoke hand-coded design connected to inventory, payments and CRM. What you see looks alike; what decides the price sits in things the homepage never shows.",
		},
		date: "2026-12-11",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-cost-saving.svg",
		imageAlt: {
			vi: "So sánh các mức báo giá website theo phạm vi công việc thật",
			en: "Comparing website quote levels by their real scope of work",
		},
		tags: ["tranh-bay-gia-re", "tiet-kiem-chi-phi", "bao-gia-website", "chi-phi-lam-website"],
		moduleSlugs: ["platform-core", "customization-engine", "site-operations", "executive-workspace"],
		industrySlugs: ["nen-tang-tuy-bien", "ban-le-erp", "bat-dong-san"],
		pain: {
			vi: "Chủ doanh nghiệp gửi cùng một yêu cầu cho vài nơi và nhận về những con số không thể đặt cạnh nhau: một nơi báo vài triệu, một nơi báo vài chục triệu, một nơi báo hơn trăm triệu. Cả ba đều nói “website bán hàng, giao diện đẹp, chuẩn SEO”. Nếu chỉ nhìn trang chủ mẫu, chúng trông na ná nhau, nên phản ứng tự nhiên là nghi ngờ nơi báo cao đang “chém”, hoặc chọn nơi rẻ nhất cho đỡ rủi ro. Nhưng vài tháng sau vận hành, khác biệt mới lộ: nơi rẻ không nối được tồn kho nên bán vượt hàng, không có quản lý khách hàng nên chăm sóc bằng sổ tay, sửa giao diện phải chờ và tính phí từng lần. Lúc đó doanh nghiệp mới hiểu mình không so sánh ba báo giá của cùng một thứ, mà là ba thứ khác nhau mang cùng một cái tên.",
			en: "An owner sends the same request to several providers and gets numbers that cannot sit side by side: one quotes a few million VND, another a few dozen million, another over a hundred million. All three say “e-commerce website, beautiful design, SEO-ready”. Judging by sample homepages they look alike, so the natural reaction is to suspect the expensive one of overcharging, or pick the cheapest to feel safe. Months into operations the difference shows: the cheap one cannot connect inventory so it oversells, has no customer management so care runs on notebooks, and every interface change means waiting and per-change fees. Only then does the owner realise these were never three quotes for the same thing, but three different things sharing one name.",
		},
		rootCause: {
			vi: "Giá website được quyết định bởi những phần ít nhìn thấy nhất. Thứ nhất là cách dựng giao diện: theme có sẵn đổi màu và logo khác hẳn thiết kế riêng trên Figma rồi code tay từng màn hình. Thứ hai là nghiệp vụ phía sau: chỉ hiển thị sản phẩm và nhận đơn qua form khác hẳn quản lý tồn kho, giá theo nhóm khách, thanh toán online, vận chuyển, đổi trả và báo cáo. Thứ ba là chất lượng nền: tốc độ, bảo mật, sao lưu, SEO kỹ thuật, kiểm thử và tài liệu bàn giao. Thứ tư là con người và trách nhiệm: một người làm tất cả khác một team Design/Dev/QA có bảo trì dài hạn. Nhìn theo mặt bằng thị trường Việt Nam, mẫu rẻ khoảng 2–7,5 triệu, tầm trung 10–30 triệu, thiết kế riêng 40–100 triệu trở lên, thương mại điện tử làm riêng khoảng 80–120 triệu, còn hệ B2B hay ERP nối kho từ khoảng 120 triệu trở lên và enterprise có thể quanh mức một tỷ. Chênh nhau mười lần vì vậy thường không phải ai đó nói dối, mà là phạm vi, cách làm và trách nhiệm phía sau hoàn toàn khác nhau.",
			en: "A website's price is decided by its least visible parts. First, how the interface is built: a ready theme with changed colours and logo is entirely different from bespoke Figma design hand-coded screen by screen. Second, the workflows behind it: merely displaying products and taking orders through a form differs from inventory management, customer-group pricing, online payments, shipping, returns and reporting. Third, foundation quality: speed, security, backups, technical SEO, testing and handover documentation. Fourth, people and accountability: one person doing everything differs from a Design/Dev/QA team with long-term maintenance. Against the Vietnamese market, cheap templates run about 2–7.5 million VND, mid-range 10–30 million, bespoke design 40–100 million and up, custom e-commerce around 80–120 million, B2B or inventory-connected ERP from roughly 120 million upward, and enterprise work can sit around one billion. A tenfold gap therefore usually means nobody is lying — the scope, method and accountability behind the numbers are simply different things.",
		},
		trend: {
			vi: "Xu hướng lành mạnh là báo giá theo phạm vi có thể kiểm chứng: liệt kê màn hình, nghiệp vụ, tích hợp, phần chưa gồm và trách nhiệm sau bàn giao, để doanh nghiệp so sánh táo với táo. Song song đó, mô hình nền tảng giúp thu hẹp khoảng chênh một cách trung thực: lõi và module nghiệp vụ dùng chung đã được đầu tư sẵn, nên doanh nghiệp chỉ trả thêm cho phần riêng của mình — thiết kế Figma, tùy biến quy trình, tích hợp đặc thù — thay vì trả lại từ đầu cho mọi thứ hoặc chấp nhận theme chắp vá. Khi phạm vi được viết rõ, câu hỏi chuyển từ “sao bên kia rẻ hơn mười lần” sang “phạm vi nào đúng với bài toán của mình trong 2–3 năm tới”, và đó mới là câu hỏi tiết kiệm tiền thật.",
			en: "The healthy trend is quoting by verifiable scope: listing screens, workflows, integrations, exclusions and post-handover accountability, so businesses compare apples with apples. In parallel, the platform model narrows the gap honestly: the shared core and business modules are already invested in, so a business pays extra only for its own parts — Figma design, process customisation, specific integrations — instead of paying from scratch for everything or accepting a patchwork theme. Once scope is written down, the question shifts from “why is the other side ten times cheaper” to “which scope fits my problem over the next 2–3 years”, and that is the question that truly saves money.",
		},
		solution: {
			vi: "MER báo giá theo đúng logic phạm vi đó, trên công thức CORE bắt buộc + pack ngành + module chọn thêm + frontend riêng code tay theo Figma, không WordPress. Mức neo của MER trải từ khoảng 3 triệu cho phạm vi hẹp nhất tới vài tỷ cho ERP lớn; ước tính sơ ban đầu chỉ để hình dung quy mô, không phải giá chốt, và giá thật luôn phụ thuộc yêu cầu sau khảo sát. Điểm khác biệt nằm ở cách phân bổ tiền: platform-core và module sẵn có gánh phần nghiệp vụ chung, customization-engine chứa phần tùy biến riêng mà không phá lõi, site-operations lo vận hành, nâng cấp và sao lưu theo đợt, còn executive-workspace cho ban điều hành nhìn số liệu thật thay vì báo cáo tay. Team Design/Dev/QA ở Sài Gòn gặp trực tiếp được để bóc tách từng báo giá thành phạm vi cụ thể, phần nào nên làm ngay, phần nào để giai đoạn sau, để doanh nghiệp không trả tiền cho thứ chưa cần và cũng không thiếu nền móng cho thứ sắp cần.",
			en: "MER quotes by that same scope logic, on the formula of a mandatory CORE + industry pack + optional modules + a bespoke frontend hand-coded from Figma, with no WordPress. MER's anchor spans from around 3 million VND for the narrowest scope to several billion for a large ERP; any rough initial estimate only pictures scale, is not a final price, and the real price always depends on requirements after a survey. The difference lies in how money is allocated: platform-core and ready modules carry the common workflows, customization-engine holds bespoke work without breaking the core, site-operations handles operations, upgrades and backups in waves, and executive-workspace gives leadership real figures instead of manual reports. The Design/Dev/QA team can meet in person in Saigon to break any quote into concrete scope — what to build now, what to leave for a later stage — so you neither pay for what you do not yet need nor lack foundations for what you soon will.",
		},
		benefits: {
			vi: [
				"So sánh báo giá trên cùng một bảng phạm vi, không so con số tổng mơ hồ",
				"Chỉ trả thêm cho phần riêng, phần nghiệp vụ chung đã có sẵn trên nền tảng",
				"Biết rõ phần chưa gồm và chi phí mở rộng dự kiến của giai đoạn sau",
				"Có team chịu trách nhiệm bảo trì dài hạn thay vì một người làm tất cả",
			],
			en: [
				"Compare quotes on one scope table, not on vague totals",
				"Pay extra only for your bespoke parts; common workflows already exist on the platform",
				"Know the exclusions and the expected expansion cost of later stages",
				"A team accountable for long-term maintenance instead of one person doing everything",
			],
		},
		cheapTrap: {
			vi: "Bẫy ở đây là chọn báo giá rẻ nhất trong khi vẫn kỳ vọng phạm vi của báo giá cao nhất. Doanh nghiệp tự trấn an rằng “chắc cũng giống nhau thôi”, rồi khi vận hành mới phát hiện thiếu tồn kho, thiếu thanh toán, thiếu báo cáo — và mỗi phần thiếu lại được báo giá bổ sung trong thế bị động, không còn quyền so sánh. Ngược lại, cũng có bẫy đắt: trả tiền thiết kế riêng và nghiệp vụ phức tạp cho một nhu cầu thật ra chỉ cần trang giới thiệu gọn. Cả hai bẫy đều tránh được bằng một việc duy nhất: viết phạm vi ra giấy trước khi nhìn vào con số, và bắt mọi báo giá trả lời trên cùng phạm vi đó.",
			en: "The trap here is choosing the cheapest quote while still expecting the scope of the most expensive one. The business reassures itself that “they are probably the same”, then discovers in operations that inventory, payments and reporting are missing — each missing piece quoted as an add-on from a position of no leverage. There is an opposite expensive trap too: paying for bespoke design and complex workflows when the real need is a compact introduction page. Both traps are avoided by one act: writing the scope down before looking at numbers, and making every quote answer against that same scope.",
		},
		checklist: {
			vi: [
				"Viết phạm vi cần thiết: màn hình, nghiệp vụ, tích hợp và phần cố ý chưa làm",
				"Yêu cầu mọi báo giá tách thiết kế, lập trình, nghiệp vụ phía sau và bảo trì",
				"Hỏi mỗi nơi giao diện là theme dựng sẵn hay thiết kế Figma code tay riêng",
				"Hỏi rõ tồn kho, thanh toán, CRM, báo cáo và SEO kỹ thuật có nằm trong giá không",
				"So sánh trên cùng phạm vi và cùng thời gian bảo trì, rồi mới nhìn con số tổng",
			],
			en: [
				"Write the needed scope: screens, workflows, integrations and deliberate exclusions",
				"Require every quote to split design, development, back-end workflows and maintenance",
				"Ask each provider whether the interface is a ready theme or bespoke Figma hand-coding",
				"Ask explicitly whether inventory, payments, CRM, reporting and technical SEO are included",
				"Compare on identical scope and maintenance period before looking at the total",
			],
		},
		faq: [
			{
				question: {
					vi: "Báo giá cao hơn mười lần có chắc tốt hơn mười lần không?",
					en: "Is a quote ten times higher necessarily ten times better?",
				},
				answer: {
					vi: "Không chắc. Giá cao chỉ đáng tiền khi phạm vi phía sau thật sự rộng và sâu hơn: thiết kế riêng, nghiệp vụ nối kho và thanh toán, kiểm thử, bảo trì dài hạn. Nếu nhu cầu của doanh nghiệp hẹp, một phạm vi gọn trên nền tảng tốt sẽ hiệu quả hơn nhiều so với trả tiền cho tính năng không dùng.",
					en: "Not necessarily. A higher price is only worth it when the scope behind it is genuinely wider and deeper: bespoke design, inventory- and payment-connected workflows, testing, long-term maintenance. If your need is narrow, a lean scope on a good platform beats paying for features you will not use.",
				},
			},
			{
				question: {
					vi: "Vì sao cùng một yêu cầu mà mỗi nơi hiểu một kiểu?",
					en: "Why does each provider interpret the same request differently?",
				},
				answer: {
					vi: "Vì yêu cầu kiểu “website bán hàng đẹp, chuẩn SEO” không định nghĩa nghiệp vụ phía sau. Mỗi nơi tự điền phần trống theo cách làm của mình: nơi dùng theme, nơi code riêng, nơi gồm cả kho và CRM, nơi không. Viết phạm vi chi tiết trước khi xin báo giá là cách duy nhất để các con số so sánh được với nhau.",
					en: "Because a request like “a beautiful, SEO-ready e-commerce website” does not define the workflows behind it. Each provider fills the blanks with its own method: one uses a theme, one codes bespoke, one includes inventory and CRM, one does not. Writing detailed scope before requesting quotes is the only way to make the numbers comparable.",
				},
			},
			{
				question: {
					vi: "MER ước tính sơ có phải giá chốt không?",
					en: "Is MER's rough estimate a final price?",
				},
				answer: {
					vi: "Không. Ước tính sơ chỉ giúp doanh nghiệp hình dung quy mô đầu tư, từ khoảng 3 triệu cho phạm vi hẹp tới vài tỷ cho ERP lớn. Giá chốt phụ thuộc yêu cầu cụ thể — màn hình, nghiệp vụ, tích hợp, dữ liệu cần chuyển — và được thống nhất rõ trong thỏa thuận sau khảo sát.",
					en: "No. A rough estimate only helps you picture investment scale, from around 3 million VND for a narrow scope to several billion for a large ERP. The final price depends on concrete requirements — screens, workflows, integrations, data to migrate — and is agreed clearly in the contract after a survey.",
				},
			},
		],
	},
	{
		slug: "tu-3-trieu-toi-vai-ty-tien-website-erp-nam-o-dau",
		categorySlug: "tiet-kiem-chi-phi-hieu-qua",
		title: {
			vi: "Từ 3 triệu tới vài tỷ: tiền làm website, app và ERP nằm ở đâu?",
			en: "From 3 million to several billion VND: where does the money in websites, apps and ERP actually go?",
		},
		excerpt: {
			vi: "Ba triệu mua một phạm vi hẹp trên nền có sẵn; vài tỷ mua nhiều năm nghiệp vụ của cả doanh nghiệp được số hóa, nối kho, nối chi nhánh và bảo trì dài hạn. Hiểu tiền nằm ở đâu giúp doanh nghiệp đầu tư đúng giai đoạn, không thiếu nền móng cũng không mua thừa.",
			en: "Three million buys a narrow scope on an existing foundation; several billion buys years of a whole business's workflows digitised, connected across inventory and branches, and maintained long-term. Knowing where the money goes helps you invest at the right stage — neither under-built nor over-bought.",
		},
		date: "2026-12-11",
		readingMinutes: 8,
		image: "/images/mer-wide-pain-cost-saving.svg",
		imageAlt: {
			vi: "Báo cáo phân bổ chi phí đầu tư website, app và ERP theo phạm vi",
			en: "Report allocating website, app and ERP investment cost by scope",
		},
		tags: ["tiet-kiem-chi-phi", "tranh-bay-gia-re", "gia-website-app-erp", "chi-phi-erp"],
		moduleSlugs: ["platform-core", "customer-crm", "executive-workspace", "site-operations"],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "nen-tang-tuy-bien"],
		pain: {
			vi: "Khi tìm hiểu làm hệ thống, chủ doanh nghiệp gặp một dải giá gây hoang mang: website vài triệu cũng có, vài trăm triệu cũng có; phần mềm bán hàng thuê theo tháng chỉ vài trăm nghìn, ERP lại vài trăm triệu tới hàng tỷ; app vài chục triệu cũng có người nhận, vài trăm triệu cũng có. Không biết tiền nằm ở đâu, doanh nghiệp rơi vào hai thái cực: hoặc sợ bị “chém” nên chọn rẻ nhất rồi hệ thống không gánh nổi vận hành, hoặc sợ thiếu nên mua gói lớn nhất rồi dùng không hết, đào tạo không xuể. Cả hai đều tốn tiền, và tệ hơn là làm mất niềm tin vào việc đầu tư công nghệ, trong khi bài toán thật chỉ là chọn đúng quy mô cho giai đoạn của mình.",
			en: "Researching a system, owners meet a bewildering price span: websites at a few million VND exist, and so do websites at several hundred million; sales software rented monthly costs a few hundred thousand, while ERP runs to hundreds of millions or billions; apps are offered at a few dozen million and at several hundred million. Not knowing where the money goes, businesses fall into two extremes: fearing overcharging and choosing the cheapest, whose system cannot carry operations, or fearing shortage and buying the biggest package, which goes unused and overwhelms training. Both waste money and, worse, erode trust in technology investment, when the real problem is simply choosing the right scale for your stage.",
		},
		rootCause: {
			vi: "Tiền nằm ở năm lớp chồng lên nhau. Lớp một là bề mặt: số màn hình và mức thiết kế riêng trên Figma. Lớp hai là nghiệp vụ: bán hàng đơn giản khác hẳn nối kho nhiều chi nhánh, giá theo nhóm khách, công nợ, kế toán và báo cáo điều hành. Lớp ba là tích hợp: thanh toán, vận chuyển, sàn thương mại điện tử, hóa đơn điện tử và các hệ thống sẵn có. Lớp bốn là dữ liệu và chuyển đổi: làm sạch, nhập và đối chiếu dữ liệu cũ, đào tạo người dùng. Lớp năm là vận hành dài hạn: hạ tầng, bảo mật, sao lưu, nâng cấp và hỗ trợ. Nhìn mặt bằng Việt Nam để hình dung: phần mềm bán hàng dạng thuê thường khoảng 150–300 nghìn mỗi tháng cho nhu cầu chuẩn, ERP tùy biến từ vài trăm triệu tới hàng tỷ; app bản lite từ khoảng 25 triệu, MVP khoảng 39–120 triệu, app business khoảng 69–300 triệu và enterprise khoảng 150–600 triệu trở lên. Mỗi con số đúng với một phạm vi; sai lầm là lấy con số của phạm vi này kỳ vọng kết quả của phạm vi kia.",
			en: "The money sits in five stacked layers. Layer one is surface: number of screens and how bespoke the Figma design is. Layer two is workflows: simple selling differs entirely from multi-branch inventory, customer-group pricing, receivables, accounting and executive reporting. Layer three is integration: payments, shipping, marketplaces, e-invoices and existing systems. Layer four is data and transition: cleaning, importing and reconciling old data, and training users. Layer five is long-term operation: infrastructure, security, backups, upgrades and support. For Vietnamese market context: rented sales software commonly runs about 150–300 thousand VND per month for standard needs, while custom ERP runs from a few hundred million to billions; lite apps start around 25 million, MVPs around 39–120 million, business apps around 69–300 million and enterprise apps around 150–600 million and up. Each figure is right for one scope; the mistake is taking one scope's number and expecting another scope's outcome.",
		},
		trend: {
			vi: "Cách đầu tư hiệu quả hiện nay là đi theo giai đoạn trên một nền tảng chung, thay vì nhảy thẳng tới hệ thống lớn nhất hoặc vá víu từng công cụ rời. Bắt đầu bằng lõi và pack ngành đúng bài toán hiện tại, đo hiệu quả bằng chỉ số của chính doanh nghiệp, rồi thêm module khi mốc vận hành đến: mở chi nhánh, mở kênh online, cần CRM hay báo cáo điều hành. Nhờ lõi dùng chung, tiền của giai đoạn sau cộng thêm vào nền móng cũ thay vì trả lại từ đầu, và tổng chi phí nhiều năm thường dễ dự toán hơn hẳn so với đổi hệ thống mỗi lần lớn lên. Thuê phần mềm chuẩn cũng là lựa chọn hợp lý khi nghiệp vụ còn chuẩn và nhỏ; điểm cần cân nhắc là khi quy trình riêng và dữ liệu lớn dần, chi phí tùy biến, giới hạn tích hợp và chi phí thoát ra mới là phần quyết định.",
			en: "The effective way to invest today is stage by stage on one shared platform, instead of jumping straight to the biggest system or patching together separate tools. Start with the core and the industry pack that fits today's problem, measure results with your own indicators, then add modules as operating milestones arrive: a new branch, an online channel, a need for CRM or executive reporting. Because the core is shared, later-stage money builds on the old foundation instead of paying from scratch, and multi-year cost becomes far more predictable than changing systems at every growth step. Renting standard software is also reasonable while workflows are standard and small; the point to weigh is that as bespoke processes and data grow, customisation limits, integration ceilings and exit costs become the deciding part.",
		},
		solution: {
			vi: "Khoảng neo của MER trải đúng theo logic năm lớp đó: rẻ nhất từ khoảng 3 triệu cho phạm vi hẹp trên nền tảng có sẵn, tăng dần qua website thiết kế riêng, thương mại điện tử nối kho, app và ERP nhiều module, tới vài tỷ cho hệ ERP lớn nhiều chi nhánh, tích hợp sâu và tùy biến nặng. Ước tính sơ ban đầu chỉ để hình dung quy mô, không phải giá chốt; giá thật phụ thuộc yêu cầu cụ thể và được chốt sau khảo sát. Cấu trúc MER Platform giúp tiền đi đúng chỗ: platform-core gánh lớp nền và nghiệp vụ chung đã đầu tư sẵn, module như customer-crm hay executive-workspace chỉ bật khi doanh nghiệp thật sự cần, frontend code tay theo Figma tách khỏi backend nên đổi giao diện không làm lại hệ thống, và site-operations lo sao lưu, nâng cấp, vận hành theo đợt. Team Design/Dev/QA ở Sài Gòn gặp trực tiếp được để cùng vẽ lộ trình: giai đoạn này làm gì, để lại gì cho giai đoạn sau, và tổng dự toán nhiều năm trông ra sao.",
			en: "MER's anchor spans exactly that five-layer logic: from around 3 million VND at the cheapest for a narrow scope on the existing platform, rising through bespoke websites, inventory-connected e-commerce, apps and multi-module ERP, to several billion for a large ERP with many branches, deep integrations and heavy customisation. A rough initial estimate only pictures scale and is not a final price; the real price depends on concrete requirements and is fixed after a survey. The MER Platform structure puts money in the right places: platform-core carries the foundation and common workflows already invested in, modules such as customer-crm or executive-workspace switch on only when genuinely needed, the Figma frontend is hand-coded and separated from the backend so interface changes do not rebuild the system, and site-operations handles backups, upgrades and operations in waves. The Design/Dev/QA team can meet in person in Saigon to map the roadmap together: what this stage builds, what it leaves for the next, and what the multi-year budget looks like.",
		},
		benefits: {
			vi: [
				"Hiểu tiền nằm ở lớp nào để cắt đúng chỗ, không cắt nền móng và bảo trì",
				"Đầu tư theo giai đoạn trên một lõi chung, không trả lại từ đầu mỗi lần mở rộng",
				"Chỉ bật module khi mốc vận hành đến, tránh mua thừa tính năng chưa dùng",
				"Dự toán được tổng chi phí nhiều năm thay vì chi bất ngờ từng đợt",
			],
			en: [
				"See which layer the money sits in, so you cut in the right place, not foundations and maintenance",
				"Invest stage by stage on one shared core, without paying from scratch at each expansion",
				"Switch modules on only when operating milestones arrive, avoiding unused features",
				"Budget total multi-year cost instead of surprise spending wave after wave",
			],
		},
		cheapTrap: {
			vi: "Bẫy lớn nhất ở dải giá này là so sánh hai mô hình khác nhau bằng một con số: lấy phí thuê vài trăm nghìn mỗi tháng của phần mềm chuẩn đặt cạnh chi phí xây ERP tùy biến, hoặc lấy giá website mẫu vài triệu đặt cạnh website thiết kế riêng nối kho. So sánh như vậy luôn cho kết luận sai, vì một bên là thuê quyền dùng tính năng chuẩn, một bên là sở hữu hệ thống theo quy trình riêng; một bên là bề mặt, một bên là cả nghiệp vụ phía sau. Bẫy thứ hai là chỉ nhìn tiền xây dựng mà quên lớp vận hành dài hạn: hạ tầng, bảo mật, sao lưu, nâng cấp và hỗ trợ mới là phần đi cùng doanh nghiệp nhiều năm. Tiết kiệm thật là chọn đúng mô hình và đúng giai đoạn, không phải chọn con số nhỏ nhất trên trang báo giá.",
			en: "The biggest trap across this price span is comparing two different models with one number: setting a few hundred thousand VND monthly rent for standard software beside the build cost of a custom ERP, or a few-million template website beside a bespoke inventory-connected one. Such comparisons always mislead, because one side rents the right to use standard features while the other owns a system built to bespoke processes; one is surface, the other is the whole workflow behind it. The second trap is looking only at build money and forgetting the long-term operation layer: infrastructure, security, backups, upgrades and support are what accompany the business for years. Real saving is choosing the right model and the right stage, not the smallest number on a quote page.",
		},
		checklist: {
			vi: [
				"Xác định giai đoạn hiện tại: quy mô đội, chi nhánh, kênh bán và bài toán đau nhất",
				"Tách ngân sách theo năm lớp: bề mặt, nghiệp vụ, tích hợp, dữ liệu, vận hành dài hạn",
				"So sánh thuê phần mềm chuẩn với xây hệ thống riêng trên tổng chi phí nhiều năm",
				"Yêu cầu lộ trình giai đoạn: làm gì ngay, để gì sau và chi phí mở rộng dự kiến",
				"Chốt giá theo phạm vi văn bản sau khảo sát, không chốt theo ước tính sơ ban đầu",
			],
			en: [
				"Define your current stage: team size, branches, sales channels and the most painful problem",
				"Split budget by the five layers: surface, workflows, integration, data, long-term operation",
				"Compare renting standard software with building your own on multi-year total cost",
				"Require a staged roadmap: what now, what later, and expected expansion cost",
				"Fix the price by written scope after a survey, not by the rough initial estimate",
			],
		},
		faq: [
			{
				question: {
					vi: "Doanh nghiệp nhỏ nên thuê phần mềm hay xây hệ thống riêng?",
					en: "Should a small business rent software or build its own system?",
				},
				answer: {
					vi: "Nếu nghiệp vụ còn chuẩn, quy mô nhỏ và cần dùng ngay, thuê phần mềm theo tháng thường hợp lý. Khi quy trình riêng nhiều lên, cần nối kho, CRM, báo cáo điều hành hoặc frontend riêng theo thương hiệu, hệ thống trên nền tảng tùy biến được sẽ đáng cân nhắc. Quyết định nên dựa trên tổng chi phí và giới hạn của từng mô hình trong vài năm, không chỉ phí tháng đầu.",
					en: "If workflows are still standard, scale is small and you need it now, renting monthly software is usually sensible. As bespoke processes grow and you need connected inventory, CRM, executive reporting or a branded bespoke frontend, a customisable platform system becomes worth weighing. Decide on each model's total cost and limits over several years, not just the first month's fee.",
				},
			},
			{
				question: {
					vi: "Mức từ 3 triệu của MER gồm được những gì?",
					en: "What can MER's from-3-million level include?",
				},
				answer: {
					vi: "Đó là mức neo cho phạm vi thật hẹp trên nền tảng có sẵn, ví dụ một trang giới thiệu gọn với nội dung khách đã chuẩn bị. Nó không bao gồm thiết kế riêng phức tạp, nghiệp vụ bán hàng nối kho hay tích hợp đặc thù; những phần đó thuộc các mức phạm vi cao hơn và được ước tính theo yêu cầu cụ thể.",
					en: "It is the anchor for a genuinely narrow scope on the existing platform, such as a compact introduction page with client-prepared content. It does not include complex bespoke design, inventory-connected selling workflows or specific integrations; those belong to higher scope levels and are estimated by concrete requirements.",
				},
			},
			{
				question: {
					vi: "Khi nào một hệ thống chạm mức vài tỷ?",
					en: "When does a system reach the several-billion level?",
				},
				answer: {
					vi: "Khi phạm vi bao phủ gần như toàn bộ vận hành: nhiều module nghiệp vụ, nhiều chi nhánh và kho, tích hợp sâu với thanh toán, vận chuyển, kế toán, chuyển đổi dữ liệu lớn, đào tạo nhiều phòng ban và bảo trì dài hạn. Đó là đầu tư cho cả một hạ tầng vận hành nhiều năm, và thường được chia giai đoạn thay vì làm tất cả cùng lúc.",
					en: "When scope covers almost the entire operation: many business modules, multiple branches and warehouses, deep integration with payments, shipping and accounting, large data migration, training across departments and long-term maintenance. That is investment in a multi-year operating infrastructure, and it is usually staged rather than built all at once.",
				},
			},
		],
	},
];
