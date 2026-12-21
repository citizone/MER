/**
 * Real-market seed catalogue (reform stream A): representative products
 * actually sold in Vietnam, curated from public retailer listings, plus
 * construction / real-estate articles rewritten from the topics published
 * on the user's own project site (wecons.vn/tin-tuc).
 *
 * Factual data only: product names, model codes, variant axes (colour,
 * storage, RAM, size, capacity), headline specs and observed VND prices.
 * No marketing copy, descriptions, reviews or images are copied from any
 * retailer; product descriptions and article bodies are written by MER.
 * Where a listing only exposed one variant price, sibling variants use
 * the retailer's usual step for that axis and are marked as such in
 * `REAL_SEED_METADATA.priceBasis` — they are representative, not a quote.
 *
 * Natural keys are additive (`MER-REAL-*` SKUs, `seed-real-*` orders,
 * `seed-xay-dung-*` articles) so re-seeding an existing org only adds
 * this pack and never renames or duplicates core/demo records.
 */

export type RealSourceKey =
	"thegioididong" | "phongvu" | "cellphones" | "wecons";

export const REAL_SEED_METADATA = {
	capturedAt: "2026-12-13",
	priceBasis:
		"Giá biến thể chính quan sát trực tiếp trên trang danh mục/tìm kiếm công khai của nhà bán lẻ tại ngày capturedAt; giá biến thể anh em (dung lượng/RAM/màu khác) theo bước giá thường gặp của cùng dòng máy. Giá khuyến mãi thay đổi theo chương trình, chỉ dùng làm dữ liệu mẫu vận hành.",
	contentBasis:
		"Chỉ lấy dữ kiện (tên model, thuộc tính, giá) và chủ đề bài viết; toàn bộ mô tả sản phẩm và nội dung bài viết do MER tự viết lại, không sao chép văn bản/hình ảnh của bên thứ ba.",
	sources: [
		{
			key: "thegioididong",
			label: "Thế Giới Di Động (thegioididong.com)",
			url: "https://www.thegioididong.com/dtdd",
			scope: "Điện thoại: model, RAM/dung lượng, giá bán 12/2026; gia dụng Xiaomi/Dreame qua tin ra mắt trên cùng hệ thống.",
		},
		{
			key: "phongvu",
			label: "Phong Vũ (phongvu.vn)",
			url: "https://phongvu.vn/",
			scope: "Laptop văn phòng/gaming: model, CPU/RAM/SSD, giá bán và giá niêm yết.",
		},
		{
			key: "cellphones",
			label: "CellphoneS (cellphones.com.vn)",
			url: "https://cellphones.com.vn/",
			scope: "Máy tính bảng và phụ kiện âm thanh/sạc: model, RAM/dung lượng, giá bán và giá niêm yết.",
		},
		{
			key: "wecons",
			label: "WE Construction (wecons.vn/tin-tuc) — dự án của người dùng",
			url: "https://wecons.vn/tin-tuc",
			scope: "Chủ đề/chuyên mục bài kiến trúc & xây dựng (Cẩm nang xây dựng, Xu hướng thiết kế, Thi công công trình Thương mại & Dịch vụ); nội dung viết lại hoàn toàn.",
		},
	] as const,
} as const;

export type RealFamilyKey =
	| "real-phone"
	| "real-laptop"
	| "real-tablet"
	| "real-accessory"
	| "real-home";

export interface RealVariantSpec {
	attributes: Record<string, string>;
	price: number;
	compareAtPrice?: number;
}

export interface RealProductSpec {
	/** Stable code, SKU = MER-REAL-<code>. */
	code: string;
	name: string;
	brandId: string;
	categorySlug: string;
	family: RealFamilyKey;
	source: RealSourceKey;
	warrantyMonths: number;
	/** Headline factual specs (screen, chip, battery, capacity...). */
	specs: Record<string, string>;
	variants: RealVariantSpec[];
}

const v = (
	price: number,
	compareAtPrice: number | undefined,
	attributes: Record<string, string>,
): RealVariantSpec => ({ price, compareAtPrice, attributes });

export const REAL_PRODUCTS: RealProductSpec[] = [
	// ── Điện thoại (thegioididong.com, giá 12/2026) ─────────────────────
	{
		code: "DT-IP17PM",
		name: "iPhone 17 Pro Max",
		brandId: "apple",
		categorySlug: "dien-thoai-ios",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			screenInch: "6.9",
			os: "iOS",
			network: "5G",
			sim: "nano-SIM + eSIM",
		},
		variants: [
			v(34_990_000, 39_990_000, { storage: "256GB", color: "Bạc" }),
			v(34_990_000, 39_990_000, {
				storage: "256GB",
				color: "Cam vũ trụ",
			}),
			v(40_990_000, 44_990_000, { storage: "512GB", color: "Bạc" }),
			v(47_990_000, 51_990_000, { storage: "1TB", color: "Xanh đậm" }),
		],
	},
	{
		code: "DT-IP18P",
		name: "iPhone 18 Pro",
		brandId: "apple",
		categorySlug: "dien-thoai-ios",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { screenInch: "6.3", os: "iOS", network: "5G" },
		variants: [
			v(38_990_000, undefined, {
				storage: "256GB",
				color: "Titan tự nhiên",
			}),
			v(44_990_000, undefined, { storage: "512GB", color: "Titan đen" }),
		],
	},
	{
		code: "DT-IP18PM",
		name: "iPhone 18 Pro Max",
		brandId: "apple",
		categorySlug: "dien-thoai-ios",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { screenInch: "6.9", os: "iOS", network: "5G" },
		variants: [
			v(41_990_000, undefined, {
				storage: "256GB",
				color: "Titan trắng",
			}),
			v(47_990_000, undefined, {
				storage: "512GB",
				color: "Titan tự nhiên",
			}),
		],
	},
	{
		code: "DT-IP17",
		name: "iPhone 17",
		brandId: "apple",
		categorySlug: "dien-thoai-ios",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			screenInch: "6.3",
			os: "iOS",
			network: "5G",
			refreshRate: "120Hz",
		},
		variants: [
			v(28_990_000, undefined, { storage: "256GB", color: "Đen" }),
			v(28_990_000, undefined, { storage: "256GB", color: "Trắng" }),
			v(34_990_000, undefined, { storage: "512GB", color: "Xanh lam" }),
		],
	},
	{
		code: "DT-IP16E",
		name: "iPhone 16e",
		brandId: "apple",
		categorySlug: "dien-thoai-ios",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { screenInch: "6.1", os: "iOS", network: "5G" },
		variants: [
			v(15_990_000, 17_990_000, { storage: "128GB", color: "Đen" }),
			v(18_990_000, 20_990_000, { storage: "256GB", color: "Trắng" }),
		],
	},
	{
		code: "DT-S26U",
		name: "Samsung Galaxy S26 Ultra 5G",
		brandId: "samsung",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			screenInch: "6.9",
			ram: "12GB",
			os: "Android",
			network: "5G",
			pen: "S Pen",
		},
		variants: [
			v(31_490_000, 36_990_000, { storage: "256GB", color: "Xám titan" }),
			v(34_490_000, 39_990_000, { storage: "512GB", color: "Đen titan" }),
			v(40_490_000, 45_990_000, { storage: "1TB", color: "Xám titan" }),
		],
	},
	{
		code: "DT-A57",
		name: "Samsung Galaxy A57 5G",
		brandId: "samsung",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			screenInch: "6.7",
			os: "Android",
			network: "5G",
			refreshRate: "120Hz",
		},
		variants: [
			v(12_600_000, 16_490_000, {
				ram: "12GB",
				storage: "256GB",
				color: "Xanh navy",
			}),
			v(10_990_000, 13_990_000, {
				ram: "8GB",
				storage: "128GB",
				color: "Đen",
			}),
		],
	},
	{
		code: "DT-A26",
		name: "Samsung Galaxy A26 5G",
		brandId: "samsung",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { screenInch: "6.7", os: "Android", network: "5G" },
		variants: [
			v(7_340_000, 8_390_000, {
				ram: "8GB",
				storage: "256GB",
				color: "Xanh mint",
			}),
			v(6_490_000, 7_490_000, {
				ram: "6GB",
				storage: "128GB",
				color: "Đen",
			}),
		],
	},
	{
		code: "DT-A17",
		name: "Samsung Galaxy A17",
		brandId: "samsung",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { screenInch: "6.7", os: "Android", network: "4G" },
		variants: [
			v(4_670_000, 5_690_000, {
				ram: "4GB",
				storage: "128GB",
				color: "Xanh lam",
			}),
			v(5_490_000, 6_490_000, {
				ram: "6GB",
				storage: "128GB",
				color: "Đen",
			}),
		],
	},
	{
		code: "DT-A07",
		name: "Samsung Galaxy A07",
		brandId: "samsung",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { screenInch: "6.7", os: "Android", battery: "5000mAh" },
		variants: [
			v(3_270_000, 3_890_000, {
				ram: "4GB",
				storage: "64GB",
				color: "Đen",
			}),
			v(3_890_000, 4_490_000, {
				ram: "4GB",
				storage: "128GB",
				color: "Xanh lá",
			}),
		],
	},
	{
		code: "DT-XM17T",
		name: "Xiaomi 17T 5G",
		brandId: "xiaomi",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 18,
		specs: {
			screenInch: "6.67",
			ram: "12GB",
			os: "Android",
			network: "5G",
		},
		variants: [
			v(17_490_000, 19_990_000, { storage: "256GB", color: "Đen" }),
			v(19_490_000, 21_990_000, { storage: "512GB", color: "Xanh lam" }),
		],
	},
	{
		code: "DT-RENO16P",
		name: "OPPO Reno16 Pro 5G",
		brandId: "oppo",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			screenInch: "6.78",
			ram: "12GB",
			os: "Android",
			network: "5G",
		},
		variants: [
			v(23_390_000, 25_990_000, { storage: "256GB", color: "Trắng" }),
			v(25_990_000, 28_990_000, { storage: "512GB", color: "Xám" }),
		],
	},
	{
		code: "DT-H600L",
		name: "HONOR 600 Lite",
		brandId: "honor",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { screenInch: "6.77", ram: "8GB", os: "Android" },
		variants: [
			v(9_490_000, 10_990_000, { storage: "256GB", color: "Xanh" }),
			v(9_490_000, 10_990_000, { storage: "256GB", color: "Đen" }),
		],
	},
	{
		code: "DT-RMC01",
		name: "realme C01",
		brandId: "realme",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			screenInch: "6.74",
			ram: "4GB",
			os: "Android",
			battery: "5000mAh",
		},
		variants: [
			v(5_990_000, undefined, { storage: "64GB", color: "Xanh" }),
			v(6_490_000, undefined, { storage: "128GB", color: "Đen" }),
		],
	},
	{
		code: "DT-VX500",
		name: "vivo X500 5G",
		brandId: "vivo",
		categorySlug: "dien-thoai-android",
		family: "real-phone",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			screenInch: "6.78",
			ram: "12GB",
			os: "Android",
			network: "5G",
		},
		variants: [
			v(30_990_000, 33_990_000, { storage: "256GB", color: "Đen" }),
			v(33_990_000, 36_990_000, { storage: "512GB", color: "Bạc" }),
		],
	},

	// ── Laptop (phongvu.vn) ─────────────────────────────────────────────
	{
		code: "LT-VS14",
		name: "Laptop ASUS Vivobook S14 S3407CA-SF913W",
		brandId: "asus",
		categorySlug: "laptop-van-phong",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "Intel Core Ultra 5 225H",
			screenInch: "14",
			os: "Windows 11 Home",
		},
		variants: [
			v(27_490_000, 35_990_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Bạc",
			}),
			v(31_990_000, 39_990_000, {
				ram: "32GB",
				storage: "1TB SSD",
				color: "Bạc",
			}),
		],
	},
	{
		code: "LT-V16",
		name: "Laptop ASUS Vivobook 16 X1607CA-MB387W",
		brandId: "asus",
		categorySlug: "laptop-van-phong",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "Intel Core Ultra 5 225H",
			screenInch: "16",
			weightKg: "1.8",
			os: "Windows 11 Home",
		},
		variants: [
			v(24_990_000, 33_490_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Xám",
			}),
		],
	},
	{
		code: "LT-ZB14",
		name: "Laptop ASUS Zenbook 14 UX3405CA-ST1713W",
		brandId: "asus",
		categorySlug: "laptop-van-phong",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "Intel Core Ultra 5 225H",
			screenInch: "14 OLED",
			os: "Windows 11 Home",
		},
		variants: [
			v(31_990_000, 38_990_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Xanh",
			}),
			v(36_990_000, 43_990_000, {
				ram: "32GB",
				storage: "1TB SSD",
				color: "Xanh",
			}),
		],
	},
	{
		code: "LT-V14MA",
		name: "Laptop ASUS Vivobook 14 X1404MA-EB027W",
		brandId: "asus",
		categorySlug: "laptop-van-phong",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "Intel Core 3 304",
			screenInch: "14",
			weightKg: "1.4",
			os: "Windows 11 Home",
		},
		variants: [
			v(16_990_000, 22_990_000, {
				ram: "8GB",
				storage: "512GB SSD",
				color: "Bạc",
			}),
			v(19_990_000, 25_990_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Bạc",
			}),
		],
	},
	{
		code: "LT-TUF15",
		name: "Laptop ASUS TUF Gaming A15 FA506NCG-HN329W",
		brandId: "asus",
		categorySlug: "laptop-gaming",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "AMD Ryzen 7 8845HS",
			gpu: "GeForce RTX 3050",
			screenInch: "15.6",
			weightKg: "2.3",
		},
		variants: [
			v(27_990_000, 37_490_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Xám",
			}),
		],
	},
	{
		code: "LT-IPS5",
		name: "Laptop Lenovo IdeaPad Slim 5 14AGP11",
		brandId: "lenovo",
		categorySlug: "laptop-van-phong",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "AMD Ryzen AI 7 445",
			screenInch: "14",
			os: "Windows 11 Home",
		},
		variants: [
			v(30_490_000, 32_990_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Xám",
			}),
		],
	},
	{
		code: "LT-IPS3",
		name: "Laptop Lenovo IdeaPad Slim 3 14AHP10",
		brandId: "lenovo",
		categorySlug: "laptop-van-phong",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "AMD Ryzen 5 125",
			screenInch: "14",
			os: "Windows 11 Home",
		},
		variants: [
			v(18_990_000, 25_990_000, {
				ram: "8GB",
				storage: "512GB SSD",
				color: "Xám",
			}),
			v(20_890_000, 27_990_000, {
				ram: "8GB",
				storage: "512GB SSD",
				cpu: "Ryzen 7 155",
			}),
		],
	},
	{
		code: "LT-TB14",
		name: "Laptop Lenovo ThinkBook 14 G8 IAL",
		brandId: "lenovo",
		categorySlug: "laptop-van-phong",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "Intel Core Ultra 5 135H",
			screenInch: "14",
			os: "Windows 11 Home",
		},
		variants: [
			v(31_990_000, 33_790_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Xám",
			}),
		],
	},
	{
		code: "LT-LOQ15",
		name: "Laptop Lenovo LOQ 15IRH11E",
		brandId: "lenovo",
		categorySlug: "laptop-gaming",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: { gpu: "GeForce RTX 3050", screenInch: "15.6", weightKg: "2.1" },
		variants: [
			v(24_590_000, 36_990_000, {
				cpu: "Core 5 205H",
				ram: "8GB",
				storage: "512GB SSD",
			}),
			v(28_890_000, 41_990_000, {
				cpu: "Core 5 205H",
				ram: "16GB",
				storage: "512GB SSD",
			}),
			v(26_590_000, 38_990_000, {
				cpu: "Core 7 230H",
				ram: "8GB",
				storage: "512GB SSD",
			}),
		],
	},
	{
		code: "LT-ASP7",
		name: "Laptop Acer Gaming Aspire 7 A715-59G-59RD",
		brandId: "acer",
		categorySlug: "laptop-gaming",
		family: "real-laptop",
		source: "phongvu",
		warrantyMonths: 24,
		specs: {
			cpu: "Intel Core 5 210H",
			gpu: "GeForce RTX 3050",
			screenInch: "15.6",
		},
		variants: [
			v(24_690_000, 35_990_000, {
				ram: "16GB",
				storage: "512GB SSD",
				color: "Đen",
			}),
		],
	},

	// ── Máy tính bảng (cellphones.com.vn) ───────────────────────────────
	{
		code: "TB-XMPAD7",
		name: "Xiaomi Pad 7 WiFi",
		brandId: "xiaomi",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 18,
		specs: { screenInch: "11.2", ram: "8GB", connectivity: "WiFi" },
		variants: [
			v(9_490_000, 10_990_000, { storage: "128GB", color: "Xám" }),
			v(10_990_000, 12_490_000, { storage: "256GB", color: "Xanh" }),
		],
	},
	{
		code: "TB-XMPAD8",
		name: "Xiaomi Pad 8",
		brandId: "xiaomi",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 18,
		specs: { screenInch: "11.2", ram: "8GB", connectivity: "WiFi" },
		variants: [
			v(11_990_000, undefined, { storage: "128GB", color: "Đen" }),
		],
	},
	{
		code: "TB-XMPAD8P",
		name: "Xiaomi Pad 8 Pro",
		brandId: "xiaomi",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 18,
		specs: { screenInch: "11.2", ram: "8GB", connectivity: "WiFi" },
		variants: [
			v(13_790_000, undefined, { storage: "128GB", color: "Xám" }),
			v(15_490_000, undefined, { storage: "256GB", color: "Xám" }),
		],
	},
	{
		code: "TB-RMPAD2",
		name: "Xiaomi Redmi Pad 2 WiFi",
		brandId: "xiaomi",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 18,
		specs: { screenInch: "11", ram: "4GB", connectivity: "WiFi" },
		variants: [
			v(4_290_000, 4_990_000, { storage: "64GB", color: "Xám" }),
			v(5_180_000, 5_990_000, { storage: "256GB", color: "Xanh" }),
		],
	},
	{
		code: "TB-RMPAD2P",
		name: "Xiaomi Redmi Pad 2 Pro 5G",
		brandId: "xiaomi",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 18,
		specs: { screenInch: "12.1", ram: "6GB", connectivity: "5G" },
		variants: [v(8_940_000, 9_990_000, { storage: "128GB", color: "Bạc" })],
	},
	{
		code: "TB-TABA11",
		name: "Samsung Galaxy Tab A11 WiFi",
		brandId: "samsung",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { screenInch: "8.7", ram: "4GB", connectivity: "WiFi" },
		variants: [
			v(3_690_000, 4_390_000, { storage: "64GB", color: "Xám" }),
			v(4_590_000, 5_290_000, { storage: "128GB", color: "Bạc" }),
		],
	},
	{
		code: "TB-TABS10FE",
		name: "Samsung Galaxy Tab S10 FE WiFi",
		brandId: "samsung",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 12,
		specs: {
			screenInch: "10.9",
			ram: "8GB",
			connectivity: "WiFi",
			pen: "S Pen",
		},
		variants: [
			v(11_290_000, 13_990_000, { storage: "128GB", color: "Xám" }),
			v(13_890_000, 16_190_000, {
				storage: "128GB",
				connectivity: "5G",
				color: "Xám",
			}),
		],
	},
	{
		code: "TB-TABS10L",
		name: "Samsung Galaxy Tab S10 Lite WiFi",
		brandId: "samsung",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 12,
		specs: {
			screenInch: "10.9",
			ram: "6GB",
			connectivity: "WiFi",
			pen: "S Pen",
		},
		variants: [
			v(8_990_000, 10_490_000, { storage: "128GB", color: "Đen" }),
		],
	},
	{
		code: "TB-IDEATAB",
		name: "Lenovo Idea Tab Plus",
		brandId: "lenovo",
		categorySlug: "tablet-android",
		family: "real-tablet",
		source: "cellphones",
		warrantyMonths: 12,
		specs: {
			screenInch: "12.1",
			ram: "8GB",
			battery: "10200mAh",
			connectivity: "WiFi",
			weightGram: "530",
		},
		variants: [v(9_890_000, undefined, { storage: "128GB", color: "Xám" })],
	},

	// ── Phụ kiện âm thanh & sạc (cellphones.com.vn) ─────────────────────
	{
		code: "PK-AP4",
		name: "Tai nghe Bluetooth Apple AirPods 4",
		brandId: "apple",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "True wireless", connector: "USB-C" },
		variants: [
			v(3_090_000, 3_790_000, {
				color: "Trắng",
				noiseCancelling: "Không",
			}),
		],
	},
	{
		code: "PK-AP4ANC",
		name: "Tai nghe Bluetooth Apple AirPods 4 chống ồn chủ động",
		brandId: "apple",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "True wireless", chip: "Apple H2", connector: "USB-C" },
		variants: [
			v(3_790_000, 4_990_000, { color: "Trắng", noiseCancelling: "ANC" }),
		],
	},
	{
		code: "PK-AP5",
		name: "Tai nghe Bluetooth Apple AirPods 5 sạc không dây",
		brandId: "apple",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "True wireless", connector: "USB-C" },
		variants: [
			v(3_590_000, 3_790_000, { color: "Trắng", charging: "Có dây" }),
			v(4_090_000, 4_290_000, { color: "Trắng", charging: "Không dây" }),
		],
	},
	{
		code: "PK-XM5",
		name: "Tai nghe Bluetooth True Wireless Sony WF-1000XM5",
		brandId: "sony",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: {
			kind: "True wireless",
			noiseCancelling: "ANC",
			batteryHours: "8+16",
		},
		variants: [
			v(5_390_000, 6_990_000, { color: "Đen" }),
			v(5_390_000, 6_990_000, { color: "Bạc" }),
		],
	},
	{
		code: "PK-XM6",
		name: "Tai nghe Bluetooth chụp tai Sony WH-1000XM6",
		brandId: "sony",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "Chụp tai", noiseCancelling: "ANC", batteryHours: "30" },
		variants: [
			v(9_990_000, 11_990_000, { color: "Đen" }),
			v(9_990_000, 11_990_000, { color: "Bạc" }),
		],
	},
	{
		code: "PK-WFC510",
		name: "Tai nghe Bluetooth True Wireless Sony WF-C510",
		brandId: "sony",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "True wireless" },
		variants: [
			v(685_000, 1_690_000, { color: "Đen" }),
			v(890_000, 1_690_000, { color: "Trắng" }),
		],
	},
	{
		code: "PK-JBLTP3",
		name: "Tai nghe Bluetooth True Wireless JBL Tour Pro 3",
		brandId: "jbl",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "True wireless", noiseCancelling: "ANC" },
		variants: [v(4_940_000, 5_990_000, { color: "Đen" })],
	},
	{
		code: "PK-JBL530",
		name: "Tai nghe Bluetooth chụp tai JBL Tune 530BT",
		brandId: "jbl",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "Chụp tai" },
		variants: [
			v(990_000, 1_290_000, { color: "Đen" }),
			v(990_000, 1_290_000, { color: "Trắng" }),
		],
	},
	{
		code: "PK-R50I",
		name: "Tai nghe Bluetooth True Wireless Anker Soundcore R50i",
		brandId: "anker",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "True wireless", batteryHours: "10+30" },
		variants: [
			v(350_000, 525_000, { color: "Đen" }),
			v(350_000, 525_000, { color: "Trắng" }),
		],
	},
	{
		code: "PK-R60I",
		name: "Tai nghe Bluetooth True Wireless Anker Soundcore R60i NC",
		brandId: "anker",
		categorySlug: "tai-nghe",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { kind: "True wireless", noiseCancelling: "ANC" },
		variants: [v(650_000, 990_000, { color: "Đen" })],
	},
	{
		code: "PK-UG45W",
		name: "Củ sạc Ugreen GaN 45W USB-C",
		brandId: "ugreen",
		categorySlug: "sac-cap-du-phong",
		family: "real-accessory",
		source: "cellphones",
		warrantyMonths: 12,
		specs: { power: "45W", connector: "USB-C", technology: "GaN" },
		variants: [v(290_000, 490_000, { color: "Đen" })],
	},

	// ── Gia dụng (thegioididong.com — tin ra mắt Xiaomi/Dreame) ─────────
	{
		code: "GD-DRX60",
		name: "Robot hút bụi lau nhà Dreame X60 Ultra",
		brandId: "dreame",
		categorySlug: "may-hut-bui",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 24,
		specs: { suctionPa: "36000", kind: "Robot hút bụi lau nhà" },
		variants: [
			v(29_990_000, undefined, { version: "X60 Ultra", color: "Trắng" }),
			v(36_990_000, undefined, { version: "X60 Master", color: "Trắng" }),
		],
	},
	{
		code: "GD-DRPT60",
		name: "Nồi chiên không dầu Dreame Tasti PT60",
		brandId: "dreame",
		categorySlug: "noi-com-noi-chien",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 24,
		specs: { kind: "Nồi chiên không dầu", temperature: "60-200°C" },
		variants: [v(3_990_000, undefined, { color: "Đen" })],
	},
	{
		code: "GD-XMS60",
		name: "Robot hút bụi Xiaomi Robot Vacuum S60",
		brandId: "xiaomi",
		categorySlug: "may-hut-bui",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: {
			suctionPa: "28000",
			battery: "5200mAh",
			navigation: "LDS LiDAR",
		},
		variants: [
			v(5_990_000, 7_490_000, { version: "S60", color: "Trắng" }),
			v(6_490_000, 8_490_000, { version: "S60+", color: "Trắng" }),
		],
	},
	{
		code: "GD-XMAP6",
		name: "Máy lọc không khí Xiaomi Mijia Air Purifier 6 Plus",
		brandId: "xiaomi",
		categorySlug: "quat-may-loc-khong-khi",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { cadr: "810 m3/h", coverage: "91 m2" },
		variants: [v(12_990_000, undefined, { color: "Trắng" })],
	},
	{
		code: "GD-XMW8",
		name: "Máy giặt Xiaomi Mijia Front Load Washer 8kg",
		brandId: "xiaomi",
		categorySlug: "may-giat-say",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 24,
		specs: { capacity: "8kg", depthMm: "421", doorType: "Cửa trước" },
		variants: [v(7_990_000, 9_990_000, { color: "Trắng" })],
	},
	{
		code: "GD-XMWD12",
		name: "Máy giặt sấy Xiaomi Mijia Front Load Washer Dryer Pro 12.5kg",
		brandId: "xiaomi",
		categorySlug: "may-giat-say",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 24,
		specs: { capacity: "Giặt 12.5kg / Sấy 8kg", doorType: "Cửa trước" },
		variants: [v(16_990_000, 19_990_000, { color: "Xám" })],
	},
	{
		code: "GD-XMTRI",
		name: "Máy giặt sấy 3 lồng Xiaomi Mijia Tri-Drum Washer Dryer Pro 14.5kg",
		brandId: "xiaomi",
		categorySlug: "may-giat-say",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 36,
		specs: { capacity: "14.5kg", drums: "3 lồng độc lập" },
		variants: [v(39_990_000, 44_990_000, { color: "Trắng" })],
	},
	{
		code: "GD-XMFR560",
		name: "Tủ lạnh Xiaomi Mijia Refrigerator Pro Multi-Door 560L",
		brandId: "xiaomi",
		categorySlug: "tu-lanh",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 24,
		specs: { capacity: "560L", doorType: "Multi door 4 cánh" },
		variants: [v(39_990_000, 44_990_000, { color: "Xám" })],
	},
	{
		code: "GD-XMVAC4",
		name: "Máy hút bụi cầm tay Xiaomi Mijia Vacuum Cleaner 4",
		brandId: "xiaomi",
		categorySlug: "may-hut-bui",
		family: "real-home",
		source: "thegioididong",
		warrantyMonths: 12,
		specs: { kind: "Máy hút bụi không dây" },
		variants: [
			v(3_790_000, 5_350_000, { version: "4C", color: "Trắng" }),
			v(7_490_000, 10_490_000, { version: "4", color: "Trắng" }),
			v(10_590_000, 14_850_000, { version: "4 Pro", color: "Xám" }),
		],
	},
];

// ── Bài viết xây dựng & bất động sản (chủ đề wecons.vn, viết lại) ──────

export interface RealArticleSpec {
	slug: string;
	title: string;
	/** cam-nang-xay-dung | xu-huong-thiet-ke | thi-cong-thuong-mai | bat-dong-san */
	category: string;
	summary: string;
	/** Original MER body: paragraphs separated by blank lines. */
	body: string;
	status: "published" | "in_review" | "draft";
}

export const REAL_ARTICLES: RealArticleSpec[] = [
	{
		slug: "seed-xay-dung-vat-lieu-hoan-thien-dang-dau-tu",
		title: "Vật liệu hoàn thiện cao cấp: hạng mục nào đáng đầu tư trước?",
		category: "xu-huong-thiet-ke",
		summary:
			"Không phải cứ đắt là đáng tiền: cách xếp thứ tự ưu tiên cho đá, gỗ, kính và thiết bị vệ sinh theo tần suất sử dụng và chi phí thay thế về sau.",
		body: "Khi ngân sách hoàn thiện bị giới hạn, nguyên tắc dễ áp dụng nhất là đầu tư theo tần suất chạm: sàn, tay nắm, mặt bếp và thiết bị vệ sinh là những bề mặt dùng mỗi ngày, xuống cấp nhanh nhất và cũng tốn kém nhất khi phải thay giữa chừng. Ngược lại, trần trang trí hay ốp tường điểm nhấn ít chịu mài mòn, có thể chọn vật liệu tầm trung mà vẫn giữ được cảm giác cao cấp nếu thi công phẳng, mạch đều và ánh sáng được tính đúng.\n\nMột cách chia ngân sách thực tế là dành phần lớn cho ba nhóm: bề mặt chịu nước (khu vệ sinh, bếp), bề mặt chịu lực và va đập (sàn, cầu thang, mặt bàn), và hệ phụ kiện chuyển động (bản lề, ray trượt, khóa). Đây là nơi chênh lệch chất lượng thể hiện rõ nhất sau vài năm sử dụng, trong khi màu sắc hay hoa văn chỉ là yếu tố thị giác ban đầu.\n\nTrước khi chốt vật liệu, hãy yêu cầu nhà thầu lập bảng so sánh theo từng hạng mục gồm: đơn giá vật liệu, chi phí thi công, tuổi thọ dự kiến và điều kiện bảo hành. Bảng này giúp chủ nhà nhìn thấy tổng chi phí sở hữu thay vì chỉ so giá mua, và là căn cứ để cắt giảm đúng chỗ khi cần cân đối lại dự toán.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-cong-nang-khach-san",
		title: "Thiết kế công năng khách sạn: bố trí mặt bằng để vận hành hiệu quả",
		category: "thi-cong-thuong-mai",
		summary:
			"Tỷ lệ diện tích phòng nghỉ, hành lang, khu hậu cần và luồng di chuyển của khách/nhân viên quyết định chi phí vận hành của khách sạn trong nhiều năm.",
		body: "Một mặt bằng khách sạn tốt bắt đầu từ việc tách rõ ba luồng: khách lưu trú, nhân viên phục vụ và hàng hóa hậu cần. Khi ba luồng này cắt nhau ở thang máy hay hành lang, thời gian chờ tăng, tiếng ồn lan vào phòng nghỉ và việc kiểm soát an ninh trở nên khó hơn. Vì vậy, vị trí lõi thang, kho đồ vải và phòng kỹ thuật theo tầng cần được chốt ngay từ giai đoạn ý tưởng, trước khi chia phòng.\n\nTỷ lệ diện tích cũng cần tính theo mô hình kinh doanh: khách sạn lưu trú ngắn ngày cần sảnh và khu ăn sáng gọn nhưng quay vòng nhanh; khách sạn nghỉ dưỡng lại dành nhiều diện tích cho tiện ích. Sai lầm thường gặp là sao chép mặt bằng của dự án khác mà không đối chiếu số phòng, hạng sao mục tiêu và nhân sự vận hành dự kiến.\n\nỞ bước thiết kế chi tiết, hãy kiểm tra các chỉ số vận hành: khoảng cách từ thang máy tới phòng xa nhất, số phòng trên một nhân viên buồng phòng, vị trí đặt máy giặt đồ vải và đường đi của xe đẩy. Những con số này ảnh hưởng trực tiếp tới chi phí nhân công và trải nghiệm khách, quan trọng không kém hình thức mặt tiền.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-van-phong-tron-goi-du-toan",
		title: "Thiết kế thi công văn phòng trọn gói: đọc dự toán sao cho không phát sinh",
		category: "thi-cong-thuong-mai",
		summary:
			"Dự toán văn phòng thường đội chi phí ở điện, mạng, điều hòa và đồ nội thất đóng sẵn. Cách bóc tách bảng báo giá để so sánh các nhà thầu trên cùng một mặt bằng.",
		body: "Báo giá thi công văn phòng theo mét vuông chỉ hữu ích khi các nhà thầu cùng tính trên một phạm vi công việc. Muốn so sánh công bằng, chủ đầu tư nên yêu cầu bảng dự toán bóc tách theo nhóm: tháo dỡ và hoàn thiện thô, trần-sàn-vách, điện và chiếu sáng, mạng và camera, điều hòa thông gió, nội thất và biển hiệu. Mỗi nhóm cần ghi rõ chủng loại vật liệu, đơn vị tính và khối lượng, tránh các dòng gộp chung kiểu trọn gói không kiểm chứng được.\n\nBa hạng mục hay phát sinh nhất là hệ điện-mạng (thay đổi vị trí bàn làm việc kéo theo ổ cắm và điểm mạng), điều hòa (công suất theo số người và thiết bị tỏa nhiệt) và nội thất đóng theo kích thước phòng. Chốt sơ đồ bố trí nhân sự và danh sách thiết bị trước khi ký hợp đồng sẽ giảm phần lớn các phát sinh này.\n\nCuối cùng, hãy đưa vào hợp đồng các mốc nghiệm thu theo giai đoạn, điều kiện thanh toán gắn với tiến độ thực tế và thời gian bảo hành cho từng nhóm hạng mục. Một dự toán minh bạch cộng với nghiệm thu theo mốc giúp văn phòng bàn giao đúng ngày khai trương mà không phải đánh đổi chất lượng.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-toa-nha-cho-thue-toi-uu-loi-nhuan",
		title: "Thiết kế tòa nhà cho thuê: tối ưu lợi nhuận theo từng giai đoạn đầu tư",
		category: "bat-dong-san",
		summary:
			"Diện tích cho thuê hiệu quả, chi phí vận hành và khả năng chia nhỏ mặt bằng là ba biến số quyết định tỷ suất sinh lời của tòa nhà cho thuê.",
		body: "Lợi nhuận của tòa nhà cho thuê không chỉ đến từ giá thuê mỗi mét vuông, mà từ tỷ lệ diện tích cho thuê được trên tổng diện tích sàn xây dựng. Lõi thang, hành lang, phòng kỹ thuật và khu vệ sinh chung càng gọn, phần diện tích sinh lời càng lớn. Tuy nhiên, cắt giảm quá mức các không gian này sẽ làm giảm trải nghiệm của khách thuê và khó cho thuê ở phân khúc cao.\n\nGiai đoạn đầu tư nên tính theo vòng đời: kết cấu và hệ kỹ thuật chính (điện, nước, điều hòa trung tâm, phòng cháy) cần đầu tư đúng ngay từ đầu vì thay thế sau này rất tốn kém và gián đoạn khai thác. Ngược lại, hoàn thiện nội thất từng tầng có thể làm theo giai đoạn, bám theo tốc độ lấp đầy thực tế để giảm áp lực vốn.\n\nKhả năng chia nhỏ mặt bằng là yếu tố giữ giá trị lâu dài: một sàn có thể chia thành nhiều đơn vị thuê với đồng hồ điện nước riêng, lối đi và vệ sinh độc lập sẽ linh hoạt trước biến động thị trường hơn nhiều so với sàn chỉ phù hợp một khách thuê lớn duy nhất.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-quiet-luxury",
		title: "Quiet Luxury trong kiến trúc: sang trọng từ tỷ lệ và vật liệu thật",
		category: "xu-huong-thiet-ke",
		summary:
			"Phong cách sang trọng tinh tế không dựa vào chi tiết phô trương mà vào tỷ lệ không gian, vật liệu tự nhiên và tay nghề hoàn thiện.",
		body: "Quiet Luxury là cách tiếp cận trong đó cảm giác cao cấp đến từ những thứ khó nhìn thấy ngay: chiều cao trần hợp lý, nhịp cửa sổ đều, mạch đá thẳng hàng và bề mặt gỗ được xử lý mịn. Bảng màu thường thu về các tông trung tính ấm, để chất liệu tự lên tiếng thay vì họa tiết.\n\nĐiểm khó của phong cách này nằm ở thi công: khi không có chi tiết trang trí che khuyết điểm, mọi sai lệch về phẳng, thẳng và khe hở đều lộ rõ. Vì vậy ngân sách cần ưu tiên cho đội thi công hoàn thiện và vật liệu thật ở các bề mặt chính, thay vì dàn trải cho nhiều món đồ trang trí.\n\nVới nhà ở tại Việt Nam, Quiet Luxury hợp với gia chủ muốn không gian bền dáng theo thời gian và ít phải sửa chữa theo trào lưu. Kết hợp thêm giải pháp chống nóng, thông gió tự nhiên sẽ giúp vẻ tinh tế đi cùng sự thoải mái thực tế trong khí hậu nóng ẩm.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-japandi",
		title: "Phong cách Japandi: cân bằng giữa tối giản Nhật Bản và ấm áp Bắc Âu",
		category: "xu-huong-thiet-ke",
		summary:
			"Japandi kết hợp sự ngăn nắp của Nhật với vật liệu ấm của Scandinavian, phù hợp căn hộ và nhà phố diện tích vừa.",
		body: "Japandi lấy từ Nhật Bản tinh thần tối giản, tôn trọng khoảng trống và vật liệu tự nhiên; từ Bắc Âu lấy tông màu ấm, ánh sáng dịu và cảm giác tiện nghi. Kết quả là không gian ít đồ nhưng không lạnh, mỗi món nội thất đều có lý do tồn tại và vị trí cố định.\n\nĐể áp dụng hiệu quả, hãy bắt đầu từ hệ lưu trữ âm tường và nội thất thấp, gọn, giúp mặt sàn thoáng và dễ vệ sinh. Gỗ sáng màu, vải lanh, giấy và gốm thủ công là những chất liệu chủ đạo; tránh bóng loáng và kim loại lạnh chiếm diện tích lớn.\n\nSai lầm phổ biến là chỉ mua đồ theo phong cách mà không xử lý ánh sáng và màu tường: Japandi cần nền trung tính ấm và ánh sáng nhiều lớp (trần, điểm, hắt) mới đạt được độ sâu. Khi nền đã đúng, số lượng đồ trang trí cần thiết thực ra rất ít.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-indochine",
		title: "Phong cách Indochine: dấu ấn Đông Dương trong nhà ở hiện đại",
		category: "xu-huong-thiet-ke",
		summary:
			"Gạch bông, mây tre, gỗ tối màu và họa tiết kỷ hà là ngôn ngữ Indochine; cách tiết chế để không gian không bị nặng nề.",
		body: "Indochine là sự giao thoa giữa kiến trúc Pháp cổ và vật liệu, khí hậu bản địa: trần cao, cửa chớp, gạch bông, mây tre đan và gỗ màu trầm. Phong cách này đặc biệt hợp với biệt thự và nhà phố muốn giữ nét hoài cổ nhưng vẫn tiện nghi theo chuẩn sống hiện nay.\n\nChìa khóa là tiết chế: chọn một vài điểm nhấn đậm chất Đông Dương như sàn gạch bông ở sảnh, vách mây ở phòng khách hoặc hệ cửa gỗ chớp, còn lại giữ nền sáng và nội thất đương đại. Nếu mọi bề mặt đều mang họa tiết, không gian sẽ rối và nhanh lỗi thời.\n\nVề kỹ thuật, vật liệu tự nhiên như mây, tre, gỗ cần xử lý chống mối mọt và ẩm mốc kỹ càng trong khí hậu Việt Nam. Đưa yêu cầu này vào hồ sơ thi công và bảo hành ngay từ đầu sẽ tránh chi phí sửa chữa sau vài mùa mưa.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-hien-dai-nhiet-doi",
		title: "Kiến trúc hiện đại nhiệt đới: mát, sáng và bền trong khí hậu nóng ẩm",
		category: "xu-huong-thiet-ke",
		summary:
			"Mái che nắng, lam chắn, sân trong và thông gió chéo là bộ giải pháp giúp nhà hiện đại ở Việt Nam giảm phụ thuộc điều hòa.",
		body: "Hiện đại nhiệt đới không chỉ là hình thức mái dốc hay vật liệu gỗ, mà là cách tổ chức nhà để đón gió, tránh nắng gắt và thoát nước mưa tốt. Hướng nhà, vị trí mở cửa và độ sâu mái hiên quyết định phần lớn cảm giác mát mẻ, trước khi cần đến bất kỳ thiết bị cơ điện nào.\n\nCác giải pháp hiệu quả gồm lam chắn nắng phía tây, ban công sâu tạo bóng đổ, sân trong hoặc giếng trời kéo gió xuyên nhà, và vật liệu mặt ngoài chịu mưa nắng tốt. Cây xanh quanh nhà cũng là một lớp điều hòa tự nhiên nếu được bố trí đúng phía nắng.\n\nKhi làm việc với kiến trúc sư, gia chủ nên yêu cầu phân tích nắng gió theo hướng đất cụ thể thay vì áp mẫu có sẵn. Cùng một mẫu nhà đặt ở hai hướng khác nhau sẽ cho trải nghiệm nhiệt hoàn toàn khác, và chi phí điện điều hòa chênh lệch đáng kể theo năm.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-art-deco",
		title: "Phong cách Art Deco: hình học, kim loại và điểm nhấn thị giác mạnh",
		category: "xu-huong-thiet-ke",
		summary:
			"Art Deco dùng đường nét kỷ hà, đá và kim loại ánh vàng để tạo cảm giác sang trọng; phù hợp sảnh, phòng khách và không gian thương mại.",
		body: "Art Deco nhận diện qua các họa tiết hình học đối xứng, quạt tia, đường cong bo góc và vật liệu bóng như đá cẩm thạch, kính, kim loại mạ vàng. Phong cách này tạo ấn tượng mạnh ngay từ sảnh vào, nên thường được chọn cho khách sạn, nhà hàng và phòng khách biệt thự.\n\nĐể không bị phô, hãy giới hạn bảng màu ở hai đến ba tông chính và để họa tiết tập trung vào một số bề mặt điểm nhấn như vách tivi, quầy lễ tân hoặc thảm. Phần còn lại giữ phẳng và sáng để mắt có chỗ nghỉ.\n\nChi phí của Art Deco nằm ở gia công chi tiết: nẹp kim loại, đá cắt họa tiết và đèn trang trí đặt riêng đều cần bản vẽ thi công kỹ và thợ tay nghề cao. Dự trù thời gian sản xuất các hạng mục này trong tiến độ chung để tránh chờ đợi cuối công trình.",
		status: "in_review",
	},
	{
		slug: "seed-xay-dung-toi-gian",
		title: "Phong cách tối giản: ít đồ hơn nhưng đòi hỏi kỷ luật lưu trữ cao hơn",
		category: "xu-huong-thiet-ke",
		summary:
			"Tối giản không phải là trống trải: nó cần hệ tủ âm, quy ước cất đồ và vật liệu chất lượng để không gian luôn gọn.",
		body: "Một không gian tối giản đẹp là kết quả của việc giấu đi sự bừa bộn một cách có hệ thống: tủ âm tường, ngăn kéo chia nhỏ, khu vực đệm ở lối vào cho giày dép và đồ dùng hằng ngày. Nếu thiếu hệ lưu trữ này, nhà tối giản sẽ nhanh chóng trở thành nhà trống mà vẫn bừa.\n\nVề màu sắc và vật liệu, tối giản ưu tiên nền sáng, ít tương phản và bề mặt liền mạch. Chính vì ít chi tiết, chất lượng hoàn thiện như mạch gạch, khe tủ và độ phẳng của sơn quyết định cảm nhận cuối cùng.\n\nTrước khi theo đuổi phong cách này, gia đình nên rà soát thói quen sinh hoạt thật: số lượng đồ lưu trữ, nhu cầu làm việc tại nhà, trẻ nhỏ hay thú cưng. Thiết kế tối giản tốt là thiết kế khớp với thói quen đó, không phải bản sao của một căn hộ mẫu.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-kien-truc-hieu-suat-cao",
		title: "Kiến trúc hiệu suất cao: đo được năng lượng, ánh sáng và chất lượng không khí",
		category: "cam-nang-xay-dung",
		summary:
			"Thay vì nói chung về nhà xanh, kiến trúc hiệu suất cao đặt chỉ số cụ thể cho điện năng, chiếu sáng tự nhiên và thông gió ngay từ thiết kế.",
		body: "Kiến trúc hiệu suất cao bắt đầu bằng việc đặt mục tiêu đo được: mức tiêu thụ điện trên mỗi mét vuông, tỷ lệ diện tích nhận đủ ánh sáng tự nhiên ban ngày, và lưu lượng gió tươi cho từng phòng. Các mục tiêu này chi phối lựa chọn hướng nhà, tỷ lệ kính, vật liệu bao che và hệ điều hòa.\n\nỞ khí hậu nóng ẩm, bao che là hạng mục quan trọng nhất: mái và tường phía tây cần cách nhiệt, kính cần hệ số hấp thụ nhiệt thấp và lam che nắng bên ngoài hiệu quả hơn rèm bên trong. Đầu tư đúng vào bao che thường hoàn vốn qua tiền điện nhanh hơn nhiều thiết bị công nghệ đắt tiền.\n\nSau khi bàn giao, việc đo kiểm thực tế như nhiệt độ phòng, độ ẩm và điện năng theo tháng giúp chủ nhà biết công trình có đạt mục tiêu hay không, đồng thời là dữ liệu để tinh chỉnh vận hành. Đây là khác biệt giữa một công trình được gọi là xanh và một công trình thực sự hiệu quả.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-tan-co-dien",
		title: "Phong cách tân cổ điển: phào chỉ tiết chế cho nhà phố và biệt thự",
		category: "xu-huong-thiet-ke",
		summary:
			"Tân cổ điển giữ tỷ lệ và phào chỉ của cổ điển nhưng giảm chi tiết rườm rà, phù hợp gu sang trọng bền dáng.",
		body: "Tân cổ điển là lựa chọn cân bằng cho gia chủ thích vẻ trang trọng của kiến trúc cổ điển nhưng muốn không gian nhẹ và dễ bảo trì hơn. Đặc trưng nằm ở trục đối xứng, phào chỉ tường và trần được tiết chế, cùng nội thất đường cong mềm trên nền màu kem, trắng ấm.\n\nTỷ lệ là yếu tố quyết định: phào chỉ quá to trong phòng trần thấp sẽ gây nặng nề, trong khi phào quá nhỏ lại mất tác dụng. Kiến trúc sư cần vẽ mặt đứng nội thất theo đúng kích thước phòng để cân đối các mảng tường trước khi thi công.\n\nVề chi phí, tân cổ điển thường cao hơn hiện đại ở phần phào chỉ, sơn hiệu ứng và nội thất đặt đóng. Bù lại, phong cách này ít lỗi thời, giữ giá trị thẩm mỹ lâu và phù hợp nhiều thế hệ trong cùng một ngôi nhà.",
		status: "published",
	},
	{
		slug: "seed-xay-dung-dia-trung-hai",
		title: "Phong cách Địa Trung Hải: vòm cong, màu đất và đời sống hướng ra sân vườn",
		category: "xu-huong-thiet-ke",
		summary:
			"Tường trắng, ngói đất nung, cửa vòm và sân trong là ngôn ngữ Địa Trung Hải; lưu ý chống thấm khi áp dụng tại Việt Nam.",
		body: "Kiến trúc Địa Trung Hải gợi cảm giác nghỉ dưỡng với tường vữa trắng hoặc màu cát, mái ngói đất nung, cửa sổ vòm và không gian sống mở ra sân, ban công. Phong cách này hợp với biệt thự vườn, homestay và nhà hàng muốn tạo trải nghiệm thư giãn.\n\nKhi đưa về Việt Nam, cần xử lý kỹ chống thấm cho tường vữa và mái ngói trong mùa mưa kéo dài, đồng thời chọn vật liệu thay thế chịu ẩm tốt cho các chi tiết trang trí ngoài trời. Màu sơn ngoại thất nên dùng loại chống rêu mốc để giữ vẻ sáng sau nhiều năm.\n\nNội thất đi kèm thường là gỗ mộc, mây tre, vải lanh và gốm thủ công với bảng màu đất ấm. Giữ số lượng màu nhấn vừa phải sẽ giúp không gian giữ được sự mộc mạc đặc trưng thay vì trở nên sặc sỡ.",
		status: "draft",
	},
];
