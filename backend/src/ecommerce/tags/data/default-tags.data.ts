import { CreateTagDto } from '@ecommerce-tags/dto/create-tag.dto';

export const defaultEcommerceTagsData: CreateTagDto[] = [
	// General Ecommerce Tags
	{ name: 'Khuyến Mãi', slug: 'khuyen-mai', description: 'Các sản phẩm đang có chương trình khuyến mãi đặc biệt.' },
	{ name: 'Hàng Mới Về', slug: 'hang-moi-ve', description: 'Những sản phẩm mới nhất vừa được cập nhật.' },
	{ name: 'Bán Chạy', slug: 'ban-chay', description: 'Top những sản phẩm bán chạy nhất.' },
	{ name: 'Giá Tốt', slug: 'gia-tot', description: 'Sản phẩm có mức giá ưu đãi, cạnh tranh.' },
	{ name: 'Cao Cấp', slug: 'cao-cap', description: 'Dòng sản phẩm chất lượng cao, sang trọng.' },
	{ name: 'Thời Trang 2025', slug: 'thoi-trang-2025', description: 'Xu hướng thời trang nổi bật của năm 2025.' },
	{ name: 'Gaming Gear', slug: 'gaming-gear', description: 'Thiết bị và phụ kiện chuyên dụng cho game thủ.' },
	{ name: 'Tech Deals', slug: 'tech-deals', description: 'Các ưu đãi hấp dẫn cho sản phẩm công nghệ.' },
	{ name: 'Flash Sale', slug: 'flash-sale', description: 'Sản phẩm giảm giá trong thời gian ngắn.' },
	{ name: 'Limited Edition', slug: 'limited-edition', description: 'Phiên bản giới hạn, số lượng có hạn.' },

	// Fashion Tags
	{ name: 'Áo Thun', slug: 'ao-thun', description: 'Các loại áo thun nam, nữ.' },
	{ name: 'Basic', slug: 'basic', description: 'Phong cách thời trang cơ bản, dễ phối đồ.' },
	{ name: 'Cotton', slug: 'cotton', description: 'Sản phẩm làm từ chất liệu cotton.' },
	{ name: 'Thời Trang Nam', slug: 'thoi-trang-nam-tag', description: 'Các sản phẩm thời trang dành cho nam giới.' }, // Thêm -tag để tránh trùng slug với category
	{ name: 'Quần Jeans', slug: 'quan-jeans', description: 'Các loại quần jeans.' },
	{ name: 'Skinny Fit', slug: 'skinny-fit', description: 'Dáng quần skinny ôm sát.' },
	{ name: 'Thời Trang Nữ', slug: 'thoi-trang-nu-tag', description: 'Các sản phẩm thời trang dành cho nữ giới.' }, // Thêm -tag
	{ name: 'Co Giãn', slug: 'co-gian', description: 'Sản phẩm có chất liệu co giãn thoải mái.' },

	// Tech Accessories Tags
	{ name: 'Tai Nghe', slug: 'tai-nghe', description: 'Các loại tai nghe có dây và không dây.' },
	{ name: 'Bluetooth', slug: 'bluetooth', description: 'Thiết bị sử dụng công nghệ Bluetooth.' },
	{ name: 'Không Dây', slug: 'khong-day', description: 'Thiết bị không dây tiện lợi.' },
	{ name: 'Chống Ồn', slug: 'chong-on', description: 'Tính năng khử tiếng ồn chủ động (ANC).' },

	// Computer & Components Tags
	{ name: 'Laptop', slug: 'laptop-tag', description: 'Các loại máy tính xách tay.' }, // Thêm -tag
	{ name: 'Gaming', slug: 'gaming', description: 'Sản phẩm và thiết bị dành cho chơi game.' },
	{ name: 'ROG', slug: 'rog', description: 'Dòng sản phẩm Republic of Gamers của ASUS.' },
	{ name: 'ASUS', slug: 'asus', description: 'Sản phẩm từ thương hiệu ASUS.' },
	{ name: 'Intel Core i9', slug: 'intel-i9', description: 'Vi xử lý Intel Core i9.' },
	{ name: 'RTX 4070', slug: 'rtx-4070', description: 'Card đồ họa NVIDIA GeForce RTX 4070.' },
	{ name: 'Văn Phòng', slug: 'van-phong', description: 'Thiết bị phù hợp cho công việc văn phòng.' },
	{ name: 'Dell', slug: 'dell', description: 'Sản phẩm từ thương hiệu Dell.' },
	{ name: 'XPS', slug: 'xps', description: 'Dòng laptop cao cấp Dell XPS.' },
	{ name: 'Mỏng Nhẹ', slug: 'mong-nhe', description: 'Thiết bị có thiết kế mỏng và nhẹ.' },
	{ name: 'Intel Core i7', slug: 'intel-i7', description: 'Vi xử lý Intel Core i7.' },
	{ name: 'Apple', slug: 'apple', description: 'Sản phẩm từ thương hiệu Apple.' },
	{ name: 'MacBook Air', slug: 'macbook-air', description: 'Dòng laptop MacBook Air của Apple.' },
	{ name: 'M2 Chip', slug: 'm2-chip', description: 'Vi xử lý Apple M2.' },
	{ name: 'PC', slug: 'pc', description: 'Máy tính để bàn.' },
	{ name: 'All-in-One', slug: 'all-in-one', description: 'Máy tính tất cả trong một.' },
	{ name: 'HP', slug: 'hp', description: 'Sản phẩm từ thương hiệu HP.' },
	{ name: 'Pavilion', slug: 'pavilion', description: 'Dòng sản phẩm Pavilion của HP.' },
	{ name: 'Màn Hình Lớn', slug: 'man-hinh-lon', description: 'Thiết bị có màn hình kích thước lớn.' },
	{ name: 'CPU', slug: 'cpu-tag', description: 'Vi xử lý trung tâm.' }, // Thêm -tag
	{ name: 'Intel', slug: 'intel-brand', description: 'Thương hiệu Intel.' }, // Phân biệt với intel-i7, intel-i9
	{ name: 'Thế Hệ 13', slug: 'the-he-13', description: 'Linh kiện Intel hoặc AMD thế hệ 13.' },
	{ name: 'Socket LGA1700', slug: 'socket-lga1700', description: 'Socket CPU LGA1700.' },
	{ name: 'AMD', slug: 'amd-brand', description: 'Thương hiệu AMD.' }, // Phân biệt
	{ name: 'Ryzen 7', slug: 'ryzen-7', description: 'Vi xử lý AMD Ryzen 7.' },
	{ name: '3D V-Cache', slug: '3d-v-cache', description: 'Công nghệ 3D V-Cache của AMD.' },
	{ name: 'Socket AM5', slug: 'socket-am5', description: 'Socket CPU AM5.' },
	{ name: 'GPU', slug: 'gpu-tag', description: 'Bộ xử lý đồ họa.' }, // Thêm -tag
	{ name: 'NVIDIA', slug: 'nvidia-brand', description: 'Thương hiệu NVIDIA.' }, // Phân biệt
	{ name: 'RTX 4080', slug: 'rtx-4080', description: 'Card đồ họa NVIDIA GeForce RTX 4080.' },
	{ name: 'Card Đồ Họa', slug: 'card-do-hoa', description: 'Linh kiện card đồ họa / card màn hình.' },
	{ name: 'RX 7900 XTX', slug: 'rx-7900-xtx', description: 'Card đồ họa AMD Radeon RX 7900 XTX.' },
	{ name: 'RAM', slug: 'ram-memory', description: 'Bộ nhớ truy cập ngẫu nhiên (Memory).' }, // Thêm -memory
	{ name: 'Corsair', slug: 'corsair', description: 'Sản phẩm từ thương hiệu Corsair.' },
	{ name: 'DDR4', slug: 'ddr4', description: 'Bộ nhớ RAM chuẩn DDR4.' },
	{ name: '32GB RAM', slug: '32gb-ram', description: 'Dung lượng RAM 32GB.' }, // Cụ thể hơn
	{ name: 'Memory', slug: 'memory-tag', description: 'Liên quan đến bộ nhớ máy tính.' }, // Thêm -tag
	{ name: 'G.Skill', slug: 'gskill', description: 'Sản phẩm RAM từ thương hiệu G.Skill.' },
	{ name: 'DDR5', slug: 'ddr5', description: 'Bộ nhớ RAM chuẩn DDR5.' },
	{ name: 'RGB', slug: 'rgb', description: 'Sản phẩm có đèn LED RGB tùy chỉnh.' },
	{ name: 'SSD', slug: 'ssd-storage', description: 'Ổ cứng thể rắn (Solid State Drive).' }, // Thêm -storage
	{ name: 'Samsung', slug: 'samsung', description: 'Sản phẩm từ thương hiệu Samsung.' },
	{ name: 'NVMe', slug: 'nvme', description: 'Ổ cứng SSD chuẩn NVMe.' },
	{ name: 'PCIe 4.0', slug: 'pcie-4', description: 'Chuẩn kết nối PCIe 4.0.' },
	{ name: '1TB Storage', slug: '1tb-storage', description: 'Dung lượng lưu trữ 1TB.' }, // Cụ thể hơn
	{ name: 'Ổ Cứng', slug: 'o-cung', description: 'Linh kiện ổ cứng lưu trữ.' },
	{ name: 'Mainboard', slug: 'mainboard-tag', description: 'Bo mạch chủ máy tính.' }, // Thêm -tag
	{ name: 'Z790 Chipset', slug: 'z790-chipset', description: 'Mainboard sử dụng chipset Z790.' },
	{ name: 'WiFi 6E', slug: 'wifi-6e', description: 'Hỗ trợ chuẩn WiFi 6E.' },
	{ name: 'Bo Mạch Chủ', slug: 'bo-mach-chu-tag', description: 'Tên gọi khác của Mainboard.' }, // Thêm -tag
	{ name: 'PSU', slug: 'psu', description: 'Bộ nguồn máy tính (Power Supply Unit).' },
	{ name: 'Nguồn Máy Tính', slug: 'nguon-may-tinh', description: 'Linh kiện nguồn cho PC.' },
	{ name: '850W PSU', slug: '850w-psu', description: 'Bộ nguồn công suất 850W.' },
	{ name: '80 Plus Gold', slug: '80-plus-gold', description: 'Chứng nhận hiệu suất 80 Plus Gold.' },
	{ name: 'Full Modular', slug: 'full-modular', description: 'Nguồn có thiết kế cáp full modular.' },
	{ name: 'Case', slug: 'case-pc', description: 'Vỏ máy tính (PC Case).' }, // Thêm -pc
	{ name: 'Vỏ Máy', slug: 'vo-may', description: 'Linh kiện vỏ case cho máy tính.' },
	{ name: 'NZXT', slug: 'nzxt', description: 'Sản phẩm từ thương hiệu NZXT.' },
	{ name: 'H5 Flow', slug: 'h5-flow', description: 'Dòng case H5 Flow của NZXT.' },
	{ name: 'Mid Tower', slug: 'mid-tower', description: 'Vỏ case kích thước Mid Tower.' },
	{ name: 'ATX', slug: 'atx', description: 'Hỗ trợ mainboard chuẩn ATX.' },
	{ name: 'Acer', slug: 'acer', description: 'Sản phẩm từ thương hiệu Acer.' },
	{ name: 'Predator', slug: 'predator', description: 'Dòng sản phẩm gaming Predator của Acer.' },
	{ name: 'Máy Bộ', slug: 'may-bo', description: 'Máy tính được lắp ráp sẵn.' },
	{ name: 'Desktop', slug: 'desktop-pc', description: 'Máy tính để bàn.' }, // Thêm -pc
	{ name: 'Envy', slug: 'envy-hp', description: 'Dòng sản phẩm Envy của HP.' }, // Thêm -hp
	{ name: 'Custom Build', slug: 'custom-build', description: 'Máy tính được lắp ráp tùy chỉnh cấu hình.' },
	{ name: 'Ryzen 9', slug: 'ryzen-9', description: 'Vi xử lý AMD Ryzen 9.' },
	{ name: 'RTX 4090', slug: 'rtx-4090', description: 'Card đồ họa NVIDIA GeForce RTX 4090.' },
	{ name: 'Workstation', slug: 'workstation-pc', description: 'Máy trạm hiệu năng cao.' }, // Thêm -pc
	{ name: 'Mini PC', slug: 'mini-pc-tag', description: 'Máy tính kích thước siêu nhỏ gọn.' }, // Thêm -tag
	{ name: 'Intel NUC', slug: 'intel-nuc', description: 'Dòng Mini PC Intel NUC.' },
	{ name: 'Nhỏ Gọn', slug: 'nho-gon', description: 'Thiết bị có kích thước nhỏ, dễ di chuyển.' },
	{ name: 'HTPC', slug: 'htpc-tag', description: 'Máy tính giải trí tại gia (Home Theater PC).' }, // Thêm -tag
	{ name: 'Màn Hình', slug: 'man-hinh-tag', description: 'Các loại màn hình hiển thị.' }, // Thêm -tag
	{ name: 'UltraSharp', slug: 'ultrasharp', description: 'Dòng màn hình cao cấp UltraSharp của Dell.' },
	{ name: '4K Display', slug: '4k-display', description: 'Màn hình có độ phân giải 4K.' },
	{ name: 'IPS Panel', slug: 'ips-panel', description: 'Màn hình sử dụng tấm nền IPS.' },
	{ name: '27 inch Monitor', slug: '27-inch-monitor', description: 'Màn hình kích thước 27 inch.' },
	{ name: 'Bàn Phím Cơ', slug: 'ban-phim-co-tag', description: 'Các loại bàn phím cơ.' }, // Thêm -tag
	{ name: 'Logitech', slug: 'logitech', description: 'Sản phẩm từ thương hiệu Logitech.' },
	{ name: 'TKL Keyboard', slug: 'tkl-keyboard', description: 'Bàn phím Tenkeyless (không có cụm phím số).' },
];
