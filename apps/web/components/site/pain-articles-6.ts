// Noi dung noi lo theo nganh (dot ngay 13/12/2026): 6 bai dong bo website
// va fanpage MER, moi bai mot nganh va mot noi lo khac nhau. Song ngu vi/en
// tuong duong; khong bia so lieu, khach hang hay testimonial; moi loi ich
// deu la chi so doanh nghiep tu theo doi. Du lieu co cau truc nay la diem
// noi de module MER Platform (content-cms) quan tri: slug, danh muc, the,
// module lien quan, nganh, FAQ va anh bia deu la truong rieng, san sang
// dong bo vao admin khi bat quan tri noi dung tap trung.
import type { PainArticle, PainCategory } from "./pain-types";

export const PAIN_CATEGORIES_6: PainCategory[] = [
	{
		slug: "noi-lo-theo-nganh",
		name: { vi: "Nỗi lo theo ngành", en: "Industry pain points" },
		description: {
			vi: "Mỗi ngành một nỗi lo riêng: nhà hàng rối bếp giờ cao điểm, bất động sản nhiều lead mà không biết khách thật, spa mất khách sau lần đầu, nội thất báo giá chậm, thời trang lệch tồn size màu, trung tâm đào tạo học viên bỏ học giữa chừng. Chuyên mục này gọi đúng từng nỗi lo theo ngành và chỉ ra cách MER Platform xử lý bằng pack ngành, module chọn thêm và frontend riêng theo Figma.",
			en: "Every industry has its own worry: restaurants with chaotic peak-hour kitchens, real estate with many leads but no idea who is serious, spas losing clients after one visit, interior firms quoting too slowly, fashion brands with skewed size and colour stock, training centres losing students mid-course. This category names each industry pain and shows how MER Platform answers with industry packs, optional modules and a bespoke Figma frontend.",
		},
		image: "/images/mer-wide-day13-nha-hang-gio-cao-diem.svg",
		imageAlt: {
			vi: "Bếp nhà hàng giờ cao điểm với phiếu order và màn hình bếp",
			en: "A restaurant kitchen at peak hour with order tickets and a kitchen display",
		},
	},
];

export const PAIN_ARTICLES_6: PainArticle[] = [
	{
		slug: "nha-hang-gio-cao-diem-bep-roi-mon-ra-cham",
		categorySlug: "noi-lo-theo-nganh",
		title: {
			vi: "Nhà hàng: bếp rối, món ra chậm giờ cao điểm",
			en: "Restaurant peak hour: chaotic kitchen, slow dishes, guests leaving",
		},
		excerpt: {
			vi: "Giờ cao điểm, order giấy chồng nhau, bếp không biết món nào làm trước, khách chờ lâu rồi bỏ về. Vấn đề không ở tay nghề bếp mà ở luồng order chưa có hệ thống.",
			en: "At peak hour, paper orders pile up, the kitchen cannot tell which dish comes first, and guests wait then leave. The problem is not cooking skill but an order flow with no system behind it.",
		},
		date: "2026-12-13",
		readingMinutes: 7,
		image: "/images/mer-wide-day13-nha-hang-gio-cao-diem.svg",
		imageAlt: {
			vi: "Quầy bếp nhà hàng với món ăn, phiếu order treo và màn hình bếp",
			en: "A restaurant kitchen pass with dishes, hanging order tickets and a kitchen display",
		},
		tags: ["fnb", "dat-lich", "noi-lo-khach-hang", "bao-cao"],
		moduleSlugs: ["fnb-kitchen", "pos-sales", "services-booking", "catalog-inventory", "reporting-alerts"],
		industrySlugs: ["fnb-dich-vu", "ban-le-erp"],
		pain: {
			vi: "Mười hai giờ trưa, nhà hàng kín bàn. Nhân viên chạy bàn ghi order vào giấy, xé phiếu đưa vào bếp, bếp trưởng hô món, món ra không đúng thứ tự bàn gọi trước. Bàn đến sau có món trước, bàn gọi trước chờ mãi không thấy, khách gọi nhân viên hỏi thì không ai trả lời chắc món của mình đang ở khâu nào. Một vài bàn đứng dậy bỏ về, vài bàn ăn xong nhưng thề không quay lại. Chủ nhà hàng nhìn doanh thu giờ cao điểm tưởng là đông khách, nhưng thật ra đang mất khách ngay trong lúc đông nhất — mất vì chờ, không phải vì món dở.",
			en: "Noon, and the restaurant is full. Servers write orders on paper, tear off tickets for the kitchen, the head chef calls dishes out, and plates leave in a different order from how tables ordered. A later table eats first, an earlier table waits with no answer about where its food is in the queue. Some guests stand up and leave; others finish but swear never to return. The owner sees peak-hour revenue and thinks business is booming, while actually losing guests at the busiest moment — lost to waiting, not to bad food.",
		},
		rootCause: {
			vi: "Nguyên nhân gốc là luồng order đi bằng giấy và bằng miệng: không ai nhìn thấy toàn bộ hàng đợi của bếp, không có thứ tự ưu tiên rõ ràng theo thời gian gọi món, món hết nguyên liệu vẫn được nhận order rồi mới báo khách đổi món, và đặt bàn trước không nối với tình trạng bàn thật. Bếp càng cố nhanh càng rối vì thông tin đến rời rạc, trùng lặp và không có trạng thái. Đây là bài toán điều phối, không phải bài toán tăng thêm người: thêm nhân viên chạy giấy chỉ làm phiếu chồng cao hơn.",
			en: "The root cause is an order flow that travels on paper and by shouting: nobody sees the kitchen's whole queue, there is no clear priority by order time, dishes whose ingredients have run out are still accepted and only later swapped, and advance reservations are not connected to real table status. The harder the kitchen pushes, the messier it gets, because information arrives fragmented, duplicated and without status. This is a coordination problem, not a headcount problem: more runners only stack the tickets higher.",
		},
		trend: {
			vi: "Nhà hàng vận hành tốt đang chuyển order thành dữ liệu ngay từ bàn: khách hoặc nhân viên gọi món trên thiết bị, đơn tự xếp hàng theo thời gian, bếp nhìn màn hình biết món nào làm trước, món nào đang chờ, món nào đã ra. Đặt bàn, thực đơn, tồn nguyên liệu và thanh toán nối thành một mạch, để giờ cao điểm là lúc hệ thống gánh việc điều phối thay con người. Xu hướng này bền vì nó giải quyết đúng điểm nghẽn: thông tin, không phải sức người.",
			en: "Well-run restaurants now turn orders into data right at the table: guests or servers order on a device, orders queue themselves by time, and the kitchen screen shows what to cook first, what is waiting and what has gone out. Reservations, menu, ingredient stock and payment connect into one flow, so at peak hour the system carries the coordination instead of people. This trend lasts because it fixes the real bottleneck: information, not manpower.",
		},
		solution: {
			vi: "Trên MER Platform, pack F&B lắp module fnb-kitchen cho màn hình bếp (KDS) xếp món theo thứ tự và trạng thái, pos-sales cho gọi món và thanh toán tại bàn hoặc quầy, services-booking cho đặt bàn và nhắc hẹn, catalog-inventory trừ nguyên liệu theo định lượng từng món để món sắp hết được cảnh báo trước khi nhận order thừa, và reporting-alerts cho báo cáo món bán chạy, giờ đông khách và thời gian ra món theo ca. Frontend đặt bàn và thực đơn được code tay theo Figma của nhà hàng, backend và admin dùng chung lõi MER, đội Design/Dev/QA bảo trì dài hạn. Muốn xem demo admin và ước tính phạm vi cho quán của mình, nhắn Zalo 093.878.8091 hoặc xem admin.mercms.shop, bảng giá tại /bang-gia và ước tính nhanh tại /uoc-tinh-chi-phi.",
			en: "On MER Platform, the F&B pack assembles fnb-kitchen for a kitchen display (KDS) that queues dishes by order and status, pos-sales for at-table and counter ordering and payment, services-booking for reservations and reminders, catalog-inventory deducting ingredients by recipe so dishes about to run out are flagged before over-ordering, and reporting-alerts for best-seller, peak-hour and dish-time reports by shift. The booking and menu frontend is hand-coded from the restaurant's Figma design over the shared MER core and admin, maintained long-term by the Design/Dev/QA team. To see the admin demo and estimate scope for your venue, message Zalo 093.878.8091 or visit admin.mercms.shop, pricing at /bang-gia and a quick estimate at /uoc-tinh-chi-phi.",
		},
		benefits: {
			vi: [
				"Bếp nhìn một hàng đợi duy nhất theo thứ tự gọi món, không còn phiếu giấy chồng chéo",
				"Nhân viên trả lời được món của khách đang ở khâu nào, giảm bàn bỏ về vì chờ không biết lý do",
				"Món sắp hết nguyên liệu được cảnh báo sớm, không nhận order rồi mới xin đổi món",
				"Báo cáo món bán chạy và giờ cao điểm giúp chuẩn bị nguyên liệu, xếp ca đúng nhu cầu thật",
			],
			en: [
				"The kitchen sees one queue ordered by order time, with no overlapping paper tickets",
				"Servers can say exactly where a guest's dish is, cutting walk-outs from unexplained waiting",
				"Dishes running low on ingredients are flagged early, before orders must be swapped",
				"Best-seller and peak-hour reports help prep ingredients and schedule shifts to real demand",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ ở đây là mua một phần mềm gọi món rời, rẻ tiền, không nối với kho nguyên liệu, đặt bàn và báo cáo. Giờ thường nó chạy được, giờ cao điểm nó vẫn để bếp tự xoay vì order không có trạng thái, món hết không tự khóa, cuối ngày số liệu không khớp với tiền thu. Rẻ ở khâu order nhưng đắt ở khâu mất khách và thất thoát nguyên liệu — đúng hai khoản nhà hàng không nhìn thấy trên hóa đơn phần mềm.",
			en: "The cheap trap here is a low-cost standalone ordering app that connects to neither ingredient stock, reservations nor reporting. It works in quiet hours, but at peak hour the kitchen still fends for itself because orders carry no status, sold-out dishes do not lock, and end-of-day figures do not match cash taken. Cheap at the ordering step, expensive in lost guests and ingredient leakage — exactly the two costs that never appear on the software invoice.",
		},
		checklist: {
			vi: [
				"Đo thời gian ra món giờ cao điểm trong một tuần để biết điểm nghẽn thật nằm ở khâu nào",
				"Chuẩn hóa thực đơn và định lượng nguyên liệu từng món trước khi đưa lên hệ thống",
				"Chốt quy tắc ưu tiên món: theo thời gian gọi, theo bàn hay theo nhóm món",
				"Nối đặt bàn với sơ đồ bàn thật để không nhận quá sức chứa giờ cao điểm",
				"Xem báo cáo món bán chạy mỗi tuần để chỉnh thực đơn và lượng chuẩn bị nguyên liệu",
			],
			en: [
				"Measure peak-hour dish times for a week to find where the real bottleneck sits",
				"Standardise the menu and per-dish ingredient quantities before loading them into the system",
				"Agree the dish priority rule: by order time, by table or by dish group",
				"Connect reservations to the real table map so peak hour is never overbooked",
				"Review best-seller reports weekly to adjust the menu and ingredient prep quantities",
			],
		},
		faq: [
			{
				question: {
					vi: "Quán nhỏ, chỉ đông một hai giờ mỗi ngày, có cần màn hình bếp không?",
					en: "We are small and busy only an hour or two a day — do we need a kitchen display?",
				},
				answer: {
					vi: "Chính một hai giờ đông đó quyết định khách có quay lại hay không. Phạm vi có thể bắt đầu gọn: gọi món và màn hình bếp trước, đặt bàn và kho nguyên liệu bật thêm khi cần, vì module trên MER bật theo giai đoạn chứ không phải mua tất cả cùng lúc.",
					en: "That one or two busy hours decide whether guests return. Scope can start lean: ordering and the kitchen display first, reservations and ingredient stock enabled later, because MER modules switch on by stage rather than all at once.",
				},
			},
			{
				question: {
					vi: "Nhân viên quen ghi giấy, chuyển sang gọi món trên thiết bị có khó không?",
					en: "Staff are used to paper — is switching to device ordering hard?",
				},
				answer: {
					vi: "Giao diện gọi món được dựng theo đúng thực đơn và thói quen của quán, món hay gọi nằm ở vị trí dễ chạm, tìm món không dấu tiếng Việt. Đội MER đào tạo theo ca thật và bảo trì sau bàn giao, nên chuyển đổi diễn ra trong vận hành chứ không phải học một hệ thống lạ.",
					en: "The ordering interface is built around your menu and habits, with frequent dishes one tap away and accent-free Vietnamese search. The MER team trains on real shifts and maintains the system after handover, so the switch happens inside operations, not as learning a foreign tool.",
				},
			},
			{
				question: {
					vi: "Hệ thống có biết món nào sắp hết nguyên liệu không?",
					en: "Does the system know which dishes are about to run out of ingredients?",
				},
				answer: {
					vi: "Có, khi định lượng từng món được khai báo: mỗi order trừ nguyên liệu tương ứng, tồn chạm ngưỡng thì hệ thống cảnh báo và có thể khóa món trên thực đơn gọi món, để nhân viên không nhận order cho món bếp không còn làm được.",
					en: "Yes, once per-dish quantities are declared: each order deducts its ingredients, and when stock hits the threshold the system alerts and can lock the dish on the ordering menu, so staff stop taking orders the kitchen cannot fulfil.",
				},
			},
		],
	},
	{
		slug: "bat-dong-san-lead-nhieu-khach-nao-that-muon-mua",
		categorySlug: "noi-lo-theo-nganh",
		title: {
			vi: "Bất động sản: lead nhiều, khách nào thật?",
			en: "Real estate: plenty of leads, no idea who is serious",
		},
		excerpt: {
			vi: "Chạy quảng cáo ra hàng trăm lead, đội kinh doanh gọi mỏi tay mà không biết ai thật sự muốn mua, ai chỉ hỏi cho vui. Tiền quảng cáo chảy đi, căn đẹp vẫn nằm đó.",
			en: "Ads bring hundreds of leads and the sales team calls until exhausted, without knowing who truly wants to buy and who is just browsing. Ad money flows out while good units sit unsold.",
		},
		date: "2026-12-13",
		readingMinutes: 7,
		image: "/images/mer-wide-day13-bat-dong-san-lead.svg",
		imageAlt: {
			vi: "Tòa nhà căn hộ và bảng mặt bằng giỏ hàng bất động sản tông nâu vàng",
			en: "Apartment buildings and a real-estate unit board in brown and gold tones",
		},
		tags: ["bat-dong-san", "khach-hang-crm", "noi-lo-khach-hang"],
		moduleSlugs: ["real-estate", "customer-crm", "marketing-automation", "notifications", "reporting-alerts"],
		industrySlugs: ["bat-dong-san", "nen-tang-tuy-bien"],
		pain: {
			vi: "Chiến dịch quảng cáo kết thúc, file Excel có thêm vài trăm dòng lead. Đội kinh doanh chia nhau gọi: số không nghe máy, số nghe rồi bảo chỉ xem cho biết, số hỏi giá xong im lặng. Người thật sự có nhu cầu và có tiền nằm lẫn trong danh sách đó, nhưng không ai nhận ra kịp thời; vài ngày sau họ đã đặt cọc ở dự án khác. Chủ sàn nhìn chi phí quảng cáo tăng đều, doanh số không tăng tương ứng, và câu hỏi cứ lặp lại: lead nhiều thế này, rốt cuộc khách thật ở đâu?",
			en: "The ad campaign ends and the spreadsheet gains a few hundred lead rows. The sales team splits the calls: numbers that never answer, people who were only looking, people who ask the price then go silent. The genuinely interested, funded buyers are in that list, but nobody spots them in time; days later they have placed a deposit on another project. The agency owner watches ad spend climb while sales do not, and the question repeats: with this many leads, where are the real buyers?",
		},
		rootCause: {
			vi: "Gốc rễ là mọi lead bị đối xử như nhau. Lead không được chấm điểm theo hành vi và nhu cầu — xem căn nào, hỏi gì, ngân sách bao nhiêu, đã đi xem nhà mẫu chưa — lịch hẹn và lịch sử chăm sóc nằm trong điện thoại từng nhân viên, giỏ hàng căn hộ cập nhật bằng file riêng nên tư vấn sai tình trạng căn là chuyện thường. Khi không có thứ tự ưu tiên, đội kinh doanh gọi theo cảm tính và thứ tự danh sách, khách nóng nguội dần trong lúc chờ được gọi đúng người, đúng lúc.",
			en: "The root cause is that every lead is treated the same. Leads are not scored by behaviour and need — which unit they viewed, what they asked, their budget, whether they visited the show flat — appointments and care history live on each salesperson's phone, and the unit inventory is updated in a separate file, so advising on a unit's wrong status is routine. With no priority order, the team calls by instinct and list order, and hot buyers cool down while waiting to be called by the right person at the right time.",
		},
		trend: {
			vi: "Sàn và chủ đầu tư vận hành tốt đang chuyển từ “nhiều lead” sang “lead có điểm”: mỗi khách được chấm điểm theo mức độ quan tâm thật, đội kinh doanh tập trung vào nhóm nóng trước, nhóm chưa sẵn sàng được chăm sóc tự động bằng thông tin đúng dự án họ quan tâm cho đến khi nóng lên. Giỏ hàng, lịch hẹn xem nhà và lịch sử chăm sóc nằm cùng một hệ thống, để không căn nào bị tư vấn trùng, không khách nào bị bỏ quên giữa hai nhân viên.",
			en: "Well-run agencies and developers are moving from “many leads” to “scored leads”: each prospect is scored by genuine interest, sales focuses on the hot group first, and the not-yet-ready group is nurtured automatically with information about the project they care about until they warm up. Inventory, viewing appointments and care history live in one system, so no unit is double-advised and no prospect is forgotten between two salespeople.",
		},
		solution: {
			vi: "Trên MER Platform, module real-estate quản lý dự án, tòa, căn, trạng thái mở bán và giỏ hàng cập nhật thật; customer-crm giữ hồ sơ lead, chấm điểm theo hành vi và nhu cầu, phân công người phụ trách và lịch sử chăm sóc; services-booking đặt lịch hẹn xem nhà mẫu; marketing-automation chăm sóc tự động nhóm lead chưa nóng bằng nội dung đúng dự án; notifications nhắc lịch hẹn và việc chăm sóc đến hạn; reporting-alerts báo cáo lead theo nguồn, tỷ lệ chuyển đổi theo giai đoạn để biết tiền quảng cáo đang sinh khách thật ở kênh nào. Website dự án code tay theo Figma nối thẳng form đăng ký vào CRM. Xem demo admin tại admin.mercms.shop, nhắn Zalo 093.878.8091 để trao đổi phạm vi, hoặc ước tính tại /uoc-tinh-chi-phi và xem /bang-gia.",
			en: "On MER Platform, the real-estate module manages projects, towers, units, sales status and live inventory; customer-crm holds lead profiles, scores them by behaviour and need, assigns owners and keeps care history; services-booking schedules show-flat visits; marketing-automation nurtures not-yet-hot leads with content about their project; notifications remind staff of appointments and due care tasks; and reporting-alerts shows leads by source and conversion by stage, so you know which ad channel produces real buyers. The project website is hand-coded from Figma with registration forms feeding straight into the CRM. See the admin demo at admin.mercms.shop, message Zalo 093.878.8091 to discuss scope, or estimate at /uoc-tinh-chi-phi and view /bang-gia.",
		},
		benefits: {
			vi: [
				"Đội kinh doanh gọi khách nóng trước theo điểm lead, không gọi mò theo thứ tự danh sách",
				"Giỏ hàng căn cập nhật thật, tư vấn đúng căn còn trống, không hứa trùng một căn cho hai khách",
				"Lead chưa sẵn sàng được chăm sóc tự động đúng dự án, không bị bỏ quên sau chiến dịch",
				"Biết kênh quảng cáo nào sinh khách thật để dồn ngân sách đúng chỗ",
			],
			en: [
				"Sales calls hot prospects first by lead score, not blindly down the list",
				"Live unit inventory means advising on truly available units, never promising one unit twice",
				"Not-yet-ready leads are nurtured automatically about their project, not forgotten after the campaign",
				"Know which ad channel produces real buyers and put budget where it works",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là mua thêm lead giá rẻ hoặc dùng một công cụ CRM rời không nối với giỏ hàng và website dự án. Lead rẻ thường là lead lạnh, làm danh sách dài thêm mà khách thật loãng hơn; CRM rời thì nhân viên phải nhập tay, dữ liệu chậm và sai, cuối cùng đội kinh doanh quay về Excel và điện thoại cá nhân. Tiết kiệm ở công cụ nhưng trả giá bằng khách nóng bị nguội — khoản đắt nhất trong bất động sản.",
			en: "The cheap trap is buying more low-cost leads or using a standalone CRM disconnected from inventory and the project website. Cheap leads are usually cold leads, lengthening the list while diluting real buyers; a disconnected CRM forces manual entry, data lags and errs, and the team drifts back to spreadsheets and personal phones. Saving on the tool while hot buyers cool down is the most expensive trade in real estate.",
		},
		checklist: {
			vi: [
				"Định nghĩa tiêu chí khách thật của dự án: ngân sách, thời gian mua, nhu cầu ở hay đầu tư",
				"Chấm điểm lead theo hành vi: xem căn, tải bảng giá, đặt lịch xem nhà mẫu, phản hồi chăm sóc",
				"Đưa giỏ hàng căn về một nguồn cập nhật duy nhất, mọi tư vấn đọc từ đó",
				"Phân công lead và lịch hẹn trong hệ thống, không để khách nằm trong điện thoại cá nhân",
				"Đo chuyển đổi theo nguồn lead mỗi tháng để cắt kênh chỉ sinh lead lạnh",
			],
			en: [
				"Define what a real buyer means for the project: budget, buying timeline, live-in or investment need",
				"Score leads by behaviour: unit views, price-list downloads, show-flat bookings, care responses",
				"Bring unit inventory to one updating source that every consultation reads from",
				"Assign leads and appointments in the system, never leaving prospects on personal phones",
				"Measure conversion by lead source monthly and cut channels that only produce cold leads",
			],
		},
		faq: [
			{
				question: {
					vi: "Chấm điểm lead có làm đội kinh doanh bỏ sót khách tiềm năng không?",
					en: "Will lead scoring make the sales team miss potential buyers?",
				},
				answer: {
					vi: "Không, chấm điểm chỉ sắp thứ tự ưu tiên chứ không xóa ai. Nhóm điểm thấp vẫn được chăm sóc tự động và điểm tự tăng khi họ tương tác thêm, nên khách tiềm năng chậm nóng vẫn được giữ ấm đến lúc sẵn sàng.",
					en: "No — scoring only sets priority order, it deletes nobody. Low-score leads still receive automated nurture and their score rises as they engage, so slow-warming prospects stay warm until they are ready.",
				},
			},
			{
				question: {
					vi: "Giỏ hàng đang quản lý bằng Excel, đưa lên hệ thống có mất dữ liệu cũ không?",
					en: "Our inventory lives in Excel — will moving to the system lose old data?",
				},
				answer: {
					vi: "Đội MER rà soát, làm sạch và nhập dự án, căn, trạng thái cùng lịch sử lead vào hệ thống theo đợt, đối chiếu với file cũ trước khi vận hành chính thức. Sau đó giỏ hàng chỉ cập nhật một nơi và website, CRM cùng đọc một nguồn.",
					en: "The MER team reviews, cleans and imports projects, units, statuses and lead history in batches, reconciling against the old files before go-live. Afterwards inventory updates in one place, and the website and CRM read the same source.",
				},
			},
			{
				question: {
					vi: "Sàn nhỏ, một hai dự án, có cần hệ thống đầy đủ không?",
					en: "We are a small agency with one or two projects — do we need the full system?",
				},
				answer: {
					vi: "Phạm vi bắt đầu gọn với giỏ hàng và CRM chấm điểm lead, chăm sóc tự động và báo cáo nguồn bật thêm khi lượng lead tăng. Module trên MER bật theo giai đoạn trên cùng lõi, không phải xây lại khi sàn lớn lên.",
					en: "Scope can start lean with inventory and lead-scoring CRM, adding automated nurture and source reporting as lead volume grows. MER modules switch on by stage over the same core, with no rebuild as the agency grows.",
				},
			},
		],
	},
	{
		slug: "spa-my-pham-khach-dung-mot-lan-roi-mat-hut",
		categorySlug: "noi-lo-theo-nganh",
		title: {
			vi: "Spa, mỹ phẩm: khách dùng một lần rồi mất hút",
			en: "Spa and cosmetics: clients who come once, then vanish",
		},
		excerpt: {
			vi: "Khách đến trải nghiệm, khen dịch vụ tốt, rồi không bao giờ quay lại. Mất khách không phải vì chất lượng, mà vì không ai nhắc đúng lúc.",
			en: "Clients come for a treatment, praise the service, then never return. Spas and beauty brands lose them not on quality, but because nobody follows up at the right moment.",
		},
		date: "2026-12-13",
		readingMinutes: 7,
		image: "/images/mer-wide-day13-spa-my-pham.svg",
		imageAlt: {
			vi: "Phòng spa tông nâu vàng với giường trị liệu và mỹ phẩm chăm sóc da",
			en: "A brown-and-gold spa room with a treatment bed and skincare cosmetics",
		},
		tags: ["my-pham", "salon-spa", "khach-hang-crm", "dat-lich"],
		moduleSlugs: ["customer-crm", "services-booking", "marketing-automation", "notifications", "pos-sales"],
		industrySlugs: ["my-pham-lam-dep", "salon-spa"],
		pain: {
			vi: "Khách mua buổi trải nghiệm hoặc lọ kem đầu tiên, ra về hài lòng, nhân viên cũng ghi lại số điện thoại vào sổ. Rồi im lặng. Ba tháng sau chủ spa nhìn lại: phần lớn khách mới không quay lại lần hai, trong khi chi phí quảng cáo để có một khách mới cứ tăng. Khách không giận, không phàn nàn — họ chỉ quên, hoặc được nơi khác nhắc khéo đúng lúc sản phẩm sắp hết, liệu trình đến kỳ làm tiếp. Mất khách một lần là mất luôn doanh thu của nhiều lần sau mà không hề biết.",
			en: "A client buys a trial session or a first jar of cream, leaves happy, and staff write the phone number in a notebook. Then silence. Three months later the spa owner reviews the numbers: most new clients never came back a second time, while the ad cost of each new client keeps rising. Clients are not angry and do not complain — they simply forget, or another place reminds them exactly when the product runs low or the next treatment is due. Losing a one-time client means losing many future purchases without ever knowing.",
		},
		rootCause: {
			vi: "Nguyên nhân là hồ sơ khách không có trí nhớ: không lưu tình trạng da, sản phẩm đã dùng, liệu trình đã làm mấy buổi, còn mấy buổi, khi nào nên hẹn lại hay tái mua. Nhắc khách phụ thuộc trí nhớ của lễ tân và kỹ thuật viên; người nghỉ việc là mất luôn mối quan hệ. Thẻ thành viên, điểm thưởng nếu có cũng ghi tay nên khách không thấy lợi ích rõ ràng để quay lại. Dịch vụ tốt nhưng không có hệ thống giữ khách thì mỗi tháng đều phải mua khách mới từ đầu.",
			en: "The cause is customer records with no memory: no skin condition, products used, sessions completed or remaining, or when to rebook or repurchase. Reminders depend on the memory of receptionists and therapists; when they leave, the relationship leaves too. Membership cards and points, if any, are kept by hand, so clients see no clear benefit in returning. Good service without a retention system means buying new clients from scratch every month.",
		},
		trend: {
			vi: "Spa và thương hiệu mỹ phẩm giữ khách tốt đang biến chăm sóc thành lịch trình có hệ thống: hồ sơ khách ghi rõ nhu cầu và lịch sử, liệu trình trừ buổi tự động, hệ thống nhắc hẹn lại và nhắc tái mua đúng chu kỳ của từng khách, thẻ thành viên và điểm thưởng minh bạch. Khách cảm thấy được nhớ đến đúng lúc, không bị nhắn tin quảng cáo đại trà. Đây là xu hướng bền vì chi phí giữ một khách cũ luôn dễ chịu hơn chi phí tìm một khách mới, và dữ liệu chăm sóc tích lũy thành tài sản của thương hiệu.",
			en: "Spas and beauty brands that retain clients well turn care into a system schedule: profiles record needs and history, treatment packages deduct sessions automatically, the system prompts rebooking and repurchase on each client's own cycle, and membership and points stay transparent. Clients feel remembered at the right moment, not spammed with mass advertising. The trend lasts because keeping an existing client is always gentler on cost than finding a new one, and care data accumulates as a brand asset.",
		},
		solution: {
			vi: "Trên MER Platform, customer-crm giữ hồ sơ khách, tình trạng da, sản phẩm và liệu trình đã dùng; services-booking quản lý đặt lịch theo kỹ thuật viên, giường và khung giờ, trừ buổi trong gói liệu trình sau mỗi lần khách đến; notifications và marketing-automation nhắc hẹn lại, nhắc tái mua đúng chu kỳ và gửi ưu đãi thành viên đúng người; pos-sales bán sản phẩm, gói liệu trình và thẻ thành viên tại quầy, tích điểm tự động. Website thương hiệu code tay theo Figma nối đặt lịch và mua hàng về cùng admin. Xem demo admin tại admin.mercms.shop, nhắn Zalo 093.878.8091 để trao đổi, ước tính tại /uoc-tinh-chi-phi và xem /bang-gia.",
			en: "On MER Platform, customer-crm holds client profiles, skin condition, products and treatments used; services-booking manages appointments by therapist, bed and time slot, deducting package sessions after each visit; notifications and marketing-automation prompt rebooking and repurchase on each client's cycle and send member offers to the right people; and pos-sales sells products, treatment packages and memberships at the counter with automatic points. The brand website is hand-coded from Figma, connecting booking and shopping to the same admin. See the admin demo at admin.mercms.shop, message Zalo 093.878.8091 to talk, estimate at /uoc-tinh-chi-phi and view /bang-gia.",
		},
		benefits: {
			vi: [
				"Khách được nhắc hẹn lại và tái mua đúng chu kỳ của mình, không phụ thuộc trí nhớ nhân viên",
				"Liệu trình còn mấy buổi, hạn đến khi nào luôn rõ ràng với cả khách và lễ tân",
				"Thẻ thành viên và điểm thưởng minh bạch, khách thấy lý do để quay lại",
				"Hồ sơ chăm sóc ở lại với thương hiệu khi nhân viên thay đổi",
			],
			en: [
				"Clients are prompted to rebook and repurchase on their own cycle, independent of staff memory",
				"Remaining sessions and package expiry are always clear to both client and reception",
				"Transparent membership and points give clients a visible reason to return",
				"Care profiles stay with the brand when staff change",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là chỉ chạy khuyến mãi giảm giá sâu để kéo khách mới, hoặc nhắn tin hàng loạt bằng công cụ rẻ không biết khách đã dùng gì. Giảm giá sâu kéo khách săn sale một lần rồi đi, nhắn đại trà làm khách thấy bị làm phiền và chặn số. Cả hai đều rẻ trước mắt nhưng không xây được tệp khách trung thành — phần tài sản thật của spa và thương hiệu mỹ phẩm.",
			en: "The cheap trap is running deep-discount promotions to pull new clients, or mass-messaging with a cheap tool that does not know what each client used. Deep discounts attract one-time deal hunters, and mass messages annoy clients into blocking the number. Both look cheap today but build no loyal client base — the real asset of a spa or beauty brand.",
		},
		checklist: {
			vi: [
				"Ghi vào hồ sơ khách: nhu cầu, tình trạng da, sản phẩm và liệu trình đã dùng ngay lần đầu",
				"Đặt chu kỳ nhắc hẹn lại và tái mua theo từng dịch vụ, sản phẩm cụ thể",
				"Quản lý gói liệu trình theo số buổi và hạn dùng, trừ buổi tự động sau mỗi lần đến",
				"Thiết kế thẻ thành viên và điểm thưởng đơn giản, khách tự xem được số điểm của mình",
				"Mỗi tháng xem tỷ lệ khách quay lại lần hai để đo hiệu quả chăm sóc bằng số thật",
			],
			en: [
				"Record in the client profile: needs, skin condition, products and treatments used, from the first visit",
				"Set rebooking and repurchase reminder cycles per specific service and product",
				"Manage treatment packages by sessions and expiry, deducting automatically each visit",
				"Design simple membership and points that clients can check themselves",
				"Review the second-visit return rate monthly to measure care with real numbers",
			],
		},
		faq: [
			{
				question: {
					vi: "Nhắc khách thường xuyên có làm khách khó chịu không?",
					en: "Will frequent reminders annoy clients?",
				},
				answer: {
					vi: "Nhắc đúng chu kỳ và đúng nhu cầu thì khác hẳn quảng cáo đại trà: khách sắp hết sản phẩm được nhắc tái mua, khách đến kỳ liệu trình được nhắc hẹn lại. Hệ thống tôn trọng lựa chọn nhận tin của khách và nội dung luôn gắn với lịch sử thật của họ.",
					en: "Reminders on the right cycle and need differ entirely from mass advertising: a client running low is prompted to repurchase, a client due for treatment is prompted to rebook. The system respects messaging preferences and content always ties to the client's real history.",
				},
			},
			{
				question: {
					vi: "Khách cũ đang nằm trong sổ và điện thoại nhân viên thì đưa vào hệ thống thế nào?",
					en: "Existing clients sit in notebooks and staff phones — how do they enter the system?",
				},
				answer: {
					vi: "Đội MER rà soát, làm sạch và nhập hồ sơ khách, gói liệu trình còn buổi vào hệ thống theo đợt, đối chiếu trước khi vận hành. Từ đó mọi buổi dùng, lần mua và nhắc chăm sóc đều ghi về một hồ sơ duy nhất.",
					en: "The MER team reviews, cleans and imports client profiles and remaining package sessions in batches, reconciling before go-live. From then on, every session, purchase and care reminder is recorded in one profile.",
				},
			},
			{
				question: {
					vi: "Spa một cơ sở nhỏ có cần thẻ thành viên và điểm thưởng không?",
					en: "Does a small single-location spa need membership and points?",
				},
				answer: {
					vi: "Không bắt buộc ngay từ đầu. Phạm vi gọn có thể bắt đầu bằng hồ sơ khách, đặt lịch, liệu trình và nhắc chăm sóc; thẻ thành viên bật thêm khi tệp khách đủ lớn để chương trình thật sự có ý nghĩa.",
					en: "Not necessarily from day one. A lean scope can start with client profiles, booking, packages and care reminders; membership switches on when the client base is large enough for the programme to truly matter.",
				},
			},
		],
	},
	{
		slug: "noi-that-bao-gia-cham-khach-chot-noi-khac",
		categorySlug: "noi-lo-theo-nganh",
		title: {
			vi: "Nội thất: báo giá chậm, khách chốt nơi khác",
			en: "Interiors and construction: slow quotes lose the client",
		},
		excerpt: {
			vi: "Khách gửi mặt bằng, chờ báo giá mấy ngày, sửa đi sửa lại vài lần, rồi chốt với đơn vị trả lời nhanh hơn. Nội thất và xây dựng mất hợp đồng ở tốc độ báo giá.",
			en: "The client sends a floor plan, waits days for a quote, revises it several times, then signs with whoever answered faster. Interior and construction firms lose contracts on quoting speed.",
		},
		date: "2026-12-13",
		readingMinutes: 7,
		image: "/images/mer-wide-day13-noi-that-bao-gia.svg",
		imageAlt: {
			vi: "Showroom nội thất tông nâu vàng với mẫu vật liệu, bản vẽ và laptop báo giá",
			en: "A brown-and-gold interior showroom with material samples, drawings and a quoting laptop",
		},
		tags: ["xay-dung", "khach-hang-crm", "bao-cao", "noi-lo-khach-hang"],
		moduleSlugs: ["projects-tasks", "documents-approvals", "catalog-inventory", "finance-receivables", "customer-crm"],
		industrySlugs: ["noi-that-gia-dung", "vat-lieu-xay-dung"],
		pain: {
			vi: "Khách gửi mặt bằng và nhu cầu qua tin nhắn, nhân viên hứa gửi báo giá sớm. Rồi chờ: người bóc khối lượng bận công trình khác, bảng giá vật liệu nằm trong file cũ, sếp chưa duyệt mức chiết khấu. Ba ngày sau báo giá mới đến tay khách, khách xin sửa vật liệu, đổi kích thước, lại chờ thêm hai ngày cho bản sửa. Trong lúc đó một đơn vị khác đã gửi báo giá rõ ràng, có tiến độ và điều khoản thanh toán, khách chốt luôn. Đội thi công giỏi, giá không hề đắt, nhưng hợp đồng mất vì chậm.",
			en: "The client sends a floor plan and requirements by message, and staff promise a quote soon. Then the wait: the quantity surveyor is busy on another site, material prices sit in an old file, the boss has not approved the discount level. Three days later the quote arrives; the client asks to change materials and dimensions, and waits two more days for the revision. Meanwhile another firm has sent a clear quote with schedule and payment terms, and the client signs. The fitting team is good and the price is fair, but the contract is lost to slowness.",
		},
		rootCause: {
			vi: "Nguyên nhân là báo giá được làm thủ công từ đầu mỗi lần: khối lượng bóc tay, đơn giá tra trong nhiều file, không có cấu hình hạng mục chuẩn để chọn và tính, duyệt giá qua tin nhắn không có vết, vật tư và tiến độ thi công quản lý riêng nên báo giá hứa một đằng, thực tế làm một nẻo. Mỗi lần khách sửa yêu cầu là một vòng chờ mới. Vấn đề không nằm ở năng lực thi công mà ở quy trình báo giá chưa thành hệ thống.",
			en: "The cause is quoting done manually from scratch every time: quantities taken off by hand, unit prices hunted across files, no standard item configuration to select and calculate from, price approval over chat with no trail, and materials and construction progress managed separately, so the quote promises one thing and reality does another. Every client revision starts a new waiting loop. The problem is not construction capability but a quoting process that is not yet a system.",
		},
		trend: {
			vi: "Đơn vị nội thất và xây dựng thắng hợp đồng đang chuẩn hóa báo giá thành cấu hình: hạng mục, vật liệu, kích thước và đơn giá có sẵn để lắp thành báo giá trong thời gian ngắn, duyệt giá theo cấp rõ ràng, khách sửa yêu cầu thì báo giá cập nhật ngay trên cùng bản, tiến độ và vật tư nối thẳng từ báo giá đã chốt. Tốc độ và sự minh bạch của báo giá trở thành lợi thế cạnh tranh ngang với tay nghề thi công.",
			en: "Interior and construction firms winning contracts are standardising quotes into configurations: items, materials, dimensions and unit prices ready to assemble into a quote quickly, price approval by clear levels, client revisions updating the same quote immediately, and progress and materials flowing straight from the signed quote. Quoting speed and transparency become a competitive advantage on par with craftsmanship.",
		},
		solution: {
			vi: "Trên MER Platform, báo giá được cấu hình từ hạng mục, vật liệu và đơn giá chuẩn trong catalog-inventory, khách sửa yêu cầu thì bản báo giá cập nhật và lưu vết từng phiên bản; documents-approvals quản lý duyệt giá theo cấp, không còn duyệt qua tin nhắn; projects-tasks theo dõi tiến độ thi công theo hạng mục sau khi chốt; vật tư xuất kho gắn với từng công trình; finance-receivables quản lý tiền cọc, thanh toán theo đợt và công nợ; customer-crm giữ hồ sơ khách và lịch sử báo giá để chăm sóc tiếp những khách chưa chốt. Website showroom code tay theo Figma nhận yêu cầu báo giá đổ thẳng về hệ thống. Xem demo admin tại admin.mercms.shop, nhắn Zalo 093.878.8091, ước tính tại /uoc-tinh-chi-phi và xem /bang-gia.",
			en: "On MER Platform, quotes are configured from standard items, materials and unit prices in catalog-inventory, and client revisions update the quote with every version tracked; documents-approvals manages price approval by level instead of over chat; projects-tasks tracks construction progress by item after signing; materials issue from stock against each project; finance-receivables handles deposits, staged payments and balances; and customer-crm keeps client profiles and quote history to follow up those who have not signed yet. The showroom website is hand-coded from Figma, with quote requests flowing straight into the system. See the admin demo at admin.mercms.shop, message Zalo 093.878.8091, estimate at /uoc-tinh-chi-phi and view /bang-gia.",
		},
		benefits: {
			vi: [
				"Báo giá lắp từ cấu hình chuẩn, gửi khách nhanh thay vì bóc khối lượng từ đầu mỗi lần",
				"Khách sửa vật liệu hay kích thước, báo giá cập nhật ngay và lưu vết từng phiên bản",
				"Duyệt giá theo cấp rõ ràng, không còn chờ sếp trả lời tin nhắn",
				"Tiến độ, vật tư và thanh toán theo đợt nối thẳng từ báo giá đã chốt, không lệch cam kết",
			],
			en: [
				"Quotes assembled from standard configurations reach clients fast, without re-measuring from scratch",
				"Material or dimension changes update the quote immediately, with every version tracked",
				"Price approval by clear levels, with no waiting for the boss to answer a chat",
				"Progress, materials and staged payments flow from the signed quote, keeping promises aligned",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là dùng bảng tính báo giá mẫu tải miễn phí hoặc phần mềm rời không nối kho vật tư và tiến độ. Mẫu bảng tính giúp tính nhanh hơn một chút nhưng đơn giá nhanh lỗi thời, sửa yêu cầu dễ sai công thức, và khi thi công vẫn phải quản lý vật tư, tiến độ bằng sổ riêng. Rẻ ở khâu làm báo giá, đắt ở khâu sai giá, thiếu vật tư và trễ tiến độ — những khoản trừ thẳng vào lợi nhuận công trình.",
			en: "The cheap trap is a free spreadsheet quote template or standalone software disconnected from material stock and progress. A template calculates a little faster, but unit prices go stale, revisions break formulas easily, and construction still needs separate books for materials and progress. Cheap at quoting, expensive in wrong prices, missing materials and late delivery — costs deducted straight from project profit.",
		},
		checklist: {
			vi: [
				"Chuẩn hóa danh mục hạng mục, vật liệu và đơn giá, cập nhật theo kỳ rõ ràng",
				"Định nghĩa cấp duyệt giá: mức chiết khấu nào nhân viên tự quyết, mức nào cần sếp duyệt",
				"Lưu mọi phiên bản báo giá và lý do sửa để khách và đội thi công cùng nhìn một bản đúng",
				"Nối báo giá đã chốt với tiến độ, vật tư và lịch thanh toán theo đợt",
				"Chăm sóc lại khách đã nhận báo giá mà chưa chốt bằng nhắc việc có hệ thống",
			],
			en: [
				"Standardise the item, material and unit-price catalogue, updated on a clear cycle",
				"Define price-approval levels: which discounts staff decide, which need the boss",
				"Keep every quote version and revision reason so client and site team share one correct version",
				"Connect the signed quote to progress, materials and the staged payment schedule",
				"Follow up quoted-but-unsigned clients with systematic reminders",
			],
		},
		faq: [
			{
				question: {
					vi: "Mỗi công trình một kiểu, báo giá cấu hình chuẩn có áp dụng được không?",
					en: "Every project differs — can standard quote configuration still apply?",
				},
				answer: {
					vi: "Được, vì cấu hình chuẩn là khung hạng mục và đơn giá, còn kích thước, vật liệu và yêu cầu riêng của từng công trình là phần tùy biến trên khung đó. Phần lặp lại được chuẩn hóa để nhanh, phần riêng vẫn linh hoạt đúng nhu cầu khách.",
					en: "Yes, because the standard configuration is the frame of items and unit prices, while each project's dimensions, materials and specific requests customise that frame. The repetitive part is standardised for speed; the unique part stays flexible to the client.",
				},
			},
			{
				question: {
					vi: "Đơn giá vật liệu biến động thường xuyên, hệ thống cập nhật thế nào?",
					en: "Material prices move often — how does the system keep up?",
				},
				answer: {
					vi: "Đơn giá nằm trong danh mục tập trung, cập nhật một nơi và áp dụng cho báo giá mới; báo giá đã gửi khách giữ nguyên phiên bản đã chốt để không bị thay đổi lặng lẽ. Lịch sử giá cũng giúp đội ngũ thấy xu hướng biến động khi đàm phán.",
					en: "Unit prices live in a central catalogue, updated in one place and applied to new quotes; quotes already sent keep their signed version unchanged. Price history also shows the team movement trends during negotiation.",
				},
			},
			{
				question: {
					vi: "Đội nhỏ vài người có cần quản lý tiến độ và vật tư trên hệ thống không?",
					en: "Does a small team need progress and material management in a system?",
				},
				answer: {
					vi: "Đội càng nhỏ càng không có người dự phòng khi một người bận hoặc nghỉ. Phạm vi có thể bắt đầu bằng báo giá cấu hình và duyệt giá, tiến độ và vật tư bật thêm khi số công trình đồng thời tăng lên.",
					en: "The smaller the team, the less cover there is when someone is busy or away. Scope can start with configured quoting and price approval, adding progress and materials as concurrent projects grow.",
				},
			},
		],
	},
	{
		slug: "thoi-trang-mau-hot-het-hang-mau-cham-chon-von",
		categorySlug: "noi-lo-theo-nganh",
		title: {
			vi: "Thời trang: mẫu hot hết, mẫu chậm chôn vốn",
			en: "Fashion: hot styles sell out, slow styles bury capital",
		},
		excerpt: {
			vi: "Mẫu khách hỏi thì hết đúng size, màu đang hot; mẫu chậm thì nằm kho hết mùa này sang mùa khác. Thời trang chôn vốn vì tồn kho size, màu không nhìn thấy rõ.",
			en: "The style customers ask for is out of the hot size and colour; slow styles sit in stock season after season. Fashion buries capital because size and colour stock is never clearly visible.",
		},
		date: "2026-12-13",
		readingMinutes: 7,
		image: "/images/mer-wide-day13-thoi-trang-ton-kho.svg",
		imageAlt: {
			vi: "Cửa hàng thời trang tông nâu vàng với giá treo đồ và bảng tồn size màu",
			en: "A brown-and-gold fashion store with clothing racks and a size-colour stock board",
		},
		tags: ["thoi-trang", "kho-ton-kho", "da-kenh", "bao-cao"],
		moduleSlugs: ["catalog-inventory", "omnichannel", "reporting-alerts", "pos-sales"],
		industrySlugs: ["thoi-trang", "ban-le-erp"],
		pain: {
			vi: "Khách vào cửa hàng hỏi mẫu đang hot, nhân viên kiểm tra thì còn nhưng hết size của khách, màu đẹp nhất cũng vừa bán hết ở chi nhánh này trong khi chi nhánh khác còn nằm im. Ngược lại, những mẫu nhập theo cảm tính bán chậm, giảm giá vẫn không đi, nằm kho qua mùa và thành hàng tồn khó xử lý. Cuối mùa chủ shop nhìn kho đầy hàng mà tiền mặt thì thiếu, vì vốn đã chôn trong những size, màu không ai mua, còn mẫu bán được lại không đủ hàng để bán.",
			en: "A customer asks for the hot style; staff check and it exists, but not in their size, and the best colour just sold out at this branch while sitting untouched at another. Meanwhile, styles bought on instinct sell slowly, do not move even discounted, and sit through the season as hard-to-clear stock. At season's end the owner faces a full warehouse and tight cash, because capital is buried in sizes and colours nobody buys, while sellable styles never had enough stock.",
		},
		rootCause: {
			vi: "Nguyên nhân là tồn kho chỉ nhìn theo mẫu, không nhìn theo từng tổ hợp size và màu tại từng cửa hàng và từng kênh bán. Không có cảnh báo khi size, màu hot sắp hết, không có báo cáo mẫu bán chạy và bán chậm theo thời gian thật, nhập hàng dựa trên cảm tính thay vì tốc độ bán của từng biến thể. Bán tại quầy, online và livestream trừ kho riêng rẽ nên số tồn không bao giờ khớp, nhân viên không dám hứa với khách chi nhánh nào còn hàng.",
			en: "The cause is stock viewed by style, not by each size-and-colour combination at each store and channel. There is no alert when a hot size or colour runs low, no real-time report of fast and slow styles, and buying follows instinct instead of each variant's sales velocity. Counter, online and livestream sales deduct from separate stock, so figures never agree and staff dare not promise a customer which branch still has the item.",
		},
		trend: {
			vi: "Thương hiệu thời trang vận hành tốt quản lý tồn theo biến thể và ra quyết định bằng tốc độ bán thật: size, màu nào chạy thì bổ sung và điều chuyển giữa chi nhánh kịp thời, mẫu nào chậm thì xử lý sớm bằng khuyến mãi đúng lúc trước khi hết mùa. Mọi kênh bán trừ chung một kho, nhân viên tra được ngay nơi nào còn đúng size khách cần. Đây là cách biến kho hàng từ nơi chôn vốn thành dữ liệu để nhập đúng, bán đúng.",
			en: "Well-run fashion brands manage stock by variant and decide from real sales velocity: fast sizes and colours are replenished and transferred between branches in time, slow styles are handled early with well-timed promotions before the season ends. Every channel deducts from one stock pool, and staff can instantly see where the customer's size remains. This turns the warehouse from a capital trap into data for buying right and selling right.",
		},
		solution: {
			vi: "Trên MER Platform, catalog-inventory quản lý tồn theo từng tổ hợp size, màu tại từng cửa hàng, cảnh báo sắp hết cho biến thể bán chạy và tồn lâu cho mẫu chậm; omnichannel nối bán tại quầy, website, sàn và livestream trừ chung một kho; pos-sales bán và đổi size, màu tại quầy có theo dõi; reporting-alerts báo cáo mẫu bán chạy, bán chậm, tốc độ bán theo biến thể và chi nhánh để quyết định nhập thêm, điều chuyển hay khuyến mãi xử lý tồn. Website thương hiệu code tay theo Figma hiển thị tồn thật theo size, màu. Xem demo admin tại admin.mercms.shop, nhắn Zalo 093.878.8091, ước tính tại /uoc-tinh-chi-phi và xem /bang-gia.",
			en: "On MER Platform, catalog-inventory manages stock by every size-and-colour combination at each store, alerting on low stock for fast variants and long-held stock for slow styles; omnichannel connects counter, website, marketplace and livestream sales to one stock pool; pos-sales handles counter sales and size or colour exchanges with tracking; and reporting-alerts reports fast and slow styles and sales velocity by variant and branch, guiding replenishment, transfers and clearance promotions. The brand website is hand-coded from Figma and shows real stock by size and colour. See the admin demo at admin.mercms.shop, message Zalo 093.878.8091, estimate at /uoc-tinh-chi-phi and view /bang-gia.",
		},
		benefits: {
			vi: [
				"Nhân viên tra ngay chi nhánh nào còn đúng size, màu khách cần để giữ khách tại quầy",
				"Cảnh báo biến thể hot sắp hết giúp bổ sung và điều chuyển trước khi mất doanh thu",
				"Mẫu chậm được phát hiện sớm để khuyến mãi xử lý trước khi hết mùa, giảm vốn chôn kho",
				"Mọi kênh bán trừ chung một kho, số tồn khớp để nhập hàng bằng dữ liệu thật",
			],
			en: [
				"Staff instantly see which branch holds the customer's size and colour, keeping the sale",
				"Low-stock alerts on hot variants enable replenishment and transfers before revenue is lost",
				"Slow styles surface early for clearance promotion before season's end, freeing buried capital",
				"All channels deduct from one stock pool, so figures agree and buying uses real data",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là quản lý tồn bằng bảng tính theo mẫu hoặc phần mềm bán hàng rời không có biến thể size, màu và không nối đa kênh. Bảng tính luôn chậm một nhịp so với bán hàng thật, đến lúc phát hiện mẫu chậm thì đã hết mùa, phát hiện mẫu hot hết hàng thì khách đã đi. Rẻ ở phần mềm, đắt ở vốn chôn kho và doanh thu hụt — hai khoản lớn nhất của ngành thời trang.",
			en: "The cheap trap is spreadsheet stock by style, or standalone sales software without size and colour variants and no channel connection. Spreadsheets always lag real sales: by the time a slow style is noticed the season is over, and by the time a hot style's stock-out is noticed the customer has left. Cheap software, expensive buried capital and missed revenue — fashion's two biggest costs.",
		},
		checklist: {
			vi: [
				"Chuẩn hóa mã hàng theo mẫu, size, màu ngay từ khâu nhập kho",
				"Đặt ngưỡng cảnh báo sắp hết cho biến thể bán chạy và ngưỡng tồn lâu cho mẫu chậm",
				"Xem báo cáo bán chạy, bán chậm theo biến thể mỗi tuần trong mùa",
				"Điều chuyển hàng giữa chi nhánh dựa trên tốc độ bán thật từng nơi",
				"Nối mọi kênh bán về một kho chung trước khi mở thêm kênh mới",
			],
			en: [
				"Standardise item codes by style, size and colour from goods-in",
				"Set low-stock thresholds for fast variants and long-held thresholds for slow styles",
				"Review fast and slow reports by variant weekly during the season",
				"Transfer stock between branches based on each location's real sales velocity",
				"Connect every sales channel to one stock pool before opening a new channel",
			],
		},
		faq: [
			{
				question: {
					vi: "Shop một cửa hàng, bán thêm online, có cần quản lý tồn biến thể chặt vậy không?",
					en: "One store plus online sales — do we need variant stock this tightly?",
				},
				answer: {
					vi: "Càng bán đa kênh càng cần, vì cùng một size, màu được hứa ở nhiều nơi cùng lúc. Tồn biến thể trên một kho chung giúp website và quầy không bán trùng món cuối cùng, tránh hủy đơn và mất uy tín.",
					en: "The more channels, the more you need it, because the same size and colour is promised in several places at once. Variant stock on one pool stops the website and counter selling the last piece twice, avoiding cancellations and lost trust.",
				},
			},
			{
				question: {
					vi: "Hàng tồn cũ chưa có mã size, màu rõ ràng thì đưa lên hệ thống thế nào?",
					en: "Old stock lacks clear size and colour codes — how does it enter the system?",
				},
				answer: {
					vi: "Đội MER cùng shop rà soát, kiểm kê và gán mã biến thể cho hàng hiện có theo đợt, đối chiếu số lượng trước khi vận hành. Từ đó nhập mới và bán ra đều theo biến thể, số tồn dần sạch và đáng tin.",
					en: "The MER team works with the shop to review, count and assign variant codes to existing stock in batches, reconciling quantities before go-live. From then on, receiving and sales follow variants, and stock figures become clean and trustworthy.",
				},
			},
			{
				question: {
					vi: "Báo cáo bán chậm có giúp quyết định giảm giá không?",
					en: "Do slow-seller reports help decide discounts?",
				},
				answer: {
					vi: "Có. Báo cáo cho thấy mẫu, size, màu nào chậm và chậm từ khi nào, để shop giảm giá đúng món, đúng lúc và đúng kênh, thay vì giảm giá toàn bộ làm mòn lợi nhuận của cả mẫu đang bán tốt.",
					en: "Yes. Reports show which styles, sizes and colours are slow and since when, so the shop discounts the right items, at the right time and channel, instead of store-wide cuts that erode margin on styles selling well.",
				},
			},
		],
	},
	{
		slug: "giao-duc-hoc-vien-bo-hoc-giua-chung",
		categorySlug: "noi-lo-theo-nganh",
		title: {
			vi: "Giáo dục: học viên bỏ học giữa chừng",
			en: "Education: students drop out mid-course, nobody notices",
		},
		excerpt: {
			vi: "Đăng ký đông, lớp mở đều, nhưng học viên nghỉ dần giữa khóa mà trung tâm chỉ biết khi học phí kỳ sau không đến. Mất học viên lặng lẽ là mất doanh thu, uy tín.",
			en: "Enrolments are strong and classes open steadily, yet students quietly fade mid-course and the centre only notices when next term's fees never arrive. Silent dropouts cost revenue and reputation.",
		},
		date: "2026-12-13",
		readingMinutes: 7,
		image: "/images/mer-wide-day13-giao-duc-bo-hoc.svg",
		imageAlt: {
			vi: "Lớp học tông nâu vàng với bàn trống và màn hình báo cáo tiến độ học viên",
			en: "A brown-and-gold classroom with an empty desk and a student progress report screen",
		},
		tags: ["khach-hang-crm", "bao-cao", "noi-lo-khach-hang", "dat-lich"],
		moduleSlugs: ["customer-crm", "services-booking", "notifications", "finance-receivables", "reporting-alerts"],
		industrySlugs: ["nen-tang-tuy-bien", "ban-le-erp"],
		pain: {
			vi: "Khóa học khai giảng đông học viên, vài tuần sau lớp thưa dần: người nghỉ một buổi, rồi hai buổi, rồi không đến nữa. Giáo viên bận dạy, nhân viên tư vấn bận tuyển khóa mới, không ai có danh sách học viên đang có dấu hiệu bỏ học để gọi hỏi thăm. Đến kỳ đóng học phí tiếp theo, trung tâm mới biết họ đã nghỉ hẳn — lúc đó gọi lại thường đã muộn, học viên đã đăng ký nơi khác hoặc mất động lực. Doanh thu mất lặng lẽ, và uy tín cũng mòn theo những lời truyền miệng không tốt.",
			en: "The course opens with a full class; weeks later it thins out: a student misses one session, then two, then stops coming. Teachers are busy teaching, counsellors are busy recruiting the next intake, and nobody has a list of students showing dropout signs to call and check in. Only when the next fee period arrives does the centre learn they have quit for good — by then a call is usually too late, as the student has enrolled elsewhere or lost motivation. Revenue leaks silently, and reputation erodes with it.",
		},
		rootCause: {
			vi: "Nguyên nhân là dữ liệu học viên rời rạc: đăng ký nằm ở bộ phận tuyển sinh, điểm danh nằm trong sổ của giáo viên, học phí nằm ở kế toán, tiến độ học không ai tổng hợp. Không có cảnh báo khi học viên nghỉ liên tiếp, chậm học phí hay tụt tiến độ, nên việc chăm sóc chỉ diễn ra khi đã quá muộn. Trung tâm tưởng mình quản lý lớp học, nhưng thật ra chỉ quản lý danh sách đăng ký ban đầu.",
			en: "The cause is fragmented student data: enrolment sits with admissions, attendance in teachers' notebooks, fees with accounting, and learning progress summarised by nobody. There is no alert when a student misses consecutive sessions, pays late or falls behind, so care happens only when it is too late. The centre thinks it manages classes, but really it only manages the initial enrolment list.",
		},
		trend: {
			vi: "Trung tâm đào tạo vận hành tốt theo dõi học viên theo hành trình: lớp, lịch học, điểm danh, tiến độ và học phí nằm cùng một hồ sơ, hệ thống cảnh báo sớm dấu hiệu bỏ học để nhân viên chăm sóc gọi hỏi thăm đúng lúc, nhắc học phí tự động trước hạn. Giữ một học viên đang học luôn dễ hơn tuyển một học viên mới, và trải nghiệm được quan tâm là lý do học viên giới thiệu bạn bè. Đây là xu hướng bền của giáo dục dịch vụ.",
			en: "Well-run training centres follow students as a journey: class, schedule, attendance, progress and fees in one profile, with the system flagging early dropout signs so care staff can check in at the right moment, and fee reminders sent automatically before due dates. Keeping a current student is always easier than recruiting a new one, and feeling cared for is why students refer friends. This is the lasting direction of education as a service.",
		},
		solution: {
			vi: "Trên MER Platform, pack giáo dục được lắp từ lõi CORE và lớp tùy biến theo quy trình của trung tâm: customer-crm giữ hồ sơ học viên và lịch sử chăm sóc, services-booking quản lý lớp, lịch học và điểm danh, notifications nhắc lịch học, nhắc học phí và cảnh báo học viên nghỉ liên tiếp cho nhân viên phụ trách, finance-receivables quản lý học phí theo kỳ, công nợ và lịch sử đóng, reporting-alerts báo cáo tiến độ, tỷ lệ chuyên cần và học viên có nguy cơ bỏ học theo lớp, giáo viên và khóa. Website tuyển sinh code tay theo Figma nhận đăng ký đổ thẳng vào hệ thống. Xem demo admin tại admin.mercms.shop, nhắn Zalo 093.878.8091, ước tính tại /uoc-tinh-chi-phi và xem /bang-gia.",
			en: "On MER Platform, the education pack is assembled from the CORE plus a custom layer matching the centre's process: customer-crm holds student profiles and care history, services-booking manages classes, schedules and attendance, notifications remind students of classes and fees and alert assigned staff when a student misses consecutive sessions, finance-receivables manages term fees, balances and payment history, and reporting-alerts shows progress, attendance rates and at-risk students by class, teacher and course. The admissions website is hand-coded from Figma, with registrations flowing straight into the system. See the admin demo at admin.mercms.shop, message Zalo 093.878.8091, estimate at /uoc-tinh-chi-phi and view /bang-gia.",
		},
		benefits: {
			vi: [
				"Học viên nghỉ liên tiếp được cảnh báo sớm để gọi hỏi thăm trước khi họ bỏ hẳn",
				"Nhắc học phí tự động trước hạn, giảm chậm đóng và giảm việc nhắc tay từng người",
				"Tiến độ và chuyên cần theo lớp, giáo viên rõ ràng để điều chỉnh giảng dạy kịp thời",
				"Hồ sơ học viên ở lại với trung tâm, chăm sóc không phụ thuộc một nhân viên tư vấn",
			],
			en: [
				"Consecutive absences are flagged early so staff can check in before a student quits for good",
				"Automatic fee reminders before due dates cut late payment and manual chasing",
				"Progress and attendance by class and teacher are clear, so teaching adjusts in time",
				"Student profiles stay with the centre; care does not depend on one counsellor",
			],
		},
		cheapTrap: {
			vi: "Bẫy rẻ là quản lý học viên bằng bảng tính và nhóm chat lớp học. Bảng tính không tự cảnh báo ai đang nghỉ dần, nhóm chat đông tin nhắn làm thông báo quan trọng trôi mất, học phí chậm đóng chỉ phát hiện khi rà soát cuối kỳ. Rẻ ở công cụ, đắt ở học viên mất lặng lẽ và doanh thu học phí không thu được — khoản trung tâm thường chỉ nhận ra khi đã muộn.",
			en: "The cheap trap is managing students with spreadsheets and class chat groups. Spreadsheets never flag who is fading away, busy chat groups bury important notices, and late fees surface only at end-of-term review. Cheap tools, expensive silent dropouts and uncollected fees — costs centres usually notice only when it is too late.",
		},
		checklist: {
			vi: [
				"Đưa học viên về một hồ sơ duy nhất: lớp, lịch học, điểm danh, tiến độ và học phí",
				"Định nghĩa dấu hiệu nguy cơ bỏ học: nghỉ liên tiếp, chậm học phí, tụt tiến độ",
				"Phân công người chăm sóc cho từng lớp và quy định thời gian gọi hỏi thăm khi có cảnh báo",
				"Nhắc học phí tự động trước hạn và ghi nhận mọi lần đóng vào hồ sơ học viên",
				"Xem báo cáo chuyên cần và học viên nguy cơ mỗi tuần để can thiệp sớm",
			],
			en: [
				"Bring each student into one profile: class, schedule, attendance, progress and fees",
				"Define dropout risk signs: consecutive absences, late fees, falling progress",
				"Assign a care owner per class and set response times when alerts fire",
				"Remind fees automatically before due dates and record every payment in the profile",
				"Review attendance and at-risk reports weekly to intervene early",
			],
		},
		faq: [
			{
				question: {
					vi: "Trung tâm nhỏ, vài lớp, có cần hệ thống theo dõi học viên không?",
					en: "We are a small centre with a few classes — do we need student tracking?",
				},
				answer: {
					vi: "Càng ít lớp, mỗi học viên bỏ học càng ảnh hưởng lớn đến doanh thu khóa. Phạm vi gọn bắt đầu bằng hồ sơ học viên, điểm danh, nhắc học phí và cảnh báo nghỉ học; báo cáo tiến độ sâu bật thêm khi trung tâm mở thêm khóa.",
					en: "With fewer classes, each dropout hits course revenue harder. A lean scope starts with student profiles, attendance, fee reminders and absence alerts; deeper progress reporting switches on as the centre adds courses.",
				},
			},
			{
				question: {
					vi: "Giáo viên điểm danh trên hệ thống có mất thời gian dạy không?",
					en: "Does taking attendance in the system eat into teaching time?",
				},
				answer: {
					vi: "Điểm danh được dựng gọn theo danh sách lớp, chạm chọn học viên vắng trong ít thao tác, và dữ liệu tự đổ về hồ sơ học viên cùng báo cáo chuyên cần. Giáo viên không còn nộp sổ điểm danh cuối tuần cho văn phòng tổng hợp tay.",
					en: "Attendance is built lean around the class list — tap to mark absences in a few actions — and data flows into student profiles and attendance reports automatically. Teachers no longer hand in notebooks for the office to compile by hand.",
				},
			},
			{
				question: {
					vi: "Dữ liệu học viên và học phí cũ đang ở bảng tính thì chuyển thế nào?",
					en: "Student and fee data sits in spreadsheets — how does it move?",
				},
				answer: {
					vi: "Đội MER rà soát, làm sạch và nhập học viên, lớp, lịch sử học phí vào hệ thống theo đợt, đối chiếu công nợ trước khi vận hành chính thức. Sau đó đăng ký mới từ website và tại trung tâm đều vào cùng một hồ sơ.",
					en: "The MER team reviews, cleans and imports students, classes and fee history in batches, reconciling balances before go-live. Afterwards, new registrations from the website and at the centre enter the same profile system.",
				},
			},
		],
	},
];
