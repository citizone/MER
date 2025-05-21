import { CreateAttributeDto } from '@ecommerce-attributes/dto/create-attribute.dto';

/**
 * LƯU Ý QUAN TRỌNG:
 * - 'name': Tên hiển thị của thuộc tính (ví dụ: "Màu sắc").
 * - 'key': Khóa kỹ thuật, duy nhất, dùng để lưu trữ trong object 'attributes' của sản phẩm.
 * Ví dụ: Product.attributes = { 'mau_sac': 'Đỏ', 'kich_thuoc': 'XL' }
 * ProductsService sẽ validate các 'key' này dựa trên các định nghĩa được seed từ đây.
 */
export const defaultAttributesData: CreateAttributeDto[] = [
	{
		name: 'Màu sắc',
		key: 'mau_sac',
		description: 'Màu sắc của sản phẩm (ví dụ: Đỏ, Xanh, Đen).',
	},
	{
		name: 'Kích thước',
		key: 'kich_thuoc',
		description: 'Kích thước sản phẩm (ví dụ: S, M, L, XL, 39, 40, 27 inch).',
	},
	{
		name: 'Chất liệu',
		key: 'chat_lieu',
		description: 'Chất liệu chính của sản phẩm (ví dụ: Cotton, Polyester, Da, Nhôm).',
	},
	{
		name: 'Thương hiệu',
		key: 'thuong_hieu',
		description: 'Thương hiệu của sản phẩm (ví dụ: Apple, Samsung, Dell, ASUS).',
	},
	// Thuộc tính cho máy tính và linh kiện
	{
		name: 'CPU',
		key: 'cpu',
		description: 'Loại vi xử lý (ví dụ: Intel Core i7-13700K, AMD Ryzen 9 7950X).',
	},
	{
		name: 'Dòng CPU',
		key: 'dong_cpu',
		description: 'Dòng cụ thể của CPU (ví dụ: Core i7, Ryzen 7).',
	},
	{
		name: 'Thế hệ CPU',
		key: 'the_he',
		description: 'Thế hệ của CPU (ví dụ: 13, 7000 Series).',
	},
	{
		name: 'Socket CPU',
		key: 'socket',
		description: 'Loại socket của CPU trên bo mạch chủ (ví dụ: LGA1700, AM5).',
	},
	{
		name: 'Công nghệ CPU',
		key: 'cong_nghe',
		description: 'Công nghệ đặc biệt của CPU (ví dụ: 3D V-Cache).',
	},
	{
		name: 'GPU',
		key: 'gpu',
		description: 'Loại card đồ họa / bộ xử lý đồ họa (ví dụ: NVIDIA RTX 4080, AMD RX 7900XTX).',
	},
	{
		name: 'Dòng GPU',
		key: 'dong_gpu',
		description: 'Dòng cụ thể của GPU (ví dụ: GeForce RTX 4080, Radeon RX 7900 XTX).',
	},
	{
		name: 'VRAM',
		key: 'vram',
		description: 'Dung lượng VRAM của GPU (ví dụ: 16GB GDDR6X, 24GB GDDR6).',
	},
	{
		name: 'RAM',
		key: 'ram',
		description: 'Dung lượng RAM (ví dụ: 8GB DDR4, 16GB DDR5, 32GB Unified Memory).',
	},
	{
		name: 'Dòng RAM',
		key: 'dong_ram',
		description: 'Dòng sản phẩm RAM (ví dụ: Vengeance LPX, Trident Z5 RGB).',
	},
	{
		name: 'Dung lượng RAM',
		key: 'dung_luong',
		description: 'Dung lượng cụ thể của RAM (ví dụ: 32GB (2x16GB)).',
	},
	{
		name: 'Loại RAM',
		key: 'loai_ram',
		description: 'Loại công nghệ RAM (ví dụ: DDR4, DDR5, LPDDR5).',
	},
	{
		name: 'Tốc độ Bus RAM',
		key: 'toc_do_bus',
		description: 'Tốc độ bus của RAM (ví dụ: 3200MHz, 6000MHz).',
	},
	{
		name: 'Bộ nhớ trong',
		key: 'bo_nho_trong',
		description: 'Dung lượng lưu trữ trong (ví dụ: 256GB SSD, 1TB NVMe, 2TB HDD).',
	},
	{
		name: 'Dòng SSD',
		key: 'dong_ssd',
		description: 'Dòng sản phẩm SSD (ví dụ: 980 PRO).',
	},
	{
		name: 'Chuẩn kết nối SSD',
		key: 'chuan_ket_noi',
		description: 'Chuẩn kết nối của SSD (ví dụ: NVMe PCIe 4.0, SATA III).',
	},
	{
		name: 'Loại ổ cứng',
		key: 'loai_o_cung',
		description: 'Loại ổ cứng lưu trữ (ví dụ: SSD, HDD, NVMe SSD).',
	},
	{
		name: 'Kích thước màn hình',
		key: 'kich_thuoc_man_hinh',
		description: 'Kích thước đường chéo màn hình (ví dụ: 13 inch, 15.6 inch, 27 inch).',
	},
	{
		name: 'Độ phân giải màn hình',
		key: 'do_phan_giai',
		description: 'Độ phân giải của màn hình (ví dụ: Full HD (1920x1080), 4K (3840x2160)).',
	},
	{
		name: 'Tấm nền màn hình',
		key: 'tam_nen',
		description: 'Công nghệ tấm nền màn hình (ví dụ: IPS, VA, TN, OLED).',
	},
	{
		name: 'Tần số quét',
		key: 'tan_so_quet',
		description: 'Tần số làm mới của màn hình (ví dụ: 60Hz, 120Hz, 144Hz, 240Hz).',
	},
	{
		name: 'Hệ điều hành',
		key: 'he_dieu_hanh',
		description: 'Hệ điều hành được cài đặt sẵn (ví dụ: Windows 11 Home, macOS Sonoma, Linux).',
	},
	{
		name: 'Chipset Mainboard',
		key: 'chipset',
		description: 'Chipset của bo mạch chủ (ví dụ: Z790, B650).',
	},
	{
		name: 'Hỗ trợ RAM Mainboard',
		key: 'ho_tro_ram',
		description: 'Loại RAM mà bo mạch chủ hỗ trợ (ví dụ: DDR5, DDR4).',
	},
	{
		name: 'Nguồn (PSU)', // <<< THÊM ĐỊNH NGHĨA CHO 'nguon'
		key: 'nguon',
		description: 'Thông tin chung về bộ nguồn máy tính (ví dụ: 1200W 80+ Platinum). Có thể tách thành công suất, chuẩn hiệu suất, module nếu cần chi tiết hơn.',
	},
	{
		name: 'Công suất nguồn (PSU)',
		key: 'cong_suat',
		description: 'Công suất của bộ nguồn máy tính (ví dụ: 650W, 850W, 1000W).',
	},
	{
		name: 'Chuẩn hiệu suất nguồn',
		key: 'chuan_hieu_suat',
		description: 'Chuẩn hiệu suất của bộ nguồn (ví dụ: 80+ Bronze, 80+ Gold, 80+ Platinum).',
	},
	{
		name: 'Module nguồn',
		key: 'module',
		description: 'Kiểu module của nguồn (ví dụ: Full Modular, Semi Modular, Non Modular).',
	},
	{
		name: 'Dòng Case',
		key: 'dong_case',
		description: 'Dòng sản phẩm vỏ case (ví dụ: H5 Flow, Meshify 2).',
	},
	{
		name: 'Kích thước Case',
		key: 'kich_thuoc_case',
		description: 'Kích thước của vỏ case (ví dụ: Mid-Tower, Full-Tower, ITX).',
	},
	{
		name: 'Dòng máy (PC/Laptop)',
		key: 'dong_may',
		description: 'Dòng sản phẩm cụ thể của PC hoặc Laptop (ví dụ: NUC 13 Pro Kit, Envy Desktop).',
	},
	{
		name: 'Loại Phím', // <<< THÊM ĐỊNH NGHĨA CHO 'loai_phim'
		key: 'loai_phim',
		description: 'Loại bàn phím (ví dụ: Cơ, Giả cơ, Membrane).',
	},
	{
		name: 'Loại Switch Bàn Phím',
		key: 'switch_type',
		description: 'Loại switch của bàn phím cơ (ví dụ: GX Blue Clicky, Cherry MX Red).',
	},
	{
		name: 'Layout Bàn Phím',
		key: 'layout',
		description: 'Bố cục của bàn phím (ví dụ: Full-size, TKL, 60%).',
	},
	{
		name: 'Kết nối Bàn Phím/Chuột',
		key: 'ket_noi',
		description: 'Kiểu kết nối của thiết bị ngoại vi (ví dụ: Có dây USB, Bluetooth, Wireless 2.4GHz).',
	},
	{
		name: 'Kết nối tai nghe',
		key: 'ket_noi_tai_nghe',
		description: 'Kiểu kết nối của tai nghe (ví dụ: Bluetooth, Jack 3.5mm, USB-C).',
	},
	{
		name: 'Thời lượng pin',
		key: 'thoi_luong_pin',
		description: 'Thời gian sử dụng pin ước tính của thiết bị (ví dụ: 8 giờ, 20 giờ).',
	},
];