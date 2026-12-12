import type { PainArticle } from "./pain-types";

/**
 * Fanpage sync 2026-12-12 (luồng O): the five MER fanpage posts that had
 * no equivalent article on mercms.shop yet, expanded into full bilingual
 * customer-pain articles. The other six fanpage posts upgraded existing
 * articles in pain-articles-1/2 (new fanpage cover + fanpageSection).
 * Structured data on purpose: these objects are the seed defaults for
 * the future MER Platform content module (admin-editable articles).
 */
export const PAIN_ARTICLES_5: PainArticle[] = [
	{
		slug: "website-cham-khach-roi-di-truoc-khi-xem-san-pham",
		categorySlug: "giai-quyet-noi-lo-khach-hang",
		title: {
			vi: "Website chậm, khách rời đi trước khi xem sản phẩm",
			en: "A slow website loses customers before they see the product",
		},
		excerpt: {
			vi: "Khách bấm vào website, chờ vài giây không thấy nội dung là thoát sang đối thủ. Ba nguyên nhân phổ biến và cách kiểm tra tốc độ bằng điện thoại 4G trong 1 phút.",
			en: "Visitors tap your website, wait a few seconds with no content, then leave for a competitor. The three common causes, plus a one-minute 4G speed check.",
		},
		date: "2026-12-12",
		readingMinutes: 6,
		image: "/images/mer-fanpage-website-cham.svg",
		imageAlt: {
			vi: "Hình fanpage MER: website chậm, khách rời đi, 3 giây quyết định ở lại hay thoát",
			en: "MER fanpage artwork: a slow website, customers leaving, 3 seconds decide stay or go",
		},
		tags: ["website-figma", "nen-tang-core", "noi-lo-khach-hang"],
		moduleSlugs: [
			"performance",
			"platform-seo",
			"site-operations",
			"platform-core",
		],
		industrySlugs: ["thuong-mai-dien-tu", "ban-le-erp", "my-pham-lam-dep"],
		pain: {
			vi: "Khách bấm vào website của bạn, chờ vài giây không thấy nội dung… họ thoát ra và sang đối thủ. Bạn mất khách mà không hề biết, vì người rời đi không để lại dấu vết nào ngoài một lượt truy cập dở dang trong báo cáo. Đau nhất là doanh nghiệp vẫn tốn tiền quảng cáo, vẫn đăng bài đều, nhưng chiếc cửa vào đầu tiên — trang web — lại đóng sập trước mặt khách vì tải quá chậm, nhất là trên điện thoại dùng mạng 4G.",
			en: "A customer taps into your website, waits a few seconds with nothing on screen… and leaves for a competitor. You lose that customer without ever knowing, because someone who bounces leaves no trace beyond an unfinished visit in a report. The painful part is that the business still pays for ads and posts content regularly, while the very first door — the website — slams shut in the customer's face because it loads too slowly, especially on a phone over 4G.",
		},
		rootCause: {
			vi: "Ba nguyên nhân phổ biến nhất: ảnh quá nặng, không nén, không đúng kích thước hiển thị; website dùng quá nhiều plugin và mã nguồn cồng kềnh, mỗi tính năng kéo theo một lớp thư viện không ai kiểm soát; máy chủ yếu, không có bộ nhớ đệm (cache) nên mỗi lượt xem đều phải dựng lại trang từ đầu. Sâu hơn nữa, nhiều website chậm vì frontend và backend dính chặt vào nhau: trang hiển thị phải chờ toàn bộ logic nghiệp vụ, truy vấn dữ liệu vòng vo mới hiện được nội dung chính.",
			en: "The three most common causes: images that are too heavy, uncompressed and not sized for display; too many plugins and bloated code, where every feature drags in a layer of libraries nobody controls; and a weak server with no cache, so every visit rebuilds the page from scratch. Deeper still, many sites are slow because frontend and backend are glued together: the page must wait for all the business logic and convoluted data queries before the main content can appear.",
		},
		trend: {
			vi: "Kỳ vọng tốc độ chỉ tăng lên: khách quen với việc bấm là thấy nội dung ngay, và công cụ tìm kiếm cũng ưu tiên những trang tải nhanh, ổn định trên điện thoại. Doanh nghiệp bền vững không chạy theo mẹo tăng tốc theo mùa, mà xây nền tảng nhanh từ gốc: frontend nhẹ, backend kỷ luật, ảnh được nén tự động và bộ nhớ đệm đúng chỗ. Tốc độ khi đó là hệ quả của cấu trúc đúng, không phải lớp sơn phủ lên một hệ thống nặng nề.",
			en: "Speed expectations only rise: customers are used to tapping and seeing content instantly, and search engines favour pages that load fast and stay stable on phones. Durable businesses do not chase seasonal speed tricks; they build a fast foundation from the root — a light frontend, a disciplined backend, automatically compressed images and caching in the right places. Speed then becomes a consequence of correct structure, not a coat of paint over a heavy system.",
		},
		solution: {
			vi: "MER code tay theo Figma, tối ưu tốc độ từ nền tảng: frontend riêng chỉ làm hiển thị và tương tác, backend chắc xử lý nghiệp vụ qua REST API rõ ràng, module performance và platform-seo giữ tốc độ, cấu trúc SEO và dữ liệu có cấu trúc ngay từ đầu, còn site-operations lo vận hành, sao lưu và cập nhật. Ảnh được nén đúng kích thước hiển thị, trang được đệm hợp lý, và mỗi route API đều qua kiểm thử tự động — website nhanh trên cả điện thoại lẫn máy tính, kể cả khi dữ liệu và lượng khách tăng lên.",
			en: "MER hand-codes from Figma and optimises speed from the foundation: a bespoke frontend that only handles display and interaction, a solid backend running business logic through a clear REST API, the performance and platform-seo modules guarding speed, SEO structure and structured data from day one, and site-operations covering operations, backups and updates. Images are compressed to display size, pages are cached sensibly, and every API route passes automated tests — so the site stays fast on phones and desktops alike, even as data and traffic grow.",
		},
		benefits: {
			vi: [
				"Khách thấy nội dung chính trong vài giây đầu trên 4G, ít thoát trang hơn hẳn",
				"Tiền quảng cáo không đổ vào những lượt bấm rồi rời đi vì chờ tải",
				"Trang nhanh và ổn định giúp SEO bền vững, không phụ thuộc mẹo ngắn hạn",
				"Thêm sản phẩm, đơn hàng, chi nhánh không làm website ì đi theo thời gian",
			],
			en: [
				"Customers see the main content within the first seconds on 4G, so far fewer bounce",
				"Ad money stops pouring into clicks that leave while waiting to load",
				"Fast, stable pages support durable SEO without short-term tricks",
				"More products, orders and branches do not bog the website down over time",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ ở đây là thêm một plugin tăng tốc, đổi một gói hosting rẻ hơn, hay nén ảnh thủ công một lần rồi thôi. Nó rẻ hôm nay nhưng giữ nguyên bệnh cũ: mã nguồn vẫn cồng kềnh, backend vẫn vòng vo, và mỗi lần thêm tính năng là website chậm thêm một chút. Đến lúc khách rời đi hàng loạt, doanh nghiệp lại trả giá bằng chính doanh thu đã mất — ham rẻ ở nền tảng là khoản tiết kiệm đắt nhất.",
			en: "The cheap trap here is one more speed plugin, a cheaper hosting plan, or compressing images once by hand and stopping there. It is cheap today but keeps the same disease: bloated code, a convoluted backend, and a site that gets a little slower with every new feature. By the time customers leave in droves, the business pays with the very revenue it lost — saving money on the foundation is the most expensive saving of all.",
		},
		checklist: {
			vi: [
				"Mở website bằng điện thoại dùng mạng 4G, đếm giây tới khi thấy nội dung chính; trên 3 giây là cần tối ưu ngay",
				"Kiểm tra ảnh trang chủ và trang sản phẩm: đúng kích thước hiển thị, đã nén chưa",
				"Liệt kê plugin/thư viện đang chạy, gỡ những thứ không còn dùng",
				"Hỏi nhà cung cấp về cache, máy chủ và cách đo tốc độ sau mỗi lần cập nhật",
				"Đặt ngưỡng tốc độ phải giữ khi thêm tính năng mới, đo lại định kỳ mỗi tháng",
			],
			en: [
				"Open the website on a phone over 4G and count the seconds until the main content appears; over 3 seconds needs fixing now",
				"Check home and product page images: correct display size and compressed or not",
				"List the plugins and libraries currently running and remove what is no longer used",
				"Ask your provider about caching, the server, and how speed is measured after each update",
				"Set a speed budget to hold when adding features, and re-measure every month",
			],
		},
		faq: [
			{
				question: {
					vi: "Website tải bao nhiêu giây thì coi là chậm?",
					en: "How many seconds of loading counts as slow?",
				},
				answer: {
					vi: "Trên điện thoại dùng mạng 4G, nếu khách phải chờ trên 3 giây mới thấy nội dung chính thì đã cần tối ưu ngay. Đó là ngưỡng thực tế team MER dùng khi kiểm tra nhanh cho khách hàng, trước khi đo sâu bằng công cụ kỹ thuật.",
					en: "On a phone over 4G, if customers wait more than 3 seconds to see the main content, it needs optimising now. That is the practical threshold the MER team uses for a quick check before deeper technical measurement.",
				},
			},
			{
				question: {
					vi: "Nén ảnh và thêm cache có đủ cứu website chậm không?",
					en: "Are image compression and caching enough to save a slow website?",
				},
				answer: {
					vi: "Đó là bước đầu cần thiết nhưng thường chưa đủ nếu gốc rễ nằm ở mã nguồn cồng kềnh và backend vòng vo. Cần rà soát cả cấu trúc frontend/backend, số lượng plugin và truy vấn dữ liệu thì tốc độ mới bền khi website lớn lên.",
					en: "They are a necessary first step but usually not enough when the root cause is bloated code and a convoluted backend. The frontend/backend structure, plugin count and data queries all need review for speed that lasts as the site grows.",
				},
			},
			{
				question: {
					vi: "MER kiểm tra tốc độ website hiện tại giúp tôi thế nào?",
					en: "How can MER check my current website's speed?",
				},
				answer: {
					vi: "Bạn nhắn Zalo 093.878.8091 kèm địa chỉ website, team MER kiểm tra tốc độ trên điện thoại, chỉ ra nguyên nhân chính và tư vấn hướng tối ưu hoặc làm lại trên nền tảng MER — miễn phí ở bước tư vấn ban đầu.",
					en: "Message Zalo 093.878.8091 with your website address and the MER team will check its speed on mobile, point out the main causes and advise on optimising or rebuilding on the MER Platform — free at the initial consultation step.",
				},
			},
		],
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: 3 giây quyết định ở lại hay thoát",
				en: "From the MER fanpage: 3 seconds decide stay or go",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform đặt câu hỏi thẳng: website của bạn đang tải mấy giây? Cách kiểm tra nhanh nhất không cần công cụ — mở website bằng điện thoại, dùng mạng 4G, đếm xem bao lâu thấy được nội dung chính. Trên 3 giây là cần tối ưu ngay, vì khách không chờ để xem bạn bán gì.",
					en: "The original post on the MER Platform fanpage asks it plainly: how many seconds does your website take to load? The quickest check needs no tools — open the site on a phone over 4G and count how long until the main content appears. Over 3 seconds means optimise now, because customers will not wait to see what you sell.",
				},
				{
					vi: "MER code tay theo Figma, tối ưu tốc độ từ nền tảng, backend chắc — website nhanh trên cả điện thoại lẫn máy tính. Nhắn Zalo 093.878.8091 để team MER kiểm tra và tư vấn miễn phí, hoặc xem bảng giá và ước tính chi phí ngay trên website này.",
					en: "MER hand-codes from Figma and optimises speed from the foundation, with a solid backend — a fast website on phones and desktops alike. Message Zalo 093.878.8091 for a free check and consultation, or see pricing and estimate your cost right on this website.",
				},
			],
			bullets: {
				vi: [
					"Ảnh quá nặng, không nén, không đúng kích thước",
					"Website dùng quá nhiều plugin, mã nguồn cồng kềnh",
					"Máy chủ yếu, không có bộ nhớ đệm (cache)",
				],
				en: [
					"Images too heavy, uncompressed, wrong size",
					"Too many plugins, bloated code",
					"A weak server with no cache",
				],
			},
		},
	},
	{
		slug: "sot-inbox-la-sot-tien-gom-kenh-ban-hang-ve-crm",
		categorySlug: "giai-quyet-noi-lo-khach-hang",
		title: {
			vi: "Sót inbox là sót tiền: gom mọi kênh về một CRM",
			en: "A missed inbox is missed money: one CRM for every channel",
		},
		excerpt: {
			vi: "Khách nhắn Facebook, Zalo, TikTok, website, sàn — mỗi kênh một nơi, giờ cao điểm sót vài tin là mất vài đơn. Cách gom về một CRM có phân công và nhắc việc.",
			en: "Customers message on Facebook, Zalo, TikTok, your website and marketplaces — miss a few chats at peak hour and you lose orders. Bring them into one CRM.",
		},
		date: "2026-12-12",
		readingMinutes: 6,
		image: "/images/mer-fanpage-sot-inbox.svg",
		imageAlt: {
			vi: "Hình fanpage MER: sót inbox là sót tiền, tin nhắn khách từ nhiều kênh cần một hệ thống chung",
			en: "MER fanpage artwork: a missed inbox is missed money, customer messages from many channels need one system",
		},
		tags: ["khach-hang-crm", "da-kenh", "noi-lo-khach-hang"],
		moduleSlugs: [
			"omnichannel",
			"customer-crm",
			"notifications",
			"social-live-commerce",
		],
		industrySlugs: ["ban-le-erp", "thuong-mai-dien-tu", "thoi-trang"],
		pain: {
			vi: "Khách nhắn Facebook, Zalo, TikTok, website, sàn thương mại điện tử… mỗi kênh một nơi, mỗi nơi một nhân viên giữ máy. Giờ cao điểm, chỉ cần sót vài tin nhắn là mất vài đơn hàng — mà chủ doanh nghiệp không hề biết, vì tin bị sót không xuất hiện trong bất kỳ báo cáo nào. Khách nhắn lại lần hai, gặp nhân viên khác, phải kể lại từ đầu; sự kiên nhẫn cạn dần và đơn hàng trôi sang đối thủ trả lời nhanh hơn.",
			en: "Customers message on Facebook, Zalo, TikTok, your website and marketplaces… each channel in a different place, each held by a different staff member. At peak hour, missing just a few messages means losing a few orders — and the owner never knows, because a missed message appears in no report at all. When the customer writes again and meets a different person, they must retell everything; patience runs out and the order drifts to a faster competitor.",
		},
		rootCause: {
			vi: "Vấn đề không phải nhân viên lười, mà là không có hệ thống: không biết tin nào chưa trả lời, tin nào đã xử lý; khách nhắn lại, nhân viên mới không biết lịch sử trước đó; quản lý không đo được tốc độ phản hồi của từng người. Khi mỗi kênh là một hộp thư riêng nằm trên điện thoại cá nhân, doanh nghiệp không có hàng đợi xử lý chung, không phân công rõ ràng và không ai chịu trách nhiệm cho một tin nhắn bị bỏ quên.",
			en: "The problem is not lazy staff; it is the absence of a system: nobody knows which messages are unanswered and which are handled; a returning customer meets a new staff member with no history; and management cannot measure anyone's response speed. When every channel is a separate inbox on a personal phone, there is no shared handling queue, no clear assignment, and nobody accountable for a forgotten message.",
		},
		trend: {
			vi: "Khách hàng ngày càng nhắn tin thay vì gọi điện, và họ chọn kênh theo thói quen của họ chứ không theo sự tiện lợi của doanh nghiệp. Doanh nghiệp bền vững không ép khách về một kênh duy nhất, mà đưa mọi kênh về một hệ thống duy nhất: một hồ sơ khách, một hàng đợi xử lý, một chuẩn thời gian phản hồi. Đó là nền tảng để bán đa kênh thật sự, thay vì có mặt ở nhiều kênh nhưng sót khách ở mọi kênh.",
			en: "Customers increasingly message instead of calling, and they choose channels by their own habits, not the business's convenience. Durable businesses do not force customers into one channel; they bring every channel into one system — one customer profile, one handling queue, one response-time standard. That is the foundation of true multichannel selling, instead of being present on many channels while missing customers on all of them.",
		},
		solution: {
			vi: "MER Platform đưa mọi khách hàng về một hệ thống CRM duy nhất: module omnichannel gom các kênh bán và nhắn tin về một hàng đợi xử lý, customer-crm giữ hồ sơ và toàn bộ lịch sử trao đổi, notifications nhắc việc khi quá hạn trả lời, và phân công người phụ trách rõ ràng cho từng khách. Quản lý nhìn thấy tin nào chưa xử lý, ai đang phụ trách, tốc độ phản hồi ra sao — không sót bất kỳ khách hàng nào, kể cả giờ cao điểm.",
			en: "MER Platform brings every customer into a single CRM system: the omnichannel module gathers sales and messaging channels into one handling queue, customer-crm holds the profile and full conversation history, notifications prompt staff when a reply is overdue, and every customer has a clearly assigned owner. Management sees which messages are unhandled, who owns them and how fast replies are — no customer slips through, even at peak hour.",
		},
		benefits: {
			vi: [
				"Không tin nhắn nào bị bỏ quên: hàng đợi chung hiện rõ tin chưa trả lời và người phụ trách",
				"Khách nhắn lại ở kênh nào cũng được nhận diện kèm lịch sử, không phải kể lại từ đầu",
				"Đo được tốc độ phản hồi từng nhân viên để đào tạo và phân ca công bằng",
				"Giờ cao điểm vẫn kiểm soát được, đơn hàng không trôi vì sót inbox",
			],
			en: [
				"No message is forgotten: the shared queue shows unanswered chats and their owners",
				"Customers are recognised with full history on any channel, never retelling their story",
				"Response speed per staff member is measurable for fair training and shift planning",
				"Peak hours stay under control and orders stop drifting away over missed inboxes",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là thêm một ứng dụng gom chat giá rẻ không nối được với dữ liệu đơn hàng và hồ sơ khách, hoặc quy định miệng “ai rảnh thì trả lời”. Nó rẻ hôm nay nhưng vẫn không trả lời được câu hỏi quan trọng nhất: tin nào đang bị sót, khách này đã mua gì, ai chịu trách nhiệm. Khi lượng tin tăng, doanh nghiệp lại trả giá bằng đơn hàng mất mà không biết mình mất ở đâu.",
			en: "The cheap trap is a low-cost chat aggregator that cannot connect to order data and customer profiles, or a verbal rule of “whoever is free, reply”. It is cheap today but still cannot answer the questions that matter: which messages are being missed, what this customer bought, and who is accountable. As message volume grows, the business pays again with orders lost without knowing where.",
		},
		checklist: {
			vi: [
				"Liệt kê mọi kênh khách đang nhắn tới và ai đang giữ từng kênh",
				"Chốt một hàng đợi xử lý chung: tin mới vào phải có người phụ trách trong thời gian quy định",
				"Đặt chuẩn thời gian phản hồi theo kênh, có nhắc việc tự động khi quá hạn",
				"Gắn mọi cuộc trò chuyện vào hồ sơ khách duy nhất kèm lịch sử mua hàng",
				"Xem báo cáo sót tin và tốc độ phản hồi mỗi tuần để chỉnh phân ca",
			],
			en: [
				"List every channel customers message on and who currently holds each one",
				"Declare one shared handling queue: every new message gets an owner within a set time",
				"Set response-time standards per channel with automatic overdue reminders",
				"Attach every conversation to one customer profile with purchase history",
				"Review missed-message and response-speed reports weekly to adjust shifts",
			],
		},
		faq: [
			{
				question: {
					vi: "Doanh nghiệp đang trả lời khách ở mấy kênh thì cần gom về CRM?",
					en: "How many channels justify bringing messages into a CRM?",
				},
				answer: {
					vi: "Từ hai kênh trở lên đã bắt đầu sót tin và trùng lịch sử khách. Gom sớm khi lượng tin còn vừa phải giúp đội ngũ quen quy trình phân công, nhắc việc trước khi giờ cao điểm làm mọi thứ rối lên.",
					en: "From two channels upward, missed messages and duplicated customer history already begin. Consolidating early, while volume is manageable, lets the team learn assignment and reminder workflows before peak hours make everything chaotic.",
				},
			},
			{
				question: {
					vi: "Nhân viên quen dùng điện thoại cá nhân, chuyển hệ thống có khó không?",
					en: "Staff are used to personal phones — is switching hard?",
				},
				answer: {
					vi: "MER triển khai theo đợt: giữ nguyên các kênh khách đang nhắn, chỉ đổi nơi đội ngũ xử lý về một hàng đợi chung có phân công và lịch sử. Nhân viên vẫn trả lời nhanh như cũ, nhưng quản lý nhìn thấy toàn cảnh và không tin nào bị sót.",
					en: "MER rolls out in phases: customers keep messaging on the same channels, only the team's handling moves into one shared queue with assignment and history. Staff reply just as fast, but management sees the whole picture and no message is missed.",
				},
			},
			{
				question: {
					vi: "MER Platform có sẵn module nào cho việc này?",
					en: "Which MER Platform modules cover this?",
				},
				answer: {
					vi: "Module CRM, bán hàng đa kênh (omnichannel) và thông báo tự động đã có sẵn trên nền tảng MER, mở rộng theo quy mô mà không xây lại từ đầu. Nhắn Zalo 093.878.8091 để team MER tư vấn cấu hình theo số kênh và lượng tin của bạn.",
					en: "CRM, omnichannel selling and automatic notifications are already built into the MER Platform and scale without rebuilding from scratch. Message Zalo 093.878.8091 and the MER team will advise on a setup for your channel count and message volume.",
				},
			},
		],
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: vấn đề không phải nhân viên lười",
				en: "From the MER fanpage: the problem is not lazy staff",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform nhấn mạnh: sót inbox không phải lỗi thái độ, mà là thiếu hệ thống — không biết tin nào chưa trả lời, khách nhắn lại nhân viên mới không biết lịch sử, quản lý không đo được tốc độ phản hồi của từng người.",
					en: "The original MER Platform fanpage post stresses that missed inboxes are not an attitude problem but a missing system — nobody knows which messages are unanswered, new staff have no history when customers write again, and management cannot measure response speed.",
				},
				{
					vi: "Giải pháp là đưa mọi khách hàng về một hệ thống CRM duy nhất, có phân công người phụ trách, nhắc việc khi quá hạn trả lời và lưu toàn bộ lịch sử trao đổi. Doanh nghiệp bạn đang trả lời khách ở mấy kênh? Nhắn Zalo 093.878.8091 để team MER tư vấn.",
					en: "The fix is one CRM for every customer, with clear assignment, overdue-reply reminders and full conversation history. How many channels is your business answering on? Message Zalo 093.878.8091 for advice from the MER team.",
				},
			],
			bullets: {
				vi: [
					"Không biết tin nào chưa trả lời, tin nào đã xử lý",
					"Khách nhắn lại, nhân viên mới không biết lịch sử trước đó",
					"Quản lý không đo được tốc độ phản hồi của từng người",
				],
				en: [
					"Nobody knows which messages are unanswered or handled",
					"Returning customers meet staff with no prior history",
					"Management cannot measure each person's response speed",
				],
			},
		},
	},
	{
		slug: "quang-cao-ton-tien-don-hang-den-tu-dau",
		categorySlug: "kiem-soat-van-hanh",
		title: {
			vi: "Quảng cáo tốn tiền, nhưng đơn hàng đến từ đâu?",
			en: "Ads cost money — but where do the orders come from?",
		},
		excerpt: {
			vi: "Chạy quảng cáo mỗi tháng vài triệu tới vài chục triệu, đơn có về nhưng không biết kênh nào hiệu quả. Ba con số phải đo: chi phí, khách liên hệ, doanh thu thật.",
			en: "You spend millions on ads monthly and orders arrive, but which channel works? Measure three numbers: ad spend, enquiries, and real revenue per channel.",
		},
		date: "2026-12-12",
		readingMinutes: 6,
		image: "/images/mer-fanpage-quang-cao-ton-tien.svg",
		imageAlt: {
			vi: "Hình fanpage MER: quảng cáo tốn tiền, đơn hàng đến từ đâu, cần đo lường theo kênh",
			en: "MER fanpage artwork: ads cost money, where do orders come from, measure by channel",
		},
		tags: ["bao-cao", "khach-hang-crm", "kiem-soat-van-hanh"],
		moduleSlugs: [
			"reporting-alerts",
			"customer-crm",
			"growth-ai",
			"omnichannel",
		],
		industrySlugs: ["thuong-mai-dien-tu", "ban-le-erp", "my-pham-lam-dep"],
		pain: {
			vi: "Chạy quảng cáo mỗi tháng vài triệu tới vài chục triệu, đơn có về… nhưng hỏi đơn nào từ quảng cáo, đơn nào từ khách cũ, kênh nào hiệu quả nhất thì không ai trả lời chắc chắn. Chủ doanh nghiệp chỉ biết tổng tiền đã chi và tổng đơn đã về, còn ở giữa là một khoảng mờ: tăng ngân sách thì sợ lãng phí, cắt ngân sách thì sợ mất đơn. Mỗi quyết định quảng cáo vì thế đều là một lần đánh cược.",
			en: "You spend a few million to tens of millions on ads each month and orders do arrive… but ask which orders came from ads, which from returning customers, and which channel works best, and nobody can answer with confidence. The owner knows total spend and total orders, with a blur in between: raising the budget risks waste, cutting it risks losing orders. Every advertising decision becomes a gamble.",
		},
		rootCause: {
			vi: "Không đo được thì không tối ưu được, và gốc rễ là dữ liệu quảng cáo, khách liên hệ và đơn hàng nằm ở ba nơi khác nhau: nền tảng quảng cáo giữ chi phí, hộp thư giữ khách hỏi, phần mềm bán hàng giữ đơn — không có khóa chung để nối chúng lại. Hệ quả là tắt nhầm quảng cáo đang ra đơn, tăng tiền vào kênh không hiệu quả, và không biết chi phí để có một khách hàng là bao nhiêu.",
			en: "What cannot be measured cannot be optimised, and the root cause is that ad data, enquiries and orders live in three different places: the ad platform holds spend, inboxes hold enquiries, and sales software holds orders — with no common key joining them. The result is switching off ads that were producing orders, pouring more money into ineffective channels, and never knowing what one customer actually costs.",
		},
		trend: {
			vi: "Chi phí quảng cáo ngày càng đắt và cạnh tranh ngày càng gắt, nên doanh nghiệp bền vững không phải nơi chi nhiều nhất mà là nơi đo đúng nhất: biết từng kênh, từng chiến dịch tạo ra bao nhiêu khách liên hệ, bao nhiêu đơn và bao nhiêu doanh thu thật để dồn tiền vào chỗ sinh lời. Đo lường gắn với dữ liệu vận hành thật — đơn hàng, tồn kho, khách cũ — mới là lợi thế dài hạn, không phải bảng số liệu đẹp tách rời thực tế.",
			en: "Advertising keeps getting more expensive and competitive, so durable businesses are not the biggest spenders but the most accurate measurers: knowing how many enquiries, orders and how much real revenue each channel and campaign creates, so money flows where it earns. Measurement tied to real operational data — orders, stock, returning customers — is the long-term advantage, not a pretty dashboard detached from reality.",
		},
		solution: {
			vi: "MER Platform kết nối website, CRM, bán hàng và báo cáo trên một hệ thống: mỗi khách liên hệ được ghi nguồn kênh và chiến dịch ngay trong hồ sơ CRM, đơn hàng nối thẳng với khách và nguồn đó, module reporting-alerts và growth-ai tổng hợp chi phí quảng cáo, số khách liên hệ, số đơn và doanh thu thực tế theo từng kênh. Bạn nhìn rõ tiền quảng cáo đang tạo ra bao nhiêu doanh thu, kênh nào nên tăng, kênh nào nên dừng — bằng dữ liệu thật của chính doanh nghiệp.",
			en: "MER Platform connects website, CRM, sales and reporting in one system: every enquiry records its channel and campaign source inside the CRM profile, orders link straight to that customer and source, and the reporting-alerts and growth-ai modules aggregate ad spend, enquiries, orders and real revenue per channel. You see exactly how much revenue your ad money creates, which channel to scale and which to stop — from your own real data.",
		},
		benefits: {
			vi: [
				"Biết chính xác một đơn hàng tốn bao nhiêu tiền quảng cáo, theo từng kênh",
				"Tăng ngân sách vào kênh sinh lời, dừng kênh đốt tiền mà không sợ tắt nhầm",
				"Phân biệt doanh thu từ quảng cáo với doanh thu từ khách cũ để chăm sóc đúng",
				"Quyết định quảng cáo bằng số liệu thật thay vì cảm giác và may rủi",
			],
			en: [
				"Know exactly what one order costs in ad spend, per channel",
				"Scale budgets into profitable channels and stop money-burning ones without fear",
				"Separate ad-driven revenue from returning-customer revenue to care for each properly",
				"Decide advertising from real numbers instead of gut feeling and luck",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là chỉ nhìn số liệu ngay trên nền tảng quảng cáo — lượt bấm, lượt nhắn tin — rồi kết luận kênh đó hiệu quả. Nó rẻ và đẹp, nhưng không nối được tới đơn hàng và doanh thu thật: tin nhắn nhiều mà đơn ít, đơn nhiều mà toàn khách cũ. Doanh nghiệp tưởng mình đang tối ưu, thực ra đang tăng tiền vào nơi chỉ tạo ra số liệu đẹp.",
			en: "The cheap trap is judging channels only by numbers inside the ad platform — clicks and messages — and calling that effectiveness. It is cheap and pretty, but never connects to orders and real revenue: many messages, few orders; many orders, all from returning customers. The business thinks it is optimising while actually pouring more money where only the metrics look good.",
		},
		checklist: {
			vi: [
				"Quy định ghi nguồn kênh/chiến dịch cho mọi khách liên hệ mới, không ngoại lệ",
				"Nối đơn hàng với hồ sơ khách và nguồn của khách đó trong cùng một hệ thống",
				"Đo đủ 3 số theo kênh: chi phí quảng cáo, số khách liên hệ, số đơn và doanh thu thật",
				"Tính chi phí cho một khách hàng và một đơn hàng mỗi tuần, so sánh giữa các kênh",
				"Chỉ tăng ngân sách khi kênh chứng minh được doanh thu, không tăng theo cảm giác",
			],
			en: [
				"Require channel/campaign source on every new enquiry, no exceptions",
				"Link orders to the customer profile and that customer's source in one system",
				"Measure all 3 numbers per channel: ad spend, enquiries, orders and real revenue",
				"Calculate cost per customer and per order weekly, compared across channels",
				"Raise budgets only when a channel proves revenue, never on gut feeling",
			],
		},
		faq: [
			{
				question: {
					vi: "Ngân sách quảng cáo nhỏ có cần đo lường kỹ vậy không?",
					en: "Is this level of measurement needed on a small ad budget?",
				},
				answer: {
					vi: "Ngân sách càng nhỏ càng cần đo đúng, vì một kênh đốt tiền có thể ăn hết phần lãi. Bắt đầu chỉ cần ghi nguồn cho từng khách liên hệ và nối với đơn hàng là đã thấy kênh nào đáng giữ.",
					en: "The smaller the budget, the more accurate measurement matters, because one money-burning channel can eat all the profit. Recording the source of each enquiry and linking it to orders is enough to see which channel deserves to stay.",
				},
			},
			{
				question: {
					vi: "Khách thấy quảng cáo nhưng mua qua kênh khác thì tính sao?",
					en: "What if customers see an ad but buy through another channel?",
				},
				answer: {
					vi: "Hồ sơ khách trong CRM giữ nguồn đầu tiên và toàn bộ lịch sử tương tác, nên đơn hàng vẫn truy được về chiến dịch đã đưa khách tới. Cách ghi nhận nhất quán quan trọng hơn việc tranh luận từng trường hợp lẻ.",
					en: "The CRM profile keeps the original source and full interaction history, so the order still traces back to the campaign that brought the customer in. Consistent attribution matters more than debating individual cases.",
				},
			},
			{
				question: {
					vi: "MER giúp đo hiệu quả quảng cáo thế nào?",
					en: "How does MER help measure advertising effectiveness?",
				},
				answer: {
					vi: "Website, CRM, bán hàng và báo cáo nằm trên một hệ thống nên chi phí, khách liên hệ, đơn và doanh thu nối được với nhau theo kênh. Nhắn Zalo 093.878.8091, team MER tư vấn cách đo lường đúng cho mô hình bán hàng của bạn.",
					en: "Website, CRM, sales and reporting sit in one system, so spend, enquiries, orders and revenue connect per channel. Message Zalo 093.878.8091 and the MER team will advise on the right measurement setup for your sales model.",
				},
			},
		],
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: không đo được thì không tối ưu được",
				en: "From the MER fanpage: unmeasured means unoptimisable",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform chỉ ra ba hệ quả khi không đo được quảng cáo: tắt nhầm quảng cáo đang ra đơn, tăng tiền vào kênh không hiệu quả, và không biết chi phí để có một khách hàng là bao nhiêu.",
					en: "The original MER Platform fanpage post names three consequences of unmeasured advertising: switching off ads that were producing orders, adding money to ineffective channels, and never knowing what one customer costs.",
				},
				{
					vi: "Doanh nghiệp cần đo đủ 3 số — chi phí quảng cáo, số khách liên hệ, số đơn và doanh thu thực tế — theo từng kênh, từng chiến dịch. Bạn có đang biết chính xác một đơn hàng tốn bao nhiêu tiền quảng cáo không? Nhắn Zalo 093.878.8091, team MER tư vấn cách đo lường đúng.",
					en: "Businesses need all 3 numbers — ad spend, enquiries, orders and real revenue — per channel and campaign. Do you know exactly what one order costs you in ad spend? Message Zalo 093.878.8091 and the MER team will advise on measuring it right.",
				},
			],
			bullets: {
				vi: [
					"Tắt nhầm quảng cáo đang ra đơn",
					"Tăng tiền vào kênh không hiệu quả",
					"Không biết chi phí để có một khách hàng là bao nhiêu",
				],
				en: [
					"Switching off ads that were producing orders",
					"Adding money to ineffective channels",
					"Not knowing what one customer costs to acquire",
				],
			},
		},
	},
	{
		slug: "khach-cu-bi-bo-quen-doanh-thu-de-nhat-bi-lang-phi",
		categorySlug: "giai-quyet-noi-lo-khach-hang",
		title: {
			vi: "Khách cũ bị bỏ quên: doanh thu dễ nhất bị lãng phí",
			en: "Forgotten returning customers: the easiest revenue wasted",
		},
		excerpt: {
			vi: "Doanh nghiệp chi nhiều tiền tìm khách mới, trong khi khách đã mua — người dễ mua lại nhất — không ai chăm sóc. Cách nhắc việc, giữ khách cũ bằng CRM.",
			en: "Businesses spend heavily finding new customers while past buyers — the easiest to sell to again — get no care. How CRM reminders keep returning customers.",
		},
		date: "2026-12-12",
		readingMinutes: 6,
		image: "/images/mer-fanpage-khach-cu-bo-quen.svg",
		imageAlt: {
			vi: "Hình fanpage MER: khách cũ bị bỏ quên, doanh thu dễ nhất đang bị lãng phí",
			en: "MER fanpage artwork: returning customers forgotten, the easiest revenue being wasted",
		},
		tags: ["khach-hang-crm", "noi-lo-khach-hang", "bao-cao"],
		moduleSlugs: [
			"customer-crm",
			"marketing-automation",
			"notifications",
			"customer-self-service",
		],
		industrySlugs: ["ban-le-erp", "my-pham-lam-dep", "fnb-dich-vu"],
		pain: {
			vi: "Nhiều doanh nghiệp chi rất nhiều tiền tìm khách mới, trong khi khách đã từng mua hàng — những người dễ mua lại nhất — lại không ai chăm sóc. Khách mua xong là mất liên lạc, không ai nhớ sinh nhật, lịch tái mua hay lịch bảo hành của họ. Rồi một ngày khách sang đối thủ, không phải vì giá rẻ hơn, mà chỉ vì bên kia hỏi thăm trước. Doanh thu dễ nhất của doanh nghiệp cứ thế lặng lẽ chảy đi.",
			en: "Many businesses spend heavily finding new customers, while people who already bought — the easiest to sell to again — receive no care at all. After the purchase, contact is lost; nobody remembers their birthday, repurchase cycle or warranty schedule. Then one day the customer moves to a competitor, not for a lower price, but simply because the other side asked after them first. The business's easiest revenue quietly drains away.",
		},
		rootCause: {
			vi: "Gốc rễ là không có hệ thống nhắc việc: lịch sử mua hàng nằm trong file rời hoặc trí nhớ nhân viên, không phân nhóm khách theo hành vi, không ai được giao trách nhiệm liên hệ lại đúng thời điểm. Chăm sóc khách cũ vì thế phụ thuộc vào việc nhân viên có nhớ hay không — mà khi bận bán cho khách mới, việc nhớ khách cũ luôn là việc bị đẩy xuống cuối danh sách.",
			en: "The root cause is the absence of a reminder system: purchase history sits in scattered files or staff memory, customers are not segmented by behaviour, and nobody is assigned to re-contact them at the right moment. Caring for returning customers therefore depends on whether staff happen to remember — and when busy selling to new customers, remembering old ones always falls to the bottom of the list.",
		},
		trend: {
			vi: "Chi phí tìm khách mới ngày càng đắt, nên doanh nghiệp bền vững đầu tư vào doanh thu lặp lại: giữ khách cũ, tăng tần suất mua lại và giá trị mỗi khách theo thời gian. Điều này không cần chiến dịch hoành tráng, chỉ cần dữ liệu khách tập trung và nhắc việc đúng thời điểm — sinh nhật, tái mua, bảo hành, ưu đãi đúng người. Ai chăm khách cũ đều đặn hơn sẽ thắng, kể cả khi ngân sách quảng cáo nhỏ hơn.",
			en: "Acquiring new customers keeps getting more expensive, so durable businesses invest in repeat revenue: retaining past buyers and growing purchase frequency and lifetime value. This needs no grand campaign, only centralised customer data and reminders at the right moment — birthdays, repurchases, warranties, offers to the right people. Whoever cares for returning customers more consistently wins, even on a smaller ad budget.",
		},
		solution: {
			vi: "MER Platform có module CRM giữ lịch sử mua hàng và phân nhóm khách, khách hàng thân thiết và tích điểm, marketing-automation gửi ưu đãi đúng người đúng thời điểm, notifications tự động nhắc nhân viên liên hệ đúng hẹn. Chăm sóc khách cũ trở thành quy trình hệ thống vận hành mỗi ngày, không còn phụ thuộc trí nhớ — doanh nghiệp giữ được khách cũ và tăng doanh thu lặp lại trên cùng một nền tảng với bán hàng và kho.",
			en: "MER Platform includes CRM holding purchase history and customer segmentation, loyalty and points, marketing-automation sending offers to the right people at the right time, and notifications automatically prompting staff to re-contact on schedule. Caring for returning customers becomes a daily system workflow instead of relying on memory — retaining past buyers and growing repeat revenue on the same platform as sales and inventory.",
		},
		benefits: {
			vi: [
				"Khách cũ được liên hệ đúng thời điểm tái mua, bảo hành, sinh nhật — không ai bị bỏ quên",
				"Doanh thu lặp lại tăng mà không phải tăng tương ứng chi phí quảng cáo tìm khách mới",
				"Ưu đãi gửi đúng phân nhóm khách, không nhắn tràn lan gây khó chịu",
				"Chủ doanh nghiệp thấy rõ tỷ lệ khách quay lại để quyết định đầu tư chăm sóc",
			],
			en: [
				"Returning customers are contacted at repurchase, warranty and birthday moments — nobody forgotten",
				"Repeat revenue grows without a matching rise in new-customer ad spend",
				"Offers go to the right customer segments instead of annoying mass messages",
				"The owner sees the return rate clearly to decide care investments",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là thỉnh thoảng nhắn tin hàng loạt cho toàn bộ danh sách khách bằng công cụ giá rẻ, không phân nhóm, không lịch sử. Nó rẻ nhưng làm khách khó chịu, bị chặn số, và vẫn không trả lời được ai sắp tái mua, ai sắp hết bảo hành. Tiết kiệm ở khâu chăm sóc khách cũ là tự cắt đi nguồn doanh thu rẻ nhất của chính mình.",
			en: "The cheap trap is occasional mass messaging to the whole customer list with a low-cost tool — no segmentation, no history. It is cheap but annoys customers, gets numbers blocked, and still cannot say who is about to repurchase or whose warranty is expiring. Saving money on returning-customer care means cutting off your own cheapest revenue source.",
		},
		checklist: {
			vi: [
				"Đưa toàn bộ khách đã mua vào một hồ sơ CRM kèm lịch sử đơn hàng",
				"Phân nhóm khách theo tần suất mua, giá trị và thời gian chưa quay lại",
				"Đặt nhắc việc tự động cho sinh nhật, tái mua, bảo hành và chăm sóc sau bán",
				"Giao người phụ trách cho từng nhóm khách, đo tỷ lệ khách quay lại mỗi tháng",
				"Gửi ưu đãi đúng phân nhóm thay vì nhắn tràn lan cho mọi khách",
			],
			en: [
				"Bring every past buyer into one CRM profile with order history",
				"Segment customers by purchase frequency, value and time since last visit",
				"Set automatic reminders for birthdays, repurchases, warranties and after-sales care",
				"Assign an owner to each customer segment and measure the return rate monthly",
				"Send offers to the right segments instead of blasting every customer",
			],
		},
		faq: [
			{
				question: {
					vi: "Khách cũ đã mất liên lạc lâu rồi, còn chăm lại được không?",
					en: "Can long-lost customers still be won back?",
				},
				answer: {
					vi: "Được, bắt đầu từ dữ liệu đơn hàng cũ: lọc khách từng mua giá trị cao hoặc mua nhiều lần, liên hệ lại bằng nội dung hữu ích và ưu đãi quay lại đúng phân nhóm. Hệ thống CRM giúp việc này thành đợt chăm sóc có đo lường, không phải nhắn mò.",
					en: "Yes — start from old order data: filter customers who bought high value or many times, and re-contact them with useful content and a return offer matched to their segment. CRM turns this into a measurable care campaign instead of random messaging.",
				},
			},
			{
				question: {
					vi: "Chăm khách cũ có làm phiền khách không?",
					en: "Will caring for returning customers annoy them?",
				},
				answer: {
					vi: "Chỉ khi nhắn tràn lan không đúng nhu cầu. Khi nội dung gắn với lịch sử mua thật — nhắc bảo hành, gợi ý tái mua đúng chu kỳ, ưu đãi sinh nhật — khách cảm thấy được nhớ tới, và đó là lý do họ quay lại thay vì sang đối thủ.",
					en: "Only when messages are indiscriminate. When content ties to real purchase history — warranty reminders, repurchase suggestions on cycle, birthday offers — customers feel remembered, and that is why they return instead of switching.",
				},
			},
			{
				question: {
					vi: "MER Platform hỗ trợ giữ khách cũ bằng module nào?",
					en: "Which MER Platform modules retain returning customers?",
				},
				answer: {
					vi: "CRM, khách hàng thân thiết/tích điểm, marketing-automation và thông báo tự động phối hợp trên một lõi dữ liệu. Lần cuối bạn liên hệ lại với khách cũ là khi nào? Nhắn Zalo 093.878.8091, team MER tư vấn giải pháp chăm sóc khách hàng phù hợp quy mô của bạn.",
					en: "CRM, loyalty/points, marketing-automation and automatic notifications work together on one data core. When did you last re-contact a returning customer? Message Zalo 093.878.8091 and the MER team will advise on a care solution for your scale.",
				},
			},
		],
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: khách sang đối thủ vì bên kia hỏi thăm trước",
				en: "From the MER fanpage: customers leave because the other side asked first",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform gọi tên đúng lãng phí này: không có hệ thống nhắc việc thì khách mua xong là mất liên lạc, không nhớ sinh nhật, lịch tái mua, lịch bảo hành — và khách sang đối thủ chỉ vì bên kia hỏi thăm trước.",
					en: "The original MER Platform fanpage post names this waste precisely: without a reminder system, contact ends after the purchase, birthdays, repurchase and warranty schedules are forgotten — and customers switch simply because the other side asked after them first.",
				},
				{
					vi: "Chăm sóc khách cũ đúng cách rất đơn giản: lưu lịch sử mua hàng, phân nhóm khách, tự động nhắc nhân viên liên hệ đúng thời điểm, gửi ưu đãi đúng người. Nhắn Zalo 093.878.8091 để team MER tư vấn giải pháp chăm sóc khách hàng.",
					en: "Caring for returning customers is simple: store purchase history, segment customers, automatically remind staff to contact them at the right moment, and send offers to the right people. Message Zalo 093.878.8091 for advice from the MER team.",
				},
			],
			bullets: {
				vi: [
					"Khách mua xong là mất liên lạc",
					"Không nhớ sinh nhật, lịch tái mua, lịch bảo hành",
					"Khách sang đối thủ chỉ vì bên kia hỏi thăm trước",
				],
				en: [
					"Contact ends right after the purchase",
					"Birthdays, repurchase and warranty schedules forgotten",
					"Customers switch because the other side asked first",
				],
			},
		},
	},
	{
		slug: "ten-mien-website-co-that-su-thuoc-ve-doanh-nghiep",
		categorySlug: "bao-mat-du-lieu-doanh-nghiep",
		title: {
			vi: "Tên miền website có thật sự thuộc về doanh nghiệp?",
			en: "Does your website domain truly belong to your business?",
		},
		excerpt: {
			vi: "Làm website xong mới phát hiện tên miền, hosting, dữ liệu khách đều đứng tên đơn vị làm web. Nguyên tắc sở hữu, bàn giao minh bạch cần chốt từ đầu.",
			en: "Many businesses discover after launch that the domain, hosting and customer data are registered to the web vendor. Ownership principles to settle from day one.",
		},
		date: "2026-12-12",
		readingMinutes: 6,
		image: "/images/mer-fanpage-ten-mien.svg",
		imageAlt: {
			vi: "Hình fanpage MER: tên miền website có thật sự là của doanh nghiệp bạn không",
			en: "MER fanpage artwork: is your website domain really yours",
		},
		tags: ["bao-mat-du-lieu", "website-figma", "noi-lo-khach-hang"],
		moduleSlugs: [
			"platform-admin",
			"architecture-operations",
			"audit-activity",
			"site-operations",
		],
		industrySlugs: [
			"nen-tang-tuy-bien",
			"thuong-mai-dien-tu",
			"ban-le-erp",
		],
		pain: {
			vi: "Nhiều doanh nghiệp làm website xong mới phát hiện: tên miền, hosting, dữ liệu khách hàng đều đứng tên đơn vị làm web hoặc một cá nhân nào đó. Khi muốn đổi nhà cung cấp, rắc rối bắt đầu: không lấy lại được tên miền là mất luôn thương hiệu trên internet, không có bản sao lưu dữ liệu phải làm lại từ đầu, website bị khóa khiến khách không truy cập được. Tài sản số xây nhiều năm bỗng nằm trong tay người khác.",
			en: "Many businesses discover only after launch that the domain, hosting and customer data are all registered to the web vendor or some individual. When they want to change providers, trouble begins: failing to recover the domain means losing the brand on the internet, having no data backup means starting over, and a locked website leaves customers unable to visit. A digital asset built over years suddenly sits in someone else's hands.",
		},
		rootCause: {
			vi: "Gốc rễ là lúc ký hợp đồng, doanh nghiệp chỉ quan tâm giao diện và giá, không chốt quyền sở hữu: tên miền đăng ký bằng thông tin của ai, tài khoản quản trị cao nhất do ai giữ, dữ liệu sao lưu ở đâu và bàn giao thế nào khi kết thúc hợp tác. Nhà cung cấp giữ hết tài khoản thì tiện cho họ, nhưng doanh nghiệp mất quyền chủ động — và càng vận hành lâu, chi phí lấy lại càng lớn.",
			en: "The root cause is that at signing time the business focuses only on design and price, never settling ownership: whose details the domain is registered under, who holds the top admin account, where data is backed up and how handover works when cooperation ends. A vendor holding every account is convenient for them, but the business loses control — and the longer it operates, the more expensive recovery becomes.",
		},
		trend: {
			vi: "Tên miền, dữ liệu khách và hệ thống vận hành là tài sản cốt lõi của doanh nghiệp số, ngang hàng với thương hiệu và mặt bằng. Xu hướng bền vững là minh bạch sở hữu ngay từ đầu: doanh nghiệp giữ tài khoản gốc, nhà cung cấp được cấp quyền kỹ thuật vừa đủ, sao lưu định kỳ và bàn giao rõ ràng. Đơn vị làm web tự tin vào chất lượng sẽ không cần giữ tài sản của khách làm con tin.",
			en: "The domain, customer data and operating system are core assets of a digital business, on par with the brand and the premises. The durable direction is transparent ownership from day one: the business holds the root accounts, the vendor receives just enough technical access, backups run on schedule and handover is explicit. A web partner confident in its quality never needs to hold a client's assets hostage.",
		},
		solution: {
			vi: "MER bàn giao minh bạch: tài khoản, dữ liệu và hệ thống thuộc về doanh nghiệp của bạn, team đồng hành bảo trì dài hạn sau bàn giao. Trên MER Platform, phân quyền theo vai trò và nhật ký hoạt động giúp doanh nghiệp giữ quyền quản trị cao nhất trong khi đội kỹ thuật chỉ chạm vào phần việc được giao; sao lưu và xuất dữ liệu là quy trình chuẩn, không phải đặc ân phải xin. Bạn đổi hướng phát triển hay mở rộng quy mô đều chủ động, không bị khóa vào một cá nhân hay đơn vị nào.",
			en: "MER hands over transparently: accounts, data and the system belong to your business, with the team maintaining it long-term after handover. On MER Platform, role-based permissions and activity logs keep top admin rights with the business while engineers touch only their assigned work; backup and data export are standard processes, not favours to beg for. You stay in control whether you pivot or scale, never locked to any individual or vendor.",
		},
		benefits: {
			vi: [
				"Tên miền và thương hiệu trên internet đứng tên doanh nghiệp, không ai lấy mất được",
				"Dữ liệu khách hàng có sao lưu định kỳ, khôi phục được khi sự cố xảy ra",
				"Đổi nhà cung cấp hay mở rộng hệ thống đều chủ động, không bị khóa website",
				"Phân quyền rõ ràng: doanh nghiệp giữ quyền cao nhất, kỹ thuật làm đúng phần việc",
			],
			en: [
				"The domain and online brand are registered to the business; nobody can take them",
				"Customer data is backed up on schedule and recoverable when incidents happen",
				"Changing providers or scaling the system stays in your control, no locked website",
				"Clear permissions: the business holds top rights, engineers do only their assigned work",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là gói website trọn gói giá thấp trong đó nhà cung cấp giữ tên miền, hosting và dữ liệu để “tiện quản lý”. Nó rẻ và nhàn lúc đầu, nhưng khi muốn nâng cấp, đổi đơn vị hay tự vận hành, doanh nghiệp phát hiện mình không sở hữu gì cả — phải chuộc lại tên miền, làm lại website, mất dữ liệu khách tích lũy nhiều năm. Rẻ sai chỗ ở quyền sở hữu là cái giá đắt nhất.",
			en: "The cheap trap is the low-priced all-in-one website package where the vendor keeps the domain, hosting and data for “convenient management”. It is cheap and effortless at first, but when you want to upgrade, switch vendors or operate it yourself, you discover you own nothing — buying back the domain, rebuilding the website, losing years of accumulated customer data. Saving money on ownership is the highest price of all.",
		},
		checklist: {
			vi: [
				"Kiểm tra tên miền đang đăng ký bằng thông tin doanh nghiệp hay cá nhân/đơn vị khác",
				"Giữ tài khoản quản trị cao nhất của tên miền, hosting và hệ thống trong tay doanh nghiệp",
				"Chốt trong hợp đồng: quyền sở hữu dữ liệu, mã nguồn, sao lưu và bàn giao khi kết thúc",
				"Sao lưu dữ liệu định kỳ và thử khôi phục, không chỉ tin vào lời hứa sao lưu",
				"Cấp quyền kỹ thuật vừa đủ cho nhà cung cấp, thu hồi được khi không còn hợp tác",
			],
			en: [
				"Check whether the domain is registered to the business or to another person/vendor",
				"Keep top admin accounts for domain, hosting and system in the business's hands",
				"Settle in the contract: data and source ownership, backups and end-of-cooperation handover",
				"Back up data on schedule and test restoration, not just trust backup promises",
				"Grant vendors just enough technical access, revocable when cooperation ends",
			],
		},
		faq: [
			{
				question: {
					vi: "Làm sao biết tên miền của mình đang đứng tên ai?",
					en: "How do I know whose name my domain is registered under?",
				},
				answer: {
					vi: "Tra cứu thông tin đăng ký tên miền (WHOIS) và đối chiếu email, tổ chức đăng ký với thông tin doanh nghiệp; đồng thời kiểm tra ai đang giữ tài khoản tại nhà đăng ký. Nếu không phải doanh nghiệp, cần yêu cầu chuyển quyền sở hữu càng sớm càng tốt.",
					en: "Look up the domain registration (WHOIS) and compare the registrant email and organisation with your business details; also check who holds the account at the registrar. If it is not the business, request an ownership transfer as early as possible.",
				},
			},
			{
				question: {
					vi: "Nhà cung cấp cũ giữ hết tài khoản thì lấy lại thế nào?",
					en: "The old vendor holds every account — how do we recover them?",
				},
				answer: {
					vi: "Ưu tiên thương lượng bàn giao bằng văn bản dựa trên hợp đồng và chứng từ thanh toán; với tên miền, nhà đăng ký có quy trình xác minh chủ sở hữu thương hiệu. Team MER có thể tư vấn lộ trình lấy lại quyền kiểm soát và chuyển hệ thống về nền tảng thuộc về doanh nghiệp bạn.",
					en: "Start with a written handover negotiation based on the contract and payment records; for domains, registrars have brand-owner verification processes. The MER team can advise on a roadmap to regain control and move the system onto a platform your business owns.",
				},
			},
			{
				question: {
					vi: "MER bàn giao những gì sau khi làm website, hệ thống?",
					en: "What does MER hand over after building a website or system?",
				},
				answer: {
					vi: "Tài khoản, dữ liệu và hệ thống thuộc về doanh nghiệp của bạn; MER đồng hành bảo trì dài hạn sau bàn giao với phân quyền rõ ràng. Bạn đã kiểm tra tên miền của mình đứng tên ai chưa? Nhắn Zalo 093.878.8091, team MER hướng dẫn kiểm tra miễn phí.",
					en: "Accounts, data and the system belong to your business; MER maintains it long-term after handover with clear permissions. Have you checked whose name your domain is under? Message Zalo 093.878.8091 and the MER team will guide a free check.",
				},
			},
		],
		fanpageSection: {
			heading: {
				vi: "Từ fanpage MER: nguyên tắc an toàn về quyền sở hữu",
				en: "From the MER fanpage: the safe ownership principle",
			},
			paragraphs: [
				{
					vi: "Bài viết gốc trên fanpage MER Platform đặt câu hỏi: tên miền website có thật sự là của doanh nghiệp bạn? Nguyên tắc an toàn rất rõ — tên miền đăng ký bằng thông tin doanh nghiệp, bạn giữ tài khoản quản trị cao nhất, dữ liệu được sao lưu định kỳ và bàn giao rõ ràng.",
					en: "The original MER Platform fanpage post asks: is your website domain really your business's? The safe principle is clear — register the domain under the business, hold the top admin account yourself, back up data on schedule and make handover explicit.",
				},
				{
					vi: "MER bàn giao minh bạch: tài khoản, dữ liệu và hệ thống thuộc về doanh nghiệp của bạn, team đồng hành bảo trì dài hạn sau bàn giao. Nhắn Zalo 093.878.8091 để team MER hướng dẫn kiểm tra miễn phí.",
					en: "MER hands over transparently: accounts, data and the system belong to your business, with long-term maintenance after handover. Message Zalo 093.878.8091 and the MER team will guide a free check.",
				},
			],
			bullets: {
				vi: [
					"Không lấy lại được tên miền — mất luôn thương hiệu trên internet",
					"Không có bản sao lưu dữ liệu, phải làm lại từ đầu",
					"Website bị khóa, khách không truy cập được",
				],
				en: [
					"Failing to recover the domain means losing the online brand",
					"No data backup means starting over from scratch",
					"A locked website leaves customers unable to visit",
				],
			},
		},
	},
];
