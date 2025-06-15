import { CreateFaqItemDto } from '@faqs-items/dto/create-faq-item.dto';

/**
 * LƯU Ý:
 * - faqCategoryId: Nên là SLUG của FaqCategory (ví dụ: 'tai-khoan-dang-nhap').
 * Trong FaqItemsSeederService, bạn sẽ tìm ID thực tế của category dựa trên slug này.
 */
export const defaultFaqItemsData: CreateFaqItemDto[] = [
	// --- Tài khoản & Đăng nhập ---
	{
		question: 'Làm thế nào để tôi tạo một tài khoản mới?',
		answer: '<p>Để tạo tài khoản mới, vui lòng nhấp vào nút "Đăng Ký" ở góc trên bên phải màn hình và điền đầy đủ thông tin theo yêu cầu.</p>',
		faqCategoryId: 'tai-khoan-dang-nhap', // Slug của FaqCategory
		isActive: true,
		sortOrder: 1,
	},
	{
		question: 'Tôi quên mật khẩu, làm sao để lấy lại?',
		answer: '<p>Nếu bạn quên mật khẩu, hãy nhấp vào liên kết "Quên mật khẩu?" trên trang đăng nhập. Chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu qua email của bạn.</p>',
		faqCategoryId: 'tai-khoan-dang-nhap',
		isActive: true,
		sortOrder: 2,
	},
	{
		question: 'Làm thế nào để thay đổi thông tin cá nhân trong tài khoản?',
		answer: '<p>Bạn có thể cập nhật thông tin cá nhân như địa chỉ, số điện thoại bằng cách đăng nhập vào tài khoản, sau đó vào mục "Thông tin tài khoản" hoặc "Hồ sơ cá nhân" để chỉnh sửa.</p>',
		faqCategoryId: 'tai-khoan-dang-nhap',
		isActive: true,
		sortOrder: 3,
	},
	{
		question: 'Tôi có thể xóa tài khoản của mình không?',
		answer: '<p>Có, bạn có thể yêu cầu xóa tài khoản. Vui lòng liên hệ bộ phận hỗ trợ khách hàng của chúng tôi để được hướng dẫn chi tiết về quy trình này. Lưu ý rằng việc xóa tài khoản có thể làm mất lịch sử mua hàng và các dữ liệu liên quan.</p>',
		faqCategoryId: 'tai-khoan-dang-nhap',
		isActive: true,
		sortOrder: 4,
	},

	// --- Đặt Hàng và Quản Lý Đơn Hàng ---
	{
		question: 'Làm thế nào để đặt hàng trên website?',
		answer: '<p>Để đặt hàng, bạn chỉ cần chọn sản phẩm mong muốn, thêm vào giỏ hàng, sau đó tiến hành thanh toán bằng cách điền thông tin giao hàng và chọn phương thức thanh toán. Bạn có thể xem hướng dẫn chi tiết tại trang "Hướng dẫn mua hàng".</p>',
		faqCategoryId: 'dat-hang-quan-ly-don-hang',
		isActive: true,
		sortOrder: 1,
	},
	{
		question: 'Tôi có thể kiểm tra tình trạng đơn hàng của mình ở đâu?',
		answer: '<p>Bạn có thể kiểm tra tình trạng đơn hàng bằng cách đăng nhập vào tài khoản và truy cập mục "Lịch sử đơn hàng". Chúng tôi cũng sẽ gửi email cập nhật về tình trạng đơn hàng của bạn.</p>',
		faqCategoryId: 'dat-hang-quan-ly-don-hang',
		isActive: true,
		sortOrder: 2,
	},
	{
		question: 'Tôi có thể thay đổi hoặc hủy đơn hàng sau khi đã đặt không?',
		answer: '<p>Nếu đơn hàng của bạn chưa được xử lý hoặc vận chuyển, bạn có thể liên hệ với bộ phận hỗ trợ khách hàng của chúng tôi để yêu cầu thay đổi hoặc hủy đơn. Vui lòng cung cấp mã đơn hàng để được hỗ trợ nhanh chóng. Đối với các đơn hàng đã vận chuyển, việc hủy có thể không thực hiện được.</p>',
		faqCategoryId: 'dat-hang-quan-ly-don-hang',
		isActive: true,
		sortOrder: 3,
	},
	{
		question: 'Điều gì xảy ra nếu sản phẩm tôi đặt đã hết hàng?',
		answer: '<p>Trong trường hợp sản phẩm bạn đặt đã hết hàng sau khi bạn hoàn tất đơn hàng, bộ phận chăm sóc khách hàng của chúng tôi sẽ liên hệ với bạn sớm nhất để thông báo và đề xuất các giải pháp thay thế như chọn sản phẩm khác, chờ đợt hàng mới hoặc hủy đơn và hoàn tiền (nếu đã thanh toán).</p>',
		faqCategoryId: 'dat-hang-quan-ly-don-hang',
		isActive: true,
		sortOrder: 4,
	},

	// --- Thanh toán & Hóa đơn ---
	{
		question: 'Các phương thức thanh toán nào được chấp nhận?',
		answer: '<p>Chúng tôi chấp nhận các phương thức thanh toán sau: Thẻ tín dụng/ghi nợ (Visa, Mastercard), Chuyển khoản ngân hàng, Ví điện tử Momo, ZaloPay, VNPay và Thanh toán khi nhận hàng (COD) tùy theo sản phẩm và khu vực.</p>',
		faqCategoryId: 'thanh-toan-hoa-don',
		isActive: true,
		sortOrder: 1,
	},
	{
		question: 'Làm sao để xem lịch sử giao dịch của tôi?',
		answer: '<p>Bạn có thể xem lịch sử giao dịch bằng cách đăng nhập vào tài khoản, sau đó truy cập mục "Lịch sử đơn hàng" hoặc "Quản lý giao dịch".</p>',
		faqCategoryId: 'thanh-toan-hoa-don',
		isActive: true,
		sortOrder: 2,
	},
	{
		question: 'Thanh toán trên website có an toàn không?',
		answer: '<p>Có, chúng tôi sử dụng các công nghệ mã hóa bảo mật tiên tiến (SSL) để đảm bảo mọi thông tin thanh toán của bạn được bảo vệ tuyệt đối. Chúng tôi không lưu trữ thông tin thẻ tín dụng của bạn.</p>',
		faqCategoryId: 'thanh-toan-hoa-don',
		isActive: true,
		sortOrder: 3,
	},
	{
		question: 'Tôi có thể yêu cầu xuất hóa đơn GTGT (VAT) không? Nếu có thì quy trình như thế nào?',
		answer: '<p>Có, chúng tôi hỗ trợ xuất hóa đơn GTGT (VAT). Khi đặt hàng, vui lòng chọn tùy chọn yêu cầu xuất hóa đơn và điền đầy đủ thông tin công ty. Hóa đơn điện tử sẽ được gửi qua email sau khi đơn hàng hoàn tất.</p>',
		faqCategoryId: 'thanh-toan-hoa-don',
		isActive: true,
		sortOrder: 4,
	},
	{
		question: 'Tôi phải làm gì nếu giao dịch thanh toán của tôi không thành công?',
		answer: '<p>Nếu giao dịch thanh toán không thành công, vui lòng thử lại sau vài phút hoặc kiểm tra lại thông tin thẻ/tài khoản của bạn. Bạn cũng có thể thử một phương thức thanh toán khác. Nếu vẫn gặp sự cố, xin liên hệ với ngân hàng của bạn hoặc bộ phận hỗ trợ của chúng tôi để được giúp đỡ.</p>',
		faqCategoryId: 'thanh-toan-hoa-don',
		isActive: true,
		sortOrder: 5,
	},

	// --- Vận Chuyển và Giao Nhận ---
	{
		question: 'Thời gian giao hàng dự kiến là bao lâu?',
		answer: '<p>Thời gian giao hàng dự kiến phụ thuộc vào địa chỉ nhận hàng và sản phẩm bạn đặt. Thông thường, đơn hàng nội thành TP.HCM/Hà Nội sẽ được giao trong 1-2 ngày làm việc, các tỉnh thành khác từ 3-5 ngày làm việc. Bạn sẽ thấy thời gian dự kiến cụ thể khi hoàn tất đặt hàng.</p>',
		faqCategoryId: 'van-chuyen-giao-nhan', // Đã đổi slug trong categories, nhưng giữ lại ở đây nếu items cũ đang dùng
		isActive: true,
		sortOrder: 1,
	},
	{
		question: 'Làm thế nào để tôi theo dõi tình trạng đơn hàng của mình?',
		answer: '<p>Sau khi đơn hàng được xác nhận và gửi đi, chúng tôi sẽ cung cấp mã vận đơn qua email hoặc SMS. Bạn có thể sử dụng mã này để theo dõi trực tuyến trên website của đối tác vận chuyển hoặc trong mục "Lịch sử đơn hàng" của bạn.</p>',
		faqCategoryId: 'van-chuyen-giao-nhan',
		isActive: true,
		sortOrder: 2,
	},
	{
		question: 'Chính sách vận chuyển và phí giao hàng như thế nào?',
		answer: '<p>Phí giao hàng được tính dựa trên trọng lượng, kích thước đơn hàng và địa điểm nhận hàng. Chúng tôi thường có các chương trình miễn phí vận chuyển cho đơn hàng đạt giá trị tối thiểu. Chi tiết về phí vận chuyển sẽ được hiển thị rõ ràng ở bước thanh toán.</p>',
		faqCategoryId: 'van-chuyen-giao-nhan',
		isActive: true,
		sortOrder: 3,
	},
	{
		question: 'Tôi có thể thay đổi địa chỉ giao hàng sau khi đã đặt hàng không?',
		answer: '<p>Nếu đơn hàng chưa được bàn giao cho đơn vị vận chuyển, bạn có thể liên hệ ngay với bộ phận hỗ trợ khách hàng của chúng tôi để yêu cầu thay đổi địa chỉ. Chúng tôi sẽ cố gắng hỗ trợ bạn tốt nhất có thể.</p>',
		faqCategoryId: 'van-chuyen-giao-nhan',
		isActive: true,
		sortOrder: 4,
	},

	// --- Đổi trả & Hoàn tiền ---
	{
		question: 'Chính sách đổi trả hàng của website như thế nào?',
		answer: '<p>Chúng tôi có chính sách đổi trả hàng linh hoạt trong vòng X ngày (ví dụ: 7 hoặc 14 ngày) kể từ ngày nhận hàng, áp dụng cho các sản phẩm lỗi do nhà sản xuất hoặc không đúng như mô tả. Vui lòng tham khảo trang "Chính sách Đổi Trả" để biết điều kiện chi tiết.</p>',
		faqCategoryId: 'doi-tra-hoan-tien',
		isActive: true,
		sortOrder: 1,
	},
	{
		question: 'Tôi muốn trả hàng và hoàn tiền, quy trình thực hiện ra sao?',
		answer: '<p>Để yêu cầu trả hàng và hoàn tiền, vui lòng liên hệ bộ phận hỗ trợ khách hàng với mã đơn hàng và lý do trả hàng. Sau khi yêu cầu được chấp thuận, bạn sẽ được hướng dẫn cách gửi trả sản phẩm. Tiền hoàn sẽ được xử lý sau khi chúng tôi nhận và kiểm tra sản phẩm trả về.</p>',
		faqCategoryId: 'doi-tra-hoan-tien',
		isActive: true,
		sortOrder: 2,
	},
	{
		question: 'Sau bao lâu thì tôi nhận được tiền hoàn lại?',
		answer: '<p>Thời gian xử lý hoàn tiền thường từ 5-15 ngày làm việc sau khi chúng tôi xác nhận đã nhận lại sản phẩm và yêu cầu hoàn tiền của bạn hợp lệ. Thời gian cụ thể có thể phụ thuộc vào phương thức thanh toán ban đầu của bạn.</p>',
		faqCategoryId: 'doi-tra-hoan-tien',
		isActive: true,
		sortOrder: 3,
	},

	// --- Hỗ trợ Kỹ thuật & Sản phẩm ---
	{
		question: 'Website báo lỗi khi tôi cố gắng tải lên hình ảnh, tôi phải làm gì?',
		answer: '<p>Vui lòng đảm bảo hình ảnh của bạn có định dạng hợp lệ (JPG, PNG, GIF) và kích thước không vượt quá 5MB. Nếu vẫn gặp lỗi, hãy thử xóa cache trình duyệt hoặc liên hệ bộ phận hỗ trợ.</p>',
		faqCategoryId: 'ho-tro-ky-thuat-san-pham',
		isActive: true,
		sortOrder: 1,
	},
	{
		question: 'Sản phẩm của tôi được bảo hành như thế nào?',
		answer: '<p>Thông tin chi tiết về chính sách bảo hành, thời gian bảo hành và điều kiện áp dụng cho từng sản phẩm được ghi rõ trên trang chi tiết sản phẩm hoặc trong phiếu bảo hành đi kèm. Bạn cũng có thể liên hệ bộ phận hỗ trợ để biết thêm chi tiết.</p>',
		faqCategoryId: 'ho-tro-ky-thuat-san-pham',
		isActive: true,
		sortOrder: 2,
	},
	{
		question: 'Tôi không tìm thấy thông tin chi tiết về sản phẩm (ví dụ: kích thước, chất liệu), tôi có thể xem ở đâu?',
		answer: '<p>Chúng tôi cố gắng cung cấp thông tin đầy đủ nhất trên trang chi tiết sản phẩm. Nếu bạn cần thêm thông tin, vui lòng sử dụng tính năng chat trực tuyến hoặc gửi câu hỏi cho bộ phận hỗ trợ khách hàng, chúng tôi sẽ phản hồi sớm nhất có thể.</p>',
		faqCategoryId: 'ho-tro-ky-thuat-san-pham',
		isActive: true,
		sortOrder: 3,
	},


	// --- Khuyến mãi & Mã giảm giá ---
	{
		question: 'Làm thế nào để sử dụng mã giảm giá/voucher?',
		answer: '<p>Tại trang giỏ hàng hoặc trang thanh toán, bạn sẽ thấy một ô để nhập "Mã giảm giá" hoặc "Voucher". Hãy nhập mã của bạn vào ô đó và nhấn "Áp dụng". Số tiền giảm sẽ được trừ trực tiếp vào tổng giá trị đơn hàng.</p>',
		faqCategoryId: 'khuyen-mai-uu-dai', // Đã đổi slug trong categories, nhưng giữ lại ở đây nếu items cũ đang dùng
		isActive: true,
		sortOrder: 1,
	},
	{
		question: 'Tại sao mã giảm giá của tôi không hoạt động?',
		answer: '<p>Mã giảm giá có thể không hoạt động do một số lý do: mã đã hết hạn, không áp dụng cho sản phẩm trong giỏ hàng, chưa đạt giá trị đơn hàng tối thiểu, hoặc nhập sai ký tự. Vui lòng kiểm tra lại điều kiện sử dụng của mã hoặc liên hệ hỗ trợ nếu bạn cần giúp đỡ.</p>',
		faqCategoryId: 'khuyen-mai-uu-dai',
		isActive: true,
		sortOrder: 2,
	},
	// Thêm các câu hỏi cho các danh mục còn lại nếu cần
	// Ví dụ:
	// --- Hướng Dẫn Sử Dụng Website/Ứng Dụng ---
	{
		question: 'Làm thế nào để tìm kiếm sản phẩm trên website?',
		answer: '<p>Bạn có thể sử dụng thanh tìm kiếm ở đầu trang và nhập từ khóa liên quan đến sản phẩm (tên, thương hiệu, mã sản phẩm). Ngoài ra, bạn có thể duyệt qua các danh mục sản phẩm để tìm kiếm dễ dàng hơn.</p>',
		faqCategoryId: 'huong-dan-su-dung',
		isActive: true,
		sortOrder: 1,
	},
	// --- Chính Sách và Điều Khoản ---
	{
		question: 'Chính sách bảo mật thông tin cá nhân của tôi như thế nào?',
		answer: '<p>Chúng tôi cam kết bảo vệ thông tin cá nhân của bạn. Vui lòng tham khảo trang "Chính sách Bảo mật" để biết chi tiết về cách chúng tôi thu thập, sử dụng và bảo vệ dữ liệu của bạn.</p>',
		faqCategoryId: 'chinh-sach-dieu-khoan',
		isActive: true,
		sortOrder: 1,
	},
	// --- Về Chúng Tôi ---
	{
		question: 'Tôi có thể tìm hiểu thêm về công ty ở đâu?',
		answer: '<p>Bạn có thể tìm hiểu thêm về chúng tôi, lịch sử hình thành và sứ mệnh tại trang "Về Chúng Tôi" trên website.</p>',
		faqCategoryId: 've-chung-toi',
		isActive: true,
		sortOrder: 1,
	}
];