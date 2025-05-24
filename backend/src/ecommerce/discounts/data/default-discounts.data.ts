import { CreateDiscountDto, DiscountScope, DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';

/**
 * LƯU Ý:
 * - productIds / categoryIds: Nên là SLUG của Product/Category.
 * Trong DiscountsSeederService, bạn sẽ tìm ID thực tế dựa trên SKU/slug này.
 */
export const defaultDiscountsData: Omit<CreateDiscountDto, 'productIds' | 'categoryIds'>[] &
	{ productSkus?: string[]; categorySlugs?: string[] }[] = [
	{
		name: 'Giảm Giá 15% Toàn Bộ Sản Phẩm Mùa Hè',
		description: 'Ưu đãi đặc biệt cho tất cả sản phẩm trong mùa hè này.',
		type: DiscountType.PERCENTAGE,
		value: 15, // 15%
		maxDiscountAmount: 200000, // Giảm tối đa 200k
		code: 'SUMMER15',
		startDate: new Date(new Date().getFullYear(), 5, 1), // 1 tháng 6
		endDate: new Date(new Date().getFullYear(), 7, 31, 23, 59, 59), // 31 tháng 8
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
		startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1), // Đầu tháng hiện tại
		endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59), // Cuối tháng hiện tại
		scope: DiscountScope.SPECIFIC_CATEGORIES,
		categorySlugs: ['laptop'], // Slug của danh mục Laptop
		isActive: true,
	},
	{
		name: 'Ưu Đãi Đặc Biệt Cho Áo Thun ATN-BSC-CT-001',
		description: 'Giảm 20% cho sản phẩm Áo Thun Nam Basic Cổ Tròn.',
		type: DiscountType.PERCENTAGE,
		value: 20,
		startDate: new Date(),
		scope: DiscountScope.SPECIFIC_PRODUCTS,
		productSkus: ['ATN-BSC-CT-001'], // SKU của sản phẩm
		isActive: true,
	},
	{
		name: 'Miễn Phí Vận Chuyển (Ví dụ)',
		description: 'Mã miễn phí vận chuyển cho đơn hàng từ 300k (logic áp dụng thực tế sẽ phức tạp hơn, đây chỉ là định nghĩa giảm giá)',
		type: DiscountType.FIXED_AMOUNT, // Hoặc một type mới 'shipping'
		value: 30000, // Giả sử phí ship cố định là 30k
		code: 'FREESHIP300',
		startDate: new Date(),
		minimumOrderValue: 300000,
		scope: DiscountScope.ALL_PRODUCTS,
		isActive: false, // Tạm thời tắt
	},
];
