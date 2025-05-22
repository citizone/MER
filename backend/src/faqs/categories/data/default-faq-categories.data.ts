import { CreateFaqCategoryDto } from '@faqs-categories/dto/create-faq-category.dto';

export const defaultFaqCategoriesData: CreateFaqCategoryDto[] = [
	{
		name: 'Tài Khoản và Đăng Nhập',
		slug: 'tai-khoan-dang-nhap',
		description: 'Các câu hỏi liên quan đến việc tạo tài khoản, đăng nhập, quên mật khẩu, bảo mật tài khoản.',
		sortOrder: 1,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
	{
		name: 'Thanh Toán và Hóa Đơn',
		slug: 'thanh-toan-hoa-don',
		description: 'Các vấn đề về phương thức thanh toán, lịch sử giao dịch, hoàn tiền, hóa đơn điện tử.',
		sortOrder: 2,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
	{
		name: 'Hỗ Trợ Kỹ Thuật Sản Phẩm',
		slug: 'ho-tro-ky-thuat-san-pham',
		description: 'Giải đáp các thắc mắc về lỗi kỹ thuật của sản phẩm, cách sử dụng tính năng cụ thể.',
		sortOrder: 3,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
	{
		name: 'Chính Sách và Điều Khoản',
		slug: 'chinh-sach-dieu-khoan',
		description: 'Thông tin về chính sách bảo mật, điều khoản sử dụng dịch vụ, chính sách đổi trả, bảo hành.',
		sortOrder: 4,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
	{
		name: 'Vận Chuyển và Giao Nhận',
		slug: 'van-chuyen-giao-nhan',
		description: 'Các câu hỏi về thời gian giao hàng, phí vận chuyển, theo dõi đơn hàng, các vấn đề phát sinh khi giao nhận.',
		sortOrder: 5,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
	{
		name: 'Khuyến Mãi và Ưu Đãi',
		slug: 'khuyen-mai-uu-dai',
		description: 'Thông tin về các chương trình khuyến mãi hiện hành, cách áp dụng mã giảm giá, điều kiện ưu đãi.',
		sortOrder: 6,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
	{
		name: 'Về Chúng Tôi',
		slug: 've-chung-toi',
		description: 'Các câu hỏi về công ty, lịch sử hình thành, mục tiêu và giá trị cốt lõi.',
		sortOrder: 7,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
	{
		name: 'Hướng Dẫn Sử Dụng Website/Ứng Dụng',
		slug: 'huong-dan-su-dung',
		description: 'Hướng dẫn chi tiết các bước để sử dụng các tính năng trên website hoặc ứng dụng di động.',
		sortOrder: 8,
		createdAt: new Date(),
		updatedAt: new Date(),
	},
];

