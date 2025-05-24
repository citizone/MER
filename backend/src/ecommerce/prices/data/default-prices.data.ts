import { CreatePriceDto } from '../dto/create-price.dto';

/**
 * LƯU Ý:
 * - productId: Nên là SKU của Product.
 * Trong PricesSeederService, bạn sẽ tìm ID thực tế của product dựa trên SKU này.
 */
export const defaultPricesData: Omit<CreatePriceDto, 'productId'>[] & { productSku: string }[] = [
	{
		productSku: 'ATN-BSC-CT-001', // SKU của 'Áo Thun Nam Basic Cổ Tròn'
		priceListName: 'Giá Bán Lẻ Tiêu Chuẩn',
		price: 199000,
		currency: 'VND',
		isActive: true,
	},
	{
		productSku: 'ATN-BSC-CT-001',
		priceListName: 'Giá Khuyến Mãi Cuối Tuần',
		price: 179000,
		currency: 'VND',
		startDate: new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + (6 - new Date().getDay()) % 7), // Thứ 7 tuần này
		endDate: new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + (7 - new Date().getDay()) % 7, 23, 59, 59), // Chủ nhật tuần này
		priority: 1, // Ưu tiên hơn giá base
		isActive: true,
	},
	{
		productSku: 'LAP-ROG-G16-I9-4070', // SKU của 'Laptop Gaming ROG Strix G16'
		priceListName: 'Giá Cơ Bản Laptop Gaming',
		price: 45990000,
		currency: 'VND',
		isActive: true,
	},
	{
		productSku: 'LAP-ROG-G16-I9-4070',
		priceListName: 'Giá Ưu Đãi Sinh Viên',
		price: 44500000,
		currency: 'VND',
		priority: 1,
		isActive: true,
		// (Nâng cao) Có thể thêm trường customerGroupId ở đây
	},
];
