import { CreateCollectionDto } from '@ecommerce/collections/dto/create-collection.dto';

/**
 * Define a new type for the default collection data
 * that extends the DTO's omitted version and adds 'productSkus'.
 */
type DefaultCollectionData = Omit<CreateCollectionDto, 'productIds'> & {
	productSkus: string[]; // 'productSkus' is required in this default data set
};

/**
 * LƯU Ý:
 * - productIds: Nên là mảng các SKU của Product.
 * Trong CollectionsSeederService, bạn sẽ tìm ID thực tế của product dựa trên SKU này.
 */
export const defaultEcommerceCollectionsData: DefaultCollectionData[] = [
	{
		name: 'Bộ Sưu Tập Mùa Hè Rực Rỡ',
		slug: 'bst-mua-he-ruc-ro-2025',
		description: 'Những sản phẩm thời trang và phụ kiện hot nhất cho mùa hè 2025.',
		imageUrl: 'https://placehold.co/800x400/FFEB3B/000000?text=BSTMuaHe',
		productSkus: ['ATN-BSC-CT-001', 'QJN-SKN-FT-002'], // Áo Thun Nam, Quần Jeans Nữ
		isActive: true,
	},
	{
		name: 'Top Gaming Gear Cao Cấp',
		slug: 'top-gaming-gear-cao-cap',
		description: 'Tổng hợp các thiết bị gaming đỉnh cao dành cho game thủ chuyên nghiệp.',
		imageUrl: 'https://placehold.co/800x400/9C27B0/FFFFFF?text=GamingGearCollection',
		productSkus: ['LAP-ROG-G16-I9-4070', 'GPU-NV-RTX4080-16G', 'KEYB-LOGI-GPROXTKL', 'CPU-AMD-7800X3D', 'RAM-GSK-Z5-32G-D5-6000'],
		isActive: true,
	},
	{
		name: 'Giải Pháp Văn Phòng Hiện Đại',
		slug: 'giai-phap-van-phong-hien-dai',
		description: 'Các sản phẩm công nghệ hỗ trợ tối đa cho công việc văn phòng hiệu quả.',
		imageUrl: 'https://placehold.co/800x400/4CAF50/FFFFFF?text=VanPhongHienDai',
		productSkus: ['LAP-DELL-XPS13-I7-IRIS', 'AIO-HP-PAV27-I5', 'MON-DELL-U2723QE', 'MINIPC-INTEL-NUC13-I5'],
		isActive: true,
	},
	{
		name: 'Bộ Sưu Tập "Tech Lover"',
		slug: 'bst-tech-lover',
		description: 'Dành cho những tín đồ yêu công nghệ với các sản phẩm mới nhất và độc đáo.',
		imageUrl: 'https://placehold.co/800x400/03A9F4/FFFFFF?text=TechLover',
		productSkus: ['MAC-AIR-M2-13-256', 'TNB-X5-PRO', 'SSD-SS-980PRO-1TB', 'GPU-AMD-RX7900XTX-24G'],
		isActive: false, // Tạm thời chưa active
	},
	{
		name: 'Linh Kiện PC Mạnh Mẽ',
		slug: 'linh-kien-pc-manh-me',
		description: 'Tập hợp các linh kiện máy tính để bàn hiệu năng cao cho người dùng chuyên nghiệp và game thủ.',
		imageUrl: 'https://placehold.co/800x400/F44336/FFFFFF?text=LinhKienPC',
		productSkus: [
			'CPU-INTEL-13700K',
			'CPU-AMD-7800X3D',
			'GPU-NV-RTX4080-16G',
			'GPU-AMD-RX7900XTX-24G',
			'RAM-COR-LPX-32G-D4-3200',
			'RAM-GSK-Z5-32G-D5-6000',
			'SSD-SS-980PRO-1TB',
			'MB-ASUS-Z790E-WIFI',
			'PSU-COR-RM850X',
			'CASE-NZXT-H5FLOW-BLK',
		],
		isActive: true,
	},
	{
		name: 'Máy Tính Để Bàn Hoàn Chỉnh',
		slug: 'may-tinh-de-ban-hoan-chinh',
		description: 'Các cấu hình máy tính để bàn được lắp ráp sẵn, tối ưu cho nhiều nhu cầu sử dụng.',
		imageUrl: 'https://placehold.co/800x400/673AB7/FFFFFF?text=PCBuilds',
		productSkus: [
			'PC-ACER-PO5000-I7-4070TI',
			'PC-HP-ENVYDT-I5-MX450',
			'PC-CUS-R9-4090-64GB',
			'AIO-HP-PAV27-I5', // All-in-One cũng là một dạng máy tính để bàn
		],
		isActive: true,
	},
	{
		name: 'Phụ Kiện Máy Tính Thiết Yếu',
		slug: 'phu-kien-may-tinh-thiet-yeu',
		description: 'Những phụ kiện không thể thiếu để nâng cao trải nghiệm sử dụng máy tính của bạn.',
		imageUrl: 'https://placehold.co/800x400/009688/FFFFFF?text=PCPhuKien',
		productSkus: [
			'MON-DELL-U2723QE',
			'KEYB-LOGI-GPROXTKL',
			// Bạn có thể thêm SKU cho chuột, tai nghe PC, v.v. nếu có
		],
		isActive: true,
	},
	{
		name: 'Ưu Đãi Laptop Sinh Viên',
		slug: 'uu-dai-laptop-sinh-vien',
		description: 'Các mẫu laptop phù hợp cho sinh viên với mức giá tốt và cấu hình đáp ứng nhu cầu học tập, giải trí.',
		imageUrl: 'https://placehold.co/800x400/FF9800/000000?text=LaptopSinhVien',
		productSkus: [
			'LAP-DELL-XPS13-I7-IRIS', // Có thể phù hợp nếu có chương trình tốt
			'MAC-AIR-M2-13-256',
			// Thêm các SKU laptop khác có giá mềm hơn nếu có trong defaultProductsData
		],
		isActive: true,
	},
];