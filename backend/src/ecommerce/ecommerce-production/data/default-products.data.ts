import { CreateProductDto } from '@ecommerce-production/dto/create-ecommerce-production.dto'; // Đảm bảo đường dẫn này đúng

/**
 * LƯU Ý QUAN TRỌNG VỀ categoryId:
 * Các giá trị categoryId dưới đây là các SLUGS của danh mục.
 * Trong ProductsSeederService, chúng ta sẽ dùng các slug này để tìm ID thực tế
 * của danh mục đã được CategoriesSeederService tạo ra trước đó.
 */

export const defaultProductsData: CreateProductDto[] = [
	{
		name: 'Áo Thun Nam Basic Cổ Tròn',
		description: 'Áo thun nam basic chất liệu cotton thoáng mát, phù hợp mặc hàng ngày.',
		price: 199000,
		sku: 'ATN-BSC-CT-001',
		stockQuantity: 150,
		categoryId: 'thoi-trang-nam', // Sử dụng slug của category
		attributes: { // <<< THÊM ATTRIBUTES
			mau_sac: 'Đen',
			kich_thuoc: 'L',
			chat_lieu: 'Cotton 100%',
		},
		tags: ['áo thun', 'basic', 'cotton', 'nam'],
		images: [
			{ url: 'https://placehold.co/600x400/E6E6E6/7A7A7A?text=AoThunNam1', altText: 'Áo thun nam màu đen' },
			{ url: 'https://placehold.co/600x400/DEDEDE/6B6B6B?text=AoThunNam2', altText: 'Áo thun nam màu trắng' },
		],
		weight: 0.2,
		dimensions: { length: 30, width: 25, height: 2 },
		isActive: true,
	},
	{
		name: 'Quần Jeans Nữ Skinny Fit',
		description: 'Quần jeans nữ dáng skinny tôn dáng, chất liệu co giãn thoải mái.',
		price: 499000,
		sku: 'QJN-SKN-FT-002',
		stockQuantity: 80,
		categoryId: 'thoi-trang-nu', // Sử dụng slug
		attributes: {
			mau_sac: 'Xanh Đậm',
			kich_thuoc: '28',
			chat_lieu: 'Jean co giãn',
		},
		tags: ['quần jeans', 'skinny', 'nữ', 'co giãn'],
		images: [{
			url: 'https://placehold.co/600x400/F0F0F0/5C5C5C?text=QuanJeansNu1',
			altText: 'Quần jeans nữ xanh đậm',
		}],
		isActive: true,
	},
	{
		name: 'Tai Nghe Bluetooth Không Dây X5',
		description: 'Tai nghe bluetooth chống ồn, thời lượng pin lên đến 20 giờ.',
		price: 790000,
		sku: 'TNB-X5-PRO',
		stockQuantity: 50,
		categoryId: 'phu-kien-cong-nghe', // Sử dụng slug
		attributes: {
			mau_sac: 'Đen',
			thuong_hieu: 'SoundMax',
			thoi_luong_pin: '20 giờ',
		},
		tags: ['tai nghe', 'bluetooth', 'không dây', 'chống ồn'],
		isActive: false,
	},
	// Sản phẩm Máy tính & Linh kiện
	{
		name: 'Laptop Gaming ROG Strix G16',
		description: 'Laptop gaming hiệu năng cao với CPU Intel Core i9 thế hệ 13 và GPU NVIDIA RTX 4070.',
		price: 45990000,
		sku: 'LAP-ROG-G16-I9-4070',
		stockQuantity: 25,
		categoryId: 'laptop', // Sử dụng slug
		attributes: {
			mau_sac: 'Xám Đen',
			ram: '32GB DDR5',
			bo_nho_trong: '1TB NVMe SSD',
			cpu: 'Intel Core i9-13980HX',
			gpu: 'NVIDIA GeForce RTX 4070 8GB',
			thuong_hieu: 'ASUS ROG',
		},
		tags: ['laptop', 'gaming', 'rog', 'asus', 'i9', 'rtx 4070'],
		images: [{
			url: 'https://placehold.co/600x400/333333/FFFFFF?text=ROGStrixG16',
			altText: 'Laptop ROG Strix G16',
		}],
		isActive: true,
	},
	{
		name: 'Laptop Văn Phòng Dell XPS 13',
		description: 'Laptop mỏng nhẹ, sang trọng, màn hình InfinityEdge, lý tưởng cho công việc văn phòng và di chuyển.',
		price: 32500000,
		sku: 'LAP-DELL-XPS13-I7-IRIS',
		stockQuantity: 40,
		categoryId: 'laptop', // Sử dụng slug
		attributes: {
			mau_sac: 'Bạc',
			ram: '16GB LPDDR5',
			bo_nho_trong: '512GB NVMe SSD',
			cpu: 'Intel Core i7-1360P',
			thuong_hieu: 'Dell',
		},
		tags: ['laptop', 'văn phòng', 'dell', 'xps', 'mỏng nhẹ', 'i7'],
		images: [{ url: 'https://placehold.co/600x400/CCCCCC/000000?text=DellXPS13', altText: 'Laptop Dell XPS 13' }],
		isActive: true,
	},
	{
		name: 'MacBook Air M2 13 inch',
		description: 'MacBook Air với chip M2 mạnh mẽ, thiết kế không quạt, thời lượng pin ấn tượng.',
		price: 28990000,
		sku: 'MAC-AIR-M2-13-256',
		stockQuantity: 30,
		categoryId: 'laptop', // Sử dụng slug
		attributes: {
			mau_sac: 'Space Gray',
			ram: '8GB Unified Memory',
			bo_nho_trong: '256GB SSD',
			cpu: 'Apple M2',
			thuong_hieu: 'Apple',
		},
		tags: ['laptop', 'apple', 'macbook air', 'm2', 'mỏng nhẹ'],
		images: [{ url: 'https://placehold.co/600x400/F5F5F7/1D1D1F?text=MacBookAirM2', altText: 'MacBook Air M2' }],
		isActive: true,
	},
	{
		name: 'PC All-in-One HP Pavilion 27',
		description: 'Máy tính tất cả trong một với màn hình 27 inch Full HD, thiết kế hiện đại cho không gian làm việc gọn gàng.',
		price: 18790000,
		sku: 'AIO-HP-PAV27-I5',
		stockQuantity: 15,
		categoryId: 'may-tinh-de-ban', // Sử dụng slug
		attributes: {
			mau_sac: 'Trắng',
			ram: '16GB DDR4',
			bo_nho_trong: '512GB SSD + 1TB HDD',
			cpu: 'Intel Core i5-12400T',
			kich_thuoc_man_hinh: '27 inch',
			thuong_hieu: 'HP',
		},
		tags: ['pc', 'all-in-one', 'hp', 'pavilion', 'màn hình lớn'],
		images: [{
			url: 'https://placehold.co/600x400/E0E0E0/333333?text=HPPavilionAIO',
			altText: 'PC All-in-One HP Pavilion 27',
		}],
		isActive: true,
	},
	{
		name: 'CPU Intel Core i7-13700K',
		description: 'Vi xử lý Intel Core i7 thế hệ 13, hiệu năng mạnh mẽ cho gaming và làm việc đa nhiệm.',
		price: 10500000,
		sku: 'CPU-INTEL-13700K',
		stockQuantity: 50,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Intel',
			dong_cpu: 'Core i7',
			the_he: '13',
			socket: 'LGA1700',
		},
		tags: ['cpu', 'intel', 'core i7', 'thế hệ 13', 'socket 1700'],
		images: [{
			url: 'https://placehold.co/400x400/0071C5/FFFFFF?text=i7-13700K',
			altText: 'CPU Intel Core i7-13700K',
		}],
		isActive: true,
	},
	{
		name: 'CPU AMD Ryzen 7 7800X3D',
		description: 'Vi xử lý AMD Ryzen 7 với công nghệ 3D V-Cache, tối ưu cho trải nghiệm gaming đỉnh cao.',
		price: 11200000,
		sku: 'CPU-AMD-7800X3D',
		stockQuantity: 45,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'AMD',
			dong_cpu: 'Ryzen 7',
			cong_nghe: '3D V-Cache',
			socket: 'AM5',
		},
		tags: ['cpu', 'amd', 'ryzen 7', '3d v-cache', 'socket am5'],
		images: [{
			url: 'https://placehold.co/400x400/ED1C24/FFFFFF?text=Ryzen7800X3D',
			altText: 'CPU AMD Ryzen 7 7800X3D',
		}],
		isActive: true,
	},
	{
		name: 'GPU NVIDIA GeForce RTX 4080 16GB',
		description: 'Card đồ họa NVIDIA RTX 4080 với 16GB VRAM, mang lại hiệu suất vượt trội cho game 4K và Ray Tracing.',
		price: 32000000,
		sku: 'GPU-NV-RTX4080-16G',
		stockQuantity: 20,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'NVIDIA',
			dong_gpu: 'GeForce RTX 4080',
			vram: '16GB GDDR6X',
		},
		tags: ['gpu', 'nvidia', 'rtx 4080', 'card đồ họa', 'gaming'],
		images: [{ url: 'https://placehold.co/600x400/76B900/FFFFFF?text=RTX4080', altText: 'GPU NVIDIA RTX 4080' }],
		isActive: true,
	},
	{
		name: 'GPU AMD Radeon RX 7900 XTX 24GB',
		description: 'Card đồ họa AMD Radeon RX 7900 XTX với 24GB VRAM, đối thủ nặng ký trong phân khúc cao cấp.',
		price: 28500000,
		sku: 'GPU-AMD-RX7900XTX-24G',
		stockQuantity: 18,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'AMD',
			dong_gpu: 'Radeon RX 7900 XTX',
			vram: '24GB GDDR6',
		},
		tags: ['gpu', 'amd', 'rx 7900 xtx', 'card đồ họa', 'gaming'],
		images: [{ url: 'https://placehold.co/600x400/FF0000/FFFFFF?text=RX7900XTX', altText: 'GPU AMD RX 7900 XTX' }],
		isActive: true,
	},
	{
		name: 'RAM Corsair Vengeance LPX 32GB (2x16GB) DDR4 3200MHz',
		description: 'Bộ nhớ RAM DDR4 hiệu suất cao, dung lượng 32GB cho đa nhiệm mượt mà.',
		price: 2800000,
		sku: 'RAM-COR-LPX-32G-D4-3200',
		stockQuantity: 60,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Corsair',
			dong_ram: 'Vengeance LPX',
			dung_luong: '32GB (2x16GB)',
			loai_ram: 'DDR4',
			toc_do_bus: '3200MHz',
		},
		tags: ['ram', 'corsair', 'ddr4', '32gb', 'memory'],
		images: [{
			url: 'https://placehold.co/400x300/1B1B1B/FFFFFF?text=CorsairRAMDDR4',
			altText: 'RAM Corsair Vengeance LPX DDR4',
		}],
		isActive: true,
	},
	{
		name: 'RAM G.Skill Trident Z5 RGB 32GB (2x16GB) DDR5 6000MHz',
		description: 'Bộ nhớ RAM DDR5 tốc độ cao với LED RGB, tối ưu cho các hệ thống mới nhất.',
		price: 4500000,
		sku: 'RAM-GSK-Z5-32G-D5-6000',
		stockQuantity: 35,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'G.Skill',
			dong_ram: 'Trident Z5 RGB',
			dung_luong: '32GB (2x16GB)',
			loai_ram: 'DDR5',
			toc_do_bus: '6000MHz',
		},
		tags: ['ram', 'gskill', 'ddr5', '32gb', 'rgb', 'memory'],
		images: [{
			url: 'https://placehold.co/400x300/C0C0C0/000000?text=GSkillRAMDDR5',
			altText: 'RAM G.Skill Trident Z5 DDR5',
		}],
		isActive: true,
	},
	{
		name: 'SSD Samsung 980 PRO 1TB NVMe PCIe 4.0',
		description: 'Ổ cứng SSD NVMe tốc độ cực cao, dung lượng 1TB, lý tưởng cho game và ứng dụng nặng.',
		price: 3200000,
		sku: 'SSD-SS-980PRO-1TB',
		stockQuantity: 70,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Samsung',
			dong_ssd: '980 PRO',
			dung_luong: '1TB',
			chuan_ket_noi: 'NVMe PCIe 4.0',
		},
		tags: ['ssd', 'samsung', 'nvme', 'pcie 4.0', '1tb', 'ổ cứng'],
		images: [{
			url: 'https://placehold.co/400x300/00A9E0/FFFFFF?text=Samsung980PRO',
			altText: 'SSD Samsung 980 PRO 1TB',
		}],
		isActive: true,
	},
	{
		name: 'Mainboard ASUS ROG Strix Z790-E Gaming WiFi',
		description: 'Bo mạch chủ cao cấp socket LGA1700, hỗ trợ CPU Intel thế hệ 12/13, DDR5, PCIe 5.0, WiFi 6E.',
		price: 12500000,
		sku: 'MB-ASUS-Z790E-WIFI',
		stockQuantity: 22,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'ASUS ROG',
			chipset: 'Z790',
			socket: 'LGA1700',
			ho_tro_ram: 'DDR5',
		},
		tags: ['mainboard', 'asus', 'rog', 'z790', 'ddr5', 'wifi 6e', 'bo mạch chủ'],
		images: [{
			url: 'https://placehold.co/500x500/E81123/FFFFFF?text=ASUSZ790E',
			altText: 'Mainboard ASUS ROG Strix Z790-E',
		}],
		isActive: true,
	},
	{
		name: 'Nguồn Corsair RM850x 850W 80+ Gold Full Modular',
		description: 'Bộ nguồn công suất 850W, chuẩn 80+ Gold, thiết kế full modular cho quản lý cáp dễ dàng.',
		price: 3500000,
		sku: 'PSU-COR-RM850X',
		stockQuantity: 40,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Corsair',
			cong_suat: '850W',
			chuan_hieu_suat: '80+ Gold',
			module: 'Full Modular',
		},
		tags: ['psu', 'nguồn', 'corsair', '850w', '80 plus gold', 'full modular'],
		images: [{
			url: 'https://placehold.co/400x400/FFD700/000000?text=CorsairRM850x',
			altText: 'Nguồn Corsair RM850x',
		}],
		isActive: true,
	},
	{
		name: 'Vỏ Case NZXT H5 Flow Mid-Tower',
		description: 'Vỏ case máy tính Mid-Tower với thiết kế tối ưu luồng gió, mặt kính cường lực.',
		price: 2200000,
		sku: 'CASE-NZXT-H5FLOW-BLK',
		stockQuantity: 30,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'NZXT',
			dong_case: 'H5 Flow',
			mau_sac: 'Đen',
			kich_thuoc_case: 'Mid-Tower',
		},
		tags: ['case', 'vỏ máy', 'nzxt', 'h5 flow', 'mid tower', 'atx'],
		images: [{
			url: 'https://placehold.co/500x500/1A1A1A/FFFFFF?text=NZXTH5Flow',
			altText: 'Vỏ Case NZXT H5 Flow',
		}],
		isActive: true,
	},
	{
		name: 'PC Gaming Predator Orion 5000',
		description: 'Máy bộ gaming Predator Orion 5000, cấu hình mạnh mẽ, thiết kế hầm hố, sẵn sàng chiến mọi tựa game.',
		price: 55000000,
		sku: 'PC-ACER-PO5000-I7-4070TI',
		stockQuantity: 10,
		categoryId: 'may-tinh-de-ban', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Acer Predator',
			cpu: 'Intel Core i7-13700F',
			gpu: 'NVIDIA GeForce RTX 4070 Ti',
			ram: '32GB DDR5',
			bo_nho_trong: '1TB NVMe SSD',
		},
		tags: ['pc', 'gaming', 'acer', 'predator', 'máy bộ', 'desktop'],
		images: [{
			url: 'https://placehold.co/600x600/00ADEF/FFFFFF?text=PredatorOrion',
			altText: 'PC Gaming Predator Orion 5000',
		}],
		isActive: true,
	},
	{
		name: 'PC Văn Phòng HP Envy Desktop',
		description: 'Máy bộ văn phòng HP Envy, hiệu năng ổn định, thiết kế thanh lịch, phù hợp cho công việc và giải trí nhẹ nhàng.',
		price: 21000000,
		sku: 'PC-HP-ENVYDT-I5-MX450',
		stockQuantity: 20,
		categoryId: 'may-tinh-de-ban', // Sử dụng slug
		attributes: {
			thuong_hieu: 'HP',
			cpu: 'Intel Core i5-12400',
			gpu: 'NVIDIA GeForce MX450', // Hoặc Intel Iris Xe
			ram: '16GB DDR4',
			bo_nho_trong: '512GB SSD',
		},
		tags: ['pc', 'văn phòng', 'hp', 'envy', 'máy bộ', 'desktop'],
		images: [{
			url: 'https://placehold.co/600x600/999999/FFFFFF?text=HPEnvyDesktop',
			altText: 'PC Văn Phòng HP Envy Desktop',
		}],
		isActive: true,
	},
	{
		name: 'PC Đồ Họa Custom Ryzen 9 RTX 4090',
		description: 'Máy bộ custom build cho đồ họa chuyên nghiệp, render video, với CPU Ryzen 9 và GPU RTX 4090.',
		price: 85000000,
		sku: 'PC-CUS-R9-4090-64GB',
		stockQuantity: 5,
		categoryId: 'may-tinh-de-ban', // Sử dụng slug
		attributes: {
			cpu: 'AMD Ryzen 9 7950X',
			gpu: 'NVIDIA GeForce RTX 4090 24GB',
			ram: '64GB DDR5 6000MHz',
			bo_nho_trong: '2TB NVMe Gen4 SSD + 4TB HDD',
			nguon: '1200W 80+ Platinum',
		},
		tags: ['pc', 'đồ họa', 'custom build', 'ryzen 9', 'rtx 4090', 'workstation'],
		images: [{ url: 'https://placehold.co/600x600/4A4A4A/FFFFFF?text=PCDOHOA', altText: 'PC Đồ Họa Custom' }],
		isActive: true,
	},
	{
		name: 'Mini PC Intel NUC 13 Pro',
		description: 'Máy tính mini nhỏ gọn, hiệu năng cao với Intel Core i5 thế hệ 13, phù hợp cho văn phòng, HTPC.',
		price: 15500000,
		sku: 'MINIPC-INTEL-NUC13-I5',
		stockQuantity: 28,
		categoryId: 'may-tinh-de-ban', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Intel',
			dong_may: 'NUC 13 Pro Kit',
			cpu: 'Intel Core i5-1340P',
			ram: 'Hỗ trợ tối đa 64GB DDR4 (chưa kèm)',
			bo_nho_trong: 'Hỗ trợ M.2 NVMe SSD (chưa kèm)',
		},
		tags: ['mini pc', 'intel nuc', 'nhỏ gọn', 'htpc', 'văn phòng'],
		images: [{
			url: 'https://placehold.co/400x400/0068B5/FFFFFF?text=IntelNUC13',
			altText: 'Mini PC Intel NUC 13 Pro',
		}],
		isActive: true,
	},
	{
		name: 'Màn Hình Dell UltraSharp U2723QE 27 inch 4K',
		description: 'Màn hình 27 inch độ phân giải 4K, công nghệ IPS Black, màu sắc chính xác cho công việc đồ họa.',
		price: 13500000,
		sku: 'MON-DELL-U2723QE',
		stockQuantity: 33,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Dell',
			kich_thuoc: '27 inch',
			do_phan_giai: '4K (3840 x 2160)',
			tam_nen: 'IPS Black',
			tan_so_quet: '60Hz',
		},
		tags: ['màn hình', 'dell', 'ultrasharp', '4k', 'ips', '27 inch', 'đồ họa'],
		images: [{
			url: 'https://placehold.co/600x400/BFBFBF/000000?text=DellU2723QE',
			altText: 'Màn Hình Dell U2723QE',
		}],
		isActive: true,
	},
	{
		name: 'Bàn Phím Cơ Logitech G Pro X TKL',
		description: 'Bàn phím cơ tenkeyless (TKL) chuyên game, switch có thể thay nóng, LED RGB Lightsync.',
		price: 3200000,
		sku: 'KEYB-LOGI-GPROXTKL',
		stockQuantity: 40,
		categoryId: 'linh-kien-may-tinh', // Sử dụng slug
		attributes: {
			thuong_hieu: 'Logitech G',
			loai_phim: 'Cơ (Mechanical)',
			switch_type: 'GX Blue Clicky (có thể thay)', // Hoặc GX Red, GX Brown
			layout: 'TKL (Tenkeyless)',
			ket_noi: 'Có dây (USB)',
		},
		tags: ['bàn phím cơ', 'logitech', 'gaming', 'tkl', 'rgb'],
		images: [{
			url: 'https://placehold.co/500x300/00B1F0/000000?text=LogiGProX',
			altText: 'Bàn Phím Logitech G Pro X TKL',
		}],
		isActive: true,
	},
];
