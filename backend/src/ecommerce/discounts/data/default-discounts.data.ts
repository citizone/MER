import { CreateDiscountDto, DiscountScope, DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';

/**
 * LƯU Ý:
 * - productSkus / categorySlugs: SKU của Product hoặc SLUG của Category.
 * Trong DiscountsSeederService, bạn sẽ tìm ID thực tế dựa trên các giá trị này.
 */
export const defaultDiscountsData: Array<Omit<CreateDiscountDto, 'productIds' | 'categoryIds'> & {
	productSkus?: string[];
	categorySlugs?: string[]
}> = [
	{
		name: 'Giảm Giá 15% Toàn Bộ Sản Phẩm Mùa Hè',
		description: 'Ưu đãi đặc biệt cho tất cả sản phẩm trong mùa hè này.',
		type: DiscountType.PERCENTAGE,
		value: 15, // 15%
		maxDiscountAmount: 200000, // Giảm tối đa 200k
		code: 'SUMMER15',
		startDate: new Date(2025, 5, 1), // 01/06/2025 (Tháng trong JS là 0-11)
		endDate: new Date(2025, 7, 31, 23, 59, 59), // 31/08/2025
		usageLimit: 1000,
		minimumOrderValue: 500000,
		scope: DiscountScope.ALL_PRODUCTS,
		isActive: true,
	},
	{
		name: 'Giảm 50K Cho Đơn Hàng Laptop',
		description: 'Giảm ngay 50,000 VNĐ cho tất cả các sản phẩm laptop.',
		type: DiscountType.FIXED_AMOUNT,
		value: 50000, // 50k
		code: 'LAPTOP50K',
		startDate: new Date(2025, 4, 1), // 01/05/2025 (Tháng hiện tại - tháng 5)
		endDate: new Date(2025, 4, 31, 23, 59, 59), // Cuối tháng 5/2025
		scope: DiscountScope.SPECIFIC_CATEGORIES,
		categorySlugs: ['laptop'], // Slug của danh mục Laptop
		isActive: true,
	},
	{
		name: 'Ưu Đãi Đặc Biệt Cho Áo Thun ATN-BSC-CT-001',
		description: 'Giảm 20% cho sản phẩm Áo Thun Nam Basic Cổ Tròn.',
		type: DiscountType.PERCENTAGE,
		value: 20, // 20%
		startDate: new Date(2025, 4, 20), // Ví dụ: Bắt đầu từ 20/05/2025
		endDate: new Date(2025, 5, 20, 23, 59, 59),   // Kết thúc 20/06/2025
		scope: DiscountScope.SPECIFIC_PRODUCTS,
		productSkus: ['ATN-BSC-CT-001'], // SKU của sản phẩm
		isActive: true,
	},
	{
		name: 'Miễn Phí Vận Chuyển (Đã Hết Hạn)',
		description: 'Mã miễn phí vận chuyển cho đơn hàng từ 300k.',
		type: DiscountType.FIXED_AMOUNT,
		value: 30000, // Giả sử phí ship cố định là 30k
		code: 'FREESHIPOLD',
		startDate: new Date(2025, 3, 1), // 01/04/2025
		endDate: new Date(2025, 3, 30, 23, 59, 59),   // 30/04/2025 (Đã hết hạn)
		minimumOrderValue: 300000,
		scope: DiscountScope.ALL_PRODUCTS,
		isActive: false, // Đã tắt do hết hạn
	},
	// Thêm các chương trình giảm giá mới
	{
		name: 'Giảm 100K cho CPU Intel và AMD',
		description: 'Ưu đãi đặc biệt cho các dòng CPU Intel và AMD khi mua kèm Mainboard.',
		type: DiscountType.FIXED_AMOUNT,
		value: 100000, // Giảm 100k
		code: 'CPUSALE100',
		startDate: new Date(2025, 4, 15), // 15/05/2025
		endDate: new Date(2025, 5, 15, 23, 59, 59),   // 15/06/2025
		scope: DiscountScope.SPECIFIC_PRODUCTS,
		productSkus: ['CPU-INTEL-13700K', 'CPU-AMD-7800X3D'], // Áp dụng cho 2 CPU này
		minimumOrderValue: 5000000, // Yêu cầu đơn hàng tối thiểu (ví dụ mua kèm mainboard)
		isActive: true,
	},
	{
		name: 'Back to School - Giảm 10% Phụ Kiện Công Nghệ',
		description: 'Chào mừng năm học mới, giảm giá 10% cho tất cả phụ kiện công nghệ.',
		type: DiscountType.PERCENTAGE,
		value: 10, // 10%
		maxDiscountAmount: 150000, // Giảm tối đa 150k
		// Không có code, áp dụng tự động cho danh mục
		startDate: new Date(2025, 7, 1), // 01/08/2025
		endDate: new Date(2025, 8, 15, 23, 59, 59),   // 15/09/2025
		scope: DiscountScope.SPECIFIC_CATEGORIES,
		categorySlugs: ['phu-kien-cong-nghe', 'linh-kien-may-tinh'], // Áp dụng cho 2 danh mục này
		isActive: true,
	},
	{
		name: 'Thanh Lý Hàng Tồn - Giảm Đến 70%',
		description: 'Chương trình xả kho cuối năm, giảm giá sâu nhiều mặt hàng.',
		type: DiscountType.PERCENTAGE, // Có thể có nhiều mức giảm khác nhau, đây là mức cao nhất
		value: 70, // Lên đến 70%
		// Không có code, áp dụng trực tiếp trên giá sản phẩm (cần logic phức tạp hơn ở service giá)
		// Hoặc tạo nhiều discount code cho các mức giảm khác nhau
		startDate: new Date(2025, 11, 1), // 01/12/2025
		endDate: new Date(2025, 11, 31, 23, 59, 59), // 31/12/2025
		scope: DiscountScope.ALL_PRODUCTS, // Hoặc specific products/categories
		isActive: true,
	},
	{
		name: 'Đăng Ký Thành Viên Mới - Giảm 20K',
		description: 'Ưu đãi đặc biệt cho khách hàng đăng ký tài khoản mới.',
		type: DiscountType.FIXED_AMOUNT,
		value: 20000, // Giảm 20k
		code: 'NEWUSER20',
		startDate: new Date(2025, 0, 1), // Áp dụng cả năm
		usageLimit: 1, // Mỗi user chỉ dùng 1 lần (logic này cần được xử lý ở tầng order/user)
		scope: DiscountScope.ALL_PRODUCTS, // Áp dụng cho toàn bộ đơn hàng đầu tiên
		isActive: true,
	},
	{
		name: 'Sinh Nhật Vàng - Giảm 25% (Chưa Kích Hoạt)',
		description: 'Chương trình mừng sinh nhật cửa hàng, giảm giá đặc biệt.',
		type: DiscountType.PERCENTAGE,
		value: 25,
		maxDiscountAmount: 500000,
		code: 'BDAY25OFF',
		startDate: new Date(2025, 9, 10), // 10/10/2025
		endDate: new Date(2025, 9, 12, 23, 59, 59),   // 12/10/2025
		scope: DiscountScope.ALL_PRODUCTS,
		isActive: false, // Sẽ được admin kích hoạt sau
	},
];