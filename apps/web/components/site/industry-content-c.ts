import type { IndustryHub } from "./industry-types";

/**
 * Industry hub content, group C: grocery / mini supermarket, pharmacy,
 * phones & electronics, building materials, furniture & home goods,
 * auto & motorbike garage. Benefit first for the customer, then the
 * industry's real pains, then how MER solves them. Side articles are
 * practical, industry-specific reads — no invented figures, no named
 * competitors.
 */
export const INDUSTRY_HUBS_C: Record<string, IndustryHub> = {
	"tap-hoa-sieu-thi-mini": {
		variant: "catalog",
		heroNote: {
			vi: "Kệ hàng đầy mà không đọng vốn, hàng sắp hết hạn được xử lý trước khi thành hàng bỏ — đó là cách một tiệm tạp hóa giữ được lãi mỗi ngày.",
			en: "Full shelves without tied-up capital, and near-expiry stock handled before it becomes waste — that is how a grocery store protects its daily margin.",
		},
		benefits: [
			{
				title: { vi: "Bớt hàng hết hạn phải bỏ", en: "Less stock thrown away at expiry" },
				body: {
					vi: "Hệ thống theo dõi hạn dùng theo từng lô và cảnh báo sớm, để bạn giảm giá, trưng bày ưu tiên hoặc chuyển chi nhánh bán nhanh hơn thay vì phát hiện khi đã quá muộn.",
					en: "The system tracks expiry by batch and warns you early, so you can discount, display first, or move stock to a faster branch instead of discovering it too late.",
				},
			},
			{
				title: { vi: "Vốn nằm đúng vào hàng bán chạy", en: "Capital goes into what actually sells" },
				body: {
					vi: "Báo cáo hàng nhanh – hàng chậm cho thấy mặt hàng nào quay vòng tốt, mặt hàng nào nằm kệ lâu, để lần nhập sau bạn dồn tiền vào đúng chỗ và cắt bớt hàng chậm.",
					en: "Fast- versus slow-mover reports show what turns over and what sits on the shelf, so your next purchase puts money in the right place and trims slow lines.",
				},
			},
			{
				title: { vi: "Nhiều chi nhánh, một con số tồn kho", en: "Many branches, one stock figure" },
				body: {
					vi: "Tồn kho từng chi nhánh cập nhật theo bán hàng và nhập hàng, khách hỏi món nào nhân viên tra được ngay nơi còn hàng, chủ tiệm nhìn được toàn cảnh mà không cần gọi điện hỏi từng nơi.",
					en: "Branch stock updates with every sale and delivery, so staff can instantly see where an item is available and you see the whole picture without phoning each store.",
				},
			},
		],
		pains: [
			{
				vi: "Hàng hết hạn nằm lẫn trên kệ, chỉ phát hiện khi kiểm kê hoặc khi khách phàn nàn.",
				en: "Expired goods hide on the shelf and surface only at stocktake — or when a customer complains.",
			},
			{
				vi: "Nhập hàng theo cảm tính: món bán chạy thì hết, món bán chậm thì chất đống, vốn bị chôn trên kệ.",
				en: "Ordering by gut feel: fast sellers run out, slow sellers pile up, and capital gets buried on the shelf.",
			},
			{
				vi: "Mở thêm chi nhánh là thêm sổ sách; tồn kho mỗi nơi một kiểu, điều chuyển hàng không ai nắm chắc.",
				en: "Each new branch means another set of books; stock figures differ by store and transfers are hard to trace.",
			},
		],
		solutions: [
			{
				vi: "Quản lý theo lô và hạn dùng, cảnh báo hàng sắp hết hạn theo mốc bạn chọn, ưu tiên xuất lô hết hạn trước.",
				en: "Batch and expiry tracking with alerts at thresholds you choose, and first-expiry-first-out picking built in.",
			},
			{
				vi: "Phân loại hàng nhanh/chậm theo doanh số thật, gợi ý mức nhập và điểm đặt hàng lại để kệ không trống mà kho không phình.",
				en: "Fast/slow classification from real sales, with suggested order quantities and reorder points so shelves stay full without bloating the storeroom.",
			},
			{
				vi: "Một hệ thống cho mọi chi nhánh: tồn kho, giá bán, điều chuyển và báo cáo hợp nhất, phân quyền rõ theo từng cửa hàng.",
				en: "One system across branches: stock, prices, transfers and consolidated reports, with clear permissions per store.",
			},
		],
		checklist: [
			{ vi: "Mặt hàng nào sắp hết hạn trong tháng này?", en: "Which items expire within this month?" },
			{ vi: "Hàng bán chạy có đang hết trên kệ không?", en: "Are best sellers out of stock on the shelf?" },
			{ vi: "Mặt hàng nào nằm kệ lâu chưa quay vòng?", en: "Which items have sat without turning over?" },
			{ vi: "Chi nhánh nào còn hàng để điều chuyển sang?", en: "Which branch has stock to transfer over?" },
			{ vi: "Giá bán các chi nhánh có đang thống nhất?", en: "Are prices consistent across branches?" },
		],
		tool: "stock",
		toolTitle: { vi: "Thử tính mức tồn kho an toàn", en: "Try the safety-stock estimator" },
		toolNote: {
			vi: "Nhập tốc độ bán và thời gian chờ nhập hàng để ước lượng mức tồn tối thiểu nên giữ, tránh hết hàng bán chạy mà không ôm quá nhiều vốn.",
			en: "Enter your sales rate and supplier lead time to estimate the minimum stock to keep — avoiding stockouts without over-tying capital.",
		},
		sideTitle: { vi: "Kinh nghiệm vận hành tiệm tạp hóa", en: "Running a grocery store, in practice" },
		articles: [
			{
				slug: "tap-hoa-quan-ly-han-dung-hang-hoa",
				title: { vi: "Quản lý hạn dùng: xử lý hàng sắp hết hạn trước khi phải bỏ", en: "Expiry management: act on near-expiry stock before it becomes waste" },
				excerpt: {
					vi: "Hàng hết hạn là khoản lỗ âm thầm của tiệm tạp hóa. Nắm hạn dùng theo lô giúp bạn bán kịp, giảm giá đúng lúc và giữ uy tín với khách.",
					en: "Expired stock is a grocery store's silent loss. Tracking expiry by batch helps you sell in time, discount at the right moment and keep customers' trust.",
				},
				body: {
					vi: [
						"Lợi ích thấy ngay nhất của việc quản lý hạn dùng là tiền không bị bỏ đi: hàng sắp hết hạn được đưa ra trưng bày trước, giảm giá hoặc combo để bán kịp, thay vì nằm sau kệ đến ngày phải hủy. Khách cũng yên tâm hơn khi không bao giờ mua phải hàng quá hạn.",
						"Cách làm nền tảng là ghi hạn dùng theo từng lô khi nhập hàng, xếp kệ theo nguyên tắc lô hết hạn trước bán trước, và rà soát định kỳ danh sách hàng sắp đến hạn. Với hàng tươi sống hoặc sữa, bánh kẹo hạn ngắn, nhịp rà soát nên dày hơn hàng khô hạn dài.",
						"Khi số mặt hàng lớn dần, sổ tay và trí nhớ không còn đủ. Hệ thống cảnh báo tự động theo mốc ngày bạn chọn, kèm tồn kho từng lô, giúp nhân viên xử lý đúng món cần xử lý mà không phải kiểm tra toàn bộ kệ mỗi ngày.",
						"Bắt đầu đơn giản: chọn nhóm hàng hạn ngắn nhất để theo dõi trước, đặt mốc cảnh báo đủ sớm để còn kịp giảm giá bán, rồi mở rộng dần sang toàn bộ danh mục khi quy trình đã quen.",
					],
					en: [
						"The most immediate benefit of expiry management is money not thrown away: near-expiry items get displayed first, discounted or bundled to sell in time, instead of sitting at the back until they must be destroyed. Customers also trust a store where they never pick up an out-of-date product.",
						"The basics are recording expiry by batch at goods-in, shelving on a first-expiry-first-out basis, and regularly reviewing the list of items approaching their date. Short-life lines such as fresh food, milk and snacks need a tighter review rhythm than long-life dry goods.",
						"As the range grows, notebooks and memory stop being enough. Automatic alerts at thresholds you set, with stock shown per batch, let staff act on exactly the items that need attention without checking every shelf daily.",
						"Start simply: track your shortest-life category first, set the alert early enough to still discount and sell, then extend to the full range once the routine is familiar.",
					],
				},
			},
			{
				slug: "tap-hoa-hang-ban-nhanh-ban-cham",
				title: { vi: "Hàng bán nhanh, hàng bán chậm: nhập sao cho vốn không nằm trên kệ", en: "Fast movers, slow movers: ordering so capital does not sit on the shelf" },
				excerpt: {
					vi: "Cùng một số vốn, tiệm biết rõ hàng nhanh – hàng chậm sẽ quay vòng tốt hơn: kệ đầy món khách cần, kho nhẹ món ít người mua.",
					en: "With the same capital, a store that knows its fast and slow movers turns stock faster: shelves full of what customers want, less of what they rarely buy.",
				},
				body: {
					vi: [
						"Lợi ích lớn nhất là dòng tiền khỏe hơn: tiền nhập hàng quay lại nhanh qua món bán chạy, thay vì nằm im trong những mặt hàng vài tuần mới bán được một ít. Kệ hàng cũng đúng nhu cầu hơn nên khách dễ tìm thấy món mình cần.",
						"Để phân loại, hãy nhìn doanh số bán ra theo từng mặt hàng trong một khoảng thời gian đủ dài, so với lượng tồn đang giữ. Món bán đều và quay vòng nhanh là hàng nhanh; món tồn nhiều mà bán ít là hàng chậm cần giảm nhập hoặc tìm cách đẩy đi.",
						"Với hàng nhanh, đặt mức tồn tối thiểu và điểm đặt hàng lại để không đứt hàng giữa chừng. Với hàng chậm, cân nhắc giảm giá, combo kèm hàng nhanh, hoặc ngừng nhập để giải phóng kệ và vốn cho món tốt hơn.",
						"Lưu ý yếu tố mùa vụ và dịp lễ: một món chậm ngày thường có thể bán rất nhanh vào mùa của nó. Phân loại nên được xem lại định kỳ thay vì cố định một lần cho cả năm.",
					],
					en: [
						"The biggest benefit is healthier cash flow: money spent on stock comes back quickly through fast sellers instead of sitting idle in lines that sell a little every few weeks. Shelves also match demand better, so customers find what they came for.",
						"To classify, look at units sold per item over a long enough period against the stock you hold. Items that sell steadily and turn over quickly are fast movers; items with high stock and low sales are slow movers to order less of, or to move on.",
						"For fast movers, set a minimum level and reorder point so you never run dry mid-cycle. For slow movers, consider a discount, a bundle with a fast seller, or stopping reorders to free shelf space and capital for better lines.",
						"Mind seasonality and holidays: a slow item on ordinary days can sell very fast in its season. Review the classification periodically rather than fixing it once for the whole year.",
					],
				},
			},
			{
				slug: "tap-hoa-kiem-ke-dieu-chuyen-chi-nhanh",
				title: { vi: "Nhiều chi nhánh tạp hóa: kiểm kê và điều chuyển sao cho khớp số", en: "Multiple grocery branches: stocktakes and transfers that actually reconcile" },
				excerpt: {
					vi: "Tồn kho khớp giữa các chi nhánh giúp bạn điều chuyển đúng nơi cần, giảm thất thoát và biết chính xác mỗi cửa hàng đang lãi lỗ ra sao.",
					en: "Stock figures that reconcile across branches let you transfer to where goods are needed, cut shrinkage and see exactly how each store performs.",
				},
				body: {
					vi: [
						"Khi số tồn kho đáng tin, lợi ích đến rất thực tế: chi nhánh này hết hàng thì chuyển từ chi nhánh còn nhiều sang thay vì nhập mới, khách được phục vụ ngay và vốn không bị nhân đôi ở hai nơi.",
						"Muốn khớp số, mọi biến động đều cần được ghi nhận: nhập hàng, bán hàng, điều chuyển, hủy hàng hết hạn hay hư hỏng. Điều chuyển nên có phiếu xuất – nhập rõ ràng để hàng đang trên đường cũng được theo dõi, không biến mất giữa hai cửa hàng.",
						"Kiểm kê định kỳ theo khu vực hoặc theo nhóm hàng giúp phát hiện lệch số sớm, khi còn truy được nguyên nhân, thay vì dồn một lần kiểm kê lớn cuối kỳ đầy sai sót. Chênh lệch lặp lại ở một nhóm hàng thường là dấu hiệu cần xem lại quy trình.",
						"Phân quyền theo chi nhánh cũng quan trọng: nhân viên chỉ thao tác trong phạm vi cửa hàng của mình, chủ tiệm xem được báo cáo hợp nhất. Rõ người, rõ việc thì số liệu mới đáng tin để ra quyết định.",
					],
					en: [
						"When stock figures can be trusted, the benefit is very practical: a branch that runs out receives a transfer from one holding plenty instead of a new purchase, the customer is served immediately and capital is not duplicated in two places.",
						"Reconciliation requires every movement to be recorded: goods-in, sales, transfers, and write-offs for expiry or damage. Transfers need clear out-and-in documents so goods in transit are tracked too, not lost between two stores.",
						"Regular cycle counts by area or category surface discrepancies early, while the cause is still traceable, instead of one large error-prone count at period end. Repeated variance in one category usually signals a process worth reviewing.",
						"Branch-level permissions matter as well: staff act only within their own store, while you see consolidated reports. Clear ownership is what makes the numbers trustworthy enough to decide on.",
					],
				},
			},
		],
	},
	"nha-thuoc": {
		variant: "care",
		heroNote: {
			vi: "Nhà thuốc được khách tin là nơi tư vấn cẩn thận, thuốc rõ lô – rõ hạn, và nhắc đúng lúc người bệnh mạn tính cần tái mua theo chỉ định.",
			en: "A trusted pharmacy advises carefully, keeps every batch and expiry date clear, and reminds chronic patients to refill on time as prescribed.",
		},
		benefits: [
			{
				title: { vi: "Thuốc rõ lô, rõ hạn, an tâm bán", en: "Every batch and expiry date clear" },
				body: {
					vi: "Theo dõi lô và hạn dùng từng mặt hàng, cảnh báo thuốc sắp hết hạn để xử lý đúng quy định, không để thuốc quá hạn đến tay người mua.",
					en: "Track batch and expiry for every line, with alerts on medicines nearing expiry so they are handled properly and never reach a customer out of date.",
				},
			},
			{
				title: { vi: "Khách mạn tính không bị gián đoạn thuốc", en: "Chronic patients never run out mid-course" },
				body: {
					vi: "Nhắc tái mua đúng kỳ theo đơn và lịch sử mua giúp người bệnh duy trì điều trị liên tục, đồng thời nhắc họ tái khám và hỏi bác sĩ khi có thay đổi bất thường.",
					en: "Refill reminders based on the prescription and purchase history help patients stay on continuous treatment, and prompt them to see their doctor if anything changes.",
				},
			},
			{
				title: { vi: "Tư vấn có hồ sơ, không dựa trí nhớ", en: "Advice backed by records, not memory" },
				body: {
					vi: "Lịch sử mua và ghi chú tư vấn giúp dược sĩ nắm được khách đang dùng gì để tư vấn thận trọng hơn, tránh trùng lặp và luôn khuyên hỏi bác sĩ khi vượt phạm vi nhà thuốc.",
					en: "Purchase history and counselling notes help the pharmacist know what a customer already takes, advise more carefully, avoid duplication and refer to a doctor when beyond the pharmacy's scope.",
				},
			},
		],
		pains: [
			{
				vi: "Thuốc nhiều lô, nhiều hạn dùng khác nhau; kiểm tra thủ công dễ sót, thuốc sắp hết hạn phát hiện muộn.",
				en: "Many batches with different expiry dates; manual checks miss things and near-expiry medicines are spotted late.",
			},
			{
				vi: "Khách bệnh mạn tính quên kỳ tái mua, uống ngắt quãng, quay lại khi thuốc đã hết từ lâu.",
				en: "Chronic patients forget refill dates, take their medicine irregularly and return long after running out.",
			},
			{
				vi: "Tư vấn dựa vào trí nhớ từng nhân viên, khách gặp người khác là phải kể lại từ đầu, dễ thiếu thông tin quan trọng.",
				en: "Advice depends on each staff member's memory; a different face means the customer retells everything and key details get missed.",
			},
		],
		solutions: [
			{
				vi: "Quản lý tồn kho theo lô – hạn dùng, ưu tiên xuất lô hết hạn trước, cảnh báo sớm để xử lý theo đúng quy định hiện hành.",
				en: "Batch-and-expiry stock control with first-expiry-first-out picking and early alerts, handled in line with current regulations.",
			},
			{
				vi: "Lịch nhắc tái mua theo chu kỳ đơn thuốc, kèm lời nhắc tái khám định kỳ; hệ thống chỉ nhắc lịch, không thay đổi chỉ định của bác sĩ.",
				en: "Refill reminders following the prescription cycle, with prompts for periodic check-ups; the system only reminds — it never changes a doctor's instructions.",
			},
			{
				vi: "Hồ sơ khách hàng và ghi chú tư vấn tập trung, phân quyền truy cập chặt chẽ để thông tin sức khỏe được bảo mật.",
				en: "Central customer records and counselling notes with strict access permissions so health information stays confidential.",
			},
		],
		checklist: [
			{ vi: "Lô thuốc nào sắp hết hạn cần xử lý?", en: "Which batches near expiry need action?" },
			{ vi: "Khách mạn tính nào đến kỳ tái mua tuần này?", en: "Which chronic patients are due a refill this week?" },
			{ vi: "Thuốc theo đơn có đủ tồn cho khách quen?", en: "Is prescription stock sufficient for regular patients?" },
			{ vi: "Ghi chú tư vấn đã được cập nhật đầy đủ chưa?", en: "Are counselling notes fully up to date?" },
			{ vi: "Thuốc hết hạn đã tách riêng, chờ xử lý đúng quy định?", en: "Are expired medicines separated, awaiting proper disposal?" },
		],
		tool: "stock",
		toolTitle: { vi: "Thử tính mức tồn thuốc an toàn", en: "Try the medicine safety-stock estimator" },
		toolNote: {
			vi: "Ước lượng lượng tồn tối thiểu theo tốc độ bán và thời gian chờ nhập, để thuốc thiết yếu không đứt hàng mà vẫn kiểm soát được hạn dùng.",
			en: "Estimate minimum stock from sales rate and supplier lead time, so essential medicines stay available while expiry stays under control.",
		},
		sideTitle: { vi: "Vận hành nhà thuốc cẩn trọng và tận tâm", en: "Running a pharmacy with care and rigour" },
		articles: [
			{
				slug: "nha-thuoc-quan-ly-lo-han-dung",
				title: { vi: "Quản lý lô và hạn dùng thuốc: nền tảng của nhà thuốc đáng tin", en: "Batch and expiry control: the foundation of a trusted pharmacy" },
				excerpt: {
					vi: "Thuốc rõ nguồn gốc lô, rõ hạn dùng giúp nhà thuốc bán an tâm, xử lý thu hồi nhanh nếu có, và bảo vệ sức khỏe người mua.",
					en: "Clear batch origin and expiry dates let a pharmacy dispense with confidence, handle any recall quickly and protect patients' health.",
				},
				body: {
					vi: [
						"Lợi ích đầu tiên là an toàn cho người bệnh: thuốc bán ra luôn còn hạn, đúng lô đã nhập, và nếu nhà sản xuất thông báo thu hồi một lô nào đó, nhà thuốc tra được ngay lô ấy còn bao nhiêu, đã bán cho ai để liên hệ kịp thời.",
						"Quy trình cốt lõi gồm ghi nhận số lô và hạn dùng khi nhập, sắp xếp và xuất bán theo nguyên tắc lô hết hạn trước ra trước, đồng thời tách riêng thuốc hết hạn hoặc hư hỏng khỏi khu vực bán, chờ xử lý theo quy định hiện hành, tuyệt đối không bán ra.",
						"Cảnh báo sớm thuốc sắp hết hạn giúp nhà thuốc chủ động: ưu tiên bán lô gần hạn khi còn phù hợp, làm việc với nhà cung cấp về đổi trả nếu chính sách cho phép, hoặc lên kế hoạch hủy đúng quy trình thay vì để tồn đọng.",
						"Khi danh mục thuốc lớn, phần mềm theo dõi lô – hạn dùng và cảnh báo tự động giảm hẳn nguy cơ sót kiểm tra thủ công. Dù vậy, kiểm tra thực tế trên kệ định kỳ vẫn cần thiết để đối chiếu số liệu với hàng thật.",
					],
					en: [
						"The first benefit is patient safety: medicines sold are always in date and from a recorded batch, and if a manufacturer recalls a batch, the pharmacy can immediately see how much remains and who bought it, so customers can be contacted in time.",
						"The core routine is recording batch number and expiry at goods-in, dispensing on a first-expiry-first-out basis, and keeping expired or damaged medicines physically separate from the sales area, awaiting disposal under current regulations — never sold.",
						"Early alerts on near-expiry stock let the pharmacy act proactively: prioritise the nearer-expiry batch while appropriate, discuss returns with the supplier where policy allows, or plan proper destruction instead of letting stock accumulate.",
						"With a large formulary, software tracking batches and expiry with automatic alerts greatly reduces the risk of manual checks missing something. Periodic physical shelf checks remain necessary to reconcile records with real stock.",
					],
				},
			},
			{
				slug: "nha-thuoc-nhac-tai-mua-thuoc-man-tinh",
				title: { vi: "Nhắc tái mua thuốc mạn tính: giúp người bệnh không gián đoạn điều trị", en: "Chronic-medicine refill reminders: helping patients stay on treatment" },
				excerpt: {
					vi: "Uống thuốc đều đặn theo chỉ định là yếu tố quan trọng với bệnh mạn tính. Một lời nhắc đúng lúc giúp khách không hết thuốc giữa chừng.",
					en: "Taking medicine consistently as prescribed matters in chronic conditions. A timely reminder helps customers avoid running out mid-course.",
				},
				body: {
					vi: [
						"Lợi ích rõ nhất là sự liên tục: người bệnh mạn tính được nhắc trước khi thuốc hết, kịp mua bổ sung hoặc sắp xếp tái khám để được bác sĩ đánh giá và kê đơn tiếp, thay vì tự ý ngưng thuốc vì quên.",
						"Nhà thuốc có thể dựa trên chu kỳ của đơn thuốc và lịch sử mua để hẹn ngày nhắc phù hợp, với sự đồng ý của khách. Lời nhắc nên ngắn gọn, tôn trọng riêng tư, và luôn kèm khuyến nghị: nếu có triệu chứng bất thường hoặc muốn thay đổi cách dùng, hãy hỏi bác sĩ hoặc dược sĩ trước.",
						"Cần nhấn mạnh vai trò giới hạn của việc nhắc lịch: nhà thuốc không tự ý thay đổi liều, không thay thế chẩn đoán hay chỉ định của bác sĩ, và không khuyên khách dùng thêm thuốc ngoài đơn khi chưa được tư vấn chuyên môn đầy đủ.",
						"Khi làm đúng mực, nhắc tái mua vừa giúp người bệnh chăm sóc sức khỏe tốt hơn, vừa xây dựng mối quan hệ tin cậy lâu dài — khách quay lại vì được quan tâm thật sự, không chỉ vì giá.",
					],
					en: [
						"The clearest benefit is continuity: chronic patients are reminded before their medicine runs out, in time to refill or arrange a follow-up visit so their doctor can review and re-prescribe, instead of stopping treatment simply through forgetfulness.",
						"The pharmacy can base reminder timing on the prescription cycle and purchase history, with the customer's consent. Reminders should be brief, privacy-respecting, and always carry the advice: if symptoms are unusual or you want to change how you take the medicine, ask your doctor or pharmacist first.",
						"The limits of reminders must be clear: the pharmacy never adjusts dosage on its own, never substitutes for a doctor's diagnosis or instructions, and never advises extra medication beyond the prescription without proper professional assessment.",
						"Done properly, refill reminders help patients look after their health better and build long-term trust — customers return because they are genuinely cared for, not only because of price.",
					],
				},
			},
			{
				slug: "nha-thuoc-tu-van-dung-cach-an-toan",
				title: { vi: "Tư vấn tại nhà thuốc: đúng phạm vi, an toàn cho người mua", en: "Pharmacy counselling: within scope, safe for the customer" },
				excerpt: {
					vi: "Tư vấn tốt giúp khách dùng thuốc đúng cách và biết khi nào cần gặp bác sĩ. Ranh giới rõ ràng chính là điều làm nên uy tín nhà thuốc.",
					en: "Good counselling helps customers use medicine correctly and know when to see a doctor. Clear boundaries are what build a pharmacy's reputation.",
				},
				body: {
					vi: [
						"Lợi ích của tư vấn đúng cách là khách hiểu rõ cách dùng, thời điểm dùng và những lưu ý quan trọng của thuốc mình mua, giảm nguy cơ dùng sai, dùng trùng hoặc tự ý kết hợp nhiều loại thuốc không phù hợp.",
						"Một buổi tư vấn thận trọng thường bắt đầu bằng việc hỏi: thuốc dùng cho ai, đang dùng những thuốc nào khác, có tiền sử dị ứng hay bệnh nền gì không, và triệu chứng đã kéo dài bao lâu. Những thông tin này giúp dược sĩ cân nhắc an toàn hơn.",
						"Quan trọng không kém là biết điểm dừng: dấu hiệu nặng, kéo dài, tái phát nhiều lần, hoặc thuộc nhóm cần thận trọng đặc biệt như phụ nữ mang thai, trẻ nhỏ, người cao tuổi nhiều bệnh nền — đều nên được khuyên đi khám bác sĩ thay vì tự mua thuốc điều trị.",
						"Ghi lại nội dung tư vấn chính vào hồ sơ khách, với phân quyền bảo mật, giúp lần sau dược sĩ tiếp nối được câu chuyện thay vì hỏi lại từ đầu. Và nguyên tắc xuyên suốt vẫn là: khi chưa chắc chắn, khuyên khách hỏi bác sĩ.",
					],
					en: [
						"The benefit of proper counselling is that customers understand how and when to take their medicine and its key cautions, reducing the risk of misuse, duplication or unsuitable combinations bought on their own initiative.",
						"Careful counselling usually starts with questions: who is the medicine for, what else are they taking, any allergies or underlying conditions, and how long have symptoms lasted. These details help the pharmacist judge safety more reliably.",
						"Knowing where to stop matters just as much: severe, prolonged or frequently recurring symptoms, or customers needing special caution such as pregnant women, young children and elderly people with multiple conditions, should be advised to see a doctor rather than self-treat.",
						"Recording the key points of counselling in the customer record, under strict access control, lets the next pharmacist continue the conversation instead of starting over. And the guiding principle remains: when in doubt, advise the customer to ask a doctor.",
					],
				},
			},
		],
	},
	"dien-thoai-dien-may": {
		variant: "catalog",
		heroNote: {
			vi: "Khách mua điện thoại, điện máy so cấu hình rất kỹ — cửa hàng trình bày rõ ràng, trả góp minh bạch, bảo hành chu đáo sẽ là nơi khách chốt đơn.",
			en: "Phone and electronics buyers compare specifications closely — the store that presents clearly, offers transparent instalments and handles warranty well is where they buy.",
		},
		benefits: [
			{
				title: { vi: "So sánh cấu hình dễ, khách chốt nhanh", en: "Easy spec comparison, faster decisions" },
				body: {
					vi: "Bảng cấu hình chuẩn hóa theo từng nhóm máy giúp khách tự so sánh màn hình, chip, bộ nhớ, pin… và nhân viên tư vấn đúng nhu cầu thay vì đọc thuộc lòng thông số.",
					en: "Standardised specification tables per product group let customers compare screen, chip, storage and battery themselves, while staff advise on needs instead of reciting numbers.",
				},
			},
			{
				title: { vi: "Trả góp minh bạch, thêm khách đủ khả năng mua", en: "Transparent instalments widen who can buy" },
				body: {
					vi: "Hiển thị rõ số tiền trả trước, kỳ hạn và khoản trả mỗi kỳ ngay trên trang sản phẩm giúp khách tự cân đối ngân sách, cửa hàng bán được máy giá trị cao hơn mà không gây hiểu lầm.",
					en: "Showing the deposit, term and monthly amount right on the product page lets customers plan their budget, and helps the store sell higher-value devices without misunderstandings.",
				},
			},
			{
				title: { vi: "Bảo hành rõ ràng, khách quay lại mua tiếp", en: "Clear warranty handling brings customers back" },
				body: {
					vi: "Tra cứu bảo hành theo số sê-ri, lịch sử sửa chữa và thời hạn còn lại giúp xử lý nhanh, đúng cam kết — trải nghiệm sau bán tốt là lý do khách chọn lại cửa hàng.",
					en: "Warranty lookup by serial number, with repair history and remaining cover, means fast handling exactly as promised — good after-sales service is why customers return.",
				},
			},
		],
		pains: [
			{
				vi: "Thông số mỗi máy một kiểu trình bày, khách so sánh mệt mỏi, nhân viên tư vấn không thống nhất.",
				en: "Specifications presented differently for every model; comparison is exhausting and staff advice is inconsistent.",
			},
			{
				vi: "Trả góp tính tay, báo mỗi khách một kiểu, dễ sai số và gây tranh cãi về tổng số tiền phải trả.",
				en: "Instalments calculated by hand and quoted differently to each customer, inviting errors and disputes over the total payable.",
			},
			{
				vi: "Bảo hành tra sổ giấy, không rõ máy còn hạn không, đã sửa những gì, khách chờ đợi và mất niềm tin.",
				en: "Warranty checked in paper books with no clear view of remaining cover or past repairs; customers wait and lose trust.",
			},
		],
		solutions: [
			{
				vi: "Danh mục sản phẩm với thuộc tính cấu hình chuẩn theo ngành, bộ lọc và bảng so sánh song song cho khách tự đối chiếu.",
				en: "A product catalogue with standardised industry attributes, filters and side-by-side comparison tables customers can check themselves.",
			},
			{
				vi: "Công cụ tính trả góp theo kỳ hạn và mức trả trước, hiển thị tổng chi phí rõ ràng, lưu lại phương án đã báo cho khách.",
				en: "An instalment calculator by term and deposit, showing total cost clearly and saving the exact plan quoted to the customer.",
			},
			{
				vi: "Quản lý số sê-ri, phiếu bảo hành và lịch sử sửa chữa tập trung, nhắc hạn bảo hành và theo dõi tiến độ xử lý cho khách.",
				en: "Central serial-number, warranty-card and repair-history management, with expiry reminders and progress tracking for the customer.",
			},
		],
		checklist: [
			{ vi: "Cấu hình các máy đã trình bày cùng một chuẩn chưa?", en: "Are all models' specs presented in one standard format?" },
			{ vi: "Phương án trả góp đã rõ tổng số tiền phải trả?", en: "Does each instalment plan show the total payable clearly?" },
			{ vi: "Máy bán ra đã ghi số sê-ri và hạn bảo hành?", en: "Are serial numbers and warranty expiry recorded at sale?" },
			{ vi: "Phiếu sửa chữa nào đang chờ xử lý quá lâu?", en: "Which repair jobs have been waiting too long?" },
			{ vi: "Mẫu máy nào sắp hết hàng hoặc sắp ngừng bán?", en: "Which models are running low or being discontinued?" },
		],
		tool: "margin",
		toolTitle: { vi: "Thử tính biên lợi nhuận từng máy", en: "Try the per-device margin calculator" },
		toolNote: {
			vi: "Nhập giá nhập, giá bán và chi phí kèm theo để thấy biên lãi thật của từng mẫu máy, từ đó quyết định khuyến mãi hay trả góp mà vẫn giữ được lãi.",
			en: "Enter cost, selling price and attached costs to see the true margin per model, then decide promotions or instalment offers without giving the profit away.",
		},
		sideTitle: { vi: "Bán điện thoại, điện máy cho khách yên tâm", en: "Selling phones and electronics with confidence" },
		articles: [
			{
				slug: "dien-thoai-so-sanh-cau-hinh-dung-nhu-cau",
				title: { vi: "So sánh cấu hình đúng nhu cầu: đừng mua thừa, đừng mua thiếu", en: "Comparing specs by real needs: neither overbuying nor underbuying" },
				excerpt: {
					vi: "Cấu hình mạnh nhất chưa chắc hợp nhất. Hiểu nhu cầu sử dụng giúp khách chọn đúng máy và cửa hàng tư vấn được tin cậy hơn.",
					en: "The strongest specification is not always the right one. Understanding real usage helps customers choose well and makes store advice more trustworthy.",
				},
				body: {
					vi: [
						"Lợi ích của việc so sánh theo nhu cầu là khách trả tiền cho đúng thứ mình dùng: người chỉ cần liên lạc, chụp ảnh gia đình và ứng dụng phổ biến sẽ hài lòng với máy tầm trung pin tốt, thay vì tốn thêm cho hiệu năng không bao giờ chạm tới.",
						"Khi so sánh, hãy đặt các máy cạnh nhau theo cùng một bộ tiêu chí: màn hình, hiệu năng, bộ nhớ, camera, pin và khả năng cập nhật phần mềm. Trình bày thống nhất giúp khác biệt thật sự hiện rõ, thay vì bị che bởi cách viết thông số khác nhau.",
						"Nhân viên tư vấn nên bắt đầu từ câu hỏi sử dụng: chơi game nặng không, quay video nhiều không, dùng mấy năm mới đổi máy. Từ đó mới lọc ra vài lựa chọn phù hợp và giải thích đánh đổi của từng máy một cách thẳng thắn.",
						"Với điện máy gia dụng cũng vậy: công suất, dung tích, điện năng tiêu thụ và điều kiện lắp đặt quan trọng không kém giá bán. So sánh đầy đủ từ đầu giúp khách tránh chi phí phát sinh và thất vọng sau khi mua.",
					],
					en: [
						"The benefit of needs-based comparison is that customers pay for what they actually use: someone who needs calls, family photos and common apps will be happy with a mid-range phone with good battery, rather than paying extra for performance they never touch.",
						"When comparing, place models side by side on the same criteria: display, performance, storage, camera, battery and software-update support. A consistent presentation makes real differences visible instead of hiding them behind different spec-sheet styles.",
						"Staff should start from usage questions: heavy gaming, lots of video, how many years before upgrading. From there, shortlist a few suitable options and explain each model's trade-offs honestly.",
						"The same applies to home appliances: capacity, power, energy consumption and installation conditions matter as much as price. A complete comparison upfront spares customers extra costs and disappointment after purchase.",
					],
				},
			},
			{
				slug: "dien-thoai-tra-gop-minh-bach",
				title: { vi: "Trả góp minh bạch: khách hiểu rõ tổng số tiền trước khi ký", en: "Transparent instalments: customers know the total before signing" },
				excerpt: {
					vi: "Trả góp giúp khách sở hữu máy tốt hơn trong khả năng chi trả — miễn là mọi con số được trình bày rõ ràng ngay từ đầu.",
					en: "Instalments help customers afford a better device within their means — as long as every figure is laid out clearly from the start.",
				},
				body: {
					vi: [
						"Lợi ích của trả góp minh bạch là cả hai bên đều yên tâm: khách biết chính xác mình trả trước bao nhiêu, mỗi kỳ bao nhiêu, tổng cộng bao nhiêu; cửa hàng giảm hẳn tranh cãi và mất niềm tin về sau.",
						"Một phương án trả góp rõ ràng cần nêu đủ: giá máy, số tiền trả trước, số tiền vay hoặc còn lại, kỳ hạn, khoản trả mỗi kỳ, các loại phí nếu có và tổng số tiền phải trả đến khi kết thúc. Thiếu bất kỳ con số nào cũng dễ gây hiểu lầm.",
						"Khách nên được so sánh vài kỳ hạn khác nhau để thấy đánh đổi giữa khoản trả mỗi kỳ và tổng chi phí, rồi chọn phương án hợp với thu nhập của mình. Tư vấn có trách nhiệm là không đẩy khách vào kỳ hạn vượt khả năng chi trả.",
						"Lưu lại phương án đã báo và hợp đồng đã ký theo từng khách giúp việc tra cứu, nhắc kỳ thanh toán và xử lý thắc mắc về sau nhanh chóng, rõ ràng cho cả hai phía.",
					],
					en: [
						"The benefit of transparent instalments is peace of mind on both sides: the customer knows exactly the deposit, each payment and the total; the store avoids disputes and lost trust later.",
						"A clear instalment plan states everything: device price, deposit, amount financed or remaining, term, payment per period, any fees, and the total payable by the end. Missing any figure invites misunderstanding.",
						"Customers should compare a few terms to see the trade-off between monthly payment and total cost, then choose what fits their income. Responsible advice never pushes a customer into payments beyond their means.",
						"Saving the quoted plan and signed contract per customer makes later lookups, payment reminders and questions fast and clear for both sides.",
					],
				},
			},
			{
				slug: "dien-thoai-bao-hanh-doi-tra-ro-rang",
				title: { vi: "Bảo hành và đổi trả rõ ràng: lý do khách quay lại cửa hàng", en: "Clear warranty and returns: why customers come back" },
				excerpt: {
					vi: "Máy móc khó tránh lúc trục trặc. Cách cửa hàng xử lý bảo hành mới là điều khách nhớ và kể cho người khác.",
					en: "Devices occasionally fail. How the store handles warranty is what customers remember and tell others about.",
				},
				body: {
					vi: [
						"Lợi ích của chính sách bảo hành rõ ràng là khách mua yên tâm ngay từ đầu: biết máy được bảo hành bao lâu, điều kiện nào được đổi trả, quy trình xử lý mất bao lâu và liên hệ ở đâu khi cần.",
						"Cửa hàng nên công bố chính sách bằng ngôn ngữ dễ hiểu, ghi rõ trên hóa đơn hoặc phiếu bảo hành: thời hạn, phạm vi bảo hành, trường hợp không thuộc bảo hành và cam kết thời gian xử lý. Mập mờ ở khâu này là nguồn gốc của hầu hết tranh cãi.",
						"Về vận hành, tra cứu theo số sê-ri giúp nhân viên xác định ngay máy còn hạn bảo hành hay không, đã từng sửa gì, tránh từ chối oan hoặc nhận bảo hành sai. Cập nhật tiến độ cho khách trong lúc chờ cũng giảm đáng kể sự sốt ruột.",
						"Một lần xử lý bảo hành chu đáo thường giữ được khách cho nhiều lần mua sau, từ phụ kiện đến máy mới cho cả gia đình. Hậu mãi tốt không phải chi phí thừa, mà là khoản đầu tư vào uy tín.",
					],
					en: [
						"The benefit of a clear warranty policy is confidence at the moment of purchase: customers know how long cover lasts, when returns or exchanges apply, how long handling takes and where to go when needed.",
						"The store should publish the policy in plain language, printed on the invoice or warranty card: duration, scope, exclusions and the committed handling time. Vagueness here is the root of most disputes.",
						"Operationally, serial-number lookup lets staff confirm instantly whether a device is still covered and what was repaired before, avoiding wrongful refusals or incorrect acceptance. Updating the customer while they wait also greatly reduces anxiety.",
						"One well-handled warranty case often keeps a customer for many future purchases, from accessories to new devices for the whole family. Good after-sales service is not excess cost; it is an investment in reputation.",
					],
				},
			},
		],
	},
	"vat-lieu-xay-dung": {
		variant: "catalog",
		heroNote: {
			vi: "Báo giá theo từng công trình, giao đúng hẹn từng đợt, công nợ rõ từng khách — đó là cách nhà cung cấp vật liệu giữ được thầu và chủ nhà lâu dài.",
			en: "Quotes per project, deliveries on schedule in each phase, and clear receivables per customer — that is how a building-materials supplier keeps contractors and homeowners for the long term.",
		},
		benefits: [
			{
				title: { vi: "Báo giá theo công trình, khách dễ duyệt", en: "Project-based quotes customers approve easily" },
				body: {
					vi: "Báo giá tách rõ từng hạng mục, khối lượng, đơn giá và điều kiện giao hàng giúp chủ nhà, nhà thầu so sánh và duyệt nhanh, giảm mặc cả vòng vo vì mọi thứ đã minh bạch.",
					en: "Quotes itemised by work package, quantity, unit price and delivery terms help homeowners and contractors compare and approve quickly, with less haggling because everything is transparent.",
				},
			},
			{
				title: { vi: "Giao hàng đúng tiến độ thi công", en: "Deliveries matched to construction progress" },
				body: {
					vi: "Lịch giao theo từng đợt thi công, kèm xác nhận và chứng từ rõ ràng, giúp công trình không chờ vật liệu, bãi tập kết không quá tải và hao hụt được kiểm soát.",
					en: "A delivery schedule per construction phase, with clear confirmations and documents, keeps the site from waiting on materials, avoids overloading the laydown area and controls losses.",
				},
			},
			{
				title: { vi: "Công nợ rõ ràng, thu tiền không ngại va chạm", en: "Clear receivables, collections without friction" },
				body: {
					vi: "Sổ công nợ theo từng khách, từng công trình, đối chiếu được từng phiếu giao giúp việc nhắc thanh toán dựa trên số liệu chung, giữ quan hệ làm ăn lâu dài.",
					en: "Receivables tracked per customer and per project, reconcilable against every delivery note, make payment reminders a matter of shared figures and preserve long-term relationships.",
				},
			},
		],
		pains: [
			{
				vi: "Báo giá viết tay hoặc bảng tính rời rạc, mỗi lần sửa một bản, khách và cửa hàng không chắc bản nào là bản cuối.",
				en: "Handwritten or scattered spreadsheet quotes, revised in multiple versions, with neither side sure which is final.",
			},
			{
				vi: "Giao hàng theo trí nhớ và cuộc gọi, công trình chờ vật liệu hoặc hàng dồn ứ, thất thoát khó truy.",
				en: "Deliveries run on memory and phone calls; sites wait for materials or stock piles up, and losses are hard to trace.",
			},
			{
				vi: "Công nợ ghi sổ, cuối kỳ đối chiếu lệch nhau, nhắc nợ thành tranh cãi và mất khách quen.",
				en: "Receivables kept in notebooks reconcile differently at period end, turning collection into argument and losing regular customers.",
			},
		],
		solutions: [
			{
				vi: "Báo giá theo công trình có phiên bản, hạng mục và điều kiện rõ ràng; khách duyệt bản nào, hệ thống lưu bản đó làm căn cứ giao hàng.",
				en: "Versioned project quotes with clear items and terms; whichever version the customer approves becomes the basis for delivery.",
			},
			{
				vi: "Kế hoạch giao hàng theo đợt, phiếu giao – nhận ký xác nhận, theo dõi trạng thái từng chuyến và tồn kho bãi.",
				en: "Phased delivery plans with signed delivery notes, tracking of each trip's status and yard stock.",
			},
			{
				vi: "Công nợ tự động cộng dồn từ phiếu giao và thanh toán, báo cáo tuổi nợ và nhắc hạn dựa trên số liệu hai bên cùng nhìn thấy.",
				en: "Receivables accumulated automatically from deliveries and payments, with ageing reports and reminders based on figures both sides can see.",
			},
		],
		checklist: [
			{ vi: "Báo giá công trình đã tách hạng mục, khối lượng rõ chưa?", en: "Is the project quote itemised with clear quantities?" },
			{ vi: "Lịch giao đợt tới đã khớp tiến độ thi công?", en: "Does the next delivery match construction progress?" },
			{ vi: "Phiếu giao đã có ký nhận đầy đủ chưa?", en: "Are all delivery notes signed for?" },
			{ vi: "Khách nào công nợ sắp đến hạn thanh toán?", en: "Which customers' payments fall due soon?" },
			{ vi: "Tồn kho bãi còn đủ cho các công trình đang chạy?", en: "Is yard stock enough for all active projects?" },
		],
		tool: "quote",
		toolTitle: { vi: "Thử lập báo giá vật liệu nhanh", en: "Try the quick materials quote builder" },
		toolNote: {
			vi: "Chọn hạng mục, nhập khối lượng để ước lượng tổng báo giá theo công trình, làm căn cứ trao đổi ban đầu trước khi khảo sát chi tiết.",
			en: "Pick items and enter quantities to estimate a project quote total — a starting point for discussion before the detailed survey.",
		},
		sideTitle: { vi: "Kinh nghiệm cung cấp vật liệu xây dựng", en: "Supplying building materials, in practice" },
		articles: [
			{
				slug: "vat-lieu-bao-gia-theo-cong-trinh",
				title: { vi: "Báo giá vật liệu theo công trình: rõ hạng mục, dễ duyệt, ít phát sinh", en: "Project-based materials quotes: clear items, easy approval, fewer surprises" },
				excerpt: {
					vi: "Một báo giá tách rõ hạng mục và điều kiện giúp chủ nhà, nhà thầu quyết định nhanh và giảm tranh cãi khi thi công thực tế.",
					en: "A quote with clear items and terms helps homeowners and contractors decide fast and reduces disputes during actual construction.",
				},
				body: {
					vi: [
						"Lợi ích lớn nhất của báo giá theo công trình là khách nhìn thấy toàn cảnh chi phí ngay từ đầu: từng hạng mục vật liệu, khối lượng dự kiến, đơn giá, chi phí vận chuyển và điều kiện thanh toán, thay vì nhận một con số tổng khó kiểm chứng.",
						"Báo giá tốt cần ghi rõ những gì đã bao gồm và chưa bao gồm, thời hạn hiệu lực của đơn giá, cách xử lý khi khối lượng thực tế chênh lệch so với dự kiến. Vật liệu xây dựng biến động giá theo thời gian nên mốc hiệu lực càng rõ càng tránh hiểu lầm.",
						"Khi khách yêu cầu thay đổi chủng loại hoặc khối lượng, hãy phát hành phiên bản báo giá mới thay vì sửa chồng lên bản cũ. Lịch sử phiên bản giúp hai bên luôn biết mình đang thống nhất ở bản nào.",
						"Cuối cùng, báo giá được duyệt nên trở thành căn cứ cho kế hoạch giao hàng và đối chiếu công nợ sau này. Một sợi dây xuyên suốt từ báo giá đến phiếu giao giúp mọi con số về sau đều truy được nguồn gốc.",
					],
					en: [
						"The biggest benefit of a project-based quote is that the customer sees the full cost picture upfront: each material item, estimated quantity, unit price, transport cost and payment terms, instead of a single unverifiable total.",
						"A good quote states what is included and excluded, how long unit prices remain valid, and how differences between estimated and actual quantities are handled. Building-material prices move over time, so a clear validity window prevents misunderstandings.",
						"When the customer changes materials or quantities, issue a new quote version rather than editing over the old one. Version history keeps both sides certain about which agreement they are on.",
						"Finally, the approved quote should become the basis for the delivery plan and later receivables reconciliation. One thread from quote to delivery note makes every later figure traceable to its source.",
					],
				},
			},
			{
				slug: "vat-lieu-giao-hang-dung-tien-do",
				title: { vi: "Giao vật liệu đúng tiến độ: công trình không chờ, bãi không quá tải", en: "Delivering materials on schedule: no waiting site, no overloaded yard" },
				excerpt: {
					vi: "Giao theo đợt thi công thay vì dồn một lần giúp giảm hao hụt, giữ chất lượng vật liệu và giữ nhịp thi công ổn định.",
					en: "Delivering by construction phase instead of all at once reduces losses, protects material quality and keeps the build on rhythm.",
				},
				body: {
					vi: [
						"Lợi ích thấy rõ nhất là tiến độ: vật liệu đến đúng lúc cần dùng, đội thi công không phải chờ, trong khi bãi tập kết không bị chất đống gây hư hỏng, thất thoát hoặc cản trở mặt bằng.",
						"Để làm được, kế hoạch giao nên bám theo các mốc thi công chính, thống nhất trước thời gian giao, điểm tập kết và người nhận tại công trình. Mỗi chuyến giao có phiếu ghi rõ chủng loại, khối lượng và ký nhận của hai bên.",
						"Một số vật liệu nhạy cảm với thời tiết và thời gian lưu bãi, như xi măng hay vật liệu dễ ẩm, càng cần giao sát thời điểm sử dụng và bảo quản đúng cách tại công trình. Giao sớm quá mức có thể làm giảm chất lượng trước khi thi công.",
						"Khi có thay đổi tiến độ, việc cập nhật lịch giao kịp thời và thông báo cho cả lái xe, kho bãi lẫn đội thi công giúp tránh chuyến xe đến nơi mà không ai nhận, hoặc công trình chờ mà hàng chưa xuất.",
					],
					en: [
						"The clearest benefit is progress: materials arrive just when needed, the crew never waits, and the laydown area is not piled up in ways that cause damage, loss or obstruction.",
						"To achieve this, the delivery plan should follow key construction milestones, agreeing in advance the delivery window, drop point and site receiver. Each trip carries a note stating material type and quantity, signed by both sides.",
						"Some materials are sensitive to weather and storage time, such as cement or moisture-prone goods, and need delivery close to the moment of use plus proper on-site storage. Delivering too early can degrade quality before installation.",
						"When the schedule changes, updating the delivery plan promptly and informing drivers, yard staff and the site crew alike avoids trucks arriving with nobody to receive them, or a site waiting while goods have not left.",
					],
				},
			},
			{
				slug: "vat-lieu-quan-ly-cong-no-khach-hang",
				title: { vi: "Quản lý công nợ vật liệu: rõ số liệu, giữ quan hệ làm ăn", en: "Managing materials receivables: clear figures, preserved relationships" },
				excerpt: {
					vi: "Bán chịu là thông lệ trong ngành xây dựng. Công nợ minh bạch theo từng công trình giúp thu tiền đúng hạn mà không làm mất khách.",
					en: "Credit is customary in construction. Transparent receivables per project help collect on time without losing the customer.",
				},
				body: {
					vi: [
						"Lợi ích của công nợ rõ ràng là việc nhắc thanh toán trở thành đối chiếu số liệu thay vì tranh cãi trí nhớ: mỗi khoản nợ gắn với phiếu giao cụ thể, ngày giao, khối lượng và người ký nhận.",
						"Nên thống nhất ngay từ đầu hạn mức và kỳ hạn thanh toán cho từng khách, gắn với tiến độ công trình nếu phù hợp. Điều khoản rõ ràng từ đầu giúp cả hai bên chủ động dòng tiền, tránh bất ngờ khi đến hạn.",
						"Báo cáo tuổi nợ cho thấy khoản nào sắp đến hạn, khoản nào đã quá hạn và quá bao lâu, để ưu tiên xử lý đúng chỗ. Nhắc nợ sớm, lịch sự và kèm bảng đối chiếu chi tiết thường hiệu quả hơn nhắc dồn dập khi đã quá hạn lâu.",
						"Khi số liệu hai bên khớp nhau, quan hệ làm ăn được giữ vững và khách sẵn sàng đặt hàng cho công trình tiếp theo. Uy tín thanh toán rõ ràng cũng là lợi thế cạnh tranh thật sự trong ngành này.",
					],
					en: [
						"The benefit of clear receivables is that payment reminders become figure reconciliation instead of memory disputes: every amount ties to a specific delivery note, date, quantity and receiver's signature.",
						"Agree credit limits and payment terms per customer from the start, linked to project milestones where appropriate. Clear terms upfront let both sides plan cash flow and avoid surprises at due date.",
						"An ageing report shows what falls due soon, what is overdue and by how long, so effort goes to the right place. Early, polite reminders with a detailed statement usually work better than urgent chasing after long delays.",
						"When both sides' figures match, the business relationship holds and the customer happily orders for the next project. A reputation for clear payment dealing is a real competitive advantage in this trade.",
					],
				},
			},
		],
	},
	"noi-that-gia-dung": {
		variant: "lookbook",
		heroNote: {
			vi: "Khách mua nội thất mua bằng mắt trước, bằng niềm tin sau — hình ảnh đẹp đi cùng báo giá cấu hình rõ ràng và tiến độ minh bạch sẽ chốt được đơn giá trị cao.",
			en: "Furniture customers buy with their eyes first and trust second — beautiful imagery with clear configuration quotes and transparent progress closes high-value orders.",
		},
		benefits: [
			{
				title: { vi: "Báo giá theo cấu hình, khách tự cân đối ngân sách", en: "Configuration-based quotes customers can budget against" },
				body: {
					vi: "Tách rõ vật liệu, kích thước, phụ kiện và công lắp đặt trong báo giá giúp khách chọn phương án hợp túi tiền mà vẫn hiểu mình nhận được gì.",
					en: "Quotes that separate materials, dimensions, fittings and installation labour help customers choose an option within budget while understanding exactly what they get.",
				},
			},
			{
				title: { vi: "Tiến độ rõ ràng, khách không phải hỏi dồn", en: "Visible progress, no anxious chasing" },
				body: {
					vi: "Cập nhật các mốc sản xuất, giao hàng, lắp đặt cho khách theo dõi giúp giảm cuộc gọi hỏi tiến độ và xây dựng cảm giác được tôn trọng trong suốt quá trình chờ.",
					en: "Sharing production, delivery and installation milestones lets customers follow along, cutting progress-chasing calls and building a sense of being looked after while they wait.",
				},
			},
			{
				title: { vi: "Nghiệm thu bài bản, ít tranh cãi sau bàn giao", en: "Structured handover, fewer post-delivery disputes" },
				body: {
					vi: "Biên bản nghiệm thu kèm hình ảnh hiện trạng và danh mục kiểm tra giúp hai bên thống nhất chất lượng tại thời điểm bàn giao, bảo hành về sau cũng rõ căn cứ.",
					en: "A handover record with condition photos and a checklist aligns both sides on quality at delivery, giving later warranty handling a clear basis.",
				},
			},
		],
		pains: [
			{
				vi: "Báo giá một con số tổng, khách không biết tiền nằm ở vật liệu hay công thợ, so sánh với nơi khác rất khó.",
				en: "Quotes given as one total figure; customers cannot tell what is material and what is labour, making comparison nearly impossible.",
			},
			{
				vi: "Đơn hàng sản xuất theo yêu cầu kéo dài nhiều tuần, khách không biết đang ở khâu nào, liên tục gọi hỏi.",
				en: "Made-to-order jobs run for weeks with customers unsure which stage they are at, calling repeatedly to ask.",
			},
			{
				vi: "Bàn giao không nghiệm thu kỹ, vết xước hay lỗi nhỏ phát hiện sau thành tranh cãi ai chịu trách nhiệm.",
				en: "Handover without careful inspection turns later-discovered scratches or small defects into arguments over responsibility.",
			},
		],
		solutions: [
			{
				vi: "Báo giá cấu hình theo từng hạng mục với lựa chọn vật liệu, phụ kiện và phương án thay thế, lưu phiên bản khách đã duyệt.",
				en: "Configuration quotes per item with material and fitting options and alternatives, saving the exact version the customer approved.",
			},
			{
				vi: "Theo dõi đơn hàng theo mốc: duyệt thiết kế, sản xuất, giao hàng, lắp đặt; tự động thông báo cho khách khi qua mốc mới.",
				en: "Order tracking by milestone — design approval, production, delivery, installation — with automatic customer updates at each step.",
			},
			{
				vi: "Quy trình nghiệm thu với checklist, hình ảnh và chữ ký xác nhận, gắn với hồ sơ bảo hành của từng sản phẩm.",
				en: "A handover process with checklist, photos and signed confirmation, linked to each product's warranty record.",
			},
		],
		checklist: [
			{ vi: "Báo giá đã tách vật liệu, phụ kiện, lắp đặt chưa?", en: "Does the quote separate materials, fittings and installation?" },
			{ vi: "Kích thước và màu sắc khách duyệt đã chốt văn bản?", en: "Are approved dimensions and colours confirmed in writing?" },
			{ vi: "Đơn hàng đang ở mốc sản xuất nào?", en: "Which production milestone is each order at?" },
			{ vi: "Lịch giao và lắp đặt đã hẹn với khách chưa?", en: "Are delivery and installation booked with the customer?" },
			{ vi: "Biên bản nghiệm thu và bảo hành đã sẵn sàng?", en: "Are the handover record and warranty ready?" },
		],
		tool: "quote",
		toolTitle: { vi: "Thử ước lượng báo giá nội thất", en: "Try the furniture quote estimator" },
		toolNote: {
			vi: "Chọn hạng mục, vật liệu và kích thước để ước lượng khoảng chi phí ban đầu, trước khi khảo sát thực tế và báo giá chi tiết.",
			en: "Choose items, materials and dimensions to estimate an initial cost range, before the site survey and detailed quote.",
		},
		sideTitle: { vi: "Kinh nghiệm làm nội thất được khách tin tưởng", en: "Furniture work customers trust" },
		articles: [
			{
				slug: "noi-that-bao-gia-theo-cau-hinh",
				title: { vi: "Báo giá nội thất theo cấu hình: khách hiểu tiền của mình đi đâu", en: "Configuration-based furniture quotes: customers see where their money goes" },
				excerpt: {
					vi: "Tách rõ vật liệu, phụ kiện và công lắp đặt giúp khách chọn phương án vừa ngân sách mà không đánh đổi chất lượng một cách mù mờ.",
					en: "Separating materials, fittings and installation helps customers fit their budget without blindly trading away quality.",
				},
				body: {
					vi: [
						"Lợi ích rõ nhất là khách chủ động được ngân sách: khi báo giá tách từng hạng mục, khách có thể nâng cấp phần mình coi trọng, như mặt đá bếp hay phụ kiện tủ, và tiết kiệm ở phần ít ảnh hưởng trải nghiệm.",
						"Một báo giá cấu hình đầy đủ nên nêu vật liệu chính, vật liệu bề mặt, loại phụ kiện, kích thước, số lượng, chi phí vận chuyển và lắp đặt, cùng thời gian bảo hành cho từng phần. Những chi tiết này là căn cứ để so sánh công bằng giữa các phương án.",
						"Khi khách muốn giảm chi phí, hãy đưa phương án thay thế kèm đánh đổi cụ thể: vật liệu khác nhau ở độ bền, cảm giác sử dụng và bảo trì ra sao. Tư vấn thẳng thắn về đánh đổi giúp khách quyết định tự tin và ít hối tiếc sau lắp đặt.",
						"Phiên bản báo giá khách duyệt cần được lưu lại làm căn cứ sản xuất. Mọi thay đổi sau đó nên được xác nhận lại bằng văn bản kèm chênh lệch chi phí, tránh hiểu lầm khi bàn giao.",
					],
					en: [
						"The clearest benefit is budget control: with an itemised quote, customers can upgrade what matters to them, such as a kitchen worktop or cabinet fittings, and save where the experience is barely affected.",
						"A complete configuration quote states the main material, surface finish, fitting type, dimensions, quantities, transport and installation costs, and the warranty period for each part. These details are the basis for fair comparison between options.",
						"When a customer wants to reduce cost, offer alternatives with concrete trade-offs: how materials differ in durability, feel and maintenance. Honest trade-off advice helps customers decide confidently with little regret after installation.",
						"The approved quote version should be saved as the production basis. Any later change needs written confirmation with the cost difference, avoiding misunderstandings at handover.",
					],
				},
			},
			{
				slug: "noi-that-theo-doi-tien-do-don-hang",
				title: { vi: "Theo dõi tiến độ đơn nội thất: chờ đợi mà vẫn yên tâm", en: "Tracking furniture order progress: waiting without worry" },
				excerpt: {
					vi: "Đơn nội thất theo yêu cầu cần thời gian sản xuất. Cập nhật tiến độ chủ động biến thời gian chờ thành trải nghiệm được chăm sóc.",
					en: "Made-to-order furniture takes production time. Proactive progress updates turn waiting into a cared-for experience.",
				},
				body: {
					vi: [
						"Lợi ích của cập nhật tiến độ là khách yên tâm sắp xếp cuộc sống: biết khi nào giao hàng, lắp đặt để chuẩn bị mặt bằng, xin nghỉ ở nhà đón thợ, thay vì bị động chờ một cuộc gọi bất ngờ.",
						"Các mốc đáng thông báo thường gồm: chốt thiết kế và kích thước, bắt đầu sản xuất, hoàn thiện bề mặt, kiểm tra chất lượng, hẹn giao và lắp đặt. Mỗi mốc một thông báo ngắn gọn, kèm hình ảnh thực tế nếu có, tạo cảm giác minh bạch.",
						"Nếu tiến độ chậm hơn dự kiến, thông báo sớm kèm lý do và mốc mới luôn tốt hơn im lặng. Khách thường thông cảm với sự cố được nói thẳng, nhưng mất niềm tin khi phải tự gọi hỏi nhiều lần mới biết tin.",
						"Về phía xưởng và cửa hàng, bảng tiến độ tập trung giúp phát hiện đơn nào đang tắc ở khâu nào, ưu tiên xử lý trước khi thành chậm trễ với khách. Quản trị tốt bên trong là tiền đề của trải nghiệm tốt bên ngoài.",
					],
					en: [
						"The benefit of progress updates is that customers can plan their lives: knowing delivery and installation dates lets them prepare the space and arrange to be home, instead of waiting passively for a surprise call.",
						"Milestones worth sharing typically include design and dimension sign-off, production start, surface finishing, quality check, and the delivery and installation appointment. A short update at each, with real photos where possible, creates a sense of transparency.",
						"If progress slips, early notice with the reason and a new date is always better than silence. Customers usually forgive a problem explained honestly, but lose trust when they must chase repeatedly for news.",
						"For the workshop and store, a central progress board reveals which orders are stuck at which stage, so they can be prioritised before becoming customer-facing delays. Good internal management is the foundation of a good external experience.",
					],
				},
			},
			{
				slug: "noi-that-nghiem-thu-ban-giao",
				title: { vi: "Nghiệm thu và bàn giao nội thất: kỹ từ đầu, nhẹ về sau", en: "Furniture inspection and handover: careful upfront, easy afterwards" },
				excerpt: {
					vi: "Một buổi nghiệm thu bài bản bảo vệ cả khách lẫn đơn vị thi công, và là điểm khởi đầu rõ ràng cho thời gian bảo hành.",
					en: "A structured handover inspection protects both customer and maker, and gives the warranty period a clear starting point.",
				},
				body: {
					vi: [
						"Lợi ích của nghiệm thu kỹ là mọi vấn đề được phát hiện và thống nhất ngay tại chỗ: bề mặt, khe hở, độ êm của cánh tủ, ray trượt, màu sắc so với mẫu đã duyệt. Sửa ngay lúc đội lắp đặt còn ở hiện trường luôn nhanh và rẻ hơn quay lại sau.",
						"Checklist nghiệm thu nên đi theo từng hạng mục trong báo giá đã duyệt, kèm hình ảnh hiện trạng chụp tại thời điểm bàn giao. Biên bản ghi rõ những điểm đạt, điểm cần khắc phục và thời hạn xử lý nếu có.",
						"Khách cũng nên được hướng dẫn sử dụng và bảo quản cơ bản: cách vệ sinh bề mặt, tránh ẩm và nhiệt trực tiếp, giới hạn tải của kệ, ngăn kéo. Hướng dẫn ngắn gọn, dễ nhớ giúp sản phẩm bền đẹp lâu hơn và giảm lỗi do dùng sai cách.",
						"Cuối cùng, thông tin bảo hành cần rõ ràng: thời hạn, phạm vi, cách liên hệ khi cần hỗ trợ. Bàn giao chu đáo khép lại đơn hàng bằng ấn tượng tốt — thứ khiến khách giới thiệu bạn bè, người thân.",
					],
					en: [
						"The benefit of careful inspection is that issues are found and agreed on the spot: surfaces, gaps, door softness, drawer runners, colour against the approved sample. Fixing while the installation team is still on site is always faster and cheaper than returning later.",
						"The inspection checklist should follow each item in the approved quote, with condition photos taken at handover. The record states what passes, what needs remedy and by when.",
						"Customers should also receive basic use and care guidance: how to clean surfaces, avoiding damp and direct heat, load limits for shelves and drawers. Short, memorable guidance keeps products looking good longer and reduces misuse-related faults.",
						"Finally, warranty information must be clear: duration, scope and how to get support. A thoughtful handover closes the order with a good impression — the thing that makes customers recommend you to friends and family.",
					],
				},
			},
		],
	},
	"gara-o-to-xe-may": {
		variant: "booking",
		heroNote: {
			vi: "Khách đến gara vì tin tay nghề và sự rõ ràng: đặt lịch nhanh, báo giá trước khi sửa, lịch sử xe minh bạch là cách giữ khách qua từng kỳ bảo dưỡng.",
			en: "Customers choose a garage for skill and clarity: fast booking, quotes before repair and a transparent vehicle history keep them coming back every service cycle.",
		},
		benefits: [
			{
				title: { vi: "Đặt lịch bảo dưỡng nhanh, không chờ đợi", en: "Fast service booking, no waiting around" },
				body: {
					vi: "Khách chọn khung giờ phù hợp, gara chuẩn bị sẵn khoang sửa và phụ tùng cần thiết, xe vào là làm ngay thay vì xếp hàng chờ đến lượt.",
					en: "Customers pick a time slot and the garage prepares the bay and needed parts in advance, so work starts on arrival instead of queuing.",
				},
			},
			{
				title: { vi: "Nhắc kỳ bảo dưỡng đúng lúc, xe bền hơn", en: "Service reminders on time, longer vehicle life" },
				body: {
					vi: "Nhắc theo số km hoặc thời gian giúp khách không bỏ lỡ các mốc thay dầu, kiểm tra phanh, lốp… giữ xe an toàn và tránh hư hỏng lớn tốn kém về sau.",
					en: "Reminders by mileage or time help customers not miss oil changes, brake and tyre checks, keeping the vehicle safe and avoiding larger, costlier failures later.",
				},
			},
			{
				title: { vi: "Lịch sử xe rõ ràng, báo giá được tin tưởng", en: "Clear vehicle history, quotes that earn trust" },
				body: {
					vi: "Hồ sơ từng lần sửa chữa, phụ tùng đã thay và chi phí giúp khách hiểu vì sao cần làm hạng mục mới, gara tư vấn dựa trên dữ liệu thật của chính chiếc xe.",
					en: "Records of every repair, part replaced and cost help customers understand why new work is needed, with advice based on their own vehicle's real data.",
				},
			},
		],
		pains: [
			{
				vi: "Khách đến dồn cùng lúc, khoang sửa quá tải, xe chờ lâu và lịch hẹn miệng dễ bị quên hoặc trùng.",
				en: "Customers arrive all at once, bays overload, vehicles wait long and verbal appointments get forgotten or double-booked.",
			},
			{
				vi: "Khách quên kỳ bảo dưỡng, xe chạy quá hạn thay dầu, kiểm tra an toàn bị bỏ qua đến khi hỏng mới sửa.",
				en: "Customers forget service intervals, run overdue on oil changes and skip safety checks until something breaks.",
			},
			{
				vi: "Lịch sử sửa chữa nằm trong sổ hoặc trí nhớ thợ, khách không rõ đã thay gì, nghi ngờ bị vẽ thêm hạng mục.",
				en: "Repair history lives in notebooks or mechanics' memory; customers cannot tell what was replaced and suspect invented work.",
			},
		],
		solutions: [
			{
				vi: "Đặt lịch theo khoang sửa và khung giờ, xác nhận tự động cho khách, điều phối công việc thợ theo lịch đã chốt.",
				en: "Booking by service bay and time slot with automatic customer confirmation, and mechanic scheduling built around confirmed appointments.",
			},
			{
				vi: "Nhắc kỳ bảo dưỡng theo km và thời gian, kèm hạng mục dự kiến để khách chủ động sắp xếp thời gian và chi phí.",
				en: "Service reminders by mileage and time, listing expected items so customers can plan time and budget ahead.",
			},
			{
				vi: "Hồ sơ xe tập trung: lịch sử sửa chữa, phụ tùng, bảo hành từng hạng mục và báo giá duyệt trước khi thi công.",
				en: "A central vehicle record: repair history, parts, per-item warranty and quotes approved before work begins.",
			},
		],
		checklist: [
			{ vi: "Lịch hẹn hôm nay đã phân khoang và thợ chưa?", en: "Are today's bookings assigned to bays and mechanics?" },
			{ vi: "Xe nào sắp đến kỳ bảo dưỡng cần nhắc khách?", en: "Which vehicles are due a service reminder?" },
			{ vi: "Báo giá sửa chữa đã được khách duyệt chưa?", en: "Has the customer approved the repair quote?" },
			{ vi: "Phụ tùng cần cho lịch hẹn đã sẵn sàng chưa?", en: "Are parts ready for upcoming appointments?" },
			{ vi: "Xe sửa xong đã kiểm tra và thông báo khách nhận?", en: "Are finished vehicles checked and customers notified?" },
		],
		tool: "booking",
		toolTitle: { vi: "Thử đặt lịch bảo dưỡng", en: "Try booking a service slot" },
		toolNote: {
			vi: "Chọn loại xe, hạng mục bảo dưỡng và khung giờ mong muốn để xem cách đặt lịch hoạt động trước khi gara áp dụng chính thức.",
			en: "Choose vehicle type, service items and a preferred time to see how booking works before the garage adopts it officially.",
		},
		sideTitle: { vi: "Kinh nghiệm vận hành gara được khách tin", en: "Running a garage customers trust" },
		articles: [
			{
				slug: "gara-dat-lich-bao-duong-hieu-qua",
				title: { vi: "Đặt lịch bảo dưỡng hiệu quả: khách không chờ, gara không quá tải", en: "Effective service booking: no customer waiting, no overloaded garage" },
				excerpt: {
					vi: "Lịch hẹn rõ ràng theo khoang sửa giúp gara phục vụ được nhiều xe hơn trong ngày mà khách nào cũng được chăm sóc đúng hẹn.",
					en: "Clear bay-based scheduling lets a garage serve more vehicles per day while every customer is looked after on time.",
				},
				body: {
					vi: [
						"Lợi ích đầu tiên là thời gian của khách được tôn trọng: đến đúng giờ hẹn, xe được đưa vào khoang sửa ngay, biết trước dự kiến bao lâu xong để sắp xếp công việc. Trải nghiệm này là lý do khách chọn gara có lịch hẹn thay vì nơi đến rồi chờ.",
						"Để lịch hẹn chạy tốt, gara cần ước lượng thời gian cho từng hạng mục phổ biến, giữ một phần công suất cho xe phát sinh khẩn cấp, và xác nhận lại với khách trước giờ hẹn. Phụ tùng cho các hạng mục đã đặt nên được chuẩn bị sẵn.",
						"Khi khách đến trễ hoặc hủy lịch, việc cập nhật ngay giúp gara nhận xe khác vào chỗ trống thay vì để khoang sửa ngồi không. Ngược lại, phát sinh thêm hạng mục trong lúc sửa cần báo lại thời gian hoàn thành mới cho khách.",
						"Sau một thời gian, dữ liệu lịch hẹn cho thấy khung giờ nào đông, hạng mục nào thường kéo dài hơn dự kiến, giúp gara điều chỉnh nhân sự và cách ước lượng thời gian ngày càng chính xác.",
					],
					en: [
						"The first benefit is respect for the customer's time: arrive at the booked hour, the vehicle goes straight into a bay, and the expected finish time is known for planning the day. This experience is why customers choose a garage with appointments over one where they arrive and wait.",
						"For booking to work, the garage estimates duration for common jobs, keeps some capacity for urgent walk-ins, and confirms with the customer before the appointment. Parts for booked jobs should be prepared in advance.",
						"When a customer is late or cancels, updating immediately lets the garage fill the gap instead of leaving a bay idle. Conversely, extra work discovered during repair needs a revised completion time communicated to the customer.",
						"Over time, booking data shows which hours are busiest and which jobs run longer than estimated, helping the garage adjust staffing and time estimates with growing accuracy.",
					],
				},
			},
			{
				slug: "gara-nhac-ky-bao-duong-dinh-ky",
				title: { vi: "Nhắc kỳ bảo dưỡng định kỳ: phòng hỏng lớn bằng chăm sóc nhỏ đúng lúc", en: "Periodic service reminders: preventing big failures with small, timely care" },
				excerpt: {
					vi: "Bảo dưỡng đúng kỳ giúp xe an toàn, bền và tiết kiệm hơn sửa chữa khi đã hỏng. Một lời nhắc đúng lúc mang lại lợi ích cho cả khách lẫn gara.",
					en: "On-time servicing keeps vehicles safe, durable and cheaper than repairing after failure. A timely reminder benefits customer and garage alike.",
				},
				body: {
					vi: [
						"Lợi ích lớn nhất là an toàn và chi phí: thay dầu, kiểm tra phanh, lốp, ắc quy đúng kỳ giúp phát hiện mòn hỏng sớm, khi xử lý còn đơn giản, thay vì để thành sự cố giữa đường hoặc hư hỏng lan sang bộ phận khác.",
						"Chu kỳ nhắc nên dựa trên khuyến nghị của nhà sản xuất xe, kết hợp số km đã chạy và thời gian kể từ lần bảo dưỡng trước — yếu tố nào đến trước thì nhắc theo yếu tố đó. Xe ít chạy vẫn cần kiểm tra theo thời gian vì dầu và cao su lão hóa theo năm tháng.",
						"Lời nhắc hiệu quả thường nêu rõ hạng mục dự kiến và khoảng thời gian thực hiện, để khách chủ động sắp xếp. Tránh nhắc quá dày gây phiền; nhắc đúng lúc, ngắn gọn và kèm lựa chọn đặt lịch ngay là đủ.",
						"Với gara, nhắc kỳ đều đặn tạo dòng khách ổn định thay vì phụ thuộc xe hỏng mới đến, đồng thời xây dựng hình ảnh người đồng hành chăm sóc xe lâu dài chứ không chỉ là nơi sửa chữa khi có sự cố.",
					],
					en: [
						"The biggest benefit is safety and cost: oil changes and brake, tyre and battery checks on schedule catch wear early, while it is still simple to fix, instead of becoming a roadside incident or damage spreading to other components.",
						"Reminder cycles should follow the vehicle manufacturer's recommendations, combining mileage driven and time since the last service — whichever comes first. Low-mileage vehicles still need time-based checks because oil and rubber age with the calendar.",
						"An effective reminder states the expected items and how long they take, so the customer can plan. Avoid reminding too often; a timely, brief message with an immediate booking option is enough.",
						"For the garage, regular reminders create a steady flow of customers instead of depending on breakdowns, and build an image of a long-term vehicle-care partner rather than only a place for emergencies.",
					],
				},
			},
			{
				slug: "gara-lich-su-xe-va-bao-gia-sua-chua",
				title: { vi: "Lịch sử xe và báo giá trước khi sửa: minh bạch tạo niềm tin", en: "Vehicle history and pre-repair quotes: transparency builds trust" },
				excerpt: {
					vi: "Khách yên tâm nhất khi biết xe mình đã làm gì, sắp cần làm gì và chi phí bao nhiêu — trước khi bất kỳ con ốc nào được tháo ra.",
					en: "Customers feel most confident knowing what their vehicle has had done, what it needs next and what it will cost — before a single bolt is loosened.",
				},
				body: {
					vi: [
						"Lợi ích của hồ sơ xe đầy đủ là mọi tư vấn đều có căn cứ: phụ tùng nào đã thay khi nào, hạng mục nào sắp đến hạn, lỗi nào từng xuất hiện. Khách thấy rõ mình không bị đề xuất làm lại việc vừa mới làm.",
						"Quy trình minh bạch bắt đầu bằng kiểm tra và báo giá chi tiết từng hạng mục, tách rõ phụ tùng và công thợ, rồi chỉ thi công sau khi khách duyệt. Phát sinh trong lúc sửa cần dừng lại báo lại và chờ xác nhận, không tự ý làm thêm.",
						"Sau sửa chữa, hóa đơn và hồ sơ cập nhật những gì đã làm, bảo hành cho từng hạng mục và mốc bảo dưỡng tiếp theo. Phụ tùng cũ tháo ra nên được cho khách xem hoặc trả lại nếu khách yêu cầu — một thói quen nhỏ nhưng xây niềm tin lớn.",
						"Về lâu dài, lịch sử xe còn giúp ích khi khách bán lại xe: hồ sơ bảo dưỡng đầy đủ là bằng chứng xe được chăm sóc tốt. Gara giữ hồ sơ bài bản đang trao cho khách một giá trị vượt xa lần sửa chữa trước mắt.",
					],
					en: [
						"The benefit of a complete vehicle record is that every recommendation has a basis: which parts were replaced when, what falls due next, which faults appeared before. Customers can see they are not being sold work just done.",
						"A transparent process starts with inspection and an itemised quote separating parts and labour, with work beginning only after customer approval. Anything extra found mid-repair means pausing, reporting and waiting for confirmation — never proceeding unilaterally.",
						"After repair, the invoice and record update what was done, the warranty per item and the next service milestone. Removed old parts should be shown to the customer or returned on request — a small habit that builds substantial trust.",
						"In the long run, service history also helps when the customer resells the vehicle: a complete maintenance record proves the vehicle was well cared for. A garage that keeps proper records gives customers value far beyond the immediate repair.",
					],
				},
			},
		],
	},
};
