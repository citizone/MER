/**
 * Shipped industry/guides/policies/pricing/projects/module-article
 * copy seed for the mer-platform "site-copy" items (vi + en):
 * exactly the bilingual text the web modules render at seed time,
 * projected per locale (Localized { vi, en } leaves become the
 * locale string; localized string lists become string lists).
 * Plain strings that are identifiers or artwork (slug, href,
 * image, date, id, tech names, prices as numbers) and numbers stay
 * in code and are NOT in these trees — the web merge only ever
 * overrides text leaves that exist in the built-in structures,
 * fail-closed per field. Module/route counts stay
 * {{moduleCount}} / {{routeCount}} tokens resolved at render time.
 * Regenerate from the web modules when the shipped copy changes;
 * seedDefaults never overwrites an admin-edited item.
 */
export const SITE_COPY_INDUSTRY_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"hubs": {
				"bat-dong-san": {
					"heroNote": "Từ giỏ hàng dự án, đất nền đến nhà phố cho thuê: khách lọc theo khu vực, giá và pháp lý rõ ràng, đội sale nhận lead kèm đúng căn đang quan tâm.",
					"benefits": [
						{
							"title": "Khách tự lọc đúng căn, sale đỡ mất buổi dẫn xem sai nhu cầu",
							"body": "Lọc theo quận/huyện, khoảng giá, diện tích, số phòng, hướng và tình trạng pháp lý ngay trên trang dự án. Khách gửi yêu cầu khi đã xem mặt bằng, hình thật và vị trí, nên cuộc gọi đầu tiên đi thẳng vào nhu cầu thật thay vì hỏi lại từ đầu."
						},
						{
							"title": "Giỏ hàng một nguồn sự thật, hết cảnh hai sale chào một căn đã cọc",
							"body": "Mỗi căn, lô đất hay mặt bằng có trạng thái còn hàng, giữ chỗ, đã cọc, đã bán cập nhật trong admin và hiện đồng bộ ngoài website. Khi căn đổi trạng thái, trang tin tự đổi theo, đội sale không phải nhắn hỏi nhau trong nhóm chat."
						},
						{
							"title": "Trang dự án đủ tin cậy để khách để lại số điện thoại",
							"body": "Thông tin pháp lý, tiến độ, tiện ích, mặt bằng từng loại căn và bảng giá tham khảo trình bày mạch lạc, kèm công cụ tính vay và thuế phí. Khách hiểu mình sắp trả bao nhiêu trước khi gặp sale, tỷ lệ hẹn xem nhà vì thế chất lượng hơn."
						}
					],
					"pains": [
						"Tin đăng nằm rải rác trên nhiều kênh, giá và trạng thái mỗi nơi một kiểu, khách gọi hỏi căn đã bán từ lâu.",
						"Lead về qua tin nhắn và cuộc gọi không gắn với căn cụ thể, sale không biết khách quan tâm dự án nào, dễ thất lạc khi nhân viên nghỉ.",
						"Hồ sơ pháp lý, mặt bằng và bảng giá gửi tay từng khách, sửa một chỗ là phải gửi lại khắp nơi, khách mất niềm tin vì thông tin không nhất quán."
					],
					"solutions": [
						"Hệ thống quản lý giỏ hàng tập trung theo dự án, khu, block và từng căn; website, trang tin và admin dùng chung một dữ liệu trạng thái và giá.",
						"Mỗi form liên hệ, nút gọi và lịch hẹn xem nhà đều ghi kèm mã căn, nguồn truy cập và nhân viên phụ trách vào CRM, có nhắc việc chăm sóc tiếp theo.",
						"Thư viện tài liệu dự án có phiên bản: pháp lý, mặt bằng, bảng giá cập nhật một lần trong admin, mọi trang dự án và file gửi khách tự lấy bản mới nhất."
					],
					"checklist": [
						"Giỏ hàng theo dự án/block/căn với trạng thái còn hàng – giữ chỗ – đã cọc – đã bán",
						"Lọc và tìm kiếm theo khu vực, giá, diện tích, pháp lý, không dấu cũng ra kết quả",
						"Trang dự án có mặt bằng, tiến độ, tiện ích, vị trí bản đồ và tài liệu pháp lý",
						"CRM lead gắn mã căn, phân sale theo khu vực và nhắc lịch hẹn xem nhà",
						"Công cụ tính vay, thuế và phí sang tên ngay trên trang tin"
					],
					"toolTitle": "Tính nhanh khoản vay và thuế phí sang tên",
					"toolNote": "Nhập giá căn, tỷ lệ vay, lãi suất và thời hạn để xem tiền trả hằng tháng, đồng thời ước tính thuế thu nhập cá nhân 2% và lệ phí trước bạ 0,5% khi sang tên. Số liệu tham khảo để khách chuẩn bị dòng tiền, không thay báo giá của ngân hàng hay thông báo của cơ quan thuế.",
					"sideTitle": "Pháp lý & thuế nhà đất: đọc trước khi xuống tiền",
					"articles": [
						{
							"title": "Luật Kinh doanh bất động sản 2023: điều kiện kinh doanh và hành nghề môi giới",
							"excerpt": "Hiểu đúng điều kiện thành lập doanh nghiệp, công khai thông tin dự án và chứng chỉ môi giới giúp sàn giao dịch vận hành minh bạch, khách yên tâm ký gửi và mua bán.",
							"body": [
								"Điểm được lợi nhất cho doanh nghiệp và khách hàng là tính minh bạch: Luật Kinh doanh bất động sản số 29/2023/QH15 (ban hành ngày 28/11/2023, hiệu lực được điều chỉnh sớm từ 01/8/2024 theo Luật sửa đổi số 43/2024/QH15) yêu cầu công khai thông tin về bất động sản, dự án đưa vào kinh doanh như một điều kiện bắt buộc. Khi thông tin dự án, pháp lý và điều kiện giao dịch được công khai rõ ràng, khách kiểm chứng được trước khi đặt cọc và doanh nghiệp giảm tranh chấp về sau.",
								"Về điều kiện kinh doanh, tổ chức, cá nhân kinh doanh bất động sản về nguyên tắc phải thành lập doanh nghiệp theo pháp luật doanh nghiệp; cá nhân kinh doanh quy mô nhỏ thuộc trường hợp ngoại lệ thì phải kê khai, nộp thuế theo quy định. Doanh nghiệp kinh doanh qua dự án còn phải bảo đảm tỷ lệ vốn chủ sở hữu so với tổng vốn đầu tư theo quy mô sử dụng đất của dự án, và bố trí đủ vốn khi làm nhiều dự án cùng lúc.",
								"Với nghề môi giới, doanh nghiệp kinh doanh dịch vụ môi giới phải có quy chế hoạt động, cơ sở vật chất kỹ thuật đáp ứng yêu cầu, tối thiểu một cá nhân có chứng chỉ môi giới, và gửi thông tin doanh nghiệp tới cơ quan quản lý cấp tỉnh để đăng tải trên hệ thống thông tin nhà ở và thị trường bất động sản trước khi hoạt động. Cá nhân hành nghề phải có chứng chỉ hành nghề và hành nghề trong một doanh nghiệp sàn giao dịch hoặc doanh nghiệp môi giới, không hành nghề độc lập như trước.",
								"Áp vào vận hành hằng ngày, sàn nên hiển thị trên website thông tin doanh nghiệp, chứng chỉ của đội môi giới và hồ sơ pháp lý từng dự án theo đúng tinh thần công khai của luật. Bài viết này chỉ tóm tắt tham khảo từ văn bản công khai, không thay tư vấn pháp lý cho từng giao dịch cụ thể; trước khi ký hợp đồng, hãy đối chiếu văn bản gốc và hỏi cơ quan quản lý hoặc luật sư."
							]
						},
						{
							"title": "Luật Đất đai 2024: khi nào quyền sử dụng đất đủ điều kiện chuyển nhượng?",
							"excerpt": "Kiểm tra đủ năm điều kiện cốt lõi trước khi đặt cọc giúp người mua tránh giao dịch vô hiệu và người bán sang tên suôn sẻ ngay lần đầu.",
							"body": [
								"Lợi ích thực tế của việc nắm điều kiện chuyển nhượng là tránh mất cọc và mất thời gian: Luật Đất đai số 31/2024/QH15 (hiệu lực từ 01/8/2024) quy định tại Điều 45 các điều kiện chung để người sử dụng đất thực hiện quyền chuyển nhượng, tặng cho, cho thuê, thế chấp hay góp vốn bằng quyền sử dụng đất. Đủ điều kiện ngay từ đầu thì hồ sơ sang tên đi một mạch, không bị trả lại bổ sung nhiều lần.",
								"Năm điều kiện cốt lõi gồm: có Giấy chứng nhận quyền sử dụng đất (hoặc giấy chứng nhận tương ứng) trừ một số trường hợp luật định như thừa kế; đất không có tranh chấp hoặc tranh chấp đã được giải quyết bằng quyết định, bản án có hiệu lực; quyền sử dụng đất không bị kê biên hay áp dụng biện pháp bảo đảm thi hành án; còn trong thời hạn sử dụng đất; và không bị áp dụng biện pháp khẩn cấp tạm thời. Thiếu một điều kiện, giao dịch có thể không được công nhận.",
								"Ngoài điều kiện chung, từng loại đất và từng chủ thể còn có điều kiện riêng: đất nông nghiệp, đất thuê trả tiền hằng năm hay chuyển nhượng đất đã có hạ tầng trong dự án đều có thêm yêu cầu theo Luật Đất đai, Luật Kinh doanh bất động sản và Luật Nhà ở. Người nhận chuyển nhượng cũng có thể bị giới hạn theo loại đất hoặc tư cách chủ thể, nên cần kiểm tra cả hai phía mua và bán.",
								"Khi đăng tin trên website, sàn nên ghi rõ tình trạng giấy chứng nhận và các yếu tố pháp lý đã kiểm tra để khách sàng lọc từ xa. Bài viết chỉ là tóm tắt tham khảo, không thay tư vấn pháp lý; với thửa đất cụ thể, hãy kiểm tra hồ sơ tại cơ quan đăng ký đất đai nơi có đất trước khi đặt cọc."
							]
						},
						{
							"title": "Thuế và phí khi chuyển nhượng nhà đất: 2% thuế TNCN, 0,5% lệ phí trước bạ",
							"excerpt": "Biết trước ai nộp khoản nào và tính trên giá nào giúp hai bên thỏa thuận giá chốt minh bạch, không phát sinh tranh cãi lúc ra công chứng.",
							"body": [
								"Chuẩn bị trước thuế phí là cách đơn giản để giao dịch không bị khựng ở bước cuối: khi cá nhân chuyển nhượng bất động sản, thuế thu nhập cá nhân (TNCN) bằng 2% giá chuyển nhượng, về nguyên tắc do bên bán nộp, trừ trường hợp hợp đồng thỏa thuận bên mua nộp thay hoặc thuộc diện được miễn. Giá chuyển nhượng là giá ghi trên hợp đồng, nhưng nếu ghi thấp hơn bảng giá đất do UBND cấp tỉnh ban hành thì cơ quan thuế tính theo bảng giá.",
								"Người mua khi đăng ký quyền sở hữu, sử dụng phải nộp lệ phí trước bạ nhà, đất ở mức 0,5% giá tính lệ phí trước bạ theo Nghị định 10/2022/NĐ-CP. Giá tính lệ phí dựa trên bảng giá đất và giá nhà do địa phương ban hành, và nếu giá trong hợp đồng cao hơn thì tính theo giá hợp đồng theo quy định sửa đổi hiện hành. Ngoài hai khoản này còn có phí công chứng, phí thẩm định hồ sơ và lệ phí cấp giấy chứng nhận theo biểu phí từng địa phương.",
								"Một số trường hợp được miễn thuế TNCN khi đáp ứng đủ điều kiện, điển hình là chuyển nhượng giữa người thân trong gia đình theo quan hệ luật định, hoặc cá nhân chuyển nhượng nhà ở, đất ở duy nhất tại Việt Nam. Điều kiện miễn khá chặt và người nộp thuế phải tự kê khai, chịu trách nhiệm về điều kiện của mình, vì vậy đừng mặc định mình thuộc diện miễn khi chưa kiểm tra kỹ.",
								"Trên website, công cụ tính thuế phí cạnh mỗi tin đăng giúp khách ước lượng tổng tiền cần chuẩn bị và giúp sale tư vấn nhất quán. Bài viết chỉ tóm tắt tham khảo từ văn bản công khai, không thay tư vấn thuế hay pháp lý; số thuế chính thức do cơ quan thuế xác định trên hồ sơ cụ thể tại thời điểm sang tên."
							]
						}
					]
				},
				"dang-tin-rao-vat": {
					"heroNote": "Sàn rao vặt nơi người đăng tự lên tin trong vài phút, người mua lọc đúng món cần tìm theo khu vực và giá, còn bạn thu phí gói tin và đẩy tin tự động.",
					"benefits": [
						{
							"title": "Người đăng tự phục vụ, đội vận hành không phải nhập tin hộ",
							"body": "Form đăng tin theo từng danh mục: xe có năm sản xuất và số km, nhà đất có diện tích và pháp lý, việc làm có mức lương và địa điểm. Người đăng điền đúng trường, tin lên sóng sau kiểm duyệt, nhân viên chỉ xử lý tin bị gắn cờ thay vì gõ lại từng tin."
						},
						{
							"title": "Doanh thu gói tin và đẩy tin chạy tự động, không cần nhắc gia hạn tay",
							"body": "Gói tin thường, tin VIP, đẩy tin lên đầu danh mục và làm mới tin đều có giá, thời hạn và thanh toán trực tuyến. Hệ thống tự hết hạn, tự nhắc gia hạn và tự hạ vị trí khi hết gói, bạn chỉ xem báo cáo doanh thu theo danh mục."
						},
						{
							"title": "Người mua tìm thấy món cần mua nhanh hơn, quay lại sàn thường xuyên hơn",
							"body": "Tìm kiếm không dấu, lọc theo khu vực, khoảng giá và thuộc tính riêng từng danh mục, kèm tin tương tự và lưu tin yêu thích. Trải nghiệm tìm nhanh là lý do người mua chọn sàn của bạn thay vì lướt nhóm mạng xã hội không có bộ lọc."
						}
					],
					"pains": [
						"Tin rác, tin trùng và tin lừa đảo làm người mua mất niềm tin, kiểm duyệt tay từng tin thì không kịp khi lượng tin tăng.",
						"Thu phí đăng tin bằng chuyển khoản và ghi sổ tay, đối soát cuối tháng mất nhiều giờ, tin hết hạn vẫn nằm trên trang.",
						"Danh mục mỗi ngành một kiểu thuộc tính, dùng form chung chung khiến tin thiếu thông tin, người mua phải hỏi lại và bỏ đi."
					],
					"solutions": [
						"Kiểm duyệt nhiều lớp: lọc từ khóa cấm, phát hiện tin trùng theo số điện thoại và nội dung, giới hạn số tin mỗi tài khoản, hàng đợi duyệt ưu tiên tin bị báo cáo.",
						"Ví người đăng, gói tin và thanh toán trực tuyến tích hợp sẵn; mọi giao dịch có hóa đơn, lịch sử và báo cáo doanh thu theo ngày, danh mục, gói.",
						"Thuộc tính danh mục cấu hình trong admin không cần sửa code: thêm trường, bộ lọc và nhãn hiển thị cho từng ngành hàng khi mở danh mục mới."
					],
					"checklist": [
						"Đăng tin theo danh mục với thuộc tính và bộ lọc riêng từng ngành",
						"Kiểm duyệt tự động chống tin rác, tin trùng và tài khoản đăng ồ ạt",
						"Gói tin, tin VIP, đẩy tin, làm mới tin kèm thanh toán trực tuyến",
						"Tìm kiếm không dấu, lọc khu vực/giá và lưu tin, lưu tìm kiếm",
						"Báo cáo doanh thu, lượng tin và tỷ lệ tin bị gỡ theo danh mục"
					],
					"toolTitle": "Tính biên lợi nhuận gói tin và đẩy tin",
					"toolNote": "Nhập giá bán gói tin, chi phí cổng thanh toán, chi phí kiểm duyệt và hỗ trợ bình quân mỗi tin để xem mỗi gói lãi bao nhiêu và cần bán bao nhiêu gói để hòa vốn vận hành sàn.",
					"sideTitle": "Vận hành sàn rao vặt: tin sạch, doanh thu đều",
					"articles": [
						{
							"title": "Viết tiêu đề tin rao vặt để người mua tìm thấy ngay lần gõ đầu tiên",
							"excerpt": "Tiêu đề chứa đúng từ khóa người mua gõ — món hàng, tình trạng, khu vực — giúp tin được bấm nhiều hơn mà không cần mua gói đẩy tin.",
							"body": [
								"Một tiêu đề tốt trả lời ba câu hỏi trong một dòng: bán cái gì, tình trạng ra sao, ở đâu. Người mua gõ tìm kiếm theo thói quen đó, nên tin có đủ ba yếu tố sẽ khớp truy vấn và được bấm trước những tin chỉ ghi chung chung như cần bán gấp hay giá rẻ bất ngờ.",
								"Hãy đặt từ khóa quan trọng nhất lên đầu tiêu đề vì kết quả tìm kiếm và trang danh mục thường cắt ngắn phần cuối. Với xe cộ là hãng, dòng xe và năm sản xuất; với nhà đất là loại hình, diện tích và khu vực; với đồ điện tử là tên máy, dung lượng và tình trạng bảo hành.",
								"Tránh nhồi ký tự đặc biệt, viết hoa toàn bộ hay lặp từ khóa nhiều lần: người mua thấy thiếu tin cậy, còn hệ thống kiểm duyệt dễ gắn cờ tin rác. Một tiêu đề sạch, đúng chính tả và có giá rõ ràng trong phần giá sẽ giữ chân người xem lâu hơn.",
								"Chủ sàn có thể hỗ trợ người đăng bằng gợi ý tiêu đề tự động từ thuộc tính đã điền và cảnh báo khi tiêu đề quá ngắn. Khi chất lượng tin đồng đều, tỷ lệ người mua liên hệ tăng và người đăng sẵn lòng trả phí cho các gói tin nổi bật hơn."
							]
						},
						{
							"title": "Kiểm duyệt tin rao vặt: chặn tin rác mà không làm chậm người đăng thật",
							"excerpt": "Kết hợp lọc tự động, giới hạn tần suất và hàng đợi duyệt theo mức rủi ro giúp sàn giữ tin sạch mà người đăng uy tín vẫn lên tin ngay.",
							"body": [
								"Tin sạch là tài sản lớn nhất của sàn rao vặt: người mua quay lại vì tin thật, người đăng trả phí vì có người mua thật. Kiểm duyệt tốt vì thế không phải duyệt tay mọi tin, mà là phân tầng rủi ro để máy xử lý phần lớn và con người chỉ xem những tin đáng ngờ.",
								"Lớp đầu tiên là quy tắc tự động: từ khóa cấm, số điện thoại và tài khoản từng bị khóa, nội dung trùng lặp với tin đang chạy, giá bất thường so với mặt bằng danh mục. Tin qua được các lớp này và thuộc tài khoản có lịch sử tốt sẽ lên sóng ngay, không chờ duyệt.",
								"Lớp thứ hai là giới hạn tần suất và xác thực: tài khoản mới bị giới hạn số tin mỗi ngày, đăng tin giá trị cao cần xác thực số điện thoại, và nút báo cáo của người mua đưa tin vào hàng đợi ưu tiên. Khi một tin bị gỡ, hệ thống ghi lý do để người đăng sửa thay vì đăng lại y nguyên.",
								"Cuối cùng, hãy đo tỷ lệ tin bị gỡ, thời gian duyệt trung bình và số báo cáo theo danh mục. Số liệu này cho biết danh mục nào đang bị lợi dụng để siết quy tắc đúng chỗ, thay vì siết toàn sàn làm chậm cả người đăng tử tế."
							]
						},
						{
							"title": "Định giá gói tin và đẩy tin sao cho người đăng thấy đáng tiền",
							"excerpt": "Gói tin bán chạy khi người đăng nhìn thấy chênh lệch lượt xem và cuộc gọi; định giá theo kết quả hiển thị thay vì theo cảm tính.",
							"body": [
								"Người đăng trả tiền cho một thứ duy nhất: được người mua nhìn thấy và liên hệ nhiều hơn. Vì vậy mỗi gói tin cần gắn với lợi ích đo được — vị trí hiển thị, thời gian nổi bật, số lần làm mới — và trang quản lý tin nên cho họ xem lượt xem, lượt lưu và lượt bấm gọi của từng tin.",
								"Cấu trúc giá dễ hiểu thường gồm tin thường miễn phí hoặc giá thấp để giữ lượng tin, một gói nổi bật cho người bán lẻ và gói theo tháng cho cửa hàng đăng nhiều tin. Chênh lệch giữa các gói phải rõ: nếu gói trả phí không khác biệt nhìn thấy được, người đăng sẽ không gia hạn.",
								"Khi tính giá, hãy cộng đủ chi phí thật: phí cổng thanh toán, chi phí kiểm duyệt và hỗ trợ bình quân mỗi tin, chi phí máy chủ cho ảnh và tìm kiếm. Giá bán cần chừa biên để chạy khuyến mãi theo mùa mà không lỗ, đồng thời thử nghiệm mức giá theo danh mục vì tin nhà đất và tin đồ cũ chịu giá rất khác nhau.",
								"Nhắc gia hạn đúng lúc cũng quan trọng như giá: thông báo khi tin sắp hết nổi bật kèm số lượt xem đã đạt được biến việc gia hạn thành quyết định dễ dàng. Doanh thu đều đến từ người đăng quay lại, không phải từ việc ép giá một lần."
							]
						}
					]
				},
				"tin-tuc-noi-dung": {
					"heroNote": "Tòa soạn số cho trang tin, blog doanh nghiệp và kênh nội dung chuyên ngành: phóng viên viết, biên tập duyệt, bài lên đúng giờ và độc giả đọc tiếp bài liên quan.",
					"benefits": [
						{
							"title": "Bài lên sóng đúng lịch, không phụ thuộc một người giữ mật khẩu",
							"body": "Quy trình soạn, duyệt, hẹn giờ và xuất bản tách vai rõ ràng: cộng tác viên gửi bài, biên tập sửa và duyệt, hệ thống tự đăng đúng giờ vàng. Tòa soạn vận hành đều cả cuối tuần mà không cần ai trực đăng tay từng bài."
						},
						{
							"title": "Độc giả đọc tiếp bài liên quan thay vì rời trang sau một bài",
							"body": "Bài liên quan cùng chuyên mục được chèn xen kẽ trong nội dung và cuối bài, kèm thẻ, tác giả và chuỗi bài theo chủ đề. Mỗi bài viết tốt trở thành cửa ngõ dẫn độc giả đi sâu vào kho nội dung bạn đã đầu tư."
						},
						{
							"title": "Nội dung chuẩn SEO từ lúc viết, không phải sửa lại sau khi đăng",
							"body": "Tiêu đề, mô tả, đường dẫn, ảnh đại diện và dữ liệu cấu trúc được kiểm tra ngay trong màn hình soạn bài. Biên tập viên thấy cảnh báo thiếu mô tả hay ảnh quá nặng trước khi bấm xuất bản, trang tin giữ tốc độ và thứ hạng ổn định."
						}
					],
					"pains": [
						"Bài viết gửi qua email và file rời, biên tập không biết bài nào đang chờ duyệt, bài nào đã đăng, dễ trùng đề tài.",
						"Ảnh, video và file đính kèm nằm rải rác, bài cũ mất ảnh, trang tải chậm vì ảnh gốc quá nặng.",
						"Không đo được bài nào giữ chân độc giả, chuyên mục nào đáng đầu tư, quyết định nội dung dựa trên cảm tính."
					],
					"solutions": [
						"Hàng đợi biên tập theo trạng thái nháp, chờ duyệt, đã duyệt, hẹn giờ, đã đăng; phân quyền tác giả, biên tập, quản trị và lưu lịch sử sửa bài.",
						"Thư viện media tập trung tự nén ảnh, tạo kích thước hiển thị và gắn bản quyền, nguồn ảnh; bài viết chèn media từ thư viện nên không thất lạc.",
						"Thống kê lượt đọc, thời gian đọc, nguồn truy cập và bài đọc tiếp theo theo chuyên mục, tác giả và thẻ để lên kế hoạch đề tài có căn cứ."
					],
					"checklist": [
						"Quy trình soạn – duyệt – hẹn giờ – xuất bản với phân quyền tòa soạn",
						"Chuyên mục, thẻ, tác giả, chuỗi bài và bài liên quan tự động",
						"Thư viện ảnh/video tập trung, tự nén và ghi nguồn, bản quyền",
						"Kiểm tra SEO trong màn hình soạn: tiêu đề, mô tả, ảnh, dữ liệu cấu trúc",
						"Thống kê độc giả theo bài, chuyên mục và nguồn truy cập"
					],
					"toolTitle": "Tính biên lợi nhuận một bài viết nội dung",
					"toolNote": "Nhập chi phí nhuận bút, biên tập, ảnh và doanh thu quảng cáo hoặc chuyển đổi bình quân mỗi bài để xem chuyên mục nào đang nuôi tòa soạn và chuyên mục nào cần đổi cách làm.",
					"sideTitle": "Làm nội dung có hệ thống: từ đề tài đến doanh thu",
					"articles": [
						{
							"title": "Quy trình biên tập nhiều bước giúp trang tin ra bài đều mà không lỗi",
							"excerpt": "Tách vai soạn, duyệt và xuất bản cùng hàng đợi trạng thái rõ ràng giúp tòa soạn nhỏ vẫn ra bài đúng giờ và ít đính chính.",
							"body": [
								"Lợi ích lớn nhất của quy trình biên tập rõ ràng là sự đều đặn: độc giả và công cụ tìm kiếm đều thưởng cho trang tin ra bài đúng nhịp. Khi mỗi bài có trạng thái nháp, chờ duyệt, đã duyệt, hẹn giờ, đã đăng, cả tòa soạn nhìn một màn hình là biết hôm nay còn thiếu bài nào.",
								"Phân vai giúp chất lượng tăng mà không chậm lại: cộng tác viên chỉ thấy bài của mình, biên tập viên sửa và duyệt, người phụ trách xuất bản quyết định giờ đăng và vị trí nổi bật. Lịch sử sửa bài lưu lại từng phiên bản, khi cần đính chính bạn biết chính xác ai sửa gì, lúc nào.",
								"Checklist trước xuất bản nên nằm ngay trong màn hình soạn: tiêu đề, mô tả, ảnh đại diện có nguồn, thẻ và chuyên mục, liên kết nội bộ tới bài liên quan. Hệ thống cảnh báo thiếu sót thay vì để biên tập viên nhớ bằng trí nhớ, nhất là khi đăng bài gấp.",
								"Cuối cùng, hãy xem lại số liệu mỗi tuần: bài đăng đúng giờ vàng có lượt đọc khác thế nào, chuyên mục nào hay bị trả lại sửa. Quy trình tốt là quy trình được đo và chỉnh, không phải văn bản treo tường."
							]
						},
						{
							"title": "SEO cho trang tin: chuyên mục, thẻ và bài liên quan làm việc cùng nhau",
							"excerpt": "Cấu trúc chuyên mục gọn, thẻ có kỷ luật và liên kết nội bộ có chủ đích giúp mỗi bài mới kéo theo cả kho bài cũ lên hạng.",
							"body": [
								"Trang tin thắng tìm kiếm bằng cấu trúc chứ không chỉ bằng từng bài lẻ. Chuyên mục phản ánh đúng nhu cầu độc giả, mỗi bài thuộc một chuyên mục chính, và trang chuyên mục có mô tả, bài nổi bật cùng danh sách bài mới giúp công cụ tìm kiếm hiểu trang của bạn mạnh về chủ đề nào.",
								"Thẻ nên dùng có kỷ luật: một bộ thẻ chuẩn cho nhân vật, địa danh và chủ đề lặp lại, tránh tạo thẻ mới cho mỗi bài khiến hàng nghìn trang thẻ mỏng ra đời. Thẻ tốt là trang đích thật sự hữu ích cho độc giả muốn đọc sâu một chủ đề.",
								"Bài liên quan chèn xen kẽ trong nội dung là liên kết nội bộ giá trị nhất vì nằm đúng ngữ cảnh độc giả đang đọc. Hãy liên kết tới bài cùng chuyên mục giải thích sâu hơn hoặc cập nhật mới hơn, với chữ neo mô tả rõ nội dung đích thay vì bấm vào đây.",
								"Định kỳ rà soát bài cũ có lượt đọc tốt: cập nhật số liệu, bổ sung liên kết tới bài mới và sửa mô tả. Kho nội dung được chăm sóc như vậy tăng trưởng bền hơn nhiều so với việc chỉ chạy theo bài mới mỗi ngày."
							]
						},
						{
							"title": "Đo lường độc giả để biết chuyên mục nào đáng đầu tư thêm",
							"excerpt": "Lượt đọc, thời gian đọc và bài đọc tiếp theo cho biết nội dung nào giữ chân độc giả, từ đó phân bổ nhuận bút và vị trí quảng cáo hợp lý.",
							"body": [
								"Số liệu độc giả biến quyết định nội dung từ cảm tính thành đầu tư có căn cứ. Lượt đọc cho biết sức hút của tiêu đề, thời gian đọc cho biết bài có giữ được người đọc hay không, và tỷ lệ đọc tiếp bài thứ hai cho biết cấu trúc liên kết nội bộ có hiệu quả.",
								"Hãy xem số liệu theo chuyên mục và tác giả thay vì chỉ nhìn từng bài: một chuyên mục ít bài nhưng độc giả đọc lâu và quay lại đều đặn có thể đáng giá hơn chuyên mục nhiều bài đọc lướt. Nguồn truy cập cũng quan trọng, vì độc giả từ tìm kiếm và độc giả trung thành cần cách viết khác nhau.",
								"Gắn chi phí vào bức tranh: nhuận bút, biên tập và ảnh cho mỗi bài đặt cạnh doanh thu quảng cáo, tài trợ hoặc chuyển đổi mà chuyên mục mang lại. Khi biết biên lợi nhuận từng chuyên mục, bạn mạnh dạn tăng bài ở nơi hiệu quả và đổi định dạng ở nơi chưa hiệu quả.",
								"Chia sẻ bảng số liệu gọn nhẹ với đội viết mỗi tuần, kèm một hai bài học cụ thể. Khi phóng viên thấy bài của mình giữ chân độc giả ra sao, chất lượng đề tài và cách viết tự cải thiện mà không cần nhắc nhở nhiều."
							]
						}
					]
				},
				"nen-tang-tuy-bien": {
					"heroNote": "Nền tảng code tay theo đúng quy trình riêng của doanh nghiệp: bắt đầu từ lõi bắt buộc, thêm module theo ngành và quy mô, lớn lên không phải xây lại từ đầu.",
					"benefits": [
						{
							"title": "Hệ thống khớp quy trình thật, nhân viên không phải uốn mình theo phần mềm",
							"body": "Màn hình, trường dữ liệu và bước duyệt được thiết kế theo cách doanh nghiệp bạn đang vận hành, từ báo giá, đơn hàng đến chăm sóc sau bán. Nhân viên học nhanh vì hệ thống nói đúng ngôn ngữ công việc hằng ngày của họ."
						},
						{
							"title": "Thêm module khi cần, không xây lại backend và admin",
							"body": "Lõi bắt buộc gồm tài khoản, phân quyền, dữ liệu và báo cáo; module ngành và gói quy mô lắp thêm theo giai đoạn. Mở thêm chi nhánh, thêm kênh bán hay thêm quy trình duyệt chỉ là bật và cấu hình module, dữ liệu cũ giữ nguyên."
						},
						{
							"title": "Chủ doanh nghiệp nhìn một dashboard là biết tiền đang nằm ở đâu",
							"body": "Doanh thu, đơn chờ xử lý, tồn kho, công nợ và hiệu quả từng bộ phận tổng hợp từ dữ liệu thật trong hệ thống. Quyết định mở rộng hay siết chi phí dựa trên số liệu cùng một nguồn, không chờ các phòng ban gửi file đối chiếu."
						}
					],
					"pains": [
						"Phần mềm đóng gói sẵn không khớp quy trình riêng, nhân viên quay lại dùng bảng tính và nhắn tin, dữ liệu vỡ thành nhiều mảnh.",
						"Mỗi lần mở rộng lại phải mua thêm hệ thống mới, tích hợp chắp vá, báo cáo tổng hợp thủ công và sai lệch.",
						"Nhà cung cấp cũ không còn hỗ trợ, mã nguồn đóng, muốn sửa một màn hình cũng phải chờ và trả phí khó kiểm soát."
					],
					"solutions": [
						"Khảo sát quy trình thật rồi thiết kế module theo đúng bước làm việc, giao diện admin chuyên nghiệp và API rõ ràng cho từng chức năng.",
						"Kiến trúc lõi cộng module: thêm, cập nhật hoặc gỡ module không phá dữ liệu và màn hình hiện có, tích hợp hệ thống ngoài qua API có kiểm soát.",
						"Bàn giao kèm tài liệu vận hành, sao lưu tự động và lộ trình bảo trì dài hạn; mọi thay đổi có kiểm thử trước khi lên hệ thống thật."
					],
					"checklist": [
						"Lõi tài khoản, phân quyền theo vai trò và nhật ký thao tác",
						"Module nghiệp vụ theo ngành, bật tắt theo gói quy mô",
						"Dashboard và báo cáo từ dữ liệu thật, xuất file khi cần",
						"API tích hợp kế toán, thanh toán, vận chuyển và hệ thống sẵn có",
						"Sao lưu, bảo mật, kiểm thử và bảo trì dài hạn sau bàn giao"
					],
					"toolTitle": "Ước tính phạm vi nền tảng theo quy mô doanh nghiệp",
					"toolNote": "Chọn số người dùng, chi nhánh và nhóm module cần dùng để xem phạm vi triển khai gợi ý theo giai đoạn, giúp bạn dự trù ngân sách và thứ tự ưu tiên trước buổi khảo sát chi tiết.",
					"sideTitle": "Xây nền tảng riêng: quyết định đúng từ đầu",
					"articles": [
						{
							"title": "Chọn module theo quy mô: bắt đầu nhỏ, lớn lên không xây lại",
							"excerpt": "Lõi bắt buộc cộng module theo giai đoạn giúp doanh nghiệp trả tiền cho đúng thứ đang cần, mà vẫn giữ đường mở rộng khi tăng trưởng.",
							"body": [
								"Cách tiết kiệm nhất khi xây nền tảng riêng là bắt đầu từ lõi bắt buộc: tài khoản, phân quyền, dữ liệu khách hàng và báo cáo cơ bản. Đây là phần mọi doanh nghiệp đều cần và là nền để mọi module sau này lắp vào mà không sửa lại kiến trúc.",
								"Tiếp theo, chọn module theo nỗi đau lớn nhất hiện tại thay vì theo danh sách tính năng dài. Đang thất thoát đơn hàng thì ưu tiên quản lý đơn và chăm sóc khách; đang rối tồn kho thì ưu tiên kho và mua hàng. Mỗi giai đoạn giải quyết một vấn đề đo được sẽ dễ nghiệm thu và dễ thuyết phục đội ngũ sử dụng.",
								"Khi quy mô tăng, gói module mở rộng theo chi nhánh, người dùng và kênh bán. Điều quan trọng là dữ liệu và quy trình cũ được giữ nguyên, nhân viên chỉ học thêm màn hình mới thay vì học lại toàn bộ hệ thống.",
								"Trước khi ký, hãy yêu cầu lộ trình giai đoạn kèm tiêu chí nghiệm thu từng module. Một nền tảng tốt cho phép bạn dừng, tăng tốc hoặc đổi thứ tự module theo thực tế kinh doanh mà không mất phần đã đầu tư."
							]
						},
						{
							"title": "Tích hợp API với hệ thống cũ: giữ phần đang chạy tốt, thay phần đang đau",
							"excerpt": "Kết nối kế toán, thanh toán và vận chuyển qua API giúp nền tảng mới dùng chung dữ liệu với hệ thống sẵn có, tránh nhập liệu hai lần.",
							"body": [
								"Không doanh nghiệp nào muốn bỏ toàn bộ hệ thống đang chạy ổn chỉ để đổi một phần đang gây đau. Tích hợp API cho phép nền tảng mới trao đổi dữ liệu với phần mềm kế toán, cổng thanh toán, đơn vị vận chuyển và các công cụ sẵn có, mỗi hệ thống làm đúng phần việc của nó.",
								"Điểm mấu chốt là xác định dữ liệu nào là nguồn sự thật cho từng loại thông tin: đơn hàng ở nền tảng mới, sổ kế toán ở phần mềm kế toán, trạng thái giao hàng ở đơn vị vận chuyển. Khi ranh giới rõ, dữ liệu đồng bộ một chiều hoặc hai chiều có kiểm soát, không còn cảnh hai nơi hai số khác nhau.",
								"Mỗi kết nối cần xử lý lỗi tử tế: ghi nhật ký, thử lại khi mạng chập chờn và cảnh báo khi đồng bộ thất bại, thay vì im lặng mất dữ liệu. Khóa truy cập và phân quyền API cũng phải theo nguyên tắc chỉ cấp đúng quyền cần thiết.",
								"Hãy bắt đầu bằng một tích hợp mang lại giá trị rõ nhất, chạy ổn định rồi mở rộng dần. Cách làm từng bước này giảm rủi ro và cho đội ngũ thời gian làm quen quy trình mới."
							]
						},
						{
							"title": "Bảo trì và nâng cấp dài hạn: chi phí thật của một nền tảng riêng",
							"excerpt": "Ngân sách bảo trì đều đặn, sao lưu và kiểm thử trước mỗi bản cập nhật giúp nền tảng riêng bền bỉ nhiều năm thay vì xuống cấp sau bàn giao.",
							"body": [
								"Nền tảng riêng phát huy giá trị theo năm tháng, nhưng chỉ khi được chăm sóc đều đặn. Bảo trì tốt gồm cập nhật bảo mật, sao lưu tự động có kiểm tra khôi phục, theo dõi hiệu năng và xử lý lỗi phát sinh theo mức độ ưu tiên rõ ràng.",
								"Mỗi nâng cấp tính năng nên đi qua môi trường kiểm thử trước khi lên hệ thống thật, kèm ghi chú thay đổi để đội vận hành biết điều gì khác đi. Cách làm này tránh cảnh sửa một chỗ hỏng một chỗ khác mà không ai phát hiện đến khi khách phàn nàn.",
								"Khi dự trù ngân sách, hãy tính tổng chi phí sở hữu: máy chủ, tên miền và chứng chỉ, phí dịch vụ tích hợp, cùng gói bảo trì theo tháng hoặc theo yêu cầu. Con số rõ ràng từ đầu giúp chủ doanh nghiệp so sánh công bằng với chi phí thuê phần mềm đóng gói theo năm.",
								"Cuối cùng, tài liệu vận hành và quyền sở hữu dữ liệu phải thuộc về doanh nghiệp bạn. Khi mọi thứ minh bạch, bạn tự do chọn tiếp tục với đội phát triển hiện tại hay chuyển giao mà không bị khóa chặt vào một nhà cung cấp."
							]
						}
					]
				},
				"ban-le-erp": {
					"heroNote": "ERP bán lẻ cho chuỗi cửa hàng và siêu thị mini: bán tại quầy, tồn kho từng chi nhánh, giá vốn và lãi gộp rõ theo từng mặt hàng, chủ chuỗi xem từ xa.",
					"benefits": [
						{
							"title": "Quầy thu ngân nhanh, cuối ca đối soát tiền mặt trong vài phút",
							"body": "Bán hàng bằng mã vạch, giá và khuyến mãi tự áp theo chương trình, hóa đơn in ngay tại quầy. Cuối ca hệ thống tổng hợp tiền mặt, chuyển khoản và thẻ theo từng nhân viên, chênh lệch hiện rõ thay vì cộng sổ tay đến khuya."
						},
						{
							"title": "Biết chính xác chi nhánh nào còn hàng, hết cảnh khách đến nơi mới biết hết",
							"body": "Tồn kho cập nhật theo từng cửa hàng và kho ngay khi bán, nhập hay chuyển hàng. Nhân viên tra cứu tồn của chi nhánh lân cận để giữ hàng cho khách, quản lý đặt hàng bổ sung dựa trên tốc độ bán thật."
						},
						{
							"title": "Lãi gộp theo mặt hàng và chi nhánh, cắt hàng chậm quay đúng lúc",
							"body": "Giá vốn bình quân, doanh thu và lãi gộp tính tự động theo mặt hàng, nhóm hàng và cửa hàng. Chủ chuỗi thấy ngay món nào nuôi cửa hàng, món nào chiếm kệ mà không sinh lời để điều chỉnh danh mục và giá bán."
						}
					],
					"pains": [
						"Tồn kho trên giấy một đằng, trên kệ một nẻo, kiểm kê cuối tháng mới phát hiện thất thoát mà không biết từ đâu.",
						"Mỗi chi nhánh một file bán hàng riêng, chủ chuỗi không biết hôm nay bán được bao nhiêu cho đến khi nhân viên gửi báo cáo.",
						"Giá bán, khuyến mãi và giá vốn sửa tay từng nơi, bán dưới giá vốn mà không ai cảnh báo."
					],
					"solutions": [
						"Mọi phiếu nhập, xuất, chuyển kho và kiểm kê đều ghi người thao tác, thời gian và lý do; chênh lệch tồn kho truy được đến từng giao dịch.",
						"Dữ liệu bán hàng các chi nhánh đổ về một hệ thống theo thời gian thực, dashboard doanh thu và tồn kho xem được từ điện thoại.",
						"Bảng giá và khuyến mãi quản lý tập trung, áp theo chi nhánh hoặc toàn chuỗi; hệ thống cảnh báo khi giá bán thấp hơn giá vốn."
					],
					"checklist": [
						"Bán hàng tại quầy bằng mã vạch, in hóa đơn, đối soát cuối ca",
						"Tồn kho theo chi nhánh/kho, chuyển hàng và kiểm kê có truy vết",
						"Nhập hàng, nhà cung cấp, công nợ và giá vốn bình quân",
						"Bảng giá, khuyến mãi và cảnh báo bán dưới giá vốn",
						"Dashboard doanh thu, lãi gộp và hàng bán chạy theo chi nhánh"
					],
					"toolTitle": "Tính điểm đặt hàng lại và lượng tồn an toàn",
					"toolNote": "Nhập tốc độ bán mỗi ngày, thời gian chờ nhà cung cấp giao hàng và số ngày tồn an toàn mong muốn để biết khi nào cần đặt hàng và đặt bao nhiêu cho từng mặt hàng.",
					"sideTitle": "Quản trị chuỗi bán lẻ: tồn kho, lãi gộp, con người",
					"articles": [
						{
							"title": "Kiểm kê tồn kho đa chi nhánh sao cho nhanh mà vẫn truy được chênh lệch",
							"excerpt": "Kiểm kê cuốn chiếu theo nhóm hàng, quét mã vạch và ghi lý do chênh lệch giúp chuỗi giữ số tồn đáng tin cậy quanh năm.",
							"body": [
								"Số tồn đáng tin cậy là nền của mọi quyết định đặt hàng và điều chuyển. Thay vì đóng cửa kiểm kê toàn bộ mỗi quý, nhiều chuỗi chuyển sang kiểm kê cuốn chiếu: mỗi tuần đếm một nhóm hàng, ưu tiên hàng giá trị cao và hàng bán nhanh, cửa hàng vẫn bán bình thường.",
								"Quét mã vạch bằng máy quét hoặc điện thoại giúp đếm nhanh và giảm lỗi gõ tay. Khi số đếm lệch số hệ thống, nhân viên ghi lý do ngay tại chỗ: hàng hỏng, hết hạn, mất mát hay nhập sai phiếu. Lý do được ghi lúc kiểm kê đáng tin hơn nhiều so với giải trình sau vài tuần.",
								"Ở cấp chuỗi, quản lý xem chênh lệch theo chi nhánh, nhóm hàng và nhân viên ca trực để nhận diện điểm bất thường. Một chi nhánh liên tục thiếu cùng một nhóm hàng là tín hiệu cần xem lại quy trình nhận hàng hoặc an ninh, không chỉ là con số kế toán.",
								"Sau mỗi đợt kiểm kê, hãy cập nhật điểm đặt hàng lại theo tốc độ bán thật. Kiểm kê tốt không chỉ sửa số tồn, nó còn làm cho lần đặt hàng tiếp theo chính xác hơn."
							]
						},
						{
							"title": "Giá vốn và lãi gộp theo mặt hàng: biết món nào thật sự nuôi cửa hàng",
							"excerpt": "Doanh thu cao chưa chắc có lãi; lãi gộp theo mặt hàng sau khi trừ giá vốn và khuyến mãi mới cho biết nên đẩy món nào, cắt món nào.",
							"body": [
								"Nhiều cửa hàng bận rộn cả ngày nhưng cuối tháng lãi mỏng vì không biết món nào thật sự sinh lời. Lãi gộp theo mặt hàng — doanh thu trừ giá vốn hàng bán và chiết khấu khuyến mãi — là con số cần xem trước khi quyết định nhập thêm hay chạy chương trình giảm giá.",
								"Giá vốn cần tính nhất quán, phổ biến là giá bình quân gia quyền cập nhật mỗi lần nhập hàng, cộng các chi phí đưa hàng về kho nếu có. Khi giá nhập tăng mà giá bán giữ nguyên, hệ thống cảnh báo sớm để chủ cửa hàng điều chỉnh thay vì bán lỗ âm thầm nhiều tuần.",
								"Đặt lãi gộp cạnh tốc độ quay vòng sẽ thấy bức tranh đầy đủ: món lãi cao nhưng nằm kệ lâu chiếm vốn, món lãi mỏng nhưng quay nhanh vẫn đóng góp tốt. Quyết định danh mục nên dựa trên cả hai yếu tố, không chỉ nhìn phần trăm lãi.",
								"Xem báo cáo này theo chi nhánh còn giúp phát hiện nơi áp sai giá hoặc khuyến mãi quá tay. Một bảng lãi gộp rõ ràng mỗi tuần thay đổi cách nhập hàng của cả chuỗi theo hướng có lời hơn."
							]
						},
						{
							"title": "Phân quyền nhân viên bán lẻ: tiện cho ca trực, chặt cho chủ chuỗi",
							"excerpt": "Mỗi vai trò chỉ thấy đúng chức năng cần dùng, thao tác nhạy cảm cần duyệt và mọi thay đổi đều có nhật ký giúp giảm thất thoát mà không làm chậm bán hàng.",
							"body": [
								"Phân quyền tốt bảo vệ cửa hàng mà không làm nhân viên khó chịu: thu ngân bán hàng và in hóa đơn, trưởng ca duyệt hủy hóa đơn và giảm giá vượt mức, quản lý chi nhánh nhập hàng và kiểm kê, chủ chuỗi xem toàn bộ số liệu. Ai cũng làm nhanh phần việc của mình, không ai chạm được phần việc của người khác.",
								"Các thao tác nhạy cảm như hủy hóa đơn, sửa giá, xuất kho không qua bán hàng nên yêu cầu lý do và có thể cần mã duyệt của cấp trên. Nhật ký thao tác ghi rõ người thực hiện, thời gian và giá trị trước sau, để khi có chênh lệch tiền hàng, việc truy vết diễn ra trong vài phút.",
								"Tài khoản cá nhân cho từng nhân viên là điều kiện tiên quyết: dùng chung một tài khoản thu ngân khiến mọi nhật ký mất ý nghĩa. Khi nhân viên nghỉ việc, khóa tài khoản ngay và lịch sử thao tác của họ vẫn được giữ để đối chiếu.",
								"Định kỳ xem báo cáo hủy hóa đơn, giảm giá và chênh lệch cuối ca theo nhân viên. Mục tiêu không phải rình rập, mà là phát hiện sớm lỗi đào tạo hoặc quy trình chưa rõ để sửa trước khi thành thất thoát lớn."
							]
						}
					]
				},
				"thuong-mai-dien-tu": {
					"heroNote": "Cửa hàng trực tuyến của riêng bạn: catalog rõ ràng, thanh toán và vận chuyển nối sẵn, đơn hàng và tồn kho quản trị một nơi thay vì phụ thuộc một sàn duy nhất.",
					"benefits": [
						{
							"title": "Khách mua lại trực tiếp với bạn, không mất phí sàn cho đơn quen",
							"body": "Website bán hàng riêng giữ dữ liệu khách, lịch sử mua và kênh chăm sóc thuộc về bạn. Khách cũ quay lại qua tin nhắn, email hay tìm kiếm thương hiệu đều đặt hàng thẳng, biên lợi nhuận giữ lại thay vì chia cho sàn."
						},
						{
							"title": "Catalog, giá và tồn kho đồng bộ, hết cảnh nhận đơn rồi mới biết hết hàng",
							"body": "Sản phẩm, biến thể, giá khuyến mãi và số lượng tồn quản trị một nơi, trang bán hàng tự ẩn hoặc gắn nhãn sắp hết khi tồn thấp. Đơn từ website, tại quầy hay kênh khác cùng trừ một kho, số liệu luôn khớp."
						},
						{
							"title": "Trang sản phẩm thuyết phục hơn trang sàn: ảnh, video và câu chuyện thương hiệu",
							"body": "Bạn tự quyết bố cục trang sản phẩm, bảng size, hướng dẫn sử dụng, đánh giá khách hàng và sản phẩm mua kèm. Trải nghiệm nhất quán với thương hiệu giúp khách tin tưởng và tăng giá trị mỗi đơn hàng."
						}
					],
					"pains": [
						"Bán trên sàn thì phí và quảng cáo tăng dần, thuật toán đổi là doanh thu chao đảo, dữ liệu khách không thuộc về mình.",
						"Đơn hàng, vận chuyển và hoàn hàng xử lý tay qua nhiều ứng dụng, sai địa chỉ, chậm giao, khách hủy đơn.",
						"Không biết sản phẩm nào thật sự có lãi sau phí thanh toán, vận chuyển và hoàn hàng, càng bán càng mỏng biên."
					],
					"solutions": [
						"Website bán hàng riêng kết nối thanh toán trực tuyến và đơn vị vận chuyển, đồng thời đồng bộ catalog, đơn và tồn kho với các kênh đang bán.",
						"Quy trình đơn hàng khép kín: xác nhận, đóng gói, tạo vận đơn, theo dõi giao hàng, xử lý hoàn và đổi trả ngay trong một màn hình quản trị.",
						"Báo cáo lãi theo sản phẩm và kênh bán sau mọi chi phí, giúp quyết định giá, khuyến mãi và quảng cáo dựa trên số thật."
					],
					"checklist": [
						"Catalog sản phẩm, biến thể, thuộc tính và bộ lọc tìm kiếm",
						"Giỏ hàng, thanh toán trực tuyến và mã giảm giá, quà tặng",
						"Vận chuyển: tính phí, tạo vận đơn, theo dõi và hoàn hàng",
						"Đồng bộ tồn kho và đơn hàng đa kênh trong một quản trị",
						"Báo cáo doanh thu, lãi theo sản phẩm/kênh và khách mua lại"
					],
					"toolTitle": "Tính biên lợi nhuận thật của một đơn hàng online",
					"toolNote": "Nhập giá bán, giá vốn, phí thanh toán, phí sàn nếu có, chi phí đóng gói và vận chuyển bạn chịu để xem mỗi đơn lãi bao nhiêu và giá bán tối thiểu cần đạt.",
					"sideTitle": "Bán hàng online bền vững: lãi thật, khách quay lại",
					"articles": [
						{
							"title": "Phí sàn, thanh toán và vận chuyển ăn vào biên lãi như thế nào",
							"excerpt": "Cộng đủ mọi khoản phí trên một đơn hàng trước khi định giá giúp bạn tránh cảnh doanh thu tăng mà tiền lãi giảm.",
							"body": [
								"Một đơn hàng có lãi thật khi giá bán trừ hết giá vốn, phí sàn, phí thanh toán, đóng gói, phần vận chuyển bạn hỗ trợ và chi phí hoàn hàng bình quân vẫn còn dương. Nhiều shop chỉ tính giá vốn nên tưởng lãi, đến cuối tháng mới thấy tiền không ở lại.",
								"Hãy lập bảng chi phí theo từng kênh bán vì cùng một sản phẩm, bán trên sàn, trên website riêng và tại quầy có cấu trúc phí khác hẳn nhau. Con số theo kênh cho biết nên đẩy mạnh kênh nào và kênh nào chỉ nên giữ để phủ thương hiệu.",
								"Hoàn hàng là khoản thường bị quên: phí vận chuyển hai chiều và hàng không bán lại được chia bình quân cho mọi đơn sẽ làm biên lãi mỏng đi rõ rệt ở ngành thời trang, giày dép. Giảm hoàn bằng bảng size rõ ràng và ảnh thật thường rẻ hơn giảm giá thêm.",
								"Khi đã rõ biên lãi từng sản phẩm, quyết định khuyến mãi và quảng cáo trở nên tỉnh táo: chỉ giảm giá ở mức biên cho phép và đặt ngân sách quảng cáo theo lãi mỗi đơn, không theo doanh thu."
							]
						},
						{
							"title": "Quản lý đơn và hoàn hàng khép kín để khách không phải chờ đợi",
							"excerpt": "Trạng thái đơn rõ ràng, vận đơn tạo tự động và quy trình hoàn tiền minh bạch biến trải nghiệm sau mua thành lý do khách quay lại.",
							"body": [
								"Khách hàng tha thứ cho giao chậm nếu được thông báo rõ, nhưng rất khó tha thứ cho sự im lặng. Mỗi đơn cần trạng thái dễ hiểu — đã xác nhận, đang đóng gói, đã bàn giao vận chuyển, đang giao, đã giao — và thông báo tự động khi trạng thái thay đổi.",
								"Ở phía vận hành, tạo vận đơn hàng loạt, in nhãn và đối soát tiền thu hộ theo từng đơn giúp đội kho xử lý giờ cao điểm mà không sai địa chỉ hay nhầm sản phẩm. Quét mã khi đóng gói là cách rẻ để chặn lỗi trước khi hàng rời kho.",
								"Hoàn và đổi trả cần quy trình công khai ngay trên trang sản phẩm: điều kiện, thời hạn, ai chịu phí vận chuyển và thời gian hoàn tiền. Khi khách tự tạo yêu cầu hoàn trong tài khoản và theo dõi được tiến trình, đội chăm sóc giảm hẳn tin nhắn hỏi thăm.",
								"Dữ liệu hoàn hàng phân tích theo sản phẩm và lý do sẽ chỉ ra lỗi mô tả, size hay chất lượng cần sửa. Mỗi lý do hoàn được xử lý tận gốc là một khoản chi phí biến mất khỏi mọi đơn tương lai."
							]
						},
						{
							"title": "Ảnh và mô tả sản phẩm: đầu tư một lần, bán hàng nhiều năm",
							"excerpt": "Ảnh rõ, mô tả trả lời đúng băn khoăn và thông tin size, chất liệu đầy đủ giúp khách quyết định nhanh và giảm hoàn hàng.",
							"body": [
								"Trang sản phẩm là nhân viên bán hàng làm việc không nghỉ: ảnh cho khách thấy sản phẩm, mô tả trả lời những câu hỏi họ sắp nhắn hỏi. Đầu tư chụp ảnh tử tế một lần — nền sạch, đủ góc, có ảnh chi tiết và ảnh sử dụng thật — rẻ hơn nhiều so với chi phí quảng cáo để bù cho trang sản phẩm yếu.",
								"Mô tả hiệu quả bắt đầu bằng lợi ích và tình huống sử dụng, sau đó mới đến thông số. Kích thước, chất liệu, hướng dẫn bảo quản và đối tượng phù hợp nên trình bày dạng bảng dễ quét mắt, vì phần lớn khách đọc trên điện thoại và quyết định trong vài chục giây.",
								"Đánh giá và hình ảnh từ khách đã mua là bằng chứng thuyết phục nhất, hãy mời khách đánh giá sau khi nhận hàng và hiển thị cả đánh giá chưa hoàn hảo kèm phản hồi xử lý. Sự trung thực đó xây niềm tin bền hơn mọi lời quảng cáo.",
								"Cuối cùng, giữ ảnh nhẹ để trang tải nhanh và đặt tên file, văn bản thay thế có nghĩa để tìm kiếm hiểu nội dung. Tốc độ và khả năng được tìm thấy quyết định bao nhiêu khách nhìn thấy công sức đầu tư của bạn."
							]
						}
					]
				},
				"fnb-dich-vu": {
					"heroNote": "Menu rõ món, đặt bàn gọn, bếp biết trước giờ cao điểm — khách đến là có chỗ, món ra đúng nhịp.",
					"benefits": [
						{
							"title": "Khách đặt bàn trước, quán chủ động ca phục vụ",
							"body": "Khách chọn giờ, số người và ghi chú dịp đặc biệt ngay trên website. Quán nhìn thấy trước lượng khách từng khung giờ để xếp nhân sự, chuẩn bị bàn và nguyên liệu thay vì đoán mò."
						},
						{
							"title": "Menu bán hàng thay cho menu chỉ để xem",
							"body": "Mỗi món có hình, mô tả, giá và tình trạng còn hay hết. Món signature, combo và món theo mùa được đẩy lên đúng lúc, khách quyết định nhanh hơn và gọi món tự tin hơn."
						},
						{
							"title": "Bếp và phục vụ cùng nhìn một nhịp đơn",
							"body": "Đơn đặt trước, yêu cầu đặc biệt và giờ khách đến hiển thị rõ cho cả bếp lẫn phục vụ. Ít hỏi lại, ít nhầm món, và giờ cao điểm bớt cảnh chạy đi hỏi nhau."
						}
					],
					"pains": [
						"Giờ cao điểm khách dồn cùng lúc, điện thoại đặt bàn, tin nhắn và khách walk-in chồng lên nhau, dễ trùng bàn hoặc bỏ sót khách.",
						"Menu giấy và menu trên mạng xã hội mỗi nơi một giá, món hết vẫn còn hiển thị, khách đến nơi mới biết không còn món mình muốn.",
						"Không biết món nào thật sự có lãi sau chi phí nguyên liệu, nên chương trình giảm giá và combo thường làm theo cảm tính."
					],
					"solutions": [
						"Đặt bàn trực tuyến theo khung giờ và sức chứa thật của quán, tự xác nhận và nhắc khách trước giờ đến; khách walk-in vẫn được ghi nhận cùng một sơ đồ bàn.",
						"Một menu duy nhất quản trị tập trung: đổi giá, ẩn món hết, thêm món mùa vụ một lần là mọi nơi cập nhật, kèm hình và mô tả chuẩn cho từng món.",
						"Định lượng nguyên liệu theo món và báo cáo món bán chạy, món lãi tốt, khung giờ đông nhất để bạn chỉnh menu và combo dựa trên số liệu của chính quán."
					],
					"checklist": [
						"Menu có hình, giá và tình trạng còn món cho từng món chưa?",
						"Khách đặt bàn theo khung giờ và nhận xác nhận tự động được chưa?",
						"Bếp có xem được đơn đặt trước và ghi chú đặc biệt không?",
						"Đã tính chi phí nguyên liệu cho từng món chủ lực chưa?",
						"Có báo cáo khung giờ đông và món bán chạy theo tuần không?"
					],
					"toolTitle": "Ước tính lượt đặt bàn giờ cao điểm",
					"toolNote": "Nhập số bàn, khung giờ đông và tỉ lệ khách đặt trước để hình dung lượng khách cần chuẩn bị nhân sự và nguyên liệu. Đây là ước tính tham khảo, số thật phụ thuộc vị trí và thói quen khách của quán bạn.",
					"sideTitle": "Góc vận hành quán ăn & cà phê",
					"articles": [
						{
							"title": "Tính food cost theo món để biết món nào thật sự có lãi",
							"excerpt": "Biết chi phí nguyên liệu của từng món giúp bạn định giá, làm combo và giảm giá mà vẫn giữ được lãi.",
							"body": [
								"Lợi ích rõ nhất của việc tính food cost là bạn thôi đoán. Khi biết một phần ăn tốn bao nhiêu nguyên liệu, bạn định giá có căn cứ, chọn món đưa vào combo có chủ đích và biết chương trình giảm giá nào còn an toàn cho lãi.",
								"Cách làm không cần phức tạp: liệt kê định lượng nguyên liệu cho từng món chủ lực, nhân với giá nhập hiện tại, cộng hao hụt chế biến mà bếp của bạn thường gặp. Cập nhật lại khi giá nhập thay đổi đáng kể, thay vì để một con số cũ nằm yên cả năm.",
								"Đừng quên nhìn cả hai chiều: món lãi tốt nhưng bán chậm cần được giới thiệu tốt hơn trên menu, còn món bán chạy nhưng lãi mỏng cần xem lại định lượng hoặc giá bán. Hai quyết định này khác nhau và food cost giúp bạn phân biệt.",
								"Khi menu và định lượng nằm trong cùng một hệ thống quản trị, mỗi lần đổi giá nhập hay đổi công thức, bạn thấy ngay món nào bị ảnh hưởng. Đó là nền để quán ra quyết định nhanh mà không đánh đổi lãi một cách vô thức."
							]
						},
						{
							"title": "Chuẩn bị giờ cao điểm: ít chờ, ít nhầm, khách hài lòng hơn",
							"excerpt": "Giờ đông không tránh được, nhưng chuẩn bị trước theo khung giờ giúp bếp và phục vụ đi cùng một nhịp.",
							"body": [
								"Khách nhớ nhất cảm giác được phục vụ trơn tru lúc quán đông. Chuẩn bị tốt giờ cao điểm giúp món ra đều, bàn được xếp nhanh và nhân viên bớt căng thẳng — trải nghiệm đó giữ khách quay lại hơn bất kỳ khuyến mãi nào.",
								"Bắt đầu từ dữ liệu đặt bàn: khung giờ nào thường kín, nhóm khách thường đi mấy người, món nào hay được gọi lúc đông. Từ đó chuẩn bị sẵn nguyên liệu sơ chế, phân công người phụ trách từng khu bàn và thống nhất cách bếp ưu tiên đơn.",
								"Một chi tiết nhỏ nhưng hiệu quả: cho khách đặt món trước hoặc xem menu và chọn món ngay khi ngồi xuống. Thời gian chờ gọi món rút ngắn, bếp nhận đơn sớm hơn và nhịp phục vụ đều hơn trong suốt ca đông.",
								"Hệ thống đặt bàn theo khung giờ biến những chuẩn bị này thành thói quen hằng ngày: bạn thấy trước lượng khách, bếp thấy trước đơn, và giờ cao điểm trở thành khoảng thời gian bận rộn có kiểm soát thay vì hỗn loạn."
							]
						},
						{
							"title": "Đặt bàn kèm đặt món trước: khách đến là món gần sẵn sàng",
							"excerpt": "Cho khách chọn món khi đặt bàn giúp rút ngắn thời gian chờ và giúp bếp chuẩn bị đúng nguyên liệu.",
							"body": [
								"Với nhóm đông, tiệc nhỏ hay bữa trưa cần nhanh, đặt món trước là lợi ích khách cảm nhận ngay: đến nơi, ngồi xuống, món bắt đầu ra thay vì chờ xem menu rồi chờ bếp. Quán cũng chủ động hơn hẳn về nguyên liệu và thời gian chế biến.",
								"Không cần ép mọi khách đặt món trước. Hãy để đây là lựa chọn khi đặt bàn, gợi ý các món signature và combo nhóm, đồng thời cho khách ghi chú khẩu vị, dị ứng hay dịp đặc biệt để phục vụ chuẩn bị chu đáo hơn.",
								"Cần rõ ràng về thay đổi và hủy: khách đổi món hoặc đổi giờ trước một mốc hợp lý, quán xác nhận lại tự động. Quy định minh bạch giúp khách yên tâm đặt trước và giảm tình trạng đặt rồi không đến.",
								"Khi đặt bàn và menu nằm cùng một nơi trên website, khách hoàn tất mọi thứ trong một lần thao tác. Trải nghiệm gọn gàng đó chính là ấn tượng đầu tiên về sự chuyên nghiệp của quán."
							]
						}
					]
				},
				"thoi-trang": {
					"heroNote": "Lookbook đẹp để khách muốn mặc thử, tồn kho theo size–màu rõ ràng để khách đặt là còn hàng.",
					"benefits": [
						{
							"title": "Khách hình dung được bộ đồ trên người thật",
							"body": "Lookbook theo bộ sưu tập, phối đồ và dịp mặc giúp khách thấy cách mặc thay vì chỉ thấy một chiếc áo treo. Khách tự tin chọn size, màu và mua thêm món phối cùng."
						},
						{
							"title": "Còn size nào, màu nào — khách biết ngay",
							"body": "Tồn kho hiển thị theo từng biến thể size–màu, hết là ẩn hoặc báo rõ. Khách không đặt rồi mới nhận tin hết hàng, shop cũng giảm đơn hủy và tin nhắn hỏi đi hỏi lại."
						},
						{
							"title": "Ra bộ sưu tập mới nhanh, xả tồn cuối mùa có kế hoạch",
							"body": "Mỗi mùa một trang bộ sưu tập riêng, gắn lookbook, giá và chương trình. Hàng tồn theo size–màu được nhìn rõ để giảm giá đúng chỗ thay vì giảm toàn bộ."
						}
					],
					"pains": [
						"Ảnh đẹp trên mạng xã hội nhưng khách không biết còn size của mình không, hỏi qua tin nhắn chờ trả lời thì đã nguội ý định mua.",
						"Tồn kho theo size–màu lệch nhau: mẫu còn nhiều size nhỏ, hết size phổ biến, nhưng sổ sách chỉ ghi tổng số lượng nên không ai thấy vấn đề.",
						"Cuối mùa hàng tồn nằm rải rác nhiều mẫu, không biết nên giảm giá mẫu nào trước, cuối cùng giảm sâu toàn bộ và mất lãi."
					],
					"solutions": [
						"Trang sản phẩm và lookbook gắn trực tiếp tình trạng từng size–màu, khách chọn đúng biến thể còn hàng và đặt ngay trong lúc còn hứng thú.",
						"Quản lý tồn theo biến thể với cảnh báo size–màu sắp hết hoặc tồn lâu, giúp quyết định nhập bổ sung, chuyển hàng giữa chi nhánh hay đẩy bán kịp thời.",
						"Báo cáo vòng quay theo mẫu và biến thể để lên kế hoạch xả tồn theo đợt: mẫu tồn nhiều giảm trước, mẫu còn ít giữ giá, combo phối đồ để đi kèm."
					],
					"checklist": [
						"Mỗi mẫu có lookbook/phối đồ và bảng size rõ ràng chưa?",
						"Tồn kho hiển thị theo từng size–màu, hết hàng có báo rõ không?",
						"Có cảnh báo biến thể sắp hết hoặc tồn lâu không?",
						"Bộ sưu tập mới có trang riêng để chạy chương trình không?",
						"Đã có kế hoạch xả tồn cuối mùa theo mẫu và biến thể chưa?"
					],
					"toolTitle": "Kiểm tra sức khỏe tồn kho size–màu",
					"toolNote": "Nhập số mẫu, số biến thể và lượng tồn hiện tại để ước tính mức độ lệch size–màu cần xử lý. Kết quả là tham khảo ban đầu; quyết định nhập hay xả nên dựa trên báo cáo bán hàng thật của shop.",
					"sideTitle": "Góc bán thời trang theo mùa",
					"articles": [
						{
							"title": "Vòng quay size–màu: nhìn đúng biến thể, nhập hàng đỡ lệch",
							"excerpt": "Tổng số bán ra chưa đủ; biết size và màu nào quay nhanh giúp lần nhập sau trúng nhu cầu hơn.",
							"body": [
								"Lợi ích lớn nhất của việc theo dõi vòng quay theo size–màu là tiền nhập hàng đi đúng chỗ. Cùng một mẫu, size phổ biến hết sớm trong khi size kén khách nằm lại — nhìn theo biến thể, bạn nhập sâu vào size bán chạy và nhập nhẹ tay với size chậm.",
								"Hãy xem báo cáo theo từng mẫu: biến thể nào hết trước, biến thể nào còn nhiều sau vài tuần bán. Mẫu đẹp nhưng lệch size thường không phải mẫu dở, mà là cơ cấu nhập chưa khớp với khách của shop.",
								"Khi chuyển hàng giữa các chi nhánh, dữ liệu biến thể cũng giúp hàng đến đúng nơi có khách của size đó, thay vì nằm yên ở cửa hàng không bán được. Một lần chuyển đúng chỗ có thể cứu cả một mẫu khỏi xả lỗ.",
								"Hệ thống quản lý tồn theo biến thể biến những quan sát này thành báo cáo sẵn có mỗi tuần, để quyết định nhập bổ sung hay đẩy bán được đưa ra sớm, khi hàng còn đang trong mùa."
							]
						},
						{
							"title": "Xả tồn cuối mùa có kế hoạch: giảm đúng mẫu, giữ được lãi",
							"excerpt": "Giảm giá theo đợt dựa trên tồn kho thật giúp hàng đi nhanh hơn mà không phải giảm sâu toàn bộ cửa hàng.",
							"body": [
								"Xả tồn tốt không phải là giảm giá mạnh nhất, mà là giảm đúng mẫu vào đúng thời điểm. Làm có kế hoạch, bạn thu hồi vốn sớm để nhập mùa mới, đồng thời giữ giá cho những mẫu vẫn còn sức bán.",
								"Chia hàng tồn thành nhóm: mẫu còn nhiều size–màu và bán chậm thì giảm trước; mẫu còn ít, size đẹp thì giữ giá hoặc chỉ ưu đãi nhẹ; mẫu phối được với hàng mới thì làm combo thay vì giảm thẳng.",
								"Truyền thông cũng nên theo đợt: thông báo bộ sưu tập cuối mùa, cập nhật size còn lại thật trên website để khách quyết nhanh. Khách thấy đúng size của mình còn ít sẽ hành động nhanh hơn một banner giảm giá chung chung.",
								"Khi tồn kho và chương trình giảm giá nằm trong cùng hệ thống, mỗi đợt xả đều có số liệu để rút kinh nghiệm cho mùa sau: mẫu nào, mức giảm nào, thời điểm nào hiệu quả nhất với khách của bạn."
							]
						},
						{
							"title": "Lookbook không chỉ để ngắm: biến ảnh đẹp thành đơn hàng",
							"excerpt": "Gắn lookbook với sản phẩm, size còn hàng và gợi ý phối đồ giúp khách từ thích chuyển sang mua.",
							"body": [
								"Khách mua thời trang bằng cảm hứng trước, lý trí sau. Lookbook cho khách thấy bộ đồ hoàn chỉnh trên người thật, và nếu mỗi món trong ảnh đều bấm vào mua được ngay, cảm hứng đó chuyển thành đơn hàng thay vì trôi qua.",
								"Mỗi trang lookbook nên gắn rõ từng món: tên, giá, size–màu còn hàng và món phối cùng. Khách thích cả bộ có thể thêm nhiều món một lúc, giá trị đơn hàng tăng tự nhiên mà không cần ép bán.",
								"Đừng quên thông tin giúp khách tự tin: chiều cao, cân nặng của người mẫu và size đang mặc, chất liệu, hướng dẫn chọn size. Những chi tiết này giảm đổi trả vì mặc không vừa — nỗi đau quen thuộc của bán thời trang online.",
								"Trên website do MER xây, lookbook, sản phẩm và tồn kho biến thể liên kết với nhau sẵn, nên bộ sưu tập mới lên sóng là bán được ngay, không phải đăng ảnh một nơi rồi chốt đơn một nẻo."
							]
						}
					]
				},
				"my-pham-lam-dep": {
					"heroNote": "Liệu trình rõ bước, lịch tái mua đúng chu kỳ da, thành viên được chăm như khách quen thân thiết.",
					"benefits": [
						{
							"title": "Khách hiểu liệu trình trước khi mua",
							"body": "Trang liệu trình trình bày từng bước, thứ tự dùng, thời gian thấy thay đổi và sản phẩm đi kèm. Khách mua đúng bộ, dùng đúng cách, kết quả tốt hơn và ít bỏ dở giữa chừng."
						},
						{
							"title": "Nhắc tái mua đúng lúc sắp hết",
							"body": "Theo chu kỳ dùng của từng sản phẩm, hệ thống nhắc khách trước khi chai cũ cạn. Khách không bị đứt quãng chăm da, shop giữ được doanh thu lặp lại một cách tự nhiên."
						},
						{
							"title": "Thành viên được ghi nhớ và ưu đãi đúng người",
							"body": "Lịch sử mua, loại da, sản phẩm đang dùng và điểm tích lũy nằm trong hồ sơ thành viên. Ưu đãi sinh nhật, quà tặng mẫu thử hay chương trình riêng được gửi đúng nhóm khách quan tâm."
						}
					],
					"pains": [
						"Khách mua một sản phẩm lẻ, dùng không đúng thứ tự hoặc thiếu bước, da không cải thiện rồi kết luận sản phẩm không hợp.",
						"Khách dùng hết mà quên mua lại, hoặc mua nơi khác vì shop không nhắc; doanh thu tái mua — phần bền nhất của ngành — bị bỏ trôi.",
						"Tư vấn qua tin nhắn rời rạc, nhân viên đổi ca là mất ngữ cảnh: khách đã dùng gì, da phản ứng ra sao không ai nắm rõ."
					],
					"solutions": [
						"Trang liệu trình theo vấn đề da và theo bước dùng, bán theo bộ kèm hướng dẫn rõ ràng, khách mới cũng tự bắt đầu được mà không cần hỏi nhiều.",
						"Chu kỳ tái mua theo từng sản phẩm, nhắc tự động kèm gợi ý bổ sung bước còn thiếu; khách đặt lại chỉ với vài thao tác từ tin nhắc.",
						"Hồ sơ khách hàng lưu loại da, liệu trình đang theo và lịch sử tư vấn, để bất kỳ nhân viên nào cũng tiếp nối được cuộc trò chuyện một cách nhất quán."
					],
					"checklist": [
						"Đã có trang liệu trình theo vấn đề da, rõ từng bước dùng chưa?",
						"Mỗi sản phẩm đã gắn chu kỳ tái mua dự kiến chưa?",
						"Hồ sơ thành viên có lưu loại da và sản phẩm đang dùng không?",
						"Nhắc tái mua và ưu đãi thành viên có gửi tự động không?",
						"Khách đặt lịch tư vấn da trực tuyến được chưa?"
					],
					"toolTitle": "Ước tính lịch hẹn tư vấn & tái mua",
					"toolNote": "Nhập số khách thành viên, chu kỳ tái mua trung bình và số lịch tư vấn mỗi tuần để hình dung lượng chăm sóc cần chuẩn bị. Đây là ước tính tham khảo, hãy đối chiếu với dữ liệu bán hàng thật của shop.",
					"sideTitle": "Góc chăm da & giữ khách mỹ phẩm",
					"articles": [
						{
							"title": "Lịch tái mua: nhắc đúng lúc để khách không đứt quãng chăm da",
							"excerpt": "Mỗi sản phẩm có chu kỳ dùng riêng; nhắc trước khi hết giúp khách duy trì kết quả và shop giữ doanh thu lặp lại.",
							"body": [
								"Chăm da hiệu quả nhờ đều đặn, và điều làm khách bỏ dở nhiều nhất là hết sản phẩm mà chưa kịp mua lại. Nhắc tái mua đúng lúc giúp khách giữ nhịp liệu trình, còn shop có doanh thu lặp lại ổn định mà không cần giảm giá sâu.",
								"Mỗi sản phẩm nên có chu kỳ dự kiến riêng: sữa rửa mặt dùng hằng ngày khác với mặt nạ dùng vài lần mỗi tuần. Dựa trên ngày mua và chu kỳ đó, tin nhắc đến trước khi sản phẩm cạn vài ngày là vừa đẹp.",
								"Nội dung nhắc nên hữu ích chứ không chỉ bán hàng: hỏi thăm da dạo này thế nào, gợi ý điều chỉnh bước dùng, rồi mới kèm nút đặt lại nhanh. Khách cảm thấy được chăm sóc sẽ quay lại lâu hơn khách chỉ nhận mã giảm giá.",
								"Khi chu kỳ tái mua và hồ sơ thành viên nằm trong cùng hệ thống, việc nhắc diễn ra tự động và đúng người. Nhân viên dành thời gian cho tư vấn chất lượng thay vì dò danh sách khách bằng tay."
							]
						},
						{
							"title": "Chăm da theo mùa: gợi ý đúng lúc khách đang cần",
							"excerpt": "Da thay đổi theo thời tiết; nội dung và liệu trình theo mùa giúp khách điều chỉnh đúng và mua đúng sản phẩm.",
							"body": [
								"Khi thời tiết chuyển mùa, da khách cũng đổi theo: khô hơn, nhạy cảm hơn hoặc đổ dầu nhiều hơn. Shop nào gợi ý cách điều chỉnh đúng thời điểm sẽ được khách tin tưởng và chọn mua, thay vì tự mày mò rồi mua sai.",
								"Hãy chuẩn bị nội dung theo mùa gắn với liệu trình cụ thể: mùa hanh khô tăng dưỡng ẩm và giảm tần suất tẩy da chết, mùa nắng nóng chú trọng chống nắng và làm sạch dịu nhẹ. Mỗi gợi ý nên dẫn thẳng tới sản phẩm phù hợp.",
								"Tránh hứa hẹn quá mức về kết quả. Nói rõ sản phẩm hỗ trợ điều gì, dùng bao lâu thường thấy thay đổi và trường hợp nào nên gặp chuyên gia da liễu. Sự trung thực này xây dựng uy tín dài hạn cho thương hiệu mỹ phẩm.",
								"Website có sẵn trang liệu trình theo mùa và hồ sơ thành viên sẽ giúp bạn gửi gợi ý đúng nhóm da, đúng thời điểm, biến kiến thức chăm da thành doanh thu một cách tự nhiên và bền vững."
							]
						},
						{
							"title": "Thành viên và liệu trình: ghi nhớ để chăm khách như người quen",
							"excerpt": "Lưu loại da, liệu trình đang theo và lịch sử mua giúp mỗi lần tư vấn đều tiếp nối đúng chỗ khách đang ở.",
							"body": [
								"Khách mỹ phẩm trung thành vì cảm giác được hiểu. Khi shop nhớ loại da, sản phẩm đang dùng và điều khách từng phản hồi, mỗi lần tư vấn đều chính xác và thân thiện như gặp lại người quen.",
								"Hồ sơ thành viên nên ghi những điều thật sự dùng được: loại da và vấn đề đang quan tâm, liệu trình hiện tại, sản phẩm từng không hợp, điểm tích lũy và dịp đặc biệt. Ít nhưng đúng còn hơn nhiều mà không ai đọc.",
								"Từ hồ sơ đó, ưu đãi trở nên có ý nghĩa: mẫu thử của dòng mới hợp loại da, quà sinh nhật, hay lời mời trải nghiệm liệu trình nâng cao. Khách nhận đúng thứ mình quan tâm sẽ ít cảm thấy bị làm phiền bởi quảng cáo.",
								"Hệ thống thành viên gắn với bán hàng và đặt lịch tư vấn giúp mọi thông tin cập nhật tự động sau mỗi đơn. Đội ngũ của bạn chỉ cần tập trung vào phần con người nhất: lắng nghe và tư vấn tử tế."
							]
						}
					]
				},
				"salon-spa": {
					"heroNote": "Đặt lịch rõ giờ, liệu trình rõ buổi, nhắc hẹn đúng lúc — khách đến đều, giường và ghế không trống phí.",
					"benefits": [
						{
							"title": "Khách đặt lịch mọi lúc, không chờ giờ mở cửa",
							"body": "Khách chọn dịch vụ, kỹ thuật viên và khung giờ còn trống ngay trên điện thoại, kể cả buổi tối khi họ rảnh nhất để nghĩ đến việc chăm sóc bản thân."
						},
						{
							"title": "Lịch hẹn đầy đều, ít khoảng trống lãng phí",
							"body": "Nhìn thấy toàn bộ lịch theo ngày và theo nhân viên giúp xếp lịch khít nhau hợp lý, lấp khoảng trống bằng khách chờ và tránh trùng lịch gây chờ đợi."
						},
						{
							"title": "Liệu trình nhiều buổi được theo dõi đến cùng",
							"body": "Số buổi đã dùng, buổi còn lại và lịch hẹn tiếp theo nằm trong hồ sơ khách. Khách đi đủ liệu trình thì kết quả tốt hơn, và họ quay lại mua tiếp vì thấy rõ hiệu quả."
						}
					],
					"pains": [
						"Đặt lịch qua điện thoại và tin nhắn rải rác, dễ trùng giờ, quên ghi, hoặc khách đến nơi mới biết kỹ thuật viên mình quen đang bận.",
						"Khách đặt rồi không đến, giường và nhân viên ngồi chờ trong khi khách khác bị từ chối vì tưởng đã kín lịch.",
						"Liệu trình nhiều buổi theo dõi bằng thẻ giấy hoặc trí nhớ, khách quên còn mấy buổi, spa cũng không nhắc được buổi tiếp theo."
					],
					"solutions": [
						"Đặt lịch trực tuyến theo dịch vụ, thời lượng và nhân viên thật, tự chặn trùng giờ và xác nhận ngay cho khách sau khi đặt.",
						"Nhắc hẹn trước giờ đến kèm nút xác nhận hoặc đổi lịch; khách hủy sớm thì khung giờ tự mở lại cho khách đang chờ.",
						"Quản lý gói liệu trình theo buổi trong hồ sơ khách, tự trừ buổi sau mỗi lần dùng và gợi ý đặt buổi tiếp theo ngay khi khách ra về."
					],
					"checklist": [
						"Khách đặt lịch theo dịch vụ và kỹ thuật viên trực tuyến được chưa?",
						"Lịch có tự chặn trùng giờ và xác nhận ngay không?",
						"Đã có nhắc hẹn kèm xác nhận hoặc đổi lịch chưa?",
						"Gói liệu trình có theo dõi số buổi còn lại cho từng khách không?",
						"Có danh sách khách chờ để lấp khung giờ trống không?"
					],
					"toolTitle": "Ước tính lịch hẹn trong tuần",
					"toolNote": "Nhập số giường/ghế, giờ mở cửa và thời lượng dịch vụ trung bình để hình dung sức chứa lịch hẹn mỗi tuần. Đây là ước tính tham khảo; lịch thật còn phụ thuộc nhân sự và thói quen khách của bạn.",
					"sideTitle": "Góc vận hành salon & spa",
					"articles": [
						{
							"title": "Giảm khách đặt rồi không đến mà không làm khách khó chịu",
							"excerpt": "Nhắc hẹn đúng lúc, đổi lịch dễ dàng và chính sách rõ ràng giúp lịch hẹn đáng tin hơn cho cả hai phía.",
							"body": [
								"Mỗi khung giờ trống vì khách không đến là doanh thu mất đi và nhân viên ngồi chờ. Giảm được tình trạng này, lịch hẹn của bạn đầy đều hơn, khách thật sự muốn đến cũng có chỗ, và đội ngũ bớt cảm giác bị hụt hẫng.",
								"Phần lớn khách không đến vì quên hoặc bận đột xuất, không phải vì thiếu thiện chí. Nhắc hẹn trước một ngày và trước vài giờ, kèm nút xác nhận hoặc đổi lịch chỉ một chạm, giải quyết được đa số trường hợp một cách nhẹ nhàng.",
								"Với dịch vụ dài hoặc giờ vàng cuối tuần, chính sách đặt cọc hoặc hủy trước một mốc thời gian nên được nói rõ ngay khi đặt. Minh bạch từ đầu giúp khách cân nhắc kỹ và tôn trọng khung giờ đã giữ cho họ.",
								"Khi đặt lịch, nhắc hẹn và danh sách chờ nằm trong cùng hệ thống, khung giờ vừa trống sẽ được mời tới khách đang chờ. Lịch của bạn tự lấp lại thay vì trống đến hết ngày."
							]
						},
						{
							"title": "Nhắc hẹn và xác nhận: chi tiết nhỏ, lịch hẹn chắc chắn hơn",
							"excerpt": "Một tin nhắc đúng lúc kèm thông tin cần chuẩn bị giúp khách đến đúng giờ và trải nghiệm trọn vẹn hơn.",
							"body": [
								"Khách đến đúng giờ, chuẩn bị đúng cách thì buổi chăm sóc bắt đầu suôn sẻ và kết thúc trọn vẹn. Tin nhắc hẹn tốt làm được cả hai việc đó mà không tốn thêm nhân sự gọi điện từng người.",
								"Nội dung nhắc nên gồm giờ hẹn, dịch vụ, kỹ thuật viên, địa chỉ và lưu ý chuẩn bị riêng cho dịch vụ đó, ví dụ đến sớm vài phút hoặc tránh trang điểm đậm trước buổi chăm da. Ngắn gọn, rõ ràng, thân thiện là đủ.",
								"Đừng nhắc quá nhiều lần. Một tin xác nhận khi đặt, một tin nhắc trước ngày hẹn và một tin ngắn trước giờ đến là nhịp hợp lý với hầu hết khách. Cho khách chọn kênh nhận nhắc cũng là một điểm cộng về trải nghiệm.",
								"Hệ thống đặt lịch tự động gửi những tin này theo đúng mốc, ghi nhận khách đã xác nhận hay xin đổi lịch, để lễ tân chỉ xử lý các trường hợp thật sự cần con người can thiệp."
							]
						},
						{
							"title": "Liệu trình nhiều buổi: theo dõi rõ để khách đi đến cùng",
							"excerpt": "Biết rõ buổi đã dùng, buổi còn lại và lịch buổi tiếp theo giúp khách đạt kết quả và quay lại đều đặn.",
							"body": [
								"Nhiều dịch vụ làm đẹp cần đủ liệu trình mới thấy kết quả rõ. Khi khách được theo dõi và nhắc buổi tiếp theo đều đặn, họ đi đến cùng, hài lòng với kết quả và sẵn sàng mua liệu trình tiếp theo hoặc giới thiệu bạn bè.",
								"Mỗi gói liệu trình nên hiển thị rõ cho cả khách và spa: tổng số buổi, đã dùng bao nhiêu, còn lại bao nhiêu, hạn sử dụng và ghi chú tiến triển sau mỗi buổi. Minh bạch này tạo niềm tin, nhất là với gói giá trị cao.",
								"Thời điểm vàng để đặt buổi tiếp theo là ngay khi khách vừa xong buổi hôm nay và đang hài lòng. Lễ tân hoặc hệ thống gợi ý khung giờ phù hợp với khoảng cách liệu trình khuyến nghị, khách chỉ cần gật đầu.",
								"Quản lý liệu trình trong cùng hệ thống đặt lịch giúp mọi thứ liền mạch: đặt buổi, trừ buổi, nhắc hẹn và báo cáo khách sắp hết gói để chăm sóc tiếp nối, không cần thẻ giấy hay bảng tính rời."
							]
						}
					]
				},
				"me-va-be": {
					"heroNote": "Chọn đồ theo tháng tuổi của bé, an toàn đặt lên trước, combo theo giai đoạn giúp mẹ mua một lần đủ dùng.",
					"benefits": [
						{
							"title": "Mẹ tìm đúng đồ theo độ tuổi của bé",
							"body": "Danh mục lọc theo tháng tuổi, cân nặng và giai đoạn phát triển giúp mẹ không phải đoán size hay độ phù hợp, đặc biệt với những món mua lần đầu."
						},
						{
							"title": "Thông tin an toàn rõ ràng, mẹ yên tâm chọn",
							"body": "Chất liệu, độ tuổi khuyến nghị, hướng dẫn sử dụng và lưu ý an toàn hiển thị ngay trên trang sản phẩm. Mẹ quyết định nhanh hơn vì mọi điều cần biết đều ở một chỗ."
						},
						{
							"title": "Combo theo giai đoạn, mua đủ mà không thừa",
							"body": "Combo sơ sinh, ăn dặm hay đi học được đóng gói theo nhu cầu thật của từng giai đoạn, kèm gợi ý số lượng theo tháng tuổi để mẹ không mua thiếu rồi phải đặt lẻ nhiều lần."
						}
					],
					"pains": [
						"Danh mục hàng nghìn món nhưng mẹ không biết món nào hợp tháng tuổi của bé, hỏi tư vấn chờ lâu trong khi bé cần dùng ngay.",
						"Thông tin chất liệu và an toàn nằm rải rác hoặc thiếu hẳn, mẹ đắn đo không dám mua, nhất là với đồ dùng trực tiếp cho bé sơ sinh.",
						"Mua lẻ từng món dễ thiếu hoặc trùng, đến giai đoạn mới lại phải tìm lại từ đầu vì shop không gợi ý theo quá trình lớn lên của bé."
					],
					"solutions": [
						"Bộ lọc theo tháng tuổi, cân nặng, giai đoạn và nhu cầu, kèm trang hướng dẫn chọn đồ cho từng mốc phát triển để mẹ tự chọn đúng.",
						"Chuẩn hóa thông tin sản phẩm: chất liệu, độ tuổi khuyến nghị, cách dùng, cách vệ sinh và lưu ý an toàn, hiển thị nhất quán cho mọi món.",
						"Combo theo giai đoạn và nhắc mua lại đồ tiêu hao theo chu kỳ, gắn với hồ sơ bé để gợi ý luôn khớp tháng tuổi hiện tại."
					],
					"checklist": [
						"Danh mục lọc theo tháng tuổi và giai đoạn của bé được chưa?",
						"Mỗi sản phẩm có chất liệu, độ tuổi khuyến nghị và lưu ý an toàn không?",
						"Đã có combo theo giai đoạn sơ sinh, ăn dặm, đi học chưa?",
						"Có nhắc mua lại đồ tiêu hao theo chu kỳ không?",
						"Hồ sơ bé có lưu tháng tuổi để gợi ý đúng giai đoạn không?"
					],
					"toolTitle": "Kiểm tra tồn kho theo độ tuổi",
					"toolNote": "Nhập số nhóm độ tuổi, số sản phẩm và lượng tồn để ước tính mức độ phủ hàng cho từng giai đoạn của bé. Đây là ước tính tham khảo, nên đối chiếu với báo cáo bán hàng thật của shop.",
					"sideTitle": "Góc đồng hành cùng mẹ và bé",
					"articles": [
						{
							"title": "Chọn đồ theo tháng tuổi: đúng giai đoạn, bé dùng thoải mái hơn",
							"excerpt": "Mỗi mốc tháng tuổi có nhu cầu riêng; chọn đúng giai đoạn giúp bé thoải mái và mẹ đỡ mua thừa.",
							"body": [
								"Bé lớn nhanh theo tháng, và đồ dùng đúng giai đoạn làm khác biệt rõ rệt: quần áo vừa vặn, đồ chơi hợp khả năng vận động, dụng cụ ăn uống hợp kỹ năng của bé. Mẹ chọn đúng ngay từ đầu sẽ đỡ đổi trả và đỡ mua thừa.",
								"Hãy tổ chức danh mục theo các mốc mẹ thường nghĩ tới: sơ sinh, vài tháng đầu, giai đoạn ăn dặm, tập đi và chuẩn bị đi học. Mỗi mốc kèm hướng dẫn ngắn gọn về món cần thiết và món có thể chờ, để mẹ ưu tiên ngân sách hợp lý.",
								"Đừng quên cân nặng và chiều cao bên cạnh tháng tuổi, nhất là với quần áo, bỉm và giày dép. Bảng size rõ ràng kèm cách đo đơn giản giúp mẹ chọn đúng ngay cả khi bé lớn nhanh hơn bạn cùng tuổi.",
								"Khi hồ sơ bé lưu tháng tuổi trong hệ thống, gợi ý sản phẩm và combo tự cập nhật theo quá trình lớn lên. Mẹ cảm thấy shop đồng hành thật sự, và đó là lý do họ quay lại qua nhiều giai đoạn."
							]
						},
						{
							"title": "An toàn sản phẩm cho bé: thông tin rõ ràng là niềm tin của mẹ",
							"excerpt": "Chất liệu, độ tuổi khuyến nghị và hướng dẫn dùng minh bạch giúp mẹ yên tâm và shop xây uy tín lâu dài.",
							"body": [
								"Với đồ cho bé, mẹ mua niềm tin trước khi mua sản phẩm. Thông tin an toàn đầy đủ và dễ hiểu giúp mẹ quyết định yên tâm, đồng thời giảm câu hỏi lặp lại cho đội tư vấn và giảm đổi trả vì dùng sai cách.",
								"Mỗi sản phẩm nên ghi rõ chất liệu, độ tuổi hoặc cân nặng khuyến nghị, cách sử dụng, cách vệ sinh và những lưu ý cần tránh. Nếu sản phẩm có chứng nhận hoặc tiêu chuẩn áp dụng, hãy nêu đúng tên và phạm vi, không nói chung chung.",
								"Hãy trung thực về giới hạn: món nào cần người lớn giám sát khi dùng, món nào không phù hợp cho bé dưới một độ tuổi nhất định. Sự thẳng thắn này không làm giảm doanh số; nó làm tăng uy tín và khách quay lại.",
								"Chuẩn hóa các trường thông tin an toàn trong hệ thống quản trị sản phẩm giúp mọi món hàng đều đầy đủ như nhau, kể cả khi danh mục lên tới hàng nghìn sản phẩm và nhiều nhân viên cùng nhập liệu."
							]
						},
						{
							"title": "Combo theo giai đoạn: mẹ mua một lần, đủ dùng cả mốc",
							"excerpt": "Đóng gói nhu cầu của từng giai đoạn thành combo giúp mẹ tiết kiệm thời gian và shop tăng giá trị đơn hàng tự nhiên.",
							"body": [
								"Mẹ bỉm sữa thiếu thời gian hơn thiếu tiền. Combo theo giai đoạn gom sẵn những món cần thiết của một mốc phát triển, mẹ chỉ cần kiểm tra và đặt một lần, thay vì tìm từng món giữa hàng nghìn sản phẩm.",
								"Combo tốt cần có lý do rõ ràng cho từng món và số lượng gợi ý theo tháng tuổi, ví dụ đồ tiêu hao dùng trong bao lâu. Cho mẹ tùy chỉnh thêm bớt món trong combo sẽ tăng cảm giác chủ động và giảm món thừa không dùng tới.",
								"Giá combo nên minh bạch so với mua lẻ, và ưu đãi nằm ở sự tiện lợi cùng một phần tiết kiệm hợp lý. Ép mua kèm món không liên quan chỉ làm mẹ mất niềm tin vào các combo sau.",
								"Trên hệ thống bán hàng, combo gắn với tồn kho từng món thành phần và hồ sơ tháng tuổi của bé, nên gợi ý luôn đúng giai đoạn và không bán combo khi một món trong đó đã hết hàng."
							]
						}
					]
				},
				"sach-van-phong-pham": {
					"heroNote": "Danh mục lớn mà tìm vẫn nhanh, đơn trường học và doanh nghiệp rõ định mức, báo giá gọn trong một lần gửi.",
					"benefits": [
						{
							"title": "Danh mục lớn nhưng tìm món trong vài giây",
							"body": "Tìm kiếm theo tên, mã, thương hiệu và nhu cầu sử dụng, lọc theo cấp học, phòng ban hay mục đích. Khách gõ không dấu hay viết tắt vẫn ra đúng món cần mua."
						},
						{
							"title": "Đơn trường học, doanh nghiệp theo định mức rõ ràng",
							"body": "Danh sách mua theo lớp, theo phòng ban hoặc theo kỳ được lưu sẵn, số lượng và ngân sách hiển thị rõ. Người phụ trách duyệt nhanh, kế toán đối chiếu dễ."
						},
						{
							"title": "Báo giá sỉ nhanh, biên lợi nhuận nhìn thấy trước",
							"body": "Giá theo bậc số lượng và chiết khấu theo khách hàng được tính sẵn khi lập báo giá. Bạn biết ngay đơn còn lãi bao nhiêu trước khi gửi, không phải tính tay từng dòng."
						}
					],
					"pains": [
						"Hàng nghìn đầu sách và vật phẩm, khách tìm không ra món, nhân viên cũng phải tra cứu thủ công mỗi khi có người hỏi.",
						"Đơn của trường học và doanh nghiệp đến theo đợt lớn, danh sách dài, sai số lượng hoặc trùng món là chuyện thường khi nhập tay.",
						"Báo giá sỉ tính tay từng dòng, chiết khấu chồng chéo, gửi xong mới phát hiện đơn lãi mỏng hoặc lỗ do nhầm giá nhập."
					],
					"solutions": [
						"Danh mục phân loại theo cấp học, môn học, phòng ban và nhu cầu, tìm kiếm chuẩn hóa dấu và từ viết tắt để gõ kiểu gì cũng ra đúng món.",
						"Mẫu danh sách mua theo kỳ học và định mức phòng ban lưu sẵn, khách đặt lại chỉ cần chỉnh số lượng; hệ thống kiểm tra trùng và thiếu trước khi chốt.",
						"Bảng giá theo bậc số lượng, chiết khấu theo nhóm khách và tính biên lợi nhuận ngay trên báo giá, duyệt xong là chuyển thành đơn không nhập lại."
					],
					"checklist": [
						"Tìm kiếm không dấu, viết tắt có ra đúng món không?",
						"Danh mục đã phân theo cấp học, môn học, phòng ban chưa?",
						"Có mẫu danh sách mua theo kỳ học và định mức không?",
						"Báo giá sỉ có tính giá theo bậc và biên lợi nhuận tự động không?",
						"Đơn lớn có kiểm tra trùng món và thiếu hàng trước khi chốt không?"
					],
					"toolTitle": "Tính biên lợi nhuận đơn sỉ",
					"toolNote": "Nhập giá nhập, giá bán và chiết khấu dự kiến để xem biên lợi nhuận của một đơn trường học hoặc doanh nghiệp. Đây là ước tính tham khảo, chưa gồm chi phí giao hàng và vận hành của bạn.",
					"sideTitle": "Góc mua sắm sách & văn phòng phẩm",
					"articles": [
						{
							"title": "Mua theo kỳ học: chuẩn bị sớm, đủ đồ, đỡ cập rập đầu năm",
							"excerpt": "Danh sách theo lớp và kỳ học giúp phụ huynh, nhà trường mua đủ một lần và tránh thiếu đồ phút chót.",
							"body": [
								"Đầu năm học luôn là lúc phụ huynh và nhà trường bận nhất. Danh sách mua theo lớp và kỳ học, chuẩn bị sẵn từ trước, giúp mọi người mua đủ một lần, đúng loại nhà trường yêu cầu và không phải chạy đi bổ sung lẻ tẻ.",
								"Mỗi danh sách nên ghi rõ món, số lượng, quy cách và món nào bắt buộc, món nào tùy chọn. Phụ huynh nhìn vào là hiểu ngay cần mua gì, nhà trường cũng giảm được hàng loạt câu hỏi lặp lại mỗi mùa tựu trường.",
								"Với nhà bán, biết trước nhu cầu theo kỳ giúp nhập hàng đúng thời điểm và đúng số lượng, tránh cảnh cháy hàng món thiết yếu trong khi món ít dùng lại tồn nhiều. Đặt trước theo danh sách còn giúp kho soạn hàng theo lớp nhanh hơn hẳn.",
								"Hệ thống danh mục gắn với mẫu danh sách theo kỳ học biến mùa cao điểm thành quy trình quen thuộc: khách đặt lại danh sách cũ, chỉnh số lượng, và đơn hàng đi thẳng vào khâu soạn giao."
							]
						},
						{
							"title": "Định mức văn phòng phẩm cho doanh nghiệp: đủ dùng, dễ kiểm soát",
							"excerpt": "Định mức theo phòng ban và kỳ giúp doanh nghiệp không thiếu đồ, không lãng phí và đối chiếu chi phí dễ dàng.",
							"body": [
								"Văn phòng phẩm là khoản chi nhỏ nhưng lặp lại liên tục. Có định mức rõ theo phòng ban và theo kỳ, doanh nghiệp luôn đủ đồ dùng, tránh mua thừa tích trữ và biết chính xác chi phí đi đâu mỗi tháng.",
								"Định mức nên dựa trên nhu cầu thật: số nhân viên, tính chất công việc và mức dùng các kỳ trước. Phòng ban dùng nhiều giấy in khác với phòng ban chủ yếu làm việc số; một mức chung cho tất cả thường vừa thiếu vừa thừa.",
								"Quy trình đặt hàng theo định mức cũng nhẹ nhàng hơn: danh sách mẫu có sẵn, người phụ trách chỉ chỉnh số lượng trong hạn mức, cấp quản lý duyệt nhanh vì mọi thứ đã nằm trong khung thống nhất từ đầu.",
								"Với nhà cung cấp, hệ thống lưu định mức và lịch sử đặt theo từng doanh nghiệp giúp báo giá, giao hàng và đối chiếu công nợ đều gọn gàng, biến khách doanh nghiệp thành mối quan hệ dài hạn thay vì từng đơn lẻ."
							]
						},
						{
							"title": "Danh mục lớn mà vẫn dễ tìm: cách sắp xếp để khách không bỏ đi",
							"excerpt": "Phân loại theo nhu cầu thật và tìm kiếm thông minh giúp khách tìm thấy món giữa hàng nghìn đầu hàng.",
							"body": [
								"Danh mục càng lớn càng là lợi thế, miễn là khách tìm thấy món mình cần. Tìm nhanh, đúng món, khách mua ngay; tìm mãi không ra, họ rời đi dù bạn có hàng. Sắp xếp danh mục tốt biến độ lớn thành sức mạnh bán hàng.",
								"Hãy phân loại theo cách khách nghĩ: theo cấp học và môn học với sách, theo phòng ban và mục đích với văn phòng phẩm, kèm bộ lọc thương hiệu, quy cách và khoảng giá. Một món có thể nằm ở nhiều nhóm nếu khách thường tìm theo nhiều cách.",
								"Tìm kiếm cần hiểu cách gõ thật của người Việt: không dấu, viết tắt, sai chính tả nhẹ hay gõ mã hàng. Chuẩn hóa những biến thể này giúp kết quả đúng ngay lần gõ đầu, giảm hẳn câu hỏi nhờ nhân viên tra giúp.",
								"Khi danh mục, tìm kiếm và tồn kho nằm trong cùng hệ thống, món hết hàng được báo rõ kèm gợi ý món thay thế tương đương. Khách vẫn hoàn thành được đơn hàng thay vì bỏ dở giữa chừng."
							]
						}
					]
				},
				"tap-hoa-sieu-thi-mini": {
					"heroNote": "Kệ hàng đầy mà không đọng vốn, hàng sắp hết hạn được xử lý trước khi thành hàng bỏ — đó là cách một tiệm tạp hóa giữ được lãi mỗi ngày.",
					"benefits": [
						{
							"title": "Bớt hàng hết hạn phải bỏ",
							"body": "Hệ thống theo dõi hạn dùng theo từng lô và cảnh báo sớm, để bạn giảm giá, trưng bày ưu tiên hoặc chuyển chi nhánh bán nhanh hơn thay vì phát hiện khi đã quá muộn."
						},
						{
							"title": "Vốn nằm đúng vào hàng bán chạy",
							"body": "Báo cáo hàng nhanh – hàng chậm cho thấy mặt hàng nào quay vòng tốt, mặt hàng nào nằm kệ lâu, để lần nhập sau bạn dồn tiền vào đúng chỗ và cắt bớt hàng chậm."
						},
						{
							"title": "Nhiều chi nhánh, một con số tồn kho",
							"body": "Tồn kho từng chi nhánh cập nhật theo bán hàng và nhập hàng, khách hỏi món nào nhân viên tra được ngay nơi còn hàng, chủ tiệm nhìn được toàn cảnh mà không cần gọi điện hỏi từng nơi."
						}
					],
					"pains": [
						"Hàng hết hạn nằm lẫn trên kệ, chỉ phát hiện khi kiểm kê hoặc khi khách phàn nàn.",
						"Nhập hàng theo cảm tính: món bán chạy thì hết, món bán chậm thì chất đống, vốn bị chôn trên kệ.",
						"Mở thêm chi nhánh là thêm sổ sách; tồn kho mỗi nơi một kiểu, điều chuyển hàng không ai nắm chắc."
					],
					"solutions": [
						"Quản lý theo lô và hạn dùng, cảnh báo hàng sắp hết hạn theo mốc bạn chọn, ưu tiên xuất lô hết hạn trước.",
						"Phân loại hàng nhanh/chậm theo doanh số thật, gợi ý mức nhập và điểm đặt hàng lại để kệ không trống mà kho không phình.",
						"Một hệ thống cho mọi chi nhánh: tồn kho, giá bán, điều chuyển và báo cáo hợp nhất, phân quyền rõ theo từng cửa hàng."
					],
					"checklist": [
						"Mặt hàng nào sắp hết hạn trong tháng này?",
						"Hàng bán chạy có đang hết trên kệ không?",
						"Mặt hàng nào nằm kệ lâu chưa quay vòng?",
						"Chi nhánh nào còn hàng để điều chuyển sang?",
						"Giá bán các chi nhánh có đang thống nhất?"
					],
					"toolTitle": "Thử tính mức tồn kho an toàn",
					"toolNote": "Nhập tốc độ bán và thời gian chờ nhập hàng để ước lượng mức tồn tối thiểu nên giữ, tránh hết hàng bán chạy mà không ôm quá nhiều vốn.",
					"sideTitle": "Kinh nghiệm vận hành tiệm tạp hóa",
					"articles": [
						{
							"title": "Quản lý hạn dùng: xử lý hàng sắp hết hạn trước khi phải bỏ",
							"excerpt": "Hàng hết hạn là khoản lỗ âm thầm của tiệm tạp hóa. Nắm hạn dùng theo lô giúp bạn bán kịp, giảm giá đúng lúc và giữ uy tín với khách.",
							"body": [
								"Lợi ích thấy ngay nhất của việc quản lý hạn dùng là tiền không bị bỏ đi: hàng sắp hết hạn được đưa ra trưng bày trước, giảm giá hoặc combo để bán kịp, thay vì nằm sau kệ đến ngày phải hủy. Khách cũng yên tâm hơn khi không bao giờ mua phải hàng quá hạn.",
								"Cách làm nền tảng là ghi hạn dùng theo từng lô khi nhập hàng, xếp kệ theo nguyên tắc lô hết hạn trước bán trước, và rà soát định kỳ danh sách hàng sắp đến hạn. Với hàng tươi sống hoặc sữa, bánh kẹo hạn ngắn, nhịp rà soát nên dày hơn hàng khô hạn dài.",
								"Khi số mặt hàng lớn dần, sổ tay và trí nhớ không còn đủ. Hệ thống cảnh báo tự động theo mốc ngày bạn chọn, kèm tồn kho từng lô, giúp nhân viên xử lý đúng món cần xử lý mà không phải kiểm tra toàn bộ kệ mỗi ngày.",
								"Bắt đầu đơn giản: chọn nhóm hàng hạn ngắn nhất để theo dõi trước, đặt mốc cảnh báo đủ sớm để còn kịp giảm giá bán, rồi mở rộng dần sang toàn bộ danh mục khi quy trình đã quen."
							]
						},
						{
							"title": "Hàng bán nhanh, hàng bán chậm: nhập sao cho vốn không nằm trên kệ",
							"excerpt": "Cùng một số vốn, tiệm biết rõ hàng nhanh – hàng chậm sẽ quay vòng tốt hơn: kệ đầy món khách cần, kho nhẹ món ít người mua.",
							"body": [
								"Lợi ích lớn nhất là dòng tiền khỏe hơn: tiền nhập hàng quay lại nhanh qua món bán chạy, thay vì nằm im trong những mặt hàng vài tuần mới bán được một ít. Kệ hàng cũng đúng nhu cầu hơn nên khách dễ tìm thấy món mình cần.",
								"Để phân loại, hãy nhìn doanh số bán ra theo từng mặt hàng trong một khoảng thời gian đủ dài, so với lượng tồn đang giữ. Món bán đều và quay vòng nhanh là hàng nhanh; món tồn nhiều mà bán ít là hàng chậm cần giảm nhập hoặc tìm cách đẩy đi.",
								"Với hàng nhanh, đặt mức tồn tối thiểu và điểm đặt hàng lại để không đứt hàng giữa chừng. Với hàng chậm, cân nhắc giảm giá, combo kèm hàng nhanh, hoặc ngừng nhập để giải phóng kệ và vốn cho món tốt hơn.",
								"Lưu ý yếu tố mùa vụ và dịp lễ: một món chậm ngày thường có thể bán rất nhanh vào mùa của nó. Phân loại nên được xem lại định kỳ thay vì cố định một lần cho cả năm."
							]
						},
						{
							"title": "Nhiều chi nhánh tạp hóa: kiểm kê và điều chuyển sao cho khớp số",
							"excerpt": "Tồn kho khớp giữa các chi nhánh giúp bạn điều chuyển đúng nơi cần, giảm thất thoát và biết chính xác mỗi cửa hàng đang lãi lỗ ra sao.",
							"body": [
								"Khi số tồn kho đáng tin, lợi ích đến rất thực tế: chi nhánh này hết hàng thì chuyển từ chi nhánh còn nhiều sang thay vì nhập mới, khách được phục vụ ngay và vốn không bị nhân đôi ở hai nơi.",
								"Muốn khớp số, mọi biến động đều cần được ghi nhận: nhập hàng, bán hàng, điều chuyển, hủy hàng hết hạn hay hư hỏng. Điều chuyển nên có phiếu xuất – nhập rõ ràng để hàng đang trên đường cũng được theo dõi, không biến mất giữa hai cửa hàng.",
								"Kiểm kê định kỳ theo khu vực hoặc theo nhóm hàng giúp phát hiện lệch số sớm, khi còn truy được nguyên nhân, thay vì dồn một lần kiểm kê lớn cuối kỳ đầy sai sót. Chênh lệch lặp lại ở một nhóm hàng thường là dấu hiệu cần xem lại quy trình.",
								"Phân quyền theo chi nhánh cũng quan trọng: nhân viên chỉ thao tác trong phạm vi cửa hàng của mình, chủ tiệm xem được báo cáo hợp nhất. Rõ người, rõ việc thì số liệu mới đáng tin để ra quyết định."
							]
						}
					]
				},
				"nha-thuoc": {
					"heroNote": "Nhà thuốc được khách tin là nơi tư vấn cẩn thận, thuốc rõ lô – rõ hạn, và nhắc đúng lúc người bệnh mạn tính cần tái mua theo chỉ định.",
					"benefits": [
						{
							"title": "Thuốc rõ lô, rõ hạn, an tâm bán",
							"body": "Theo dõi lô và hạn dùng từng mặt hàng, cảnh báo thuốc sắp hết hạn để xử lý đúng quy định, không để thuốc quá hạn đến tay người mua."
						},
						{
							"title": "Khách mạn tính không bị gián đoạn thuốc",
							"body": "Nhắc tái mua đúng kỳ theo đơn và lịch sử mua giúp người bệnh duy trì điều trị liên tục, đồng thời nhắc họ tái khám và hỏi bác sĩ khi có thay đổi bất thường."
						},
						{
							"title": "Tư vấn có hồ sơ, không dựa trí nhớ",
							"body": "Lịch sử mua và ghi chú tư vấn giúp dược sĩ nắm được khách đang dùng gì để tư vấn thận trọng hơn, tránh trùng lặp và luôn khuyên hỏi bác sĩ khi vượt phạm vi nhà thuốc."
						}
					],
					"pains": [
						"Thuốc nhiều lô, nhiều hạn dùng khác nhau; kiểm tra thủ công dễ sót, thuốc sắp hết hạn phát hiện muộn.",
						"Khách bệnh mạn tính quên kỳ tái mua, uống ngắt quãng, quay lại khi thuốc đã hết từ lâu.",
						"Tư vấn dựa vào trí nhớ từng nhân viên, khách gặp người khác là phải kể lại từ đầu, dễ thiếu thông tin quan trọng."
					],
					"solutions": [
						"Quản lý tồn kho theo lô – hạn dùng, ưu tiên xuất lô hết hạn trước, cảnh báo sớm để xử lý theo đúng quy định hiện hành.",
						"Lịch nhắc tái mua theo chu kỳ đơn thuốc, kèm lời nhắc tái khám định kỳ; hệ thống chỉ nhắc lịch, không thay đổi chỉ định của bác sĩ.",
						"Hồ sơ khách hàng và ghi chú tư vấn tập trung, phân quyền truy cập chặt chẽ để thông tin sức khỏe được bảo mật."
					],
					"checklist": [
						"Lô thuốc nào sắp hết hạn cần xử lý?",
						"Khách mạn tính nào đến kỳ tái mua tuần này?",
						"Thuốc theo đơn có đủ tồn cho khách quen?",
						"Ghi chú tư vấn đã được cập nhật đầy đủ chưa?",
						"Thuốc hết hạn đã tách riêng, chờ xử lý đúng quy định?"
					],
					"toolTitle": "Thử tính mức tồn thuốc an toàn",
					"toolNote": "Ước lượng lượng tồn tối thiểu theo tốc độ bán và thời gian chờ nhập, để thuốc thiết yếu không đứt hàng mà vẫn kiểm soát được hạn dùng.",
					"sideTitle": "Vận hành nhà thuốc cẩn trọng và tận tâm",
					"articles": [
						{
							"title": "Quản lý lô và hạn dùng thuốc: nền tảng của nhà thuốc đáng tin",
							"excerpt": "Thuốc rõ nguồn gốc lô, rõ hạn dùng giúp nhà thuốc bán an tâm, xử lý thu hồi nhanh nếu có, và bảo vệ sức khỏe người mua.",
							"body": [
								"Lợi ích đầu tiên là an toàn cho người bệnh: thuốc bán ra luôn còn hạn, đúng lô đã nhập, và nếu nhà sản xuất thông báo thu hồi một lô nào đó, nhà thuốc tra được ngay lô ấy còn bao nhiêu, đã bán cho ai để liên hệ kịp thời.",
								"Quy trình cốt lõi gồm ghi nhận số lô và hạn dùng khi nhập, sắp xếp và xuất bán theo nguyên tắc lô hết hạn trước ra trước, đồng thời tách riêng thuốc hết hạn hoặc hư hỏng khỏi khu vực bán, chờ xử lý theo quy định hiện hành, tuyệt đối không bán ra.",
								"Cảnh báo sớm thuốc sắp hết hạn giúp nhà thuốc chủ động: ưu tiên bán lô gần hạn khi còn phù hợp, làm việc với nhà cung cấp về đổi trả nếu chính sách cho phép, hoặc lên kế hoạch hủy đúng quy trình thay vì để tồn đọng.",
								"Khi danh mục thuốc lớn, phần mềm theo dõi lô – hạn dùng và cảnh báo tự động giảm hẳn nguy cơ sót kiểm tra thủ công. Dù vậy, kiểm tra thực tế trên kệ định kỳ vẫn cần thiết để đối chiếu số liệu với hàng thật."
							]
						},
						{
							"title": "Nhắc tái mua thuốc mạn tính: giúp người bệnh không gián đoạn điều trị",
							"excerpt": "Uống thuốc đều đặn theo chỉ định là yếu tố quan trọng với bệnh mạn tính. Một lời nhắc đúng lúc giúp khách không hết thuốc giữa chừng.",
							"body": [
								"Lợi ích rõ nhất là sự liên tục: người bệnh mạn tính được nhắc trước khi thuốc hết, kịp mua bổ sung hoặc sắp xếp tái khám để được bác sĩ đánh giá và kê đơn tiếp, thay vì tự ý ngưng thuốc vì quên.",
								"Nhà thuốc có thể dựa trên chu kỳ của đơn thuốc và lịch sử mua để hẹn ngày nhắc phù hợp, với sự đồng ý của khách. Lời nhắc nên ngắn gọn, tôn trọng riêng tư, và luôn kèm khuyến nghị: nếu có triệu chứng bất thường hoặc muốn thay đổi cách dùng, hãy hỏi bác sĩ hoặc dược sĩ trước.",
								"Cần nhấn mạnh vai trò giới hạn của việc nhắc lịch: nhà thuốc không tự ý thay đổi liều, không thay thế chẩn đoán hay chỉ định của bác sĩ, và không khuyên khách dùng thêm thuốc ngoài đơn khi chưa được tư vấn chuyên môn đầy đủ.",
								"Khi làm đúng mực, nhắc tái mua vừa giúp người bệnh chăm sóc sức khỏe tốt hơn, vừa xây dựng mối quan hệ tin cậy lâu dài — khách quay lại vì được quan tâm thật sự, không chỉ vì giá."
							]
						},
						{
							"title": "Tư vấn tại nhà thuốc: đúng phạm vi, an toàn cho người mua",
							"excerpt": "Tư vấn tốt giúp khách dùng thuốc đúng cách và biết khi nào cần gặp bác sĩ. Ranh giới rõ ràng chính là điều làm nên uy tín nhà thuốc.",
							"body": [
								"Lợi ích của tư vấn đúng cách là khách hiểu rõ cách dùng, thời điểm dùng và những lưu ý quan trọng của thuốc mình mua, giảm nguy cơ dùng sai, dùng trùng hoặc tự ý kết hợp nhiều loại thuốc không phù hợp.",
								"Một buổi tư vấn thận trọng thường bắt đầu bằng việc hỏi: thuốc dùng cho ai, đang dùng những thuốc nào khác, có tiền sử dị ứng hay bệnh nền gì không, và triệu chứng đã kéo dài bao lâu. Những thông tin này giúp dược sĩ cân nhắc an toàn hơn.",
								"Quan trọng không kém là biết điểm dừng: dấu hiệu nặng, kéo dài, tái phát nhiều lần, hoặc thuộc nhóm cần thận trọng đặc biệt như phụ nữ mang thai, trẻ nhỏ, người cao tuổi nhiều bệnh nền — đều nên được khuyên đi khám bác sĩ thay vì tự mua thuốc điều trị.",
								"Ghi lại nội dung tư vấn chính vào hồ sơ khách, với phân quyền bảo mật, giúp lần sau dược sĩ tiếp nối được câu chuyện thay vì hỏi lại từ đầu. Và nguyên tắc xuyên suốt vẫn là: khi chưa chắc chắn, khuyên khách hỏi bác sĩ."
							]
						}
					]
				},
				"dien-thoai-dien-may": {
					"heroNote": "Khách mua điện thoại, điện máy so cấu hình rất kỹ — cửa hàng trình bày rõ ràng, trả góp minh bạch, bảo hành chu đáo sẽ là nơi khách chốt đơn.",
					"benefits": [
						{
							"title": "So sánh cấu hình dễ, khách chốt nhanh",
							"body": "Bảng cấu hình chuẩn hóa theo từng nhóm máy giúp khách tự so sánh màn hình, chip, bộ nhớ, pin… và nhân viên tư vấn đúng nhu cầu thay vì đọc thuộc lòng thông số."
						},
						{
							"title": "Trả góp minh bạch, thêm khách đủ khả năng mua",
							"body": "Hiển thị rõ số tiền trả trước, kỳ hạn và khoản trả mỗi kỳ ngay trên trang sản phẩm giúp khách tự cân đối ngân sách, cửa hàng bán được máy giá trị cao hơn mà không gây hiểu lầm."
						},
						{
							"title": "Bảo hành rõ ràng, khách quay lại mua tiếp",
							"body": "Tra cứu bảo hành theo số sê-ri, lịch sử sửa chữa và thời hạn còn lại giúp xử lý nhanh, đúng cam kết — trải nghiệm sau bán tốt là lý do khách chọn lại cửa hàng."
						}
					],
					"pains": [
						"Thông số mỗi máy một kiểu trình bày, khách so sánh mệt mỏi, nhân viên tư vấn không thống nhất.",
						"Trả góp tính tay, báo mỗi khách một kiểu, dễ sai số và gây tranh cãi về tổng số tiền phải trả.",
						"Bảo hành tra sổ giấy, không rõ máy còn hạn không, đã sửa những gì, khách chờ đợi và mất niềm tin."
					],
					"solutions": [
						"Danh mục sản phẩm với thuộc tính cấu hình chuẩn theo ngành, bộ lọc và bảng so sánh song song cho khách tự đối chiếu.",
						"Công cụ tính trả góp theo kỳ hạn và mức trả trước, hiển thị tổng chi phí rõ ràng, lưu lại phương án đã báo cho khách.",
						"Quản lý số sê-ri, phiếu bảo hành và lịch sử sửa chữa tập trung, nhắc hạn bảo hành và theo dõi tiến độ xử lý cho khách."
					],
					"checklist": [
						"Cấu hình các máy đã trình bày cùng một chuẩn chưa?",
						"Phương án trả góp đã rõ tổng số tiền phải trả?",
						"Máy bán ra đã ghi số sê-ri và hạn bảo hành?",
						"Phiếu sửa chữa nào đang chờ xử lý quá lâu?",
						"Mẫu máy nào sắp hết hàng hoặc sắp ngừng bán?"
					],
					"toolTitle": "Thử tính biên lợi nhuận từng máy",
					"toolNote": "Nhập giá nhập, giá bán và chi phí kèm theo để thấy biên lãi thật của từng mẫu máy, từ đó quyết định khuyến mãi hay trả góp mà vẫn giữ được lãi.",
					"sideTitle": "Bán điện thoại, điện máy cho khách yên tâm",
					"articles": [
						{
							"title": "So sánh cấu hình đúng nhu cầu: đừng mua thừa, đừng mua thiếu",
							"excerpt": "Cấu hình mạnh nhất chưa chắc hợp nhất. Hiểu nhu cầu sử dụng giúp khách chọn đúng máy và cửa hàng tư vấn được tin cậy hơn.",
							"body": [
								"Lợi ích của việc so sánh theo nhu cầu là khách trả tiền cho đúng thứ mình dùng: người chỉ cần liên lạc, chụp ảnh gia đình và ứng dụng phổ biến sẽ hài lòng với máy tầm trung pin tốt, thay vì tốn thêm cho hiệu năng không bao giờ chạm tới.",
								"Khi so sánh, hãy đặt các máy cạnh nhau theo cùng một bộ tiêu chí: màn hình, hiệu năng, bộ nhớ, camera, pin và khả năng cập nhật phần mềm. Trình bày thống nhất giúp khác biệt thật sự hiện rõ, thay vì bị che bởi cách viết thông số khác nhau.",
								"Nhân viên tư vấn nên bắt đầu từ câu hỏi sử dụng: chơi game nặng không, quay video nhiều không, dùng mấy năm mới đổi máy. Từ đó mới lọc ra vài lựa chọn phù hợp và giải thích đánh đổi của từng máy một cách thẳng thắn.",
								"Với điện máy gia dụng cũng vậy: công suất, dung tích, điện năng tiêu thụ và điều kiện lắp đặt quan trọng không kém giá bán. So sánh đầy đủ từ đầu giúp khách tránh chi phí phát sinh và thất vọng sau khi mua."
							]
						},
						{
							"title": "Trả góp minh bạch: khách hiểu rõ tổng số tiền trước khi ký",
							"excerpt": "Trả góp giúp khách sở hữu máy tốt hơn trong khả năng chi trả — miễn là mọi con số được trình bày rõ ràng ngay từ đầu.",
							"body": [
								"Lợi ích của trả góp minh bạch là cả hai bên đều yên tâm: khách biết chính xác mình trả trước bao nhiêu, mỗi kỳ bao nhiêu, tổng cộng bao nhiêu; cửa hàng giảm hẳn tranh cãi và mất niềm tin về sau.",
								"Một phương án trả góp rõ ràng cần nêu đủ: giá máy, số tiền trả trước, số tiền vay hoặc còn lại, kỳ hạn, khoản trả mỗi kỳ, các loại phí nếu có và tổng số tiền phải trả đến khi kết thúc. Thiếu bất kỳ con số nào cũng dễ gây hiểu lầm.",
								"Khách nên được so sánh vài kỳ hạn khác nhau để thấy đánh đổi giữa khoản trả mỗi kỳ và tổng chi phí, rồi chọn phương án hợp với thu nhập của mình. Tư vấn có trách nhiệm là không đẩy khách vào kỳ hạn vượt khả năng chi trả.",
								"Lưu lại phương án đã báo và hợp đồng đã ký theo từng khách giúp việc tra cứu, nhắc kỳ thanh toán và xử lý thắc mắc về sau nhanh chóng, rõ ràng cho cả hai phía."
							]
						},
						{
							"title": "Bảo hành và đổi trả rõ ràng: lý do khách quay lại cửa hàng",
							"excerpt": "Máy móc khó tránh lúc trục trặc. Cách cửa hàng xử lý bảo hành mới là điều khách nhớ và kể cho người khác.",
							"body": [
								"Lợi ích của chính sách bảo hành rõ ràng là khách mua yên tâm ngay từ đầu: biết máy được bảo hành bao lâu, điều kiện nào được đổi trả, quy trình xử lý mất bao lâu và liên hệ ở đâu khi cần.",
								"Cửa hàng nên công bố chính sách bằng ngôn ngữ dễ hiểu, ghi rõ trên hóa đơn hoặc phiếu bảo hành: thời hạn, phạm vi bảo hành, trường hợp không thuộc bảo hành và cam kết thời gian xử lý. Mập mờ ở khâu này là nguồn gốc của hầu hết tranh cãi.",
								"Về vận hành, tra cứu theo số sê-ri giúp nhân viên xác định ngay máy còn hạn bảo hành hay không, đã từng sửa gì, tránh từ chối oan hoặc nhận bảo hành sai. Cập nhật tiến độ cho khách trong lúc chờ cũng giảm đáng kể sự sốt ruột.",
								"Một lần xử lý bảo hành chu đáo thường giữ được khách cho nhiều lần mua sau, từ phụ kiện đến máy mới cho cả gia đình. Hậu mãi tốt không phải chi phí thừa, mà là khoản đầu tư vào uy tín."
							]
						}
					]
				},
				"vat-lieu-xay-dung": {
					"heroNote": "Báo giá theo từng công trình, giao đúng hẹn từng đợt, công nợ rõ từng khách — đó là cách nhà cung cấp vật liệu giữ được thầu và chủ nhà lâu dài.",
					"benefits": [
						{
							"title": "Báo giá theo công trình, khách dễ duyệt",
							"body": "Báo giá tách rõ từng hạng mục, khối lượng, đơn giá và điều kiện giao hàng giúp chủ nhà, nhà thầu so sánh và duyệt nhanh, giảm mặc cả vòng vo vì mọi thứ đã minh bạch."
						},
						{
							"title": "Giao hàng đúng tiến độ thi công",
							"body": "Lịch giao theo từng đợt thi công, kèm xác nhận và chứng từ rõ ràng, giúp công trình không chờ vật liệu, bãi tập kết không quá tải và hao hụt được kiểm soát."
						},
						{
							"title": "Công nợ rõ ràng, thu tiền không ngại va chạm",
							"body": "Sổ công nợ theo từng khách, từng công trình, đối chiếu được từng phiếu giao giúp việc nhắc thanh toán dựa trên số liệu chung, giữ quan hệ làm ăn lâu dài."
						}
					],
					"pains": [
						"Báo giá viết tay hoặc bảng tính rời rạc, mỗi lần sửa một bản, khách và cửa hàng không chắc bản nào là bản cuối.",
						"Giao hàng theo trí nhớ và cuộc gọi, công trình chờ vật liệu hoặc hàng dồn ứ, thất thoát khó truy.",
						"Công nợ ghi sổ, cuối kỳ đối chiếu lệch nhau, nhắc nợ thành tranh cãi và mất khách quen."
					],
					"solutions": [
						"Báo giá theo công trình có phiên bản, hạng mục và điều kiện rõ ràng; khách duyệt bản nào, hệ thống lưu bản đó làm căn cứ giao hàng.",
						"Kế hoạch giao hàng theo đợt, phiếu giao – nhận ký xác nhận, theo dõi trạng thái từng chuyến và tồn kho bãi.",
						"Công nợ tự động cộng dồn từ phiếu giao và thanh toán, báo cáo tuổi nợ và nhắc hạn dựa trên số liệu hai bên cùng nhìn thấy."
					],
					"checklist": [
						"Báo giá công trình đã tách hạng mục, khối lượng rõ chưa?",
						"Lịch giao đợt tới đã khớp tiến độ thi công?",
						"Phiếu giao đã có ký nhận đầy đủ chưa?",
						"Khách nào công nợ sắp đến hạn thanh toán?",
						"Tồn kho bãi còn đủ cho các công trình đang chạy?"
					],
					"toolTitle": "Thử lập báo giá vật liệu nhanh",
					"toolNote": "Chọn hạng mục, nhập khối lượng để ước lượng tổng báo giá theo công trình, làm căn cứ trao đổi ban đầu trước khi khảo sát chi tiết.",
					"sideTitle": "Kinh nghiệm cung cấp vật liệu xây dựng",
					"articles": [
						{
							"title": "Báo giá vật liệu theo công trình: rõ hạng mục, dễ duyệt, ít phát sinh",
							"excerpt": "Một báo giá tách rõ hạng mục và điều kiện giúp chủ nhà, nhà thầu quyết định nhanh và giảm tranh cãi khi thi công thực tế.",
							"body": [
								"Lợi ích lớn nhất của báo giá theo công trình là khách nhìn thấy toàn cảnh chi phí ngay từ đầu: từng hạng mục vật liệu, khối lượng dự kiến, đơn giá, chi phí vận chuyển và điều kiện thanh toán, thay vì nhận một con số tổng khó kiểm chứng.",
								"Báo giá tốt cần ghi rõ những gì đã bao gồm và chưa bao gồm, thời hạn hiệu lực của đơn giá, cách xử lý khi khối lượng thực tế chênh lệch so với dự kiến. Vật liệu xây dựng biến động giá theo thời gian nên mốc hiệu lực càng rõ càng tránh hiểu lầm.",
								"Khi khách yêu cầu thay đổi chủng loại hoặc khối lượng, hãy phát hành phiên bản báo giá mới thay vì sửa chồng lên bản cũ. Lịch sử phiên bản giúp hai bên luôn biết mình đang thống nhất ở bản nào.",
								"Cuối cùng, báo giá được duyệt nên trở thành căn cứ cho kế hoạch giao hàng và đối chiếu công nợ sau này. Một sợi dây xuyên suốt từ báo giá đến phiếu giao giúp mọi con số về sau đều truy được nguồn gốc."
							]
						},
						{
							"title": "Giao vật liệu đúng tiến độ: công trình không chờ, bãi không quá tải",
							"excerpt": "Giao theo đợt thi công thay vì dồn một lần giúp giảm hao hụt, giữ chất lượng vật liệu và giữ nhịp thi công ổn định.",
							"body": [
								"Lợi ích thấy rõ nhất là tiến độ: vật liệu đến đúng lúc cần dùng, đội thi công không phải chờ, trong khi bãi tập kết không bị chất đống gây hư hỏng, thất thoát hoặc cản trở mặt bằng.",
								"Để làm được, kế hoạch giao nên bám theo các mốc thi công chính, thống nhất trước thời gian giao, điểm tập kết và người nhận tại công trình. Mỗi chuyến giao có phiếu ghi rõ chủng loại, khối lượng và ký nhận của hai bên.",
								"Một số vật liệu nhạy cảm với thời tiết và thời gian lưu bãi, như xi măng hay vật liệu dễ ẩm, càng cần giao sát thời điểm sử dụng và bảo quản đúng cách tại công trình. Giao sớm quá mức có thể làm giảm chất lượng trước khi thi công.",
								"Khi có thay đổi tiến độ, việc cập nhật lịch giao kịp thời và thông báo cho cả lái xe, kho bãi lẫn đội thi công giúp tránh chuyến xe đến nơi mà không ai nhận, hoặc công trình chờ mà hàng chưa xuất."
							]
						},
						{
							"title": "Quản lý công nợ vật liệu: rõ số liệu, giữ quan hệ làm ăn",
							"excerpt": "Bán chịu là thông lệ trong ngành xây dựng. Công nợ minh bạch theo từng công trình giúp thu tiền đúng hạn mà không làm mất khách.",
							"body": [
								"Lợi ích của công nợ rõ ràng là việc nhắc thanh toán trở thành đối chiếu số liệu thay vì tranh cãi trí nhớ: mỗi khoản nợ gắn với phiếu giao cụ thể, ngày giao, khối lượng và người ký nhận.",
								"Nên thống nhất ngay từ đầu hạn mức và kỳ hạn thanh toán cho từng khách, gắn với tiến độ công trình nếu phù hợp. Điều khoản rõ ràng từ đầu giúp cả hai bên chủ động dòng tiền, tránh bất ngờ khi đến hạn.",
								"Báo cáo tuổi nợ cho thấy khoản nào sắp đến hạn, khoản nào đã quá hạn và quá bao lâu, để ưu tiên xử lý đúng chỗ. Nhắc nợ sớm, lịch sự và kèm bảng đối chiếu chi tiết thường hiệu quả hơn nhắc dồn dập khi đã quá hạn lâu.",
								"Khi số liệu hai bên khớp nhau, quan hệ làm ăn được giữ vững và khách sẵn sàng đặt hàng cho công trình tiếp theo. Uy tín thanh toán rõ ràng cũng là lợi thế cạnh tranh thật sự trong ngành này."
							]
						}
					]
				},
				"noi-that-gia-dung": {
					"heroNote": "Khách mua nội thất mua bằng mắt trước, bằng niềm tin sau — hình ảnh đẹp đi cùng báo giá cấu hình rõ ràng và tiến độ minh bạch sẽ chốt được đơn giá trị cao.",
					"benefits": [
						{
							"title": "Báo giá theo cấu hình, khách tự cân đối ngân sách",
							"body": "Tách rõ vật liệu, kích thước, phụ kiện và công lắp đặt trong báo giá giúp khách chọn phương án hợp túi tiền mà vẫn hiểu mình nhận được gì."
						},
						{
							"title": "Tiến độ rõ ràng, khách không phải hỏi dồn",
							"body": "Cập nhật các mốc sản xuất, giao hàng, lắp đặt cho khách theo dõi giúp giảm cuộc gọi hỏi tiến độ và xây dựng cảm giác được tôn trọng trong suốt quá trình chờ."
						},
						{
							"title": "Nghiệm thu bài bản, ít tranh cãi sau bàn giao",
							"body": "Biên bản nghiệm thu kèm hình ảnh hiện trạng và danh mục kiểm tra giúp hai bên thống nhất chất lượng tại thời điểm bàn giao, bảo hành về sau cũng rõ căn cứ."
						}
					],
					"pains": [
						"Báo giá một con số tổng, khách không biết tiền nằm ở vật liệu hay công thợ, so sánh với nơi khác rất khó.",
						"Đơn hàng sản xuất theo yêu cầu kéo dài nhiều tuần, khách không biết đang ở khâu nào, liên tục gọi hỏi.",
						"Bàn giao không nghiệm thu kỹ, vết xước hay lỗi nhỏ phát hiện sau thành tranh cãi ai chịu trách nhiệm."
					],
					"solutions": [
						"Báo giá cấu hình theo từng hạng mục với lựa chọn vật liệu, phụ kiện và phương án thay thế, lưu phiên bản khách đã duyệt.",
						"Theo dõi đơn hàng theo mốc: duyệt thiết kế, sản xuất, giao hàng, lắp đặt; tự động thông báo cho khách khi qua mốc mới.",
						"Quy trình nghiệm thu với checklist, hình ảnh và chữ ký xác nhận, gắn với hồ sơ bảo hành của từng sản phẩm."
					],
					"checklist": [
						"Báo giá đã tách vật liệu, phụ kiện, lắp đặt chưa?",
						"Kích thước và màu sắc khách duyệt đã chốt văn bản?",
						"Đơn hàng đang ở mốc sản xuất nào?",
						"Lịch giao và lắp đặt đã hẹn với khách chưa?",
						"Biên bản nghiệm thu và bảo hành đã sẵn sàng?"
					],
					"toolTitle": "Thử ước lượng báo giá nội thất",
					"toolNote": "Chọn hạng mục, vật liệu và kích thước để ước lượng khoảng chi phí ban đầu, trước khi khảo sát thực tế và báo giá chi tiết.",
					"sideTitle": "Kinh nghiệm làm nội thất được khách tin tưởng",
					"articles": [
						{
							"title": "Báo giá nội thất theo cấu hình: khách hiểu tiền của mình đi đâu",
							"excerpt": "Tách rõ vật liệu, phụ kiện và công lắp đặt giúp khách chọn phương án vừa ngân sách mà không đánh đổi chất lượng một cách mù mờ.",
							"body": [
								"Lợi ích rõ nhất là khách chủ động được ngân sách: khi báo giá tách từng hạng mục, khách có thể nâng cấp phần mình coi trọng, như mặt đá bếp hay phụ kiện tủ, và tiết kiệm ở phần ít ảnh hưởng trải nghiệm.",
								"Một báo giá cấu hình đầy đủ nên nêu vật liệu chính, vật liệu bề mặt, loại phụ kiện, kích thước, số lượng, chi phí vận chuyển và lắp đặt, cùng thời gian bảo hành cho từng phần. Những chi tiết này là căn cứ để so sánh công bằng giữa các phương án.",
								"Khi khách muốn giảm chi phí, hãy đưa phương án thay thế kèm đánh đổi cụ thể: vật liệu khác nhau ở độ bền, cảm giác sử dụng và bảo trì ra sao. Tư vấn thẳng thắn về đánh đổi giúp khách quyết định tự tin và ít hối tiếc sau lắp đặt.",
								"Phiên bản báo giá khách duyệt cần được lưu lại làm căn cứ sản xuất. Mọi thay đổi sau đó nên được xác nhận lại bằng văn bản kèm chênh lệch chi phí, tránh hiểu lầm khi bàn giao."
							]
						},
						{
							"title": "Theo dõi tiến độ đơn nội thất: chờ đợi mà vẫn yên tâm",
							"excerpt": "Đơn nội thất theo yêu cầu cần thời gian sản xuất. Cập nhật tiến độ chủ động biến thời gian chờ thành trải nghiệm được chăm sóc.",
							"body": [
								"Lợi ích của cập nhật tiến độ là khách yên tâm sắp xếp cuộc sống: biết khi nào giao hàng, lắp đặt để chuẩn bị mặt bằng, xin nghỉ ở nhà đón thợ, thay vì bị động chờ một cuộc gọi bất ngờ.",
								"Các mốc đáng thông báo thường gồm: chốt thiết kế và kích thước, bắt đầu sản xuất, hoàn thiện bề mặt, kiểm tra chất lượng, hẹn giao và lắp đặt. Mỗi mốc một thông báo ngắn gọn, kèm hình ảnh thực tế nếu có, tạo cảm giác minh bạch.",
								"Nếu tiến độ chậm hơn dự kiến, thông báo sớm kèm lý do và mốc mới luôn tốt hơn im lặng. Khách thường thông cảm với sự cố được nói thẳng, nhưng mất niềm tin khi phải tự gọi hỏi nhiều lần mới biết tin.",
								"Về phía xưởng và cửa hàng, bảng tiến độ tập trung giúp phát hiện đơn nào đang tắc ở khâu nào, ưu tiên xử lý trước khi thành chậm trễ với khách. Quản trị tốt bên trong là tiền đề của trải nghiệm tốt bên ngoài."
							]
						},
						{
							"title": "Nghiệm thu và bàn giao nội thất: kỹ từ đầu, nhẹ về sau",
							"excerpt": "Một buổi nghiệm thu bài bản bảo vệ cả khách lẫn đơn vị thi công, và là điểm khởi đầu rõ ràng cho thời gian bảo hành.",
							"body": [
								"Lợi ích của nghiệm thu kỹ là mọi vấn đề được phát hiện và thống nhất ngay tại chỗ: bề mặt, khe hở, độ êm của cánh tủ, ray trượt, màu sắc so với mẫu đã duyệt. Sửa ngay lúc đội lắp đặt còn ở hiện trường luôn nhanh và rẻ hơn quay lại sau.",
								"Checklist nghiệm thu nên đi theo từng hạng mục trong báo giá đã duyệt, kèm hình ảnh hiện trạng chụp tại thời điểm bàn giao. Biên bản ghi rõ những điểm đạt, điểm cần khắc phục và thời hạn xử lý nếu có.",
								"Khách cũng nên được hướng dẫn sử dụng và bảo quản cơ bản: cách vệ sinh bề mặt, tránh ẩm và nhiệt trực tiếp, giới hạn tải của kệ, ngăn kéo. Hướng dẫn ngắn gọn, dễ nhớ giúp sản phẩm bền đẹp lâu hơn và giảm lỗi do dùng sai cách.",
								"Cuối cùng, thông tin bảo hành cần rõ ràng: thời hạn, phạm vi, cách liên hệ khi cần hỗ trợ. Bàn giao chu đáo khép lại đơn hàng bằng ấn tượng tốt — thứ khiến khách giới thiệu bạn bè, người thân."
							]
						}
					]
				},
				"gara-o-to-xe-may": {
					"heroNote": "Khách đến gara vì tin tay nghề và sự rõ ràng: đặt lịch nhanh, báo giá trước khi sửa, lịch sử xe minh bạch là cách giữ khách qua từng kỳ bảo dưỡng.",
					"benefits": [
						{
							"title": "Đặt lịch bảo dưỡng nhanh, không chờ đợi",
							"body": "Khách chọn khung giờ phù hợp, gara chuẩn bị sẵn khoang sửa và phụ tùng cần thiết, xe vào là làm ngay thay vì xếp hàng chờ đến lượt."
						},
						{
							"title": "Nhắc kỳ bảo dưỡng đúng lúc, xe bền hơn",
							"body": "Nhắc theo số km hoặc thời gian giúp khách không bỏ lỡ các mốc thay dầu, kiểm tra phanh, lốp… giữ xe an toàn và tránh hư hỏng lớn tốn kém về sau."
						},
						{
							"title": "Lịch sử xe rõ ràng, báo giá được tin tưởng",
							"body": "Hồ sơ từng lần sửa chữa, phụ tùng đã thay và chi phí giúp khách hiểu vì sao cần làm hạng mục mới, gara tư vấn dựa trên dữ liệu thật của chính chiếc xe."
						}
					],
					"pains": [
						"Khách đến dồn cùng lúc, khoang sửa quá tải, xe chờ lâu và lịch hẹn miệng dễ bị quên hoặc trùng.",
						"Khách quên kỳ bảo dưỡng, xe chạy quá hạn thay dầu, kiểm tra an toàn bị bỏ qua đến khi hỏng mới sửa.",
						"Lịch sử sửa chữa nằm trong sổ hoặc trí nhớ thợ, khách không rõ đã thay gì, nghi ngờ bị vẽ thêm hạng mục."
					],
					"solutions": [
						"Đặt lịch theo khoang sửa và khung giờ, xác nhận tự động cho khách, điều phối công việc thợ theo lịch đã chốt.",
						"Nhắc kỳ bảo dưỡng theo km và thời gian, kèm hạng mục dự kiến để khách chủ động sắp xếp thời gian và chi phí.",
						"Hồ sơ xe tập trung: lịch sử sửa chữa, phụ tùng, bảo hành từng hạng mục và báo giá duyệt trước khi thi công."
					],
					"checklist": [
						"Lịch hẹn hôm nay đã phân khoang và thợ chưa?",
						"Xe nào sắp đến kỳ bảo dưỡng cần nhắc khách?",
						"Báo giá sửa chữa đã được khách duyệt chưa?",
						"Phụ tùng cần cho lịch hẹn đã sẵn sàng chưa?",
						"Xe sửa xong đã kiểm tra và thông báo khách nhận?"
					],
					"toolTitle": "Thử đặt lịch bảo dưỡng",
					"toolNote": "Chọn loại xe, hạng mục bảo dưỡng và khung giờ mong muốn để xem cách đặt lịch hoạt động trước khi gara áp dụng chính thức.",
					"sideTitle": "Kinh nghiệm vận hành gara được khách tin",
					"articles": [
						{
							"title": "Đặt lịch bảo dưỡng hiệu quả: khách không chờ, gara không quá tải",
							"excerpt": "Lịch hẹn rõ ràng theo khoang sửa giúp gara phục vụ được nhiều xe hơn trong ngày mà khách nào cũng được chăm sóc đúng hẹn.",
							"body": [
								"Lợi ích đầu tiên là thời gian của khách được tôn trọng: đến đúng giờ hẹn, xe được đưa vào khoang sửa ngay, biết trước dự kiến bao lâu xong để sắp xếp công việc. Trải nghiệm này là lý do khách chọn gara có lịch hẹn thay vì nơi đến rồi chờ.",
								"Để lịch hẹn chạy tốt, gara cần ước lượng thời gian cho từng hạng mục phổ biến, giữ một phần công suất cho xe phát sinh khẩn cấp, và xác nhận lại với khách trước giờ hẹn. Phụ tùng cho các hạng mục đã đặt nên được chuẩn bị sẵn.",
								"Khi khách đến trễ hoặc hủy lịch, việc cập nhật ngay giúp gara nhận xe khác vào chỗ trống thay vì để khoang sửa ngồi không. Ngược lại, phát sinh thêm hạng mục trong lúc sửa cần báo lại thời gian hoàn thành mới cho khách.",
								"Sau một thời gian, dữ liệu lịch hẹn cho thấy khung giờ nào đông, hạng mục nào thường kéo dài hơn dự kiến, giúp gara điều chỉnh nhân sự và cách ước lượng thời gian ngày càng chính xác."
							]
						},
						{
							"title": "Nhắc kỳ bảo dưỡng định kỳ: phòng hỏng lớn bằng chăm sóc nhỏ đúng lúc",
							"excerpt": "Bảo dưỡng đúng kỳ giúp xe an toàn, bền và tiết kiệm hơn sửa chữa khi đã hỏng. Một lời nhắc đúng lúc mang lại lợi ích cho cả khách lẫn gara.",
							"body": [
								"Lợi ích lớn nhất là an toàn và chi phí: thay dầu, kiểm tra phanh, lốp, ắc quy đúng kỳ giúp phát hiện mòn hỏng sớm, khi xử lý còn đơn giản, thay vì để thành sự cố giữa đường hoặc hư hỏng lan sang bộ phận khác.",
								"Chu kỳ nhắc nên dựa trên khuyến nghị của nhà sản xuất xe, kết hợp số km đã chạy và thời gian kể từ lần bảo dưỡng trước — yếu tố nào đến trước thì nhắc theo yếu tố đó. Xe ít chạy vẫn cần kiểm tra theo thời gian vì dầu và cao su lão hóa theo năm tháng.",
								"Lời nhắc hiệu quả thường nêu rõ hạng mục dự kiến và khoảng thời gian thực hiện, để khách chủ động sắp xếp. Tránh nhắc quá dày gây phiền; nhắc đúng lúc, ngắn gọn và kèm lựa chọn đặt lịch ngay là đủ.",
								"Với gara, nhắc kỳ đều đặn tạo dòng khách ổn định thay vì phụ thuộc xe hỏng mới đến, đồng thời xây dựng hình ảnh người đồng hành chăm sóc xe lâu dài chứ không chỉ là nơi sửa chữa khi có sự cố."
							]
						},
						{
							"title": "Lịch sử xe và báo giá trước khi sửa: minh bạch tạo niềm tin",
							"excerpt": "Khách yên tâm nhất khi biết xe mình đã làm gì, sắp cần làm gì và chi phí bao nhiêu — trước khi bất kỳ con ốc nào được tháo ra.",
							"body": [
								"Lợi ích của hồ sơ xe đầy đủ là mọi tư vấn đều có căn cứ: phụ tùng nào đã thay khi nào, hạng mục nào sắp đến hạn, lỗi nào từng xuất hiện. Khách thấy rõ mình không bị đề xuất làm lại việc vừa mới làm.",
								"Quy trình minh bạch bắt đầu bằng kiểm tra và báo giá chi tiết từng hạng mục, tách rõ phụ tùng và công thợ, rồi chỉ thi công sau khi khách duyệt. Phát sinh trong lúc sửa cần dừng lại báo lại và chờ xác nhận, không tự ý làm thêm.",
								"Sau sửa chữa, hóa đơn và hồ sơ cập nhật những gì đã làm, bảo hành cho từng hạng mục và mốc bảo dưỡng tiếp theo. Phụ tùng cũ tháo ra nên được cho khách xem hoặc trả lại nếu khách yêu cầu — một thói quen nhỏ nhưng xây niềm tin lớn.",
								"Về lâu dài, lịch sử xe còn giúp ích khi khách bán lại xe: hồ sơ bảo dưỡng đầy đủ là bằng chứng xe được chăm sóc tốt. Gara giữ hồ sơ bài bản đang trao cho khách một giá trị vượt xa lần sửa chữa trước mắt."
							]
						}
					]
				}
			}
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"hubs": {
				"bat-dong-san": {
					"heroNote": "From project inventory and land plots to townhouses for rent: buyers filter by area, price and clear legal status, and your sales team receives leads tied to the exact property they viewed.",
					"benefits": [
						{
							"title": "Buyers shortlist the right property, so agents stop wasting viewings",
							"body": "Filters by district, price range, area, rooms, orientation and legal status sit right on the project page. Enquiries arrive after buyers have seen floor plans, real photos and location, so the first call goes straight to real needs instead of starting over."
						},
						{
							"title": "One source of truth for inventory, no two agents pitching a reserved unit",
							"body": "Every unit, plot or premises carries a status — available, held, deposited, sold — maintained in admin and reflected on the website. When a status changes, the listing updates with it, so agents stop asking each other in chat groups."
						},
						{
							"title": "Project pages credible enough for buyers to leave their number",
							"body": "Legal documents, construction progress, amenities, floor plans per unit type and reference pricing are presented clearly, with a loan and tax estimator alongside. Buyers understand what they will pay before meeting an agent, so viewing appointments are better qualified."
						}
					],
					"pains": [
						"Listings are scattered across channels with different prices and statuses, so buyers call about units sold long ago.",
						"Leads arrive by message and phone with no link to a specific property; agents cannot tell which project a buyer wants, and leads vanish when staff leave.",
						"Legal files, floor plans and price lists are sent to each buyer by hand; one correction means resending everywhere, and inconsistent information erodes trust."
					],
					"solutions": [
						"Centralised inventory by project, zone, block and unit; the website, listing pages and admin all share the same status and price data.",
						"Every contact form, call button and viewing booking records the unit code, traffic source and assigned agent in the CRM, with follow-up reminders.",
						"A versioned project document library: legal files, floor plans and price lists are updated once in admin, and every project page and buyer handout pulls the latest version."
					],
					"checklist": [
						"Inventory by project/block/unit with available – held – deposited – sold statuses",
						"Search and filters by area, price, size and legal status that work with or without Vietnamese diacritics",
						"Project pages with floor plans, progress, amenities, map location and legal documents",
						"Lead CRM tied to unit codes, agent assignment by area and viewing reminders",
						"Loan, tax and transfer-fee estimator right on the listing page"
					],
					"toolTitle": "Quick loan and transfer tax estimator",
					"toolNote": "Enter the property price, loan ratio, interest rate and term to see the monthly repayment, plus an estimate of the 2% personal income tax and 0.5% registration fee on transfer. Figures are for cash-flow planning and do not replace a bank quote or a tax authority notice.",
					"sideTitle": "Property law & tax: read before you commit",
					"articles": [
						{
							"title": "Real Estate Business Law 2023: business and brokerage conditions",
							"excerpt": "Understanding company, project-disclosure and broker-certificate requirements helps agencies operate transparently and gives buyers confidence to list and transact.",
							"body": [
								"The biggest gain for businesses and buyers is transparency: the Real Estate Business Law No. 29/2023/QH15 (promulgated 28 Nov 2023, with effect brought forward to 1 Aug 2024 by amending Law No. 43/2024/QH15) makes disclosure of information about properties and projects offered for business a mandatory condition. When project, legal and transaction information is public, buyers can verify before paying a deposit and businesses face fewer disputes later.",
								"On business conditions, organisations and individuals trading in real estate must in principle establish an enterprise under enterprise law; small-scale individual traders in the excepted cases must declare and pay tax as prescribed. Enterprises developing projects must also maintain an owner's-equity ratio against total investment capital based on the project's land-use scale, with enough capital allocated when running several projects at once.",
								"For brokerage, a brokerage service enterprise must have operating regulations, adequate facilities and equipment, at least one individual holding a brokerage certificate, and must send its enterprise information to the provincial management authority for publication on the housing and real-estate market information system before operating. Individual brokers must hold a practising certificate and practise within a trading-floor or brokerage enterprise, rather than independently as before.",
								"In daily operations, agencies should publish company information, broker certificates and each project's legal file on their website in the same disclosure spirit. This article is a reference summary of public legal texts and does not replace legal advice for a specific transaction; before signing, check the original text and consult the management authority or a lawyer."
							]
						},
						{
							"title": "Land Law 2024: when is a land use right eligible for transfer?",
							"excerpt": "Checking the five core conditions before paying a deposit helps buyers avoid void transactions and sellers complete the transfer smoothly the first time.",
							"body": [
								"The practical benefit of knowing the transfer conditions is avoiding lost deposits and wasted time: Land Law No. 31/2024/QH15 (effective 1 Aug 2024) sets out in Article 45 the general conditions for a land user to transfer, gift, lease, mortgage or contribute capital with land use rights. Meeting them from the start lets the transfer file proceed in one pass instead of being returned repeatedly.",
								"The five core conditions are: holding a land use right certificate (or the corresponding certificate), except for statutory cases such as inheritance; the land is not in dispute, or any dispute has been resolved by an effective decision or judgment; the land use right is not distrained or subject to judgment-enforcement security measures; it is still within the land-use term; and it is not subject to emergency interim measures. Missing any one can make the transaction unrecognised.",
								"Beyond the general conditions, each land type and party has its own requirements: agricultural land, annually-paid leased land, or serviced land within a project all carry extra conditions under the Land Law, the Real Estate Business Law and the Housing Law. Transferees may also be restricted by land type or party status, so both buyer and seller sides need checking.",
								"When listing on a website, agencies should state certificate status and the legal points already checked so buyers can screen remotely. This article is a reference summary only and does not replace legal advice; for a specific plot, verify the file at the land registration authority where the land is located before paying a deposit."
							]
						},
						{
							"title": "Taxes and fees on property transfer: 2% personal income tax, 0.5% registration fee",
							"excerpt": "Knowing in advance who pays what, and on which price, helps both sides agree a transparent final price with no arguments at the notary office.",
							"body": [
								"Preparing for taxes and fees in advance is the simplest way to keep a transaction from stalling at the final step: when an individual transfers real estate, personal income tax equals 2% of the transfer price, in principle paid by the seller, unless the contract agrees the buyer pays on the seller's behalf or an exemption applies. The transfer price is the contract price, but if it is stated below the provincial land price table, the tax authority calculates on the table price.",
								"The buyer, when registering ownership or use rights, pays a registration fee for houses and land of 0.5% of the fee-calculation price under Decree 10/2022/ND-CP. That price is based on the local land price table and house prices, and if the contract price is higher, the contract price applies under the current amended rules. Beyond these two items there are notary fees, file appraisal fees and certificate issuance fees per local schedules.",
								"Some cases are exempt from personal income tax when all conditions are met, typically transfers between family members in statutory relationships, or an individual transferring their sole house or residential land in Vietnam. Exemption conditions are strict and taxpayers must self-declare and take responsibility for their eligibility, so never assume an exemption without careful checking.",
								"On a website, a tax-and-fee estimator beside each listing helps buyers gauge the total cash needed and helps agents advise consistently. This article is a reference summary of public texts and does not replace tax or legal advice; the official tax amount is determined by the tax authority on the specific file at transfer time."
							]
						}
					]
				},
				"dang-tin-rao-vat": {
					"heroNote": "A classifieds platform where sellers post in minutes, buyers filter exactly what they need by area and price, and you collect listing-package and boost fees automatically.",
					"benefits": [
						{
							"title": "Sellers self-serve, so your team stops entering listings for them",
							"body": "Posting forms adapt to each category: vehicles ask for year and mileage, property for area and legal status, jobs for salary and location. Sellers fill the right fields, listings go live after moderation, and staff only handle flagged posts instead of retyping every ad."
						},
						{
							"title": "Listing-package and boost revenue runs itself, no manual renewal chasing",
							"body": "Standard listings, VIP listings, category boosts and refreshes each have pricing, duration and online payment. The system expires, reminds and demotes automatically when a package ends; you just read revenue reports by category."
						},
						{
							"title": "Buyers find what they need faster and return more often",
							"body": "Diacritic-insensitive search, filters by area, price range and category-specific attributes, plus similar listings and saved favourites. Fast finding is why buyers choose your platform over scrolling social groups with no filters."
						}
					],
					"pains": [
						"Spam, duplicate and scam listings destroy buyer trust, while manual review of every post cannot keep up as volume grows.",
						"Listing fees collected by bank transfer and notebook take hours to reconcile each month, and expired ads stay on the site.",
						"Each category needs different attributes; a generic form produces thin listings that force buyers to ask again — or leave."
					],
					"solutions": [
						"Layered moderation: banned-keyword filters, duplicate detection by phone number and content, per-account posting limits, and a review queue that prioritises reported listings.",
						"Built-in seller wallets, listing packages and online payment; every transaction has an invoice, history and revenue reporting by day, category and package.",
						"Category attributes configurable in admin without code changes: add fields, filters and display labels per vertical when opening a new category."
					],
					"checklist": [
						"Category-based posting with per-vertical attributes and filters",
						"Automated moderation against spam, duplicates and bulk-posting accounts",
						"Listing packages, VIP ads, boosts and refreshes with online payment",
						"Diacritic-insensitive search, area/price filters, saved listings and saved searches",
						"Reports on revenue, listing volume and removal rate by category"
					],
					"toolTitle": "Listing-package and boost margin calculator",
					"toolNote": "Enter package price, payment-gateway fees, and average moderation and support cost per listing to see profit per package and how many packages cover the platform's operating break-even.",
					"sideTitle": "Running a classifieds platform: clean listings, steady revenue",
					"articles": [
						{
							"title": "Writing classified titles buyers find on the first search",
							"excerpt": "Titles containing the exact keywords buyers type — item, condition, area — earn more clicks without buying a boost package.",
							"body": [
								"A good title answers three questions in one line: what is for sale, in what condition, and where. Buyers search exactly that way, so listings covering all three match queries and get clicked before vague titles like urgent sale or surprisingly cheap.",
								"Put the most important keyword first, because search results and category pages usually truncate the end. For vehicles that is brand, model and year; for property, type, area and location; for electronics, device name, storage and warranty status.",
								"Avoid stuffing special characters, writing in all caps or repeating keywords: buyers read it as untrustworthy and moderation systems flag it as spam. A clean, correctly spelled title with a clear price in the price field keeps viewers engaged longer.",
								"Platform owners can help sellers with automatic title suggestions built from the attributes they entered, plus a warning when a title is too short. When listing quality is consistent, buyer contact rates rise and sellers happily pay for more prominent packages."
							]
						},
						{
							"title": "Classifieds moderation: blocking spam without slowing real sellers",
							"excerpt": "Combining automated filters, rate limits and risk-based review queues keeps a platform clean while trusted sellers still publish instantly.",
							"body": [
								"Clean listings are a classifieds platform's biggest asset: buyers return for real ads, and sellers pay because real buyers are there. Good moderation is therefore not reviewing every post by hand, but tiering risk so machines handle most of it and humans only see suspicious listings.",
								"The first layer is automated rules: banned keywords, previously blocked phone numbers and accounts, content duplicating a live listing, and prices far outside the category norm. Listings passing these checks from accounts with a good history go live immediately, with no review wait.",
								"The second layer is rate limits and verification: new accounts are capped on daily posts, high-value listings require phone verification, and the buyer report button pushes listings into a priority queue. When a listing is removed, the system records the reason so the seller can fix it instead of reposting the same ad.",
								"Finally, measure removal rate, average review time and reports by category. Those numbers show which category is being abused so you can tighten rules precisely there, instead of slowing down honest sellers across the whole platform."
							]
						},
						{
							"title": "Pricing listing and boost packages so sellers see the value",
							"excerpt": "Packages sell when sellers can see the difference in views and calls; price by visible results rather than gut feeling.",
							"body": [
								"Sellers pay for one thing only: being seen and contacted by more buyers. Every package should therefore tie to a measurable benefit — display position, featured duration, number of refreshes — and the listing dashboard should show views, saves and call clicks per ad.",
								"An easy-to-understand price structure usually combines free or cheap standard listings to keep volume up, a featured package for individual sellers, and a monthly plan for shops posting many ads. Differences between tiers must be visible: if the paid tier looks the same, sellers will not renew.",
								"When setting prices, include the real costs: payment-gateway fees, average moderation and support cost per listing, and server costs for photos and search. Leave enough margin for seasonal promotions without losing money, and test prices by category, because property ads and used-goods ads tolerate very different prices.",
								"Renewal reminders matter as much as price: a notice when featured time is about to end, showing the views already earned, makes renewing an easy decision. Steady revenue comes from sellers who return, not from squeezing a one-time price."
							]
						}
					]
				},
				"tin-tuc-noi-dung": {
					"heroNote": "A digital newsroom for news sites, company blogs and specialist content channels: reporters write, editors approve, articles publish on schedule and readers continue to related stories.",
					"benefits": [
						{
							"title": "Articles publish on schedule, without depending on one password holder",
							"body": "Drafting, review, scheduling and publishing have clear roles: contributors submit, editors revise and approve, and the system publishes at peak hours automatically. The newsroom runs steadily through weekends without anyone posting by hand."
						},
						{
							"title": "Readers continue to related articles instead of leaving after one",
							"body": "Related articles from the same section are woven into the body and placed at the end, with tags, author pages and topic series. Every good article becomes a doorway into the content archive you have invested in."
						},
						{
							"title": "SEO-ready content from the moment of writing, not fixed after publishing",
							"body": "Title, description, URL, cover image and structured data are checked right in the editor. Editors see warnings for missing descriptions or oversized images before hitting publish, keeping the site fast and rankings stable."
						}
					],
					"pains": [
						"Articles arrive by email and loose files; editors cannot tell what awaits review or what is already published, and topics get duplicated.",
						"Photos, videos and attachments are scattered, old articles lose their images, and pages load slowly under oversized originals.",
						"There is no way to measure which articles retain readers or which sections deserve investment, so content decisions run on gut feeling."
					],
					"solutions": [
						"An editorial queue by status — draft, pending review, approved, scheduled, published — with author, editor and admin roles and full revision history.",
						"A central media library that compresses images, generates display sizes and records credits and sources; articles embed from the library so nothing gets lost.",
						"Analytics on reads, reading time, traffic sources and next-article paths by section, author and tag, so topic planning has evidence behind it."
					],
					"checklist": [
						"Draft – review – schedule – publish workflow with newsroom roles",
						"Sections, tags, authors, series and automatic related articles",
						"Central photo/video library with auto-compression and source credits",
						"In-editor SEO checks: title, description, image, structured data",
						"Reader analytics by article, section and traffic source"
					],
					"toolTitle": "Content article margin calculator",
					"toolNote": "Enter writer, editing and photo costs plus average advertising or conversion revenue per article to see which sections fund the newsroom and which need a different approach.",
					"sideTitle": "Systematic content: from topics to revenue",
					"articles": [
						{
							"title": "A multi-step editorial workflow for steady, error-free publishing",
							"excerpt": "Separating writing, review and publishing roles with a clear status queue lets even a small newsroom publish on time with fewer corrections.",
							"body": [
								"The biggest benefit of a clear editorial workflow is consistency: readers and search engines both reward sites that publish on rhythm. When every article carries a status — draft, pending review, approved, scheduled, published — the whole newsroom sees at a glance what is still missing today.",
								"Role separation raises quality without slowing things down: contributors see only their own articles, editors revise and approve, and the publishing lead decides timing and featured placement. Revision history stores every version, so corrections can trace exactly who changed what and when.",
								"The pre-publish checklist belongs inside the editor: title, description, credited cover image, tags and section, and internal links to related articles. The system flags gaps instead of relying on an editor's memory, especially when publishing in a hurry.",
								"Finally, review the numbers weekly: how do articles published at peak hours perform, and which sections get sent back for revision most? A good workflow is one that is measured and adjusted, not a document on the wall."
							]
						},
						{
							"title": "SEO for news sites: sections, tags and related articles working together",
							"excerpt": "A tidy section structure, disciplined tags and purposeful internal links let each new article pull the whole archive up with it.",
							"body": [
								"News sites win search with structure, not just individual articles. Sections should mirror reader needs, each article belongs to one primary section, and section pages with descriptions, featured stories and latest lists tell search engines what your site is authoritative about.",
								"Tags need discipline: a standard tag set for recurring people, places and topics, rather than a new tag per article spawning thousands of thin tag pages. A good tag is a genuinely useful destination for readers who want depth on a topic.",
								"Related articles woven into the body are the most valuable internal links because they sit in the exact context the reader is in. Link to same-section pieces that explain more deeply or update the story, with anchor text describing the destination instead of click here.",
								"Periodically revisit older articles with good readership: refresh figures, add links to newer pieces and improve descriptions. An archive cared for this way grows far more durably than one chasing only new articles every day."
							]
						},
						{
							"title": "Measuring readers to know which sections deserve more investment",
							"excerpt": "Reads, reading time and next-article paths show which content retains readers, guiding writer budgets and advertising placement.",
							"body": [
								"Reader data turns content decisions from gut feeling into grounded investment. Reads show headline pull, reading time shows whether the article holds attention, and the rate of continuing to a second article shows whether internal linking works.",
								"Look at data by section and author rather than only per article: a section with fewer pieces but long, returning readership can be worth more than a high-volume skimmed section. Traffic source matters too, because search readers and loyal readers need different writing.",
								"Put costs into the picture: writer, editing and photo spend per article set against the advertising, sponsorship or conversion revenue the section generates. Knowing each section's margin lets you confidently add articles where it works and change formats where it does not.",
								"Share a compact data summary with the writing team weekly, with one or two concrete lessons. When reporters see how their articles retain readers, topic quality and writing improve on their own without constant reminders."
							]
						}
					]
				},
				"nen-tang-tuy-bien": {
					"heroNote": "A hand-coded platform shaped to your company's own processes: start from a mandatory core, add modules by industry and scale, and grow without rebuilding from scratch.",
					"benefits": [
						{
							"title": "The system fits your real process, staff do not bend around the software",
							"body": "Screens, data fields and approval steps are designed around how your company actually operates, from quotations and orders to after-sales care. Staff learn quickly because the system speaks the language of their daily work."
						},
						{
							"title": "Add modules when needed, without rebuilding backend and admin",
							"body": "The mandatory core covers accounts, permissions, data and reporting; industry modules and scale packages slot in by phase. A new branch, sales channel or approval flow means enabling and configuring a module, with existing data intact."
						},
						{
							"title": "Owners see where the money sits from a single dashboard",
							"body": "Revenue, pending orders, inventory, receivables and team performance are aggregated from real system data. Expansion or cost decisions rest on numbers from one source, not on waiting for departments to send reconciliation files."
						}
					],
					"pains": [
						"Off-the-shelf software does not match your process, so staff drift back to spreadsheets and chat, and data fragments across tools.",
						"Every expansion means buying another system, patchwork integrations, and manual, error-prone consolidated reporting.",
						"The old vendor no longer supports the product, the code is closed, and even a small screen change means waiting and paying uncontrolled fees."
					],
					"solutions": [
						"Survey the real process first, then design modules around actual work steps, with a professional admin interface and clear APIs per function.",
						"Core-plus-module architecture: adding, updating or removing modules does not break existing data and screens, and external systems integrate through controlled APIs.",
						"Handover includes operating documentation, automated backups and a long-term maintenance roadmap; every change is tested before reaching production."
					],
					"checklist": [
						"Core accounts, role-based permissions and audit logs",
						"Industry business modules, toggled by scale package",
						"Dashboards and reports from real data, with file export",
						"APIs integrating accounting, payment, shipping and existing systems",
						"Backups, security, testing and long-term maintenance after handover"
					],
					"toolTitle": "Estimate platform scope by company size",
					"toolNote": "Choose user count, branches and module groups to see a suggested phased implementation scope, helping you budget and prioritise before a detailed survey session.",
					"sideTitle": "Building your own platform: right decisions from the start",
					"articles": [
						{
							"title": "Choosing modules by scale: start small, grow without rebuilding",
							"excerpt": "A mandatory core plus phased modules means paying only for what you need now, while keeping the expansion path open as you grow.",
							"body": [
								"The most economical way to build your own platform is starting from the mandatory core: accounts, permissions, customer data and basic reporting. Every company needs this layer, and it is the foundation later modules plug into without architectural rework.",
								"Next, choose modules by your biggest current pain rather than by a long feature list. Losing orders means prioritising order management and customer care; messy inventory means warehouse and purchasing first. Each phase solving one measurable problem is easier to accept and easier for the team to adopt.",
								"As scale grows, module packages expand by branch, user count and sales channel. What matters is that existing data and processes stay intact; staff learn only the new screens instead of relearning the whole system.",
								"Before signing, ask for a phased roadmap with acceptance criteria per module. A good platform lets you pause, accelerate or reorder modules as business reality changes, without losing what you have already invested."
							]
						},
						{
							"title": "API integration with legacy systems: keep what works, replace what hurts",
							"excerpt": "Connecting accounting, payment and shipping via APIs lets the new platform share data with existing systems and eliminates double entry.",
							"body": [
								"No company wants to discard every system that runs fine just to replace the part that hurts. API integration lets the new platform exchange data with accounting software, payment gateways, carriers and existing tools, each system doing its own job.",
								"The key is deciding which system is the source of truth for each data type: orders in the new platform, ledgers in the accounting software, delivery status with the carrier. With clear boundaries, data syncs one-way or two-way under control, ending the two-places-two-numbers problem.",
								"Every connection needs graceful error handling: logging, retries on flaky networks and alerts when sync fails, instead of silently losing data. API keys and permissions should follow least-privilege principles.",
								"Start with the single integration that delivers the clearest value, stabilise it, then expand gradually. This step-by-step approach reduces risk and gives the team time to settle into new processes."
							]
						},
						{
							"title": "Long-term maintenance and upgrades: the real cost of your own platform",
							"excerpt": "A steady maintenance budget, backups and pre-release testing keep a custom platform durable for years instead of decaying after handover.",
							"body": [
								"A custom platform pays off over years, but only when cared for steadily. Good maintenance covers security updates, automated backups with restore checks, performance monitoring and issue handling with clear priorities.",
								"Every feature upgrade should pass through a test environment before production, with change notes so the operations team knows what changed. This avoids fixing one place and breaking another unnoticed until customers complain.",
								"When budgeting, count total cost of ownership: servers, domain and certificates, integrated service fees, and a monthly or on-demand maintenance package. Clear numbers from the start let owners compare fairly against annual off-the-shelf subscriptions.",
								"Finally, operating documentation and data ownership must belong to your company. With everything transparent, you are free to continue with the current development team or hand over without being locked into one vendor."
							]
						}
					]
				},
				"ban-le-erp": {
					"heroNote": "Retail ERP for store chains and mini supermarkets: point-of-sale, per-branch inventory, and clear cost and gross margin per item, visible to owners from anywhere.",
					"benefits": [
						{
							"title": "Fast checkout, with end-of-shift cash reconciliation in minutes",
							"body": "Barcode selling with prices and promotions applied automatically, receipts printed at the counter. At shift end the system totals cash, transfers and cards per cashier, surfacing discrepancies instead of adding up notebooks late into the night."
						},
						{
							"title": "Know exactly which branch has stock, no more customers arriving to empty shelves",
							"body": "Inventory updates per store and warehouse the moment items are sold, received or transferred. Staff check neighbouring branches to reserve items for customers, and managers reorder based on real selling speed."
						},
						{
							"title": "Gross margin by item and branch, so slow movers are cut at the right time",
							"body": "Average cost, revenue and gross margin calculate automatically by item, category and store. Owners immediately see which products feed the store and which occupy shelves without profit, then adjust assortment and prices."
						}
					],
					"pains": [
						"Stock on paper differs from stock on shelves; month-end counts reveal losses with no trace of where they came from.",
						"Each branch keeps its own sales file, so owners do not know today's sales until staff send reports.",
						"Prices, promotions and costs are edited by hand in each place, and items sell below cost with no warning."
					],
					"solutions": [
						"Every receipt, issue, transfer and stocktake records operator, time and reason; inventory differences trace back to individual transactions.",
						"Sales data from all branches flows into one system in real time, with revenue and inventory dashboards viewable from a phone.",
						"Price lists and promotions managed centrally, applied per branch or chain-wide; the system warns when a selling price drops below cost."
					],
					"checklist": [
						"Barcode point-of-sale, receipt printing and shift reconciliation",
						"Per-branch/warehouse inventory, transfers and traceable stocktakes",
						"Purchasing, suppliers, payables and average costing",
						"Price lists, promotions and below-cost selling alerts",
						"Revenue, gross-margin and best-seller dashboards by branch"
					],
					"toolTitle": "Reorder point and safety-stock calculator",
					"toolNote": "Enter daily selling speed, supplier lead time and desired safety-stock days to know when to reorder and how much for each item.",
					"sideTitle": "Running a retail chain: inventory, margin, people",
					"articles": [
						{
							"title": "Multi-branch stocktakes that are fast yet trace every discrepancy",
							"excerpt": "Rolling counts by category, barcode scanning and recorded variance reasons keep chain-wide stock figures trustworthy all year.",
							"body": [
								"Trustworthy stock figures underpin every ordering and transfer decision. Instead of closing for a full count each quarter, many chains switch to rolling counts: one category per week, prioritising high-value and fast-selling items, while the store keeps selling.",
								"Barcode scanning with a scanner or phone speeds counting and cuts typing errors. When counted quantity differs from the system, staff record the reason on the spot: damaged, expired, lost or a wrong receipt entry. Reasons recorded during the count are far more reliable than explanations weeks later.",
								"At chain level, managers review variances by branch, category and shift staff to spot anomalies. A branch repeatedly short in the same category signals a receiving-process or security issue to investigate, not just an accounting number.",
								"After each count, update reorder points using real selling speed. A good stocktake does not just correct quantities; it makes the next purchase order more accurate."
							]
						},
						{
							"title": "Cost and gross margin by item: knowing what truly feeds the store",
							"excerpt": "High revenue does not guarantee profit; gross margin per item after cost and promotions shows what to push and what to cut.",
							"body": [
								"Many stores stay busy all day yet end the month with thin profit because nobody knows which items truly earn. Gross margin by item — revenue minus cost of goods sold and promotional discounts — is the number to check before reordering or running a price promotion.",
								"Cost must be calculated consistently, commonly as a weighted average updated at each goods receipt, including inbound costs where applicable. When purchase prices rise while selling prices stay flat, early warnings let owners adjust instead of selling at a quiet loss for weeks.",
								"Placing gross margin beside turnover speed completes the picture: a high-margin item sitting on the shelf ties up capital, while a thin-margin fast mover still contributes well. Assortment decisions should weigh both factors, not margin percentage alone.",
								"Viewing this report by branch also reveals where prices are applied wrongly or promotions run too deep. One clear weekly gross-margin table changes purchasing across the whole chain toward better profit."
							]
						},
						{
							"title": "Retail staff permissions: convenient for shifts, tight for owners",
							"excerpt": "Each role sees only the functions it needs, sensitive actions require approval, and every change is logged — reducing loss without slowing sales.",
							"body": [
								"Good permissions protect the store without frustrating staff: cashiers sell and print receipts, shift leads approve voids and over-limit discounts, branch managers receive goods and run stocktakes, and owners see all figures. Everyone works fast within their role and cannot touch anyone else's.",
								"Sensitive actions such as voiding invoices, editing prices or issuing stock without a sale should require a reason and possibly a supervisor approval code. Audit logs record who acted, when, and the before-and-after values, so tracing a cash or stock discrepancy takes minutes.",
								"Individual accounts per employee are a prerequisite: a shared cashier login makes every log meaningless. When someone leaves, disable the account immediately while keeping their action history for reconciliation.",
								"Periodically review void, discount and end-of-shift variance reports by employee. The goal is not surveillance, but catching training gaps or unclear processes early, before they become major losses."
							]
						}
					]
				},
				"thuong-mai-dien-tu": {
					"heroNote": "Your own online store: a clear catalog, payment and shipping connected, orders and inventory managed in one place instead of depending on a single marketplace.",
					"benefits": [
						{
							"title": "Repeat customers buy directly from you, with no marketplace fee on familiar orders",
							"body": "Your own store keeps customer data, purchase history and care channels under your control. Returning customers arriving via messages, email or brand search order directly, and the margin stays with you instead of being shared with a marketplace."
						},
						{
							"title": "Catalog, prices and stock stay in sync, no orders taken for out-of-stock items",
							"body": "Products, variants, promotional prices and stock levels are managed in one place; the storefront hides or flags items when stock runs low. Orders from the website, counter or other channels all draw from one inventory, so figures always match."
						},
						{
							"title": "Product pages that persuade better than marketplace listings: photos, video and brand story",
							"body": "You control product-page layout, size charts, usage guides, customer reviews and frequently-bought-together items. A brand-consistent experience builds trust and raises the value of each order."
						}
					],
					"pains": [
						"Marketplace fees and advertising keep rising, algorithm changes shake revenue, and customer data does not belong to you.",
						"Orders, shipping and returns are handled manually across many apps, causing wrong addresses, slow delivery and cancellations.",
						"Nobody knows which products are truly profitable after payment fees, shipping and returns, so margins thin as sales grow."
					],
					"solutions": [
						"Your own store connected to online payment and carriers, syncing catalog, orders and inventory with the channels you already sell on.",
						"A closed-loop order process: confirmation, packing, waybill creation, delivery tracking, returns and exchanges in one admin screen.",
						"Profit reporting by product and channel after all costs, so pricing, promotion and advertising decisions rest on real numbers."
					],
					"checklist": [
						"Product catalog, variants, attributes and search filters",
						"Cart, online payment, discount codes and gifts",
						"Shipping: fee calculation, waybills, tracking and returns",
						"Multi-channel inventory and order sync in one admin",
						"Revenue, profit by product/channel and repeat-customer reports"
					],
					"toolTitle": "True margin calculator for an online order",
					"toolNote": "Enter selling price, cost, payment fees, marketplace fees if any, packing and the shipping you absorb to see profit per order and the minimum viable price.",
					"sideTitle": "Sustainable online selling: real profit, returning customers",
					"articles": [
						{
							"title": "How marketplace, payment and shipping fees eat into margin",
							"excerpt": "Adding up every fee on an order before pricing helps you avoid rising revenue with falling profit.",
							"body": [
								"An order is truly profitable when the selling price minus cost, marketplace fees, payment fees, packing, the shipping you subsidise and average return costs is still positive. Many shops count only product cost, imagine a profit, and discover at month-end that the money did not stay.",
								"Build the cost table per sales channel, because the same product sold on a marketplace, your own website and at the counter carries entirely different fee structures. Per-channel numbers show which channel to push and which to keep only for brand presence.",
								"Returns are the commonly forgotten item: two-way shipping and unsellable returned goods averaged across all orders noticeably thin margins in fashion and footwear. Reducing returns with clear size charts and real photos is usually cheaper than deeper discounts.",
								"Once margin per product is clear, promotion and advertising decisions become sober: discount only within what margin allows, and set ad budgets by profit per order, not by revenue."
							]
						},
						{
							"title": "Closed-loop order and returns management so customers never wait in the dark",
							"excerpt": "Clear order statuses, automatic waybills and transparent refunds turn the post-purchase experience into a reason to return.",
							"body": [
								"Customers forgive slow delivery when informed clearly, but rarely forgive silence. Every order needs understandable statuses — confirmed, packing, handed to carrier, out for delivery, delivered — with automatic notifications when status changes.",
								"On the operations side, bulk waybill creation, label printing and cash-on-delivery reconciliation per order help warehouse teams handle peak hours without wrong addresses or mixed-up items. Scanning at packing is a cheap way to stop errors before goods leave.",
								"Returns and exchanges need a public process right on the product page: conditions, time limits, who pays return shipping and refund timing. When customers create return requests in their account and track progress, support messages drop sharply.",
								"Return data analysed by product and reason points to description, sizing or quality issues to fix. Every return reason solved at the root is a cost removed from all future orders."
							]
						},
						{
							"title": "Product photos and descriptions: invest once, sell for years",
							"excerpt": "Clear photos, descriptions answering real hesitations, and complete size and material information help customers decide fast and return less.",
							"body": [
								"The product page is a salesperson who never rests: photos show the product, and the description answers the questions customers are about to message you. Investing once in proper photography — clean background, enough angles, detail shots and real-use photos — is far cheaper than advertising spend compensating for a weak product page.",
								"Effective descriptions start with benefits and use cases, then specifications. Dimensions, materials, care instructions and who it suits belong in an easy-to-scan table, because most customers read on phones and decide within tens of seconds.",
								"Reviews and photos from verified buyers are the most persuasive proof; invite reviews after delivery and show imperfect ones with your response. That honesty builds more durable trust than any advertising claim.",
								"Finally, keep images light for fast loading and give files and alt text meaningful names so search understands the content. Speed and findability decide how many customers ever see the work you invested in."
							]
						}
					]
				},
				"fnb-dich-vu": {
					"heroNote": "A clear menu, tidy reservations and a kitchen that sees peak hours coming — guests arrive to a ready table and dishes land on time.",
					"benefits": [
						{
							"title": "Guests book ahead, you staff with confidence",
							"body": "Guests pick a time, party size and occasion notes right on your website. You see expected covers per time slot, so staffing, tables and ingredients are planned instead of guessed."
						},
						{
							"title": "A menu that sells, not just shows",
							"body": "Every dish carries a photo, description, price and availability. Signature dishes, combos and seasonal items surface at the right moment, so guests decide faster and order with confidence."
						},
						{
							"title": "Kitchen and floor share one order rhythm",
							"body": "Pre-orders, special requests and arrival times are visible to both kitchen and floor staff. Fewer callbacks, fewer wrong dishes, and a calmer rush hour."
						}
					],
					"pains": [
						"Peak hours stack phone bookings, chat messages and walk-ins on top of each other, so double-booked tables and missed guests are easy.",
						"Paper menus and social posts drift apart on price, and sold-out dishes stay listed until guests arrive and find out.",
						"Without knowing which dishes truly earn after ingredient cost, discounts and combos get decided by gut feeling."
					],
					"solutions": [
						"Online reservations follow your real time slots and capacity, with automatic confirmation and reminders; walk-ins join the same table map.",
						"One centrally managed menu: change a price, hide a sold-out dish or add a seasonal item once and it updates everywhere, with proper photos and descriptions.",
						"Per-dish ingredient costing plus reports on best sellers, profitable dishes and busiest hours, so menu and combo decisions rest on your own numbers."
					],
					"checklist": [
						"Does every dish show a photo, price and availability?",
						"Can guests book by time slot and get automatic confirmation?",
						"Can the kitchen see pre-orders and special notes?",
						"Have you costed ingredients for each core dish?",
						"Do you get weekly reports on busy hours and best sellers?"
					],
					"toolTitle": "Estimate peak-hour bookings",
					"toolNote": "Enter your tables, busy hours and share of advance bookings to picture the staffing and ingredients to prepare. This is a rough estimate; real numbers depend on your location and guest habits.",
					"sideTitle": "Running a restaurant or café, in practice",
					"articles": [
						{
							"title": "Costing each dish so you know what truly earns",
							"excerpt": "Knowing each dish's ingredient cost lets you price, bundle and discount while protecting your margin.",
							"body": [
								"The clearest benefit of dish costing is that you stop guessing. Once you know what a serving costs in ingredients, pricing has a basis, combos are chosen deliberately, and you know which promotions still protect your margin.",
								"It does not need to be complex: list the ingredient quantities for each core dish, multiply by current purchase prices, and add the prep waste your kitchen normally sees. Refresh the numbers when purchase prices move meaningfully instead of leaving a stale figure all year.",
								"Look both ways: a profitable but slow dish needs better menu placement, while a best seller with thin margin needs its recipe or price reviewed. Those are different decisions, and costing helps you tell them apart.",
								"When the menu and recipes live in one management system, a price or recipe change immediately shows which dishes are affected. That is how a restaurant decides quickly without quietly giving margin away."
							]
						},
						{
							"title": "Preparing for peak hours: less waiting, fewer mistakes",
							"excerpt": "Busy hours are unavoidable, but preparing by time slot keeps kitchen and floor in the same rhythm.",
							"body": [
								"Guests remember smooth service when a place is busy. Preparing well for peak hours means dishes flow evenly, tables turn calmly and staff stay composed — that experience brings people back more than any promotion.",
								"Start from booking data: which slots fill up, how large parties usually are, and which dishes get ordered most when it is busy. Then pre-prep ingredients, assign staff to table zones and agree how the kitchen prioritises orders.",
								"One small but effective detail: let guests pre-order, or browse the menu and choose as soon as they sit down. Ordering time shrinks, the kitchen receives orders earlier, and service stays even through the rush.",
								"A time-slot reservation system turns this preparation into a daily habit: you see expected covers, the kitchen sees orders early, and peak hour becomes controlled busyness instead of chaos."
							]
						},
						{
							"title": "Booking a table with dishes pre-ordered",
							"excerpt": "Letting guests choose dishes while booking shortens waiting time and helps the kitchen prep the right ingredients.",
							"body": [
								"For larger groups, small celebrations or a lunch that must be quick, pre-ordering is a benefit guests feel immediately: they arrive, sit down, and dishes start coming instead of waiting to browse and then waiting for the kitchen. You gain control over ingredients and prep time too.",
								"There is no need to force it on everyone. Offer pre-ordering as an option during booking, suggest signature dishes and group combos, and let guests note preferences, allergies or special occasions so service can prepare thoughtfully.",
								"Be clear about changes and cancellations: guests can adjust dishes or time before a reasonable cutoff, and the restaurant confirms automatically. Transparent rules make guests comfortable booking ahead and reduce no-shows.",
								"When reservations and the menu live together on your website, guests finish everything in one flow. That tidy experience is the first impression of how professionally your place is run."
							]
						}
					]
				},
				"thoi-trang": {
					"heroNote": "A lookbook that makes people want to try it on, with size-and-colour stock clear enough that ordering means it is actually available.",
					"benefits": [
						{
							"title": "Customers picture the outfit on a real person",
							"body": "Lookbooks by collection, styling and occasion show how pieces are worn, not just a garment on a hanger. Customers choose size and colour confidently and add matching pieces."
						},
						{
							"title": "Which sizes and colours remain — instantly clear",
							"body": "Stock shows per size-and-colour variant, with sold-out options hidden or clearly marked. No more orders cancelled after the fact, and fewer repetitive messages."
						},
						{
							"title": "Launch collections fast, clear end-of-season stock with a plan",
							"body": "Each season gets its own collection page with lookbook, pricing and campaigns. Leftover stock by size and colour is visible, so markdowns hit the right items instead of everything."
						}
					],
					"pains": [
						"Beautiful social photos, but customers cannot tell if their size remains; by the time a message is answered, the buying mood has cooled.",
						"Stock skews by size and colour: plenty of small sizes, none of the popular ones, yet records only show totals so nobody sees the problem.",
						"End-of-season leftovers scatter across styles with no clear markdown order, ending in deep blanket discounts that eat margin."
					],
					"solutions": [
						"Product pages and lookbooks show live availability per size and colour, so customers pick an in-stock variant and order while interest is warm.",
						"Variant-level inventory with alerts for low or slow-moving size-colours, guiding restocks, transfers between branches or timely pushes.",
						"Turnover reports by style and variant to plan staged clearance: heavy leftovers marked down first, scarce pieces hold price, styled combos move together."
					],
					"checklist": [
						"Does each style have styling photos and a clear size chart?",
						"Is stock shown per size and colour, with sold-out clearly marked?",
						"Are there alerts for low or slow-moving variants?",
						"Does each new collection get its own campaign page?",
						"Is there an end-of-season clearance plan by style and variant?"
					],
					"toolTitle": "Check size-and-colour stock health",
					"toolNote": "Enter your styles, variants and current stock to estimate how skewed your size-colour mix may be. Treat it as a starting reference; restock and clearance decisions should rest on your real sales reports.",
					"sideTitle": "Selling fashion, season by season",
					"articles": [
						{
							"title": "Size-and-colour turnover: buy the variants that actually move",
							"excerpt": "Total units sold are not enough; knowing which sizes and colours turn fast makes the next buy far more accurate.",
							"body": [
								"The biggest benefit of tracking turnover by size and colour is that buying money goes to the right place. Within one style, popular sizes sell out early while niche sizes sit — variant data lets you buy deep where demand is and light where it is not.",
								"Review reports style by style: which variants sold out first, which still hold stock after a few weeks. A good style with skewed sizes is usually not a bad style; the buying mix simply did not match your customers.",
								"Variant data also helps transfers between branches, sending stock where customers for that size actually shop instead of leaving it stranded. One well-aimed transfer can save a style from loss-making clearance.",
								"A variant-level inventory system turns these observations into a ready weekly report, so restock or push decisions happen early, while the season is still alive."
							]
						},
						{
							"title": "Planned end-of-season clearance: mark down the right styles",
							"excerpt": "Staged markdowns based on real stock move goods faster without deep discounts across the whole store.",
							"body": [
								"Good clearance is not the deepest discount; it is the right style at the right time. Planned well, you recover capital early for the new season while holding price on styles that still sell.",
								"Group the leftovers: styles with many sizes and colours left and slow sales go first; scarce styles in good sizes hold price or get a light offer; pieces that pair with new arrivals become combos instead of straight markdowns.",
								"Communicate in waves too: announce the end-of-season collection and show real remaining sizes on the website so customers decide quickly. Seeing their size nearly gone moves people faster than a generic sale banner.",
								"When inventory and promotions live in one system, every clearance wave leaves data for next season: which styles, discount levels and timing worked best for your customers."
							]
						},
						{
							"title": "A lookbook that sells, not just inspires",
							"excerpt": "Linking lookbook photos to products, available sizes and styling suggestions turns admiration into orders.",
							"body": [
								"Fashion is bought on inspiration first and logic second. A lookbook shows the complete outfit on a real person, and when every piece in the photo is one tap from purchase, that inspiration becomes an order instead of drifting away.",
								"Each lookbook page should tag every item clearly: name, price, available sizes and colours, and matching pieces. Customers who love the whole look can add several items at once, lifting order value naturally without pushy selling.",
								"Do not skip confidence-building details: the model's height, weight and worn size, fabric, and size guidance. These reduce returns for poor fit — the familiar pain of selling fashion online.",
								"On a MER-built website, lookbooks, products and variant stock are linked from the start, so a new collection can sell the moment it goes live instead of posting photos in one place and closing orders elsewhere."
							]
						}
					]
				},
				"my-pham-lam-dep": {
					"heroNote": "Clear treatment steps, repurchase timing matched to skin cycles, and members cared for like regulars.",
					"benefits": [
						{
							"title": "Customers understand the routine before buying",
							"body": "Routine pages lay out each step, order of use, expected timeline and companion products. Customers buy the right set, use it correctly, see better results and abandon it less."
						},
						{
							"title": "Repurchase reminders timed to when products run out",
							"body": "Based on each product's usage cycle, the system reminds customers before the bottle runs dry. Routines stay unbroken and repeat revenue arrives naturally."
						},
						{
							"title": "Members remembered, offers sent to the right people",
							"body": "Purchase history, skin type, current products and loyalty points live in the member profile. Birthday offers, samples and private programmes reach exactly the customers who care."
						}
					],
					"pains": [
						"Customers buy a single product, use it out of order or skip steps, see no improvement and conclude the product does not suit them.",
						"Customers run out and forget to repurchase, or buy elsewhere because nobody reminded them; repeat revenue, the most durable part of this business, slips away.",
						"Advice scattered across chat threads loses context at every shift change: what the customer used and how their skin reacted, nobody fully knows."
					],
					"solutions": [
						"Routine pages by skin concern and step, sold as guided sets, so new customers can start on their own without many questions.",
						"Per-product repurchase cycles with automatic reminders and suggestions for missing steps; reordering takes a few taps from the reminder.",
						"Customer profiles store skin type, current routine and advice history, so any staff member can continue the conversation consistently."
					],
					"checklist": [
						"Are there routine pages by skin concern with clear steps?",
						"Does each product carry an expected repurchase cycle?",
						"Do member profiles store skin type and current products?",
						"Are repurchase reminders and member offers sent automatically?",
						"Can customers book a skin consultation online?"
					],
					"toolTitle": "Estimate consultations and repurchases",
					"toolNote": "Enter your member count, average repurchase cycle and weekly consultations to picture the care workload to prepare. This is a rough estimate; compare it with your real sales data.",
					"sideTitle": "Skin care and keeping beauty customers",
					"articles": [
						{
							"title": "Repurchase timing: remind before the routine breaks",
							"excerpt": "Every product has its own usage cycle; reminding before it runs out keeps results going and repeat revenue steady.",
							"body": [
								"Skin care works through consistency, and the most common reason customers quit is running out before reordering. A well-timed reminder keeps their routine on track and gives your shop steady repeat revenue without deep discounts.",
								"Each product deserves its own expected cycle: a daily cleanser differs from a mask used a few times a week. Based on purchase date and that cycle, a reminder a few days before the product runs out lands perfectly.",
								"The reminder should be helpful, not just salesy: ask how their skin has been, suggest a small adjustment, then include a quick reorder button. Customers who feel cared for stay longer than customers who only receive discount codes.",
								"When repurchase cycles and member profiles live in one system, reminders go out automatically to the right people. Staff spend time on quality advice instead of manually scanning customer lists."
							]
						},
						{
							"title": "Seasonal skin care: suggest what customers need right now",
							"excerpt": "Skin changes with the weather; seasonal content and routines help customers adjust and buy the right products.",
							"body": [
								"When the weather turns, customers' skin turns with it: drier, more sensitive or oilier. The shop that suggests adjustments at the right moment earns trust and the purchase, instead of leaving customers to guess and buy wrong.",
								"Prepare seasonal content tied to concrete routines: dry seasons call for more moisture and gentler exfoliation, hot sunny months for sun protection and mild cleansing. Each suggestion should lead straight to suitable products.",
								"Avoid overpromising results. State clearly what a product supports, how long change usually takes, and when to see a dermatologist. That honesty builds long-term credibility for a beauty brand.",
								"A website with seasonal routine pages and member profiles lets you send the right suggestion to the right skin type at the right time, turning skin-care knowledge into natural, durable revenue."
							]
						},
						{
							"title": "Members and routines: remember customers like regulars",
							"excerpt": "Storing skin type, current routine and purchase history makes every consultation continue exactly where the customer left off.",
							"body": [
								"Beauty customers stay loyal because they feel understood. When your shop remembers their skin type, current products and past feedback, every consultation feels accurate and familiar, like meeting a regular.",
								"A member profile should store what is genuinely useful: skin type and concerns, current routine, products that did not suit them, loyalty points and special occasions. A little accurate data beats a lot nobody reads.",
								"From that profile, offers become meaningful: a sample of a new line matched to their skin, a birthday gift, or an invitation to try an advanced routine. Customers receiving what they actually care about feel far less spammed.",
								"A membership system connected to sales and consultation booking updates everything automatically after each order. Your team can focus on the most human part: listening and advising well."
							]
						}
					]
				},
				"salon-spa": {
					"heroNote": "Clear appointment times, clear treatment sessions, reminders at the right moment — steady arrivals, no wasted beds or chairs.",
					"benefits": [
						{
							"title": "Customers book anytime, without waiting for opening hours",
							"body": "Customers choose a service, therapist and available slot right on their phone, including evenings when they finally have time to think about self-care."
						},
						{
							"title": "A fuller, more even appointment book",
							"body": "Seeing the full schedule by day and staff member helps you pack appointments sensibly, fill gaps from a waitlist and avoid double-bookings that make people wait."
						},
						{
							"title": "Multi-session treatments tracked to completion",
							"body": "Sessions used, sessions remaining and the next appointment live in the customer profile. Completing a full course delivers better results, and visible progress brings customers back."
						}
					],
					"pains": [
						"Bookings scattered across calls and chats easily double up, get forgotten, or leave customers arriving to find their usual therapist busy.",
						"No-shows leave beds and staff idle while other customers were turned away because the schedule looked full.",
						"Multi-session courses tracked on paper cards or memory mean customers forget remaining sessions and the spa cannot prompt the next visit."
					],
					"solutions": [
						"Online booking by real service, duration and staff member, automatically preventing overlaps and confirming instantly.",
						"Reminders before the appointment with confirm or reschedule options; early cancellations reopen the slot for waitlisted customers.",
						"Session packages managed in the customer profile, deducted automatically after each visit, with the next session suggested before the customer leaves."
					],
					"checklist": [
						"Can customers book online by service and therapist?",
						"Does the schedule prevent overlaps and confirm instantly?",
						"Are reminders sent with confirm or reschedule options?",
						"Are remaining sessions tracked per customer?",
						"Is there a waitlist to fill empty slots?"
					],
					"toolTitle": "Estimate your weekly appointments",
					"toolNote": "Enter your beds or chairs, opening hours and average service duration to picture weekly booking capacity. This is a rough estimate; the real schedule also depends on staffing and customer habits.",
					"sideTitle": "Running a salon or spa, in practice",
					"articles": [
						{
							"title": "Reducing no-shows without annoying customers",
							"excerpt": "Well-timed reminders, easy rescheduling and clear policies make appointments reliable for both sides.",
							"body": [
								"Every slot emptied by a no-show is lost revenue and idle staff. Reducing them makes your book fuller and steadier, gives genuinely keen customers a place, and spares the team that deflated feeling.",
								"Most no-shows happen because people forget or get caught up, not from bad intent. A reminder the day before and again a few hours ahead, with one-tap confirm or reschedule, resolves most cases gently.",
								"For long services or prime weekend hours, a deposit or cancellation cutoff should be stated clearly at booking. Transparency upfront helps customers commit thoughtfully and respect the slot held for them.",
								"When booking, reminders and the waitlist live in one system, a freed slot is offered to waiting customers automatically. Your schedule refills itself instead of staying empty all day."
							]
						},
						{
							"title": "Reminders and confirmations: a small detail, a surer schedule",
							"excerpt": "A well-timed reminder with preparation notes helps customers arrive on time and enjoy the full experience.",
							"body": [
								"Customers who arrive on time and prepared start smoothly and finish with the full experience. A good reminder achieves both without staff phoning everyone individually.",
								"The reminder should include the time, service, therapist, address and preparation notes specific to that service, such as arriving a few minutes early or avoiding heavy makeup before a facial. Short, clear and friendly is enough.",
								"Do not over-remind. A confirmation at booking, one reminder the day before and a short note before the appointment suits most customers. Letting them choose the reminder channel is another experience plus.",
								"An automated booking system sends these at the right moments and records confirmations or reschedule requests, so reception only handles cases that truly need a human touch."
							]
						},
						{
							"title": "Multi-session treatments: track clearly so customers finish",
							"excerpt": "Knowing sessions used, sessions left and the next appointment helps customers get results and return steadily.",
							"body": [
								"Many beauty services need a full course before results show clearly. When customers are tracked and prompted for the next session, they finish the course, love the outcome, and happily buy the next one or refer friends.",
								"Each package should be transparent to both customer and spa: total sessions, used, remaining, expiry and progress notes after each visit. That clarity builds trust, especially for higher-value packages.",
								"The golden moment to book the next session is right after today's visit, while the customer is happy. Reception or the system suggests slots matching the recommended interval, and the customer only needs to say yes.",
								"Managing packages inside the booking system keeps everything connected: scheduling, session deduction, reminders and reports on customers nearing the end of a package, with no paper cards or scattered spreadsheets."
							]
						}
					]
				},
				"me-va-be": {
					"heroNote": "Shop by your baby's age in months, safety first, with stage-based combos so mothers buy once and have enough.",
					"benefits": [
						{
							"title": "Mothers find the right items for their baby's age",
							"body": "Catalogues filtered by age in months, weight and developmental stage spare mothers from guessing sizes or suitability, especially for first-time purchases."
						},
						{
							"title": "Clear safety information mothers can trust",
							"body": "Materials, recommended age, usage guidance and safety notes appear right on the product page. Decisions come faster because everything needed is in one place."
						},
						{
							"title": "Stage-based combos: enough, without excess",
							"body": "Newborn, weaning or first-school combos are packed around each stage's real needs, with quantity guidance by age so mothers avoid shortages and repeated small orders."
						}
					],
					"pains": [
						"Thousands of items, yet mothers cannot tell what suits their baby's age; waiting for advice while the baby needs it now is stressful.",
						"Material and safety information is scattered or missing, so mothers hesitate to buy, especially items used directly on newborns.",
						"Buying item by item leads to gaps or duplicates, and each new stage means starting the search over because the shop does not guide by the baby's growth."
					],
					"solutions": [
						"Filters by age in months, weight, stage and need, plus buying guides for each developmental milestone so mothers choose correctly on their own.",
						"Standardised product information: materials, recommended age, usage, cleaning and safety notes, shown consistently for every item.",
						"Stage combos and consumable repurchase reminders tied to the baby's profile, so suggestions always match the current age."
					],
					"checklist": [
						"Can the catalogue filter by baby's age and stage?",
						"Does each product show materials, recommended age and safety notes?",
						"Are there combos for newborn, weaning and school stages?",
						"Are consumable repurchase reminders in place?",
						"Does the baby profile store age for stage-matched suggestions?"
					],
					"toolTitle": "Check stock by age group",
					"toolNote": "Enter your age groups, product count and stock levels to estimate coverage for each baby stage. This is a rough estimate; compare it with your real sales reports.",
					"sideTitle": "Alongside mothers and babies",
					"articles": [
						{
							"title": "Choosing by age in months: right stage, happier baby",
							"excerpt": "Each age milestone has its own needs; choosing for the right stage keeps babies comfortable and mothers from overbuying.",
							"body": [
								"Babies grow month by month, and stage-appropriate items make a real difference: clothes that fit, toys matched to motor skills, feeding tools matched to ability. Choosing right first time means fewer returns and less overbuying.",
								"Organise the catalogue around milestones mothers think in: newborn, early months, weaning, first steps and preparing for school. Each milestone gets a short guide to essentials versus can-wait items, helping mothers prioritise budget sensibly.",
								"Remember weight and height alongside age, especially for clothes, diapers and shoes. Clear size charts with simple measuring guidance help mothers choose correctly even when their baby grows faster than peers.",
								"When the baby's age lives in the system profile, product and combo suggestions update as the child grows. Mothers feel genuinely accompanied, and that is why they return across many stages."
							]
						},
						{
							"title": "Baby product safety: clear information is a mother's trust",
							"excerpt": "Transparent materials, recommended ages and usage guidance reassure mothers and build lasting shop credibility.",
							"body": [
								"For baby goods, mothers buy trust before they buy the product. Complete, easy-to-understand safety information helps them decide with confidence, cuts repetitive questions for your team and reduces returns from misuse.",
								"Each product should state materials, recommended age or weight, how to use it, how to clean it and what to avoid. If a product carries a certification or standard, name it precisely with its scope instead of speaking vaguely.",
								"Be honest about limits: which items need adult supervision, which are unsuitable below a certain age. That frankness does not reduce sales; it raises credibility and brings customers back.",
								"Standardising safety fields in the product management system keeps every item equally complete, even with thousands of products and many staff entering data."
							]
						},
						{
							"title": "Stage combos: buy once, covered for the whole milestone",
							"excerpt": "Packing each stage's needs into a combo saves mothers time and lifts order value naturally.",
							"body": [
								"Mothers of young babies lack time more than money. A stage combo gathers a milestone's essentials in advance, so a mother checks and orders once instead of hunting item by item through thousands of products.",
								"A good combo explains why each item is included and suggests quantities by age, such as how long consumables last. Letting mothers add or remove items increases their sense of control and reduces unused extras.",
								"Combo pricing should be transparent against buying separately, with the offer resting on convenience plus a reasonable saving. Forcing unrelated add-ons only erodes trust in future combos.",
								"In the sales system, combos link to each component's stock and the baby's age profile, so suggestions always match the stage and a combo never sells when one of its items is out of stock."
							]
						}
					]
				},
				"sach-van-phong-pham": {
					"heroNote": "A large catalogue that still searches fast, with school and business orders clear on quotas and quotes sent in one go.",
					"benefits": [
						{
							"title": "A large catalogue, found in seconds",
							"body": "Search by name, code, brand and use case, filtered by school level, department or purpose. Typing without diacritics or with abbreviations still finds the right item."
						},
						{
							"title": "School and business orders with clear quotas",
							"body": "Purchase lists by class, department or period are saved in advance, with quantities and budget clearly shown. Approvers decide fast and accounting reconciles easily."
						},
						{
							"title": "Fast bulk quotes, margin visible upfront",
							"body": "Quantity-tier pricing and customer discounts calculate automatically in the quote. You see the margin before sending, without hand-calculating every line."
						}
					],
					"pains": [
						"Thousands of titles and supplies, yet customers cannot find items and staff must look everything up manually.",
						"School and business orders arrive in large batches with long lists; wrong quantities and duplicates are common when entered by hand.",
						"Bulk quotes calculated line by line with overlapping discounts; only after sending do you discover thin margin or a loss from a pricing slip."
					],
					"solutions": [
						"Catalogue organised by school level, subject, department and need, with search normalised for diacritics and abbreviations so any typing style finds the item.",
						"Saved purchase templates by school term and department quota; reordering means adjusting quantities, with duplicate and shortage checks before confirmation.",
						"Quantity-tier price lists, customer-group discounts and margin calculated right on the quote; once approved it becomes an order without re-entry."
					],
					"checklist": [
						"Does search handle missing diacritics and abbreviations?",
						"Is the catalogue organised by level, subject and department?",
						"Are there purchase templates by term and quota?",
						"Do bulk quotes calculate tier pricing and margin automatically?",
						"Are large orders checked for duplicates and shortages before confirmation?"
					],
					"toolTitle": "Calculate bulk-order margin",
					"toolNote": "Enter purchase price, selling price and expected discount to see the margin on a school or business order. This is a rough estimate and excludes your delivery and operating costs.",
					"sideTitle": "Buying books and office supplies, in practice",
					"articles": [
						{
							"title": "Buying by school term: prepare early, start the year calmly",
							"excerpt": "Lists by class and term help parents and schools buy everything once and avoid last-minute shortages.",
							"body": [
								"The start of the school year is the busiest time for parents and schools alike. Purchase lists by class and term, prepared in advance, let everyone buy everything once, exactly as the school requires, without scattered top-up trips.",
								"Each list should state the item, quantity, specification and which items are required versus optional. Parents understand immediately what to buy, and schools field far fewer repetitive questions each back-to-school season.",
								"For sellers, knowing term-based demand in advance means stocking the right items at the right time and quantity, avoiding stockouts of essentials while slow items pile up. Pre-orders by list also make warehouse picking by class much faster.",
								"A catalogue system with term-based list templates turns peak season into a familiar routine: customers reorder last term's list, adjust quantities, and the order flows straight to picking and delivery."
							]
						},
						{
							"title": "Office-supply quotas for businesses: enough, and under control",
							"excerpt": "Quotas by department and period keep businesses stocked without waste, with costs easy to reconcile.",
							"body": [
								"Office supplies are a small but constantly recurring cost. Clear quotas by department and period keep a business stocked, avoid overbuying into storage, and show exactly where the money goes each month.",
								"Quotas should rest on real needs: headcount, type of work and usage in previous periods. A print-heavy department differs from a mostly digital one; one blanket level for everyone usually means shortage and excess at once.",
								"Ordering within a quota is lighter too: the template list exists, the person in charge adjusts quantities within the limit, and managers approve quickly because everything sits inside an agreed frame from the start.",
								"For suppliers, a system storing quotas and order history per business keeps quoting, delivery and debt reconciliation tidy, turning business customers into long-term relationships instead of one-off orders."
							]
						},
						{
							"title": "A large catalogue that stays easy to search",
							"excerpt": "Organising by real needs with smart search helps customers find items among thousands of products.",
							"body": [
								"A bigger catalogue is an advantage, as long as customers find what they need. Find it fast and they buy; search in vain and they leave even though you stock it. Good organisation turns size into selling power.",
								"Classify the way customers think: by school level and subject for books, by department and purpose for supplies, with filters for brand, specification and price range. One item can sit in several groups if customers look for it in several ways.",
								"Search must understand how people really type: missing diacritics, abbreviations, slight misspellings or product codes. Normalising these variants returns the right result on the first try and sharply cuts requests for staff to look things up.",
								"When catalogue, search and stock live in one system, out-of-stock items are clearly marked with equivalent alternatives suggested. Customers still complete their order instead of abandoning it halfway."
							]
						}
					]
				},
				"tap-hoa-sieu-thi-mini": {
					"heroNote": "Full shelves without tied-up capital, and near-expiry stock handled before it becomes waste — that is how a grocery store protects its daily margin.",
					"benefits": [
						{
							"title": "Less stock thrown away at expiry",
							"body": "The system tracks expiry by batch and warns you early, so you can discount, display first, or move stock to a faster branch instead of discovering it too late."
						},
						{
							"title": "Capital goes into what actually sells",
							"body": "Fast- versus slow-mover reports show what turns over and what sits on the shelf, so your next purchase puts money in the right place and trims slow lines."
						},
						{
							"title": "Many branches, one stock figure",
							"body": "Branch stock updates with every sale and delivery, so staff can instantly see where an item is available and you see the whole picture without phoning each store."
						}
					],
					"pains": [
						"Expired goods hide on the shelf and surface only at stocktake — or when a customer complains.",
						"Ordering by gut feel: fast sellers run out, slow sellers pile up, and capital gets buried on the shelf.",
						"Each new branch means another set of books; stock figures differ by store and transfers are hard to trace."
					],
					"solutions": [
						"Batch and expiry tracking with alerts at thresholds you choose, and first-expiry-first-out picking built in.",
						"Fast/slow classification from real sales, with suggested order quantities and reorder points so shelves stay full without bloating the storeroom.",
						"One system across branches: stock, prices, transfers and consolidated reports, with clear permissions per store."
					],
					"checklist": [
						"Which items expire within this month?",
						"Are best sellers out of stock on the shelf?",
						"Which items have sat without turning over?",
						"Which branch has stock to transfer over?",
						"Are prices consistent across branches?"
					],
					"toolTitle": "Try the safety-stock estimator",
					"toolNote": "Enter your sales rate and supplier lead time to estimate the minimum stock to keep — avoiding stockouts without over-tying capital.",
					"sideTitle": "Running a grocery store, in practice",
					"articles": [
						{
							"title": "Expiry management: act on near-expiry stock before it becomes waste",
							"excerpt": "Expired stock is a grocery store's silent loss. Tracking expiry by batch helps you sell in time, discount at the right moment and keep customers' trust.",
							"body": [
								"The most immediate benefit of expiry management is money not thrown away: near-expiry items get displayed first, discounted or bundled to sell in time, instead of sitting at the back until they must be destroyed. Customers also trust a store where they never pick up an out-of-date product.",
								"The basics are recording expiry by batch at goods-in, shelving on a first-expiry-first-out basis, and regularly reviewing the list of items approaching their date. Short-life lines such as fresh food, milk and snacks need a tighter review rhythm than long-life dry goods.",
								"As the range grows, notebooks and memory stop being enough. Automatic alerts at thresholds you set, with stock shown per batch, let staff act on exactly the items that need attention without checking every shelf daily.",
								"Start simply: track your shortest-life category first, set the alert early enough to still discount and sell, then extend to the full range once the routine is familiar."
							]
						},
						{
							"title": "Fast movers, slow movers: ordering so capital does not sit on the shelf",
							"excerpt": "With the same capital, a store that knows its fast and slow movers turns stock faster: shelves full of what customers want, less of what they rarely buy.",
							"body": [
								"The biggest benefit is healthier cash flow: money spent on stock comes back quickly through fast sellers instead of sitting idle in lines that sell a little every few weeks. Shelves also match demand better, so customers find what they came for.",
								"To classify, look at units sold per item over a long enough period against the stock you hold. Items that sell steadily and turn over quickly are fast movers; items with high stock and low sales are slow movers to order less of, or to move on.",
								"For fast movers, set a minimum level and reorder point so you never run dry mid-cycle. For slow movers, consider a discount, a bundle with a fast seller, or stopping reorders to free shelf space and capital for better lines.",
								"Mind seasonality and holidays: a slow item on ordinary days can sell very fast in its season. Review the classification periodically rather than fixing it once for the whole year."
							]
						},
						{
							"title": "Multiple grocery branches: stocktakes and transfers that actually reconcile",
							"excerpt": "Stock figures that reconcile across branches let you transfer to where goods are needed, cut shrinkage and see exactly how each store performs.",
							"body": [
								"When stock figures can be trusted, the benefit is very practical: a branch that runs out receives a transfer from one holding plenty instead of a new purchase, the customer is served immediately and capital is not duplicated in two places.",
								"Reconciliation requires every movement to be recorded: goods-in, sales, transfers, and write-offs for expiry or damage. Transfers need clear out-and-in documents so goods in transit are tracked too, not lost between two stores.",
								"Regular cycle counts by area or category surface discrepancies early, while the cause is still traceable, instead of one large error-prone count at period end. Repeated variance in one category usually signals a process worth reviewing.",
								"Branch-level permissions matter as well: staff act only within their own store, while you see consolidated reports. Clear ownership is what makes the numbers trustworthy enough to decide on."
							]
						}
					]
				},
				"nha-thuoc": {
					"heroNote": "A trusted pharmacy advises carefully, keeps every batch and expiry date clear, and reminds chronic patients to refill on time as prescribed.",
					"benefits": [
						{
							"title": "Every batch and expiry date clear",
							"body": "Track batch and expiry for every line, with alerts on medicines nearing expiry so they are handled properly and never reach a customer out of date."
						},
						{
							"title": "Chronic patients never run out mid-course",
							"body": "Refill reminders based on the prescription and purchase history help patients stay on continuous treatment, and prompt them to see their doctor if anything changes."
						},
						{
							"title": "Advice backed by records, not memory",
							"body": "Purchase history and counselling notes help the pharmacist know what a customer already takes, advise more carefully, avoid duplication and refer to a doctor when beyond the pharmacy's scope."
						}
					],
					"pains": [
						"Many batches with different expiry dates; manual checks miss things and near-expiry medicines are spotted late.",
						"Chronic patients forget refill dates, take their medicine irregularly and return long after running out.",
						"Advice depends on each staff member's memory; a different face means the customer retells everything and key details get missed."
					],
					"solutions": [
						"Batch-and-expiry stock control with first-expiry-first-out picking and early alerts, handled in line with current regulations.",
						"Refill reminders following the prescription cycle, with prompts for periodic check-ups; the system only reminds — it never changes a doctor's instructions.",
						"Central customer records and counselling notes with strict access permissions so health information stays confidential."
					],
					"checklist": [
						"Which batches near expiry need action?",
						"Which chronic patients are due a refill this week?",
						"Is prescription stock sufficient for regular patients?",
						"Are counselling notes fully up to date?",
						"Are expired medicines separated, awaiting proper disposal?"
					],
					"toolTitle": "Try the medicine safety-stock estimator",
					"toolNote": "Estimate minimum stock from sales rate and supplier lead time, so essential medicines stay available while expiry stays under control.",
					"sideTitle": "Running a pharmacy with care and rigour",
					"articles": [
						{
							"title": "Batch and expiry control: the foundation of a trusted pharmacy",
							"excerpt": "Clear batch origin and expiry dates let a pharmacy dispense with confidence, handle any recall quickly and protect patients' health.",
							"body": [
								"The first benefit is patient safety: medicines sold are always in date and from a recorded batch, and if a manufacturer recalls a batch, the pharmacy can immediately see how much remains and who bought it, so customers can be contacted in time.",
								"The core routine is recording batch number and expiry at goods-in, dispensing on a first-expiry-first-out basis, and keeping expired or damaged medicines physically separate from the sales area, awaiting disposal under current regulations — never sold.",
								"Early alerts on near-expiry stock let the pharmacy act proactively: prioritise the nearer-expiry batch while appropriate, discuss returns with the supplier where policy allows, or plan proper destruction instead of letting stock accumulate.",
								"With a large formulary, software tracking batches and expiry with automatic alerts greatly reduces the risk of manual checks missing something. Periodic physical shelf checks remain necessary to reconcile records with real stock."
							]
						},
						{
							"title": "Chronic-medicine refill reminders: helping patients stay on treatment",
							"excerpt": "Taking medicine consistently as prescribed matters in chronic conditions. A timely reminder helps customers avoid running out mid-course.",
							"body": [
								"The clearest benefit is continuity: chronic patients are reminded before their medicine runs out, in time to refill or arrange a follow-up visit so their doctor can review and re-prescribe, instead of stopping treatment simply through forgetfulness.",
								"The pharmacy can base reminder timing on the prescription cycle and purchase history, with the customer's consent. Reminders should be brief, privacy-respecting, and always carry the advice: if symptoms are unusual or you want to change how you take the medicine, ask your doctor or pharmacist first.",
								"The limits of reminders must be clear: the pharmacy never adjusts dosage on its own, never substitutes for a doctor's diagnosis or instructions, and never advises extra medication beyond the prescription without proper professional assessment.",
								"Done properly, refill reminders help patients look after their health better and build long-term trust — customers return because they are genuinely cared for, not only because of price."
							]
						},
						{
							"title": "Pharmacy counselling: within scope, safe for the customer",
							"excerpt": "Good counselling helps customers use medicine correctly and know when to see a doctor. Clear boundaries are what build a pharmacy's reputation.",
							"body": [
								"The benefit of proper counselling is that customers understand how and when to take their medicine and its key cautions, reducing the risk of misuse, duplication or unsuitable combinations bought on their own initiative.",
								"Careful counselling usually starts with questions: who is the medicine for, what else are they taking, any allergies or underlying conditions, and how long have symptoms lasted. These details help the pharmacist judge safety more reliably.",
								"Knowing where to stop matters just as much: severe, prolonged or frequently recurring symptoms, or customers needing special caution such as pregnant women, young children and elderly people with multiple conditions, should be advised to see a doctor rather than self-treat.",
								"Recording the key points of counselling in the customer record, under strict access control, lets the next pharmacist continue the conversation instead of starting over. And the guiding principle remains: when in doubt, advise the customer to ask a doctor."
							]
						}
					]
				},
				"dien-thoai-dien-may": {
					"heroNote": "Phone and electronics buyers compare specifications closely — the store that presents clearly, offers transparent instalments and handles warranty well is where they buy.",
					"benefits": [
						{
							"title": "Easy spec comparison, faster decisions",
							"body": "Standardised specification tables per product group let customers compare screen, chip, storage and battery themselves, while staff advise on needs instead of reciting numbers."
						},
						{
							"title": "Transparent instalments widen who can buy",
							"body": "Showing the deposit, term and monthly amount right on the product page lets customers plan their budget, and helps the store sell higher-value devices without misunderstandings."
						},
						{
							"title": "Clear warranty handling brings customers back",
							"body": "Warranty lookup by serial number, with repair history and remaining cover, means fast handling exactly as promised — good after-sales service is why customers return."
						}
					],
					"pains": [
						"Specifications presented differently for every model; comparison is exhausting and staff advice is inconsistent.",
						"Instalments calculated by hand and quoted differently to each customer, inviting errors and disputes over the total payable.",
						"Warranty checked in paper books with no clear view of remaining cover or past repairs; customers wait and lose trust."
					],
					"solutions": [
						"A product catalogue with standardised industry attributes, filters and side-by-side comparison tables customers can check themselves.",
						"An instalment calculator by term and deposit, showing total cost clearly and saving the exact plan quoted to the customer.",
						"Central serial-number, warranty-card and repair-history management, with expiry reminders and progress tracking for the customer."
					],
					"checklist": [
						"Are all models' specs presented in one standard format?",
						"Does each instalment plan show the total payable clearly?",
						"Are serial numbers and warranty expiry recorded at sale?",
						"Which repair jobs have been waiting too long?",
						"Which models are running low or being discontinued?"
					],
					"toolTitle": "Try the per-device margin calculator",
					"toolNote": "Enter cost, selling price and attached costs to see the true margin per model, then decide promotions or instalment offers without giving the profit away.",
					"sideTitle": "Selling phones and electronics with confidence",
					"articles": [
						{
							"title": "Comparing specs by real needs: neither overbuying nor underbuying",
							"excerpt": "The strongest specification is not always the right one. Understanding real usage helps customers choose well and makes store advice more trustworthy.",
							"body": [
								"The benefit of needs-based comparison is that customers pay for what they actually use: someone who needs calls, family photos and common apps will be happy with a mid-range phone with good battery, rather than paying extra for performance they never touch.",
								"When comparing, place models side by side on the same criteria: display, performance, storage, camera, battery and software-update support. A consistent presentation makes real differences visible instead of hiding them behind different spec-sheet styles.",
								"Staff should start from usage questions: heavy gaming, lots of video, how many years before upgrading. From there, shortlist a few suitable options and explain each model's trade-offs honestly.",
								"The same applies to home appliances: capacity, power, energy consumption and installation conditions matter as much as price. A complete comparison upfront spares customers extra costs and disappointment after purchase."
							]
						},
						{
							"title": "Transparent instalments: customers know the total before signing",
							"excerpt": "Instalments help customers afford a better device within their means — as long as every figure is laid out clearly from the start.",
							"body": [
								"The benefit of transparent instalments is peace of mind on both sides: the customer knows exactly the deposit, each payment and the total; the store avoids disputes and lost trust later.",
								"A clear instalment plan states everything: device price, deposit, amount financed or remaining, term, payment per period, any fees, and the total payable by the end. Missing any figure invites misunderstanding.",
								"Customers should compare a few terms to see the trade-off between monthly payment and total cost, then choose what fits their income. Responsible advice never pushes a customer into payments beyond their means.",
								"Saving the quoted plan and signed contract per customer makes later lookups, payment reminders and questions fast and clear for both sides."
							]
						},
						{
							"title": "Clear warranty and returns: why customers come back",
							"excerpt": "Devices occasionally fail. How the store handles warranty is what customers remember and tell others about.",
							"body": [
								"The benefit of a clear warranty policy is confidence at the moment of purchase: customers know how long cover lasts, when returns or exchanges apply, how long handling takes and where to go when needed.",
								"The store should publish the policy in plain language, printed on the invoice or warranty card: duration, scope, exclusions and the committed handling time. Vagueness here is the root of most disputes.",
								"Operationally, serial-number lookup lets staff confirm instantly whether a device is still covered and what was repaired before, avoiding wrongful refusals or incorrect acceptance. Updating the customer while they wait also greatly reduces anxiety.",
								"One well-handled warranty case often keeps a customer for many future purchases, from accessories to new devices for the whole family. Good after-sales service is not excess cost; it is an investment in reputation."
							]
						}
					]
				},
				"vat-lieu-xay-dung": {
					"heroNote": "Quotes per project, deliveries on schedule in each phase, and clear receivables per customer — that is how a building-materials supplier keeps contractors and homeowners for the long term.",
					"benefits": [
						{
							"title": "Project-based quotes customers approve easily",
							"body": "Quotes itemised by work package, quantity, unit price and delivery terms help homeowners and contractors compare and approve quickly, with less haggling because everything is transparent."
						},
						{
							"title": "Deliveries matched to construction progress",
							"body": "A delivery schedule per construction phase, with clear confirmations and documents, keeps the site from waiting on materials, avoids overloading the laydown area and controls losses."
						},
						{
							"title": "Clear receivables, collections without friction",
							"body": "Receivables tracked per customer and per project, reconcilable against every delivery note, make payment reminders a matter of shared figures and preserve long-term relationships."
						}
					],
					"pains": [
						"Handwritten or scattered spreadsheet quotes, revised in multiple versions, with neither side sure which is final.",
						"Deliveries run on memory and phone calls; sites wait for materials or stock piles up, and losses are hard to trace.",
						"Receivables kept in notebooks reconcile differently at period end, turning collection into argument and losing regular customers."
					],
					"solutions": [
						"Versioned project quotes with clear items and terms; whichever version the customer approves becomes the basis for delivery.",
						"Phased delivery plans with signed delivery notes, tracking of each trip's status and yard stock.",
						"Receivables accumulated automatically from deliveries and payments, with ageing reports and reminders based on figures both sides can see."
					],
					"checklist": [
						"Is the project quote itemised with clear quantities?",
						"Does the next delivery match construction progress?",
						"Are all delivery notes signed for?",
						"Which customers' payments fall due soon?",
						"Is yard stock enough for all active projects?"
					],
					"toolTitle": "Try the quick materials quote builder",
					"toolNote": "Pick items and enter quantities to estimate a project quote total — a starting point for discussion before the detailed survey.",
					"sideTitle": "Supplying building materials, in practice",
					"articles": [
						{
							"title": "Project-based materials quotes: clear items, easy approval, fewer surprises",
							"excerpt": "A quote with clear items and terms helps homeowners and contractors decide fast and reduces disputes during actual construction.",
							"body": [
								"The biggest benefit of a project-based quote is that the customer sees the full cost picture upfront: each material item, estimated quantity, unit price, transport cost and payment terms, instead of a single unverifiable total.",
								"A good quote states what is included and excluded, how long unit prices remain valid, and how differences between estimated and actual quantities are handled. Building-material prices move over time, so a clear validity window prevents misunderstandings.",
								"When the customer changes materials or quantities, issue a new quote version rather than editing over the old one. Version history keeps both sides certain about which agreement they are on.",
								"Finally, the approved quote should become the basis for the delivery plan and later receivables reconciliation. One thread from quote to delivery note makes every later figure traceable to its source."
							]
						},
						{
							"title": "Delivering materials on schedule: no waiting site, no overloaded yard",
							"excerpt": "Delivering by construction phase instead of all at once reduces losses, protects material quality and keeps the build on rhythm.",
							"body": [
								"The clearest benefit is progress: materials arrive just when needed, the crew never waits, and the laydown area is not piled up in ways that cause damage, loss or obstruction.",
								"To achieve this, the delivery plan should follow key construction milestones, agreeing in advance the delivery window, drop point and site receiver. Each trip carries a note stating material type and quantity, signed by both sides.",
								"Some materials are sensitive to weather and storage time, such as cement or moisture-prone goods, and need delivery close to the moment of use plus proper on-site storage. Delivering too early can degrade quality before installation.",
								"When the schedule changes, updating the delivery plan promptly and informing drivers, yard staff and the site crew alike avoids trucks arriving with nobody to receive them, or a site waiting while goods have not left."
							]
						},
						{
							"title": "Managing materials receivables: clear figures, preserved relationships",
							"excerpt": "Credit is customary in construction. Transparent receivables per project help collect on time without losing the customer.",
							"body": [
								"The benefit of clear receivables is that payment reminders become figure reconciliation instead of memory disputes: every amount ties to a specific delivery note, date, quantity and receiver's signature.",
								"Agree credit limits and payment terms per customer from the start, linked to project milestones where appropriate. Clear terms upfront let both sides plan cash flow and avoid surprises at due date.",
								"An ageing report shows what falls due soon, what is overdue and by how long, so effort goes to the right place. Early, polite reminders with a detailed statement usually work better than urgent chasing after long delays.",
								"When both sides' figures match, the business relationship holds and the customer happily orders for the next project. A reputation for clear payment dealing is a real competitive advantage in this trade."
							]
						}
					]
				},
				"noi-that-gia-dung": {
					"heroNote": "Furniture customers buy with their eyes first and trust second — beautiful imagery with clear configuration quotes and transparent progress closes high-value orders.",
					"benefits": [
						{
							"title": "Configuration-based quotes customers can budget against",
							"body": "Quotes that separate materials, dimensions, fittings and installation labour help customers choose an option within budget while understanding exactly what they get."
						},
						{
							"title": "Visible progress, no anxious chasing",
							"body": "Sharing production, delivery and installation milestones lets customers follow along, cutting progress-chasing calls and building a sense of being looked after while they wait."
						},
						{
							"title": "Structured handover, fewer post-delivery disputes",
							"body": "A handover record with condition photos and a checklist aligns both sides on quality at delivery, giving later warranty handling a clear basis."
						}
					],
					"pains": [
						"Quotes given as one total figure; customers cannot tell what is material and what is labour, making comparison nearly impossible.",
						"Made-to-order jobs run for weeks with customers unsure which stage they are at, calling repeatedly to ask.",
						"Handover without careful inspection turns later-discovered scratches or small defects into arguments over responsibility."
					],
					"solutions": [
						"Configuration quotes per item with material and fitting options and alternatives, saving the exact version the customer approved.",
						"Order tracking by milestone — design approval, production, delivery, installation — with automatic customer updates at each step.",
						"A handover process with checklist, photos and signed confirmation, linked to each product's warranty record."
					],
					"checklist": [
						"Does the quote separate materials, fittings and installation?",
						"Are approved dimensions and colours confirmed in writing?",
						"Which production milestone is each order at?",
						"Are delivery and installation booked with the customer?",
						"Are the handover record and warranty ready?"
					],
					"toolTitle": "Try the furniture quote estimator",
					"toolNote": "Choose items, materials and dimensions to estimate an initial cost range, before the site survey and detailed quote.",
					"sideTitle": "Furniture work customers trust",
					"articles": [
						{
							"title": "Configuration-based furniture quotes: customers see where their money goes",
							"excerpt": "Separating materials, fittings and installation helps customers fit their budget without blindly trading away quality.",
							"body": [
								"The clearest benefit is budget control: with an itemised quote, customers can upgrade what matters to them, such as a kitchen worktop or cabinet fittings, and save where the experience is barely affected.",
								"A complete configuration quote states the main material, surface finish, fitting type, dimensions, quantities, transport and installation costs, and the warranty period for each part. These details are the basis for fair comparison between options.",
								"When a customer wants to reduce cost, offer alternatives with concrete trade-offs: how materials differ in durability, feel and maintenance. Honest trade-off advice helps customers decide confidently with little regret after installation.",
								"The approved quote version should be saved as the production basis. Any later change needs written confirmation with the cost difference, avoiding misunderstandings at handover."
							]
						},
						{
							"title": "Tracking furniture order progress: waiting without worry",
							"excerpt": "Made-to-order furniture takes production time. Proactive progress updates turn waiting into a cared-for experience.",
							"body": [
								"The benefit of progress updates is that customers can plan their lives: knowing delivery and installation dates lets them prepare the space and arrange to be home, instead of waiting passively for a surprise call.",
								"Milestones worth sharing typically include design and dimension sign-off, production start, surface finishing, quality check, and the delivery and installation appointment. A short update at each, with real photos where possible, creates a sense of transparency.",
								"If progress slips, early notice with the reason and a new date is always better than silence. Customers usually forgive a problem explained honestly, but lose trust when they must chase repeatedly for news.",
								"For the workshop and store, a central progress board reveals which orders are stuck at which stage, so they can be prioritised before becoming customer-facing delays. Good internal management is the foundation of a good external experience."
							]
						},
						{
							"title": "Furniture inspection and handover: careful upfront, easy afterwards",
							"excerpt": "A structured handover inspection protects both customer and maker, and gives the warranty period a clear starting point.",
							"body": [
								"The benefit of careful inspection is that issues are found and agreed on the spot: surfaces, gaps, door softness, drawer runners, colour against the approved sample. Fixing while the installation team is still on site is always faster and cheaper than returning later.",
								"The inspection checklist should follow each item in the approved quote, with condition photos taken at handover. The record states what passes, what needs remedy and by when.",
								"Customers should also receive basic use and care guidance: how to clean surfaces, avoiding damp and direct heat, load limits for shelves and drawers. Short, memorable guidance keeps products looking good longer and reduces misuse-related faults.",
								"Finally, warranty information must be clear: duration, scope and how to get support. A thoughtful handover closes the order with a good impression — the thing that makes customers recommend you to friends and family."
							]
						}
					]
				},
				"gara-o-to-xe-may": {
					"heroNote": "Customers choose a garage for skill and clarity: fast booking, quotes before repair and a transparent vehicle history keep them coming back every service cycle.",
					"benefits": [
						{
							"title": "Fast service booking, no waiting around",
							"body": "Customers pick a time slot and the garage prepares the bay and needed parts in advance, so work starts on arrival instead of queuing."
						},
						{
							"title": "Service reminders on time, longer vehicle life",
							"body": "Reminders by mileage or time help customers not miss oil changes, brake and tyre checks, keeping the vehicle safe and avoiding larger, costlier failures later."
						},
						{
							"title": "Clear vehicle history, quotes that earn trust",
							"body": "Records of every repair, part replaced and cost help customers understand why new work is needed, with advice based on their own vehicle's real data."
						}
					],
					"pains": [
						"Customers arrive all at once, bays overload, vehicles wait long and verbal appointments get forgotten or double-booked.",
						"Customers forget service intervals, run overdue on oil changes and skip safety checks until something breaks.",
						"Repair history lives in notebooks or mechanics' memory; customers cannot tell what was replaced and suspect invented work."
					],
					"solutions": [
						"Booking by service bay and time slot with automatic customer confirmation, and mechanic scheduling built around confirmed appointments.",
						"Service reminders by mileage and time, listing expected items so customers can plan time and budget ahead.",
						"A central vehicle record: repair history, parts, per-item warranty and quotes approved before work begins."
					],
					"checklist": [
						"Are today's bookings assigned to bays and mechanics?",
						"Which vehicles are due a service reminder?",
						"Has the customer approved the repair quote?",
						"Are parts ready for upcoming appointments?",
						"Are finished vehicles checked and customers notified?"
					],
					"toolTitle": "Try booking a service slot",
					"toolNote": "Choose vehicle type, service items and a preferred time to see how booking works before the garage adopts it officially.",
					"sideTitle": "Running a garage customers trust",
					"articles": [
						{
							"title": "Effective service booking: no customer waiting, no overloaded garage",
							"excerpt": "Clear bay-based scheduling lets a garage serve more vehicles per day while every customer is looked after on time.",
							"body": [
								"The first benefit is respect for the customer's time: arrive at the booked hour, the vehicle goes straight into a bay, and the expected finish time is known for planning the day. This experience is why customers choose a garage with appointments over one where they arrive and wait.",
								"For booking to work, the garage estimates duration for common jobs, keeps some capacity for urgent walk-ins, and confirms with the customer before the appointment. Parts for booked jobs should be prepared in advance.",
								"When a customer is late or cancels, updating immediately lets the garage fill the gap instead of leaving a bay idle. Conversely, extra work discovered during repair needs a revised completion time communicated to the customer.",
								"Over time, booking data shows which hours are busiest and which jobs run longer than estimated, helping the garage adjust staffing and time estimates with growing accuracy."
							]
						},
						{
							"title": "Periodic service reminders: preventing big failures with small, timely care",
							"excerpt": "On-time servicing keeps vehicles safe, durable and cheaper than repairing after failure. A timely reminder benefits customer and garage alike.",
							"body": [
								"The biggest benefit is safety and cost: oil changes and brake, tyre and battery checks on schedule catch wear early, while it is still simple to fix, instead of becoming a roadside incident or damage spreading to other components.",
								"Reminder cycles should follow the vehicle manufacturer's recommendations, combining mileage driven and time since the last service — whichever comes first. Low-mileage vehicles still need time-based checks because oil and rubber age with the calendar.",
								"An effective reminder states the expected items and how long they take, so the customer can plan. Avoid reminding too often; a timely, brief message with an immediate booking option is enough.",
								"For the garage, regular reminders create a steady flow of customers instead of depending on breakdowns, and build an image of a long-term vehicle-care partner rather than only a place for emergencies."
							]
						},
						{
							"title": "Vehicle history and pre-repair quotes: transparency builds trust",
							"excerpt": "Customers feel most confident knowing what their vehicle has had done, what it needs next and what it will cost — before a single bolt is loosened.",
							"body": [
								"The benefit of a complete vehicle record is that every recommendation has a basis: which parts were replaced when, what falls due next, which faults appeared before. Customers can see they are not being sold work just done.",
								"A transparent process starts with inspection and an itemised quote separating parts and labour, with work beginning only after customer approval. Anything extra found mid-repair means pausing, reporting and waiting for confirmation — never proceeding unilaterally.",
								"After repair, the invoice and record update what was done, the warranty per item and the next service milestone. Removed old parts should be shown to the customer or returned on request — a small habit that builds substantial trust.",
								"In the long run, service history also helps when the customer resells the vehicle: a complete maintenance record proves the vehicle was well cared for. A garage that keeps proper records gives customers value far beyond the immediate repair."
							]
						}
					]
				}
			}
		}
	}
};

export const SITE_COPY_GUIDES_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"categories": [
				{
					"name": "Bắt đầu",
					"description": "Đăng nhập, làm quen giao diện admin và các thao tác nền tảng để bắt đầu sử dụng MER Platform."
				},
				{
					"name": "Bán hàng & POS",
					"description": "Bán hàng tại quầy, xử lý đơn hàng và in hóa đơn cho khách ngay tại điểm bán."
				},
				{
					"name": "Kho & sản phẩm",
					"description": "Tạo sản phẩm, quản lý mã vạch và biến thể, nhập kho, kiểm kho và chuyển kho giữa các chi nhánh."
				},
				{
					"name": "Khách hàng & CRM",
					"description": "Khuyến mãi, tích điểm thành viên, đặt lịch dịch vụ và nhắc hẹn để chăm sóc khách hàng tốt hơn."
				},
				{
					"name": "Thanh toán",
					"description": "Nhận thanh toán bằng mã QR ngân hàng và ví điện tử, đồng thời đối soát giao dịch với đơn hàng."
				},
				{
					"name": "Báo cáo",
					"description": "Theo dõi doanh thu, lợi nhuận và hiệu quả kinh doanh theo thời gian, chi nhánh và đơn hàng."
				},
				{
					"name": "Website & nội dung",
					"description": "Bật hoặc tắt module theo từng website, đăng bài viết và tối ưu SEO cho nội dung hiển thị ra ngoài."
				},
				{
					"name": "Tài khoản & phân quyền",
					"description": "Thêm chi nhánh, phân quyền nhân viên theo vai trò và sao lưu hoặc xuất dữ liệu khi cần."
				}
			],
			"guides": [
				{
					"title": "Đăng nhập admin và đổi ngôn ngữ Việt / Anh",
					"excerpt": "Đăng nhập vào trang quản trị MER, làm quen menu module và chuyển ngôn ngữ hiển thị giữa tiếng Việt và English ngay trong phiên làm việc.",
					"goal": "Vào được trang quản trị bằng tài khoản được cấp và đổi ngôn ngữ giao diện theo nhu cầu của từng nhân viên.",
					"steps": [
						"Mở địa chỉ trang quản trị của cửa hàng hoặc doanh nghiệp, nhập email và mật khẩu của tài khoản được cấp rồi đăng nhập.",
						"Nếu tài khoản đã tự bật xác thực hai lớp, nhập mã xác thực từ ứng dụng trên điện thoại để hoàn tất đăng nhập.",
						"Sau khi vào admin, xem Dashboard tổng quan để nắm nhanh số liệu bán hàng, đơn hàng và các cảnh báo cần xử lý trong ngày.",
						"Quan sát menu bên trái: mỗi module nghiệp vụ là một menu lớn, mở ra sẽ thấy Dashboard, danh sách và các chức năng con của module đó.",
						"Để đổi ngôn ngữ, dùng bộ chọn ngôn ngữ trên thanh công cụ của admin và chọn Tiếng Việt hoặc English.",
						"Kiểm tra lại menu và nhãn trên màn hình: toàn bộ chữ hiển thị chuyển sang ngôn ngữ đã chọn ngay trong phiên, không cần đăng nhập lại.",
						"Khi kết thúc ca làm việc, đăng xuất khỏi admin để bảo vệ tài khoản, nhất là trên máy dùng chung tại quầy."
					],
					"notes": [
						"MER chỉ hiển thị hai ngôn ngữ tiếng Việt và English; dữ liệu bạn tự nhập như tên sản phẩm hay tên khách hàng vẫn giữ nguyên như lúc nhập.",
						"Không dùng chung một tài khoản cho nhiều nhân viên vì lịch sử thao tác và phân quyền được ghi theo từng tài khoản.",
						"Nếu quên mật khẩu hoặc bị khóa tài khoản, liên hệ quản trị viên của doanh nghiệp để được cấp lại quyền truy cập."
					]
				},
				{
					"title": "Tìm kiếm không dấu trong toàn bộ admin",
					"excerpt": "Gõ không dấu, thừa khoảng trắng hay khác hoa thường vẫn tìm đúng sản phẩm, khách hàng và đơn hàng trong MER.",
					"goal": "Tìm nhanh bất kỳ bản ghi nào trong admin mà không cần gõ đúng dấu tiếng Việt.",
					"steps": [
						"Mở module chứa dữ liệu cần tìm, ví dụ danh sách sản phẩm, khách hàng hoặc đơn hàng.",
						"Gõ từ khóa vào ô tìm kiếm của danh sách, có thể gõ không dấu như dien thoai thay vì Điện thoại.",
						"Không cần lo hoa thường hay khoảng trắng thừa: hệ thống tự chuẩn hóa từ khóa trước khi đối chiếu.",
						"Danh sách tự lọc ngay khi bạn gõ, hiển thị các bản ghi khớp với từ khóa ở tên, mã hoặc thông tin liên quan.",
						"Kết hợp thêm bộ lọc theo chi nhánh, trạng thái hoặc khoảng thời gian để thu hẹp kết quả khi dữ liệu nhiều.",
						"Nhấn vào một dòng trong kết quả để mở trang chi tiết và xem hoặc sửa thông tin của bản ghi đó.",
						"Xóa từ khóa và bộ lọc để quay lại danh sách đầy đủ, sắp xếp mới nhất lên đầu như mặc định."
					],
					"notes": [
						"Tìm kiếm không dấu áp dụng cho cả tên có dấu và tên không dấu, nên kết quả vẫn chính xác bất kể cách gõ.",
						"Khi tìm theo mã sản phẩm, mã đơn hoặc số điện thoại, hãy gõ đúng dãy ký tự để ra kết quả nhanh nhất."
					]
				},
				{
					"title": "Bán hàng tại quầy POS và in hóa đơn",
					"excerpt": "Tạo đơn bán tại quầy, quét mã vạch hoặc tìm sản phẩm, nhận tiền, trừ kho tự động và in hóa đơn cho khách.",
					"goal": "Hoàn thành một đơn bán tại quầy từ lúc chọn hàng đến lúc in hóa đơn và ghi nhận doanh thu.",
					"steps": [
						"Mở module bán hàng và vào màn hình POS của chi nhánh đang đứng quầy.",
						"Quét mã vạch sản phẩm bằng máy quét, hoặc gõ tên không dấu vào ô tìm kiếm để thêm hàng vào đơn.",
						"Điều chỉnh số lượng từng dòng hàng, chọn đúng biến thể như màu sắc hoặc kích thước nếu sản phẩm có nhiều lựa chọn.",
						"Gắn khách hàng vào đơn bằng cách tìm theo tên hoặc số điện thoại, hoặc để khách lẻ nếu khách không cung cấp thông tin.",
						"Áp dụng khuyến mãi đang chạy hoặc điểm tích lũy của khách nếu đủ điều kiện, kiểm tra lại tổng tiền và tiền giảm.",
						"Chọn hình thức thanh toán như tiền mặt, chuyển khoản QR hoặc ví điện tử, nhập số tiền khách đưa để hệ thống tính tiền thừa.",
						"Xác nhận hoàn tất đơn: hệ thống ghi nhận doanh thu, trừ tồn kho tại chi nhánh và lưu lịch sử giao dịch.",
						"In hóa đơn cho khách từ màn hình hoàn tất đơn, hoặc gửi hóa đơn điện tử nếu khách muốn nhận qua kênh trực tuyến."
					],
					"notes": [
						"Nếu sản phẩm hết hàng tại chi nhánh, hệ thống cảnh báo để bạn kiểm tra tồn ở chi nhánh khác hoặc tạo đơn đặt trước cho khách.",
						"Hóa đơn in lại được từ chi tiết đơn hàng trong danh sách đơn, phục vụ trường hợp khách làm mất hóa đơn giấy.",
						"Cuối ca, đối chiếu tiền mặt trong két với báo cáo bán hàng theo ca để phát hiện chênh lệch sớm."
					]
				},
				{
					"title": "Tạo sản phẩm với mã vạch và biến thể",
					"excerpt": "Thêm sản phẩm mới kèm danh mục, giá bán, mã vạch và các biến thể như màu sắc, kích thước để bán hàng và quản lý kho chính xác.",
					"goal": "Có một sản phẩm hoàn chỉnh trong hệ thống, quét được mã vạch tại POS và theo dõi tồn kho theo từng biến thể.",
					"steps": [
						"Mở module sản phẩm, vào danh sách sản phẩm và chọn thêm mới để mở trang chi tiết tạo sản phẩm.",
						"Nhập tên sản phẩm, chọn danh mục và thương hiệu nếu có, viết mô tả ngắn giúp nhân viên và khách dễ nhận diện.",
						"Đặt giá bán và giá vốn, chọn đơn vị tính phù hợp như cái, hộp hoặc kilogram tùy mặt hàng.",
						"Nhập mã vạch in trên bao bì, hoặc để hệ thống tự sinh mã nếu sản phẩm chưa có mã vạch sẵn.",
						"Nếu sản phẩm có nhiều lựa chọn, khai báo thuộc tính như màu sắc và kích thước để hệ thống tạo các biến thể tương ứng.",
						"Với từng biến thể, kiểm tra mã hàng, mã vạch riêng và giá bán riêng nếu các biến thể chênh lệch giá.",
						"Nhập tồn kho ban đầu cho từng chi nhánh hoặc kho, đồng thời đặt mức tồn tối thiểu để nhận cảnh báo sắp hết hàng.",
						"Lưu sản phẩm, quay lại danh sách và tìm thử bằng tên không dấu hoặc quét mã vạch để chắc chắn bán được tại POS."
					],
					"notes": [
						"Mỗi biến thể nên có mã vạch riêng để quét tại quầy ra đúng màu sắc, kích thước và trừ đúng tồn kho.",
						"Đặt tên sản phẩm nhất quán theo một quy ước chung giúp tìm kiếm và báo cáo theo danh mục rõ ràng hơn.",
						"Khi ngừng kinh doanh một mặt hàng, hãy ẩn hoặc ngừng bán thay vì xóa để giữ lịch sử đơn hàng và báo cáo cũ."
					]
				},
				{
					"title": "Nhập kho và kiểm kho định kỳ",
					"excerpt": "Tạo phiếu nhập kho từ nhà cung cấp, cập nhật tồn và giá vốn, rồi kiểm kho để đối chiếu số liệu hệ thống với thực tế.",
					"goal": "Tồn kho trong hệ thống khớp với hàng thực tế trong kho, giá vốn được cập nhật theo từng lần nhập.",
					"steps": [
						"Mở module kho, vào danh sách phiếu nhập và tạo phiếu nhập mới cho chi nhánh hoặc kho nhận hàng.",
						"Chọn nhà cung cấp, thêm từng sản phẩm vào phiếu bằng cách tìm tên không dấu hoặc quét mã vạch trên thùng hàng.",
						"Nhập số lượng thực nhận và giá nhập của từng dòng, đối chiếu với hóa đơn hoặc phiếu giao hàng của nhà cung cấp.",
						"Kiểm tra tổng tiền phiếu nhập, ghi chú chênh lệch nếu hàng giao thiếu, thừa hoặc hư hỏng.",
						"Xác nhận phiếu nhập để hệ thống cộng tồn kho, cập nhật giá vốn và ghi nhận công nợ nhà cung cấp nếu mua chịu.",
						"Khi đến kỳ kiểm kho, tạo phiếu kiểm kho cho kho hoặc danh mục cần đếm và in danh sách để nhân viên đếm thực tế.",
						"Nhập số lượng đếm được của từng sản phẩm, hệ thống tự tính chênh lệch thừa thiếu so với tồn trên sổ.",
						"Xem lại các dòng chênh lệch, xác nhận điều chỉnh để tồn kho khớp thực tế và lưu lại lịch sử kiểm kho."
					],
					"notes": [
						"Chỉ xác nhận phiếu nhập khi đã đếm đủ hàng thực tế, tránh nhập theo hóa đơn rồi phải điều chỉnh nhiều lần.",
						"Nên kiểm kho vào thời điểm ít giao dịch như đầu ngày hoặc cuối ngày để số liệu đếm không bị lệch do bán hàng phát sinh.",
						"Chênh lệch kiểm kho lớn và lặp lại ở cùng mặt hàng thường là dấu hiệu thất thoát hoặc nhập sai mã, cần kiểm tra nguyên nhân."
					]
				},
				{
					"title": "Chuyển kho giữa các chi nhánh",
					"excerpt": "Điều chuyển hàng từ chi nhánh thừa sang chi nhánh thiếu, theo dõi trạng thái vận chuyển và xác nhận khi hàng đến nơi.",
					"goal": "Hàng được chuyển đúng chi nhánh, đúng số lượng và tồn kho hai đầu luôn khớp với thực tế.",
					"steps": [
						"Kiểm tra tồn kho theo chi nhánh trong module kho để xác định nơi thừa hàng và nơi đang cần bổ sung.",
						"Tạo phiếu chuyển kho mới, chọn chi nhánh hoặc kho gửi và chi nhánh hoặc kho nhận.",
						"Thêm sản phẩm và biến thể cần chuyển, nhập số lượng chuyển không vượt quá tồn khả dụng ở nơi gửi.",
						"Ghi chú lý do chuyển và thời gian dự kiến hàng đến để chi nhánh nhận chủ động sắp xếp nhân sự nhận hàng.",
						"Xác nhận xuất chuyển: hệ thống trừ tồn ở nơi gửi và ghi nhận lượng hàng đang trên đường vận chuyển.",
						"In phiếu chuyển kho kèm theo hàng để nhân viên vận chuyển và chi nhánh nhận đối chiếu khi giao nhận.",
						"Khi hàng đến, chi nhánh nhận mở phiếu chuyển, đếm thực tế và xác nhận nhận đủ hoặc ghi nhận thiếu, hư hỏng nếu có.",
						"Sau khi xác nhận nhận, hệ thống cộng tồn vào chi nhánh nhận và đóng phiếu chuyển để tra cứu về sau."
					],
					"notes": [
						"Hàng đang chuyển chưa tính vào tồn bán được của cả hai chi nhánh, tránh bán trùng khi hàng chưa đến nơi.",
						"Nếu số lượng nhận thực tế khác phiếu chuyển, ghi nhận chênh lệch ngay lúc nhận để xử lý với bên vận chuyển."
					]
				},
				{
					"title": "Tạo khuyến mãi và tích điểm thành viên",
					"excerpt": "Thiết lập chương trình giảm giá theo thời gian, sản phẩm hoặc giá trị đơn, kết hợp tích và đổi điểm cho khách hàng thành viên.",
					"goal": "Khuyến mãi tự áp dụng đúng điều kiện khi bán hàng và điểm thành viên được tích, đổi minh bạch cho khách.",
					"steps": [
						"Mở module khách hàng hoặc khuyến mãi, vào danh sách chương trình và tạo chương trình khuyến mãi mới.",
						"Đặt tên chương trình, chọn hình thức ưu đãi như giảm phần trăm, giảm số tiền cố định hoặc tặng kèm sản phẩm.",
						"Thiết lập điều kiện áp dụng: khoảng thời gian chạy chương trình, chi nhánh áp dụng, sản phẩm hoặc danh mục được giảm.",
						"Đặt ngưỡng kích hoạt như giá trị đơn tối thiểu hoặc số lượng mua tối thiểu, kèm giới hạn số lần dùng nếu cần.",
						"Trong phần thành viên, cấu hình tỷ lệ tích điểm theo giá trị đơn hàng và giá trị quy đổi khi khách dùng điểm trừ tiền.",
						"Lưu và kích hoạt chương trình, kiểm tra trạng thái đang chạy trong danh sách khuyến mãi.",
						"Bán thử một đơn tại POS có gắn khách hàng thành viên để chắc chắn giảm giá và điểm tích lũy tính đúng.",
						"Theo dõi hiệu quả chương trình trong báo cáo khuyến mãi: số đơn áp dụng, tổng tiền giảm và điểm đã phát hành."
					],
					"notes": [
						"Khi nhiều khuyến mãi cùng thỏa điều kiện, hãy kiểm tra quy tắc ưu tiên để tránh giảm chồng ngoài dự tính.",
						"Thông báo rõ điều kiện và thời hạn chương trình cho nhân viên quầy để tư vấn đúng cho khách.",
						"Điểm thành viên nên có hạn sử dụng và quy tắc làm tròn rõ ràng, công bố cho khách ngay từ đầu."
					]
				},
				{
					"title": "Đặt lịch dịch vụ và nhắc hẹn khách hàng",
					"excerpt": "Tạo lịch hẹn dịch vụ cho khách, phân công nhân viên phụ trách và gửi nhắc hẹn để giảm tình trạng khách quên lịch.",
					"goal": "Lịch hẹn được quản lý tập trung theo ngày, chi nhánh và nhân viên, khách nhận nhắc hẹn đúng lúc.",
					"steps": [
						"Mở module lịch hẹn hoặc dịch vụ, xem lịch theo ngày của chi nhánh để biết khung giờ còn trống.",
						"Tạo lịch hẹn mới, chọn khách hàng bằng cách tìm theo tên hoặc số điện thoại, hoặc thêm khách mới nếu chưa có hồ sơ.",
						"Chọn dịch vụ khách đặt, ngày giờ hẹn và thời lượng dự kiến để hệ thống giữ khung giờ tương ứng.",
						"Phân công nhân viên phụ trách thực hiện dịch vụ, ghi chú yêu cầu riêng của khách nếu có.",
						"Lưu lịch hẹn và kiểm tra lịch hẹn xuất hiện đúng vị trí trên lịch ngày của chi nhánh.",
						"Bật nhắc hẹn tự động trước giờ hẹn theo mốc thời gian phù hợp, ví dụ trước một ngày và trước vài giờ.",
						"Khi khách đến, cập nhật trạng thái lịch hẹn thành đã đến và chuyển sang tạo đơn dịch vụ để thanh toán.",
						"Nếu khách hủy hoặc đổi giờ, cập nhật trạng thái và khung giờ mới để giải phóng lịch cho khách khác đặt."
					],
					"notes": [
						"Kiểm tra trùng lịch của nhân viên phụ trách trước khi xác nhận hẹn với khách, nhất là giờ cao điểm cuối tuần.",
						"Ghi lại lịch sử hủy hẹn của khách để có chính sách đặt cọc phù hợp với các trường hợp hủy nhiều lần."
					]
				},
				{
					"title": "Thanh toán QR ngân hàng, ví điện tử và đối soát",
					"excerpt": "Nhận tiền qua mã QR ngân hàng và ví điện tử tại quầy hoặc trên website, rồi đối soát giao dịch với đơn hàng mỗi ngày.",
					"goal": "Khách thanh toán không tiền mặt nhanh chóng, hệ thống chỉ ghi nhận đã thanh toán khi giao dịch được xác thực và khớp đơn.",
					"steps": [
						"Mở module thanh toán, kiểm tra các kênh đã kết nối như tài khoản ngân hàng nhận QR và các ví điện tử đang sử dụng.",
						"Đảm bảo thông tin tài khoản nhận tiền và tên hiển thị cho khách là chính xác trước khi đưa vào vận hành.",
						"Khi bán hàng tại POS hoặc tạo đơn trên website, chọn hình thức thanh toán QR ngân hàng hoặc ví điện tử.",
						"Hệ thống tạo mã QR hoặc liên kết thanh toán đúng số tiền của đơn, khách quét mã bằng ứng dụng ngân hàng hoặc ví để trả tiền.",
						"Chờ hệ thống xác thực giao dịch từ ngân hàng hoặc nhà cung cấp ví; chỉ khi khớp số tiền và mã đơn, đơn mới chuyển sang đã thanh toán.",
						"Không tự xác nhận đã nhận tiền chỉ dựa vào ảnh chụp màn hình của khách nếu hệ thống chưa ghi nhận giao dịch.",
						"Cuối ngày, mở báo cáo đối soát thanh toán để so khớp giao dịch đã nhận với danh sách đơn hàng theo từng kênh.",
						"Xử lý các giao dịch lệch, thiếu hoặc trùng bằng cách kiểm tra mã đơn và liên hệ ngân hàng hoặc nhà cung cấp ví khi cần."
					],
					"notes": [
						"Mã QR theo từng đơn giúp đối soát tự động chính xác hơn mã QR cố định dán tại quầy.",
						"Hoàn tiền cho khách nên thực hiện qua đúng kênh thanh toán ban đầu để sổ sách và đối soát không bị lệch.",
						"Giữ bí mật thông tin kết nối thanh toán và chỉ cấp quyền xem báo cáo đối soát cho nhân viên phụ trách tài chính."
					]
				},
				{
					"title": "Xem báo cáo doanh thu và lãi theo đơn",
					"excerpt": "Theo dõi doanh thu, giá vốn và lợi nhuận theo ngày, chi nhánh, kênh bán và từng đơn hàng để ra quyết định kinh doanh.",
					"goal": "Nắm được doanh thu và lợi nhuận thực tế, biết đơn hàng hoặc nhóm hàng nào đang tạo lãi tốt nhất.",
					"steps": [
						"Mở module báo cáo và vào Dashboard tổng quan để xem doanh thu, số đơn và lợi nhuận của kỳ hiện tại.",
						"Chọn khoảng thời gian cần xem như hôm nay, tuần này, tháng này hoặc khoảng tùy chỉnh theo nhu cầu phân tích.",
						"Lọc theo chi nhánh, kênh bán tại quầy hoặc website, và nhân viên bán hàng để so sánh hiệu quả giữa các điểm bán.",
						"Xem biểu đồ doanh thu theo thời gian để nhận diện ngày cao điểm, xu hướng tăng giảm và mùa vụ.",
						"Mở báo cáo lãi theo đơn, sắp xếp theo lợi nhuận để tìm các đơn lãi cao nhất và các đơn bán dưới giá vốn nếu có.",
						"Đi sâu vào chi tiết một đơn để xem từng dòng hàng, giá bán, giá vốn, giảm giá và lợi nhuận của đơn đó.",
						"Đối chiếu doanh thu báo cáo với báo cáo đối soát thanh toán và tiền mặt cuối ca để bảo đảm số liệu khớp nhau.",
						"Xuất báo cáo ra tệp bảng tính khi cần gửi cho kế toán hoặc lưu trữ phục vụ họp tổng kết kỳ."
					],
					"notes": [
						"Lợi nhuận chỉ chính xác khi giá vốn được cập nhật đúng qua các phiếu nhập kho, hãy nhập kho đầy đủ trước khi xem báo cáo lãi.",
						"Đơn bị hủy hoặc hoàn hàng cần được xử lý đúng trạng thái để không làm phồng doanh thu trong báo cáo.",
						"So sánh cùng kỳ thay vì chỉ nhìn con số tuyệt đối sẽ cho thấy tăng trưởng thật của cửa hàng."
					]
				},
				{
					"title": "Bật hoặc tắt module theo từng website",
					"excerpt": "Mỗi website trên MER Platform dùng chung một nền tảng nhưng bật tắt module theo nhu cầu riêng, không cần triển khai lại hệ thống.",
					"goal": "Website chỉ hiển thị và vận hành những module thực sự cần, giao diện admin gọn gàng theo đúng mô hình kinh doanh.",
					"steps": [
						"Mở module quản trị nền tảng và chọn website hoặc cửa hàng cần cấu hình trong danh sách các website đang vận hành.",
						"Vào phần quản lý module của website đó để xem danh sách module đang bật, đang tắt và module lõi bắt buộc.",
						"Đọc mô tả ngắn của từng module để xác định module phục vụ bán lẻ, nội dung, bất động sản, rao vặt hay nhu cầu khác của website.",
						"Bật module cần dùng thêm, ví dụ đặt lịch dịch vụ cho website spa hoặc đăng tin cho website rao vặt.",
						"Tắt module không còn sử dụng để menu admin gọn hơn; dữ liệu của module vẫn được giữ lại khi bật lại sau này.",
						"Nếu hệ thống chặn tắt vì còn module khác đang phụ thuộc, tắt module phụ thuộc trước hoặc giữ nguyên theo cảnh báo hiển thị.",
						"Lưu cấu hình và tải lại admin để kiểm tra menu module đã thay đổi đúng như mong muốn.",
						"Kiểm tra phía website hiển thị ngoài để chắc chắn các chức năng liên quan xuất hiện hoặc ẩn đi tương ứng."
					],
					"notes": [
						"Module lõi của nền tảng luôn bật và không thể tắt vì các module khác dựa vào chúng để vận hành.",
						"Tắt module không xóa dữ liệu đã phát sinh, nhưng nhân viên sẽ không truy cập được chức năng đó cho đến khi bật lại.",
						"Thay đổi module nên thực hiện ngoài giờ cao điểm và thông báo trước cho nhân viên đang sử dụng hệ thống."
					]
				},
				{
					"title": "Đăng bài viết website và tối ưu SEO",
					"excerpt": "Soạn bài viết, gắn danh mục và hình ảnh, điền thông tin SEO rồi xuất bản lên website để khách hàng và công cụ tìm kiếm dễ tìm thấy.",
					"goal": "Bài viết hiển thị đẹp trên website, có địa chỉ thân thiện và thông tin SEO đầy đủ cho từng ngôn ngữ.",
					"steps": [
						"Mở module nội dung hoặc bài viết, vào danh sách bài và tạo bài viết mới.",
						"Nhập tiêu đề bài viết, chọn danh mục bài phù hợp và viết nội dung chính với các đoạn, tiêu đề phụ rõ ràng.",
						"Thêm hình ảnh đại diện và hình minh họa trong bài, đặt tên tệp và mô tả hình ảnh liên quan đến nội dung.",
						"Viết đoạn tóm tắt ngắn để hiển thị ở danh sách bài và khi chia sẻ bài viết lên mạng xã hội.",
						"Điền thông tin SEO: tiêu đề hiển thị trên công cụ tìm kiếm, mô tả ngắn và địa chỉ bài viết thân thiện, không dấu.",
						"Nếu website chạy song ngữ, hoàn thiện nội dung tiếng Việt và English cho cùng bài viết trước khi xuất bản.",
						"Xem trước bài viết ở cả giao diện máy tính và điện thoại để kiểm tra bố cục, hình ảnh và khả năng đọc.",
						"Xuất bản bài viết hoặc hẹn giờ đăng, sau đó mở bài trên website thật để kiểm tra liên kết và hiển thị cuối cùng."
					],
					"notes": [
						"Tiêu đề và mô tả SEO nên chứa từ khóa khách hàng hay tìm, viết tự nhiên thay vì nhồi nhét từ khóa.",
						"Không đổi địa chỉ bài viết đã xuất bản nếu không cần thiết, vì liên kết cũ đã chia sẻ sẽ không còn mở được.",
						"Bài viết nổi bật có thể được ghim lên khu vực bài nổi bật của trang tin tức để tăng lượt đọc."
					]
				},
				{
					"title": "Thêm chi nhánh và phân quyền nhân viên",
					"excerpt": "Khai báo chi nhánh mới với kho và điểm bán riêng, tạo tài khoản nhân viên và gán vai trò đúng phạm vi công việc.",
					"goal": "Chi nhánh mới vận hành độc lập về tồn kho và bán hàng, nhân viên chỉ thấy và làm được phần việc được giao.",
					"steps": [
						"Mở module tổ chức hoặc chi nhánh, vào danh sách chi nhánh và tạo chi nhánh mới.",
						"Nhập tên chi nhánh, địa chỉ, số điện thoại liên hệ và thông tin hiển thị trên hóa đơn của chi nhánh.",
						"Khai báo kho gắn với chi nhánh để tồn kho, nhập hàng và chuyển kho được quản lý riêng theo từng điểm bán.",
						"Chuyển tồn kho ban đầu sang chi nhánh mới bằng phiếu chuyển kho, hoặc nhập hàng trực tiếp từ nhà cung cấp.",
						"Mở phần tài khoản nhân viên, tạo tài khoản cho từng nhân viên bằng email công việc của họ.",
						"Gán nhân viên vào chi nhánh làm việc và chọn vai trò phù hợp như thu ngân, quản lý chi nhánh hoặc nhân viên kho.",
						"Kiểm tra quyền của từng vai trò: thu ngân bán hàng và in hóa đơn, nhân viên kho nhập và kiểm kho, quản lý xem báo cáo chi nhánh mình.",
						"Yêu cầu nhân viên đăng nhập thử, đổi mật khẩu lần đầu và xác nhận menu hiển thị đúng phạm vi được cấp quyền."
					],
					"notes": [
						"Áp dụng nguyên tắc cấp quyền tối thiểu: chỉ cấp quyền cần cho công việc, tránh cấp quyền quản trị toàn hệ thống cho nhân viên quầy.",
						"Khi nhân viên nghỉ việc, khóa tài khoản ngay để ngăn truy cập trái phép vào dữ liệu bán hàng và khách hàng.",
						"Báo cáo tổng hợp toàn chuỗi vẫn xem được ở cấp quản trị, trong khi mỗi chi nhánh chỉ thấy số liệu của mình."
					]
				},
				{
					"title": "Sao lưu và xuất dữ liệu",
					"excerpt": "Xuất danh sách sản phẩm, khách hàng, đơn hàng và báo cáo ra tệp bảng tính, đồng thời nắm lịch sao lưu dữ liệu của hệ thống.",
					"goal": "Có bản sao dữ liệu quan trọng phục vụ kế toán, kiểm tra đối chiếu và phòng ngừa rủi ro mất dữ liệu.",
					"steps": [
						"Xác định dữ liệu cần xuất như danh sách sản phẩm, khách hàng, đơn hàng hoặc báo cáo doanh thu theo kỳ.",
						"Mở module tương ứng, vào danh sách dữ liệu và lọc theo chi nhánh, trạng thái hoặc khoảng thời gian cần lấy.",
						"Chọn chức năng xuất dữ liệu trong danh sách để tải tệp bảng tính về máy tính của bạn.",
						"Mở tệp đã xuất để kiểm tra số dòng và các cột thông tin, bảo đảm dữ liệu khớp với bộ lọc đã chọn.",
						"Đặt tên tệp theo nội dung và ngày xuất, lưu vào thư mục lưu trữ chung của doanh nghiệp với quyền truy cập phù hợp.",
						"Kiểm tra thông tin sao lưu hệ thống trong phần cài đặt hoặc hỏi đơn vị vận hành về lịch sao lưu tự động hiện tại.",
						"Định kỳ xuất và lưu trữ các báo cáo quan trọng như doanh thu tháng, tồn kho cuối kỳ và công nợ để đối chiếu về sau."
					],
					"notes": [
						"Tệp xuất chứa dữ liệu khách hàng và tài chính nhạy cảm, chỉ chia sẻ cho người có trách nhiệm liên quan.",
						"Xuất dữ liệu không thay thế sao lưu hệ thống; sao lưu đầy đủ giúp khôi phục toàn bộ dữ liệu khi có sự cố.",
						"Trước khi nhập dữ liệu hàng loạt hoặc thay đổi lớn, hãy xuất một bản hiện trạng để có mốc đối chiếu."
					]
				}
			]
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"categories": [
				{
					"name": "Getting started",
					"description": "Sign in, get familiar with the admin interface, and learn the core actions to start using MER Platform."
				},
				{
					"name": "Sales & POS",
					"description": "Sell at the counter, process orders, and print receipts for customers at the point of sale."
				},
				{
					"name": "Inventory & products",
					"description": "Create products, manage barcodes and variants, receive stock, run stocktakes, and transfer inventory between branches."
				},
				{
					"name": "Customers & CRM",
					"description": "Promotions, loyalty points, service bookings, and appointment reminders to take better care of customers."
				},
				{
					"name": "Payments",
					"description": "Accept payments by bank QR code and e-wallet, and reconcile transactions against orders."
				},
				{
					"name": "Reports",
					"description": "Track revenue, profit, and business performance by period, branch, and order."
				},
				{
					"name": "Website & content",
					"description": "Enable or disable modules per website, publish articles, and optimize SEO for public-facing content."
				},
				{
					"name": "Accounts & permissions",
					"description": "Add branches, assign staff permissions by role, and back up or export data when needed."
				}
			],
			"guides": [
				{
					"title": "Sign in to the admin and switch between Vietnamese and English",
					"excerpt": "Sign in to the MER admin, get familiar with the module menu, and switch the display language between Vietnamese and English within your session.",
					"goal": "Access the admin with your issued account and change the interface language to suit each staff member.",
					"steps": [
						"Open your store or company admin address, enter the email and password of your issued account, and sign in.",
						"If your account has two-factor authentication enabled, enter the code from your phone app to finish signing in.",
						"Once inside the admin, review the overview Dashboard for a quick view of sales figures, orders, and alerts that need attention today.",
						"Look at the left menu: each business module is a top-level menu that expands to its Dashboard, lists, and sub-features.",
						"To change the language, use the language selector in the admin toolbar and choose Vietnamese or English.",
						"Check the menu and on-screen labels: all display text switches to the selected language within the session, with no need to sign in again.",
						"At the end of your shift, sign out of the admin to protect your account, especially on shared counter computers."
					],
					"notes": [
						"MER displays only Vietnamese and English; data you enter yourself, such as product or customer names, stays exactly as entered.",
						"Do not share one account among several staff members, because activity history and permissions are recorded per account.",
						"If you forget your password or your account is locked, contact your company administrator to restore access."
					]
				},
				{
					"title": "Search without diacritics across the admin",
					"excerpt": "Typing without diacritics, with extra spaces, or in any letter case still finds the right products, customers, and orders in MER.",
					"goal": "Quickly find any record in the admin without having to type Vietnamese diacritics correctly.",
					"steps": [
						"Open the module that holds the data you need, such as the product, customer, or order list.",
						"Type your keyword into the list search box; you can type without diacritics, for example dien thoai instead of Điện thoại.",
						"Do not worry about letter case or extra spaces: the system normalizes your keyword before matching.",
						"The list filters as you type, showing records that match the keyword in their name, code, or related details.",
						"Combine filters by branch, status, or date range to narrow results when there is a lot of data.",
						"Click a row in the results to open its detail page and view or edit that record.",
						"Clear the keyword and filters to return to the full list, sorted newest first by default."
					],
					"notes": [
						"Diacritic-insensitive search matches names with or without accents, so results stay accurate however you type.",
						"When searching by product code, order code, or phone number, type the exact character sequence for the fastest results."
					]
				},
				{
					"title": "Sell at the POS counter and print receipts",
					"excerpt": "Create a counter sale, scan barcodes or search for products, take payment, deduct stock automatically, and print the customer receipt.",
					"goal": "Complete a counter sale from selecting items to printing the receipt and recording the revenue.",
					"steps": [
						"Open the sales module and go to the POS screen for the branch where you are working.",
						"Scan product barcodes with the scanner, or type a name without diacritics into search to add items to the order.",
						"Adjust the quantity on each line and pick the right variant, such as color or size, when a product has options.",
						"Attach a customer to the order by searching by name or phone number, or leave it as a walk-in sale if the customer shares no details.",
						"Apply any running promotion or the customer's loyalty points if eligible, then recheck the total and discount.",
						"Choose a payment method such as cash, QR transfer, or e-wallet, and enter the amount tendered so the system calculates change.",
						"Confirm and complete the order: the system records revenue, deducts stock at the branch, and saves the transaction history.",
						"Print the receipt from the completion screen, or send an electronic receipt if the customer prefers a digital copy."
					],
					"notes": [
						"If an item is out of stock at your branch, the system warns you so you can check stock at another branch or create a pre-order for the customer.",
						"Receipts can be reprinted from the order detail in the order list, in case a customer loses the paper copy.",
						"At the end of a shift, reconcile the cash drawer against the shift sales report to catch differences early."
					]
				},
				{
					"title": "Create a product with barcodes and variants",
					"excerpt": "Add a new product with category, selling price, barcode, and variants such as color and size for accurate selling and stock control.",
					"goal": "Have a complete product in the system that scans at the POS and tracks stock per variant.",
					"steps": [
						"Open the products module, go to the product list, and choose add new to open the product creation detail page.",
						"Enter the product name, pick a category and brand if applicable, and write a short description so staff and customers can recognize it.",
						"Set the selling price and cost price, and choose a suitable unit such as piece, box, or kilogram depending on the item.",
						"Enter the barcode printed on the packaging, or let the system generate one if the product has no barcode yet.",
						"If the product has options, define attributes such as color and size so the system creates the corresponding variants.",
						"For each variant, check its SKU, its own barcode, and its own price if variants differ in price.",
						"Enter opening stock for each branch or warehouse, and set a minimum stock level to get low-stock alerts.",
						"Save the product, return to the list, and test it by searching the name without diacritics or scanning the barcode to confirm it sells at the POS."
					],
					"notes": [
						"Each variant should have its own barcode so scanning at the counter picks the right color and size and deducts the right stock.",
						"Naming products consistently under one convention makes search and category reports much clearer.",
						"When you stop selling an item, hide or deactivate it instead of deleting it, to preserve order history and past reports."
					]
				},
				{
					"title": "Receive stock and run periodic stocktakes",
					"excerpt": "Create a stock receipt from a supplier, update inventory and cost prices, then run a stocktake to compare system figures with reality.",
					"goal": "System inventory matches the physical stock in the warehouse, with cost prices updated on every receipt.",
					"steps": [
						"Open the inventory module, go to the stock receipt list, and create a new receipt for the receiving branch or warehouse.",
						"Select the supplier and add each product to the receipt by searching the name without diacritics or scanning barcodes on the cartons.",
						"Enter the actual received quantity and purchase price for each line, checking against the supplier invoice or delivery note.",
						"Review the receipt total and note any discrepancy if goods arrive short, over, or damaged.",
						"Confirm the receipt so the system adds stock, updates cost prices, and records supplier payable if bought on credit.",
						"When a stocktake is due, create a stocktake sheet for the warehouse or category to count and print the list for staff to count physically.",
						"Enter the counted quantity for each product; the system calculates over or short differences against book stock.",
						"Review the differing lines and confirm the adjustment so inventory matches reality, keeping the stocktake history on record."
					],
					"notes": [
						"Confirm a receipt only after physically counting the goods, instead of entering from the invoice and adjusting repeatedly.",
						"Run stocktakes at quiet times such as start or end of day so counts are not skewed by ongoing sales.",
						"Large, repeated stocktake differences on the same item often signal shrinkage or wrong-code entries and deserve investigation."
					]
				},
				{
					"title": "Transfer stock between branches",
					"excerpt": "Move goods from a branch with surplus to one running low, track the shipment status, and confirm arrival.",
					"goal": "Goods move to the right branch in the right quantity, with stock at both ends always matching reality.",
					"steps": [
						"Check stock by branch in the inventory module to identify where goods are surplus and where they are needed.",
						"Create a new transfer note and select the sending branch or warehouse and the receiving branch or warehouse.",
						"Add the products and variants to move, entering quantities no greater than available stock at the sending location.",
						"Note the reason for the transfer and the expected arrival time so the receiving branch can plan staff to receive it.",
						"Confirm the outbound transfer: the system deducts stock at the sender and records the quantity as in transit.",
						"Print the transfer note to travel with the goods so couriers and the receiving branch can check items on handover.",
						"When goods arrive, the receiving branch opens the transfer, counts physically, and confirms full receipt or records shortages and damage.",
						"After receipt is confirmed, the system adds stock to the receiving branch and closes the transfer for later reference."
					],
					"notes": [
						"In-transit goods do not count as sellable stock at either branch, preventing double-selling before arrival.",
						"If the received quantity differs from the transfer note, record the discrepancy at receipt so it can be resolved with the carrier."
					]
				},
				{
					"title": "Create promotions and loyalty point rules",
					"excerpt": "Set up discount programs by period, product, or order value, combined with earning and redeeming points for member customers.",
					"goal": "Promotions apply automatically under the right conditions at sale time, and member points are earned and redeemed transparently.",
					"steps": [
						"Open the customers or promotions module, go to the program list, and create a new promotion program.",
						"Name the program and choose the offer type, such as percentage discount, fixed amount off, or a free gift item.",
						"Set the conditions: the active period, applicable branches, and the products or categories eligible for the discount.",
						"Set activation thresholds such as minimum order value or minimum quantity, plus usage limits if needed.",
						"In the membership settings, configure the point earning rate per order value and the redemption value when customers spend points.",
						"Save and activate the program, then check that its status shows as running in the promotion list.",
						"Run a test sale at the POS with a member customer attached to confirm the discount and earned points calculate correctly.",
						"Track program performance in the promotion report: orders applied, total discount given, and points issued."
					],
					"notes": [
						"When several promotions match at once, check the priority rules to avoid unintended stacked discounts.",
						"Brief counter staff clearly on program conditions and end dates so they advise customers correctly.",
						"Member points should have an expiry and clear rounding rules, communicated to customers from the start."
					]
				},
				{
					"title": "Book service appointments and send reminders",
					"excerpt": "Create service appointments for customers, assign responsible staff, and send reminders to reduce no-shows.",
					"goal": "Appointments are managed centrally by day, branch, and staff member, and customers receive timely reminders.",
					"steps": [
						"Open the appointments or services module and view the branch day calendar to see which time slots are free.",
						"Create a new appointment and select the customer by searching name or phone number, or add a new customer if there is no profile yet.",
						"Choose the booked service, date and time, and expected duration so the system reserves the corresponding slot.",
						"Assign the staff member responsible for the service and note any special customer requests.",
						"Save the appointment and verify it appears in the right place on the branch day calendar.",
						"Enable automatic reminders before the appointment at suitable times, for example one day and a few hours ahead.",
						"When the customer arrives, update the appointment status to arrived and proceed to create the service order for payment.",
						"If the customer cancels or reschedules, update the status and new time to free the slot for other bookings."
					],
					"notes": [
						"Check the assigned staff member for overlapping appointments before confirming with the customer, especially at weekend peak hours.",
						"Keep a record of customer cancellations so you can apply a suitable deposit policy for repeat cancellations."
					]
				},
				{
					"title": "Bank QR and e-wallet payments with reconciliation",
					"excerpt": "Accept money via bank QR codes and e-wallets at the counter or on your website, then reconcile transactions against orders daily.",
					"goal": "Customers pay cashlessly in seconds, and the system marks orders paid only when transactions are verified and matched.",
					"steps": [
						"Open the payments module and review connected channels such as the bank account receiving QR payments and the e-wallets in use.",
						"Make sure the receiving account details and the name shown to customers are correct before going live.",
						"When selling at the POS or creating a website order, choose bank QR or e-wallet as the payment method.",
						"The system generates a QR code or payment link for the exact order amount; the customer scans it with their banking or wallet app to pay.",
						"Wait for the system to verify the transaction with the bank or wallet provider; only when amount and order reference match does the order become paid.",
						"Do not manually confirm receipt based only on a customer screenshot if the system has not recorded the transaction.",
						"At day end, open the payment reconciliation report to match received transactions against orders for each channel.",
						"Handle mismatched, missing, or duplicate transactions by checking the order reference and contacting the bank or wallet provider when needed."
					],
					"notes": [
						"Per-order QR codes reconcile automatically and more accurately than a fixed QR code posted at the counter.",
						"Refunds should go back through the original payment channel so books and reconciliation stay consistent.",
						"Keep payment connection credentials confidential and grant reconciliation report access only to finance staff."
					]
				},
				{
					"title": "View revenue and profit reports by order",
					"excerpt": "Track revenue, cost of goods, and profit by day, branch, sales channel, and individual order to guide business decisions.",
					"goal": "Understand actual revenue and profit, and know which orders or product groups generate the best margin.",
					"steps": [
						"Open the reports module and go to the overview Dashboard to see revenue, order count, and profit for the current period.",
						"Choose the period to view, such as today, this week, this month, or a custom range for your analysis.",
						"Filter by branch, sales channel at the counter or website, and salesperson to compare performance across locations.",
						"Review the revenue-over-time chart to spot peak days, upward or downward trends, and seasonality.",
						"Open the profit-by-order report and sort by profit to find the highest-margin orders and any sold below cost.",
						"Drill into an order detail to see each line item, selling price, cost price, discount, and the order profit.",
						"Reconcile reported revenue against the payment reconciliation report and end-of-shift cash to ensure figures agree.",
						"Export the report to a spreadsheet when you need to send it to accounting or archive it for period reviews."
					],
					"notes": [
						"Profit is only accurate when cost prices are updated correctly through stock receipts, so complete receiving before reading profit reports.",
						"Cancelled or returned orders must carry the correct status so they do not inflate reported revenue.",
						"Comparing against the same period last year, rather than absolute numbers alone, shows the store real growth."
					]
				},
				{
					"title": "Enable or disable modules per website",
					"excerpt": "Each website on MER Platform shares one foundation but enables or disables modules to its own needs, with no redeployment required.",
					"goal": "The website runs only the modules it truly needs, keeping the admin clean and aligned with its business model.",
					"steps": [
						"Open the platform administration module and select the website or store to configure from the list of running websites.",
						"Go to module management for that website to see which modules are enabled, disabled, and which are mandatory core modules.",
						"Read each module short description to identify whether it serves retail, content, real estate, classifieds, or another need of the website.",
						"Enable additional modules you need, such as service booking for a spa website or listings for a classifieds website.",
						"Disable modules no longer used to keep the admin menu tidy; module data is preserved if you enable it again later.",
						"If the system blocks disabling because other modules depend on it, disable the dependent modules first or keep it as the warning advises.",
						"Save the configuration and reload the admin to verify the module menu changed as intended.",
						"Check the public website to confirm related features appear or disappear accordingly."
					],
					"notes": [
						"Core platform modules are always enabled and cannot be turned off because other modules depend on them.",
						"Disabling a module does not delete existing data, but staff cannot access that feature until it is enabled again.",
						"Module changes are best made outside peak hours, with advance notice to staff using the system."
					]
				},
				{
					"title": "Publish website articles and optimize SEO",
					"excerpt": "Write an article, assign categories and images, fill in SEO details, and publish it so customers and search engines can find it easily.",
					"goal": "The article displays well on the website with a friendly URL and complete SEO information for each language.",
					"steps": [
						"Open the content or articles module, go to the article list, and create a new article.",
						"Enter the article title, choose a suitable category, and write the main content with clear paragraphs and subheadings.",
						"Add a cover image and in-article illustrations, with file names and image descriptions relevant to the content.",
						"Write a short summary to show in article lists and when the article is shared on social networks.",
						"Fill in the SEO details: the title shown on search engines, a short description, and a friendly accent-free article URL.",
						"If the website runs bilingually, complete both the Vietnamese and English content for the same article before publishing.",
						"Preview the article on desktop and mobile layouts to check formatting, images, and readability.",
						"Publish the article or schedule it, then open it on the live website to verify the link and final display."
					],
					"notes": [
						"SEO titles and descriptions should contain keywords customers actually search for, written naturally rather than stuffed.",
						"Avoid changing a published article URL unless necessary, because previously shared links will stop working.",
						"Featured articles can be pinned to the featured area of the news page to increase readership."
					]
				},
				{
					"title": "Add a branch and assign staff permissions",
					"excerpt": "Set up a new branch with its own warehouse and sales point, create staff accounts, and assign roles matching each job scope.",
					"goal": "The new branch operates independently for stock and sales, and staff can only see and do their assigned work.",
					"steps": [
						"Open the organization or branches module, go to the branch list, and create a new branch.",
						"Enter the branch name, address, contact phone number, and the details printed on branch receipts.",
						"Define the warehouse attached to the branch so stock, receiving, and transfers are managed per sales location.",
						"Move opening stock to the new branch with a transfer note, or receive goods directly from suppliers.",
						"Open staff accounts and create an account for each employee using their work email.",
						"Assign employees to their working branch and choose a suitable role such as cashier, branch manager, or warehouse staff.",
						"Review each role permissions: cashiers sell and print receipts, warehouse staff receive and count stock, managers view their branch reports.",
						"Ask staff to sign in, change their password on first login, and confirm the menu matches their granted scope."
					],
					"notes": [
						"Apply least-privilege access: grant only the permissions a job needs, and avoid full system admin rights for counter staff.",
						"When an employee leaves, lock their account immediately to prevent unauthorized access to sales and customer data.",
						"Chain-wide consolidated reports remain available at admin level, while each branch sees only its own figures."
					]
				},
				{
					"title": "Back up and export data",
					"excerpt": "Export product, customer, order lists, and reports to spreadsheets, and understand the system data backup schedule.",
					"goal": "Keep copies of important data for accounting, reconciliation checks, and protection against data loss.",
					"steps": [
						"Decide which data to export, such as product lists, customers, orders, or revenue reports for a period.",
						"Open the corresponding module, go to the data list, and filter by branch, status, or date range as needed.",
						"Use the export function in the list to download a spreadsheet file to your computer.",
						"Open the exported file and check the row count and columns to ensure the data matches your selected filters.",
						"Name the file by content and export date, and store it in the company shared archive with appropriate access rights.",
						"Check system backup information in settings, or ask your operator about the current automatic backup schedule.",
						"Periodically export and archive key reports such as monthly revenue, period-end inventory, and receivables for later reconciliation."
					],
					"notes": [
						"Exported files contain sensitive customer and financial data, so share them only with responsible people.",
						"Data export does not replace system backup; a full backup restores all data after an incident.",
						"Before bulk imports or major changes, export a current snapshot as a reference point."
					]
				}
			]
		}
	}
};

export const SITE_COPY_POLICIES_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"policies": [
				{
					"name": "Bảo mật thông tin",
					"summary": "Cách MER thu thập, sử dụng và bảo vệ thông tin của khách hàng trong quá trình tư vấn, triển khai và vận hành website.",
					"sections": [
						{
							"heading": "Nguyên tắc chung",
							"paragraphs": [
								"MER tôn trọng quyền riêng tư của khách hàng và chỉ xử lý thông tin trong phạm vi cần thiết để tư vấn, triển khai, vận hành và hỗ trợ sản phẩm. Dữ liệu của khách hàng thuộc về khách hàng; MER không bán dữ liệu và không sử dụng dữ liệu của khách hàng cho mục đích ngoài phạm vi đã thỏa thuận.",
								"Chính sách này áp dụng cho website giới thiệu MER Platform, biểu mẫu liên hệ và quá trình trao đổi, triển khai dự án. Nội dung chi tiết về dữ liệu của từng dự án được ghi nhận trong thỏa thuận hoặc hợp đồng tương ứng."
							]
						},
						{
							"heading": "Thông tin MER thu thập",
							"paragraphs": [
								"Khi khách hàng liên hệ qua biểu mẫu tại /lien-he hoặc qua email phuc.pham.dev@gmail.com, MER có thể nhận được thông tin do khách hàng chủ động cung cấp. Trong quá trình triển khai, MER có thể xử lý dữ liệu nghiệp vụ mà khách hàng đưa vào hệ thống theo đúng phạm vi dự án."
							],
							"bullets": [
								"Họ tên, email và nội dung trao đổi khi khách hàng gửi yêu cầu liên hệ.",
								"Thông tin về nhu cầu, loại hình dự án và tài liệu khách hàng cung cấp để phục vụ tư vấn, báo giá và triển khai.",
								"Dữ liệu vận hành website do khách hàng quản lý trong hệ thống, chẳng hạn nội dung, sản phẩm, đơn hàng hoặc thông tin khách hàng của chính khách hàng.",
								"Thông tin kỹ thuật cơ bản phục vụ vận hành, bảo mật và chẩn đoán lỗi, trong phạm vi cần thiết."
							]
						},
						{
							"heading": "Mục đích sử dụng thông tin",
							"paragraphs": [
								"MER sử dụng thông tin để phản hồi yêu cầu, tư vấn giải pháp, triển khai và bàn giao website, hỗ trợ kỹ thuật, bảo trì, sao lưu dữ liệu và cải thiện chất lượng sản phẩm. MER không sử dụng dữ liệu nghiệp vụ của khách hàng để quảng cáo cho bên thứ ba."
							]
						},
						{
							"heading": "Chia sẻ thông tin với bên thứ ba",
							"paragraphs": [
								"MER chỉ chia sẻ thông tin khi cần thiết để vận hành dịch vụ đã thỏa thuận, chẳng hạn với nhà cung cấp hạ tầng hoặc dịch vụ tích hợp mà dự án sử dụng, hoặc khi có yêu cầu hợp pháp từ cơ quan có thẩm quyền. Phạm vi chia sẻ được giới hạn ở mức cần thiết cho mục đích tương ứng.",
								"Khi khách hàng chủ động kết nối các dịch vụ bên ngoài vào website của mình, việc xử lý dữ liệu của các dịch vụ đó tuân theo chính sách của nhà cung cấp tương ứng. MER sẽ trao đổi rõ với khách hàng về các kết nối này trong quá trình triển khai."
							]
						},
						{
							"heading": "Bảo vệ và lưu trữ thông tin",
							"paragraphs": [
								"MER áp dụng các biện pháp kỹ thuật và quản trị phù hợp để hạn chế truy cập trái phép, bao gồm phân quyền tài khoản quản trị, bảo vệ thông tin đăng nhập và sao lưu dữ liệu định kỳ. Khách hàng cũng có trách nhiệm bảo vệ tài khoản quản trị của mình và thông báo kịp thời khi phát hiện dấu hiệu bất thường.",
								"Thông tin được lưu trữ trong thời gian cần thiết cho mục đích đã thỏa thuận. Khi khách hàng dừng sử dụng, MER hỗ trợ xuất dữ liệu của khách hàng theo thỏa thuận của dự án trước khi xử lý việc xóa hoặc ngừng lưu trữ dữ liệu liên quan."
							]
						},
						{
							"heading": "Quyền của khách hàng và liên hệ",
							"paragraphs": [
								"Khách hàng có thể yêu cầu MER giải thích về thông tin đang được xử lý, đề nghị chỉnh sửa thông tin liên hệ không chính xác, hoặc trao đổi về việc xuất và xóa dữ liệu theo thỏa thuận của dự án. MER sẽ phối hợp xử lý các yêu cầu hợp lý trong phạm vi trách nhiệm của mình.",
								"Mọi câu hỏi về bảo mật thông tin, vui lòng gửi qua biểu mẫu tại /lien-he hoặc email phuc.pham.dev@gmail.com. Khi cần trao đổi sâu về dự án, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn."
							]
						}
					]
				},
				{
					"name": "Điều khoản sử dụng",
					"summary": "Nguyên tắc sử dụng MER Platform, phạm vi dịch vụ, trách nhiệm của hai bên và cách MER phát triển sản phẩm theo từng đợt.",
					"sections": [
						{
							"heading": "Phạm vi áp dụng",
							"paragraphs": [
								"Điều khoản này áp dụng cho website giới thiệu MER Platform và các sản phẩm, dịch vụ do MER cung cấp cho khách hàng. MER Platform là nền tảng gồm phần lõi bắt buộc (CORE), các gói tính năng theo ngành và giao diện frontend riêng theo thiết kế Figma của từng khách hàng, giúp xây dựng nhiều loại website mà không phải xây lại hệ thống quản trị.",
								"Phạm vi cụ thể của từng dự án, bao gồm tính năng, tiến độ, chi phí và điều kiện bàn giao, được xác nhận trong thỏa thuận hoặc hợp đồng riêng. Khi có khác biệt, nội dung đã ký kết cho dự án được ưu tiên áp dụng."
							]
						},
						{
							"heading": "Sản phẩm đang hoàn thiện và ra mắt theo đợt",
							"paragraphs": [
								"MER là sản phẩm đang được hoàn thiện và ra mắt theo từng đợt. Tính năng, giao diện và tài liệu hướng dẫn có thể được bổ sung, điều chỉnh trong quá trình phát triển nhằm nâng cao chất lượng và độ ổn định.",
								"MER sẽ trao đổi rõ với khách hàng về trạng thái của từng tính năng tại thời điểm tư vấn và triển khai, phân biệt tính năng đã sẵn sàng, tính năng đang phát triển và tính năng dự kiến trong tương lai, để khách hàng quyết định dựa trên thông tin chính xác."
							]
						},
						{
							"heading": "Tài khoản và trách nhiệm của khách hàng",
							"paragraphs": [
								"Khách hàng chịu trách nhiệm bảo mật thông tin đăng nhập tài khoản quản trị, phân quyền cho nhân sự của mình và chịu trách nhiệm về nội dung, dữ liệu do mình đăng tải hoặc đưa vào hệ thống. Nội dung trên website của khách hàng phải tuân thủ pháp luật và không xâm phạm quyền của bên thứ ba."
							],
							"bullets": [
								"Cung cấp thông tin, tài liệu và phản hồi cần thiết để MER triển khai đúng nhu cầu.",
								"Kiểm tra và xác nhận các hạng mục bàn giao theo thỏa thuận của dự án.",
								"Không sử dụng hệ thống cho mục đích trái pháp luật, gây hại cho người khác hoặc làm ảnh hưởng đến hoạt động của hệ thống.",
								"Thông báo kịp thời cho MER khi phát hiện lỗi, sự cố bảo mật hoặc nhu cầu thay đổi phạm vi."
							]
						},
						{
							"heading": "Trách nhiệm của MER",
							"paragraphs": [
								"MER chịu trách nhiệm triển khai đúng phạm vi đã thỏa thuận, bảo vệ dữ liệu của khách hàng theo chính sách bảo mật, hỗ trợ kỹ thuật và bảo trì theo điều kiện của từng dự án. MER không can thiệp vào nội dung kinh doanh của khách hàng ngoài phạm vi được yêu cầu và thỏa thuận.",
								"Khi có sự cố ảnh hưởng đến vận hành, MER sẽ phối hợp kiểm tra, khắc phục và thông báo cho khách hàng về tình trạng xử lý trong phạm vi trách nhiệm của mình. Các cam kết cụ thể về mức độ dịch vụ, nếu có, được ghi nhận trong thỏa thuận của từng dự án."
							]
						},
						{
							"heading": "Quyền sở hữu và dữ liệu",
							"paragraphs": [
								"Dữ liệu, nội dung và thông tin kinh doanh của khách hàng thuộc về khách hàng. Khi khách hàng dừng sử dụng, MER hỗ trợ xuất dữ liệu theo thỏa thuận để khách hàng tiếp tục quản lý và sử dụng dữ liệu của mình.",
								"Nền tảng MER, phần lõi CORE và các thành phần dùng chung thuộc quyền của MER và được cung cấp cho khách hàng sử dụng theo phạm vi dự án. Giao diện frontend riêng theo thiết kế Figma của khách hàng và nội dung do khách hàng cung cấp được xử lý theo thỏa thuận bàn giao của từng dự án."
							]
						},
						{
							"heading": "Thay đổi điều khoản và liên hệ",
							"paragraphs": [
								"MER có thể cập nhật điều khoản này khi sản phẩm và dịch vụ phát triển. Phiên bản mới nhất được đăng trên website kèm ngày cập nhật; các dự án đang triển khai tiếp tục tuân theo thỏa thuận đã ký, trừ khi hai bên thống nhất áp dụng nội dung mới.",
								"Mọi câu hỏi về điều khoản sử dụng, vui lòng gửi qua biểu mẫu tại /lien-he hoặc email phuc.pham.dev@gmail.com. Khi cần, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn để trao đổi chi tiết."
							]
						}
					]
				},
				{
					"name": "Bảo hành & hỗ trợ kỹ thuật",
					"summary": "Phạm vi bảo hành, cách MER tiếp nhận và xử lý yêu cầu hỗ trợ, cùng định hướng bảo trì dài hạn cho website của khách hàng.",
					"sections": [
						{
							"heading": "Nguyên tắc bảo hành",
							"paragraphs": [
								"MER bảo hành các hạng mục do MER triển khai theo phạm vi đã bàn giao và thỏa thuận của từng dự án. Mục tiêu của bảo hành là bảo đảm website vận hành đúng chức năng đã thống nhất và khách hàng được hỗ trợ khi phát sinh lỗi thuộc trách nhiệm của MER.",
								"Thời hạn và điều kiện bảo hành cụ thể được ghi nhận trong thỏa thuận hoặc hợp đồng của từng dự án, phù hợp với quy mô và tính chất của dự án đó."
							]
						},
						{
							"heading": "Phạm vi được bảo hành",
							"paragraphs": [
								"Trong phạm vi bảo hành, MER kiểm tra và khắc phục các lỗi phát sinh từ quá trình triển khai của MER, đồng thời hướng dẫn khách hàng sử dụng đúng các chức năng đã bàn giao."
							],
							"bullets": [
								"Lỗi chức năng so với phạm vi và mô tả đã thống nhất khi bàn giao.",
								"Lỗi hiển thị hoặc vận hành phát sinh từ mã nguồn, cấu hình do MER triển khai.",
								"Hỗ trợ kiểm tra khi website hoạt động không ổn định do nguyên nhân thuộc hệ thống MER quản lý.",
								"Hướng dẫn sử dụng và giải đáp thắc mắc về các chức năng đã bàn giao."
							]
						},
						{
							"heading": "Trường hợp ngoài phạm vi bảo hành",
							"paragraphs": [
								"Một số trường hợp nằm ngoài phạm vi bảo hành và sẽ được MER tư vấn phương án xử lý riêng theo thỏa thuận. Việc phân loại dựa trên nguyên nhân thực tế của sự cố, được hai bên trao đổi minh bạch trước khi triển khai xử lý phát sinh."
							],
							"bullets": [
								"Yêu cầu thêm tính năng mới hoặc thay đổi phạm vi so với thỏa thuận ban đầu.",
								"Lỗi phát sinh do khách hàng hoặc bên thứ ba tự ý chỉnh sửa hệ thống ngoài hướng dẫn của MER.",
								"Sự cố từ dịch vụ, hạ tầng hoặc nội dung do khách hàng tự quản lý ngoài phạm vi MER phụ trách.",
								"Thiệt hại do việc sử dụng sai hướng dẫn, lộ thông tin đăng nhập hoặc nguyên nhân bất khả kháng."
							]
						},
						{
							"heading": "Cách gửi yêu cầu hỗ trợ",
							"paragraphs": [
								"Khách hàng gửi yêu cầu hỗ trợ qua email phuc.pham.dev@gmail.com hoặc biểu mẫu tại /lien-he, kèm mô tả hiện tượng, trang hoặc chức năng liên quan và hình ảnh minh họa nếu có. Thông tin càng rõ ràng, MER càng kiểm tra và xử lý chính xác.",
								"Với các vấn đề cần trao đổi sâu, hai bên có thể hẹn trao đổi trực tiếp, bao gồm gặp mặt tại Sài Gòn khi phù hợp. MER sẽ xác nhận đã tiếp nhận yêu cầu và cập nhật tình trạng xử lý cho khách hàng."
							]
						},
						{
							"heading": "Bảo trì dài hạn",
							"paragraphs": [
								"MER định hướng đồng hành bảo trì dài hạn cùng khách hàng: theo dõi vận hành, cập nhật nền tảng theo từng đợt phát triển, sao lưu dữ liệu định kỳ và tư vấn nâng cấp khi nhu cầu kinh doanh thay đổi. Vì frontend riêng theo Figma được xây trên backend CORE dùng chung, việc cập nhật và mở rộng tính năng không đòi hỏi xây lại toàn bộ website.",
								"Nội dung và điều kiện bảo trì cụ thể được thỏa thuận theo từng dự án, dựa trên quy mô website và mức độ hỗ trợ khách hàng mong muốn."
							]
						},
						{
							"heading": "Cập nhật sản phẩm trong thời gian hỗ trợ",
							"paragraphs": [
								"MER là sản phẩm đang hoàn thiện và ra mắt theo đợt, vì vậy trong thời gian hỗ trợ, hệ thống có thể nhận các bản cập nhật nhằm sửa lỗi, tăng độ ổn định và bổ sung tính năng. MER ưu tiên các cập nhật không làm gián đoạn dữ liệu và quy trình vận hành của khách hàng, đồng thời trao đổi trước về những thay đổi ảnh hưởng đáng kể đến cách sử dụng."
							]
						}
					]
				},
				{
					"name": "Thanh toán & hoàn tiền",
					"summary": "Nguyên tắc báo giá, thanh toán theo tiến độ và xử lý hoàn tiền công bằng theo thỏa thuận của từng dự án.",
					"sections": [
						{
							"heading": "Báo giá và xác nhận phạm vi",
							"paragraphs": [
								"Mỗi dự án MER được báo giá dựa trên phạm vi thực tế: loại hình website, gói tính năng theo ngành, mức độ tùy biến, thiết kế frontend theo Figma và nhu cầu vận hành, bảo trì. MER trao đổi rõ phạm vi, hạng mục bàn giao và điều kiện thanh toán trước khi khách hàng quyết định triển khai.",
								"Chi phí cụ thể chỉ được xác nhận trong báo giá hoặc thỏa thuận của từng dự án. Website giới thiệu không niêm yết mức phí cố định vì mỗi dự án có quy mô và yêu cầu khác nhau."
							]
						},
						{
							"heading": "Thanh toán theo tiến độ",
							"paragraphs": [
								"MER áp dụng nguyên tắc thanh toán gắn với tiến độ và kết quả bàn giao của dự án. Các mốc thanh toán, phương thức thanh toán và điều kiện nghiệm thu từng giai đoạn được ghi nhận trong thỏa thuận hoặc hợp đồng để hai bên cùng theo dõi minh bạch."
							],
							"bullets": [
								"Khách hàng chỉ thanh toán cho các giai đoạn và hạng mục đã được xác nhận trong thỏa thuận.",
								"Hạng mục phát sinh ngoài phạm vi ban đầu chỉ triển khai sau khi hai bên thống nhất chi phí và tiến độ.",
								"Chi phí dịch vụ bên thứ ba do dự án sử dụng, nếu có, được trao đổi rõ trước khi phát sinh."
							]
						},
						{
							"heading": "Nguyên tắc hoàn tiền",
							"paragraphs": [
								"MER xử lý hoàn tiền dựa trên nguyên tắc công bằng và khối lượng công việc thực tế đã thực hiện. Khi dự án dừng lại hoặc không thể tiếp tục, hai bên cùng rà soát tiến độ, hạng mục đã bàn giao và chi phí đã phát sinh để thống nhất phương án xử lý phần thanh toán liên quan.",
								"Điều kiện, phạm vi và cách thức hoàn tiền cụ thể được xác định theo thỏa thuận của từng dự án và tình trạng thực tế tại thời điểm xử lý, thay vì áp dụng một công thức cứng cho mọi trường hợp."
							]
						},
						{
							"heading": "Trường hợp được xem xét hoàn tiền",
							"paragraphs": [
								"MER xem xét hoàn tiền trong các trường hợp hợp lý, trên cơ sở thỏa thuận đã ký và bằng chứng về tiến độ dự án. Mỗi trường hợp được trao đổi trực tiếp với khách hàng để đạt được phương án thống nhất."
							],
							"bullets": [
								"Khách hàng đã thanh toán cho hạng mục chưa được triển khai và hai bên thống nhất dừng hạng mục đó.",
								"MER không thể thực hiện hạng mục đã cam kết và hai bên không thống nhất được phương án thay thế.",
								"Thanh toán bị trùng hoặc sai lệch so với thỏa thuận và được hai bên xác nhận."
							]
						},
						{
							"heading": "Trường hợp không hoàn tiền",
							"paragraphs": [
								"Các hạng mục đã triển khai, nghiệm thu và bàn giao đúng thỏa thuận, cùng chi phí bên thứ ba đã phát sinh theo xác nhận của khách hàng, không thuộc phạm vi hoàn tiền. Khi khách hàng thay đổi nhu cầu sau khi hạng mục đã hoàn thành, MER sẽ tư vấn phương án điều chỉnh hoặc nâng cấp phù hợp thay vì hoàn lại chi phí của phần việc đã thực hiện."
							]
						},
						{
							"heading": "Cách gửi yêu cầu và trao đổi",
							"paragraphs": [
								"Yêu cầu liên quan đến thanh toán hoặc hoàn tiền được gửi qua email phuc.pham.dev@gmail.com hoặc biểu mẫu tại /lien-he, kèm thông tin dự án và nội dung cần trao đổi. MER sẽ cùng khách hàng rà soát thỏa thuận, tiến độ và chứng từ liên quan để thống nhất phương án xử lý.",
								"Khi cần, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn để trao đổi và xác nhận phương án bằng văn bản."
							]
						}
					]
				},
				{
					"name": "An toàn & sao lưu dữ liệu",
					"summary": "Cách MER bảo vệ, sao lưu và hỗ trợ khôi phục, xuất dữ liệu, với nguyên tắc dữ liệu của khách hàng thuộc về khách hàng.",
					"sections": [
						{
							"heading": "Nguyên tắc cốt lõi",
							"paragraphs": [
								"Dữ liệu của khách hàng thuộc về khách hàng. MER có trách nhiệm bảo vệ dữ liệu trong phạm vi hệ thống mình quản lý, sao lưu định kỳ và hỗ trợ khách hàng truy cập, xuất dữ liệu của mình theo thỏa thuận của dự án.",
								"An toàn dữ liệu là trách nhiệm chung: MER phụ trách nền tảng, cấu hình và quy trình sao lưu thuộc phạm vi quản lý; khách hàng phụ trách tài khoản quản trị, phân quyền nhân sự và tính chính xác của dữ liệu do mình nhập vào."
							]
						},
						{
							"heading": "Biện pháp bảo vệ dữ liệu",
							"paragraphs": [
								"MER xây dựng hệ thống với các rào kiểm tra dữ liệu đầu vào, phân quyền truy cập theo vai trò và ghi nhận hoạt động quản trị quan trọng, nhằm hạn chế thao tác sai và truy cập trái phép. Các biện pháp cụ thể được áp dụng phù hợp với quy mô và tính chất của từng dự án."
							],
							"bullets": [
								"Phân quyền tài khoản quản trị theo vai trò và nhu cầu công việc.",
								"Kiểm tra, xác thực dữ liệu đầu vào để hạn chế dữ liệu sai lệch và hành vi tấn công phổ biến.",
								"Bảo vệ thông tin đăng nhập và thông tin nhạy cảm trong hệ thống theo nguyên tắc hạn chế tối đa việc lộ dữ liệu.",
								"Theo dõi hoạt động hệ thống để phát hiện dấu hiệu bất thường và phối hợp xử lý kịp thời."
							]
						},
						{
							"heading": "Sao lưu định kỳ",
							"paragraphs": [
								"MER thực hiện sao lưu dữ liệu định kỳ đối với các hệ thống thuộc phạm vi quản lý, để có cơ sở khôi phục khi xảy ra sự cố. Cách thức sao lưu, phạm vi dữ liệu được sao lưu và thời gian lưu giữ bản sao lưu được xác định theo thỏa thuận và điều kiện vận hành của từng dự án.",
								"Khách hàng nên chủ động xuất và lưu giữ thêm các dữ liệu quan trọng của mình theo nhu cầu quản trị nội bộ. MER sẵn sàng hướng dẫn cách xuất dữ liệu trong phạm vi chức năng của hệ thống."
							]
						},
						{
							"heading": "Khôi phục khi xảy ra sự cố",
							"paragraphs": [
								"Khi xảy ra sự cố ảnh hưởng đến dữ liệu hoặc vận hành, MER ưu tiên kiểm tra nguyên nhân, khôi phục hệ thống từ bản sao lưu phù hợp và thông báo cho khách hàng về tình trạng xử lý. Phạm vi dữ liệu khôi phục được phụ thuộc vào bản sao lưu khả dụng và tình trạng thực tế của sự cố.",
								"Sau sự cố, MER cùng khách hàng rà soát nguyên nhân và điều chỉnh cấu hình, quy trình hoặc phân quyền cần thiết để hạn chế tái diễn."
							]
						},
						{
							"heading": "Xuất dữ liệu khi dừng sử dụng",
							"paragraphs": [
								"Khi khách hàng dừng sử dụng dịch vụ hoặc chuyển sang giải pháp khác, MER hỗ trợ xuất dữ liệu của khách hàng theo thỏa thuận của dự án, trong phạm vi dữ liệu và định dạng mà hệ thống hỗ trợ. Hai bên thống nhất thời điểm bàn giao dữ liệu và việc xử lý dữ liệu còn lại trên hệ thống sau khi bàn giao.",
								"MER không giữ dữ liệu của khách hàng làm điều kiện ràng buộc việc tiếp tục sử dụng dịch vụ. Việc xuất dữ liệu được thực hiện minh bạch, đúng phạm vi đã thỏa thuận."
							]
						},
						{
							"heading": "Trách nhiệm của khách hàng và liên hệ",
							"paragraphs": [
								"Khách hàng cần bảo mật tài khoản quản trị, chỉ cấp quyền cho nhân sự cần thiết, thu hồi quyền khi nhân sự thay đổi và thông báo ngay cho MER khi phát hiện dấu hiệu truy cập bất thường. Việc chia sẻ tài khoản dùng chung làm tăng rủi ro và hạn chế khả năng truy vết khi có sự cố.",
								"Mọi câu hỏi về an toàn và sao lưu dữ liệu, vui lòng gửi qua biểu mẫu tại /lien-he hoặc email phuc.pham.dev@gmail.com. Khi cần, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn để trao đổi chi tiết về dự án."
							]
						}
					]
				},
				{
					"name": "Triển khai & bàn giao website",
					"summary": "Quy trình MER tư vấn, triển khai frontend Figma riêng trên backend CORE, nghiệm thu, bàn giao và đồng hành vận hành sau bàn giao.",
					"sections": [
						{
							"heading": "Tư vấn và xác định phạm vi",
							"paragraphs": [
								"Quá trình bắt đầu bằng việc trao đổi nhu cầu qua biểu mẫu tại /lien-he, email phuc.pham.dev@gmail.com hoặc gặp trực tiếp tại Sài Gòn. MER tìm hiểu loại hình dự án, mục tiêu kinh doanh, tính năng cần thiết và định hướng thiết kế để đề xuất gói giải pháp phù hợp trên nền tảng MER.",
								"Phạm vi triển khai, hạng mục bàn giao, tiến độ dự kiến và chi phí được xác nhận trong thỏa thuận hoặc hợp đồng trước khi bắt đầu. MER trao đổi rõ tính năng nào đã sẵn sàng, tính năng nào đang phát triển theo đợt để khách hàng nắm đúng kỳ vọng."
							]
						},
						{
							"heading": "Frontend riêng theo Figma, backend CORE dùng chung",
							"paragraphs": [
								"Mỗi website khách hàng có giao diện frontend riêng theo thiết kế Figma của khách hàng, thể hiện đúng thương hiệu và trải nghiệm mong muốn. Phần quản trị và nghiệp vụ phía sau sử dụng backend CORE bắt buộc cùng các gói tính năng theo ngành của MER, giúp website có hệ thống quản trị chuyên nghiệp mà không phải xây lại từ đầu.",
								"Cách làm này giúp dự án triển khai tập trung vào nhu cầu riêng của khách hàng, đồng thời vẫn thừa hưởng các cập nhật, sửa lỗi và tính năng mới của nền tảng trong quá trình MER hoàn thiện và ra mắt theo đợt."
							]
						},
						{
							"heading": "Quy trình triển khai",
							"paragraphs": [
								"MER triển khai theo các bước rõ ràng, có trao đổi và xác nhận với khách hàng ở những mốc quan trọng. Tiến độ thực tế phụ thuộc vào phạm vi dự án, mức độ sẵn sàng của nội dung, thiết kế và phản hồi từ phía khách hàng."
							],
							"bullets": [
								"Thống nhất phạm vi, thiết kế Figma và dữ liệu, nội dung ban đầu cần chuẩn bị.",
								"Cấu hình nền tảng, gói tính năng theo ngành và các tùy biến thuộc phạm vi dự án.",
								"Xây dựng frontend riêng, kết nối dữ liệu thật từ hệ thống và kiểm tra chức năng.",
								"Khách hàng xem, góp ý và xác nhận các hạng mục theo từng mốc đã thỏa thuận.",
								"Hoàn thiện, kiểm tra tổng thể và chuẩn bị bàn giao, đưa website vào vận hành."
							]
						},
						{
							"heading": "Nghiệm thu và bàn giao",
							"paragraphs": [
								"Khi hoàn thành, hai bên cùng kiểm tra các hạng mục theo phạm vi đã thỏa thuận, ghi nhận các điểm cần chỉnh sửa thuộc phạm vi dự án và xác nhận bàn giao. MER hướng dẫn khách hàng sử dụng hệ thống quản trị, phân quyền tài khoản và các thao tác vận hành cơ bản.",
								"Nội dung bàn giao cụ thể, bao gồm tài khoản quản trị, tài liệu hướng dẫn và dữ liệu ban đầu, được xác nhận trong thỏa thuận của từng dự án. Dữ liệu và nội dung của khách hàng thuộc về khách hàng ngay từ khi đưa vào hệ thống."
							]
						},
						{
							"heading": "Thay đổi phạm vi trong quá trình triển khai",
							"paragraphs": [
								"Nhu cầu mới phát sinh trong quá trình triển khai được MER ghi nhận, đánh giá ảnh hưởng đến tiến độ và chi phí, rồi trao đổi để hai bên thống nhất trước khi thực hiện. Cách làm này giúp dự án minh bạch và tránh phát sinh ngoài kiểm soát cho cả hai phía.",
								"Các tính năng thuộc lộ trình phát triển theo đợt của MER sẽ được thông tin rõ trạng thái; khách hàng có thể lựa chọn triển khai ngay phần đã sẵn sàng và bổ sung tính năng mới khi nền tảng ra mắt các đợt tiếp theo."
							]
						},
						{
							"heading": "Sau bàn giao: bảo trì và đồng hành dài hạn",
							"paragraphs": [
								"Sau bàn giao, MER tiếp tục hỗ trợ kỹ thuật, bảo hành theo thỏa thuận và định hướng bảo trì dài hạn: theo dõi vận hành, sao lưu dữ liệu định kỳ, cập nhật nền tảng và tư vấn nâng cấp khi nhu cầu thay đổi. Khách hàng liên hệ qua email phuc.pham.dev@gmail.com hoặc biểu mẫu tại /lien-he, và có thể hẹn gặp trực tiếp tại Sài Gòn khi cần trao đổi sâu.",
								"Nếu khách hàng dừng sử dụng, MER hỗ trợ xuất dữ liệu theo thỏa thuận để khách hàng tiếp tục quản lý dữ liệu của mình một cách chủ động."
							]
						}
					]
				}
			]
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"policies": [
				{
					"name": "Privacy Policy",
					"summary": "How MER collects, uses, and protects customer information during consultation, implementation, and website operations.",
					"sections": [
						{
							"heading": "General principles",
							"paragraphs": [
								"MER respects customer privacy and processes information only to the extent necessary to provide consultation, implementation, operations, and product support. Customer data belongs to the customer; MER does not sell data and does not use customer data for purposes outside the agreed scope.",
								"This policy applies to the MER Platform website, the contact form, and project discussions and implementation. Detailed arrangements for each project's data are recorded in the corresponding agreement or contract."
							]
						},
						{
							"heading": "Information MER collects",
							"paragraphs": [
								"When customers contact MER through the form at /lien-he or by email at phuc.pham.dev@gmail.com, MER may receive information that customers actively provide. During implementation, MER may process business data that customers enter into the system within the agreed project scope."
							],
							"bullets": [
								"Name, email address, and message content when customers submit a contact request.",
								"Information about needs, project type, and documents customers provide for consultation, quotation, and implementation.",
								"Website operational data managed by customers in the system, such as content, products, orders, or information about the customers' own customers.",
								"Basic technical information needed for operations, security, and troubleshooting, to the extent necessary."
							]
						},
						{
							"heading": "How information is used",
							"paragraphs": [
								"MER uses information to respond to requests, advise on solutions, implement and hand over websites, provide technical support and maintenance, back up data, and improve product quality. MER does not use customers' business data to advertise for third parties."
							]
						},
						{
							"heading": "Sharing information with third parties",
							"paragraphs": [
								"MER shares information only when necessary to operate the agreed service, for example with infrastructure providers or integrated services used by the project, or when legally required by a competent authority. Sharing is limited to what is necessary for the relevant purpose.",
								"When customers choose to connect external services to their website, data processing by those services is governed by the respective providers' policies. MER discusses such connections clearly with customers during implementation."
							]
						},
						{
							"heading": "Protecting and retaining information",
							"paragraphs": [
								"MER applies appropriate technical and administrative measures to limit unauthorized access, including administrator account permissions, protection of sign-in credentials, and periodic data backups. Customers are also responsible for protecting their administrator accounts and promptly reporting any signs of unusual activity.",
								"Information is retained for as long as necessary for the agreed purposes. When customers stop using the service, MER supports exporting their data in accordance with the project agreement before deleting or ceasing to retain the related data."
							]
						},
						{
							"heading": "Customer rights and contact",
							"paragraphs": [
								"Customers may ask MER to explain what information is being processed, request corrections to inaccurate contact information, or discuss data export and deletion under the project agreement. MER will cooperate in handling reasonable requests within its scope of responsibility.",
								"For any questions about privacy, please use the form at /lien-he or email phuc.pham.dev@gmail.com. When a deeper project discussion is needed, both sides can arrange to meet in person in Saigon."
							]
						}
					]
				},
				{
					"name": "Terms of Use",
					"summary": "Principles for using MER Platform, the scope of service, both parties' responsibilities, and how MER develops the product in stages.",
					"sections": [
						{
							"heading": "Scope of application",
							"paragraphs": [
								"These terms apply to the MER Platform website and the products and services MER provides to customers. MER Platform is a platform built on a mandatory core (CORE), industry feature packs, and a dedicated frontend based on each customer's Figma design, making it possible to build many types of websites without rebuilding the admin system.",
								"The specific scope of each project, including features, timeline, costs, and handover conditions, is confirmed in a separate agreement or contract. In case of any difference, the signed project terms take precedence."
							]
						},
						{
							"heading": "A product being completed and released in stages",
							"paragraphs": [
								"MER is a product that is being completed and released in stages. Features, interfaces, and guidance materials may be added or adjusted during development to improve quality and stability.",
								"MER discusses clearly with customers the status of each feature at the time of consultation and implementation, distinguishing between features that are ready, features under development, and features planned for the future, so customers can decide based on accurate information."
							]
						},
						{
							"heading": "Accounts and customer responsibilities",
							"paragraphs": [
								"Customers are responsible for keeping administrator sign-in credentials secure, assigning permissions to their own staff, and taking responsibility for the content and data they publish or enter into the system. Content on customers' websites must comply with the law and must not infringe the rights of third parties."
							],
							"bullets": [
								"Provide the information, materials, and feedback MER needs to implement the project as required.",
								"Review and confirm handover items in accordance with the project agreement.",
								"Do not use the system for unlawful purposes, to harm others, or in ways that affect system operations.",
								"Promptly notify MER upon discovering errors, security incidents, or a need to change the scope."
							]
						},
						{
							"heading": "MER's responsibilities",
							"paragraphs": [
								"MER is responsible for implementing the agreed scope, protecting customer data in accordance with the privacy policy, and providing technical support and maintenance under the terms of each project. MER does not intervene in customers' business content beyond the requested and agreed scope.",
								"When an incident affects operations, MER will work to investigate and resolve it and will keep customers informed about progress within its scope of responsibility. Any specific service-level commitments, if applicable, are recorded in each project's agreement."
							]
						},
						{
							"heading": "Ownership and data",
							"paragraphs": [
								"Customers' data, content, and business information belong to the customers. When customers stop using the service, MER supports exporting their data as agreed so they can continue to manage and use it.",
								"The MER platform, the CORE, and shared components belong to MER and are provided for customer use within the project scope. The dedicated frontend based on the customer's Figma design and content provided by the customer are handled in accordance with each project's handover agreement."
							]
						},
						{
							"heading": "Changes to these terms and contact",
							"paragraphs": [
								"MER may update these terms as the product and services evolve. The latest version is published on the website with its update date; projects already underway continue under their signed agreements unless both sides agree to apply the new terms.",
								"For any questions about these terms, please use the form at /lien-he or email phuc.pham.dev@gmail.com. When needed, both sides can arrange to meet in person in Saigon for a detailed discussion."
							]
						}
					]
				},
				{
					"name": "Warranty & Technical Support",
					"summary": "The scope of warranty, how MER receives and handles support requests, and the long-term maintenance approach for customer websites.",
					"sections": [
						{
							"heading": "Warranty principles",
							"paragraphs": [
								"MER provides warranty coverage for items implemented by MER within the handed-over scope and each project's agreement. The purpose of the warranty is to ensure the website operates with the agreed functionality and that customers receive support when issues within MER's responsibility arise.",
								"The specific warranty period and conditions are recorded in each project's agreement or contract, appropriate to the scale and nature of that project."
							]
						},
						{
							"heading": "What the warranty covers",
							"paragraphs": [
								"Within the warranty scope, MER investigates and fixes issues arising from MER's implementation work and guides customers in correctly using the handed-over features."
							],
							"bullets": [
								"Functional defects compared with the scope and descriptions agreed at handover.",
								"Display or operational issues arising from code or configuration implemented by MER.",
								"Investigation support when the website is unstable due to causes within systems managed by MER.",
								"Usage guidance and answers to questions about handed-over features."
							]
						},
						{
							"heading": "Cases outside the warranty scope",
							"paragraphs": [
								"Some cases fall outside the warranty scope and MER will advise on a separate handling approach by agreement. Classification is based on the actual cause of the issue, discussed transparently between both sides before any additional work is carried out."
							],
							"bullets": [
								"Requests for new features or scope changes compared with the original agreement.",
								"Issues caused by customers or third parties modifying the system on their own, outside MER's guidance.",
								"Incidents originating from services, infrastructure, or content managed by customers outside MER's scope of responsibility.",
								"Damage caused by misuse, disclosure of sign-in credentials, or force majeure events."
							]
						},
						{
							"heading": "How to request support",
							"paragraphs": [
								"Customers can send support requests by email to phuc.pham.dev@gmail.com or through the form at /lien-he, including a description of the issue, the related page or feature, and illustrative screenshots if available. The clearer the information, the more accurately MER can investigate and resolve it.",
								"For matters that need deeper discussion, both sides can arrange a direct conversation, including meeting in person in Saigon when appropriate. MER will confirm receipt of the request and keep customers updated on its progress."
							]
						},
						{
							"heading": "Long-term maintenance",
							"paragraphs": [
								"MER aims to provide long-term maintenance alongside its customers: monitoring operations, updating the platform as it develops in stages, backing up data periodically, and advising on upgrades as business needs change. Because the dedicated Figma-based frontend is built on the shared CORE backend, updating and extending features does not require rebuilding the entire website.",
								"The specific maintenance content and conditions are agreed per project, based on the website's scale and the level of support the customer wants."
							]
						},
						{
							"heading": "Product updates during the support period",
							"paragraphs": [
								"MER is a product being completed and released in stages, so during the support period the system may receive updates that fix issues, improve stability, and add features. MER prioritizes updates that do not disrupt customer data or operational workflows and discusses in advance any changes that significantly affect how the system is used."
							]
						}
					]
				},
				{
					"name": "Payment & Refunds",
					"summary": "Principles for quotation, milestone-based payment, and fair refund handling under each project's agreement.",
					"sections": [
						{
							"heading": "Quotation and scope confirmation",
							"paragraphs": [
								"Each MER project is quoted based on its actual scope: website type, industry feature pack, level of customization, Figma-based frontend design, and operational and maintenance needs. MER discusses the scope, handover items, and payment terms clearly before customers decide to proceed.",
								"Specific costs are confirmed only in each project's quotation or agreement. The website does not list fixed fees because every project differs in scale and requirements."
							]
						},
						{
							"heading": "Milestone-based payment",
							"paragraphs": [
								"MER follows the principle that payment is tied to project progress and handover results. Payment milestones, payment methods, and acceptance conditions for each stage are recorded in the agreement or contract so both sides can track them transparently."
							],
							"bullets": [
								"Customers pay only for stages and items confirmed in the agreement.",
								"Items arising outside the original scope are implemented only after both sides agree on cost and timeline.",
								"Third-party service costs used by the project, if any, are discussed clearly before they are incurred."
							]
						},
						{
							"heading": "Refund principles",
							"paragraphs": [
								"MER handles refunds based on fairness and the actual amount of work completed. When a project stops or cannot continue, both sides review progress, handed-over items, and costs already incurred to agree on how to handle the related payments.",
								"The specific refund conditions, scope, and method are determined by each project's agreement and the actual situation at the time of handling, rather than by applying a rigid formula to every case."
							]
						},
						{
							"heading": "Cases considered for refunds",
							"paragraphs": [
								"MER considers refunds in reasonable cases, based on the signed agreement and evidence of project progress. Each case is discussed directly with the customer to reach a mutually agreed solution."
							],
							"bullets": [
								"The customer has paid for an item that has not yet been implemented and both sides agree to stop that item.",
								"MER is unable to deliver a committed item and both sides cannot agree on an alternative approach.",
								"A payment was duplicated or differs from the agreement and is confirmed by both sides."
							]
						},
						{
							"heading": "Cases where refunds do not apply",
							"paragraphs": [
								"Items that have been implemented, accepted, and handed over in accordance with the agreement, together with third-party costs already incurred with the customer's confirmation, are not eligible for refunds. When customers change their needs after an item is completed, MER will advise on suitable adjustment or upgrade options instead of refunding the cost of work already performed."
							]
						},
						{
							"heading": "How to submit a request and discuss",
							"paragraphs": [
								"Requests related to payment or refunds can be sent by email to phuc.pham.dev@gmail.com or through the form at /lien-he, together with project information and the matters to be discussed. MER will review the agreement, progress, and related records with the customer to agree on a handling approach.",
								"When needed, both sides can arrange to meet in person in Saigon to discuss and confirm the approach in writing."
							]
						}
					]
				},
				{
					"name": "Data Safety & Backups",
					"summary": "How MER protects, backs up, and supports restoring and exporting data, based on the principle that customer data belongs to the customer.",
					"sections": [
						{
							"heading": "Core principles",
							"paragraphs": [
								"Customer data belongs to the customer. MER is responsible for protecting data within the systems it manages, backing it up periodically, and supporting customers in accessing and exporting their data in accordance with the project agreement.",
								"Data safety is a shared responsibility: MER is responsible for the platform, configuration, and backup processes within its management scope; customers are responsible for administrator accounts, staff permissions, and the accuracy of data they enter."
							]
						},
						{
							"heading": "Data protection measures",
							"paragraphs": [
								"MER builds its system with input validation, role-based access permissions, and logging of important administrative activity to limit incorrect operations and unauthorized access. Specific measures are applied appropriately to each project's scale and nature."
							],
							"bullets": [
								"Administrator account permissions assigned by role and work needs.",
								"Input checking and validation to limit incorrect data and common attack behavior.",
								"Protection of sign-in credentials and sensitive information in the system, based on minimizing data exposure.",
								"System activity monitoring to detect signs of unusual behavior and coordinate timely handling."
							]
						},
						{
							"heading": "Periodic backups",
							"paragraphs": [
								"MER backs up data periodically for systems within its management scope, providing a basis for recovery when incidents occur. The backup method, the scope of data backed up, and how long backups are retained are determined by each project's agreement and operating conditions.",
								"Customers are encouraged to proactively export and keep additional copies of their important data for internal management needs. MER is ready to guide customers on exporting data within the system's available features."
							]
						},
						{
							"heading": "Recovery when incidents occur",
							"paragraphs": [
								"When an incident affects data or operations, MER prioritizes investigating the cause, restoring the system from an appropriate backup, and informing customers about progress. The scope of data that can be recovered depends on the available backups and the actual circumstances of the incident.",
								"After an incident, MER reviews the cause with the customer and adjusts configuration, processes, or permissions as needed to reduce the risk of recurrence."
							]
						},
						{
							"heading": "Exporting data when stopping use",
							"paragraphs": [
								"When customers stop using the service or move to another solution, MER supports exporting their data in accordance with the project agreement, within the data scope and formats the system supports. Both sides agree on the timing of data handover and how remaining data on the system will be handled afterward.",
								"MER does not hold customer data as a condition for continuing to use the service. Data export is carried out transparently and within the agreed scope."
							]
						},
						{
							"heading": "Customer responsibilities and contact",
							"paragraphs": [
								"Customers should keep administrator accounts secure, grant access only to staff who need it, revoke access when staff change, and notify MER immediately upon detecting signs of unusual access. Sharing accounts increases risk and limits the ability to trace activity when incidents occur.",
								"For any questions about data safety and backups, please use the form at /lien-he or email phuc.pham.dev@gmail.com. When needed, both sides can arrange to meet in person in Saigon to discuss the project in detail."
							]
						}
					]
				},
				{
					"name": "Website Implementation & Handover",
					"summary": "How MER advises, implements a dedicated Figma frontend on the CORE backend, and handles acceptance, handover, and post-handover operations support.",
					"sections": [
						{
							"heading": "Consultation and scope definition",
							"paragraphs": [
								"The process begins with discussing needs through the form at /lien-he, by email at phuc.pham.dev@gmail.com, or in person in Saigon. MER learns about the project type, business goals, required features, and design direction to propose a suitable solution package on the MER platform.",
								"The implementation scope, handover items, expected timeline, and costs are confirmed in an agreement or contract before work begins. MER discusses clearly which features are ready and which are being developed in stages so customers have accurate expectations."
							]
						},
						{
							"heading": "Dedicated Figma frontend, shared CORE backend",
							"paragraphs": [
								"Each customer website has a dedicated frontend based on the customer's Figma design, reflecting the brand and desired experience. The admin and business logic behind it use MER's mandatory CORE backend together with industry feature packs, giving the website a professional admin system without rebuilding it from scratch.",
								"This approach keeps implementation focused on the customer's specific needs while still benefiting from platform updates, fixes, and new features as MER is completed and released in stages."
							]
						},
						{
							"heading": "Implementation process",
							"paragraphs": [
								"MER implements projects through clear steps, with discussion and customer confirmation at important milestones. Actual progress depends on the project scope, the readiness of content and design, and feedback from the customer."
							],
							"bullets": [
								"Agree on the scope, Figma design, and the initial data and content to be prepared.",
								"Configure the platform, industry feature pack, and customizations within the project scope.",
								"Build the dedicated frontend, connect it to real data from the system, and test functionality.",
								"The customer reviews, provides feedback, and confirms items at each agreed milestone.",
								"Finalize, run overall checks, and prepare for handover and go-live."
							]
						},
						{
							"heading": "Acceptance and handover",
							"paragraphs": [
								"Upon completion, both sides review the items against the agreed scope, record any adjustments needed within the project scope, and confirm handover. MER guides customers in using the admin system, assigning account permissions, and performing basic operational tasks.",
								"The specific handover contents, including administrator accounts, guidance materials, and initial data, are confirmed in each project's agreement. Customer data and content belong to the customer from the moment they are entered into the system."
							]
						},
						{
							"heading": "Scope changes during implementation",
							"paragraphs": [
								"New needs arising during implementation are recorded by MER, assessed for their impact on timeline and cost, and discussed so both sides can agree before work proceeds. This keeps the project transparent and avoids uncontrolled additions for both parties.",
								"Features on MER's staged development roadmap are communicated with a clear status; customers can choose to implement what is ready now and add new features as the platform releases further stages."
							]
						},
						{
							"heading": "After handover: maintenance and long-term partnership",
							"paragraphs": [
								"After handover, MER continues to provide technical support and warranty coverage as agreed, with a long-term maintenance approach: monitoring operations, backing up data periodically, updating the platform, and advising on upgrades as needs change. Customers can contact MER by email at phuc.pham.dev@gmail.com or through the form at /lien-he, and can arrange to meet in person in Saigon when a deeper discussion is needed.",
								"If customers stop using the service, MER supports exporting their data as agreed so they can continue managing it independently."
							]
						}
					]
				}
			]
		}
	}
};

export const SITE_COPY_PRICING_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"packages": [
				{
					"name": "Starter",
					"tagline": "Website giới thiệu / cửa hàng nhỏ, làm đúng ngay từ đầu",
					"estimatorType": "Website",
					"forWhom": "Doanh nghiệp, thương hiệu, nhà hàng, salon, showroom cần website giới thiệu chuyên nghiệp, có trang dịch vụ/sản phẩm, bài viết và kênh liên hệ rõ ràng — chưa cần bán hàng trực tuyến phức tạp.",
					"includes": [
						"Frontend code tay theo Figma riêng của bạn, không WordPress",
						"Trang giới thiệu, dịch vụ/sản phẩm, bài viết, liên hệ",
						"Admin quản trị nội dung trên nền CORE của MER",
						"SEO chuẩn Google, tốc độ tải và hiển thị mobile được kiểm tra",
						"Nút Zalo/Messenger và biểu mẫu liên hệ nhận yêu cầu",
						"Bàn giao kèm hướng dẫn sử dụng admin"
					],
					"excludes": [
						"Giỏ hàng, thanh toán trực tuyến, quản lý đơn hàng",
						"POS, kho, đa chi nhánh, phân quyền sâu",
						"Ứng dụng di động riêng"
					],
					"modules": [
						{
							"label": "Quản trị nội dung"
						},
						{
							"label": "Thư viện media & xuất bản"
						},
						{
							"label": "SEO nền tảng"
						},
						{
							"label": "Tài khoản & phân quyền"
						}
					],
					"industries": [
						{
							"label": "Tin tức & nội dung"
						},
						{
							"label": "F&B & dịch vụ"
						},
						{
							"label": "Salon & spa"
						},
						{
							"label": "Nội thất & gia dụng"
						}
					],
					"maintenance": "Bảo hành hạng mục đã bàn giao theo thỏa thuận; bảo trì cơ bản gồm theo dõi vận hành, sao lưu định kỳ và hỗ trợ kỹ thuật. Điều kiện cụ thể ghi trong thỏa thuận dự án."
				},
				{
					"name": "Business",
					"tagline": "Thương mại điện tử / chuỗi cửa hàng / vận hành thật",
					"estimatorType": "Thương mại điện tử",
					"forWhom": "Cửa hàng và chuỗi bán lẻ muốn bán hàng trực tuyến thật: sản phẩm, giỏ hàng, thanh toán, đơn hàng, khách hàng, kho và kênh bán vận hành trên một hệ thống thay vì nhiều công cụ rời rạc.",
					"includes": [
						"Mọi thứ của Starter, cộng nền bán hàng hoàn chỉnh",
						"Danh mục, sản phẩm, giỏ hàng, đặt hàng và quản lý đơn",
						"Thanh toán cổng/ví/QR ngân hàng và đối soát theo phạm vi chốt",
						"CRM khách hàng, khuyến mãi và chăm sóc sau mua",
						"Kho, POS và bán đa kênh khi phạm vi yêu cầu",
						"Song ngữ Việt/Anh và SEO cho trang sản phẩm/danh mục"
					],
					"excludes": [
						"Kế toán, lương, sản xuất và quy trình ERP toàn doanh nghiệp",
						"Nền tảng đa website/đa thương hiệu cho nhiều khách hàng",
						"Ứng dụng di động riêng (báo giá theo phạm vi app)"
					],
					"modules": [
						{
							"label": "Danh mục & tồn kho"
						},
						{
							"label": "POS bán hàng"
						},
						{
							"label": "Cổng thanh toán"
						},
						{
							"label": "Ví điện tử"
						},
						{
							"label": "QR ngân hàng"
						},
						{
							"label": "CRM khách hàng"
						},
						{
							"label": "Bán đa kênh"
						},
						{
							"label": "Giao hàng & COD"
						}
					],
					"industries": [
						{
							"label": "Thương mại điện tử"
						},
						{
							"label": "Thời trang"
						},
						{
							"label": "Mỹ phẩm & làm đẹp"
						},
						{
							"label": "Tạp hóa & siêu thị mini"
						}
					],
					"maintenance": "Bảo trì dài hạn theo thỏa thuận: theo dõi vận hành bán hàng, sao lưu dữ liệu định kỳ, cập nhật nền tảng theo đợt và tư vấn nâng cấp khi quy mô thay đổi."
				},
				{
					"name": "Platform",
					"tagline": "Nền tảng riêng để dựng nhiều website/sản phẩm số",
					"estimatorType": "Nền tảng (platform)",
					"forWhom": "Doanh nghiệp hoặc đơn vị sản phẩm muốn sở hữu một nền tảng riêng theo công thức CORE bắt buộc + pack ngành + module chọn thêm + frontend riêng theo Figma cho từng website, thêm/gỡ module theo nhu cầu mà không xây lại backend/admin.",
					"includes": [
						"CORE nền tảng: tài khoản, phân quyền, cấu hình theo site",
						"Pack ngành/blueprint và module nghiệp vụ chọn theo nhu cầu",
						"Frontend riêng theo Figma cho từng website/thương hiệu",
						"API headless và điểm mở rộng cho tích hợp bên ngoài",
						"Bật/tắt module theo site, tùy biến bằng cấu hình thay vì fork lõi",
						"Quy trình cấp phát site, checklist bàn giao và vận hành"
					],
					"excludes": [
						"Nội dung, hình ảnh và vận hành kinh doanh của từng website con",
						"Ứng dụng di động riêng cho từng thương hiệu (báo giá theo phạm vi app)",
						"Tích hợp bên thứ ba ngoài danh sách đã khảo sát và chốt"
					],
					"modules": [
						{
							"label": "Lõi nền tảng"
						},
						{
							"label": "Dựng website"
						},
						{
							"label": "Pack website theo ngành"
						},
						{
							"label": "Engine tùy biến"
						},
						{
							"label": "SDK mở rộng"
						},
						{
							"label": "API headless"
						},
						{
							"label": "Vận hành site"
						}
					],
					"industries": [
						{
							"label": "Nền tảng tùy biến"
						},
						{
							"label": "Bất động sản"
						},
						{
							"label": "Đăng tin & rao vặt"
						},
						{
							"label": "Tin tức & nội dung"
						}
					],
					"maintenance": "Đồng hành vận hành dài hạn theo thỏa thuận: cập nhật CORE/pack theo đợt, kiểm tra tính nguyên vẹn từng site, sao lưu và hỗ trợ mở rộng module khi nhu cầu tăng."
				},
				{
					"name": "ERP doanh nghiệp",
					"tagline": "Vận hành doanh nghiệp trên một hệ thống: bán hàng, kho, tài chính, nhân sự",
					"estimatorType": "ERP",
					"forWhom": "Doanh nghiệp bán lẻ, phân phối hoặc dịch vụ nhiều chi nhánh/kho đang vận hành bằng bảng tính và công cụ rời, cần một hệ thống thống nhất cho bán hàng, mua hàng, kho, kế toán/tài chính, nhân sự và báo cáo quản trị.",
					"includes": [
						"Khảo sát quy trình và chọn module theo nghiệp vụ thật",
						"Bán hàng/POS, mua hàng, kho và điều chuyển giữa chi nhánh",
						"Kế toán, công nợ/tài chính và báo cáo quản trị",
						"Nhân sự, lương và phân quyền theo vai trò/chi nhánh",
						"Admin nghiệp vụ chuyên nghiệp: dashboard, danh sách, chi tiết, cài đặt",
						"Dữ liệu thật trong cơ sở dữ liệu, sao lưu và kiểm thử theo module"
					],
					"excludes": [
						"Website bán hàng/ứng dụng khách hàng nếu không nằm trong phạm vi chốt",
						"Chuyển đổi dữ liệu lịch sử ngoài phạm vi khảo sát đã thống nhất",
						"Phần cứng POS, máy in, thiết bị kho và chi phí dịch vụ bên thứ ba"
					],
					"modules": [
						{
							"label": "POS bán hàng"
						},
						{
							"label": "Mua hàng"
						},
						{
							"label": "Kho nâng cao"
						},
						{
							"label": "Kế toán"
						},
						{
							"label": "Tài chính & công nợ"
						},
						{
							"label": "Nhân sự & lương"
						},
						{
							"label": "Báo cáo & cảnh báo"
						},
						{
							"label": "Đa công ty/chi nhánh"
						}
					],
					"industries": [
						{
							"label": "Bán lẻ & ERP"
						},
						{
							"label": "Điện thoại & điện máy"
						},
						{
							"label": "Nhà thuốc"
						},
						{
							"label": "Vật liệu xây dựng"
						}
					],
					"maintenance": "Bảo hành theo phạm vi bàn giao và thỏa thuận; bảo trì dài hạn gồm theo dõi vận hành, sao lưu định kỳ, cập nhật nền tảng và tư vấn mở rộng module khi doanh nghiệp lớn lên."
				}
			],
			"comparison": [
				{
					"label": "Ngân sách tham khảo",
					"cells": {
						"starter": "3–45 triệu VNĐ",
						"business": "30–150 triệu VNĐ",
						"platform": "150 triệu – 1,2 tỷ VNĐ",
						"erp": "80 triệu – 2 tỷ VNĐ"
					}
				},
				{
					"label": "Thời gian tham khảo",
					"cells": {
						"starter": "2–5 tuần",
						"business": "4–10 tuần",
						"platform": "12–30 tuần",
						"erp": "8–20 tuần"
					}
				},
				{
					"label": "Frontend code tay theo Figma, không WordPress",
					"cells": {
						"starter": "Có",
						"business": "Có",
						"platform": "Có",
						"erp": "Theo phạm vi chốt"
					}
				},
				{
					"label": "Admin quản trị nội dung (CORE)",
					"cells": {
						"starter": "Có",
						"business": "Có",
						"platform": "Có",
						"erp": "Có"
					}
				},
				{
					"label": "Bán hàng trực tuyến, giỏ hàng, đơn hàng",
					"cells": {
						"starter": "—",
						"business": "Có",
						"platform": "Theo phạm vi chốt",
						"erp": "Theo phạm vi chốt"
					}
				},
				{
					"label": "Thanh toán cổng/ví/QR và đối soát",
					"cells": {
						"starter": "—",
						"business": "Theo phạm vi chốt",
						"platform": "Theo phạm vi chốt",
						"erp": "Theo phạm vi chốt"
					}
				},
				{
					"label": "POS, kho, đa chi nhánh",
					"cells": {
						"starter": "—",
						"business": "Theo phạm vi chốt",
						"platform": "Theo phạm vi chốt",
						"erp": "Có"
					}
				},
				{
					"label": "Kế toán, tài chính, nhân sự, báo cáo quản trị",
					"cells": {
						"starter": "—",
						"business": "—",
						"platform": "Theo phạm vi chốt",
						"erp": "Có"
					}
				},
				{
					"label": "Nhiều website/thương hiệu trên một nền tảng",
					"cells": {
						"starter": "—",
						"business": "—",
						"platform": "Có",
						"erp": "Theo phạm vi chốt"
					}
				},
				{
					"label": "API và tích hợp bên ngoài",
					"cells": {
						"starter": "Theo phạm vi chốt",
						"business": "Theo phạm vi chốt",
						"platform": "Có",
						"erp": "Theo phạm vi chốt"
					}
				},
				{
					"label": "Song ngữ Việt/Anh, SEO chuẩn Google",
					"cells": {
						"starter": "Có",
						"business": "Có",
						"platform": "Có",
						"erp": "Theo phạm vi chốt"
					}
				},
				{
					"label": "Bảo hành theo thỏa thuận, bảo trì dài hạn",
					"cells": {
						"starter": "Có",
						"business": "Có",
						"platform": "Có",
						"erp": "Có"
					}
				}
			],
			"factorsUp": [
				{
					"title": "Quy mô và số lượng nghiệp vụ",
					"body": "Nhiều chi nhánh/kho, nhiều vai trò phân quyền, nhiều trạng thái đơn hàng hay quy trình phê duyệt đều làm tăng khảo sát, phát triển và kiểm thử."
				},
				{
					"title": "Mức độ tùy biến thiết kế Figma",
					"body": "Thiết kế riêng càng khác biệt, nhiều hiệu ứng và nhiều mẫu trang thì frontend càng tốn công code tay và kiểm tra hiển thị."
				},
				{
					"title": "Tính năng cộng thêm",
					"body": "Thanh toán, đặt lịch, song ngữ, SEO nâng cao, admin nghiệp vụ sâu hay ứng dụng di động đồng bộ (khoảng tham khảo app 80–300 triệu VNĐ, 8–18 tuần) đều là phạm vi riêng cần báo giá riêng."
				},
				{
					"title": "Tích hợp và chuyển đổi dữ liệu",
					"body": "Kết nối hệ thống sẵn có, hóa đơn, vận chuyển, sàn thương mại hoặc đưa dữ liệu cũ vào hệ thống mới cần khảo sát kỹ để không mất dữ liệu."
				}
			],
			"factorsDown": [
				{
					"title": "Phạm vi gọn, chốt rõ từ đầu",
					"body": "Bắt đầu bằng đúng phần doanh nghiệp cần hôm nay, để phần mở rộng cho đợt sau, giúp ngân sách đầu tiên nhẹ mà không phải làm lại."
				},
				{
					"title": "Tận dụng CORE, pack ngành và module có sẵn",
					"body": "Phần nghiệp vụ phổ biến đã có trong nền tảng MER nên không phải xây lại admin hay backend từ số không cho từng dự án."
				},
				{
					"title": "Nội dung và Figma sẵn sàng sớm",
					"body": "Khi nội dung, hình ảnh và thiết kế được chốt sớm, team không phải chờ đợi hay sửa đi sửa lại, thời gian và chi phí đều giảm."
				},
				{
					"title": "Triển khai theo đợt",
					"body": "Chia dự án thành các đợt bàn giao dùng được thật giúp dòng tiền nhẹ hơn và sớm kiểm chứng nhu cầu trước khi đầu tư tiếp."
				}
			],
			"cheapTrapCosts": [
				{
					"title": "Làm lại từ đầu",
					"body": "Website rẻ nhưng không đáp ứng được vận hành thật thường phải bỏ và làm lại khi doanh nghiệp lớn lên — trả tiền hai lần cho cùng một nhu cầu."
				},
				{
					"title": "Mất hoặc rối dữ liệu",
					"body": "Đơn hàng, khách hàng, tồn kho nằm rải rác trong bảng tính và công cụ rời khiến đối soát sai, thất thoát và không có một nguồn dữ liệu tin cậy."
				},
				{
					"title": "Không mở rộng được",
					"body": "Thêm chi nhánh, kênh bán, tính năng hay ngôn ngữ mới mà hệ thống không đỡ nổi thì mỗi bước phát triển đều thành một dự án sửa chữa."
				},
				{
					"title": "Phụ thuộc một người",
					"body": "Chỉ một cá nhân nắm code, tài khoản và cách vận hành thì khi người đó bận hoặc nghỉ, doanh nghiệp bị kẹt cùng website của mình."
				},
				{
					"title": "Rủi ro bảo mật",
					"body": "Phân quyền lỏng, không sao lưu, không cập nhật khiến dữ liệu khách hàng và doanh thu đứng trước rủi ro mất mát, gián đoạn hoặc bị xâm nhập."
				},
				{
					"title": "SEO và tốc độ yếu",
					"body": "Trang chậm, cấu trúc SEO sai khiến khách hàng không tìm thấy bạn trên Google; sửa sau khi đã có nội dung thường tốn hơn làm đúng từ đầu."
				}
			],
			"valuePoints": [
				{
					"title": "Code tay theo Figma, Frontend/Backend rõ ràng",
					"body": "Leader team dev MER trực tiếp dẫn dắt dự án: frontend đúng thiết kế của bạn, backend có cấu trúc rõ ràng, không WordPress, không chắp vá plugin."
				},
				{
					"title": "CORE + pack ngành + module chọn thêm",
					"body": "Phần nền dùng chung đã được kiểm chứng qua nhiều dự án; bạn chỉ trả cho phần riêng của mình và thêm/gỡ module khi nhu cầu thay đổi, không xây lại admin."
				},
				{
					"title": "Team đủ Design / Dev / QA",
					"body": "Thiết kế, phát triển và kiểm thử là ba vai trò riêng, nên lỗi được bắt trước khi bàn giao thay vì để khách hàng của bạn phát hiện."
				},
				{
					"title": "Bảo trì dài hạn sau bàn giao",
					"body": "Theo dõi vận hành, sao lưu định kỳ, cập nhật nền tảng theo đợt và tư vấn nâng cấp — hệ thống lớn lên cùng doanh nghiệp thay vì bị bỏ rơi sau ngày ra mắt."
				},
				{
					"title": "Gặp trực tiếp tại Sài Gòn",
					"body": "Trao đổi sâu về phạm vi, ngân sách và lộ trình có thể hẹn gặp trực tiếp tại Sài Gòn, bên cạnh Zalo và Messenger hằng ngày."
				}
			],
			"quoteProcess": [
				{
					"title": "Trao đổi nhu cầu",
					"body": "Nhắn Zalo 093.878.8091, Messenger hoặc đặt lịch tư vấn; kể ngắn gọn bạn đang bán gì, vướng ở đâu và muốn hệ thống làm được gì."
				},
				{
					"title": "Khảo sát phạm vi",
					"body": "Team rà soát quy trình, dữ liệu, tính năng và tích hợp cần thiết, gợi ý gói và module phù hợp thay vì bán thừa tính năng."
				},
				{
					"title": "Chốt Figma và hạng mục bàn giao",
					"body": "Thiết kế frontend theo Figma và danh sách hạng mục bàn giao được thống nhất rõ ràng trước khi báo giá cuối."
				},
				{
					"title": "Báo giá và lộ trình theo giai đoạn",
					"body": "Báo giá chính xác kèm thời gian, các mốc bàn giao và điều kiện thanh toán theo tiến độ được ghi trong thỏa thuận để hai bên cùng theo dõi."
				},
				{
					"title": "Triển khai, kiểm thử, bàn giao, bảo trì",
					"body": "Design/Dev/QA triển khai theo phạm vi đã chốt, bàn giao kèm hướng dẫn, bảo hành theo thỏa thuận và bảo trì dài hạn sau đó."
				}
			],
			"faq": [
				{
					"question": "Vì sao MER không báo một con số rẻ ngay từ đầu?",
					"answer": "Vì cùng một câu \"làm website bán hàng\" có thể là cửa hàng nhỏ vài chục sản phẩm hoặc chuỗi nhiều chi nhánh có kho, POS và đối soát. Báo rẻ ngay khi chưa khảo sát thường nghĩa là phạm vi bị cắt ngầm, rồi phát sinh hoặc làm lại về sau. MER đưa khoảng tham khảo minh bạch theo từng gói, sau đó khảo sát và chốt Figma để báo giá chính xác một lần, rõ hạng mục bàn giao."
				},
				{
					"question": "Khoảng ngân sách trên trang này có phải giá chốt không?",
					"answer": "Không. Đây là khoảng tham khảo nhất quán với công cụ ước tính chi phí của MER, trước hệ số quy mô, mức tùy biến thiết kế và tính năng cộng thêm. Phạm vi thật có thể thấp hoặc cao hơn; báo giá chốt chỉ có sau khảo sát phạm vi và thống nhất Figma, ghi rõ hạng mục bàn giao trong thỏa thuận."
				},
				{
					"question": "Thanh toán theo giai đoạn như thế nào?",
					"answer": "Theo chính sách thanh toán hiện có của MER, thanh toán gắn với tiến độ và kết quả bàn giao: các mốc thanh toán, phương thức và điều kiện nghiệm thu từng giai đoạn được ghi trong thỏa thuận hoặc hợp đồng, và bạn chỉ thanh toán cho các giai đoạn, hạng mục đã được xác nhận trong thỏa thuận. Tỷ lệ và số mốc cụ thể tùy quy mô dự án, thống nhất trước khi triển khai — xem thêm chính sách Thanh toán & hoàn tiền."
				},
				{
					"question": "Nếu giữa chừng muốn thay đổi hoặc thêm phạm vi thì sao?",
					"answer": "Thay đổi được trao đổi minh bạch trước khi làm: team đánh giá ảnh hưởng tới thời gian và ngân sách, hai bên thống nhất hạng mục bổ sung trong thỏa thuận rồi mới triển khai. Phần đã chốt vẫn chạy đúng lộ trình; phần mới có thể đưa vào đợt bàn giao tiếp theo để không làm gián đoạn ngày ra mắt."
				},
				{
					"question": "Bảo hành và bảo trì tính như thế nào?",
					"answer": "Bảo hành áp dụng cho các hạng mục MER triển khai theo phạm vi đã bàn giao; thời hạn và điều kiện cụ thể ghi trong thỏa thuận của từng dự án, phù hợp quy mô của dự án đó. Bảo trì dài hạn — theo dõi vận hành, sao lưu định kỳ, cập nhật nền tảng, tư vấn nâng cấp — được thỏa thuận riêng theo quy mô website và mức hỗ trợ bạn mong muốn, thay vì một mức phí chung cho mọi khách hàng."
				},
				{
					"question": "Tôi chưa có Figma, chưa rõ cần gói nào thì bắt đầu từ đâu?",
					"answer": "Hãy dùng công cụ ước tính chi phí để có khoảng ngân sách và thời gian ban đầu, hoặc nhắn Zalo 093.878.8091 mô tả nhu cầu. Team Design/Dev/QA của MER sẽ tư vấn gói, module và hướng thiết kế phù hợp; Figma là một phần của quá trình chốt phạm vi trước báo giá chính xác."
				},
				{
					"question": "Có thể gặp trực tiếp tại Sài Gòn để bàn về báo giá không?",
					"answer": "Có. Leader team dev MER và team MER ở Sài Gòn, sẵn sàng hẹn gặp trực tiếp khi cần trao đổi sâu về phạm vi, ngân sách và lộ trình. Bạn có thể đặt lịch tư vấn trên website hoặc nhắn Zalo 093.878.8091 / Messenger để hẹn thời gian phù hợp."
				},
				{
					"question": "Dự án nhỏ có bị ép mua gói lớn không?",
					"answer": "Không. Nguyên tắc của MER là bắt đầu đúng quy mô hôm nay trên nền CORE có thể mở rộng: cửa hàng nhỏ bắt đầu với Starter hoặc Business gọn, khi lớn lên thì thêm module thay vì làm lại. Gợi ý gói dựa trên khảo sát nhu cầu thật, và bạn luôn thấy rõ hạng mục nào nằm trong, hạng mục nào nằm ngoài phạm vi."
				}
			],
			"copy": {
				"heroKicker": "Bảng giá tham khảo",
				"heroTitle": "Đầu tư đúng ngay từ đầu, rẻ hơn làm lại về sau",
				"heroLead": "MER không cạnh tranh bằng giá rẻ nhất. Leader team dev MER cùng team Design/Dev/QA code tay theo Figma, Frontend/Backend rõ ràng, không WordPress, trên nền CORE + pack ngành + module chọn thêm và bảo trì dài hạn. Dưới đây là khoảng ngân sách tham khảo minh bạch cho từng gói; báo giá chính xác chỉ chốt sau khảo sát phạm vi và thống nhất Figma.",
				"heroNote": "Mọi khoảng giá trên trang là tham khảo, nhất quán với công cụ ước tính chi phí, trước hệ số quy mô/thiết kế/tính năng.",
				"heroImageAlt": "Tiết kiệm chi phí dài hạn khi đầu tư đúng hệ thống ngay từ đầu cùng MER",
				"budgetLabel": "Ngân sách tham khảo",
				"timeLabel": "Thời gian tham khảo",
				"weeksUnit": "tuần",
				"millionUnit": "triệu VNĐ",
				"estimatorBase": "Khoảng gốc của công cụ ước tính cho loại hình",
				"forWhomLabel": "Phù hợp với ai",
				"includesLabel": "Gồm những gì",
				"excludesLabel": "Không gồm",
				"modulesLabel": "Module gợi ý",
				"industriesLabel": "Ngành gợi ý",
				"maintenanceLabel": "Bảo hành & bảo trì",
				"popularBadge": "Được chọn nhiều",
				"ctaZalo": "Hỏi gói này qua Zalo",
				"ctaForm": "Gửi yêu cầu báo giá",
				"ctaCompare": "So sánh gói này",
				"zaloMessage": "Chào MER, mình muốn tư vấn báo giá gói {name} (ngân sách tham khảo {budget}, thời gian tham khảo {weeks}). Nhu cầu của mình: ",
				"packagesKicker": "Bốn gói theo quy mô",
				"packagesTitle": "Chọn gói theo quy mô hôm nay, mở rộng khi lớn lên",
				"packagesLead": "Gói không phải khuôn cứng: mỗi gói là điểm bắt đầu để khảo sát, module được chọn thêm hoặc bớt theo nghiệp vụ thật. Bắt đầu gọn trên nền CORE giúp bạn không phải làm lại khi doanh nghiệp phát triển.",
				"compareKicker": "Bảng so sánh",
				"compareTitle": "So sánh bốn gói cạnh nhau",
				"compareLead": "Chọn một gói để làm nổi bật cột tương ứng. \"Theo phạm vi chốt\" nghĩa là hạng mục được đưa vào khi khảo sát cho thấy doanh nghiệp cần và hai bên thống nhất trong thỏa thuận.",
				"compareCaption": "Bảng so sánh gói Starter, Business, Platform và ERP doanh nghiệp",
				"trapKicker": "Chi phí thật của rẻ sai chỗ",
				"trapTitle": "Rẻ lúc ký, đắt lúc vận hành",
				"trapLead": "Một hệ thống rẻ nhưng không đỡ nổi vận hành thật không tiết kiệm được gì: nó chuyển chi phí sang làm lại, mất dữ liệu, kẹt mở rộng và rủi ro bảo mật. Đầu tư đúng là trả một lần cho nền tảng dùng được nhiều năm.",
				"trapImageAlt": "Bẫy chi phí khi chọn giải pháp rẻ sai chỗ cho website và hệ thống doanh nghiệp",
				"valueKicker": "Vì sao tổng chi phí sở hữu thấp hơn",
				"valueTitle": "Code tay + CORE/pack/module + Design/Dev/QA + bảo trì dài hạn",
				"factorsKicker": "Yếu tố ảnh hưởng giá",
				"factorsTitle": "Điều gì làm báo giá tăng hoặc giảm?",
				"factorsUpTitle": "Yếu tố làm tăng ngân sách",
				"factorsDownTitle": "Cách giữ ngân sách gọn mà vẫn đúng",
				"processKicker": "Quy trình báo giá",
				"processTitle": "Từ nhu cầu mơ hồ tới báo giá chính xác",
				"faqKicker": "Câu hỏi về giá",
				"faqTitle": "Hỏi đáp trước khi quyết định đầu tư",
				"estimatorCta": "Ước tính chi phí dự án của bạn",
				"bookingCta": "Đặt lịch tư vấn",
				"finalTitle": "Kể MER nghe bài toán của bạn, nhận gợi ý gói và khoảng ngân sách thật",
				"finalLead": "Nhắn Zalo 093.878.8091 hoặc Messenger, hoặc hẹn gặp trực tiếp tại Sài Gòn. Tư vấn ban đầu giúp bạn biết mình cần gói nào, phần nào nên làm ngay và phần nào để đợt sau — trước khi cam kết bất cứ ngân sách nào.",
				"finalImageAlt": "Tư vấn trực tiếp tại Sài Gòn về phạm vi, ngân sách và lộ trình dự án cùng team MER",
				"zaloCta": "Nhắn Zalo 093.878.8091",
				"messengerCta": "Nhắn Messenger",
				"homeCrumb": "Trang chủ",
				"pricingCrumb": "Bảng giá",
				"paymentPolicyLink": "Chính sách Thanh toán & hoàn tiền",
				"warrantyPolicyLink": "Chính sách Bảo hành & hỗ trợ kỹ thuật"
			},
			"segments": [
				{
					"name": "Cá nhân & hộ kinh doanh nhỏ",
					"who": "Một cửa hàng, một điểm bán, cần hiện diện online gọn gàng và kênh chốt đơn rõ ràng.",
					"range": "Từ 3 triệu – khoảng 15 triệu năm đầu",
					"marketNote": "Mặt bằng thị trường: landing/website mẫu sẵn 1–8 triệu một lần, phần mềm bán hàng thuê bao 170.000–490.000đ/tháng. MER bắt đầu từ 3 triệu với bản gọn code tay, bạn cộng thêm trang/tính năng khi cần.",
					"typical": [
						"Landing hoặc website giới thiệu gọn, chuẩn SEO",
						"Trang sản phẩm/dịch vụ, bài viết, nút Zalo/Messenger",
						"Tùy chọn cộng: đặt lịch, giỏ hàng cơ bản, VietQR"
					],
					"cta": "Ước tính cho quy mô của tôi"
				},
				{
					"name": "SME đang lớn, một cơ sở",
					"who": "Doanh nghiệp cần website riêng theo thương hiệu, bán hàng online và quản trị kho – đơn – khách hàng trong một admin.",
					"range": "Khoảng 15 – 50 triệu xây dựng; duy trì 4 – 22 triệu/năm",
					"marketNote": "Mặt bằng thị trường: website thiết kế riêng/Figma 12–30 triệu, bán hàng tùy biến thanh toán/vận chuyển 15–40 triệu. Bạn chọn module nào trả module đó, bỏ bớt là giá giảm tương ứng.",
					"typical": [
						"Frontend code tay theo Figma riêng, song ngữ VI/EN",
						"Bán hàng, kho, CRM, thanh toán QR/ví, đối soát",
						"Tùy chọn cộng/trừ: tích hợp sàn, vận chuyển, hóa đơn điện tử"
					],
					"cta": "Tự cộng/trừ hạng mục xem giá"
				},
				{
					"name": "Chuỗi 3 – 10 chi nhánh",
					"who": "Chuỗi bán lẻ, F&B, spa, giáo dục… mất kiểm soát kho – tiền – công nợ giữa các điểm bán.",
					"range": "Khoảng 50 – 300 triệu triển khai riêng (hoặc thuê bao 10 – 40 triệu/năm nếu dùng nền tảng sẵn)",
					"marketNote": "Mặt bằng thị trường: thương mại điện tử code tay tích hợp CRM/ERP 40–100+ triệu, ERP nhỏ/trung 49–149+ triệu năm đầu. MER đề xuất pilot 1 chi nhánh trước, đo hiệu quả rồi mới mở rộng — không ép mua cả chuỗi ngay.",
					"typical": [
						"POS đa chi nhánh, kho trung tâm, chuyển kho, kiểm kê",
						"Kế toán, công nợ, phân quyền theo vai trò/chi nhánh",
						"Báo cáo hợp nhất toàn chuỗi, cảnh báo tồn kho/doanh thu"
					],
					"cta": "Đặt lịch tư vấn pilot 1 chi nhánh"
				},
				{
					"name": "Doanh nghiệp lớn & ERP",
					"who": "Nhiều phòng ban, nhiều kho, sản xuất/phân phối, yêu cầu tích hợp và chuẩn hóa quy trình sâu.",
					"range": "Khoảng 300 triệu – vài tỷ theo phạm vi phân hệ",
					"marketNote": "Mặt bằng thị trường: ERP nhiều phân hệ 500 triệu – 6 tỷ, nền tảng riêng 80–500+ triệu. Giá thật phụ thuộc số phân hệ, tích hợp và dữ liệu cần chuyển đổi; MER khảo sát phạm vi rồi mới báo giá ràng buộc.",
					"typical": [
						"CORE bắt buộc + pack ngành + module chọn thêm",
						"Tích hợp kế toán, ngân hàng, sàn, đối tác qua API",
						"Bảo trì dài hạn, SLA hỗ trợ theo thỏa thuận riêng"
					],
					"cta": "Trao đổi phạm vi qua Zalo"
				}
			],
			"segmentsCopy": {
				"kicker": "Giá theo phân khúc khách hàng",
				"title": "Bạn ở quy mô nào, trả theo quy mô đó — không ép gói",
				"lead": "Khoảng giá dưới đây dò theo mặt bằng thị trường Việt Nam 2025–2026, xếp thấp đến cao. Đây là ước tính tham khảo: bạn tự cộng/trừ trang, tính năng, module, tích hợp và bảo trì trong công cụ ước tính, giá thay đổi minh bạch theo lựa chọn của bạn. Giá thật chốt theo yêu cầu cụ thể sau khảo sát phạm vi và thiết kế Figma.",
				"approaches": [
					{
						"title": "Tiết kiệm",
						"body": "Bắt đầu bản gọn nhất đủ bán hàng/vận hành, hoãn tính năng chưa cần. Hợp khi ngân sách chặt hoặc muốn kiểm chứng thị trường trước."
					},
					{
						"title": "Cân bằng",
						"body": "Đủ module lõi cho 12 tháng tới, giao diện Figma riêng, bảo trì cơ bản. Lựa chọn của đa số SME đang lớn."
					},
					{
						"title": "Mở rộng",
						"body": "Đầu tư trước cho đa chi nhánh, tích hợp sâu và tự động hóa để không phải xây lại khi tăng trưởng."
					}
				]
			}
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"packages": [
				{
					"name": "Starter",
					"tagline": "Brochure site / small shop, built right from day one",
					"estimatorType": "Website",
					"forWhom": "Businesses, brands, restaurants, salons and showrooms that need a professional brochure site with service/product pages, articles and clear contact channels — without complex online selling yet.",
					"includes": [
						"Hand-coded frontend from your own Figma design, no WordPress",
						"Company, service/product, article and contact pages",
						"Content admin on the MER CORE foundation",
						"Google-ready SEO, checked load speed and mobile rendering",
						"Zalo/Messenger buttons and a lead-capture contact form",
						"Handover with admin usage guidance"
					],
					"excludes": [
						"Cart, online payments and order management",
						"POS, inventory, multi-branch and deep permissions",
						"A separate mobile app"
					],
					"modules": [
						{
							"label": "Content CMS"
						},
						{
							"label": "Media & publishing"
						},
						{
							"label": "Platform SEO"
						},
						{
							"label": "Accounts & permissions"
						}
					],
					"industries": [
						{
							"label": "News & content"
						},
						{
							"label": "F&B & services"
						},
						{
							"label": "Salon & spa"
						},
						{
							"label": "Furniture & home"
						}
					],
					"maintenance": "Warranty on handed-over items per the agreement; basic maintenance covers operations monitoring, periodic backups and technical support. Specific terms are recorded in the project agreement."
				},
				{
					"name": "Business",
					"tagline": "E-commerce / store chains / real operations",
					"estimatorType": "E-commerce",
					"forWhom": "Shops and retail chains that want to truly sell online: products, cart, payments, orders, customers, inventory and sales channels running on one system instead of scattered tools.",
					"includes": [
						"Everything in Starter, plus a complete selling foundation",
						"Catalog, products, cart, checkout and order management",
						"Gateway, wallet and bank-QR payments with reconciliation, per agreed scope",
						"Customer CRM, promotions and after-sales care",
						"Inventory, POS and omnichannel selling when the scope requires it",
						"Vietnamese/English bilingual content and SEO for product/category pages"
					],
					"excludes": [
						"Accounting, payroll, manufacturing and company-wide ERP processes",
						"A multi-site, multi-brand platform for many tenants",
						"A separate mobile app (quoted under the app scope)"
					],
					"modules": [
						{
							"label": "Catalog & inventory"
						},
						{
							"label": "POS sales"
						},
						{
							"label": "Payment gateways"
						},
						{
							"label": "Wallet payments"
						},
						{
							"label": "Bank QR payments"
						},
						{
							"label": "Customer CRM"
						},
						{
							"label": "Omnichannel"
						},
						{
							"label": "Delivery & COD"
						}
					],
					"industries": [
						{
							"label": "E-commerce"
						},
						{
							"label": "Fashion"
						},
						{
							"label": "Cosmetics & beauty"
						},
						{
							"label": "Grocery & mini supermarket"
						}
					],
					"maintenance": "Long-term maintenance per the agreement: sales-operations monitoring, periodic data backups, platform updates in waves and upgrade advice as your scale changes."
				},
				{
					"name": "Platform",
					"tagline": "Your own platform for building many websites/digital products",
					"estimatorType": "Platform",
					"forWhom": "Companies or product teams that want their own platform built on the mandatory CORE + industry packs + add-on modules + a bespoke Figma frontend per site, adding or removing modules as needed without rebuilding the backend/admin.",
					"includes": [
						"Platform CORE: accounts, permissions, per-site configuration",
						"Industry packs/blueprints and business modules picked to need",
						"A bespoke Figma frontend for each website/brand",
						"Headless API and extension points for external integrations",
						"Per-site module toggles, customization by configuration instead of forking the core",
						"Site provisioning process, handover checklist and operations"
					],
					"excludes": [
						"Content, imagery and business operations of each child site",
						"Separate mobile apps per brand (quoted under the app scope)",
						"Third-party integrations outside the surveyed, agreed list"
					],
					"modules": [
						{
							"label": "Platform core"
						},
						{
							"label": "Site builder"
						},
						{
							"label": "Industry website packs"
						},
						{
							"label": "Customization engine"
						},
						{
							"label": "Extension SDK"
						},
						{
							"label": "Headless API"
						},
						{
							"label": "Site operations"
						}
					],
					"industries": [
						{
							"label": "Custom platform"
						},
						{
							"label": "Real estate"
						},
						{
							"label": "Classifieds"
						},
						{
							"label": "News & content"
						}
					],
					"maintenance": "Long-term operations partnership per the agreement: CORE/pack updates in waves, per-site integrity checks, backups and support for adding modules as needs grow."
				},
				{
					"name": "Enterprise ERP",
					"tagline": "Company operations on one system: sales, inventory, finance, HR",
					"estimatorType": "ERP",
					"forWhom": "Retail, distribution or service companies with multiple branches/warehouses running on spreadsheets and disconnected tools, needing one unified system for sales, purchasing, inventory, accounting/finance, HR and management reporting.",
					"includes": [
						"Process survey and module selection based on real operations",
						"Sales/POS, purchasing, inventory and inter-branch transfers",
						"Accounting, receivables/finance and management reporting",
						"HR, payroll and role/branch-based permissions",
						"Professional business admin: dashboards, lists, detail pages, settings",
						"Real data in the database, backups and per-module testing"
					],
					"excludes": [
						"Customer-facing storefront/app unless included in the agreed scope",
						"Historical data migration beyond the surveyed, agreed scope",
						"POS hardware, printers, warehouse devices and third-party service fees"
					],
					"modules": [
						{
							"label": "POS sales"
						},
						{
							"label": "Purchasing"
						},
						{
							"label": "Advanced warehouse"
						},
						{
							"label": "Accounting"
						},
						{
							"label": "Finance & receivables"
						},
						{
							"label": "HR & payroll"
						},
						{
							"label": "Reporting & alerts"
						},
						{
							"label": "Multi-company/branch"
						}
					],
					"industries": [
						{
							"label": "Retail & ERP"
						},
						{
							"label": "Phones & electronics"
						},
						{
							"label": "Pharmacy"
						},
						{
							"label": "Building materials"
						}
					],
					"maintenance": "Warranty per the handed-over scope and agreement; long-term maintenance covers operations monitoring, periodic backups, platform updates and module-expansion advice as the company grows."
				}
			],
			"comparison": [
				{
					"label": "Reference budget",
					"cells": {
						"starter": "VND 3–45 million",
						"business": "VND 30–150 million",
						"platform": "VND 150 million – 1.2 billion",
						"erp": "VND 80 million – 2 billion"
					}
				},
				{
					"label": "Reference timeline",
					"cells": {
						"starter": "2–5 weeks",
						"business": "4–10 weeks",
						"platform": "12–30 weeks",
						"erp": "8–20 weeks"
					}
				},
				{
					"label": "Hand-coded Figma frontend, no WordPress",
					"cells": {
						"starter": "Included",
						"business": "Included",
						"platform": "Included",
						"erp": "Per agreed scope"
					}
				},
				{
					"label": "Content admin (CORE)",
					"cells": {
						"starter": "Included",
						"business": "Included",
						"platform": "Included",
						"erp": "Included"
					}
				},
				{
					"label": "Online selling, cart, orders",
					"cells": {
						"starter": "—",
						"business": "Included",
						"platform": "Per agreed scope",
						"erp": "Per agreed scope"
					}
				},
				{
					"label": "Gateway/wallet/QR payments & reconciliation",
					"cells": {
						"starter": "—",
						"business": "Per agreed scope",
						"platform": "Per agreed scope",
						"erp": "Per agreed scope"
					}
				},
				{
					"label": "POS, inventory, multi-branch",
					"cells": {
						"starter": "—",
						"business": "Per agreed scope",
						"platform": "Per agreed scope",
						"erp": "Included"
					}
				},
				{
					"label": "Accounting, finance, HR, management reporting",
					"cells": {
						"starter": "—",
						"business": "—",
						"platform": "Per agreed scope",
						"erp": "Included"
					}
				},
				{
					"label": "Many websites/brands on one platform",
					"cells": {
						"starter": "—",
						"business": "—",
						"platform": "Included",
						"erp": "Per agreed scope"
					}
				},
				{
					"label": "API and external integrations",
					"cells": {
						"starter": "Per agreed scope",
						"business": "Per agreed scope",
						"platform": "Included",
						"erp": "Per agreed scope"
					}
				},
				{
					"label": "Vietnamese/English, Google-ready SEO",
					"cells": {
						"starter": "Included",
						"business": "Included",
						"platform": "Included",
						"erp": "Per agreed scope"
					}
				},
				{
					"label": "Warranty per agreement, long-term maintenance",
					"cells": {
						"starter": "Included",
						"business": "Included",
						"platform": "Included",
						"erp": "Included"
					}
				}
			],
			"factorsUp": [
				{
					"title": "Scale and number of workflows",
					"body": "More branches/warehouses, permission roles, order states or approval flows all increase survey, development and testing effort."
				},
				{
					"title": "Figma design customization level",
					"body": "The more distinctive the design, effects and page templates, the more hand-coding and visual QA the frontend needs."
				},
				{
					"title": "Added features",
					"body": "Payments, booking, bilingual content, advanced SEO, deep business admin or a synced mobile app (app reference range VND 80–300 million, 8–18 weeks) are each separate scope quoted separately."
				},
				{
					"title": "Integrations and data migration",
					"body": "Connecting existing systems, invoicing, shipping, marketplaces or migrating legacy data needs careful surveying so nothing is lost."
				}
			],
			"factorsDown": [
				{
					"title": "Lean scope, agreed clearly upfront",
					"body": "Starting with exactly what the business needs today and deferring expansion keeps the first budget light without rework later."
				},
				{
					"title": "Reusing CORE, industry packs and existing modules",
					"body": "Common workflows already exist in the MER platform, so the admin and backend are not rebuilt from zero for every project."
				},
				{
					"title": "Content and Figma ready early",
					"body": "When content, imagery and design are settled early, the team avoids waiting and repeated revisions, reducing both time and cost."
				},
				{
					"title": "Phased rollout",
					"body": "Splitting the project into usable delivery waves eases cash flow and validates demand before investing further."
				}
			],
			"cheapTrapCosts": [
				{
					"title": "Rebuilding from scratch",
					"body": "A cheap site that cannot support real operations usually has to be discarded and rebuilt as the business grows — paying twice for the same need."
				},
				{
					"title": "Lost or tangled data",
					"body": "Orders, customers and stock scattered across spreadsheets and disconnected tools cause reconciliation errors, leakage and no single trusted data source."
				},
				{
					"title": "No room to grow",
					"body": "When the system cannot handle a new branch, sales channel, feature or language, every growth step turns into a repair project."
				},
				{
					"title": "Depending on one person",
					"body": "If only one individual holds the code, accounts and know-how, the business is stuck with its website whenever that person is busy or leaves."
				},
				{
					"title": "Security risk",
					"body": "Loose permissions, no backups and no updates put customer data and revenue at risk of loss, downtime or intrusion."
				},
				{
					"title": "Weak SEO and speed",
					"body": "Slow pages and wrong SEO structure keep customers from finding you on Google; fixing it after content exists usually costs more than building it right first."
				}
			],
			"valuePoints": [
				{
					"title": "Hand-coded from Figma, clear Frontend/Backend",
					"body": "The Leader of the MER dev team leads your project directly: a frontend true to your design and a clearly structured backend — no WordPress, no plugin patchwork."
				},
				{
					"title": "CORE + industry packs + add-on modules",
					"body": "The shared foundation is proven across many projects; you pay for what is uniquely yours and add or remove modules as needs change, without rebuilding the admin."
				},
				{
					"title": "A full Design / Dev / QA team",
					"body": "Design, development and testing are separate roles, so defects are caught before handover instead of by your customers."
				},
				{
					"title": "Long-term maintenance after handover",
					"body": "Operations monitoring, periodic backups, platform updates in waves and upgrade advice — the system grows with your business instead of being abandoned after launch day."
				},
				{
					"title": "Meet in person in Saigon",
					"body": "Deep discussions on scope, budget and roadmap can happen face to face in Saigon, alongside everyday Zalo and Messenger chats."
				}
			],
			"quoteProcess": [
				{
					"title": "Discuss your needs",
					"body": "Message Zalo 093.878.8091, Messenger or book a consultation; briefly share what you sell, where it hurts and what the system must do."
				},
				{
					"title": "Scope survey",
					"body": "The team reviews your processes, data, features and integrations, suggesting the right package and modules instead of overselling features."
				},
				{
					"title": "Agree Figma and deliverables",
					"body": "The Figma frontend design and the deliverables list are agreed clearly before the final quote."
				},
				{
					"title": "Quote and phased roadmap",
					"body": "An exact quote with timeline, delivery milestones and milestone-based payment terms recorded in the agreement for both sides to track."
				},
				{
					"title": "Build, test, hand over, maintain",
					"body": "Design/Dev/QA deliver the agreed scope, hand over with guidance, warranty per the agreement and long-term maintenance afterwards."
				}
			],
			"faq": [
				{
					"question": "Why doesn't MER quote one cheap number right away?",
					"answer": "Because the same request, \"build me a shop website\", can mean a small store with a few dozen products or a multi-branch chain with inventory, POS and reconciliation. Quoting cheap before surveying usually means scope is silently cut, then extras or a rebuild follow. MER gives a transparent reference range per package, then surveys and agrees the Figma design to quote exactly once, with clear deliverables."
				},
				{
					"question": "Are the budget ranges on this page final prices?",
					"answer": "No. These are reference ranges consistent with MER's cost estimator, before scale, design-customization and added-feature factors. Real scope may be lower or higher; the binding quote comes only after a scope survey and agreed Figma design, with deliverables recorded in the agreement."
				},
				{
					"question": "How does milestone-based payment work?",
					"answer": "Under MER's current payment policy, payment is tied to progress and delivered results: milestones, methods and acceptance conditions for each stage are recorded in the agreement or contract, and you only pay for stages and items confirmed in that agreement. The exact split and number of milestones depend on project scale and are agreed before work starts — see the Payment & Refunds policy for details."
				},
				{
					"question": "What if I want to change or expand the scope mid-project?",
					"answer": "Changes are discussed transparently before any work: the team assesses the impact on timeline and budget, both sides agree the added items in the agreement, then implementation starts. The agreed scope stays on track; new items can join the next delivery wave so launch day is not disrupted."
				},
				{
					"question": "How are warranty and maintenance charged?",
					"answer": "Warranty covers items MER implemented within the handed-over scope; the specific term and conditions are recorded in each project's agreement, suited to that project's scale. Long-term maintenance — operations monitoring, periodic backups, platform updates, upgrade advice — is agreed separately based on your site's scale and the support level you want, rather than one flat fee for everyone."
				},
				{
					"question": "I don't have a Figma design yet and don't know which package fits. Where do I start?",
					"answer": "Use the cost estimator for an initial budget and timeline range, or message Zalo 093.878.8091 describing your needs. MER's Design/Dev/QA team will advise on the right package, modules and design direction; Figma is part of agreeing scope before the exact quote."
				},
				{
					"question": "Can we meet in person in Saigon to discuss the quote?",
					"answer": "Yes. The MER dev team leader and the MER team are in Saigon and happy to meet in person for deeper discussions on scope, budget and roadmap. Book a consultation on this website or message Zalo 093.878.8091 / Messenger to arrange a time."
				},
				{
					"question": "Will a small project be pushed into a big package?",
					"answer": "No. MER's principle is to start at today's true scale on an expandable CORE foundation: a small shop starts with Starter or a lean Business scope, then adds modules as it grows instead of rebuilding. Package suggestions come from surveying real needs, and you always see clearly what is inside and outside the scope."
				}
			],
			"copy": {
				"heroKicker": "Reference pricing",
				"heroTitle": "Investing right from the start is cheaper than rebuilding later",
				"heroLead": "MER does not compete on being the cheapest. The Leader of the MER dev team and a full Design/Dev/QA team hand-code from Figma with a clear Frontend/Backend split, no WordPress, on CORE + industry packs + add-on modules with long-term maintenance. Below are transparent reference budget ranges per package; the exact quote is set only after a scope survey and agreed Figma design.",
				"heroNote": "Every range on this page is a reference, consistent with the cost estimator, before scale/design/feature factors.",
				"heroImageAlt": "Long-term cost saving from investing in the right system from the start with MER",
				"budgetLabel": "Reference budget",
				"timeLabel": "Reference timeline",
				"weeksUnit": "weeks",
				"millionUnit": "million VND",
				"estimatorBase": "Estimator base range for",
				"forWhomLabel": "Who it fits",
				"includesLabel": "What's included",
				"excludesLabel": "Not included",
				"modulesLabel": "Suggested modules",
				"industriesLabel": "Suggested industries",
				"maintenanceLabel": "Warranty & maintenance",
				"popularBadge": "Most chosen",
				"ctaZalo": "Ask about this package on Zalo",
				"ctaForm": "Request a quote",
				"ctaCompare": "Compare this package",
				"zaloMessage": "Hi MER, I'd like a quote consultation for the {name} package (reference budget {budget}, reference timeline {weeks}). My needs: ",
				"packagesKicker": "Four packages by scale",
				"packagesTitle": "Pick today's scale, expand as you grow",
				"packagesLead": "Packages are not rigid molds: each is a starting point for the survey, with modules added or removed per real workflows. Starting lean on the CORE foundation means no rebuild as the business grows.",
				"compareKicker": "Comparison table",
				"compareTitle": "Compare the four packages side by side",
				"compareLead": "Select a package to highlight its column. \"Per agreed scope\" means the item is included when the survey shows the business needs it and both sides agree it in the agreement.",
				"compareCaption": "Comparison of Starter, Business, Platform and Enterprise ERP packages",
				"trapKicker": "The real cost of cheap in the wrong place",
				"trapTitle": "Cheap at signing, expensive in operations",
				"trapLead": "A cheap system that cannot support real operations saves nothing: it moves the cost into rebuilds, lost data, blocked growth and security risk. Investing right means paying once for a platform that serves for years.",
				"trapImageAlt": "The cost trap of choosing a cheap solution in the wrong place for your website and business system",
				"valueKicker": "Why total cost of ownership is lower",
				"valueTitle": "Hand-coded + CORE/packs/modules + Design/Dev/QA + long-term maintenance",
				"factorsKicker": "What moves the price",
				"factorsTitle": "What makes a quote go up or down?",
				"factorsUpTitle": "Factors that increase the budget",
				"factorsDownTitle": "Ways to keep the budget lean and right",
				"processKicker": "Quotation process",
				"processTitle": "From a vague need to an exact quote",
				"faqKicker": "Pricing questions",
				"faqTitle": "Questions before you decide to invest",
				"estimatorCta": "Estimate your project cost",
				"bookingCta": "Book a consultation",
				"finalTitle": "Tell MER your problem, get a package suggestion and a realistic budget range",
				"finalLead": "Message Zalo 093.878.8091 or Messenger, or meet in person in Saigon. The first consultation tells you which package you need, what to build now and what to defer — before committing to any budget.",
				"finalImageAlt": "In-person consultation in Saigon on project scope, budget and roadmap with the MER team",
				"zaloCta": "Message Zalo 093.878.8091",
				"messengerCta": "Message on Messenger",
				"homeCrumb": "Home",
				"pricingCrumb": "Pricing",
				"paymentPolicyLink": "Payment & Refunds policy",
				"warrantyPolicyLink": "Warranty & Technical Support policy"
			},
			"segments": [
				{
					"name": "Individuals & small household businesses",
					"who": "One shop, one selling point, needing a tidy online presence and a clear ordering channel.",
					"range": "From VND 3M – about VND 15M in year one",
					"marketNote": "Market floor: template landing/websites VND 1–8M one-off, subscription POS VND 170k–490k/month. MER starts at VND 3M with a lean hand-coded build; add pages/features as you grow.",
					"typical": [
						"Lean landing or brochure site, SEO-ready",
						"Product/service pages, articles, Zalo/Messenger buttons",
						"Optional add-ons: booking, basic cart, VietQR"
					],
					"cta": "Estimate for my size"
				},
				{
					"name": "Growing SME, one location",
					"who": "Businesses needing a branded website, online selling and inventory – orders – customers in one admin.",
					"range": "About VND 15–50M to build; VND 4–22M/year to run",
					"marketNote": "Market range: custom/Figma websites VND 12–30M, customised e-commerce with payments/shipping VND 15–40M. You pay for the modules you pick; removing scope lowers the price accordingly.",
					"typical": [
						"Hand-coded frontend from your Figma, VI/EN bilingual",
						"Sales, inventory, CRM, QR/wallet payments, reconciliation",
						"Add/remove: marketplace, shipping, e-invoice integrations"
					],
					"cta": "Add/remove items to see the price"
				},
				{
					"name": "Chains of 3–10 branches",
					"who": "Retail, F&B, spa or education chains losing control of stock – cash – receivables across branches.",
					"range": "About VND 50–300M for a dedicated deployment (or VND 10–40M/year on subscription platforms)",
					"marketNote": "Market range: hand-coded e-commerce integrated with CRM/ERP VND 40–100M+, small/mid ERP VND 49–149M+ in year one. MER proposes a one-branch pilot first, measured before scaling — no forced chain-wide purchase.",
					"typical": [
						"Multi-branch POS, central warehouse, transfers, stocktake",
						"Accounting, receivables, role/branch permissions",
						"Consolidated chain reporting, stock/revenue alerts"
					],
					"cta": "Book a one-branch pilot consult"
				},
				{
					"name": "Large enterprises & ERP",
					"who": "Many departments and warehouses, manufacturing/distribution, deep integration and process standardisation.",
					"range": "About VND 300M – several billion by module scope",
					"marketNote": "Market range: multi-module ERP VND 500M–6B, bespoke platforms VND 80–500M+. The real price depends on modules, integrations and data migration; MER surveys scope before any binding quote.",
					"typical": [
						"Mandatory CORE + industry pack + selectable modules",
						"Accounting, banking, marketplace and partner API integrations",
						"Long-term maintenance, support SLA by agreement"
					],
					"cta": "Discuss scope on Zalo"
				}
			],
			"segmentsCopy": {
				"kicker": "Pricing by customer segment",
				"title": "Pay for your scale — no forced packages",
				"lead": "Ranges below follow the Vietnam market in 2025–2026, low to high. They are reference estimates: add/remove pages, features, modules, integrations and maintenance in the estimator and the price changes transparently with your choices. The real price is agreed after a scope survey and Figma design.",
				"approaches": [
					{
						"title": "Saving",
						"body": "Start with the leanest build that sells/operates, defer non-essentials. Fits tight budgets or market validation first."
					},
					{
						"title": "Balanced",
						"body": "Core modules for the next 12 months, bespoke Figma UI, basic maintenance. The choice of most growing SMEs."
					},
					{
						"title": "Expansion",
						"body": "Invest ahead in multi-branch, deep integration and automation so growth never means rebuilding."
					}
				]
			}
		}
	}
};

export const SITE_COPY_PROJECTS_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"projects": [
				{
					"name": "Sencibio",
					"type": "Thương mại điện tử mỹ phẩm",
					"summary": "Cửa hàng mỹ phẩm và chăm sóc da với định hướng thiên nhiên, kèm tư vấn da cho khách hàng. Nhận diện và trải nghiệm được xây để tạo cảm giác nhẹ nhàng, đáng tin cậy.",
					"scope": [
						"Thiết kế cửa hàng mỹ phẩm chăm sóc da",
						"Nhận diện thương hiệu thiên nhiên",
						"Tư vấn da và gợi ý sản phẩm phù hợp",
						"Trải nghiệm mua sắm và nội dung chăm sóc da"
					],
					"highlights": [
						"Định hướng thiên nhiên rõ trong nhận diện",
						"Tư vấn da giúp chọn đúng sản phẩm",
						"Giao diện nhẹ nhàng, dễ tin cậy",
						"Nội dung chăm sóc da hỗ trợ quyết định mua"
					],
					"body": [
						"Mua mỹ phẩm chăm sóc da thường bắt đầu bằng băn khoăn da mình thuộc loại nào và nên dùng gì. Sencibio vì vậy đặt tư vấn da cạnh danh mục sản phẩm, để khách được gợi ý theo tình trạng da thay vì tự đoán giữa nhiều lựa chọn.",
						"Nhận diện thiên nhiên được thể hiện qua màu sắc, hình ảnh và giọng điệu nội dung nhất quán trên toàn website. Trải nghiệm mua hàng giữ nhịp nhẹ nhàng, rõ thông tin thành phần và cách dùng để khách yên tâm sử dụng lâu dài."
					]
				},
				{
					"name": "TrangSakia",
					"type": "Tái định vị & thương mại điện tử",
					"summary": "Tái định vị thương hiệu và xây dựng cửa hàng trực tuyến cho lĩnh vực nail và mi, gồm khóa học, dịch vụ và sản phẩm. Website mới hợp nhất ba mảng kinh doanh trong một trải nghiệm.",
					"scope": [
						"Tái định vị nhận diện thương hiệu",
						"Cửa hàng sản phẩm nail và mi",
						"Giới thiệu khóa học đào tạo",
						"Đặt dịch vụ làm đẹp trực tuyến"
					],
					"highlights": [
						"Ba mảng kinh doanh trong một website",
						"Nhận diện mới rõ cá tính nghề làm đẹp",
						"Khóa học và dịch vụ dễ đăng ký",
						"Sản phẩm bán kèm hệ sinh thái thương hiệu"
					],
					"body": [
						"TrangSakia hoạt động đồng thời ở đào tạo, dịch vụ và bán sản phẩm, nên website phải phục vụ học viên, khách làm đẹp và người mua đồ nghề mà không gây rối cho nhau. Cấu trúc trang tách rõ ba hành trình nhưng giữ chung một nhận diện sau tái định vị.",
						"Phần khóa học trình bày lộ trình và nội dung học để học viên cân nhắc đăng ký, trong khi dịch vụ và sản phẩm hướng tới đặt lịch, mua hàng nhanh. Nền tảng hiện đại giúp website tải nhanh và dễ mở rộng khi thêm khóa học hay dòng sản phẩm mới."
					]
				},
				{
					"name": "WifiProVN",
					"type": "Thương mại điện tử thiết bị mạng",
					"summary": "Cửa hàng hạ tầng mạng LAN, WiFi và camera tại Việt Nam: router/switch, access point, WiFi mesh gia đình, thiết bị 4G-5G, camera và giải pháp WiFi doanh nghiệp kèm thi công, bảo hành.",
					"scope": [
						"Thiết kế cửa hàng thiết bị mạng",
						"Danh mục router và access point",
						"Tư vấn giải pháp cho nhà ở và doanh nghiệp",
						"Nội dung hướng dẫn chọn thiết bị"
					],
					"highlights": [
						"Chia rõ nhu cầu nhà ở và doanh nghiệp",
						"Tư vấn giải pháp đi kèm bán thiết bị",
						"Thông số trình bày dễ hiểu cho người không chuyên",
						"Nền tảng hiện đại, tải nhanh"
					],
					"body": [
						"Khách mua thiết bị WiFi thường không chắc mình cần router mạnh hơn hay thêm access point. WifiProVN vì vậy tổ chức sản phẩm theo tình huống sử dụng — nhà ở, văn phòng, mặt bằng kinh doanh — và kèm tư vấn giải pháp thay vì chỉ liệt kê thông số khô khan.",
						"Trang sản phẩm giải thích thông số bằng ngôn ngữ dễ hiểu, giúp khách tự tin chọn thiết bị phù hợp diện tích và số người dùng. Cách tiếp cận này giảm mua sai, đồng thời xây uy tín chuyên môn cho cửa hàng."
					]
				},
				{
					"name": "MerCMS / MER Platform",
					"type": "Nền tảng CMS/ERP & thương mại điện tử",
					"summary": "Nền tảng CMS/ERP và thương mại điện tử với {{moduleCount}} module, {{routeCount}} route API, gồm quản trị, POS, bán đa kênh và thanh toán. MER xây theo công thức lõi bắt buộc cộng gói ngành và frontend riêng theo Figma, song ngữ Việt–Anh.",
					"scope": [
						"Nền tảng quản trị nội dung, sự kiện và vận hành",
						"{{moduleCount}} module nghiệp vụ và {{routeCount}} route API",
						"Admin, POS, bán đa kênh và thanh toán",
						"Lõi bắt buộc, gói ngành và frontend theo Figma"
					],
					"highlights": [
						"Một nền tảng dựng nhiều loại website khách hàng",
						"Song ngữ Việt–Anh xuyên suốt hệ thống",
						"Thêm, cập nhật, gỡ module không xây lại admin",
						"Giới thiệu công khai tại mercms.shop"
					],
					"body": [
						"MER ra đời từ nhu cầu không phải xây lại backend và trang quản trị cho mỗi dự án khách hàng. Nền tảng gồm lõi bắt buộc dùng chung, các gói ngành cho từng loại hình kinh doanh và lớp tùy biến, trong khi frontend được thiết kế riêng theo Figma của từng khách để mỗi website vẫn có cá tính riêng.",
						"Hệ thống hiện có {{moduleCount}} module và {{routeCount}} route API, bao phủ quản trị nội dung, sự kiện, bán hàng tại quầy, đa kênh và thanh toán, với giao diện song ngữ Việt–Anh. Website mercms.shop giới thiệu nền tảng, các giải pháp theo ngành và danh mục module để khách hàng tham khảo trước khi triển khai."
					]
				},
				{
					"name": "Nội thất Tâm Đan",
					"type": "Website trưng bày & bán nội thất",
					"summary": "Website cho thương hiệu đồ gỗ nội thất Việt Nam, trưng bày và bán sản phẩm kèm tư vấn thiết kế không gian sống. Nội dung hướng khách từ xem mẫu tới trao đổi phương án cho ngôi nhà của mình.",
					"scope": [
						"Thiết kế website trưng bày nội thất gỗ",
						"Danh mục sản phẩm theo không gian sống",
						"Bán hàng và tiếp nhận yêu cầu tư vấn",
						"Nội dung gợi ý bố trí không gian"
					],
					"highlights": [
						"Sản phẩm gỗ trình bày theo từng không gian",
						"Tư vấn thiết kế đi cùng bán hàng",
						"Hình ảnh ấm, gần với nhà ở Việt",
						"Dễ liên hệ trao đổi phương án riêng"
					],
					"body": [
						"Đồ gỗ nội thất là khoản mua cân nhắc kỹ, khách thường xem mẫu, hình dung trong nhà mình rồi mới liên hệ. Website vì vậy trưng bày sản phẩm theo không gian sống — phòng khách, phòng ngủ, phòng ăn — để khách ghép được tổng thể thay vì xem từng món rời rạc.",
						"Phần tư vấn thiết kế giúp khách trao đổi kích thước, chất liệu và phong cách trước khi đặt hàng. Cách kết hợp trưng bày, bán hàng và tư vấn biến website thành điểm khởi đầu của quá trình hoàn thiện ngôi nhà, không chỉ là nơi niêm yết giá."
					]
				},
				{
					"name": "BITĖ Mobile Center",
					"type": "Bán lẻ điện thoại & viễn thông",
					"summary": "Cửa hàng bán lẻ điện thoại, thiết bị, phụ kiện và dịch vụ viễn thông. Website kết hợp bán sản phẩm công nghệ với thông tin dịch vụ đi kèm.",
					"scope": [
						"Thiết kế cửa hàng điện thoại và thiết bị",
						"Danh mục phụ kiện đi kèm",
						"Giới thiệu dịch vụ viễn thông",
						"Trải nghiệm mua sắm công nghệ hiện đại"
					],
					"highlights": [
						"Điện thoại, phụ kiện và dịch vụ trong một nơi",
						"So sánh thiết bị dễ dàng",
						"Giao diện công nghệ hiện đại",
						"Mua sắm nhanh trên di động"
					],
					"body": [
						"Khách mua điện thoại thường cân nhắc cấu hình, giá và phụ kiện đi kèm cùng lúc. Website BITĖ Mobile Center trình bày thiết bị với thông số rõ ràng, gợi ý phụ kiện tương thích và thông tin dịch vụ viễn thông ngay trong hành trình mua.",
						"Việc hợp nhất bán lẻ thiết bị với dịch vụ giúp khách hoàn tất mọi nhu cầu tại một điểm đến, thay vì phải tìm nơi khác cho gói cước hay hỗ trợ sau bán. Giao diện hiện đại, tốc độ tải nhanh giữ trải nghiệm xứng với sản phẩm công nghệ được bán."
					]
				},
				{
					"name": "WECONS",
					"type": "Website tổng thầu & CMS",
					"summary": "Website cho tổng thầu thiết kế và thi công kiến trúc – nội thất, với hồ sơ dự án số, kiến thức chuyên ngành và tin tức. Hệ thống kèm tư vấn – dự toán chi phí tự động và báo giá xây dựng, nội – ngoại thất.",
					"scope": [
						"Thiết kế website tổng thầu kiến trúc – nội thất",
						"Hồ sơ dự án và kiến thức chuyên ngành",
						"Tư vấn – dự toán chi phí tự động",
						"Báo giá xây dựng và nội – ngoại thất, CMS tin tức"
					],
					"highlights": [
						"Dự toán chi phí tự động ngay trên website",
						"Báo giá xây dựng và nội – ngoại thất rõ ràng",
						"Tin tức có mục bài viết nổi bật riêng",
						"CMS giúp đội ngũ tự cập nhật nội dung"
					],
					"body": [
						"Khách hàng xây dựng luôn hỏi chi phí trước tiên, nên WECONS đưa công cụ tư vấn – dự toán tự động và báo giá xây dựng, nội – ngoại thất lên website để khách có con số tham khảo ngay từ đầu. Hồ sơ dự án số và kiến thức chuyên ngành củng cố niềm tin trước khi khách liên hệ tư vấn trực tiếp.",
						"Phần tin tức với mục bài viết nổi bật giúp nội dung quan trọng không bị chìm trong danh sách chung, còn CMS cho phép đội ngũ tự đăng bài, cập nhật dự án và điều chỉnh thông tin báo giá. Toàn bộ hệ thống biến website thành kênh tư vấn và tiếp nhận yêu cầu hoạt động liên tục cho tổng thầu."
					]
				},
				{
					"name": "Picaverse",
					"type": "Ứng dụng mạng xã hội K-POP",
					"summary": "Nền tảng mạng xã hội dành cho cộng đồng K-POP, nơi người hâm mộ đăng video cover, tương tác và tham gia các cơ hội audition, đào tạo vocal và dance.",
					"scope": [
						"Đăng video cover dance, vocal và rap",
						"Audition toàn cầu với các công ty giải trí Hàn Quốc",
						"Like, bình luận và nhắn tin trong cộng đồng",
						"Nội dung đào tạo vocal và dance"
					],
					"highlights": [
						"Không gian thể hiện tài năng dành riêng cho người hâm mộ K-POP",
						"Kết nối nội dung cover với cơ hội audition",
						"Tương tác xã hội quanh từng video và nghệ sĩ yêu thích",
						"Hỗ trợ hành trình luyện tập vocal và dance"
					],
					"body": [
						"Picaverse được phát triển như một mạng xã hội chuyên biệt cho K-POP, thay vì một nền tảng video chung chung. Người dùng có thể đăng các màn cover dance, vocal hoặc rap, theo dõi phản hồi từ cộng đồng qua lượt thích và bình luận, đồng thời nhắn tin để kết nối với những người có cùng sở thích.",
						"Bên cạnh giải trí, ứng dụng hướng tới việc mở thêm cơ hội cho tài năng trẻ thông qua các chương trình audition toàn cầu với công ty giải trí Hàn Quốc và nội dung đào tạo vocal, dance. Cách kết hợp này giúp trải nghiệm vừa mang tính cộng đồng, vừa có định hướng phát triển kỹ năng rõ ràng."
					]
				},
				{
					"name": "Baive",
					"type": "Ứng dụng khám phá quán bar",
					"summary": "Mạng xã hội cho người đam mê quán bar, giúp tìm quán quanh bạn, xem review và ảnh thời gian thực, đồng thời cập nhật sự kiện và ưu đãi.",
					"scope": [
						"Tìm quán bar quanh vị trí của người dùng",
						"Review và ảnh cập nhật theo thời gian thực",
						"Thông tin sự kiện tại các quán",
						"Ưu đãi dành cho khách hàng"
					],
					"highlights": [
						"Khám phá địa điểm dựa trên bối cảnh xung quanh người dùng",
						"Nội dung thực tế giúp cảm nhận không khí quán trước khi đến",
						"Sự kiện và ưu đãi được gom về một nơi",
						"Trải nghiệm mang tính cộng đồng cho người yêu nightlife"
					],
					"body": [
						"Baive được phát triển cho những người thường xuyên tìm kiếm quán bar và trải nghiệm nightlife. Thay vì chỉ hiển thị danh sách địa điểm tĩnh, ứng dụng chú trọng review, hình ảnh thời gian thực và thông tin đang diễn ra tại quán để người dùng dễ hình dung không khí thực tế.",
						"Các sự kiện và ưu đãi được đưa vào cùng một luồng khám phá, giúp người dùng quyết định đi đâu, khi nào và với chương trình nào phù hợp. Đây là hướng tiếp cận kết hợp tìm kiếm địa điểm với mạng xã hội, tạo thêm lý do để quay lại ứng dụng thường xuyên."
					]
				},
				{
					"name": "Baive Management",
					"type": "Ứng dụng quản lý quán bar",
					"summary": "Ứng dụng quản lý dành cho quán bar, hỗ trợ theo dõi tồn kho, đặt chỗ, phân tích doanh số và giám sát vận hành theo thời gian thực.",
					"scope": [
						"Quản lý tồn kho của quán",
						"Quản lý đặt chỗ",
						"Phân tích doanh số",
						"Giám sát vận hành theo thời gian thực"
					],
					"highlights": [
						"Bổ trợ cho trải nghiệm khách hàng trên Baive",
						"Dữ liệu vận hành tập trung cho đội ngũ quản lý",
						"Theo dõi tình hình quán ngay cả khi không có mặt tại chỗ",
						"Hỗ trợ ra quyết định từ số liệu doanh số"
					],
					"body": [
						"Baive Management là ứng dụng phía vận hành đi cùng Baive, được phát triển để chủ quán và đội ngũ quản lý nắm bắt tình hình kinh doanh ngay trên điện thoại. Tồn kho, đặt chỗ và doanh số được đưa về một giao diện thống nhất thay vì theo dõi rời rạc.",
						"Khả năng giám sát theo thời gian thực giúp phát hiện sớm các vấn đề trong ca vận hành và điều chỉnh kịp thời. Khi kết hợp với ứng dụng dành cho khách, hệ thống tạo thành một vòng khép kín từ khám phá, đặt chỗ đến quản trị tại quán."
					]
				},
				{
					"name": "Dispatch KPOP Wallpaper & News",
					"type": "Ứng dụng hình nền và tin tức K-POP",
					"summary": "Ứng dụng Android về ảnh, video và tin tức sao K-POP, với photocard làm hình nền, snap video ngắn và card news chất lượng HD.",
					"scope": [
						"Ảnh và video của các sao K-POP",
						"Photocard dùng làm hình nền điện thoại",
						"Snap video ngắn",
						"Tin tức dạng card news HD"
					],
					"highlights": [
						"Nội dung hình ảnh là trung tâm trải nghiệm",
						"Hình nền photocard phục vụ nhu cầu sưu tầm của fan",
						"Video ngắn phù hợp thói quen xem nhanh trên di động",
						"Tin tức trình bày dạng thẻ dễ lướt và dễ đọc"
					],
					"body": [
						"Dispatch KPOP Wallpaper & News được phát triển cho người hâm mộ muốn cập nhật hình ảnh và tin tức về thần tượng ngay trên điện thoại Android. Ứng dụng tập trung vào ảnh, video và photocard có thể dùng làm hình nền, đáp ứng thói quen cá nhân hoá thiết bị của fan K-POP.",
						"Phần snap video ngắn và card news HD giúp việc theo dõi tin tức trở nên nhanh, trực quan và phù hợp với màn hình di động. Thay vì bài viết dài, nội dung được đóng gói thành các thẻ hình ảnh dễ lướt, giữ đúng tinh thần giải trí của sản phẩm."
					]
				},
				{
					"name": "Ogori - Traceability",
					"type": "Ứng dụng truy xuất nguồn gốc",
					"summary": "Ứng dụng truy xuất nguồn gốc nông, lâm và thuỷ sản bằng blockchain, kết hợp nhật ký sản xuất và quét mã QR để xem thông tin nguồn gốc sản phẩm.",
					"scope": [
						"Truy xuất nguồn gốc bằng blockchain",
						"Nhật ký sản xuất cho nông, lâm và thuỷ sản",
						"Quét mã QR xem nguồn gốc sản phẩm",
						"Thông tin hành trình sản phẩm minh bạch"
					],
					"highlights": [
						"Minh bạch nguồn gốc từ khâu sản xuất đến người tiêu dùng",
						"Nhật ký sản xuất được ghi nhận có hệ thống",
						"QR giúp tra cứu nhanh ngay tại điểm bán",
						"Phù hợp nhiều nhóm ngành nông, lâm và thuỷ sản"
					],
					"body": [
						"Ogori - Traceability được phát triển để giải quyết bài toán niềm tin vào nguồn gốc thực phẩm và sản phẩm nông, lâm, thuỷ sản. Quá trình sản xuất được ghi vào nhật ký và liên kết với công nghệ blockchain, tạo nền tảng dữ liệu khó thay đổi cho việc truy xuất.",
						"Người tiêu dùng chỉ cần quét mã QR để xem thông tin nguồn gốc và hành trình của sản phẩm. Cách tiếp cận này giúp nhà sản xuất chứng minh chất lượng, đồng thời giúp đơn vị phân phối và bán lẻ có thêm căn cứ để xây dựng uy tín với khách hàng."
					]
				},
				{
					"name": "Bukkii - Happy Booking!",
					"type": "Ứng dụng đặt lịch salon và spa",
					"summary": "Phần mềm salon và spa trên nền tảng đám mây với đặt lịch trực tuyến tích hợp website, nhiều lịch làm việc, quản lý khách hàng, tự check-in và phân quyền nhân viên.",
					"scope": [
						"Đặt lịch trực tuyến tích hợp website",
						"Quản lý nhiều lịch làm việc",
						"Quản lý thông tin khách hàng",
						"Tự check-in và phân quyền nhân viên"
					],
					"highlights": [
						"Khách đặt lịch ngay từ website của salon hoặc spa",
						"Lịch làm việc rõ ràng cho từng nhân viên và dịch vụ",
						"Giảm thao tác thủ công tại quầy lễ tân",
						"Phân quyền giúp vận hành an toàn theo vai trò"
					],
					"body": [
						"Bukkii - Happy Booking! được phát triển như một phần mềm đám mây cho salon và spa, nơi việc đặt lịch là trung tâm vận hành hằng ngày. Khách hàng có thể đặt lịch trực tuyến thông qua website tích hợp, trong khi đội ngũ quản lý theo dõi nhiều lịch làm việc cùng lúc.",
						"Ứng dụng kết hợp quản lý khách hàng, tự check-in và phân quyền nhân viên để giảm tải cho lễ tân và hạn chế sai sót khi đông khách. Nhờ chạy trên nền tảng đám mây, dữ liệu lịch hẹn và khách hàng được cập nhật đồng bộ cho toàn bộ đội ngũ."
					]
				},
				{
					"name": "Bookas - Sách nói & Truyện",
					"type": "Ứng dụng sách nói và ebook",
					"summary": "Ứng dụng sách nói và ebook tiếng Việt với hơn 1.000 đầu sách, nghe tiếp đúng chỗ đang dừng, nghe ngoại tuyến, hỗ trợ CarPlay và Android Auto cùng câu lạc bộ đọc và gói VIP.",
					"scope": [
						"Thư viện sách nói và ebook tiếng Việt hơn 1.000 đầu sách",
						"Nghe tiếp đúng vị trí đã dừng và nghe ngoại tuyến",
						"Hỗ trợ CarPlay và Android Auto",
						"Câu lạc bộ đọc và gói VIP"
					],
					"highlights": [
						"Trải nghiệm nghe liền mạch giữa các phiên và thiết bị",
						"Nghe ngoại tuyến khi di chuyển hoặc mất kết nối",
						"An toàn và tiện lợi khi nghe trên ô tô",
						"Cộng đồng đọc sách qua các câu lạc bộ"
					],
					"body": [
						"Bookas - Sách nói & Truyện, tiền thân là Trạm Đọc, được phát triển cho độc giả Việt yêu thích sách nói và ebook. Thư viện hơn 1.000 đầu sách tiếng Việt được tổ chức để dễ khám phá, còn tính năng nghe tiếp đúng chỗ giúp người dùng không bị mất mạch nội dung giữa các lần nghe.",
						"Ứng dụng hỗ trợ nghe ngoại tuyến, CarPlay và Android Auto để việc đọc sách theo người dùng trong nhiều bối cảnh, từ di chuyển hằng ngày đến những chuyến đi dài. Câu lạc bộ đọc và gói VIP bổ sung thêm yếu tố cộng đồng và quyền lợi cho độc giả thường xuyên."
					]
				},
				{
					"name": "Doholic",
					"type": "Website thương hiệu và thương mại điện tử",
					"summary": "Website thương hiệu kết hợp thương mại điện tử cho Doholic, giới thiệu sản phẩm và hỗ trợ khách hàng tìm hiểu, lựa chọn trực tuyến.",
					"scope": [
						"Giới thiệu thương hiệu và sản phẩm",
						"Trình bày danh mục sản phẩm trực tuyến",
						"Hỗ trợ khách hàng tìm hiểu trước khi mua",
						"Tối ưu nội dung cho tìm kiếm"
					],
					"highlights": [
						"Hình ảnh thương hiệu nhất quán trên môi trường số",
						"Sản phẩm được trình bày rõ ràng, dễ theo dõi",
						"Trải nghiệm duyệt web thuận tiện trên nhiều thiết bị",
						"Nền tảng nội dung hỗ trợ tăng trưởng kênh trực tuyến"
					],
					"body": [
						"Website Doholic được phát triển như kênh hiện diện trực tuyến chính thức của thương hiệu, kết hợp giới thiệu sản phẩm với định hướng thương mại điện tử. Nội dung được sắp xếp để khách hàng dễ nắm bắt thông tin và tiếp tục hành trình mua sắm trực tuyến.",
						"Bên cạnh phần trình bày, website được chú trọng tối ưu cho tìm kiếm nhằm giúp thương hiệu tiếp cận khách hàng mới qua các truy vấn liên quan. Đây là nền tảng để Doholic duy trì hình ảnh nhất quán và phát triển kênh bán hàng số theo thời gian."
					]
				},
				{
					"name": "Totliving",
					"type": "Website thương hiệu và thương mại điện tử",
					"summary": "Website thương hiệu kết hợp thương mại điện tử cho Totliving, giới thiệu sản phẩm và hỗ trợ khách hàng tìm hiểu, lựa chọn trực tuyến.",
					"scope": [
						"Giới thiệu thương hiệu và sản phẩm",
						"Trình bày danh mục sản phẩm trực tuyến",
						"Hỗ trợ khách hàng tìm hiểu trước khi mua",
						"Tối ưu nội dung cho tìm kiếm"
					],
					"highlights": [
						"Hình ảnh thương hiệu nhất quán trên môi trường số",
						"Sản phẩm được trình bày rõ ràng, dễ theo dõi",
						"Trải nghiệm duyệt web thuận tiện trên nhiều thiết bị",
						"Nền tảng nội dung hỗ trợ tăng trưởng kênh trực tuyến"
					],
					"body": [
						"Website Totliving được phát triển như kênh hiện diện trực tuyến chính thức của thương hiệu, kết hợp giới thiệu sản phẩm với định hướng thương mại điện tử. Nội dung được sắp xếp để khách hàng dễ nắm bắt thông tin và tiếp tục hành trình mua sắm trực tuyến.",
						"Bên cạnh phần trình bày, website được chú trọng tối ưu cho tìm kiếm nhằm giúp thương hiệu tiếp cận khách hàng mới qua các truy vấn liên quan. Đây là nền tảng để Totliving duy trì hình ảnh nhất quán và phát triển kênh bán hàng số theo thời gian."
					]
				},
				{
					"name": "Dashboard / Admin xanh lá",
					"type": "Thiết kế Figma — dashboard & admin",
					"summary": "Hệ màn hình dashboard/admin tông xanh lá với nhiều khung đăng nhập, bảng dữ liệu, biểu đồ và màn hình quản trị nối tiếp nhau thành một hệ quản trị thống nhất.",
					"scope": [
						"Nhiều màn hình quản trị trên một hệ thống thị giác",
						"Bảng dữ liệu, biểu đồ và trạng thái hệ thống",
						"Luồng đăng nhập và khu vực làm việc nội bộ",
						"Bố cục nhất quán để dev dựng admin nhanh"
					],
					"highlights": [
						"Nhiều màn hình quản trị trên một hệ thống thị giác",
						"Bảng dữ liệu, biểu đồ và trạng thái hệ thống",
						"Luồng đăng nhập và khu vực làm việc nội bộ"
					],
					"body": [
						"Hệ màn hình dashboard/admin tông xanh lá với nhiều khung đăng nhập, bảng dữ liệu, biểu đồ và màn hình quản trị nối tiếp nhau thành một hệ quản trị thống nhất. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				},
				{
					"name": "Landing du lịch biển",
					"type": "Thiết kế Figma — landing page",
					"summary": "Landing page du lịch biển dạng trang dài, hình ảnh điểm đến chiếm ưu thế, các khối giới thiệu, bản đồ và nội dung trải nghiệm xếp dọc theo hành trình đọc.",
					"scope": [
						"Trang dài giàu hình ảnh điểm đến",
						"Khối giới thiệu, bản đồ và trải nghiệm",
						"Nhịp nội dung dẫn tới liên hệ/đặt chỗ",
						"Thiết kế ưu tiên cảm xúc và hình ảnh"
					],
					"highlights": [
						"Trang dài giàu hình ảnh điểm đến",
						"Khối giới thiệu, bản đồ và trải nghiệm",
						"Nhịp nội dung dẫn tới liên hệ/đặt chỗ"
					],
					"body": [
						"Landing page du lịch biển dạng trang dài, hình ảnh điểm đến chiếm ưu thế, các khối giới thiệu, bản đồ và nội dung trải nghiệm xếp dọc theo hành trình đọc. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				},
				{
					"name": "9inn Homestay",
					"type": "Thiết kế Figma — website homestay",
					"summary": "Website homestay 9inn tông cam và xanh đậm, đầy đủ bản desktop và mobile: trang chủ, giới thiệu, danh sách phòng, chi tiết phòng, gallery, bài viết và liên hệ.",
					"scope": [
						"Desktop và mobile thiết kế riêng từng trang",
						"Danh sách phòng và chi tiết phòng rõ giá/ảnh",
						"Gallery và bài viết kể câu chuyện không gian",
						"Form liên hệ/đặt phòng ở cuối hành trình"
					],
					"highlights": [
						"Desktop và mobile thiết kế riêng từng trang",
						"Danh sách phòng và chi tiết phòng rõ giá/ảnh",
						"Gallery và bài viết kể câu chuyện không gian"
					],
					"body": [
						"Website homestay 9inn tông cam và xanh đậm, đầy đủ bản desktop và mobile: trang chủ, giới thiệu, danh sách phòng, chi tiết phòng, gallery, bài viết và liên hệ. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				},
				{
					"name": "Venusgiti Resort",
					"type": "Thiết kế Figma — website resort",
					"summary": "Website khu nghỉ dưỡng Venusgiti nhiều trang, hình ảnh không gian và phòng nghỉ lớn, các khối tiện ích, ẩm thực và trải nghiệm được trình bày như một cuốn tạp chí du lịch.",
					"scope": [
						"Nhiều trang cho resort/khu nghỉ dưỡng",
						"Hình không gian, phòng và ẩm thực nổi bật",
						"Khối tiện ích và trải nghiệm rõ ràng",
						"Phong cách trình bày giàu cảm xúc"
					],
					"highlights": [
						"Nhiều trang cho resort/khu nghỉ dưỡng",
						"Hình không gian, phòng và ẩm thực nổi bật",
						"Khối tiện ích và trải nghiệm rõ ràng"
					],
					"body": [
						"Website khu nghỉ dưỡng Venusgiti nhiều trang, hình ảnh không gian và phòng nghỉ lớn, các khối tiện ích, ẩm thực và trải nghiệm được trình bày như một cuốn tạp chí du lịch. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				},
				{
					"name": "Website nội thất / kiến trúc tông đen",
					"type": "Thiết kế Figma — website nội thất",
					"summary": "Website nội thất/kiến trúc tông đen gồm home, giới thiệu, thiết kế, dự án, tin tức, bài viết, liên hệ và dịch vụ — hình công trình là nhân vật chính trên nền tối sang trọng.",
					"scope": [
						"Tám nhóm trang: home tới dịch vụ",
						"Gallery dự án và bài viết chuyên ngành",
						"Nền đen làm nổi bật hình công trình",
						"Cấu trúc nội dung cho SEO và tư vấn"
					],
					"highlights": [
						"Tám nhóm trang: home tới dịch vụ",
						"Gallery dự án và bài viết chuyên ngành",
						"Nền đen làm nổi bật hình công trình"
					],
					"body": [
						"Website nội thất/kiến trúc tông đen gồm home, giới thiệu, thiết kế, dự án, tin tức, bài viết, liên hệ và dịch vụ — hình công trình là nhân vật chính trên nền tối sang trọng. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				},
				{
					"name": "DLV App",
					"type": "Thiết kế Figma — app mobile",
					"summary": "Bộ màn hình app mobile DLV tông xanh dương: nhiều khung điện thoại thể hiện các luồng chính của ứng dụng thành một trải nghiệm thống nhất.",
					"scope": [
						"Hệ màn hình app đầy đủ",
						"Luồng sử dụng rõ ràng từng bước",
						"Tông xanh dương nhất quán",
						"Sẵn sàng bàn giao cho dev mobile"
					],
					"highlights": [
						"Hệ màn hình app đầy đủ",
						"Luồng sử dụng rõ ràng từng bước",
						"Tông xanh dương nhất quán"
					],
					"body": [
						"Bộ màn hình app mobile DLV tông xanh dương: nhiều khung điện thoại thể hiện các luồng chính của ứng dụng thành một trải nghiệm thống nhất. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				},
				{
					"name": "Website hải sản tông đen",
					"type": "Thiết kế Figma — website thực phẩm",
					"summary": "Website hải sản tông đen gồm home, giới thiệu, sản phẩm, bài viết và liên hệ; hình món ăn và nguyên liệu tươi được đặt trên nền tối để tăng cảm giác cao cấp.",
					"scope": [
						"Home, giới thiệu, sản phẩm, bài viết, liên hệ",
						"Hình món ăn là điểm nhấn thị giác",
						"Danh mục sản phẩm rõ ràng",
						"Nền tối tôn nguyên liệu tươi"
					],
					"highlights": [
						"Home, giới thiệu, sản phẩm, bài viết, liên hệ",
						"Hình món ăn là điểm nhấn thị giác",
						"Danh mục sản phẩm rõ ràng"
					],
					"body": [
						"Website hải sản tông đen gồm home, giới thiệu, sản phẩm, bài viết và liên hệ; hình món ăn và nguyên liệu tươi được đặt trên nền tối để tăng cảm giác cao cấp. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				},
				{
					"name": "Thành Hưng",
					"type": "Thiết kế Figma — website doanh nghiệp",
					"summary": "Website Thành Hưng tông đỏ nhiều trang, hệ nội dung dài với hình ảnh hoạt động, khối giới thiệu và thông tin dịch vụ được tổ chức thành hệ trang nối tiếp.",
					"scope": [
						"Nhiều trang tông đỏ nhận diện mạnh",
						"Nội dung dài có cấu trúc rõ",
						"Hình hoạt động và khối dịch vụ",
						"Cấu trúc sẵn sàng dựng frontend"
					],
					"highlights": [
						"Nhiều trang tông đỏ nhận diện mạnh",
						"Nội dung dài có cấu trúc rõ",
						"Hình hoạt động và khối dịch vụ"
					],
					"body": [
						"Website Thành Hưng tông đỏ nhiều trang, hệ nội dung dài với hình ảnh hoạt động, khối giới thiệu và thông tin dịch vụ được tổ chức thành hệ trang nối tiếp. Quy trình MER tổ chức rõ hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được thống nhất với khách để frontend dựng đúng, ít sửa vòng. Hình minh họa trên trang này được sáng tạo riêng để bảo vệ bản thiết kế của khách hàng.",
						"Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trước khi dựng, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."
					]
				}
			]
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"projects": [
				{
					"name": "Sencibio",
					"type": "Beauty e-commerce",
					"summary": "A cosmetics and skincare store with a natural orientation, including skin consultation for customers. Identity and experience are built to feel gentle and trustworthy.",
					"scope": [
						"Skincare store design",
						"Natural brand identity",
						"Skin consultation and suitable product guidance",
						"Shopping experience and skincare content"
					],
					"highlights": [
						"Clear natural orientation in the identity",
						"Skin consultation for choosing the right products",
						"A gentle, trustworthy interface",
						"Skincare content supporting purchase decisions"
					],
					"body": [
						"Buying skincare usually starts with uncertainty about skin type and what to use. Sencibio therefore places skin consultation beside the catalogue, so customers get guidance based on their skin condition instead of guessing among many options.",
						"The natural identity is expressed through consistent colour, imagery and tone across the site. The shopping experience stays calm, with clear ingredient and usage information so customers feel confident using products long term."
					]
				},
				{
					"name": "TrangSakia",
					"type": "Rebranding & e-commerce",
					"summary": "Brand repositioning and an online store for the nail and lash field, covering courses, services and products. The new website unifies three business lines in one experience.",
					"scope": [
						"Brand identity repositioning",
						"Nail and lash product store",
						"Training course presentation",
						"Online beauty service booking"
					],
					"highlights": [
						"Three business lines in one website",
						"New identity with clear beauty-industry character",
						"Easy course and service registration",
						"Products sold within the brand ecosystem"
					],
					"body": [
						"TrangSakia operates in training, services and product sales at once, so the website must serve students, beauty clients and supply buyers without confusing them. Page structure separates the three journeys while keeping one identity after the rebrand.",
						"Course pages present curriculum and learning paths for enrolment decisions, while services and products focus on quick booking and buying. A modern platform keeps the site fast and easy to extend with new courses or product lines."
					]
				},
				{
					"name": "WifiProVN",
					"type": "Network equipment e-commerce",
					"summary": "A LAN, WiFi and camera infrastructure store in Vietnam: routers/switches, access points, home mesh WiFi, 4G-5G devices, cameras and business WiFi solutions with installation and warranty.",
					"scope": [
						"Network equipment store design",
						"Router and access point catalogue",
						"Solution advice for homes and businesses",
						"Equipment selection guidance content"
					],
					"highlights": [
						"Clear split between home and business needs",
						"Solution advice alongside equipment sales",
						"Specifications explained for non-specialists",
						"A modern, fast-loading platform"
					],
					"body": [
						"WiFi equipment buyers are often unsure whether they need a stronger router or additional access points. WifiProVN therefore organises products by use scenario — homes, offices, business premises — with solution advice instead of dry specification lists alone.",
						"Product pages explain specifications in plain language, helping customers choose equipment suited to their area and user count. This reduces wrong purchases while building the store's professional credibility."
					]
				},
				{
					"name": "MerCMS / MER Platform",
					"type": "CMS/ERP & e-commerce platform",
					"summary": "A CMS/ERP and e-commerce platform with {{moduleCount}} modules and {{routeCount}} API routes, covering administration, POS, multi-channel sales and payments. MER is built as a mandatory core plus industry packs and a bespoke Figma frontend, in Vietnamese and English.",
					"scope": [
						"Content, event and operations administration platform",
						"73 business modules and {{routeCount}} API routes",
						"Admin, POS, multi-channel sales and payments",
						"Mandatory core, industry packs and Figma-based frontend"
					],
					"highlights": [
						"One platform for building many kinds of client websites",
						"Vietnamese–English bilingual throughout the system",
						"Add, update or remove modules without rebuilding admin",
						"Publicly presented at mercms.shop"
					],
					"body": [
						"MER grew out of the need to stop rebuilding the backend and admin for every client project. The platform combines a shared mandatory core, industry packs for each business type and a customisation layer, while the frontend is designed per client in Figma so every website keeps its own character.",
						"The system currently has {{moduleCount}} modules and {{routeCount}} API routes covering content and event administration, point of sale, multi-channel selling and payments, with a Vietnamese–English bilingual interface. The mercms.shop website presents the platform, industry solutions and module catalogue for customers to explore before deployment."
					]
				},
				{
					"name": "Noi That Tam Dan",
					"type": "Furniture showcase & store",
					"summary": "A website for a Vietnamese wooden furniture brand, showcasing and selling products with living-space design advice. Content guides customers from browsing pieces to discussing a plan for their home.",
					"scope": [
						"Wooden furniture showcase website design",
						"Product catalogue by living space",
						"Sales and consultation request handling",
						"Space arrangement inspiration content"
					],
					"highlights": [
						"Wooden products presented by room",
						"Design advice alongside sales",
						"Warm imagery close to Vietnamese homes",
						"Easy contact for bespoke discussions"
					],
					"body": [
						"Wooden furniture is a considered purchase: customers browse pieces, picture them at home, then make contact. The website therefore showcases products by living space — living room, bedroom, dining room — so shoppers compose a whole rather than viewing isolated items.",
						"Design consultation lets customers discuss dimensions, materials and style before ordering. Combining showcase, sales and advice turns the website into the starting point for completing a home, not merely a price list."
					]
				},
				{
					"name": "BITĖ Mobile Center",
					"type": "Mobile retail & telecom",
					"summary": "A retail store for phones, devices, accessories and telecom services. The website combines technology product sales with accompanying service information.",
					"scope": [
						"Phone and device store design",
						"Companion accessories catalogue",
						"Telecom service presentation",
						"Modern technology shopping experience"
					],
					"highlights": [
						"Phones, accessories and services in one place",
						"Easy device comparison",
						"Modern technology interface",
						"Fast mobile shopping"
					],
					"body": [
						"Phone buyers weigh specifications, price and accessories at the same time. The BITĖ Mobile Center website presents devices with clear specifications, compatible accessory suggestions and telecom service information within the buying journey.",
						"Unifying device retail with services lets customers complete every need at one destination instead of looking elsewhere for plans or after-sales support. A modern, fast interface keeps the experience worthy of the technology products on sale."
					]
				},
				{
					"name": "WECONS",
					"type": "General contractor website & CMS",
					"summary": "A website for an architecture and interior design-and-build general contractor, with a digital project portfolio, industry knowledge and news. The system includes automated cost estimation advice and construction and interior–exterior quotations.",
					"scope": [
						"Architecture and interior contractor website design",
						"Project portfolio and industry knowledge",
						"Automated cost estimation advice",
						"Construction and interior–exterior quotations, news CMS"
					],
					"highlights": [
						"Automated cost estimation right on the website",
						"Clear construction and interior–exterior quotations",
						"News with a dedicated featured articles section",
						"CMS for the team to update content themselves"
					],
					"body": [
						"Construction clients always ask about cost first, so WECONS puts automated estimation advice and construction and interior–exterior quotations on the website, giving visitors reference figures from the start. The digital portfolio and industry knowledge build confidence before clients request direct consultation.",
						"News with a featured articles section keeps important content from sinking in the general list, while the CMS lets the team publish articles, update projects and adjust quotation information themselves. Together the system turns the website into an always-on consultation and enquiry channel for the contractor."
					]
				},
				{
					"name": "Picaverse",
					"type": "K-POP social app",
					"summary": "A social platform for the K-POP community where fans share cover videos, interact with one another, and explore audition and vocal and dance training opportunities.",
					"scope": [
						"Dance, vocal, and rap cover videos",
						"Global auditions with Korean entertainment companies",
						"Likes, comments, and messaging within the community",
						"Vocal and dance training content"
					],
					"highlights": [
						"A dedicated space for K-POP fans to showcase their talent",
						"Cover content connected with audition opportunities",
						"Social interaction around videos and favourite artists",
						"Support for vocal and dance practice journeys"
					],
					"body": [
						"Picaverse was developed as a social network dedicated to K-POP rather than a general-purpose video platform. Users can post dance, vocal, or rap covers, follow community feedback through likes and comments, and message people who share their interests.",
						"Beyond entertainment, the app aims to open up opportunities for young talent through global auditions with Korean entertainment companies and vocal and dance training content. This combination gives the experience both a strong community feel and a clear path for skill development."
					]
				},
				{
					"name": "Baive",
					"type": "Bar discovery app",
					"summary": "A social app for bar enthusiasts to find venues nearby, browse real-time reviews and photos, and keep up with events and offers.",
					"scope": [
						"Find bars around the user's location",
						"Real-time reviews and photos",
						"Event information from venues",
						"Offers for customers"
					],
					"highlights": [
						"Venue discovery based on what is around the user",
						"Real content that conveys a venue's atmosphere before visiting",
						"Events and offers gathered in one place",
						"A community experience for nightlife lovers"
					],
					"body": [
						"Baive was developed for people who regularly look for bars and nightlife experiences. Instead of showing only a static list of venues, the app emphasises reviews, real-time photos, and what is happening at a venue so users can get a sense of the actual atmosphere.",
						"Events and offers are brought into the same discovery flow, helping users decide where to go, when, and which programme suits them. This approach combines venue search with social features, giving users more reasons to return to the app regularly."
					]
				},
				{
					"name": "Baive Management",
					"type": "Bar management app",
					"summary": "A management app for bars, supporting inventory tracking, reservations, sales analysis, and real-time operations monitoring.",
					"scope": [
						"Venue inventory management",
						"Reservation management",
						"Sales analysis",
						"Real-time operations monitoring"
					],
					"highlights": [
						"Complements the customer experience on Baive",
						"Centralised operations data for the management team",
						"Monitor the venue even when not on site",
						"Decision support based on sales figures"
					],
					"body": [
						"Baive Management is the operations companion to Baive, developed so owners and managers can follow business performance right from their phones. Inventory, reservations, and sales are brought into a single interface instead of being tracked separately.",
						"Real-time monitoring helps surface issues during a shift early so they can be addressed in time. Combined with the customer-facing app, the system forms a closed loop from discovery and booking to in-venue management."
					]
				},
				{
					"name": "Dispatch KPOP Wallpaper & News",
					"type": "K-POP wallpaper and news app",
					"summary": "An Android app for K-POP star photos, videos, and news, featuring photocard wallpapers, short snap videos, and HD card news.",
					"scope": [
						"Photos and videos of K-POP stars",
						"Photocards for use as phone wallpapers",
						"Short snap videos",
						"HD card-style news"
					],
					"highlights": [
						"Visual content at the centre of the experience",
						"Photocard wallpapers for fans who love collecting",
						"Short videos suited to quick mobile viewing",
						"News presented as cards that are easy to swipe and read"
					],
					"body": [
						"Dispatch KPOP Wallpaper & News was developed for fans who want to keep up with photos and news about their idols right on their Android phones. The app focuses on photos, videos, and photocards that can be used as wallpapers, matching K-POP fans' habit of personalising their devices.",
						"Short snap videos and HD card news make following the news fast, visual, and well suited to mobile screens. Instead of long articles, content is packaged into image cards that are easy to swipe through, keeping the product's entertainment spirit."
					]
				},
				{
					"name": "Ogori - Traceability",
					"type": "Traceability app",
					"summary": "A blockchain-based traceability app for agricultural, forestry, and seafood products, combining production logs with QR scanning to view product origin information.",
					"scope": [
						"Blockchain-based origin traceability",
						"Production logs for agricultural, forestry, and seafood products",
						"QR code scanning to view product origin",
						"Transparent product journey information"
					],
					"highlights": [
						"Origin transparency from production to the consumer",
						"Systematically recorded production logs",
						"QR codes enable quick lookup at the point of sale",
						"Suitable for agricultural, forestry, and seafood sectors"
					],
					"body": [
						"Ogori - Traceability was developed to address trust in the origin of food and agricultural, forestry, and seafood products. The production process is recorded in logs and linked with blockchain technology, creating a tamper-resistant data foundation for traceability.",
						"Consumers simply scan a QR code to view a product's origin and journey. This approach helps producers demonstrate quality while giving distributors and retailers further grounds to build credibility with customers."
					]
				},
				{
					"name": "Bukkii - Happy Booking!",
					"type": "Salon and spa booking app",
					"summary": "Cloud-based salon and spa software with online booking integrated into websites, multiple calendars, customer management, self check-in, and staff permissions.",
					"scope": [
						"Online booking integrated with websites",
						"Multiple work calendar management",
						"Customer information management",
						"Self check-in and staff permissions"
					],
					"highlights": [
						"Customers book directly from the salon or spa website",
						"Clear schedules for each staff member and service",
						"Less manual work at the front desk",
						"Role-based permissions for safer operations"
					],
					"body": [
						"Bukkii - Happy Booking! was developed as cloud software for salons and spas, where appointment booking is at the centre of daily operations. Customers can book online through an integrated website, while managers oversee multiple work calendars at once.",
						"The app combines customer management, self check-in, and staff permissions to ease the load on reception and reduce errors during busy periods. Running in the cloud keeps appointment and customer data in sync for the whole team."
					]
				},
				{
					"name": "Bookas - Sách nói & Truyện",
					"type": "Audiobook and ebook app",
					"summary": "A Vietnamese audiobook and ebook app with more than 1,000 titles, resume-where-you-left-off playback, offline listening, CarPlay and Android Auto support, reading clubs, and a VIP plan.",
					"scope": [
						"A Vietnamese audiobook and ebook library of more than 1,000 titles",
						"Resume playback where you stopped and listen offline",
						"CarPlay and Android Auto support",
						"Reading clubs and a VIP plan"
					],
					"highlights": [
						"A seamless listening experience across sessions and devices",
						"Offline listening while travelling or without a connection",
						"Safe and convenient listening in the car",
						"A reading community through clubs"
					],
					"body": [
						"Bookas - Sách nói & Truyện, formerly Trạm Đọc, was developed for Vietnamese readers who enjoy audiobooks and ebooks. Its library of more than 1,000 Vietnamese titles is organised for easy discovery, and resume playback means listeners never lose their place between sessions.",
						"Offline listening, CarPlay, and Android Auto support let reading follow users across many contexts, from daily commutes to long trips. Reading clubs and a VIP plan add community and extra benefits for regular readers."
					]
				},
				{
					"name": "Doholic",
					"type": "Brand and e-commerce website",
					"summary": "A brand and e-commerce website for Doholic, presenting its products and helping customers explore and choose online.",
					"scope": [
						"Brand and product presentation",
						"Online product catalogue display",
						"Support for customers researching before buying",
						"Content optimised for search"
					],
					"highlights": [
						"A consistent brand image in the digital environment",
						"Products presented clearly and easy to follow",
						"Convenient browsing across devices",
						"A content foundation supporting online channel growth"
					],
					"body": [
						"The Doholic website was developed as the brand's official online presence, combining product presentation with an e-commerce direction. Content is organised so customers can grasp information easily and continue their online shopping journey.",
						"Alongside presentation, the website emphasises search optimisation to help the brand reach new customers through relevant queries. It provides a foundation for Doholic to maintain a consistent image and grow its digital sales channel over time."
					]
				},
				{
					"name": "Totliving",
					"type": "Brand and e-commerce website",
					"summary": "A brand and e-commerce website for Totliving, presenting its products and helping customers explore and choose online.",
					"scope": [
						"Brand and product presentation",
						"Online product catalogue display",
						"Support for customers researching before buying",
						"Content optimised for search"
					],
					"highlights": [
						"A consistent brand image in the digital environment",
						"Products presented clearly and easy to follow",
						"Convenient browsing across devices",
						"A content foundation supporting online channel growth"
					],
					"body": [
						"The Totliving website was developed as the brand's official online presence, combining product presentation with an e-commerce direction. Content is organised so customers can grasp information easily and continue their online shopping journey.",
						"Alongside presentation, the website emphasises search optimisation to help the brand reach new customers through relevant queries. It provides a foundation for Totliving to maintain a consistent image and grow its digital sales channel over time."
					]
				},
				{
					"name": "Green dashboard / admin",
					"type": "Figma design — dashboard & admin",
					"summary": "A green dashboard/admin screen system with login frames, data tables, charts and management screens forming one unified management system.",
					"scope": [
						"Many management screens in one visual system",
						"Data tables, charts and system states",
						"Login flow and internal workspace areas",
						"Consistent layout for fast admin development"
					],
					"highlights": [
						"Many management screens in one visual system",
						"Data tables, charts and system states",
						"Login flow and internal workspace areas"
					],
					"body": [
						"A green dashboard/admin screen system with login frames, data tables, charts and management screens forming one unified management system. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				},
				{
					"name": "Beach travel landing page",
					"type": "Figma design — landing page",
					"summary": "A long-form beach travel landing page led by destination imagery, with introduction blocks, a map and experience content arranged along the reading journey.",
					"scope": [
						"Image-rich long-form page",
						"Introduction, map and experience blocks",
						"Content rhythm leading to contact/booking",
						"Emotion- and imagery-led design"
					],
					"highlights": [
						"Image-rich long-form page",
						"Introduction, map and experience blocks",
						"Content rhythm leading to contact/booking"
					],
					"body": [
						"A long-form beach travel landing page led by destination imagery, with introduction blocks, a map and experience content arranged along the reading journey. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				},
				{
					"name": "9inn Homestay",
					"type": "Figma design — homestay website",
					"summary": "The 9inn homestay website in orange and deep green, with full desktop and mobile versions: home, about, room list, room detail, gallery, articles and contact.",
					"scope": [
						"Desktop and mobile designed page by page",
						"Room list and detail with clear photos/pricing",
						"Gallery and articles telling the space's story",
						"Contact/booking form at the end of the journey"
					],
					"highlights": [
						"Desktop and mobile designed page by page",
						"Room list and detail with clear photos/pricing",
						"Gallery and articles telling the space's story"
					],
					"body": [
						"The 9inn homestay website in orange and deep green, with full desktop and mobile versions: home, about, room list, room detail, gallery, articles and contact. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				},
				{
					"name": "Venusgiti Resort",
					"type": "Figma design — resort website",
					"summary": "A multi-page Venusgiti resort website with large space and room imagery, where amenities, dining and experiences are presented like a travel magazine.",
					"scope": [
						"Multiple pages for a resort property",
						"Prominent space, room and dining imagery",
						"Clear amenity and experience blocks",
						"Emotive editorial presentation"
					],
					"highlights": [
						"Multiple pages for a resort property",
						"Prominent space, room and dining imagery",
						"Clear amenity and experience blocks"
					],
					"body": [
						"A multi-page Venusgiti resort website with large space and room imagery, where amenities, dining and experiences are presented like a travel magazine. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				},
				{
					"name": "Black-toned interior / architecture website",
					"type": "Figma design — interior website",
					"summary": "A black-toned interior/architecture website with home, about, design, projects, news, articles, contact and services — project imagery takes centre stage on an elegant dark canvas.",
					"scope": [
						"Eight page groups from home to services",
						"Project gallery and specialist articles",
						"Dark canvas elevating project imagery",
						"Content structure for SEO and consultation"
					],
					"highlights": [
						"Eight page groups from home to services",
						"Project gallery and specialist articles",
						"Dark canvas elevating project imagery"
					],
					"body": [
						"A black-toned interior/architecture website with home, about, design, projects, news, articles, contact and services — project imagery takes centre stage on an elegant dark canvas. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				},
				{
					"name": "DLV App",
					"type": "Figma design — mobile app",
					"summary": "The DLV mobile app screen set in blue: multiple phone frames showing the app's main flows as one unified experience.",
					"scope": [
						"A complete app screen system",
						"Clear step-by-step user flows",
						"Consistent blue visual language",
						"Ready for mobile development handover"
					],
					"highlights": [
						"A complete app screen system",
						"Clear step-by-step user flows",
						"Consistent blue visual language"
					],
					"body": [
						"The DLV mobile app screen set in blue: multiple phone frames showing the app's main flows as one unified experience. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				},
				{
					"name": "Black-toned seafood website",
					"type": "Figma design — food website",
					"summary": "A black-toned seafood website with home, about, products, articles and contact; dishes and fresh ingredients sit on a dark canvas for a premium feel.",
					"scope": [
						"Home, about, products, articles, contact",
						"Food photography as the visual hero",
						"Clear product catalogue",
						"Dark canvas elevating fresh ingredients"
					],
					"highlights": [
						"Home, about, products, articles, contact",
						"Food photography as the visual hero",
						"Clear product catalogue"
					],
					"body": [
						"A black-toned seafood website with home, about, products, articles and contact; dishes and fresh ingredients sit on a dark canvas for a premium feel. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				},
				{
					"name": "Thanh Hung",
					"type": "Figma design — business website",
					"summary": "The multi-page Thanh Hung website in red, with long-form content, activity imagery, introduction blocks and service information organised across connected pages.",
					"scope": [
						"Multiple pages with strong red identity",
						"Structured long-form content",
						"Activity imagery and service blocks",
						"Structure ready for frontend build"
					],
					"highlights": [
						"Multiple pages with strong red identity",
						"Structured long-form content",
						"Activity imagery and service blocks"
					],
					"body": [
						"The multi-page Thanh Hung website in red, with long-form content, activity imagery, introduction blocks and service information organised across connected pages. The MER workflow organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed with the client so the frontend is built right with fewer revision loops. The illustration on this page is created specifically to protect the client's design work.",
						"This is evidence of the MER workflow: design first, agree with the client before building, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."
					]
				}
			]
		}
	}
};

export const SITE_COPY_MODULE_ARTICLES_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"groupContext": [
				{
					"problem": "Ban điều hành thường phải chờ báo cáo cuối tháng mới biết doanh nghiệp đang đi đúng hướng hay không, trong khi quyết định cần số liệu ngay trong ngày. Dữ liệu nằm rải rác ở từng bộ phận, mỗi nơi một cách tính, nên cuộc họp nào cũng bắt đầu bằng việc tranh luận xem con số nào mới đúng.",
					"angle": "Nhóm điều hành và chiến lược của MER gom các chỉ số quan trọng về một nơi, tính từ dữ liệu vận hành thật thay vì nhập tay lại, để người quản lý nhìn một màn hình là nắm được tình hình và truy ngược xuống được từng chứng từ khi cần kiểm chứng."
				},
				{
					"problem": "Quản lý nhân sự bằng file rời rạc khiến chấm công, lương và hồ sơ nhân viên dễ lệch nhau: một người nghỉ việc nhưng vẫn còn trong bảng lương, một ca làm bị tính thiếu, và cuối tháng kế toán phải đối chiếu thủ công từng dòng.",
					"angle": "Nhóm nhân sự của MER nối hồ sơ, ca làm, chấm công và lương thành một luồng duy nhất, có phân quyền rõ ràng theo vai trò, để dữ liệu người lao động luôn nhất quán từ ngày vào làm tới ngày nghỉ việc."
				},
				{
					"problem": "Tiền vào tiền ra mỗi ngày qua nhiều kênh — quầy, website, ví điện tử, chuyển khoản — nhưng sổ sách thường chỉ được cập nhật sau, khiến công nợ, dòng tiền và lãi lỗ luôn chậm hơn thực tế và khó truy vết khi có chênh lệch.",
					"angle": "Nhóm tài chính và kế toán của MER ghi nhận sự kiện tiền tệ ngay khi nghiệp vụ phát sinh ở các module nguồn, chuẩn hoá thành chứng từ và bút toán có thể truy vết, để con số tài chính luôn khớp với vận hành thật."
				},
				{
					"problem": "Bán hàng đa kênh mà mỗi kênh một hệ thống riêng sẽ sinh ra cảnh giá lệch, tồn kho sai, khách mua ở quầy nhưng nhân viên online không biết, và khuyến mãi áp dụng không nhất quán giữa các điểm bán.",
					"angle": "Nhóm bán hàng và khách hàng của MER dùng chung một lõi dữ liệu sản phẩm, giá, tồn kho và khách hàng cho mọi kênh, để trải nghiệm mua sắm nhất quán và đội bán hàng nhìn thấy cùng một sự thật."
				},
				{
					"problem": "Tồn kho sai là lỗi đắt nhất của bán lẻ: hệ thống báo còn hàng nhưng kệ trống, hàng sắp hết hạn không ai biết, và nhập hàng theo cảm tính khiến vốn bị chôn trong những mặt hàng bán chậm.",
					"angle": "Nhóm sản phẩm, kho và chuỗi cung ứng của MER theo dõi tồn kho theo từng chi nhánh, lô và trạng thái, nối thẳng với bán hàng và mua hàng, để quyết định nhập — chuyển — xả hàng đều dựa trên số liệu thật."
				},
				{
					"problem": "Khi doanh nghiệp lớn dần, quy trình nội bộ dựa vào trí nhớ và tin nhắn rời rạc sẽ vỡ: việc bị quên, phê duyệt không ai theo dõi, tài liệu mỗi người giữ một bản và không biết bản nào mới nhất.",
					"angle": "Nhóm vận hành và quản trị nội bộ của MER biến quy trình thành luồng việc có trạng thái, người chịu trách nhiệm và lịch sử rõ ràng, để công việc chạy đều ngay cả khi đội ngũ thay đổi."
				},
				{
					"problem": "Nhiều doanh nghiệp bị khoá chặt vào một nhà cung cấp: muốn thêm tính năng phải chờ, muốn đổi giao diện phải làm lại từ đầu, và dữ liệu khách hàng nằm trong hệ thống của người khác mà không xuất ra được.",
					"angle": "Nhóm nền tảng hệ thống và tăng trưởng của MER giữ cho hệ thống mở và thuộc về doanh nghiệp: API rõ ràng, module bật tắt theo nhu cầu, dữ liệu xuất được, và frontend riêng theo Figma mà không phải xây lại backend."
				},
				{
					"problem": "Mỗi dự án website mới thường bắt đầu lại từ số không: dựng lại admin, viết lại đăng nhập, phân quyền, quản lý nội dung — tốn nhiều tuần trước khi chạm được vào phần khách hàng thật sự nhìn thấy.",
					"angle": "Nhóm MER Platform và Website biến phần lặp lại đó thành nền tảng dùng chung: CORE bắt buộc, pack theo ngành, module chọn thêm và lớp tuỳ biến cao nhất, để mỗi dự án chỉ tập trung vào điểm khác biệt của khách hàng."
				}
			]
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"groupContext": [
				{
					"problem": "Leadership often waits for month-end reports to learn whether the business is on track, while decisions need numbers today. Data sits scattered across departments, each counting differently, so every meeting starts by arguing about which figure is right.",
					"angle": "MER's executive and strategy group brings the key indicators into one place, computed from real operational data instead of re-typed spreadsheets, so managers grasp the situation from one screen and can drill back to individual documents when they need to verify."
				},
				{
					"problem": "Managing people with scattered files makes attendance, payroll and employee records drift apart: someone leaves but stays on payroll, a shift is under-counted, and accounting reconciles every line by hand at month-end.",
					"angle": "MER's HR group connects records, shifts, attendance and payroll into one flow with clear role-based permissions, so employee data stays consistent from the first working day to the last."
				},
				{
					"problem": "Money moves every day through many channels — counter, website, e-wallets, bank transfers — yet the books are usually updated later, so receivables, cash flow and profit always lag reality and discrepancies are hard to trace.",
					"angle": "MER's finance and accounting group records monetary events the moment they happen in source modules and standardises them into traceable documents and journal entries, so financial figures always match real operations."
				},
				{
					"problem": "Selling across channels with a separate system per channel creates mismatched prices, wrong stock, customers known at the counter but invisible online, and promotions applied inconsistently between locations.",
					"angle": "MER's sales and customer group shares one core of product, price, stock and customer data across every channel, so the buying experience stays consistent and the sales team sees the same truth."
				},
				{
					"problem": "Wrong inventory is retail's most expensive error: the system says in stock while the shelf is empty, near-expiry goods go unnoticed, and gut-feel purchasing traps capital in slow-moving items.",
					"angle": "MER's product, warehouse and supply-chain group tracks stock by branch, batch and status, wired directly into sales and purchasing, so buy, transfer and clearance decisions all rest on real numbers."
				},
				{
					"problem": "As a business grows, internal processes held together by memory and scattered messages break down: tasks are forgotten, approvals go untracked, and everyone keeps their own copy of documents with no way to know which is current.",
					"angle": "MER's operations and internal-management group turns processes into workflows with clear status, owners and history, so work keeps flowing even as the team changes."
				},
				{
					"problem": "Many businesses get locked into one vendor: new features mean waiting, a new interface means starting over, and customer data sits in someone else's system with no way out.",
					"angle": "MER's platform and growth group keeps the system open and owned by the business: clear APIs, modules switched on or off as needed, exportable data, and a bespoke Figma frontend without rebuilding the backend."
				},
				{
					"problem": "Every new website project usually starts from zero: rebuilding admin, login, permissions and content management — weeks spent before touching anything customers actually see.",
					"angle": "The MER Platform and Website group turns that repetition into a shared platform: a mandatory CORE, industry packs, optional modules and a top customisation layer, so each project focuses only on what makes the client different."
				}
			]
		}
	}
};

