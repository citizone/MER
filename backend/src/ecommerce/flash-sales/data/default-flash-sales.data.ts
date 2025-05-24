import { CreateFlashSaleDto, FlashSaleDiscountType } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { DiscountType } from '@ecommerce/discounts/dto/create-discount.dto';

// Define a clear interface for the items within productsInput for seeding purposes
interface ProductInputForFlashSaleSeed {
	productSku: string;
	discountType: DiscountType; // Using the general DiscountType
	discountValue: number;
	flashSaleStock: number;
	maxQuantityPerUser?: number;
}

/**
 * LƯU Ý:
 * - productsInput[].productSku: SKU của Product.
 * Trong FlashSalesSeederService, bạn sẽ tìm ID thực tế của product dựa trên SKU này.
 */
export let defaultFlashSalesData: Array<
	Omit<CreateFlashSaleDto, 'products'> & {
	productsInput: ProductInputForFlashSaleSeed[];
}
>;

// Destructure from the correct DiscountType enum
const { FIXED_AMOUNT, PERCENTAGE } = DiscountType;

defaultFlashSalesData = [
	{
		name: 'Flash Sale Giờ Vàng (12h-14h)',
		description: 'Săn deal sốc vào khung giờ vàng! Số lượng có hạn.',
		startDate: new Date(new Date().setHours(12, 0, 0, 0)), // 12:00 PM hôm nay
		endDate: new Date(new Date().setHours(14, 0, 0, 0)),   // 14:00 PM hôm nay
		isActive: true,
		productsInput: [
			{
				productSku: 'ATN-BSC-CT-001', // Áo Thun Nam Basic
				discountType: PERCENTAGE,
				discountValue: 50, // Giảm 50%
				flashSaleStock: 20,
				maxQuantityPerUser: 2,
			},
			{
				productSku: 'TNB-X5-PRO', // Tai Nghe Bluetooth
				discountType: FIXED_AMOUNT,
				discountValue: 200000, // Giảm 200k
				flashSaleStock: 10,
				maxQuantityPerUser: 1,
			},
		],
	},
	{
		name: 'Flash Sale Cuối Tuần Này',
		description: 'Ưu đãi đặc biệt chỉ diễn ra vào cuối tuần này.',
		// Logic for next Saturday (assuming today is May 24, 2025 - Saturday)
		// If today is Sat, next Sat is 7 days away. If Sun, 6 days away etc.
		startDate: new Date(2025, 4, 31, 0, 0, 0), // Next Saturday: May 31, 2025
		endDate: new Date(2025, 5, 1, 23, 59, 59),   // Next Sunday: June 1, 2025 (end of day)
		isActive: true,
		productsInput: [
			{
				productSku: 'LAP-ROG-G16-I9-4070', // Laptop Gaming
				discountType: FIXED_AMOUNT,
				discountValue: 2000000, // Giảm 2 triệu
				flashSaleStock: 5,
				maxQuantityPerUser: 1,
			},
			{
				productSku: 'QJN-SKN-FT-002', // Quần Jeans Nữ
				discountType: PERCENTAGE,
				discountValue: 30, // Giảm 30%
				flashSaleStock: 30,
				maxQuantityPerUser: 3,
			},
		],
	},
	{
		name: 'Flash Sale Linh Kiện PC (Test)',
		description: 'Flash sale thử nghiệm cho các linh kiện PC, diễn ra vào ngày mai.',
		startDate: new Date(new Date().getTime() + 24 * 60 * 60 * 1000), // Ngày mai
		endDate: new Date(new Date().getTime() + 28 * 60 * 60 * 1000),   // Ngày mai + 4 tiếng
		isActive: true,
		productsInput: [
			{
				productSku: 'CPU-INTEL-13700K',
				discountType: PERCENTAGE,
				discountValue: 10, // Giảm 10%
				flashSaleStock: 15,
			},
			{
				productSku: 'RAM-GSK-Z5-32G-D5-6000',
				discountType: FIXED_AMOUNT,
				discountValue: 500000, // Giảm 500k
				flashSaleStock: 10,
			},
		],
	},
	// Thêm Flash Sales mới
	{
		name: 'Tech Gadget Week (Đầu Tuần Sau)',
		description: 'Tuần lễ săn đồ công nghệ giá hời, từ laptop đến phụ kiện.',
		startDate: new Date(2025, 4, 26, 9, 0, 0), // Thứ Hai, 26/05/2025, 9 AM
		endDate: new Date(2025, 4, 30, 22, 0, 0),   // Thứ Sáu, 30/05/2025, 10 PM
		isActive: true,
		productsInput: [
			{
				productSku: 'MAC-AIR-M2-13-256', // MacBook Air M2
				discountType: PERCENTAGE,
				discountValue: 8, // Giảm 8%
				flashSaleStock: 8,
				maxQuantityPerUser: 1,
			},
			{
				productSku: 'SSD-SS-980PRO-1TB', // SSD Samsung
				discountType: FIXED_AMOUNT,
				discountValue: 300000, // Giảm 300k
				flashSaleStock: 25,
				maxQuantityPerUser: 2,
			},
			{
				productSku: 'MON-DELL-U2723QE', // Màn Hình Dell
				discountType: PERCENTAGE,
				discountValue: 12, // Giảm 12%
				flashSaleStock: 7,
				maxQuantityPerUser: 1,
			},
		],
	},
	{
		name: 'Back to School Laptop Deals (Tháng 8)',
		description: 'Ưu đãi laptop đặc biệt chào mùa tựu trường.',
		startDate: new Date(2025, 7, 4, 0, 0, 0), // Thứ Hai đầu tiên của tháng 8/2025 (04/08/2025)
		endDate: new Date(2025, 7, 31, 23, 59, 59), // Cuối tháng 8/2025
		isActive: true,
		productsInput: [
			{
				productSku: 'LAP-DELL-XPS13-I7-IRIS', // Laptop Dell XPS 13
				discountType: FIXED_AMOUNT,
				discountValue: 2500000, // Giảm 2.5 triệu
				flashSaleStock: 15,
				maxQuantityPerUser: 1,
			},
			{
				productSku: 'MAC-AIR-M2-13-256', // MacBook Air M2 (lại có deal)
				discountType: PERCENTAGE,
				discountValue: 7, // Giảm 7%
				flashSaleStock: 10,
				maxQuantityPerUser: 1,
			},
			// Có thể thêm SKU laptop khác nếu có trong defaultProductsData
		],
	},
	{
		name: 'Weekend Component Clearout (Tuần Sau Nữa)',
		description: 'Xả hàng linh kiện máy tính cuối tuần, giá cực sốc.',
		startDate: new Date(2025, 5, 7, 10, 0, 0), // Thứ Bảy, 07/06/2025, 10 AM
		endDate: new Date(2025, 5, 8, 22, 0, 0),   // Chủ Nhật, 08/06/2025, 10 PM
		isActive: false, // Tạm thời chưa active, admin sẽ bật
		productsInput: [
			{
				productSku: 'CPU-AMD-7800X3D', // CPU AMD
				discountType: PERCENTAGE,
				discountValue: 15, // Giảm 15%
				flashSaleStock: 8,
				maxQuantityPerUser: 1,
			},
			{
				productSku: 'RAM-COR-LPX-32G-D4-3200', // RAM Corsair DDR4
				discountType: FIXED_AMOUNT,
				discountValue: 400000, // Giảm 400k
				flashSaleStock: 20,
				maxQuantityPerUser: 2,
			},
			{
				productSku: 'GPU-AMD-RX7900XTX-24G', // GPU AMD
				discountType: PERCENTAGE,
				discountValue: 10, // Giảm 10%
				flashSaleStock: 3,
				maxQuantityPerUser: 1,
			},
		],
	},
];