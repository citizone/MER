import { CreatePriceDto } from '../dto/create-price.dto';

/**
 * LƯU Ý:
 * - productId: Nên là SKU của Product.
 * Trong PricesSeederService, bạn sẽ tìm ID thực tế của product dựa trên SKU này.
 */
export const defaultPricesData: Array<Omit<CreatePriceDto, 'productId'> & { productSku: string }> = [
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
		// Thứ 7 tuần này (ví dụ: ngày 24/05/2025 là Thứ 7)
		startDate: new Date(2025, 4, 24, 0, 0, 0), // Tháng trong JS là 0-11, nên tháng 5 là 4
		// Chủ nhật tuần này (ví dụ: ngày 25/05/2025 là Chủ Nhật)
		endDate: new Date(2025, 4, 25, 23, 59, 59),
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
	// Sản phẩm mới được thêm
	{
		productSku: 'QJN-SKN-FT-002', // Quần Jeans Nữ Skinny Fit
		priceListName: 'Giá Bán Lẻ Tiêu Chuẩn',
		price: 499000,
		currency: 'VND',
		isActive: true,
	},
	{
		productSku: 'QJN-SKN-FT-002',
		priceListName: 'Giá Cuối Tuần Jeans Nữ',
		price: 449000,
		currency: 'VND',
		startDate: new Date(2025, 4, 24, 0, 0, 0), // Thứ 7 (24/05/2025)
		endDate: new Date(2025, 4, 25, 23, 59, 59),   // Chủ nhật (25/05/2025)
		priority: 1,
		isActive: true,
	},
	{
		productSku: 'TNB-X5-PRO', // Tai Nghe Bluetooth Không Dây X5
		priceListName: 'Giá Bán Lẻ Tiêu Chuẩn',
		price: 790000,
		currency: 'VND',
		isActive: true,
	},
	{
		productSku: 'LAP-DELL-XPS13-I7-IRIS', // Laptop Văn Phòng Dell XPS 13
		priceListName: 'Giá Bán Lẻ Tiêu Chuẩn',
		price: 32500000,
		currency: 'VND',
		isActive: true,
	},
	{
		productSku: 'LAP-DELL-XPS13-I7-IRIS',
		priceListName: 'Ưu Đãi Tựu Trường XPS13',
		price: 30990000,
		currency: 'VND',
		startDate: new Date(2025, 6, 1, 0, 0, 0), // 01/07/2025
		endDate: new Date(2025, 7, 31, 23, 59, 59),   // 31/08/2025
		priority: 1,
		isActive: true,
	},
	{
		productSku: 'CPU-INTEL-13700K', // CPU Intel Core i7-13700K
		priceListName: 'Giá Bán Lẻ Tiêu Chuẩn',
		price: 10500000,
		currency: 'VND',
		isActive: true,
	},
	{
		productSku: 'SSD-SS-980PRO-1TB', // SSD Samsung 980 PRO 1TB
		priceListName: 'Giá Bán Lẻ Tiêu Chuẩn',
		price: 3200000,
		currency: 'VND',
		isActive: true,
	},
	{
		productSku: 'SSD-SS-980PRO-1TB',
		priceListName: 'Flash Sale SSD Giữa Năm',
		price: 2990000,
		currency: 'VND',
		startDate: new Date(2025, 5, 15, 10, 0, 0), // 10:00 15/06/2025
		endDate: new Date(2025, 5, 16, 22, 0, 0),     // 22:00 16/06/2025
		priority: 0, // Ưu tiên cao nhất
		isActive: true,
	},
];
