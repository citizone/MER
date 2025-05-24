import { CreateFaqCategoryDto } from '@faqs-categories/dto/create-faq-category.dto';

export const defaultFaqCategoriesData: CreateFaqCategoryDto[] = [
	{
		name: 'Tài Khoản và Đăng Nhập',
		slug: 'tai-khoan-dang-nhap',
		description: 'Các câu hỏi liên quan đến việc tạo tài khoản, đăng nhập, quên mật khẩu, bảo mật tài khoản.',
		sortOrder: 1,
	},
	{
		name: 'Đặt Hàng và Quản Lý Đơn Hàng',
		slug: 'dat-hang-quan-ly-don-hang',
		description: 'Hướng dẫn cách đặt hàng, kiểm tra tình trạng đơn hàng, các vấn đề liên quan đến việc đặt và quản lý đơn hàng.',
		sortOrder: 2,
	},
	{
		name: 'Thanh Toán và Hóa Đơn',
		slug: 'thanh-toan-hoa-don',
		description: 'Các vấn đề về phương thức thanh toán, lịch sử giao dịch, hoàn tiền, hóa đơn điện tử.',
		sortOrder: 3,
	},
	{
		name: 'Vận Chuyển và Giao Nhận',
		slug: 'van-chuyen-giao-nhan', // Giữ slug này nếu đã dùng trong FaqItems
		description: 'Các câu hỏi về thời gian giao hàng, phí vận chuyển, theo dõi đơn hàng, các vấn đề phát sinh khi giao nhận.',
		sortOrder: 4,
	},
	{
		name: 'Đổi Trả và Hoàn Tiền',
		slug: 'doi-tra-hoan-tien', // Slug này đã được sử dụng trong defaultFaqItemsData
		description: 'Quy trình, điều kiện đổi trả sản phẩm và chính sách hoàn tiền chi tiết.',
		sortOrder: 5,
	},
	{
		name: 'Hỗ Trợ Kỹ Thuật Sản Phẩm',
		slug: 'ho-tro-ky-thuat-san-pham',
		description: 'Giải đáp các thắc mắc về lỗi kỹ thuật của sản phẩm, cách sử dụng tính năng cụ thể, thông tin bảo hành.',
		sortOrder: 6,
	},
	{
		name: 'Khuyến Mãi và Ưu Đãi',
		slug: 'khuyen-mai-uu-dai', // Giữ slug này nếu đã dùng trong FaqItems
		description: 'Thông tin về các chương trình khuyến mãi hiện hành, cách áp dụng mã giảm giá, điều kiện ưu đãi.',
		sortOrder: 7,
	},
	{
		name: 'Hướng Dẫn Sử Dụng Website/Ứng Dụng',
		slug: 'huong-dan-su-dung',
		description: 'Hướng dẫn chi tiết các bước để sử dụng các tính năng trên website hoặc ứng dụng di động.',
		sortOrder: 8,
	},
	{
		name: 'Chính Sách và Điều Khoản',
		slug: 'chinh-sach-dieu-khoan',
		description: 'Thông tin về chính sách bảo mật, điều khoản sử dụng dịch vụ, chính sách chung của cửa hàng.',
		sortOrder: 9,
	},
	{
		name: 'Về Chúng Tôi',
		slug: 've-chung-toi',
		description: 'Các câu hỏi về công ty, lịch sử hình thành, mục tiêu và giá trị cốt lõi.',
		sortOrder: 10,
	},
];
