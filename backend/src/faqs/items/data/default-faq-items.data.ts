import { CreateFaqItemDto } from '@faqs-items/dto/create-faq-item.dto';

/**
 * LƯU Ý:
 * - faqCategoryId: Nên là SLUG của FaqCategory (ví dụ: 'tai-khoan-dang-nhap').
 * Trong FaqItemsSeederService, bạn sẽ tìm ID thực tế của category dựa trên slug này.
 */
export const defaultFaqItemsData: CreateFaqItemDto[] = [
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
		question: 'Các phương thức thanh toán nào được chấp nhận?',
		answer: '<p>Chúng tôi chấp nhận các phương thức thanh toán sau: Thẻ tín dụng/ghi nợ (Visa, Mastercard), Chuyển khoản ngân hàng, Ví điện tử Momo, ZaloPay.</p>',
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
		question: 'Website báo lỗi khi tôi cố gắng tải lên hình ảnh, tôi phải làm gì?',
		answer: '<p>Vui lòng đảm bảo hình ảnh của bạn có định dạng hợp lệ (JPG, PNG, GIF) và kích thước không vượt quá 5MB. Nếu vẫn gặp lỗi, hãy thử xóa cache trình duyệt hoặc liên hệ bộ phận hỗ trợ.</p>',
		faqCategoryId: 'ho-tro-ky-thuat-san-pham',
		isActive: true,
		sortOrder: 1,
	},
];
