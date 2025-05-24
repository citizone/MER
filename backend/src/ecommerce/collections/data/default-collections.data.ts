import { CreateCollectionDto } from '@ecommerce-collections/dto/create-collection.dto';

/**
 * LƯU Ý:
 * - productIds: Nên là mảng các SKU của Product.
 * Trong CollectionsSeederService, bạn sẽ tìm ID thực tế của product dựa trên SKU này.
 */
export const defaultEcommerceCollectionsData: Omit<CreateCollectionDto, 'productIds'>[] & {
	productSkus?: string[]
}[] = [
	{
		name: 'Bộ Sưu Tập Mùa Hè Rực Rỡ',
		slug: 'bst-mua-he-ruc-ro-2025',
		description: 'Những sản phẩm thời trang và phụ kiện hot nhất cho mùa hè 2025.',
		imageUrl: 'https://placehold.co/800x400/FFEB3B/000000?text=BSTMuaHe',
		productSkus: ['ATN-BSC-CT-001', 'QJN-SKN-FT-002'], // SKUs của sản phẩm
		isActive: true,
	},
	{
		name: 'Top Gaming Gear Cao Cấp',
		slug: 'top-gaming-gear-cao-cap',
		description: 'Tổng hợp các thiết bị gaming đỉnh cao dành cho game thủ chuyên nghiệp.',
		imageUrl: 'https://placehold.co/800x400/9C27B0/FFFFFF?text=GamingGearCollection',
		productSkus: ['LAP-ROG-G16-I9-4070', 'GPU-NV-RTX4080-16G', 'KEYB-LOGI-GPROXTKL'],
		isActive: true,
	},
	{
		name: 'Giải Pháp Văn Phòng Hiện Đại',
		slug: 'giai-phap-van-phong-hien-dai',
		description: 'Các sản phẩm công nghệ hỗ trợ tối đa cho công việc văn phòng hiệu quả.',
		productSkus: ['LAP-DELL-XPS13-I7-IRIS', 'AIO-HP-PAV27-I5', 'MON-DELL-U2723QE'],
		isActive: true,
	},
	{
		name: 'Bộ Sưu Tập "Tech Lover"',
		slug: 'bst-tech-lover',
		description: 'Dành cho những tín đồ yêu công nghệ với các sản phẩm mới nhất.',
		isActive: false, // Tạm thời chưa active
	},
];
