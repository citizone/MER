import type { IndustryHub } from "./industry-types";

/**
 * Industry hub content, batch A: real estate, classifieds, news/content,
 * custom platforms, retail ERP and e-commerce. Benefit first in every
 * section; side articles are written for each industry's own customers.
 * Real-estate legal summaries cite public Vietnamese legal sources and
 * are reference material only, not legal advice.
 */
export const INDUSTRY_HUBS_A: Record<string, IndustryHub> = {
	"bat-dong-san": {
		variant: "listing",
		heroNote: {
			vi: "Từ giỏ hàng dự án, đất nền đến nhà phố cho thuê: khách lọc theo khu vực, giá và pháp lý rõ ràng, đội sale nhận lead kèm đúng căn đang quan tâm.",
			en: "From project inventory and land plots to townhouses for rent: buyers filter by area, price and clear legal status, and your sales team receives leads tied to the exact property they viewed.",
		},
		benefits: [
			{
				title: { vi: "Khách tự lọc đúng căn, sale đỡ mất buổi dẫn xem sai nhu cầu", en: "Buyers shortlist the right property, so agents stop wasting viewings" },
				body: {
					vi: "Lọc theo quận/huyện, khoảng giá, diện tích, số phòng, hướng và tình trạng pháp lý ngay trên trang dự án. Khách gửi yêu cầu khi đã xem mặt bằng, hình thật và vị trí, nên cuộc gọi đầu tiên đi thẳng vào nhu cầu thật thay vì hỏi lại từ đầu.",
					en: "Filters by district, price range, area, rooms, orientation and legal status sit right on the project page. Enquiries arrive after buyers have seen floor plans, real photos and location, so the first call goes straight to real needs instead of starting over.",
				},
			},
			{
				title: { vi: "Giỏ hàng một nguồn sự thật, hết cảnh hai sale chào một căn đã cọc", en: "One source of truth for inventory, no two agents pitching a reserved unit" },
				body: {
					vi: "Mỗi căn, lô đất hay mặt bằng có trạng thái còn hàng, giữ chỗ, đã cọc, đã bán cập nhật trong admin và hiện đồng bộ ngoài website. Khi căn đổi trạng thái, trang tin tự đổi theo, đội sale không phải nhắn hỏi nhau trong nhóm chat.",
					en: "Every unit, plot or premises carries a status — available, held, deposited, sold — maintained in admin and reflected on the website. When a status changes, the listing updates with it, so agents stop asking each other in chat groups.",
				},
			},
			{
				title: { vi: "Trang dự án đủ tin cậy để khách để lại số điện thoại", en: "Project pages credible enough for buyers to leave their number" },
				body: {
					vi: "Thông tin pháp lý, tiến độ, tiện ích, mặt bằng từng loại căn và bảng giá tham khảo trình bày mạch lạc, kèm công cụ tính vay và thuế phí. Khách hiểu mình sắp trả bao nhiêu trước khi gặp sale, tỷ lệ hẹn xem nhà vì thế chất lượng hơn.",
					en: "Legal documents, construction progress, amenities, floor plans per unit type and reference pricing are presented clearly, with a loan and tax estimator alongside. Buyers understand what they will pay before meeting an agent, so viewing appointments are better qualified.",
				},
			},
		],
		pains: [
			{ vi: "Tin đăng nằm rải rác trên nhiều kênh, giá và trạng thái mỗi nơi một kiểu, khách gọi hỏi căn đã bán từ lâu.", en: "Listings are scattered across channels with different prices and statuses, so buyers call about units sold long ago." },
			{ vi: "Lead về qua tin nhắn và cuộc gọi không gắn với căn cụ thể, sale không biết khách quan tâm dự án nào, dễ thất lạc khi nhân viên nghỉ.", en: "Leads arrive by message and phone with no link to a specific property; agents cannot tell which project a buyer wants, and leads vanish when staff leave." },
			{ vi: "Hồ sơ pháp lý, mặt bằng và bảng giá gửi tay từng khách, sửa một chỗ là phải gửi lại khắp nơi, khách mất niềm tin vì thông tin không nhất quán.", en: "Legal files, floor plans and price lists are sent to each buyer by hand; one correction means resending everywhere, and inconsistent information erodes trust." },
		],
		solutions: [
			{ vi: "Hệ thống quản lý giỏ hàng tập trung theo dự án, khu, block và từng căn; website, trang tin và admin dùng chung một dữ liệu trạng thái và giá.", en: "Centralised inventory by project, zone, block and unit; the website, listing pages and admin all share the same status and price data." },
			{ vi: "Mỗi form liên hệ, nút gọi và lịch hẹn xem nhà đều ghi kèm mã căn, nguồn truy cập và nhân viên phụ trách vào CRM, có nhắc việc chăm sóc tiếp theo.", en: "Every contact form, call button and viewing booking records the unit code, traffic source and assigned agent in the CRM, with follow-up reminders." },
			{ vi: "Thư viện tài liệu dự án có phiên bản: pháp lý, mặt bằng, bảng giá cập nhật một lần trong admin, mọi trang dự án và file gửi khách tự lấy bản mới nhất.", en: "A versioned project document library: legal files, floor plans and price lists are updated once in admin, and every project page and buyer handout pulls the latest version." },
		],
		checklist: [
			{ vi: "Giỏ hàng theo dự án/block/căn với trạng thái còn hàng – giữ chỗ – đã cọc – đã bán", en: "Inventory by project/block/unit with available – held – deposited – sold statuses" },
			{ vi: "Lọc và tìm kiếm theo khu vực, giá, diện tích, pháp lý, không dấu cũng ra kết quả", en: "Search and filters by area, price, size and legal status that work with or without Vietnamese diacritics" },
			{ vi: "Trang dự án có mặt bằng, tiến độ, tiện ích, vị trí bản đồ và tài liệu pháp lý", en: "Project pages with floor plans, progress, amenities, map location and legal documents" },
			{ vi: "CRM lead gắn mã căn, phân sale theo khu vực và nhắc lịch hẹn xem nhà", en: "Lead CRM tied to unit codes, agent assignment by area and viewing reminders" },
			{ vi: "Công cụ tính vay, thuế và phí sang tên ngay trên trang tin", en: "Loan, tax and transfer-fee estimator right on the listing page" },
		],
		tool: "loan-tax",
		toolTitle: { vi: "Tính nhanh khoản vay và thuế phí sang tên", en: "Quick loan and transfer tax estimator" },
		toolNote: {
			vi: "Nhập giá căn, tỷ lệ vay, lãi suất và thời hạn để xem tiền trả hằng tháng, đồng thời ước tính thuế thu nhập cá nhân 2% và lệ phí trước bạ 0,5% khi sang tên. Số liệu tham khảo để khách chuẩn bị dòng tiền, không thay báo giá của ngân hàng hay thông báo của cơ quan thuế.",
			en: "Enter the property price, loan ratio, interest rate and term to see the monthly repayment, plus an estimate of the 2% personal income tax and 0.5% registration fee on transfer. Figures are for cash-flow planning and do not replace a bank quote or a tax authority notice.",
		},
		sideTitle: { vi: "Pháp lý & thuế nhà đất: đọc trước khi xuống tiền", en: "Property law & tax: read before you commit" },
		articles: [
			{
				slug: "bat-dong-san-dieu-kien-kinh-doanh-moi-gioi-luat-2023",
				title: { vi: "Luật Kinh doanh bất động sản 2023: điều kiện kinh doanh và hành nghề môi giới", en: "Real Estate Business Law 2023: business and brokerage conditions" },
				excerpt: {
					vi: "Hiểu đúng điều kiện thành lập doanh nghiệp, công khai thông tin dự án và chứng chỉ môi giới giúp sàn giao dịch vận hành minh bạch, khách yên tâm ký gửi và mua bán.",
					en: "Understanding company, project-disclosure and broker-certificate requirements helps agencies operate transparently and gives buyers confidence to list and transact.",
				},
				body: {
					vi: [
						"Điểm được lợi nhất cho doanh nghiệp và khách hàng là tính minh bạch: Luật Kinh doanh bất động sản số 29/2023/QH15 (ban hành ngày 28/11/2023, hiệu lực được điều chỉnh sớm từ 01/8/2024 theo Luật sửa đổi số 43/2024/QH15) yêu cầu công khai thông tin về bất động sản, dự án đưa vào kinh doanh như một điều kiện bắt buộc. Khi thông tin dự án, pháp lý và điều kiện giao dịch được công khai rõ ràng, khách kiểm chứng được trước khi đặt cọc và doanh nghiệp giảm tranh chấp về sau.",
						"Về điều kiện kinh doanh, tổ chức, cá nhân kinh doanh bất động sản về nguyên tắc phải thành lập doanh nghiệp theo pháp luật doanh nghiệp; cá nhân kinh doanh quy mô nhỏ thuộc trường hợp ngoại lệ thì phải kê khai, nộp thuế theo quy định. Doanh nghiệp kinh doanh qua dự án còn phải bảo đảm tỷ lệ vốn chủ sở hữu so với tổng vốn đầu tư theo quy mô sử dụng đất của dự án, và bố trí đủ vốn khi làm nhiều dự án cùng lúc.",
						"Với nghề môi giới, doanh nghiệp kinh doanh dịch vụ môi giới phải có quy chế hoạt động, cơ sở vật chất kỹ thuật đáp ứng yêu cầu, tối thiểu một cá nhân có chứng chỉ môi giới, và gửi thông tin doanh nghiệp tới cơ quan quản lý cấp tỉnh để đăng tải trên hệ thống thông tin nhà ở và thị trường bất động sản trước khi hoạt động. Cá nhân hành nghề phải có chứng chỉ hành nghề và hành nghề trong một doanh nghiệp sàn giao dịch hoặc doanh nghiệp môi giới, không hành nghề độc lập như trước.",
						"Áp vào vận hành hằng ngày, sàn nên hiển thị trên website thông tin doanh nghiệp, chứng chỉ của đội môi giới và hồ sơ pháp lý từng dự án theo đúng tinh thần công khai của luật. Bài viết này chỉ tóm tắt tham khảo từ văn bản công khai, không thay tư vấn pháp lý cho từng giao dịch cụ thể; trước khi ký hợp đồng, hãy đối chiếu văn bản gốc và hỏi cơ quan quản lý hoặc luật sư.",
					],
					en: [
						"The biggest gain for businesses and buyers is transparency: the Real Estate Business Law No. 29/2023/QH15 (promulgated 28 Nov 2023, with effect brought forward to 1 Aug 2024 by amending Law No. 43/2024/QH15) makes disclosure of information about properties and projects offered for business a mandatory condition. When project, legal and transaction information is public, buyers can verify before paying a deposit and businesses face fewer disputes later.",
						"On business conditions, organisations and individuals trading in real estate must in principle establish an enterprise under enterprise law; small-scale individual traders in the excepted cases must declare and pay tax as prescribed. Enterprises developing projects must also maintain an owner's-equity ratio against total investment capital based on the project's land-use scale, with enough capital allocated when running several projects at once.",
						"For brokerage, a brokerage service enterprise must have operating regulations, adequate facilities and equipment, at least one individual holding a brokerage certificate, and must send its enterprise information to the provincial management authority for publication on the housing and real-estate market information system before operating. Individual brokers must hold a practising certificate and practise within a trading-floor or brokerage enterprise, rather than independently as before.",
						"In daily operations, agencies should publish company information, broker certificates and each project's legal file on their website in the same disclosure spirit. This article is a reference summary of public legal texts and does not replace legal advice for a specific transaction; before signing, check the original text and consult the management authority or a lawyer.",
					],
				},
				source: { label: "Luật Kinh doanh bất động sản 29/2023/QH15 — Công báo Chính phủ", url: "https://congbao.chinhphu.vn/van-ban/luat-so-29-2023-qh15-40868/47862.htm" },
				updated: "2026-12-12",
			},
			{
				slug: "bat-dong-san-dieu-kien-chuyen-nhuong-luat-dat-dai-2024",
				title: { vi: "Luật Đất đai 2024: khi nào quyền sử dụng đất đủ điều kiện chuyển nhượng?", en: "Land Law 2024: when is a land use right eligible for transfer?" },
				excerpt: {
					vi: "Kiểm tra đủ năm điều kiện cốt lõi trước khi đặt cọc giúp người mua tránh giao dịch vô hiệu và người bán sang tên suôn sẻ ngay lần đầu.",
					en: "Checking the five core conditions before paying a deposit helps buyers avoid void transactions and sellers complete the transfer smoothly the first time.",
				},
				body: {
					vi: [
						"Lợi ích thực tế của việc nắm điều kiện chuyển nhượng là tránh mất cọc và mất thời gian: Luật Đất đai số 31/2024/QH15 (hiệu lực từ 01/8/2024) quy định tại Điều 45 các điều kiện chung để người sử dụng đất thực hiện quyền chuyển nhượng, tặng cho, cho thuê, thế chấp hay góp vốn bằng quyền sử dụng đất. Đủ điều kiện ngay từ đầu thì hồ sơ sang tên đi một mạch, không bị trả lại bổ sung nhiều lần.",
						"Năm điều kiện cốt lõi gồm: có Giấy chứng nhận quyền sử dụng đất (hoặc giấy chứng nhận tương ứng) trừ một số trường hợp luật định như thừa kế; đất không có tranh chấp hoặc tranh chấp đã được giải quyết bằng quyết định, bản án có hiệu lực; quyền sử dụng đất không bị kê biên hay áp dụng biện pháp bảo đảm thi hành án; còn trong thời hạn sử dụng đất; và không bị áp dụng biện pháp khẩn cấp tạm thời. Thiếu một điều kiện, giao dịch có thể không được công nhận.",
						"Ngoài điều kiện chung, từng loại đất và từng chủ thể còn có điều kiện riêng: đất nông nghiệp, đất thuê trả tiền hằng năm hay chuyển nhượng đất đã có hạ tầng trong dự án đều có thêm yêu cầu theo Luật Đất đai, Luật Kinh doanh bất động sản và Luật Nhà ở. Người nhận chuyển nhượng cũng có thể bị giới hạn theo loại đất hoặc tư cách chủ thể, nên cần kiểm tra cả hai phía mua và bán.",
						"Khi đăng tin trên website, sàn nên ghi rõ tình trạng giấy chứng nhận và các yếu tố pháp lý đã kiểm tra để khách sàng lọc từ xa. Bài viết chỉ là tóm tắt tham khảo, không thay tư vấn pháp lý; với thửa đất cụ thể, hãy kiểm tra hồ sơ tại cơ quan đăng ký đất đai nơi có đất trước khi đặt cọc.",
					],
					en: [
						"The practical benefit of knowing the transfer conditions is avoiding lost deposits and wasted time: Land Law No. 31/2024/QH15 (effective 1 Aug 2024) sets out in Article 45 the general conditions for a land user to transfer, gift, lease, mortgage or contribute capital with land use rights. Meeting them from the start lets the transfer file proceed in one pass instead of being returned repeatedly.",
						"The five core conditions are: holding a land use right certificate (or the corresponding certificate), except for statutory cases such as inheritance; the land is not in dispute, or any dispute has been resolved by an effective decision or judgment; the land use right is not distrained or subject to judgment-enforcement security measures; it is still within the land-use term; and it is not subject to emergency interim measures. Missing any one can make the transaction unrecognised.",
						"Beyond the general conditions, each land type and party has its own requirements: agricultural land, annually-paid leased land, or serviced land within a project all carry extra conditions under the Land Law, the Real Estate Business Law and the Housing Law. Transferees may also be restricted by land type or party status, so both buyer and seller sides need checking.",
						"When listing on a website, agencies should state certificate status and the legal points already checked so buyers can screen remotely. This article is a reference summary only and does not replace legal advice; for a specific plot, verify the file at the land registration authority where the land is located before paying a deposit.",
					],
				},
				source: { label: "Luật Đất đai 31/2024/QH15 — Thư viện Pháp luật", url: "https://thuvienphapluat.vn/van-ban/bat-dong-san/luat-dat-dai-2026-10-2024-qh15-523642.aspx" },
				updated: "2026-12-12",
			},
			{
				slug: "bat-dong-san-thue-phi-khi-chuyen-nhuong-nha-dat",
				title: { vi: "Thuế và phí khi chuyển nhượng nhà đất: 2% thuế TNCN, 0,5% lệ phí trước bạ", en: "Taxes and fees on property transfer: 2% personal income tax, 0.5% registration fee" },
				excerpt: {
					vi: "Biết trước ai nộp khoản nào và tính trên giá nào giúp hai bên thỏa thuận giá chốt minh bạch, không phát sinh tranh cãi lúc ra công chứng.",
					en: "Knowing in advance who pays what, and on which price, helps both sides agree a transparent final price with no arguments at the notary office.",
				},
				body: {
					vi: [
						"Chuẩn bị trước thuế phí là cách đơn giản để giao dịch không bị khựng ở bước cuối: khi cá nhân chuyển nhượng bất động sản, thuế thu nhập cá nhân (TNCN) bằng 2% giá chuyển nhượng, về nguyên tắc do bên bán nộp, trừ trường hợp hợp đồng thỏa thuận bên mua nộp thay hoặc thuộc diện được miễn. Giá chuyển nhượng là giá ghi trên hợp đồng, nhưng nếu ghi thấp hơn bảng giá đất do UBND cấp tỉnh ban hành thì cơ quan thuế tính theo bảng giá.",
						"Người mua khi đăng ký quyền sở hữu, sử dụng phải nộp lệ phí trước bạ nhà, đất ở mức 0,5% giá tính lệ phí trước bạ theo Nghị định 10/2022/NĐ-CP. Giá tính lệ phí dựa trên bảng giá đất và giá nhà do địa phương ban hành, và nếu giá trong hợp đồng cao hơn thì tính theo giá hợp đồng theo quy định sửa đổi hiện hành. Ngoài hai khoản này còn có phí công chứng, phí thẩm định hồ sơ và lệ phí cấp giấy chứng nhận theo biểu phí từng địa phương.",
						"Một số trường hợp được miễn thuế TNCN khi đáp ứng đủ điều kiện, điển hình là chuyển nhượng giữa người thân trong gia đình theo quan hệ luật định, hoặc cá nhân chuyển nhượng nhà ở, đất ở duy nhất tại Việt Nam. Điều kiện miễn khá chặt và người nộp thuế phải tự kê khai, chịu trách nhiệm về điều kiện của mình, vì vậy đừng mặc định mình thuộc diện miễn khi chưa kiểm tra kỹ.",
						"Trên website, công cụ tính thuế phí cạnh mỗi tin đăng giúp khách ước lượng tổng tiền cần chuẩn bị và giúp sale tư vấn nhất quán. Bài viết chỉ tóm tắt tham khảo từ văn bản công khai, không thay tư vấn thuế hay pháp lý; số thuế chính thức do cơ quan thuế xác định trên hồ sơ cụ thể tại thời điểm sang tên.",
					],
					en: [
						"Preparing for taxes and fees in advance is the simplest way to keep a transaction from stalling at the final step: when an individual transfers real estate, personal income tax equals 2% of the transfer price, in principle paid by the seller, unless the contract agrees the buyer pays on the seller's behalf or an exemption applies. The transfer price is the contract price, but if it is stated below the provincial land price table, the tax authority calculates on the table price.",
						"The buyer, when registering ownership or use rights, pays a registration fee for houses and land of 0.5% of the fee-calculation price under Decree 10/2022/ND-CP. That price is based on the local land price table and house prices, and if the contract price is higher, the contract price applies under the current amended rules. Beyond these two items there are notary fees, file appraisal fees and certificate issuance fees per local schedules.",
						"Some cases are exempt from personal income tax when all conditions are met, typically transfers between family members in statutory relationships, or an individual transferring their sole house or residential land in Vietnam. Exemption conditions are strict and taxpayers must self-declare and take responsibility for their eligibility, so never assume an exemption without careful checking.",
						"On a website, a tax-and-fee estimator beside each listing helps buyers gauge the total cash needed and helps agents advise consistently. This article is a reference summary of public texts and does not replace tax or legal advice; the official tax amount is determined by the tax authority on the specific file at transfer time.",
					],
				},
				source: { label: "Thuế, phí, lệ phí khi chuyển nhượng bất động sản — Thư viện Pháp luật", url: "https://thuvienphapluat.vn/phap-luat-doanh-nghiep/bai-viet/khi-chuyen-nhuong-bat-dong-san-cac-loai-thue-phi-le-phi-phai-nop-2406.html" },
				updated: "2026-12-12",
			},
		],
	},
	"dang-tin-rao-vat": {
		variant: "listing",
		heroNote: {
			vi: "Sàn rao vặt nơi người đăng tự lên tin trong vài phút, người mua lọc đúng món cần tìm theo khu vực và giá, còn bạn thu phí gói tin và đẩy tin tự động.",
			en: "A classifieds platform where sellers post in minutes, buyers filter exactly what they need by area and price, and you collect listing-package and boost fees automatically.",
		},
		benefits: [
			{
				title: { vi: "Người đăng tự phục vụ, đội vận hành không phải nhập tin hộ", en: "Sellers self-serve, so your team stops entering listings for them" },
				body: {
					vi: "Form đăng tin theo từng danh mục: xe có năm sản xuất và số km, nhà đất có diện tích và pháp lý, việc làm có mức lương và địa điểm. Người đăng điền đúng trường, tin lên sóng sau kiểm duyệt, nhân viên chỉ xử lý tin bị gắn cờ thay vì gõ lại từng tin.",
					en: "Posting forms adapt to each category: vehicles ask for year and mileage, property for area and legal status, jobs for salary and location. Sellers fill the right fields, listings go live after moderation, and staff only handle flagged posts instead of retyping every ad.",
				},
			},
			{
				title: { vi: "Doanh thu gói tin và đẩy tin chạy tự động, không cần nhắc gia hạn tay", en: "Listing-package and boost revenue runs itself, no manual renewal chasing" },
				body: {
					vi: "Gói tin thường, tin VIP, đẩy tin lên đầu danh mục và làm mới tin đều có giá, thời hạn và thanh toán trực tuyến. Hệ thống tự hết hạn, tự nhắc gia hạn và tự hạ vị trí khi hết gói, bạn chỉ xem báo cáo doanh thu theo danh mục.",
					en: "Standard listings, VIP listings, category boosts and refreshes each have pricing, duration and online payment. The system expires, reminds and demotes automatically when a package ends; you just read revenue reports by category.",
				},
			},
			{
				title: { vi: "Người mua tìm thấy món cần mua nhanh hơn, quay lại sàn thường xuyên hơn", en: "Buyers find what they need faster and return more often" },
				body: {
					vi: "Tìm kiếm không dấu, lọc theo khu vực, khoảng giá và thuộc tính riêng từng danh mục, kèm tin tương tự và lưu tin yêu thích. Trải nghiệm tìm nhanh là lý do người mua chọn sàn của bạn thay vì lướt nhóm mạng xã hội không có bộ lọc.",
					en: "Diacritic-insensitive search, filters by area, price range and category-specific attributes, plus similar listings and saved favourites. Fast finding is why buyers choose your platform over scrolling social groups with no filters.",
				},
			},
		],
		pains: [
			{ vi: "Tin rác, tin trùng và tin lừa đảo làm người mua mất niềm tin, kiểm duyệt tay từng tin thì không kịp khi lượng tin tăng.", en: "Spam, duplicate and scam listings destroy buyer trust, while manual review of every post cannot keep up as volume grows." },
			{ vi: "Thu phí đăng tin bằng chuyển khoản và ghi sổ tay, đối soát cuối tháng mất nhiều giờ, tin hết hạn vẫn nằm trên trang.", en: "Listing fees collected by bank transfer and notebook take hours to reconcile each month, and expired ads stay on the site." },
			{ vi: "Danh mục mỗi ngành một kiểu thuộc tính, dùng form chung chung khiến tin thiếu thông tin, người mua phải hỏi lại và bỏ đi.", en: "Each category needs different attributes; a generic form produces thin listings that force buyers to ask again — or leave." },
		],
		solutions: [
			{ vi: "Kiểm duyệt nhiều lớp: lọc từ khóa cấm, phát hiện tin trùng theo số điện thoại và nội dung, giới hạn số tin mỗi tài khoản, hàng đợi duyệt ưu tiên tin bị báo cáo.", en: "Layered moderation: banned-keyword filters, duplicate detection by phone number and content, per-account posting limits, and a review queue that prioritises reported listings." },
			{ vi: "Ví người đăng, gói tin và thanh toán trực tuyến tích hợp sẵn; mọi giao dịch có hóa đơn, lịch sử và báo cáo doanh thu theo ngày, danh mục, gói.", en: "Built-in seller wallets, listing packages and online payment; every transaction has an invoice, history and revenue reporting by day, category and package." },
			{ vi: "Thuộc tính danh mục cấu hình trong admin không cần sửa code: thêm trường, bộ lọc và nhãn hiển thị cho từng ngành hàng khi mở danh mục mới.", en: "Category attributes configurable in admin without code changes: add fields, filters and display labels per vertical when opening a new category." },
		],
		checklist: [
			{ vi: "Đăng tin theo danh mục với thuộc tính và bộ lọc riêng từng ngành", en: "Category-based posting with per-vertical attributes and filters" },
			{ vi: "Kiểm duyệt tự động chống tin rác, tin trùng và tài khoản đăng ồ ạt", en: "Automated moderation against spam, duplicates and bulk-posting accounts" },
			{ vi: "Gói tin, tin VIP, đẩy tin, làm mới tin kèm thanh toán trực tuyến", en: "Listing packages, VIP ads, boosts and refreshes with online payment" },
			{ vi: "Tìm kiếm không dấu, lọc khu vực/giá và lưu tin, lưu tìm kiếm", en: "Diacritic-insensitive search, area/price filters, saved listings and saved searches" },
			{ vi: "Báo cáo doanh thu, lượng tin và tỷ lệ tin bị gỡ theo danh mục", en: "Reports on revenue, listing volume and removal rate by category" },
		],
		tool: "margin",
		toolTitle: { vi: "Tính biên lợi nhuận gói tin và đẩy tin", en: "Listing-package and boost margin calculator" },
		toolNote: {
			vi: "Nhập giá bán gói tin, chi phí cổng thanh toán, chi phí kiểm duyệt và hỗ trợ bình quân mỗi tin để xem mỗi gói lãi bao nhiêu và cần bán bao nhiêu gói để hòa vốn vận hành sàn.",
			en: "Enter package price, payment-gateway fees, and average moderation and support cost per listing to see profit per package and how many packages cover the platform's operating break-even.",
		},
		sideTitle: { vi: "Vận hành sàn rao vặt: tin sạch, doanh thu đều", en: "Running a classifieds platform: clean listings, steady revenue" },
		articles: [
			{
				slug: "dang-tin-rao-vat-viet-tieu-de-de-duoc-tim-thay",
				title: { vi: "Viết tiêu đề tin rao vặt để người mua tìm thấy ngay lần gõ đầu tiên", en: "Writing classified titles buyers find on the first search" },
				excerpt: {
					vi: "Tiêu đề chứa đúng từ khóa người mua gõ — món hàng, tình trạng, khu vực — giúp tin được bấm nhiều hơn mà không cần mua gói đẩy tin.",
					en: "Titles containing the exact keywords buyers type — item, condition, area — earn more clicks without buying a boost package.",
				},
				body: {
					vi: [
						"Một tiêu đề tốt trả lời ba câu hỏi trong một dòng: bán cái gì, tình trạng ra sao, ở đâu. Người mua gõ tìm kiếm theo thói quen đó, nên tin có đủ ba yếu tố sẽ khớp truy vấn và được bấm trước những tin chỉ ghi chung chung như cần bán gấp hay giá rẻ bất ngờ.",
						"Hãy đặt từ khóa quan trọng nhất lên đầu tiêu đề vì kết quả tìm kiếm và trang danh mục thường cắt ngắn phần cuối. Với xe cộ là hãng, dòng xe và năm sản xuất; với nhà đất là loại hình, diện tích và khu vực; với đồ điện tử là tên máy, dung lượng và tình trạng bảo hành.",
						"Tránh nhồi ký tự đặc biệt, viết hoa toàn bộ hay lặp từ khóa nhiều lần: người mua thấy thiếu tin cậy, còn hệ thống kiểm duyệt dễ gắn cờ tin rác. Một tiêu đề sạch, đúng chính tả và có giá rõ ràng trong phần giá sẽ giữ chân người xem lâu hơn.",
						"Chủ sàn có thể hỗ trợ người đăng bằng gợi ý tiêu đề tự động từ thuộc tính đã điền và cảnh báo khi tiêu đề quá ngắn. Khi chất lượng tin đồng đều, tỷ lệ người mua liên hệ tăng và người đăng sẵn lòng trả phí cho các gói tin nổi bật hơn.",
					],
					en: [
						"A good title answers three questions in one line: what is for sale, in what condition, and where. Buyers search exactly that way, so listings covering all three match queries and get clicked before vague titles like urgent sale or surprisingly cheap.",
						"Put the most important keyword first, because search results and category pages usually truncate the end. For vehicles that is brand, model and year; for property, type, area and location; for electronics, device name, storage and warranty status.",
						"Avoid stuffing special characters, writing in all caps or repeating keywords: buyers read it as untrustworthy and moderation systems flag it as spam. A clean, correctly spelled title with a clear price in the price field keeps viewers engaged longer.",
						"Platform owners can help sellers with automatic title suggestions built from the attributes they entered, plus a warning when a title is too short. When listing quality is consistent, buyer contact rates rise and sellers happily pay for more prominent packages.",
					],
				},
			},
			{
				slug: "dang-tin-rao-vat-kiem-duyet-chong-tin-rac",
				title: { vi: "Kiểm duyệt tin rao vặt: chặn tin rác mà không làm chậm người đăng thật", en: "Classifieds moderation: blocking spam without slowing real sellers" },
				excerpt: {
					vi: "Kết hợp lọc tự động, giới hạn tần suất và hàng đợi duyệt theo mức rủi ro giúp sàn giữ tin sạch mà người đăng uy tín vẫn lên tin ngay.",
					en: "Combining automated filters, rate limits and risk-based review queues keeps a platform clean while trusted sellers still publish instantly.",
				},
				body: {
					vi: [
						"Tin sạch là tài sản lớn nhất của sàn rao vặt: người mua quay lại vì tin thật, người đăng trả phí vì có người mua thật. Kiểm duyệt tốt vì thế không phải duyệt tay mọi tin, mà là phân tầng rủi ro để máy xử lý phần lớn và con người chỉ xem những tin đáng ngờ.",
						"Lớp đầu tiên là quy tắc tự động: từ khóa cấm, số điện thoại và tài khoản từng bị khóa, nội dung trùng lặp với tin đang chạy, giá bất thường so với mặt bằng danh mục. Tin qua được các lớp này và thuộc tài khoản có lịch sử tốt sẽ lên sóng ngay, không chờ duyệt.",
						"Lớp thứ hai là giới hạn tần suất và xác thực: tài khoản mới bị giới hạn số tin mỗi ngày, đăng tin giá trị cao cần xác thực số điện thoại, và nút báo cáo của người mua đưa tin vào hàng đợi ưu tiên. Khi một tin bị gỡ, hệ thống ghi lý do để người đăng sửa thay vì đăng lại y nguyên.",
						"Cuối cùng, hãy đo tỷ lệ tin bị gỡ, thời gian duyệt trung bình và số báo cáo theo danh mục. Số liệu này cho biết danh mục nào đang bị lợi dụng để siết quy tắc đúng chỗ, thay vì siết toàn sàn làm chậm cả người đăng tử tế.",
					],
					en: [
						"Clean listings are a classifieds platform's biggest asset: buyers return for real ads, and sellers pay because real buyers are there. Good moderation is therefore not reviewing every post by hand, but tiering risk so machines handle most of it and humans only see suspicious listings.",
						"The first layer is automated rules: banned keywords, previously blocked phone numbers and accounts, content duplicating a live listing, and prices far outside the category norm. Listings passing these checks from accounts with a good history go live immediately, with no review wait.",
						"The second layer is rate limits and verification: new accounts are capped on daily posts, high-value listings require phone verification, and the buyer report button pushes listings into a priority queue. When a listing is removed, the system records the reason so the seller can fix it instead of reposting the same ad.",
						"Finally, measure removal rate, average review time and reports by category. Those numbers show which category is being abused so you can tighten rules precisely there, instead of slowing down honest sellers across the whole platform.",
					],
				},
			},
			{
				slug: "dang-tin-rao-vat-dinh-gia-goi-tin-day-tin",
				title: { vi: "Định giá gói tin và đẩy tin sao cho người đăng thấy đáng tiền", en: "Pricing listing and boost packages so sellers see the value" },
				excerpt: {
					vi: "Gói tin bán chạy khi người đăng nhìn thấy chênh lệch lượt xem và cuộc gọi; định giá theo kết quả hiển thị thay vì theo cảm tính.",
					en: "Packages sell when sellers can see the difference in views and calls; price by visible results rather than gut feeling.",
				},
				body: {
					vi: [
						"Người đăng trả tiền cho một thứ duy nhất: được người mua nhìn thấy và liên hệ nhiều hơn. Vì vậy mỗi gói tin cần gắn với lợi ích đo được — vị trí hiển thị, thời gian nổi bật, số lần làm mới — và trang quản lý tin nên cho họ xem lượt xem, lượt lưu và lượt bấm gọi của từng tin.",
						"Cấu trúc giá dễ hiểu thường gồm tin thường miễn phí hoặc giá thấp để giữ lượng tin, một gói nổi bật cho người bán lẻ và gói theo tháng cho cửa hàng đăng nhiều tin. Chênh lệch giữa các gói phải rõ: nếu gói trả phí không khác biệt nhìn thấy được, người đăng sẽ không gia hạn.",
						"Khi tính giá, hãy cộng đủ chi phí thật: phí cổng thanh toán, chi phí kiểm duyệt và hỗ trợ bình quân mỗi tin, chi phí máy chủ cho ảnh và tìm kiếm. Giá bán cần chừa biên để chạy khuyến mãi theo mùa mà không lỗ, đồng thời thử nghiệm mức giá theo danh mục vì tin nhà đất và tin đồ cũ chịu giá rất khác nhau.",
						"Nhắc gia hạn đúng lúc cũng quan trọng như giá: thông báo khi tin sắp hết nổi bật kèm số lượt xem đã đạt được biến việc gia hạn thành quyết định dễ dàng. Doanh thu đều đến từ người đăng quay lại, không phải từ việc ép giá một lần.",
					],
					en: [
						"Sellers pay for one thing only: being seen and contacted by more buyers. Every package should therefore tie to a measurable benefit — display position, featured duration, number of refreshes — and the listing dashboard should show views, saves and call clicks per ad.",
						"An easy-to-understand price structure usually combines free or cheap standard listings to keep volume up, a featured package for individual sellers, and a monthly plan for shops posting many ads. Differences between tiers must be visible: if the paid tier looks the same, sellers will not renew.",
						"When setting prices, include the real costs: payment-gateway fees, average moderation and support cost per listing, and server costs for photos and search. Leave enough margin for seasonal promotions without losing money, and test prices by category, because property ads and used-goods ads tolerate very different prices.",
						"Renewal reminders matter as much as price: a notice when featured time is about to end, showing the views already earned, makes renewing an easy decision. Steady revenue comes from sellers who return, not from squeezing a one-time price.",
					],
				},
			},
		],
	},
	"tin-tuc-noi-dung": {
		variant: "newsroom",
		heroNote: {
			vi: "Tòa soạn số cho trang tin, blog doanh nghiệp và kênh nội dung chuyên ngành: phóng viên viết, biên tập duyệt, bài lên đúng giờ và độc giả đọc tiếp bài liên quan.",
			en: "A digital newsroom for news sites, company blogs and specialist content channels: reporters write, editors approve, articles publish on schedule and readers continue to related stories.",
		},
		benefits: [
			{
				title: { vi: "Bài lên sóng đúng lịch, không phụ thuộc một người giữ mật khẩu", en: "Articles publish on schedule, without depending on one password holder" },
				body: {
					vi: "Quy trình soạn, duyệt, hẹn giờ và xuất bản tách vai rõ ràng: cộng tác viên gửi bài, biên tập sửa và duyệt, hệ thống tự đăng đúng giờ vàng. Tòa soạn vận hành đều cả cuối tuần mà không cần ai trực đăng tay từng bài.",
					en: "Drafting, review, scheduling and publishing have clear roles: contributors submit, editors revise and approve, and the system publishes at peak hours automatically. The newsroom runs steadily through weekends without anyone posting by hand.",
				},
			},
			{
				title: { vi: "Độc giả đọc tiếp bài liên quan thay vì rời trang sau một bài", en: "Readers continue to related articles instead of leaving after one" },
				body: {
					vi: "Bài liên quan cùng chuyên mục được chèn xen kẽ trong nội dung và cuối bài, kèm thẻ, tác giả và chuỗi bài theo chủ đề. Mỗi bài viết tốt trở thành cửa ngõ dẫn độc giả đi sâu vào kho nội dung bạn đã đầu tư.",
					en: "Related articles from the same section are woven into the body and placed at the end, with tags, author pages and topic series. Every good article becomes a doorway into the content archive you have invested in.",
				},
			},
			{
				title: { vi: "Nội dung chuẩn SEO từ lúc viết, không phải sửa lại sau khi đăng", en: "SEO-ready content from the moment of writing, not fixed after publishing" },
				body: {
					vi: "Tiêu đề, mô tả, đường dẫn, ảnh đại diện và dữ liệu cấu trúc được kiểm tra ngay trong màn hình soạn bài. Biên tập viên thấy cảnh báo thiếu mô tả hay ảnh quá nặng trước khi bấm xuất bản, trang tin giữ tốc độ và thứ hạng ổn định.",
					en: "Title, description, URL, cover image and structured data are checked right in the editor. Editors see warnings for missing descriptions or oversized images before hitting publish, keeping the site fast and rankings stable.",
				},
			},
		],
		pains: [
			{ vi: "Bài viết gửi qua email và file rời, biên tập không biết bài nào đang chờ duyệt, bài nào đã đăng, dễ trùng đề tài.", en: "Articles arrive by email and loose files; editors cannot tell what awaits review or what is already published, and topics get duplicated." },
			{ vi: "Ảnh, video và file đính kèm nằm rải rác, bài cũ mất ảnh, trang tải chậm vì ảnh gốc quá nặng.", en: "Photos, videos and attachments are scattered, old articles lose their images, and pages load slowly under oversized originals." },
			{ vi: "Không đo được bài nào giữ chân độc giả, chuyên mục nào đáng đầu tư, quyết định nội dung dựa trên cảm tính.", en: "There is no way to measure which articles retain readers or which sections deserve investment, so content decisions run on gut feeling." },
		],
		solutions: [
			{ vi: "Hàng đợi biên tập theo trạng thái nháp, chờ duyệt, đã duyệt, hẹn giờ, đã đăng; phân quyền tác giả, biên tập, quản trị và lưu lịch sử sửa bài.", en: "An editorial queue by status — draft, pending review, approved, scheduled, published — with author, editor and admin roles and full revision history." },
			{ vi: "Thư viện media tập trung tự nén ảnh, tạo kích thước hiển thị và gắn bản quyền, nguồn ảnh; bài viết chèn media từ thư viện nên không thất lạc.", en: "A central media library that compresses images, generates display sizes and records credits and sources; articles embed from the library so nothing gets lost." },
			{ vi: "Thống kê lượt đọc, thời gian đọc, nguồn truy cập và bài đọc tiếp theo theo chuyên mục, tác giả và thẻ để lên kế hoạch đề tài có căn cứ.", en: "Analytics on reads, reading time, traffic sources and next-article paths by section, author and tag, so topic planning has evidence behind it." },
		],
		checklist: [
			{ vi: "Quy trình soạn – duyệt – hẹn giờ – xuất bản với phân quyền tòa soạn", en: "Draft – review – schedule – publish workflow with newsroom roles" },
			{ vi: "Chuyên mục, thẻ, tác giả, chuỗi bài và bài liên quan tự động", en: "Sections, tags, authors, series and automatic related articles" },
			{ vi: "Thư viện ảnh/video tập trung, tự nén và ghi nguồn, bản quyền", en: "Central photo/video library with auto-compression and source credits" },
			{ vi: "Kiểm tra SEO trong màn hình soạn: tiêu đề, mô tả, ảnh, dữ liệu cấu trúc", en: "In-editor SEO checks: title, description, image, structured data" },
			{ vi: "Thống kê độc giả theo bài, chuyên mục và nguồn truy cập", en: "Reader analytics by article, section and traffic source" },
		],
		tool: "margin",
		toolTitle: { vi: "Tính biên lợi nhuận một bài viết nội dung", en: "Content article margin calculator" },
		toolNote: {
			vi: "Nhập chi phí nhuận bút, biên tập, ảnh và doanh thu quảng cáo hoặc chuyển đổi bình quân mỗi bài để xem chuyên mục nào đang nuôi tòa soạn và chuyên mục nào cần đổi cách làm.",
			en: "Enter writer, editing and photo costs plus average advertising or conversion revenue per article to see which sections fund the newsroom and which need a different approach.",
		},
		sideTitle: { vi: "Làm nội dung có hệ thống: từ đề tài đến doanh thu", en: "Systematic content: from topics to revenue" },
		articles: [
			{
				slug: "tin-tuc-noi-dung-quy-trinh-bien-tap-nhieu-buoc",
				title: { vi: "Quy trình biên tập nhiều bước giúp trang tin ra bài đều mà không lỗi", en: "A multi-step editorial workflow for steady, error-free publishing" },
				excerpt: {
					vi: "Tách vai soạn, duyệt và xuất bản cùng hàng đợi trạng thái rõ ràng giúp tòa soạn nhỏ vẫn ra bài đúng giờ và ít đính chính.",
					en: "Separating writing, review and publishing roles with a clear status queue lets even a small newsroom publish on time with fewer corrections.",
				},
				body: {
					vi: [
						"Lợi ích lớn nhất của quy trình biên tập rõ ràng là sự đều đặn: độc giả và công cụ tìm kiếm đều thưởng cho trang tin ra bài đúng nhịp. Khi mỗi bài có trạng thái nháp, chờ duyệt, đã duyệt, hẹn giờ, đã đăng, cả tòa soạn nhìn một màn hình là biết hôm nay còn thiếu bài nào.",
						"Phân vai giúp chất lượng tăng mà không chậm lại: cộng tác viên chỉ thấy bài của mình, biên tập viên sửa và duyệt, người phụ trách xuất bản quyết định giờ đăng và vị trí nổi bật. Lịch sử sửa bài lưu lại từng phiên bản, khi cần đính chính bạn biết chính xác ai sửa gì, lúc nào.",
						"Checklist trước xuất bản nên nằm ngay trong màn hình soạn: tiêu đề, mô tả, ảnh đại diện có nguồn, thẻ và chuyên mục, liên kết nội bộ tới bài liên quan. Hệ thống cảnh báo thiếu sót thay vì để biên tập viên nhớ bằng trí nhớ, nhất là khi đăng bài gấp.",
						"Cuối cùng, hãy xem lại số liệu mỗi tuần: bài đăng đúng giờ vàng có lượt đọc khác thế nào, chuyên mục nào hay bị trả lại sửa. Quy trình tốt là quy trình được đo và chỉnh, không phải văn bản treo tường.",
					],
					en: [
						"The biggest benefit of a clear editorial workflow is consistency: readers and search engines both reward sites that publish on rhythm. When every article carries a status — draft, pending review, approved, scheduled, published — the whole newsroom sees at a glance what is still missing today.",
						"Role separation raises quality without slowing things down: contributors see only their own articles, editors revise and approve, and the publishing lead decides timing and featured placement. Revision history stores every version, so corrections can trace exactly who changed what and when.",
						"The pre-publish checklist belongs inside the editor: title, description, credited cover image, tags and section, and internal links to related articles. The system flags gaps instead of relying on an editor's memory, especially when publishing in a hurry.",
						"Finally, review the numbers weekly: how do articles published at peak hours perform, and which sections get sent back for revision most? A good workflow is one that is measured and adjusted, not a document on the wall.",
					],
				},
			},
			{
				slug: "tin-tuc-noi-dung-seo-chuyen-muc-the-bai-lien-quan",
				title: { vi: "SEO cho trang tin: chuyên mục, thẻ và bài liên quan làm việc cùng nhau", en: "SEO for news sites: sections, tags and related articles working together" },
				excerpt: {
					vi: "Cấu trúc chuyên mục gọn, thẻ có kỷ luật và liên kết nội bộ có chủ đích giúp mỗi bài mới kéo theo cả kho bài cũ lên hạng.",
					en: "A tidy section structure, disciplined tags and purposeful internal links let each new article pull the whole archive up with it.",
				},
				body: {
					vi: [
						"Trang tin thắng tìm kiếm bằng cấu trúc chứ không chỉ bằng từng bài lẻ. Chuyên mục phản ánh đúng nhu cầu độc giả, mỗi bài thuộc một chuyên mục chính, và trang chuyên mục có mô tả, bài nổi bật cùng danh sách bài mới giúp công cụ tìm kiếm hiểu trang của bạn mạnh về chủ đề nào.",
						"Thẻ nên dùng có kỷ luật: một bộ thẻ chuẩn cho nhân vật, địa danh và chủ đề lặp lại, tránh tạo thẻ mới cho mỗi bài khiến hàng nghìn trang thẻ mỏng ra đời. Thẻ tốt là trang đích thật sự hữu ích cho độc giả muốn đọc sâu một chủ đề.",
						"Bài liên quan chèn xen kẽ trong nội dung là liên kết nội bộ giá trị nhất vì nằm đúng ngữ cảnh độc giả đang đọc. Hãy liên kết tới bài cùng chuyên mục giải thích sâu hơn hoặc cập nhật mới hơn, với chữ neo mô tả rõ nội dung đích thay vì bấm vào đây.",
						"Định kỳ rà soát bài cũ có lượt đọc tốt: cập nhật số liệu, bổ sung liên kết tới bài mới và sửa mô tả. Kho nội dung được chăm sóc như vậy tăng trưởng bền hơn nhiều so với việc chỉ chạy theo bài mới mỗi ngày.",
					],
					en: [
						"News sites win search with structure, not just individual articles. Sections should mirror reader needs, each article belongs to one primary section, and section pages with descriptions, featured stories and latest lists tell search engines what your site is authoritative about.",
						"Tags need discipline: a standard tag set for recurring people, places and topics, rather than a new tag per article spawning thousands of thin tag pages. A good tag is a genuinely useful destination for readers who want depth on a topic.",
						"Related articles woven into the body are the most valuable internal links because they sit in the exact context the reader is in. Link to same-section pieces that explain more deeply or update the story, with anchor text describing the destination instead of click here.",
						"Periodically revisit older articles with good readership: refresh figures, add links to newer pieces and improve descriptions. An archive cared for this way grows far more durably than one chasing only new articles every day.",
					],
				},
			},
			{
				slug: "tin-tuc-noi-dung-do-luong-doc-gia-doanh-thu",
				title: { vi: "Đo lường độc giả để biết chuyên mục nào đáng đầu tư thêm", en: "Measuring readers to know which sections deserve more investment" },
				excerpt: {
					vi: "Lượt đọc, thời gian đọc và bài đọc tiếp theo cho biết nội dung nào giữ chân độc giả, từ đó phân bổ nhuận bút và vị trí quảng cáo hợp lý.",
					en: "Reads, reading time and next-article paths show which content retains readers, guiding writer budgets and advertising placement.",
				},
				body: {
					vi: [
						"Số liệu độc giả biến quyết định nội dung từ cảm tính thành đầu tư có căn cứ. Lượt đọc cho biết sức hút của tiêu đề, thời gian đọc cho biết bài có giữ được người đọc hay không, và tỷ lệ đọc tiếp bài thứ hai cho biết cấu trúc liên kết nội bộ có hiệu quả.",
						"Hãy xem số liệu theo chuyên mục và tác giả thay vì chỉ nhìn từng bài: một chuyên mục ít bài nhưng độc giả đọc lâu và quay lại đều đặn có thể đáng giá hơn chuyên mục nhiều bài đọc lướt. Nguồn truy cập cũng quan trọng, vì độc giả từ tìm kiếm và độc giả trung thành cần cách viết khác nhau.",
						"Gắn chi phí vào bức tranh: nhuận bút, biên tập và ảnh cho mỗi bài đặt cạnh doanh thu quảng cáo, tài trợ hoặc chuyển đổi mà chuyên mục mang lại. Khi biết biên lợi nhuận từng chuyên mục, bạn mạnh dạn tăng bài ở nơi hiệu quả và đổi định dạng ở nơi chưa hiệu quả.",
						"Chia sẻ bảng số liệu gọn nhẹ với đội viết mỗi tuần, kèm một hai bài học cụ thể. Khi phóng viên thấy bài của mình giữ chân độc giả ra sao, chất lượng đề tài và cách viết tự cải thiện mà không cần nhắc nhở nhiều.",
					],
					en: [
						"Reader data turns content decisions from gut feeling into grounded investment. Reads show headline pull, reading time shows whether the article holds attention, and the rate of continuing to a second article shows whether internal linking works.",
						"Look at data by section and author rather than only per article: a section with fewer pieces but long, returning readership can be worth more than a high-volume skimmed section. Traffic source matters too, because search readers and loyal readers need different writing.",
						"Put costs into the picture: writer, editing and photo spend per article set against the advertising, sponsorship or conversion revenue the section generates. Knowing each section's margin lets you confidently add articles where it works and change formats where it does not.",
						"Share a compact data summary with the writing team weekly, with one or two concrete lessons. When reporters see how their articles retain readers, topic quality and writing improve on their own without constant reminders.",
					],
				},
			},
		],
	},
	"nen-tang-tuy-bien": {
		variant: "platform",
		heroNote: {
			vi: "Nền tảng code tay theo đúng quy trình riêng của doanh nghiệp: bắt đầu từ lõi bắt buộc, thêm module theo ngành và quy mô, lớn lên không phải xây lại từ đầu.",
			en: "A hand-coded platform shaped to your company's own processes: start from a mandatory core, add modules by industry and scale, and grow without rebuilding from scratch.",
		},
		benefits: [
			{
				title: { vi: "Hệ thống khớp quy trình thật, nhân viên không phải uốn mình theo phần mềm", en: "The system fits your real process, staff do not bend around the software" },
				body: {
					vi: "Màn hình, trường dữ liệu và bước duyệt được thiết kế theo cách doanh nghiệp bạn đang vận hành, từ báo giá, đơn hàng đến chăm sóc sau bán. Nhân viên học nhanh vì hệ thống nói đúng ngôn ngữ công việc hằng ngày của họ.",
					en: "Screens, data fields and approval steps are designed around how your company actually operates, from quotations and orders to after-sales care. Staff learn quickly because the system speaks the language of their daily work.",
				},
			},
			{
				title: { vi: "Thêm module khi cần, không xây lại backend và admin", en: "Add modules when needed, without rebuilding backend and admin" },
				body: {
					vi: "Lõi bắt buộc gồm tài khoản, phân quyền, dữ liệu và báo cáo; module ngành và gói quy mô lắp thêm theo giai đoạn. Mở thêm chi nhánh, thêm kênh bán hay thêm quy trình duyệt chỉ là bật và cấu hình module, dữ liệu cũ giữ nguyên.",
					en: "The mandatory core covers accounts, permissions, data and reporting; industry modules and scale packages slot in by phase. A new branch, sales channel or approval flow means enabling and configuring a module, with existing data intact.",
				},
			},
			{
				title: { vi: "Chủ doanh nghiệp nhìn một dashboard là biết tiền đang nằm ở đâu", en: "Owners see where the money sits from a single dashboard" },
				body: {
					vi: "Doanh thu, đơn chờ xử lý, tồn kho, công nợ và hiệu quả từng bộ phận tổng hợp từ dữ liệu thật trong hệ thống. Quyết định mở rộng hay siết chi phí dựa trên số liệu cùng một nguồn, không chờ các phòng ban gửi file đối chiếu.",
					en: "Revenue, pending orders, inventory, receivables and team performance are aggregated from real system data. Expansion or cost decisions rest on numbers from one source, not on waiting for departments to send reconciliation files.",
				},
			},
		],
		pains: [
			{ vi: "Phần mềm đóng gói sẵn không khớp quy trình riêng, nhân viên quay lại dùng bảng tính và nhắn tin, dữ liệu vỡ thành nhiều mảnh.", en: "Off-the-shelf software does not match your process, so staff drift back to spreadsheets and chat, and data fragments across tools." },
			{ vi: "Mỗi lần mở rộng lại phải mua thêm hệ thống mới, tích hợp chắp vá, báo cáo tổng hợp thủ công và sai lệch.", en: "Every expansion means buying another system, patchwork integrations, and manual, error-prone consolidated reporting." },
			{ vi: "Nhà cung cấp cũ không còn hỗ trợ, mã nguồn đóng, muốn sửa một màn hình cũng phải chờ và trả phí khó kiểm soát.", en: "The old vendor no longer supports the product, the code is closed, and even a small screen change means waiting and paying uncontrolled fees." },
		],
		solutions: [
			{ vi: "Khảo sát quy trình thật rồi thiết kế module theo đúng bước làm việc, giao diện admin chuyên nghiệp và API rõ ràng cho từng chức năng.", en: "Survey the real process first, then design modules around actual work steps, with a professional admin interface and clear APIs per function." },
			{ vi: "Kiến trúc lõi cộng module: thêm, cập nhật hoặc gỡ module không phá dữ liệu và màn hình hiện có, tích hợp hệ thống ngoài qua API có kiểm soát.", en: "Core-plus-module architecture: adding, updating or removing modules does not break existing data and screens, and external systems integrate through controlled APIs." },
			{ vi: "Bàn giao kèm tài liệu vận hành, sao lưu tự động và lộ trình bảo trì dài hạn; mọi thay đổi có kiểm thử trước khi lên hệ thống thật.", en: "Handover includes operating documentation, automated backups and a long-term maintenance roadmap; every change is tested before reaching production." },
		],
		checklist: [
			{ vi: "Lõi tài khoản, phân quyền theo vai trò và nhật ký thao tác", en: "Core accounts, role-based permissions and audit logs" },
			{ vi: "Module nghiệp vụ theo ngành, bật tắt theo gói quy mô", en: "Industry business modules, toggled by scale package" },
			{ vi: "Dashboard và báo cáo từ dữ liệu thật, xuất file khi cần", en: "Dashboards and reports from real data, with file export" },
			{ vi: "API tích hợp kế toán, thanh toán, vận chuyển và hệ thống sẵn có", en: "APIs integrating accounting, payment, shipping and existing systems" },
			{ vi: "Sao lưu, bảo mật, kiểm thử và bảo trì dài hạn sau bàn giao", en: "Backups, security, testing and long-term maintenance after handover" },
		],
		tool: "quote",
		toolTitle: { vi: "Ước tính phạm vi nền tảng theo quy mô doanh nghiệp", en: "Estimate platform scope by company size" },
		toolNote: {
			vi: "Chọn số người dùng, chi nhánh và nhóm module cần dùng để xem phạm vi triển khai gợi ý theo giai đoạn, giúp bạn dự trù ngân sách và thứ tự ưu tiên trước buổi khảo sát chi tiết.",
			en: "Choose user count, branches and module groups to see a suggested phased implementation scope, helping you budget and prioritise before a detailed survey session.",
		},
		sideTitle: { vi: "Xây nền tảng riêng: quyết định đúng từ đầu", en: "Building your own platform: right decisions from the start" },
		articles: [
			{
				slug: "nen-tang-tuy-bien-chon-module-theo-quy-mo",
				title: { vi: "Chọn module theo quy mô: bắt đầu nhỏ, lớn lên không xây lại", en: "Choosing modules by scale: start small, grow without rebuilding" },
				excerpt: {
					vi: "Lõi bắt buộc cộng module theo giai đoạn giúp doanh nghiệp trả tiền cho đúng thứ đang cần, mà vẫn giữ đường mở rộng khi tăng trưởng.",
					en: "A mandatory core plus phased modules means paying only for what you need now, while keeping the expansion path open as you grow.",
				},
				body: {
					vi: [
						"Cách tiết kiệm nhất khi xây nền tảng riêng là bắt đầu từ lõi bắt buộc: tài khoản, phân quyền, dữ liệu khách hàng và báo cáo cơ bản. Đây là phần mọi doanh nghiệp đều cần và là nền để mọi module sau này lắp vào mà không sửa lại kiến trúc.",
						"Tiếp theo, chọn module theo nỗi đau lớn nhất hiện tại thay vì theo danh sách tính năng dài. Đang thất thoát đơn hàng thì ưu tiên quản lý đơn và chăm sóc khách; đang rối tồn kho thì ưu tiên kho và mua hàng. Mỗi giai đoạn giải quyết một vấn đề đo được sẽ dễ nghiệm thu và dễ thuyết phục đội ngũ sử dụng.",
						"Khi quy mô tăng, gói module mở rộng theo chi nhánh, người dùng và kênh bán. Điều quan trọng là dữ liệu và quy trình cũ được giữ nguyên, nhân viên chỉ học thêm màn hình mới thay vì học lại toàn bộ hệ thống.",
						"Trước khi ký, hãy yêu cầu lộ trình giai đoạn kèm tiêu chí nghiệm thu từng module. Một nền tảng tốt cho phép bạn dừng, tăng tốc hoặc đổi thứ tự module theo thực tế kinh doanh mà không mất phần đã đầu tư.",
					],
					en: [
						"The most economical way to build your own platform is starting from the mandatory core: accounts, permissions, customer data and basic reporting. Every company needs this layer, and it is the foundation later modules plug into without architectural rework.",
						"Next, choose modules by your biggest current pain rather than by a long feature list. Losing orders means prioritising order management and customer care; messy inventory means warehouse and purchasing first. Each phase solving one measurable problem is easier to accept and easier for the team to adopt.",
						"As scale grows, module packages expand by branch, user count and sales channel. What matters is that existing data and processes stay intact; staff learn only the new screens instead of relearning the whole system.",
						"Before signing, ask for a phased roadmap with acceptance criteria per module. A good platform lets you pause, accelerate or reorder modules as business reality changes, without losing what you have already invested.",
					],
				},
			},
			{
				slug: "nen-tang-tuy-bien-api-tich-hop-he-thong-cu",
				title: { vi: "Tích hợp API với hệ thống cũ: giữ phần đang chạy tốt, thay phần đang đau", en: "API integration with legacy systems: keep what works, replace what hurts" },
				excerpt: {
					vi: "Kết nối kế toán, thanh toán và vận chuyển qua API giúp nền tảng mới dùng chung dữ liệu với hệ thống sẵn có, tránh nhập liệu hai lần.",
					en: "Connecting accounting, payment and shipping via APIs lets the new platform share data with existing systems and eliminates double entry.",
				},
				body: {
					vi: [
						"Không doanh nghiệp nào muốn bỏ toàn bộ hệ thống đang chạy ổn chỉ để đổi một phần đang gây đau. Tích hợp API cho phép nền tảng mới trao đổi dữ liệu với phần mềm kế toán, cổng thanh toán, đơn vị vận chuyển và các công cụ sẵn có, mỗi hệ thống làm đúng phần việc của nó.",
						"Điểm mấu chốt là xác định dữ liệu nào là nguồn sự thật cho từng loại thông tin: đơn hàng ở nền tảng mới, sổ kế toán ở phần mềm kế toán, trạng thái giao hàng ở đơn vị vận chuyển. Khi ranh giới rõ, dữ liệu đồng bộ một chiều hoặc hai chiều có kiểm soát, không còn cảnh hai nơi hai số khác nhau.",
						"Mỗi kết nối cần xử lý lỗi tử tế: ghi nhật ký, thử lại khi mạng chập chờn và cảnh báo khi đồng bộ thất bại, thay vì im lặng mất dữ liệu. Khóa truy cập và phân quyền API cũng phải theo nguyên tắc chỉ cấp đúng quyền cần thiết.",
						"Hãy bắt đầu bằng một tích hợp mang lại giá trị rõ nhất, chạy ổn định rồi mở rộng dần. Cách làm từng bước này giảm rủi ro và cho đội ngũ thời gian làm quen quy trình mới.",
					],
					en: [
						"No company wants to discard every system that runs fine just to replace the part that hurts. API integration lets the new platform exchange data with accounting software, payment gateways, carriers and existing tools, each system doing its own job.",
						"The key is deciding which system is the source of truth for each data type: orders in the new platform, ledgers in the accounting software, delivery status with the carrier. With clear boundaries, data syncs one-way or two-way under control, ending the two-places-two-numbers problem.",
						"Every connection needs graceful error handling: logging, retries on flaky networks and alerts when sync fails, instead of silently losing data. API keys and permissions should follow least-privilege principles.",
						"Start with the single integration that delivers the clearest value, stabilise it, then expand gradually. This step-by-step approach reduces risk and gives the team time to settle into new processes.",
					],
				},
			},
			{
				slug: "nen-tang-tuy-bien-bao-tri-nang-cap-dai-han",
				title: { vi: "Bảo trì và nâng cấp dài hạn: chi phí thật của một nền tảng riêng", en: "Long-term maintenance and upgrades: the real cost of your own platform" },
				excerpt: {
					vi: "Ngân sách bảo trì đều đặn, sao lưu và kiểm thử trước mỗi bản cập nhật giúp nền tảng riêng bền bỉ nhiều năm thay vì xuống cấp sau bàn giao.",
					en: "A steady maintenance budget, backups and pre-release testing keep a custom platform durable for years instead of decaying after handover.",
				},
				body: {
					vi: [
						"Nền tảng riêng phát huy giá trị theo năm tháng, nhưng chỉ khi được chăm sóc đều đặn. Bảo trì tốt gồm cập nhật bảo mật, sao lưu tự động có kiểm tra khôi phục, theo dõi hiệu năng và xử lý lỗi phát sinh theo mức độ ưu tiên rõ ràng.",
						"Mỗi nâng cấp tính năng nên đi qua môi trường kiểm thử trước khi lên hệ thống thật, kèm ghi chú thay đổi để đội vận hành biết điều gì khác đi. Cách làm này tránh cảnh sửa một chỗ hỏng một chỗ khác mà không ai phát hiện đến khi khách phàn nàn.",
						"Khi dự trù ngân sách, hãy tính tổng chi phí sở hữu: máy chủ, tên miền và chứng chỉ, phí dịch vụ tích hợp, cùng gói bảo trì theo tháng hoặc theo yêu cầu. Con số rõ ràng từ đầu giúp chủ doanh nghiệp so sánh công bằng với chi phí thuê phần mềm đóng gói theo năm.",
						"Cuối cùng, tài liệu vận hành và quyền sở hữu dữ liệu phải thuộc về doanh nghiệp bạn. Khi mọi thứ minh bạch, bạn tự do chọn tiếp tục với đội phát triển hiện tại hay chuyển giao mà không bị khóa chặt vào một nhà cung cấp.",
					],
					en: [
						"A custom platform pays off over years, but only when cared for steadily. Good maintenance covers security updates, automated backups with restore checks, performance monitoring and issue handling with clear priorities.",
						"Every feature upgrade should pass through a test environment before production, with change notes so the operations team knows what changed. This avoids fixing one place and breaking another unnoticed until customers complain.",
						"When budgeting, count total cost of ownership: servers, domain and certificates, integrated service fees, and a monthly or on-demand maintenance package. Clear numbers from the start let owners compare fairly against annual off-the-shelf subscriptions.",
						"Finally, operating documentation and data ownership must belong to your company. With everything transparent, you are free to continue with the current development team or hand over without being locked into one vendor.",
					],
				},
			},
		],
	},
	"ban-le-erp": {
		variant: "platform",
		heroNote: {
			vi: "ERP bán lẻ cho chuỗi cửa hàng và siêu thị mini: bán tại quầy, tồn kho từng chi nhánh, giá vốn và lãi gộp rõ theo từng mặt hàng, chủ chuỗi xem từ xa.",
			en: "Retail ERP for store chains and mini supermarkets: point-of-sale, per-branch inventory, and clear cost and gross margin per item, visible to owners from anywhere.",
		},
		benefits: [
			{
				title: { vi: "Quầy thu ngân nhanh, cuối ca đối soát tiền mặt trong vài phút", en: "Fast checkout, with end-of-shift cash reconciliation in minutes" },
				body: {
					vi: "Bán hàng bằng mã vạch, giá và khuyến mãi tự áp theo chương trình, hóa đơn in ngay tại quầy. Cuối ca hệ thống tổng hợp tiền mặt, chuyển khoản và thẻ theo từng nhân viên, chênh lệch hiện rõ thay vì cộng sổ tay đến khuya.",
					en: "Barcode selling with prices and promotions applied automatically, receipts printed at the counter. At shift end the system totals cash, transfers and cards per cashier, surfacing discrepancies instead of adding up notebooks late into the night.",
				},
			},
			{
				title: { vi: "Biết chính xác chi nhánh nào còn hàng, hết cảnh khách đến nơi mới biết hết", en: "Know exactly which branch has stock, no more customers arriving to empty shelves" },
				body: {
					vi: "Tồn kho cập nhật theo từng cửa hàng và kho ngay khi bán, nhập hay chuyển hàng. Nhân viên tra cứu tồn của chi nhánh lân cận để giữ hàng cho khách, quản lý đặt hàng bổ sung dựa trên tốc độ bán thật.",
					en: "Inventory updates per store and warehouse the moment items are sold, received or transferred. Staff check neighbouring branches to reserve items for customers, and managers reorder based on real selling speed.",
				},
			},
			{
				title: { vi: "Lãi gộp theo mặt hàng và chi nhánh, cắt hàng chậm quay đúng lúc", en: "Gross margin by item and branch, so slow movers are cut at the right time" },
				body: {
					vi: "Giá vốn bình quân, doanh thu và lãi gộp tính tự động theo mặt hàng, nhóm hàng và cửa hàng. Chủ chuỗi thấy ngay món nào nuôi cửa hàng, món nào chiếm kệ mà không sinh lời để điều chỉnh danh mục và giá bán.",
					en: "Average cost, revenue and gross margin calculate automatically by item, category and store. Owners immediately see which products feed the store and which occupy shelves without profit, then adjust assortment and prices.",
				},
			},
		],
		pains: [
			{ vi: "Tồn kho trên giấy một đằng, trên kệ một nẻo, kiểm kê cuối tháng mới phát hiện thất thoát mà không biết từ đâu.", en: "Stock on paper differs from stock on shelves; month-end counts reveal losses with no trace of where they came from." },
			{ vi: "Mỗi chi nhánh một file bán hàng riêng, chủ chuỗi không biết hôm nay bán được bao nhiêu cho đến khi nhân viên gửi báo cáo.", en: "Each branch keeps its own sales file, so owners do not know today's sales until staff send reports." },
			{ vi: "Giá bán, khuyến mãi và giá vốn sửa tay từng nơi, bán dưới giá vốn mà không ai cảnh báo.", en: "Prices, promotions and costs are edited by hand in each place, and items sell below cost with no warning." },
		],
		solutions: [
			{ vi: "Mọi phiếu nhập, xuất, chuyển kho và kiểm kê đều ghi người thao tác, thời gian và lý do; chênh lệch tồn kho truy được đến từng giao dịch.", en: "Every receipt, issue, transfer and stocktake records operator, time and reason; inventory differences trace back to individual transactions." },
			{ vi: "Dữ liệu bán hàng các chi nhánh đổ về một hệ thống theo thời gian thực, dashboard doanh thu và tồn kho xem được từ điện thoại.", en: "Sales data from all branches flows into one system in real time, with revenue and inventory dashboards viewable from a phone." },
			{ vi: "Bảng giá và khuyến mãi quản lý tập trung, áp theo chi nhánh hoặc toàn chuỗi; hệ thống cảnh báo khi giá bán thấp hơn giá vốn.", en: "Price lists and promotions managed centrally, applied per branch or chain-wide; the system warns when a selling price drops below cost." },
		],
		checklist: [
			{ vi: "Bán hàng tại quầy bằng mã vạch, in hóa đơn, đối soát cuối ca", en: "Barcode point-of-sale, receipt printing and shift reconciliation" },
			{ vi: "Tồn kho theo chi nhánh/kho, chuyển hàng và kiểm kê có truy vết", en: "Per-branch/warehouse inventory, transfers and traceable stocktakes" },
			{ vi: "Nhập hàng, nhà cung cấp, công nợ và giá vốn bình quân", en: "Purchasing, suppliers, payables and average costing" },
			{ vi: "Bảng giá, khuyến mãi và cảnh báo bán dưới giá vốn", en: "Price lists, promotions and below-cost selling alerts" },
			{ vi: "Dashboard doanh thu, lãi gộp và hàng bán chạy theo chi nhánh", en: "Revenue, gross-margin and best-seller dashboards by branch" },
		],
		tool: "stock",
		toolTitle: { vi: "Tính điểm đặt hàng lại và lượng tồn an toàn", en: "Reorder point and safety-stock calculator" },
		toolNote: {
			vi: "Nhập tốc độ bán mỗi ngày, thời gian chờ nhà cung cấp giao hàng và số ngày tồn an toàn mong muốn để biết khi nào cần đặt hàng và đặt bao nhiêu cho từng mặt hàng.",
			en: "Enter daily selling speed, supplier lead time and desired safety-stock days to know when to reorder and how much for each item.",
		},
		sideTitle: { vi: "Quản trị chuỗi bán lẻ: tồn kho, lãi gộp, con người", en: "Running a retail chain: inventory, margin, people" },
		articles: [
			{
				slug: "ban-le-erp-kiem-ke-ton-kho-da-chi-nhanh",
				title: { vi: "Kiểm kê tồn kho đa chi nhánh sao cho nhanh mà vẫn truy được chênh lệch", en: "Multi-branch stocktakes that are fast yet trace every discrepancy" },
				excerpt: {
					vi: "Kiểm kê cuốn chiếu theo nhóm hàng, quét mã vạch và ghi lý do chênh lệch giúp chuỗi giữ số tồn đáng tin cậy quanh năm.",
					en: "Rolling counts by category, barcode scanning and recorded variance reasons keep chain-wide stock figures trustworthy all year.",
				},
				body: {
					vi: [
						"Số tồn đáng tin cậy là nền của mọi quyết định đặt hàng và điều chuyển. Thay vì đóng cửa kiểm kê toàn bộ mỗi quý, nhiều chuỗi chuyển sang kiểm kê cuốn chiếu: mỗi tuần đếm một nhóm hàng, ưu tiên hàng giá trị cao và hàng bán nhanh, cửa hàng vẫn bán bình thường.",
						"Quét mã vạch bằng máy quét hoặc điện thoại giúp đếm nhanh và giảm lỗi gõ tay. Khi số đếm lệch số hệ thống, nhân viên ghi lý do ngay tại chỗ: hàng hỏng, hết hạn, mất mát hay nhập sai phiếu. Lý do được ghi lúc kiểm kê đáng tin hơn nhiều so với giải trình sau vài tuần.",
						"Ở cấp chuỗi, quản lý xem chênh lệch theo chi nhánh, nhóm hàng và nhân viên ca trực để nhận diện điểm bất thường. Một chi nhánh liên tục thiếu cùng một nhóm hàng là tín hiệu cần xem lại quy trình nhận hàng hoặc an ninh, không chỉ là con số kế toán.",
						"Sau mỗi đợt kiểm kê, hãy cập nhật điểm đặt hàng lại theo tốc độ bán thật. Kiểm kê tốt không chỉ sửa số tồn, nó còn làm cho lần đặt hàng tiếp theo chính xác hơn.",
					],
					en: [
						"Trustworthy stock figures underpin every ordering and transfer decision. Instead of closing for a full count each quarter, many chains switch to rolling counts: one category per week, prioritising high-value and fast-selling items, while the store keeps selling.",
						"Barcode scanning with a scanner or phone speeds counting and cuts typing errors. When counted quantity differs from the system, staff record the reason on the spot: damaged, expired, lost or a wrong receipt entry. Reasons recorded during the count are far more reliable than explanations weeks later.",
						"At chain level, managers review variances by branch, category and shift staff to spot anomalies. A branch repeatedly short in the same category signals a receiving-process or security issue to investigate, not just an accounting number.",
						"After each count, update reorder points using real selling speed. A good stocktake does not just correct quantities; it makes the next purchase order more accurate.",
					],
				},
			},
			{
				slug: "ban-le-erp-gia-von-lai-gop-theo-mat-hang",
				title: { vi: "Giá vốn và lãi gộp theo mặt hàng: biết món nào thật sự nuôi cửa hàng", en: "Cost and gross margin by item: knowing what truly feeds the store" },
				excerpt: {
					vi: "Doanh thu cao chưa chắc có lãi; lãi gộp theo mặt hàng sau khi trừ giá vốn và khuyến mãi mới cho biết nên đẩy món nào, cắt món nào.",
					en: "High revenue does not guarantee profit; gross margin per item after cost and promotions shows what to push and what to cut.",
				},
				body: {
					vi: [
						"Nhiều cửa hàng bận rộn cả ngày nhưng cuối tháng lãi mỏng vì không biết món nào thật sự sinh lời. Lãi gộp theo mặt hàng — doanh thu trừ giá vốn hàng bán và chiết khấu khuyến mãi — là con số cần xem trước khi quyết định nhập thêm hay chạy chương trình giảm giá.",
						"Giá vốn cần tính nhất quán, phổ biến là giá bình quân gia quyền cập nhật mỗi lần nhập hàng, cộng các chi phí đưa hàng về kho nếu có. Khi giá nhập tăng mà giá bán giữ nguyên, hệ thống cảnh báo sớm để chủ cửa hàng điều chỉnh thay vì bán lỗ âm thầm nhiều tuần.",
						"Đặt lãi gộp cạnh tốc độ quay vòng sẽ thấy bức tranh đầy đủ: món lãi cao nhưng nằm kệ lâu chiếm vốn, món lãi mỏng nhưng quay nhanh vẫn đóng góp tốt. Quyết định danh mục nên dựa trên cả hai yếu tố, không chỉ nhìn phần trăm lãi.",
						"Xem báo cáo này theo chi nhánh còn giúp phát hiện nơi áp sai giá hoặc khuyến mãi quá tay. Một bảng lãi gộp rõ ràng mỗi tuần thay đổi cách nhập hàng của cả chuỗi theo hướng có lời hơn.",
					],
					en: [
						"Many stores stay busy all day yet end the month with thin profit because nobody knows which items truly earn. Gross margin by item — revenue minus cost of goods sold and promotional discounts — is the number to check before reordering or running a price promotion.",
						"Cost must be calculated consistently, commonly as a weighted average updated at each goods receipt, including inbound costs where applicable. When purchase prices rise while selling prices stay flat, early warnings let owners adjust instead of selling at a quiet loss for weeks.",
						"Placing gross margin beside turnover speed completes the picture: a high-margin item sitting on the shelf ties up capital, while a thin-margin fast mover still contributes well. Assortment decisions should weigh both factors, not margin percentage alone.",
						"Viewing this report by branch also reveals where prices are applied wrongly or promotions run too deep. One clear weekly gross-margin table changes purchasing across the whole chain toward better profit.",
					],
				},
			},
			{
				slug: "ban-le-erp-phan-quyen-nhan-vien-chong-that-thoat",
				title: { vi: "Phân quyền nhân viên bán lẻ: tiện cho ca trực, chặt cho chủ chuỗi", en: "Retail staff permissions: convenient for shifts, tight for owners" },
				excerpt: {
					vi: "Mỗi vai trò chỉ thấy đúng chức năng cần dùng, thao tác nhạy cảm cần duyệt và mọi thay đổi đều có nhật ký giúp giảm thất thoát mà không làm chậm bán hàng.",
					en: "Each role sees only the functions it needs, sensitive actions require approval, and every change is logged — reducing loss without slowing sales.",
				},
				body: {
					vi: [
						"Phân quyền tốt bảo vệ cửa hàng mà không làm nhân viên khó chịu: thu ngân bán hàng và in hóa đơn, trưởng ca duyệt hủy hóa đơn và giảm giá vượt mức, quản lý chi nhánh nhập hàng và kiểm kê, chủ chuỗi xem toàn bộ số liệu. Ai cũng làm nhanh phần việc của mình, không ai chạm được phần việc của người khác.",
						"Các thao tác nhạy cảm như hủy hóa đơn, sửa giá, xuất kho không qua bán hàng nên yêu cầu lý do và có thể cần mã duyệt của cấp trên. Nhật ký thao tác ghi rõ người thực hiện, thời gian và giá trị trước sau, để khi có chênh lệch tiền hàng, việc truy vết diễn ra trong vài phút.",
						"Tài khoản cá nhân cho từng nhân viên là điều kiện tiên quyết: dùng chung một tài khoản thu ngân khiến mọi nhật ký mất ý nghĩa. Khi nhân viên nghỉ việc, khóa tài khoản ngay và lịch sử thao tác của họ vẫn được giữ để đối chiếu.",
						"Định kỳ xem báo cáo hủy hóa đơn, giảm giá và chênh lệch cuối ca theo nhân viên. Mục tiêu không phải rình rập, mà là phát hiện sớm lỗi đào tạo hoặc quy trình chưa rõ để sửa trước khi thành thất thoát lớn.",
					],
					en: [
						"Good permissions protect the store without frustrating staff: cashiers sell and print receipts, shift leads approve voids and over-limit discounts, branch managers receive goods and run stocktakes, and owners see all figures. Everyone works fast within their role and cannot touch anyone else's.",
						"Sensitive actions such as voiding invoices, editing prices or issuing stock without a sale should require a reason and possibly a supervisor approval code. Audit logs record who acted, when, and the before-and-after values, so tracing a cash or stock discrepancy takes minutes.",
						"Individual accounts per employee are a prerequisite: a shared cashier login makes every log meaningless. When someone leaves, disable the account immediately while keeping their action history for reconciliation.",
						"Periodically review void, discount and end-of-shift variance reports by employee. The goal is not surveillance, but catching training gaps or unclear processes early, before they become major losses.",
					],
				},
			},
		],
	},
	"thuong-mai-dien-tu": {
		variant: "catalog",
		heroNote: {
			vi: "Cửa hàng trực tuyến của riêng bạn: catalog rõ ràng, thanh toán và vận chuyển nối sẵn, đơn hàng và tồn kho quản trị một nơi thay vì phụ thuộc một sàn duy nhất.",
			en: "Your own online store: a clear catalog, payment and shipping connected, orders and inventory managed in one place instead of depending on a single marketplace.",
		},
		benefits: [
			{
				title: { vi: "Khách mua lại trực tiếp với bạn, không mất phí sàn cho đơn quen", en: "Repeat customers buy directly from you, with no marketplace fee on familiar orders" },
				body: {
					vi: "Website bán hàng riêng giữ dữ liệu khách, lịch sử mua và kênh chăm sóc thuộc về bạn. Khách cũ quay lại qua tin nhắn, email hay tìm kiếm thương hiệu đều đặt hàng thẳng, biên lợi nhuận giữ lại thay vì chia cho sàn.",
					en: "Your own store keeps customer data, purchase history and care channels under your control. Returning customers arriving via messages, email or brand search order directly, and the margin stays with you instead of being shared with a marketplace.",
				},
			},
			{
				title: { vi: "Catalog, giá và tồn kho đồng bộ, hết cảnh nhận đơn rồi mới biết hết hàng", en: "Catalog, prices and stock stay in sync, no orders taken for out-of-stock items" },
				body: {
					vi: "Sản phẩm, biến thể, giá khuyến mãi và số lượng tồn quản trị một nơi, trang bán hàng tự ẩn hoặc gắn nhãn sắp hết khi tồn thấp. Đơn từ website, tại quầy hay kênh khác cùng trừ một kho, số liệu luôn khớp.",
					en: "Products, variants, promotional prices and stock levels are managed in one place; the storefront hides or flags items when stock runs low. Orders from the website, counter or other channels all draw from one inventory, so figures always match.",
				},
			},
			{
				title: { vi: "Trang sản phẩm thuyết phục hơn trang sàn: ảnh, video và câu chuyện thương hiệu", en: "Product pages that persuade better than marketplace listings: photos, video and brand story" },
				body: {
					vi: "Bạn tự quyết bố cục trang sản phẩm, bảng size, hướng dẫn sử dụng, đánh giá khách hàng và sản phẩm mua kèm. Trải nghiệm nhất quán với thương hiệu giúp khách tin tưởng và tăng giá trị mỗi đơn hàng.",
					en: "You control product-page layout, size charts, usage guides, customer reviews and frequently-bought-together items. A brand-consistent experience builds trust and raises the value of each order.",
				},
			},
		],
		pains: [
			{ vi: "Bán trên sàn thì phí và quảng cáo tăng dần, thuật toán đổi là doanh thu chao đảo, dữ liệu khách không thuộc về mình.", en: "Marketplace fees and advertising keep rising, algorithm changes shake revenue, and customer data does not belong to you." },
			{ vi: "Đơn hàng, vận chuyển và hoàn hàng xử lý tay qua nhiều ứng dụng, sai địa chỉ, chậm giao, khách hủy đơn.", en: "Orders, shipping and returns are handled manually across many apps, causing wrong addresses, slow delivery and cancellations." },
			{ vi: "Không biết sản phẩm nào thật sự có lãi sau phí thanh toán, vận chuyển và hoàn hàng, càng bán càng mỏng biên.", en: "Nobody knows which products are truly profitable after payment fees, shipping and returns, so margins thin as sales grow." },
		],
		solutions: [
			{ vi: "Website bán hàng riêng kết nối thanh toán trực tuyến và đơn vị vận chuyển, đồng thời đồng bộ catalog, đơn và tồn kho với các kênh đang bán.", en: "Your own store connected to online payment and carriers, syncing catalog, orders and inventory with the channels you already sell on." },
			{ vi: "Quy trình đơn hàng khép kín: xác nhận, đóng gói, tạo vận đơn, theo dõi giao hàng, xử lý hoàn và đổi trả ngay trong một màn hình quản trị.", en: "A closed-loop order process: confirmation, packing, waybill creation, delivery tracking, returns and exchanges in one admin screen." },
			{ vi: "Báo cáo lãi theo sản phẩm và kênh bán sau mọi chi phí, giúp quyết định giá, khuyến mãi và quảng cáo dựa trên số thật.", en: "Profit reporting by product and channel after all costs, so pricing, promotion and advertising decisions rest on real numbers." },
		],
		checklist: [
			{ vi: "Catalog sản phẩm, biến thể, thuộc tính và bộ lọc tìm kiếm", en: "Product catalog, variants, attributes and search filters" },
			{ vi: "Giỏ hàng, thanh toán trực tuyến và mã giảm giá, quà tặng", en: "Cart, online payment, discount codes and gifts" },
			{ vi: "Vận chuyển: tính phí, tạo vận đơn, theo dõi và hoàn hàng", en: "Shipping: fee calculation, waybills, tracking and returns" },
			{ vi: "Đồng bộ tồn kho và đơn hàng đa kênh trong một quản trị", en: "Multi-channel inventory and order sync in one admin" },
			{ vi: "Báo cáo doanh thu, lãi theo sản phẩm/kênh và khách mua lại", en: "Revenue, profit by product/channel and repeat-customer reports" },
		],
		tool: "margin",
		toolTitle: { vi: "Tính biên lợi nhuận thật của một đơn hàng online", en: "True margin calculator for an online order" },
		toolNote: {
			vi: "Nhập giá bán, giá vốn, phí thanh toán, phí sàn nếu có, chi phí đóng gói và vận chuyển bạn chịu để xem mỗi đơn lãi bao nhiêu và giá bán tối thiểu cần đạt.",
			en: "Enter selling price, cost, payment fees, marketplace fees if any, packing and the shipping you absorb to see profit per order and the minimum viable price.",
		},
		sideTitle: { vi: "Bán hàng online bền vững: lãi thật, khách quay lại", en: "Sustainable online selling: real profit, returning customers" },
		articles: [
			{
				slug: "thuong-mai-dien-tu-phi-san-van-chuyen-bien-lai",
				title: { vi: "Phí sàn, thanh toán và vận chuyển ăn vào biên lãi như thế nào", en: "How marketplace, payment and shipping fees eat into margin" },
				excerpt: {
					vi: "Cộng đủ mọi khoản phí trên một đơn hàng trước khi định giá giúp bạn tránh cảnh doanh thu tăng mà tiền lãi giảm.",
					en: "Adding up every fee on an order before pricing helps you avoid rising revenue with falling profit.",
				},
				body: {
					vi: [
						"Một đơn hàng có lãi thật khi giá bán trừ hết giá vốn, phí sàn, phí thanh toán, đóng gói, phần vận chuyển bạn hỗ trợ và chi phí hoàn hàng bình quân vẫn còn dương. Nhiều shop chỉ tính giá vốn nên tưởng lãi, đến cuối tháng mới thấy tiền không ở lại.",
						"Hãy lập bảng chi phí theo từng kênh bán vì cùng một sản phẩm, bán trên sàn, trên website riêng và tại quầy có cấu trúc phí khác hẳn nhau. Con số theo kênh cho biết nên đẩy mạnh kênh nào và kênh nào chỉ nên giữ để phủ thương hiệu.",
						"Hoàn hàng là khoản thường bị quên: phí vận chuyển hai chiều và hàng không bán lại được chia bình quân cho mọi đơn sẽ làm biên lãi mỏng đi rõ rệt ở ngành thời trang, giày dép. Giảm hoàn bằng bảng size rõ ràng và ảnh thật thường rẻ hơn giảm giá thêm.",
						"Khi đã rõ biên lãi từng sản phẩm, quyết định khuyến mãi và quảng cáo trở nên tỉnh táo: chỉ giảm giá ở mức biên cho phép và đặt ngân sách quảng cáo theo lãi mỗi đơn, không theo doanh thu.",
					],
					en: [
						"An order is truly profitable when the selling price minus cost, marketplace fees, payment fees, packing, the shipping you subsidise and average return costs is still positive. Many shops count only product cost, imagine a profit, and discover at month-end that the money did not stay.",
						"Build the cost table per sales channel, because the same product sold on a marketplace, your own website and at the counter carries entirely different fee structures. Per-channel numbers show which channel to push and which to keep only for brand presence.",
						"Returns are the commonly forgotten item: two-way shipping and unsellable returned goods averaged across all orders noticeably thin margins in fashion and footwear. Reducing returns with clear size charts and real photos is usually cheaper than deeper discounts.",
						"Once margin per product is clear, promotion and advertising decisions become sober: discount only within what margin allows, and set ad budgets by profit per order, not by revenue.",
					],
				},
			},
			{
				slug: "thuong-mai-dien-tu-quan-ly-don-hoan-hang",
				title: { vi: "Quản lý đơn và hoàn hàng khép kín để khách không phải chờ đợi", en: "Closed-loop order and returns management so customers never wait in the dark" },
				excerpt: {
					vi: "Trạng thái đơn rõ ràng, vận đơn tạo tự động và quy trình hoàn tiền minh bạch biến trải nghiệm sau mua thành lý do khách quay lại.",
					en: "Clear order statuses, automatic waybills and transparent refunds turn the post-purchase experience into a reason to return.",
				},
				body: {
					vi: [
						"Khách hàng tha thứ cho giao chậm nếu được thông báo rõ, nhưng rất khó tha thứ cho sự im lặng. Mỗi đơn cần trạng thái dễ hiểu — đã xác nhận, đang đóng gói, đã bàn giao vận chuyển, đang giao, đã giao — và thông báo tự động khi trạng thái thay đổi.",
						"Ở phía vận hành, tạo vận đơn hàng loạt, in nhãn và đối soát tiền thu hộ theo từng đơn giúp đội kho xử lý giờ cao điểm mà không sai địa chỉ hay nhầm sản phẩm. Quét mã khi đóng gói là cách rẻ để chặn lỗi trước khi hàng rời kho.",
						"Hoàn và đổi trả cần quy trình công khai ngay trên trang sản phẩm: điều kiện, thời hạn, ai chịu phí vận chuyển và thời gian hoàn tiền. Khi khách tự tạo yêu cầu hoàn trong tài khoản và theo dõi được tiến trình, đội chăm sóc giảm hẳn tin nhắn hỏi thăm.",
						"Dữ liệu hoàn hàng phân tích theo sản phẩm và lý do sẽ chỉ ra lỗi mô tả, size hay chất lượng cần sửa. Mỗi lý do hoàn được xử lý tận gốc là một khoản chi phí biến mất khỏi mọi đơn tương lai.",
					],
					en: [
						"Customers forgive slow delivery when informed clearly, but rarely forgive silence. Every order needs understandable statuses — confirmed, packing, handed to carrier, out for delivery, delivered — with automatic notifications when status changes.",
						"On the operations side, bulk waybill creation, label printing and cash-on-delivery reconciliation per order help warehouse teams handle peak hours without wrong addresses or mixed-up items. Scanning at packing is a cheap way to stop errors before goods leave.",
						"Returns and exchanges need a public process right on the product page: conditions, time limits, who pays return shipping and refund timing. When customers create return requests in their account and track progress, support messages drop sharply.",
						"Return data analysed by product and reason points to description, sizing or quality issues to fix. Every return reason solved at the root is a cost removed from all future orders.",
					],
				},
			},
			{
				slug: "thuong-mai-dien-tu-anh-mo-ta-san-pham-chuyen-doi",
				title: { vi: "Ảnh và mô tả sản phẩm: đầu tư một lần, bán hàng nhiều năm", en: "Product photos and descriptions: invest once, sell for years" },
				excerpt: {
					vi: "Ảnh rõ, mô tả trả lời đúng băn khoăn và thông tin size, chất liệu đầy đủ giúp khách quyết định nhanh và giảm hoàn hàng.",
					en: "Clear photos, descriptions answering real hesitations, and complete size and material information help customers decide fast and return less.",
				},
				body: {
					vi: [
						"Trang sản phẩm là nhân viên bán hàng làm việc không nghỉ: ảnh cho khách thấy sản phẩm, mô tả trả lời những câu hỏi họ sắp nhắn hỏi. Đầu tư chụp ảnh tử tế một lần — nền sạch, đủ góc, có ảnh chi tiết và ảnh sử dụng thật — rẻ hơn nhiều so với chi phí quảng cáo để bù cho trang sản phẩm yếu.",
						"Mô tả hiệu quả bắt đầu bằng lợi ích và tình huống sử dụng, sau đó mới đến thông số. Kích thước, chất liệu, hướng dẫn bảo quản và đối tượng phù hợp nên trình bày dạng bảng dễ quét mắt, vì phần lớn khách đọc trên điện thoại và quyết định trong vài chục giây.",
						"Đánh giá và hình ảnh từ khách đã mua là bằng chứng thuyết phục nhất, hãy mời khách đánh giá sau khi nhận hàng và hiển thị cả đánh giá chưa hoàn hảo kèm phản hồi xử lý. Sự trung thực đó xây niềm tin bền hơn mọi lời quảng cáo.",
						"Cuối cùng, giữ ảnh nhẹ để trang tải nhanh và đặt tên file, văn bản thay thế có nghĩa để tìm kiếm hiểu nội dung. Tốc độ và khả năng được tìm thấy quyết định bao nhiêu khách nhìn thấy công sức đầu tư của bạn.",
					],
					en: [
						"The product page is a salesperson who never rests: photos show the product, and the description answers the questions customers are about to message you. Investing once in proper photography — clean background, enough angles, detail shots and real-use photos — is far cheaper than advertising spend compensating for a weak product page.",
						"Effective descriptions start with benefits and use cases, then specifications. Dimensions, materials, care instructions and who it suits belong in an easy-to-scan table, because most customers read on phones and decide within tens of seconds.",
						"Reviews and photos from verified buyers are the most persuasive proof; invite reviews after delivery and show imperfect ones with your response. That honesty builds more durable trust than any advertising claim.",
						"Finally, keep images light for fast loading and give files and alt text meaningful names so search understands the content. Speed and findability decide how many customers ever see the work you invested in.",
					],
				},
			},
		],
	},
};
