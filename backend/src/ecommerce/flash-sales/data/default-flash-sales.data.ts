import { CreateFlashSaleDto, FlashSaleDiscountType } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { DiscountType } from '@ecommerce/discounts/dto/create-discount.dto';

// Define a clear interface for the items within productsInput for seeding purposes
interface ProductInputForFlashSaleSeed {
	discountType: DiscountType;
	discountValue: number; // Using the enum imported in this file
	flashSaleStock: number;
	maxQuantityPerUser?: number;
	productSku: string;
}

/**
 * LƯU Ý:
 * - productsInput[].productSku: SKU của Product.
 * Trong FlashSalesSeederService, bạn sẽ tìm ID thực tế của product dựa trên SKU này.
 */
export let defaultFlashSalesData: Array<
	Omit<CreateFlashSaleDto, 'products'> & { // Properties for the flash sale event itself
	productsInput: ProductInputForFlashSaleSeed[]; // Use the explicitly defined interface here
}
>
// @ts-ignore
const { FIXED_AMOUNT, PERCENTAGE } = FlashSaleDiscountType;
defaultFlashSalesData = [
	{
		name: 'Flash Sale Giờ Vàng (12h-14h)',
		description: 'Săn deal sốc vào khung giờ vàng! Số lượng có hạn.',
		startDate: new Date(new Date().setHours(12, 0, 0, 0)), // 12:00 PM hôm nay
		endDate: new Date(new Date().setHours(14, 0, 0, 0)),   // 14:00 PM hôm nay
		isActive: true,
		productsInput: [ // This array now matches ProductInputForFlashSaleSeed[]
			{
				productSku: 'ATN-BSC-CT-001', // Áo Thun Nam Basic
				discountValue: 50,
				discountType: PERCENTAGE, // Giảm 50%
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
		name: 'Flash Sale Cuối Tuần',
		description: 'Ưu đãi đặc biệt chỉ diễn ra vào cuối tuần này.',
		startDate: new Date(new Date().setDate(new Date().getDate() + (6 - (new Date().getDay() === 0 ? 7 : new Date().getDay()) + 7) % 7)), // Next Saturday
		endDate: new Date(new Date().setDate(new Date().getDate() + (7 - (new Date().getDay() === 0 ? 7 : new Date().getDay()) + 7) % 7) + (24 * 60 * 60 * 1000 - 1)), // Next Sunday (end of day)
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
				discountValue: 30,
				flashSaleStock: 30,
				maxQuantityPerUser: 3,
			},
		],
	},
	{
		name: 'Flash Sale Sắp Diễn Ra (Test)',
		description: 'Flash sale sẽ diễn ra vào ngày mai.',
		startDate: new Date(new Date().getTime() + 24 * 60 * 60 * 1000), // Ngày mai
		endDate: new Date(new Date().getTime() + 26 * 60 * 60 * 1000),   // Ngày mai + 2 tiếng
		isActive: true,
		productsInput: [
			{
				productSku: 'CPU-INTEL-13700K',
				discountType: PERCENTAGE,
				discountValue: 10,
				flashSaleStock: 15,
			},
		],
	},
];