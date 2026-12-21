/**
 * Deterministic rich-seed generator (MER dashboard seed, workstream 1).
 *
 * Pure data generation: no domain-service imports, no Math.random, no
 * Date.now. Every generated value derives from a fixed seed string and
 * the entity index, so the same profile + anchor always produces the
 * same dataset, and re-running the seeder is idempotent by natural key.
 * Dates are deterministic offsets from an anchor (the seeder passes the
 * run date; tests pass a fixed anchor).
 *
 * The taxonomy and operating patterns are inspired by large Vietnamese
 * retailers (deep category tree, branch/warehouse network, POS + web +
 * marketplace + social + B2B channels, flash sales, vouchers, platform
 * fees, COD/credit receivables). All product names, descriptions and
 * people are original/generated; brand names are factual identifiers
 * only. No copied marketing text, no images.
 *
 * Industry demo pack (additive): on top of the core retail dataset the
 * generator appends a clearly labelled demo slice for cosmetics,
 * furniture, F&B, real estate (deposit packages), services, auto care,
 * construction materials and women's fashion. The pack uses its own
 * natural keys (`MER-DEMO-*` SKUs, `cus-demo-*` customers,
 * `seed-demo-*` orders/purchase orders), so re-running the seeder on an
 * already-seeded org only adds the new industries and never renames or
 * duplicates core records. Demo records are labelled "[Demo]" /
 * "demo-nganh-hang" and must never be presented as real customers,
 * products or achievements.
 *
 * Real-market pack (additive, reform stream A): representative products
 * actually sold in Vietnam (phones, laptops, tablets, accessories, home
 * appliances) curated in `./real-catalog.ts` from public listings of
 * thegioididong.com, phongvu.vn and cellphones.com.vn — factual names,
 * variant axes, specs and observed VND prices only, with source +
 * capture date stamped into every product's attributeValues. Own natural
 * keys (`MER-REAL-*` SKUs, `seed-real-*` orders, `seed-real-po-*`
 * purchase orders) so re-seeding an existing org only adds this pack;
 * core/demo generation, order keys and PO chunking stay byte-stable.
 */

import { REAL_PRODUCTS, REAL_SEED_METADATA } from "./real-catalog";

export {
	REAL_ARTICLES,
	REAL_PRODUCTS,
	REAL_SEED_METADATA,
} from "./real-catalog";

export type SeedProfileName = "small" | "large";

export interface SeedProfileConfig {
	products: number;
	customers: number;
	orders: number;
	companies: number;
	warehouses: number;
	/** Business-history window the orders are spread over. */
	historyDays: number;
	/** Industry demo pack: products generated per industry family. */
	industryProductsPerFamily: number;
	/** Industry demo pack: orders over industry products only. */
	industryOrders: number;
	/** Industry demo pack: extra demo-labelled customers. */
	industryCustomers: number;
	/** Real-market pack: orders over the curated real catalogue only. */
	realOrders: number;
}

/** Demo industries shown in admin so prospects can picture each flow. */
export interface DemoIndustry {
	key: string;
	name: string;
	/** Root category slugs that belong to this industry. */
	rootSlugs: string[];
}

export const DEMO_INDUSTRIES: DemoIndustry[] = [
	{
		key: "ban-le",
		name: "Bán lẻ tổng hợp",
		rootSlugs: [
			"dien-thoai",
			"may-tinh-bang",
			"laptop-may-tinh",
			"gia-dung",
			"am-thanh-thiet-bi-deo",
			"thuc-pham",
			"do-uong",
			"cham-soc-ca-nhan",
			"me-be",
			"the-thao",
			"suc-khoe",
			"van-phong-pham",
			"thu-cung",
		],
	},
	{ key: "thoi-trang", name: "Thời trang", rootSlugs: ["thoi-trang"] },
	{ key: "dien-may", name: "Điện máy", rootSlugs: ["dien-may"] },
	{ key: "my-pham", name: "Mỹ phẩm & làm đẹp", rootSlugs: ["my-pham"] },
	{ key: "noi-that", name: "Nội thất", rootSlugs: ["noi-that"] },
	{ key: "fnb", name: "F&B — Nhà hàng & quán", rootSlugs: ["fnb"] },
	{ key: "bat-dong-san", name: "Bất động sản", rootSlugs: ["bat-dong-san"] },
	{ key: "dich-vu", name: "Dịch vụ & đặt lịch", rootSlugs: ["dich-vu"] },
	{ key: "o-to-xe-may", name: "Ô tô & xe máy", rootSlugs: ["o-to-xe-may"] },
	{
		key: "xay-dung",
		name: "Xây dựng & vật liệu",
		rootSlugs: ["xay-dung-vat-lieu"],
	},
];

const INDUSTRY_BY_ROOT_SLUG = new Map(
	DEMO_INDUSTRIES.flatMap((industry) =>
		industry.rootSlugs.map((slug) => [slug, industry.key] as const),
	),
);

export const SEED_PROFILES: Record<SeedProfileName, SeedProfileConfig> = {
	// Practical default: rich taxonomy, ~1/10 of the large transactions.
	small: {
		products: 80,
		customers: 160,
		orders: 280,
		companies: 4,
		warehouses: 4,
		historyDays: 90,
		industryProductsPerFamily: 6,
		industryOrders: 140,
		industryCustomers: 56,
		realOrders: 120,
	},
	// Dashboard stress profile: thousands of transactional records.
	large: {
		products: 380,
		customers: 1_150,
		orders: 2_400,
		companies: 7,
		warehouses: 8,
		historyDays: 90,
		industryProductsPerFamily: 12,
		industryOrders: 420,
		industryCustomers: 112,
		realOrders: 360,
	},
};

export function resolveSeedProfile(value: string | undefined): SeedProfileName {
	const normalized = value?.trim().toLowerCase();
	if (normalized === undefined || normalized === "") return "small";
	if (normalized === "small" || normalized === "large") return normalized;
	throw new Error(
		`MER_SEED_PROFILE must be "small" or "large", got: ${value}`,
	);
}

export const SEED_GENERATOR_SEED = "mer-rich-seed-v1";
export const DAY_MS = 86_400_000;

// ── Deterministic PRNG ────────────────────────────────────────────────

function hashSeed(text: string): number {
	// FNV-1a 32-bit.
	let hash = 0x811c9dc5;
	for (let i = 0; i < text.length; i += 1) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

/** mulberry32 PRNG; one stream per entity keeps generation prefix-stable. */
export class SeededRandom {
	private state: number;

	constructor(seedText: string) {
		this.state = hashSeed(seedText) || 0x9e3779b9;
	}

	next(): number {
		this.state = (this.state + 0x6d2b79f5) >>> 0;
		let t = this.state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
	}

	int(min: number, max: number): number {
		return min + Math.floor(this.next() * (max - min + 1));
	}

	range(min: number, max: number): number {
		return min + this.next() * (max - min);
	}

	chance(probability: number): boolean {
		return this.next() < probability;
	}

	pick<T>(items: readonly T[]): T {
		const item = items[Math.floor(this.next() * items.length)];
		if (item === undefined) throw new Error("pick from empty list");
		return item;
	}

	weighted<T>(entries: readonly (readonly [T, number])[]): T {
		const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
		let roll = this.next() * total;
		for (const [value, weight] of entries) {
			roll -= weight;
			if (roll <= 0) return value;
		}
		const last = entries[entries.length - 1];
		if (!last) throw new Error("weighted pick from empty list");
		return last[0];
	}
}

function rngFor(kind: string, index: number): SeededRandom {
	return new SeededRandom(`${SEED_GENERATOR_SEED}:${kind}:${index}`);
}

function roundTo(value: number, step: number): number {
	return Math.max(step, Math.round(value / step) * step);
}

// ── Generated entity types ────────────────────────────────────────────

export interface GeneratedCategory {
	slug: string;
	name: string;
	parentSlug?: string;
	description: string;
	/** Demo industry this category belongs to (see DEMO_INDUSTRIES). */
	industryKey: string;
}

export interface GeneratedBrand {
	id: string;
	name: string;
}

export interface GeneratedCompany {
	code: string;
	name: string;
	city: string;
	parentCode?: string;
}

export interface GeneratedWarehouse {
	code: string;
	name: string;
	city: string;
	companyCode: string;
	kind: "central" | "branch" | "store";
}

export type StockState =
	| "normal"
	| "low"
	| "out"
	| "overstock"
	| "reserved"
	| "damaged"
	| "expired"
	| "near-expiry";

export interface GeneratedVariant {
	sku: string;
	attributes: Record<string, string>;
	price: number;
	compareAtPrice?: number;
	/** Null = intentionally missing cost (dashboard action queue). */
	costPrice: number | null;
	barcode: string;
	condition: "new" | "used";
	grading?: "A" | "B" | "C" | "D";
	warrantyMonths: number;
	stockState: StockState;
}

export interface GeneratedProduct {
	sku: string;
	name: string;
	brandId: string;
	brandName: string;
	categorySlug: string;
	description: string;
	tags: string[];
	baseUnit: string;
	unitConversions: { unit: string; factor: number }[];
	attributeValues: Record<string, string>;
	condition: "new" | "used";
	warrantyMonths: number;
	family: string;
	/** Demo industry key (see DEMO_INDUSTRIES). */
	industryKey: string;
	/** True for the additive industry demo pack (`MER-DEMO-*` SKUs). */
	isIndustryDemo: boolean;
	/** Advanced-warehouse zone code this family is stored in. */
	zoneCode: string;
	perishable: boolean;
	variants: GeneratedVariant[];
}

export interface GeneratedCustomer {
	key: string;
	name: string;
	type: "individual" | "business";
	phone: string;
	email: string;
	taxCode?: string;
	address: string;
	city: string;
	segment: string;
	isStudent: boolean;
}

export interface GeneratedSupplier {
	code: string;
	name: string;
	taxCode: string;
	phone: string;
	email: string;
	address: string;
	paymentTermDays: number;
	leadTimeDays: number;
	/** Product-family group this supplier distributes. */
	group: string;
}

export type GeneratedChannel = "pos" | "web" | "marketplace" | "social" | "b2b";

export type GeneratedOrderStatus =
	| "completed"
	| "delivered"
	| "confirmed"
	| "shipping"
	| "pending"
	| "cancelled"
	| "returned"
	| "refunded"
	| "partially-returned"
	| "invoiced";

export type GeneratedPaymentState = "paid" | "unpaid" | "partial" | "overdue";

export interface GeneratedOrderLine {
	sku: string;
	quantity: number;
	unitPrice: number;
	discountAmount: number;
	costPrice: number | null;
}

export interface GeneratedOrder {
	/** Natural key, e.g. seed-rich-pos-000123. */
	key: string;
	channel: GeneratedChannel;
	status: GeneratedOrderStatus;
	paymentState: GeneratedPaymentState;
	paymentMethod: "cash" | "card" | "bank-transfer" | "cod" | "credit";
	/** Deterministic business date (anchor - dayOffset + intraday). */
	businessDateMs: number;
	dayOffset: number;
	customerKey: string;
	warehouseCode: string;
	lines: GeneratedOrderLine[];
	subtotal: number;
	discountTotal: number;
	total: number;
	/** Lines returned for returned/refunded/partially-returned POS orders. */
	returnLines: { sku: string; quantity: number }[];
	refundAmount: number;
	fees: {
		platform: number;
		affiliate: number;
		shipping: number;
		ads: number;
		card: number;
	};
	voucherCode?: string;
	campaignKey?: string;
}

export interface GeneratedStockPlanEntry {
	sku: string;
	warehouseCode: string;
	/**
	 * Units to receive as opening stock before orders run:
	 * net issued demand + finalOnHand - replenishmentQty + damagedQty.
	 */
	openingQty: number;
	/** Expected on-hand after all seeded orders/returns/adjustments. */
	finalOnHand: number;
	/** Received replenishment-PO quantity included in finalOnHand. */
	replenishmentQty: number;
	state: StockState;
	lowStockThreshold: number;
	/** Quantity to reserve after orders (state = reserved). */
	reserveQty: number;
	/** Quantity written off as damaged after orders. */
	damagedQty: number;
	/** Expired-lot quantity received inside openingQty (state = expired). */
	expiredLotQty: number;
	/**
	 * Near-expiry lot quantity received inside openingQty. This includes
	 * the quantity FEFO will consume for seeded issues, so the desired
	 * near-expiry quantity remains in the lot after orders run.
	 */
	nearExpiryLotQty: number;
	lotExpiryOffsetDays?: number;
}

export interface GeneratedPurchaseOrder {
	key: string;
	supplierCode: string;
	warehouseCode: string;
	status:
		"draft" | "approved" | "partially-received" | "received" | "cancelled";
	lines: {
		sku: string;
		quantity: number;
		unitCost: number;
		vatRate: number;
	}[];
	/** Fraction of each line received for partially-received orders. */
	receiveFraction: number;
	/** Deterministic business-date offset for the payable. */
	dayOffset: number;
	paymentState: GeneratedPaymentState;
	/** True when these lines are the opening stock (skip direct receipt). */
	sourcesOpeningStock: boolean;
}

export interface GeneratedCampaign {
	key: string;
	name: string;
	type: "promotion" | "flash-sale";
	channels: string[];
	status: "draft" | "active" | "paused" | "ended";
	startOffsetDays: number;
	endOffsetDays: number;
	priority: number;
	budgetCap: number;
	rules: {
		kind: "percent" | "fixed" | "gift" | "bundle" | "payment-method";
		percentOff?: number;
		fixedOff?: number;
		maxDiscount?: number;
		minSubtotal?: number;
		productSkus?: string[];
		giftSku?: string;
		giftQuantity?: number;
		paymentMethod?: string;
	}[];
}

export interface GeneratedVoucher {
	code: string;
	campaignKey?: string;
	discountKind: "percent" | "fixed";
	percentOff?: number;
	fixedOff?: number;
	maxDiscount?: number;
	minSubtotal?: number;
	maxUses: number;
	startOffsetDays: number;
	endOffsetDays: number;
}

export interface GeneratedFlashItem {
	campaignKey: string;
	sku: string;
	campaignPrice: number;
	quota: number;
}

export interface GeneratedDataset {
	profile: SeedProfileName;
	config: SeedProfileConfig;
	anchorMs: number;
	industries: DemoIndustry[];
	categories: GeneratedCategory[];
	brands: GeneratedBrand[];
	companies: GeneratedCompany[];
	warehouses: GeneratedWarehouse[];
	zones: { warehouseCode: string; code: string; name: string }[];
	products: GeneratedProduct[];
	customers: GeneratedCustomer[];
	suppliers: GeneratedSupplier[];
	orders: GeneratedOrder[];
	stockPlan: GeneratedStockPlanEntry[];
	purchaseOrders: GeneratedPurchaseOrder[];
	campaigns: GeneratedCampaign[];
	vouchers: GeneratedVoucher[];
	flashItems: GeneratedFlashItem[];
	segments: { name: string; description: string }[];
	tags: { slug: string; name: string }[];
	/** Real-market pack provenance + size (see real-catalog.ts). */
	realCatalog: {
		products: number;
		variants: number;
		orders: number;
		capturedAt: string;
		sources: readonly {
			key: string;
			label: string;
			url: string;
			scope: string;
		}[];
	};
}

// ── Taxonomy ──────────────────────────────────────────────────────────

type CategoryNode = [slug: string, name: string, children?: CategoryNode[]];

const CATEGORY_TREE: CategoryNode[] = [
	[
		"dien-thoai",
		"Điện thoại",
		[
		["dien-thoai-android", "Điện thoại Android"],
		["dien-thoai-ios", "Điện thoại iOS"],
		["dien-thoai-pho-thong", "Điện thoại phổ thông"],
			[
				"phu-kien-dien-thoai",
				"Phụ kiện điện thoại",
				[
			["op-lung-bao-da", "Ốp lưng & bao da"],
			["sac-cap-du-phong", "Sạc, cáp & pin dự phòng"],
				],
			],
		],
	],
	[
		"may-tinh-bang",
		"Máy tính bảng",
		[
			["tablet-android", "Máy tính bảng Android"],
			["ipad", "iPad"],
			["phu-kien-may-tinh-bang", "Phụ kiện máy tính bảng"],
		],
	],
	[
		"laptop-may-tinh",
		"Laptop & máy tính",
		[
		["laptop-van-phong", "Laptop văn phòng"],
		["laptop-gaming", "Laptop gaming"],
		["pc-may-bo", "PC & máy bộ"],
		["man-hinh-may-tinh", "Màn hình máy tính"],
			[
				"linh-kien-may-tinh",
				"Linh kiện máy tính",
				[
			["ram-ssd", "RAM & SSD"],
			["card-do-hoa", "Card đồ họa"],
				],
			],
			[
				"phu-kien-may-tinh",
				"Phụ kiện máy tính",
				[
			["chuot-ban-phim", "Chuột & bàn phím"],
			["tai-nghe-may-tinh", "Tai nghe máy tính"],
				],
			],
		],
	],
	[
		"dien-may",
		"Điện máy",
		[
			[
				"tivi",
				"Tivi",
				[
					["tivi-4k", "Tivi 4K"],
					["tivi-oled-qled", "Tivi OLED & QLED"],
				],
			],
			[
				"tu-lanh",
				"Tủ lạnh",
				[
					["tu-lanh-inverter", "Tủ lạnh Inverter"],
					["tu-dong", "Tủ đông"],
				],
			],
		["may-giat-say", "Máy giặt & máy sấy"],
			[
				"dieu-hoa",
				"Điều hòa",
				[["dieu-hoa-inverter", "Điều hòa Inverter"]],
			],
		["may-nuoc-nong", "Máy nước nóng"],
		["quat-may-loc-khong-khi", "Quạt & máy lọc không khí"],
			["may-loc-nuoc", "Máy lọc nước"],
		],
	],
	[
		"gia-dung",
		"Gia dụng",
		[
			[
				"do-dung-nha-bep",
				"Đồ dùng nhà bếp",
				[
			["noi-com-noi-chien", "Nồi cơm & nồi chiên"],
			["bep-tu-bep-dien", "Bếp từ & bếp điện"],
			["may-xay-ep", "Máy xay & máy ép"],
				],
			],
			[
				"cham-soc-nha-cua",
				"Chăm sóc nhà cửa",
				[
			["may-hut-bui", "Máy hút bụi"],
			["ban-ui-may-say-toc", "Bàn ủi & máy sấy tóc"],
				],
			],
		["do-dung-gia-dinh", "Đồ dùng gia đình"],
		],
	],
	[
		"am-thanh-thiet-bi-deo",
		"Âm thanh & thiết bị đeo",
		[
		["tai-nghe", "Tai nghe"],
		["loa-am-thanh", "Loa & âm thanh"],
		["dong-ho-thong-minh", "Đồng hồ thông minh"],
		["vong-deo-tay", "Vòng đeo tay thông minh"],
		],
	],
	[
		"thuc-pham",
		"Thực phẩm",
		[
			[
				"gao-mi-do-kho",
				"Gạo, mì & đồ khô",
				[
			["gao", "Gạo"],
			["mi-an-lien", "Mì ăn liền"],
			["gia-vi-do-hop", "Gia vị & đồ hộp"],
				],
			],
		["banh-keo", "Bánh kẹo"],
		["thuc-pham-dong-lanh", "Thực phẩm đông lạnh"],
		["rau-cu-trai-cay", "Rau củ & trái cây"],
		],
	],
	[
		"do-uong",
		"Đồ uống",
		[
		["ca-phe-tra", "Cà phê & trà"],
		["nuoc-ngot-nuoc-suoi", "Nước ngọt & nước suối"],
		["sua-do-uong", "Sữa & đồ uống từ sữa"],
		["nuoc-tang-luc", "Nước tăng lực & thể thao"],
		],
	],
	[
		"cham-soc-ca-nhan",
		"Chăm sóc cá nhân",
		[
		["cham-soc-da", "Chăm sóc da"],
		["cham-soc-toc", "Chăm sóc tóc"],
		["ve-sinh-ca-nhan", "Vệ sinh cá nhân"],
		["nuoc-hoa", "Nước hoa"],
		],
	],
	[
		"me-be",
		"Mẹ & bé",
		[
		["sua-bot-cho-be", "Sữa bột cho bé"],
		["bim-ta", "Bỉm & tã"],
		["do-dung-cho-be", "Đồ dùng cho bé"],
		["do-choi-tre-em", "Đồ chơi trẻ em"],
		],
	],
	[
		"thoi-trang",
		"Thời trang",
		[
			[
				"quan-ao-nam",
				"Quần áo nam",
				[
					["ao-nam", "Áo nam"],
					["quan-nam", "Quần nam"],
				],
			],
			[
				"quan-ao-nu",
				"Quần áo nữ",
				[
					["vay-dam-nu", "Váy & đầm nữ"],
					["ao-nu", "Áo nữ"],
					["quan-vay-nu", "Quần & chân váy nữ"],
				],
			],
			[
				"giay-dep",
				"Giày dép",
				[
					["giay-sneaker", "Giày sneaker"],
					["giay-cao-got", "Giày cao gót"],
				],
			],
			[
				"tui-vi-phu-kien",
				"Túi, ví & phụ kiện",
				[
					["tui-xach", "Túi xách"],
					["dong-ho-thoi-trang", "Đồng hồ thời trang"],
				],
			],
		],
	],
	[
		"the-thao",
		"Thể thao",
		[
		["dung-cu-tap-luyen", "Dụng cụ tập luyện"],
		["xe-dap", "Xe đạp"],
		["trang-phuc-the-thao", "Trang phục thể thao"],
		],
	],
	[
		"suc-khoe",
		"Sức khỏe",
		[
		["thuc-pham-chuc-nang", "Thực phẩm chức năng"],
		["thiet-bi-y-te", "Thiết bị y tế gia đình"],
		["khau-trang-sat-khuan", "Khẩu trang & sát khuẩn"],
		],
	],
	[
		"van-phong-pham",
		"Văn phòng phẩm",
		[
		["but-vo-ghi", "Bút & vở ghi"],
		["giay-in", "Giấy in"],
		["do-dung-van-phong", "Đồ dùng văn phòng"],
		],
	],
	[
		"thu-cung",
		"Thú cưng",
		[
		["thuc-an-thu-cung", "Thức ăn thú cưng"],
		["phu-kien-thu-cung", "Phụ kiện thú cưng"],
		],
	],
	// ── Industry demo pack roots (labelled demo, additive) ──
	[
		"my-pham",
		"Mỹ phẩm & làm đẹp (demo)",
		[
			[
				"cham-soc-da-mat",
				"Chăm sóc da mặt",
				[
					["serum-tinh-chat", "Serum & tinh chất"],
					["kem-duong-da", "Kem dưỡng da"],
					["kem-chong-nang", "Kem chống nắng"],
					["mat-na-duong-da", "Mặt nạ dưỡng da"],
				],
			],
			[
				"trang-diem",
				"Trang điểm",
				[
					["son-moi", "Son môi"],
					["phan-nen-kem-nen", "Phấn nền & kem nền"],
					["mascara-ke-mat", "Mascara & kẻ mắt"],
				],
			],
			[
				"cham-soc-toc-lam-dep",
				"Chăm sóc tóc & cơ thể",
				[
					["dau-goi-duong-toc", "Dầu gội & dưỡng tóc"],
					["sua-tam-duong-the", "Sữa tắm & dưỡng thể"],
				],
			],
			[
				"huong-thom",
				"Hương thơm",
				[
					["nuoc-hoa-demo", "Nước hoa (demo)"],
					["xit-thom-co-the", "Xịt thơm cơ thể"],
				],
			],
		],
	],
	[
		"noi-that",
		"Nội thất (demo)",
		[
			[
				"sofa-phong-khach",
				"Sofa & phòng khách",
				[
					["sofa", "Sofa"],
					["ban-tra-ke-tivi", "Bàn trà & kệ tivi"],
					["ghe-thu-gian", "Ghế thư giãn"],
				],
			],
			[
				"phong-ngu",
				"Phòng ngủ",
				[
					["giuong-nem", "Giường & nệm"],
					["tu-quan-ao", "Tủ quần áo"],
					["ban-trang-diem", "Bàn trang điểm"],
				],
			],
			[
				"phong-an-bep",
				"Phòng ăn & bếp",
				[
					["ban-an-ghe-an", "Bàn ăn & ghế ăn"],
					["tu-bep-phu-kien", "Tủ bếp & phụ kiện bếp"],
				],
			],
			[
				"trang-tri-nha",
				"Trang trí nhà",
				[
					["den-trang-tri", "Đèn trang trí"],
					["tham-tranh-treo", "Thảm & tranh treo"],
					["rem-cua", "Rèm cửa"],
				],
			],
		],
	],
	[
		"fnb",
		"F&B — Nhà hàng & quán (demo)",
		[
			[
				"mon-chinh",
				"Món chính",
				[
					["com-mi-pho", "Cơm, mì & phở"],
					["mon-nuong-lau", "Món nướng & lẩu"],
					["mon-chay", "Món chay"],
				],
			],
			[
				"do-uong-quan",
				"Đồ uống tại quán",
				[
					["ca-phe-quan", "Cà phê"],
					["tra-sua-nuoc-ep", "Trà sữa & nước ép"],
					["sinh-to-da-xay", "Sinh tố & đá xay"],
				],
			],
			[
				"trang-mieng",
				"Tráng miệng",
				[
					["banh-ngot-quan", "Bánh ngọt"],
					["kem-che", "Kem & chè"],
				],
			],
			[
				"combo-set-quan",
				"Combo & set",
				[
					["combo-gia-dinh", "Combo gia đình"],
					["set-van-phong", "Set văn phòng"],
				],
			],
		],
	],
	[
		"bat-dong-san",
		"Bất động sản (demo)",
		[
			[
				"can-ho",
				"Căn hộ",
				[
					["can-ho-1pn", "Căn hộ 1 phòng ngủ"],
					["can-ho-2pn", "Căn hộ 2 phòng ngủ"],
					["can-ho-3pn", "Căn hộ 3 phòng ngủ"],
				],
			],
			[
				"nha-pho-biet-thu",
				"Nhà phố & biệt thự",
				[
					["nha-pho", "Nhà phố"],
					["biet-thu", "Biệt thự"],
				],
			],
			[
				"dat-nen-du-an",
				"Đất nền & dự án",
				[
					["dat-nen", "Đất nền"],
					["du-an-dang-mo-ban", "Dự án đang mở bán"],
				],
			],
			[
				"cho-thue",
				"Cho thuê",
				[
					["van-phong-cho-thue", "Văn phòng cho thuê"],
					["mat-bang-kinh-doanh", "Mặt bằng kinh doanh"],
				],
			],
		],
	],
	[
		"dich-vu",
		"Dịch vụ & đặt lịch (demo)",
		[
			[
				"spa-lam-dep",
				"Spa & làm đẹp",
				[
					["cham-soc-da-spa", "Chăm sóc da spa"],
					["massage-thu-gian", "Massage thư giãn"],
					["lam-nail-mi", "Làm nail & mi"],
				],
			],
			[
				"salon-toc",
				"Salon tóc",
				[
					["cat-uon-nhuom", "Cắt, uốn & nhuộm"],
					["phuc-hoi-toc", "Phục hồi tóc"],
				],
			],
			[
				"sua-chua-bao-tri",
				"Sửa chữa & bảo trì",
				[
					["sua-chua-dien-tu", "Sửa chữa điện tử"],
					["bao-tri-dien-may", "Bảo trì điện máy"],
					["ve-sinh-may-lanh", "Vệ sinh máy lạnh"],
				],
			],
			[
				"dao-tao-tu-van",
				"Đào tạo & tư vấn",
				[
					["khoa-hoc-ngan-han", "Khóa học ngắn hạn"],
					["tu-van-doanh-nghiep", "Tư vấn doanh nghiệp"],
				],
			],
			[
				"ve-sinh-nha-cua-dv",
				"Vệ sinh nhà cửa",
				[
					["don-dep-theo-gio", "Dọn dẹp theo giờ"],
					["giat-sofa-tham", "Giặt sofa & thảm"],
				],
			],
		],
	],
	[
		"o-to-xe-may",
		"Ô tô & xe máy (demo)",
		[
			[
				"phu-kien-xe",
				"Phụ kiện xe",
				[
					["camera-hanh-trinh", "Camera hành trình"],
					["tham-lot-san-xe", "Thảm lót sàn xe"],
					["mu-bao-hiem", "Mũ bảo hiểm"],
				],
			],
			[
				"cham-soc-xe",
				"Chăm sóc xe",
				[
					["rua-xe-detailing", "Rửa xe & detailing"],
					["phu-ceramic", "Phủ ceramic"],
				],
			],
			[
				"bao-duong-xe",
				"Bảo dưỡng xe",
				[
					["thay-dau-nhot", "Thay dầu nhớt"],
					["lop-ac-quy", "Lốp & ắc quy"],
				],
			],
		],
	],
	[
		"xay-dung-vat-lieu",
		"Xây dựng & vật liệu (demo)",
		[
			[
				"vat-lieu-hoan-thien",
				"Vật liệu hoàn thiện",
				[
					["gach-op-lat", "Gạch ốp lát"],
					["son-nuoc", "Sơn nước"],
					["san-go", "Sàn gỗ"],
				],
			],
			[
				"thiet-bi-ve-sinh",
				"Thiết bị vệ sinh",
				[
					["bon-cau-lavabo", "Bồn cầu & lavabo"],
					["voi-sen-tam", "Vòi sen tắm"],
				],
			],
			[
				"dien-nuoc-cong-trinh",
				"Điện nước công trình",
				[
					["day-dien-ong-nuoc", "Dây điện & ống nước"],
					["den-chieu-sang-ct", "Đèn chiếu sáng công trình"],
				],
			],
		],
	],
];

function flattenCategories(): GeneratedCategory[] {
	const out: GeneratedCategory[] = [];
	const walk = (
		nodes: CategoryNode[],
		parentSlug?: string,
		industryKey = "ban-le",
	) => {
		for (const [slug, name, children] of nodes) {
			const nodeIndustry = parentSlug
				? industryKey
				: (INDUSTRY_BY_ROOT_SLUG.get(slug) ?? "ban-le");
			out.push({
				slug,
				name,
				parentSlug,
				description:
					nodeIndustry === "ban-le" ||
					nodeIndustry === "thoi-trang" ||
					nodeIndustry === "dien-may"
						? `Danh mục ${name.toLowerCase()} tại hệ thống bán lẻ MER.`
						: `Danh mục demo ${name.toLowerCase()} — dữ liệu mẫu để hình dung luồng vận hành, không phải gian hàng thật.`,
				industryKey: nodeIndustry,
			});
			if (children) walk(children, slug, nodeIndustry);
		}
	};
	walk(CATEGORY_TREE);
	return out;
}

const BRANDS: [string, string][] = [
	["samsung", "Samsung"],
	["apple", "Apple"],
	["xiaomi", "Xiaomi"],
	["oppo", "OPPO"],
	["vivo", "vivo"],
	["realme", "realme"],
	["honor", "HONOR"],
	["asus", "ASUS"],
	["lenovo", "Lenovo"],
	["hp", "HP"],
	["dell", "Dell"],
	["acer", "Acer"],
	["msi", "MSI"],
	["lg", "LG"],
	["sony", "Sony"],
	["panasonic", "Panasonic"],
	["toshiba", "Toshiba"],
	["sharp", "Sharp"],
	["aqua", "Aqua"],
	["casper", "Casper"],
	["daikin", "Daikin"],
	["electrolux", "Electrolux"],
	["philips", "Philips"],
	["sunhouse", "Sunhouse"],
	["kangaroo", "Kangaroo"],
	["jbl", "JBL"],
	["anker", "Anker"],
	["logitech", "Logitech"],
	["razer", "Razer"],
	["vinamilk", "Vinamilk"],
	["nutifood", "Nutifood"],
	["acecook", "Acecook"],
	["masan", "Masan"],
	["th-true", "TH true"],
	["coca-cola", "Coca-Cola"],
	["pepsi", "Pepsi"],
	["nestle", "Nestlé"],
	["unilever", "Unilever"],
	["pg", "P&G"],
	["loreal", "L'Oréal"],
	["huggies", "Huggies"],
	["pampers", "Pampers"],
	["abbott", "Abbott"],
	["nike", "Nike"],
	["adidas", "Adidas"],
	["bitis", "Biti's"],
	["mer-home", "MER Home"],
	["mer-fresh", "MER Fresh"],
	["mer-care", "MER Care"],
	["mer-sport", "MER Sport"],
	// Industry demo pack brands (fictional MER demo labels).
	["mer-beauty-demo", "MER Beauty (demo)"],
	["mer-living-demo", "MER Living (demo)"],
	["mer-fnb-demo", "MER F&B (demo)"],
	["mer-estate-demo", "MER Estate (demo)"],
	["mer-service-demo", "MER Service (demo)"],
	["mer-auto-demo", "MER Auto (demo)"],
	["mer-build-demo", "MER Build (demo)"],
	["mer-fashion-demo", "MER Fashion (demo)"],
	// Real-market pack brands (appended: existing brand order stays stable).
	["dreame", "Dreame"],
	["ugreen", "Ugreen"],
];

const COMPANIES: GeneratedCompany[] = [
	{ code: "MER-HQ", name: "MER Retail — Hội sở", city: "Hồ Chí Minh" },
	{
		code: "MER-HCM",
		name: "MER Retail — Chi nhánh TP.HCM",
		city: "Hồ Chí Minh",
		parentCode: "MER-HQ",
	},
	{
		code: "MER-HN",
		name: "MER Retail — Chi nhánh Hà Nội",
		city: "Hà Nội",
		parentCode: "MER-HQ",
	},
	{
		code: "MER-DN",
		name: "MER Retail — Chi nhánh Đà Nẵng",
		city: "Đà Nẵng",
		parentCode: "MER-HQ",
	},
	{
		code: "MER-CT",
		name: "MER Retail — Chi nhánh Cần Thơ",
		city: "Cần Thơ",
		parentCode: "MER-HQ",
	},
	{
		code: "MER-HP",
		name: "MER Retail — Chi nhánh Hải Phòng",
		city: "Hải Phòng",
		parentCode: "MER-HQ",
	},
	{
		code: "MER-BD",
		name: "MER Retail — Chi nhánh Bình Dương",
		city: "Bình Dương",
		parentCode: "MER-HQ",
	},
];

const WAREHOUSES: GeneratedWarehouse[] = [
	{
		code: "MER-WH-TT",
		name: "Kho trung tâm MER — Bình Dương",
		city: "Bình Dương",
		companyCode: "MER-HQ",
		kind: "central",
	},
	{
		code: "MER-WH-HCM",
		name: "Cửa hàng MER Quận 1, TP.HCM",
		city: "Hồ Chí Minh",
		companyCode: "MER-HCM",
		kind: "store",
	},
	{
		code: "MER-WH-HN",
		name: "Cửa hàng MER Cầu Giấy, Hà Nội",
		city: "Hà Nội",
		companyCode: "MER-HN",
		kind: "store",
	},
	{
		code: "MER-WH-DN",
		name: "Cửa hàng MER Hải Châu, Đà Nẵng",
		city: "Đà Nẵng",
		companyCode: "MER-DN",
		kind: "store",
	},
	{
		code: "MER-WH-CT",
		name: "Cửa hàng MER Ninh Kiều, Cần Thơ",
		city: "Cần Thơ",
		companyCode: "MER-CT",
		kind: "store",
	},
	{
		code: "MER-WH-HP",
		name: "Cửa hàng MER Lê Chân, Hải Phòng",
		city: "Hải Phòng",
		companyCode: "MER-HP",
		kind: "store",
	},
	{
		code: "MER-WH-BD",
		name: "Cửa hàng MER Thủ Dầu Một, Bình Dương",
		city: "Bình Dương",
		companyCode: "MER-BD",
		kind: "store",
	},
	{
		code: "MER-WH-HCM2",
		name: "Kho vệ tinh MER — TP. Thủ Đức",
		city: "Hồ Chí Minh",
		companyCode: "MER-HCM",
		kind: "branch",
	},
];

const ZONE_DEFS: { code: string; name: string }[] = [
	{ code: "A", name: "Khu A — Hàng giá trị cao" },
	{ code: "B", name: "Khu B — Điện máy & gia dụng" },
	{ code: "C", name: "Khu C — Thực phẩm & đồ uống" },
	{ code: "D", name: "Khu D — Hàng tiêu dùng & đóng gói" },
];

// ── Product families ──────────────────────────────────────────────────

interface Family {
	key: string;
	prefix: string;
	categorySlug: string;
	brands: string[];
	/** Name descriptor, e.g. "Điện thoại". Model code is appended. */
	descriptor: string;
	priceBand: [number, number];
	margin: [number, number];
	unit: string;
	conversions?: { unit: string; factor: number }[];
	warrantyMonths: number;
	zoneCode: string;
	perishable?: boolean;
	/** Relative share of the catalog. */
	weight: number;
	/** Relative share of order lines. */
	popularity: number;
	/** Typical quantity per order line. */
	qty: [number, number];
	/** Typical final stock scale. */
	stockScale: number;
	variantAxis: { key: string; values: string[]; priceSteps: number[] }[];
	attributes: (rng: SeededRandom) => Record<string, string>;
	group: string;
	/** Demo industry key; core families fall back via CORE_FAMILY_INDUSTRY. */
	industryKey?: string;
}

/** Industry tagging for core families (catalogue browsing by industry). */
const CORE_FAMILY_INDUSTRY: Record<string, string> = {
	fashion: "thoi-trang",
	sport: "thoi-trang",
	tv: "dien-may",
	fridge: "dien-may",
	washer: "dien-may",
	aircon: "dien-may",
	kitchen: "dien-may",
	"home-care": "dien-may",
};

const COLORS = ["Đen", "Trắng", "Xanh", "Xám", "Bạc", "Vàng"];
const FAMILIES: Family[] = [
	{
		key: "phone-android",
		prefix: "DT",
		categorySlug: "dien-thoai-android",
		brands: ["samsung", "xiaomi", "oppo", "vivo", "realme", "honor"],
		descriptor: "Điện thoại",
		priceBand: [2_990_000, 24_990_000],
		margin: [0.08, 0.16],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 10,
		popularity: 10,
		qty: [1, 1],
		stockScale: 18,
		group: "dien-tu",
		variantAxis: [
			{
				key: "storage",
				values: ["128GB", "256GB", "512GB"],
				priceSteps: [1, 1.14, 1.3],
			},
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			screenInch: rng.pick(["6.1", "6.5", "6.7", "6.8"]),
			ram: rng.pick(["8GB", "12GB", "16GB"]),
			refreshRate: rng.pick(["90Hz", "120Hz"]),
			battery: rng.pick(["4500mAh", "5000mAh", "5400mAh"]),
			network: "5G",
		}),
	},
	{
		key: "phone-ios",
		prefix: "DI",
		categorySlug: "dien-thoai-ios",
		brands: ["apple"],
		descriptor: "Điện thoại",
		priceBand: [13_990_000, 36_990_000],
		margin: [0.07, 0.12],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 4,
		popularity: 6,
		qty: [1, 1],
		stockScale: 14,
		group: "dien-tu",
		variantAxis: [
			{
				key: "storage",
				values: ["128GB", "256GB", "512GB"],
				priceSteps: [1, 1.15, 1.32],
			},
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			screenInch: rng.pick(["6.1", "6.3", "6.9"]),
			refreshRate: rng.pick(["60Hz", "120Hz"]),
			network: "5G",
		}),
	},
	{
		key: "phone-accessory",
		prefix: "PK",
		categorySlug: "sac-cap-du-phong",
		brands: ["anker", "xiaomi", "samsung", "mer-home"],
		descriptor: "Phụ kiện sạc",
		priceBand: [99_000, 1_290_000],
		margin: [0.25, 0.45],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 6,
		popularity: 12,
		qty: [1, 2],
		stockScale: 80,
		group: "dien-tu",
		variantAxis: [
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			power: rng.pick([
				"20W",
				"25W",
				"45W",
				"65W",
				"10000mAh",
				"20000mAh",
			]),
			connector: rng.pick(["USB-C", "Lightning", "USB-A"]),
		}),
	},
	{
		key: "laptop",
		prefix: "LT",
		categorySlug: "laptop-van-phong",
		brands: ["asus", "lenovo", "hp", "dell", "acer", "msi"],
		descriptor: "Laptop",
		priceBand: [10_990_000, 42_990_000],
		margin: [0.08, 0.15],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "A",
		weight: 7,
		popularity: 5,
		qty: [1, 1],
		stockScale: 10,
		group: "dien-tu",
		variantAxis: [
			{ key: "ram", values: ["16GB", "32GB"], priceSteps: [1, 1.18] },
			{
				key: "storage",
				values: ["512GB SSD", "1TB SSD"],
				priceSteps: [1, 1.12],
			},
		],
		attributes: (rng) => ({
			screenInch: rng.pick(["14", "15.6", "16"]),
			cpuTier: rng.pick([
				"Core i5",
				"Core i7",
				"Ryzen 5",
				"Ryzen 7",
				"Core Ultra 7",
			]),
			weightKg: rng.pick(["1.3", "1.6", "1.9", "2.3"]),
		}),
	},
	{
		key: "monitor",
		prefix: "MH",
		categorySlug: "man-hinh-may-tinh",
		brands: ["lg", "samsung", "asus", "dell"],
		descriptor: "Màn hình",
		priceBand: [2_490_000, 14_990_000],
		margin: [0.1, 0.18],
		unit: "cái",
		warrantyMonths: 36,
		zoneCode: "B",
		weight: 3,
		popularity: 3,
		qty: [1, 1],
		stockScale: 12,
		group: "dien-tu",
		variantAxis: [
			{
				key: "size",
				values: ["24 inch", "27 inch", "32 inch"],
				priceSteps: [1, 1.35, 1.8],
			},
		],
		attributes: (rng) => ({
			resolution: rng.pick(["FHD", "QHD", "4K"]),
			refreshRate: rng.pick(["75Hz", "100Hz", "165Hz"]),
			panel: rng.pick(["IPS", "VA", "OLED"]),
		}),
	},
	{
		key: "pc-accessory",
		prefix: "PC",
		categorySlug: "chuot-ban-phim",
		brands: ["logitech", "razer", "asus", "mer-home"],
		descriptor: "Phụ kiện máy tính",
		priceBand: [149_000, 3_490_000],
		margin: [0.2, 0.4],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "A",
		weight: 4,
		popularity: 6,
		qty: [1, 2],
		stockScale: 50,
		group: "dien-tu",
		variantAxis: [
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			connection: rng.pick([
				"Không dây 2.4GHz",
				"Bluetooth",
				"Có dây USB",
			]),
			kind: rng.pick([
				"Chuột",
				"Bàn phím cơ",
				"Combo chuột phím",
				"Webcam",
			]),
		}),
	},
	{
		key: "tv",
		prefix: "TV",
		categorySlug: "tivi",
		brands: ["samsung", "lg", "sony", "casper", "xiaomi"],
		descriptor: "Tivi",
		priceBand: [5_990_000, 49_990_000],
		margin: [0.09, 0.17],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "B",
		weight: 5,
		popularity: 4,
		qty: [1, 1],
		stockScale: 8,
		group: "dien-may",
		variantAxis: [
			{
				key: "size",
				values: ["43 inch", "55 inch", "65 inch", "75 inch"],
				priceSteps: [1, 1.4, 1.9, 2.6],
			},
		],
		attributes: (rng) => ({
			resolution: rng.pick(["4K UHD", "QLED 4K", "OLED 4K"]),
			smartTv: rng.pick(["Google TV", "Tizen", "webOS"]),
		}),
	},
	{
		key: "fridge",
		prefix: "TL",
		categorySlug: "tu-lanh",
		brands: ["samsung", "lg", "panasonic", "toshiba", "aqua", "sharp"],
		descriptor: "Tủ lạnh",
		priceBand: [5_490_000, 34_990_000],
		margin: [0.1, 0.18],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "B",
		weight: 4,
		popularity: 3,
		qty: [1, 1],
		stockScale: 7,
		group: "dien-may",
		variantAxis: [
			{
				key: "capacity",
				values: ["236L", "360L", "480L", "620L"],
				priceSteps: [1, 1.35, 1.8, 2.4],
			},
		],
		attributes: (rng) => ({
			inverter: "Có",
			energyLabel: rng.pick(["4 sao", "5 sao"]),
			doorType: rng.pick(["2 cánh", "Side by side", "Multi door"]),
		}),
	},
	{
		key: "washer",
		prefix: "MG",
		categorySlug: "may-giat-say",
		brands: ["lg", "samsung", "electrolux", "toshiba", "aqua"],
		descriptor: "Máy giặt",
		priceBand: [4_990_000, 24_990_000],
		margin: [0.1, 0.18],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "B",
		weight: 4,
		popularity: 3,
		qty: [1, 1],
		stockScale: 7,
		group: "dien-may",
		variantAxis: [
			{
				key: "capacity",
				values: ["8kg", "10kg", "12kg"],
				priceSteps: [1, 1.3, 1.65],
			},
		],
		attributes: (rng) => ({
			doorType: rng.pick(["Cửa trước", "Cửa trên"]),
			inverter: "Có",
		}),
	},
	{
		key: "aircon",
		prefix: "DH",
		categorySlug: "dieu-hoa",
		brands: ["daikin", "panasonic", "lg", "casper", "toshiba"],
		descriptor: "Điều hòa",
		priceBand: [7_490_000, 26_990_000],
		margin: [0.09, 0.16],
		unit: "bộ",
		warrantyMonths: 36,
		zoneCode: "B",
		weight: 4,
		popularity: 3,
		qty: [1, 1],
		stockScale: 9,
		group: "dien-may",
		variantAxis: [
			{
				key: "capacity",
				values: ["1HP", "1.5HP", "2HP"],
				priceSteps: [1, 1.3, 1.7],
			},
		],
		attributes: (rng) => ({
			inverter: "Có",
			cooling: rng.pick(["1 chiều", "2 chiều"]),
		}),
	},
	{
		key: "kitchen",
		prefix: "GD",
		categorySlug: "noi-com-noi-chien",
		brands: ["philips", "sunhouse", "kangaroo", "sharp", "mer-home"],
		descriptor: "Thiết bị bếp",
		priceBand: [399_000, 6_990_000],
		margin: [0.18, 0.35],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "B",
		weight: 6,
		popularity: 7,
		qty: [1, 1],
		stockScale: 35,
		group: "dien-may",
		variantAxis: [
			{
				key: "capacity",
				values: ["1.2L", "1.8L", "5.5L"],
				priceSteps: [1, 1.25, 1.6],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Nồi cơm điện",
				"Nồi chiên không dầu",
				"Máy xay sinh tố",
				"Bếp từ đơn",
				"Ấm siêu tốc",
			]),
			power: rng.pick(["800W", "1200W", "1800W", "2000W"]),
		}),
	},
	{
		key: "home-care",
		prefix: "NC",
		categorySlug: "may-hut-bui",
		brands: ["philips", "xiaomi", "electrolux", "mer-home"],
		descriptor: "Thiết bị chăm sóc nhà",
		priceBand: [599_000, 12_990_000],
		margin: [0.16, 0.32],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "B",
		weight: 3,
		popularity: 4,
		qty: [1, 1],
		stockScale: 20,
		group: "dien-may",
		variantAxis: [
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Máy hút bụi không dây",
				"Robot hút bụi",
				"Máy lọc không khí",
				"Bàn ủi hơi nước",
			]),
		}),
	},
	{
		key: "audio",
		prefix: "AT",
		categorySlug: "tai-nghe",
		brands: ["sony", "jbl", "apple", "samsung", "xiaomi"],
		descriptor: "Tai nghe",
		priceBand: [299_000, 8_990_000],
		margin: [0.18, 0.38],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 5,
		popularity: 8,
		qty: [1, 1],
		stockScale: 45,
		group: "dien-tu",
		variantAxis: [
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			kind: rng.pick(["True wireless", "Chụp tai", "In-ear có dây"]),
			noiseCancelling: rng.pick(["Có", "Không"]),
			batteryHours: rng.pick(["24", "30", "40", "60"]),
		}),
	},
	{
		key: "wearable",
		prefix: "DH2",
		categorySlug: "dong-ho-thong-minh",
		brands: ["apple", "samsung", "xiaomi", "honor"],
		descriptor: "Đồng hồ thông minh",
		priceBand: [990_000, 12_990_000],
		margin: [0.15, 0.3],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 3,
		popularity: 5,
		qty: [1, 1],
		stockScale: 30,
		group: "dien-tu",
		variantAxis: [
			{ key: "size", values: ["41mm", "45mm"], priceSteps: [1, 1.12] },
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			gps: "Có",
			waterResistance: rng.pick(["5ATM", "IP68"]),
		}),
	},
	{
		key: "rice-noodle",
		prefix: "TP",
		categorySlug: "gao-mi-do-kho",
		brands: ["mer-fresh", "masan", "acecook"],
		descriptor: "Thực phẩm khô",
		priceBand: [12_000, 285_000],
		margin: [0.12, 0.25],
		unit: "gói",
		conversions: [
			{ unit: "thùng", factor: 24 },
			{ unit: "lốc", factor: 6 },
		],
		warrantyMonths: 0,
		zoneCode: "C",
		perishable: true,
		weight: 6,
		popularity: 16,
		qty: [1, 6],
		stockScale: 400,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "pack",
				values: ["Gói lẻ", "Lốc 6", "Thùng 24"],
				priceSteps: [1, 5.7, 21],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Gạo thơm",
				"Mì ăn liền",
				"Miến dong",
				"Bún khô",
				"Nước mắm",
				"Dầu ăn",
			]),
			origin: "Việt Nam",
		}),
	},
	{
		key: "snack",
		prefix: "BK",
		categorySlug: "banh-keo",
		brands: ["mer-fresh", "nestle", "masan"],
		descriptor: "Bánh kẹo",
		priceBand: [8_000, 189_000],
		margin: [0.15, 0.3],
		unit: "gói",
		conversions: [{ unit: "thùng", factor: 24 }],
		warrantyMonths: 0,
		zoneCode: "C",
		perishable: true,
		weight: 4,
		popularity: 14,
		qty: [1, 5],
		stockScale: 350,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "flavor",
				values: ["Truyền thống", "Phô mai", "Socola", "Matcha"],
				priceSteps: [1, 1.05, 1.1, 1.15],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Bánh quy",
				"Kẹo dẻo",
				"Snack khoai",
				"Bánh bông lan",
			]),
			weightGram: rng.pick(["100", "200", "400"]),
		}),
	},
	{
		key: "frozen",
		prefix: "DL",
		categorySlug: "thuc-pham-dong-lanh",
		brands: ["mer-fresh", "masan"],
		descriptor: "Thực phẩm đông lạnh",
		priceBand: [35_000, 329_000],
		margin: [0.14, 0.28],
		unit: "gói",
		conversions: [{ unit: "thùng", factor: 12 }],
		warrantyMonths: 0,
		zoneCode: "C",
		perishable: true,
		weight: 3,
		popularity: 8,
		qty: [1, 3],
		stockScale: 180,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "pack",
				values: ["250g", "500g", "1kg"],
				priceSteps: [1, 1.85, 3.4],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Xúc xích",
				"Chả giò",
				"Há cảo",
				"Cá viên",
				"Thịt viên",
			]),
			storage: "-18°C",
		}),
	},
	{
		key: "drink",
		prefix: "DU",
		categorySlug: "do-uong",
		brands: ["coca-cola", "pepsi", "nestle", "mer-fresh"],
		descriptor: "Đồ uống",
		priceBand: [6_000, 259_000],
		margin: [0.13, 0.27],
		unit: "chai",
		conversions: [
			{ unit: "lốc", factor: 6 },
			{ unit: "thùng", factor: 24 },
		],
		warrantyMonths: 0,
		zoneCode: "C",
		perishable: true,
		weight: 6,
		popularity: 18,
		qty: [1, 8],
		stockScale: 500,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "pack",
				values: ["Chai lẻ", "Lốc 6", "Thùng 24"],
				priceSteps: [1, 5.7, 21],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Nước ngọt",
				"Nước suối",
				"Trà đóng chai",
				"Cà phê đóng lon",
				"Nước tăng lực",
			]),
			volumeMl: rng.pick(["330", "500", "1500"]),
		}),
	},
	{
		key: "milk",
		prefix: "SU",
		categorySlug: "sua-do-uong",
		brands: ["vinamilk", "th-true", "nutifood"],
		descriptor: "Sữa",
		priceBand: [28_000, 549_000],
		margin: [0.1, 0.22],
		unit: "hộp",
		conversions: [
			{ unit: "lốc", factor: 4 },
			{ unit: "thùng", factor: 48 },
		],
		warrantyMonths: 0,
		zoneCode: "C",
		perishable: true,
		weight: 4,
		popularity: 12,
		qty: [1, 4],
		stockScale: 300,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "pack",
				values: ["Hộp lẻ", "Lốc 4", "Thùng 48"],
				priceSteps: [1, 3.8, 42],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Sữa tươi tiệt trùng",
				"Sữa chua uống",
				"Sữa hạt",
				"Sữa đặc",
			]),
			volumeMl: rng.pick(["110", "180", "1000"]),
		}),
	},
	{
		key: "personal-care",
		prefix: "CS",
		categorySlug: "cham-soc-ca-nhan",
		brands: ["unilever", "pg", "loreal", "mer-care"],
		descriptor: "Chăm sóc cá nhân",
		priceBand: [25_000, 689_000],
		margin: [0.2, 0.42],
		unit: "chai",
		conversions: [{ unit: "thùng", factor: 12 }],
		warrantyMonths: 0,
		zoneCode: "D",
		perishable: true,
		weight: 6,
		popularity: 13,
		qty: [1, 3],
		stockScale: 260,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "size",
				values: ["Nhỏ", "Tiêu chuẩn", "Lớn"],
				priceSteps: [0.7, 1, 1.6],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Dầu gội",
				"Sữa tắm",
				"Kem đánh răng",
				"Sữa rửa mặt",
				"Kem chống nắng",
				"Nước giặt",
			]),
			volumeMl: rng.pick(["100", "250", "500", "900"]),
		}),
	},
	{
		key: "mom-baby",
		prefix: "MB",
		categorySlug: "me-be",
		brands: ["huggies", "pampers", "abbott", "nutifood", "mer-care"],
		descriptor: "Sản phẩm mẹ & bé",
		priceBand: [45_000, 899_000],
		margin: [0.12, 0.26],
		unit: "gói",
		conversions: [{ unit: "thùng", factor: 6 }],
		warrantyMonths: 0,
		zoneCode: "D",
		perishable: true,
		weight: 5,
		popularity: 9,
		qty: [1, 3],
		stockScale: 220,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "size",
				values: ["Size M", "Size L", "Size XL"],
				priceSteps: [1, 1.1, 1.2],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick(["Tã quần", "Sữa bột", "Khăn ướt", "Bình sữa"]),
		}),
	},
	{
		key: "fashion",
		prefix: "TT",
		categorySlug: "thoi-trang",
		brands: ["nike", "adidas", "bitis", "mer-sport"],
		descriptor: "Thời trang",
		priceBand: [129_000, 3_990_000],
		margin: [0.3, 0.55],
		unit: "cái",
		warrantyMonths: 3,
		zoneCode: "D",
		weight: 5,
		popularity: 7,
		qty: [1, 2],
		stockScale: 90,
		group: "thoi-trang",
		variantAxis: [
			{
				key: "size",
				values: ["S", "M", "L", "XL"],
				priceSteps: [1, 1, 1.05, 1.1],
			},
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Áo thun",
				"Quần jean",
				"Giày chạy bộ",
				"Áo khoác",
				"Váy liền",
			]),
			material: rng.pick([
				"Cotton",
				"Polyester",
				"Denim",
				"Lưới thoáng khí",
			]),
		}),
	},
	{
		key: "sport",
		prefix: "TH",
		categorySlug: "the-thao",
		brands: ["mer-sport", "nike", "adidas"],
		descriptor: "Đồ thể thao",
		priceBand: [99_000, 9_990_000],
		margin: [0.25, 0.45],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "D",
		weight: 3,
		popularity: 4,
		qty: [1, 2],
		stockScale: 60,
		group: "thoi-trang",
		variantAxis: [
			{
				key: "size",
				values: ["Nhỏ", "Tiêu chuẩn", "Lớn"],
				priceSteps: [0.8, 1, 1.4],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Thảm yoga",
				"Tạ tay",
				"Dây kháng lực",
				"Xe đạp thể thao",
				"Bóng đá",
			]),
		}),
	},
	{
		key: "health",
		prefix: "SK",
		categorySlug: "suc-khoe",
		brands: ["mer-care", "abbott", "nestle"],
		descriptor: "Sản phẩm sức khỏe",
		priceBand: [49_000, 1_490_000],
		margin: [0.22, 0.45],
		unit: "hộp",
		conversions: [{ unit: "thùng", factor: 24 }],
		warrantyMonths: 0,
		zoneCode: "D",
		perishable: true,
		weight: 3,
		popularity: 6,
		qty: [1, 3],
		stockScale: 200,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "pack",
				values: ["Hộp nhỏ", "Hộp tiêu chuẩn"],
				priceSteps: [0.65, 1],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Vitamin tổng hợp",
				"Máy đo huyết áp",
				"Khẩu trang y tế",
				"Nước súc miệng",
			]),
		}),
	},
	{
		key: "stationery",
		prefix: "VP",
		categorySlug: "van-phong-pham",
		brands: ["mer-home"],
		descriptor: "Văn phòng phẩm",
		priceBand: [5_000, 459_000],
		margin: [0.2, 0.4],
		unit: "cái",
		conversions: [
			{ unit: "hộp", factor: 12 },
			{ unit: "thùng", factor: 60 },
		],
		warrantyMonths: 0,
		zoneCode: "D",
		weight: 2,
		popularity: 5,
		qty: [1, 5],
		stockScale: 300,
		group: "tieu-dung",
		variantAxis: [
			{ key: "pack", values: ["Lẻ", "Hộp 12"], priceSteps: [1, 10.5] },
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Bút bi",
				"Vở ghi",
				"Giấy in A4",
				"Băng keo",
				"Kẹp giấy",
			]),
		}),
	},
	{
		key: "pet",
		prefix: "TC",
		categorySlug: "thu-cung",
		brands: ["mer-fresh", "nestle"],
		descriptor: "Sản phẩm thú cưng",
		priceBand: [35_000, 789_000],
		margin: [0.18, 0.35],
		unit: "gói",
		conversions: [{ unit: "thùng", factor: 12 }],
		warrantyMonths: 0,
		zoneCode: "D",
		perishable: true,
		weight: 2,
		popularity: 4,
		qty: [1, 3],
		stockScale: 160,
		group: "tieu-dung",
		variantAxis: [
			{
				key: "pack",
				values: ["400g", "1.5kg", "3kg"],
				priceSteps: [1, 3.2, 5.8],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Thức ăn cho mèo",
				"Thức ăn cho chó",
				"Cát vệ sinh",
				"Pate thú cưng",
			]),
		}),
	},
];

/**
 * Industry demo families. Generated separately from the core catalogue
 * (own SKU prefix + quota per family) so every industry is guaranteed
 * present even in the small profile, and core generation stays
 * prefix-stable for already-seeded orgs. Real-estate rows are deposit
 * packages (giá đặt chỗ), not property sale prices, so demo revenue
 * stays comparable with retail; the indicative listing price is kept
 * in attributes. Service rows stock bookable slots/packages.
 */
const INDUSTRY_FAMILIES: Family[] = [
	{
		key: "demo-cosmetics-skincare",
		prefix: "MP",
		categorySlug: "serum-tinh-chat",
		brands: ["mer-beauty-demo", "loreal", "mer-care"],
		descriptor: "Mỹ phẩm chăm sóc da",
		priceBand: [149_000, 1_890_000],
		margin: [0.35, 0.55],
		unit: "chai",
		warrantyMonths: 0,
		zoneCode: "D",
		perishable: true,
		weight: 1,
		popularity: 9,
		qty: [1, 3],
		stockScale: 160,
		group: "demo-my-pham",
		industryKey: "my-pham",
		variantAxis: [
			{
				key: "size",
				values: ["30ml", "50ml", "100ml"],
				priceSteps: [0.75, 1, 1.7],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Serum vitamin C",
				"Serum cấp ẩm",
				"Kem dưỡng phục hồi",
				"Kem chống nắng SPF50",
				"Mặt nạ dưỡng da",
				"Toner cân bằng da",
			]),
			skinType: rng.pick([
				"Mọi loại da",
				"Da dầu",
				"Da khô",
				"Da nhạy cảm",
			]),
			origin: "Demo",
		}),
	},
	{
		key: "demo-cosmetics-makeup",
		prefix: "MK",
		categorySlug: "son-moi",
		brands: ["mer-beauty-demo", "loreal"],
		descriptor: "Mỹ phẩm trang điểm",
		priceBand: [99_000, 890_000],
		margin: [0.4, 0.6],
		unit: "cái",
		warrantyMonths: 0,
		zoneCode: "D",
		perishable: true,
		weight: 1,
		popularity: 8,
		qty: [1, 3],
		stockScale: 180,
		group: "demo-my-pham",
		industryKey: "my-pham",
		variantAxis: [
			{
				key: "shade",
				values: ["Đỏ gạch", "Hồng đất", "Cam cháy", "Nude"],
				priceSteps: [1, 1, 1.05, 1],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Son kem lì",
				"Son dưỡng có màu",
				"Kem nền che phủ",
				"Phấn phủ kiềm dầu",
				"Mascara dài mi",
			]),
			finish: rng.pick(["Lì", "Bóng nhẹ", "Tự nhiên"]),
			origin: "Demo",
		}),
	},
	{
		key: "demo-furniture-living",
		prefix: "NT",
		categorySlug: "sofa",
		brands: ["mer-living-demo", "mer-home"],
		descriptor: "Nội thất phòng khách",
		priceBand: [2_990_000, 39_990_000],
		margin: [0.3, 0.48],
		unit: "bộ",
		warrantyMonths: 24,
		zoneCode: "B",
		weight: 1,
		popularity: 3,
		qty: [1, 1],
		stockScale: 7,
		group: "demo-noi-that",
		industryKey: "noi-that",
		variantAxis: [
			{
				key: "size",
				values: ["2 chỗ", "3 chỗ", "Chữ L"],
				priceSteps: [0.8, 1, 1.45],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Sofa vải",
				"Sofa da công nghiệp",
				"Bàn trà gỗ",
				"Kệ tivi treo tường",
				"Ghế thư giãn",
			]),
			material: rng.pick([
				"Vải bố",
				"Da công nghiệp",
				"Gỗ công nghiệp",
				"Gỗ tự nhiên",
			]),
			delivery: "Giao & lắp đặt demo",
		}),
	},
	{
		key: "demo-furniture-bedroom",
		prefix: "NN",
		categorySlug: "giuong-nem",
		brands: ["mer-living-demo", "mer-home"],
		descriptor: "Nội thất phòng ngủ",
		priceBand: [1_990_000, 29_990_000],
		margin: [0.3, 0.5],
		unit: "bộ",
		warrantyMonths: 24,
		zoneCode: "B",
		weight: 1,
		popularity: 3,
		qty: [1, 1],
		stockScale: 8,
		group: "demo-noi-that",
		industryKey: "noi-that",
		variantAxis: [
			{
				key: "size",
				values: ["1m6", "1m8", "2m"],
				priceSteps: [0.85, 1, 1.25],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Giường gỗ",
				"Nệm lò xo",
				"Nệm cao su",
				"Tủ quần áo 3 cánh",
				"Bàn trang điểm",
			]),
			material: rng.pick([
				"Gỗ công nghiệp",
				"Gỗ sồi demo",
				"Cao su thiên nhiên demo",
			]),
			delivery: "Giao & lắp đặt demo",
		}),
	},
	{
		key: "demo-fnb-main",
		prefix: "FB",
		categorySlug: "com-mi-pho",
		brands: ["mer-fnb-demo"],
		descriptor: "Món chính F&B",
		priceBand: [35_000, 289_000],
		margin: [0.45, 0.65],
		unit: "phần",
		warrantyMonths: 0,
		zoneCode: "C",
		perishable: true,
		weight: 1,
		popularity: 14,
		qty: [1, 4],
		stockScale: 140,
		group: "demo-fnb",
		industryKey: "fnb",
		variantAxis: [
			{
				key: "size",
				values: ["Thường", "Lớn", "Combo kèm nước"],
				priceSteps: [1, 1.35, 1.6],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Cơm gà xối mỡ",
				"Phở bò tái nạm",
				"Mì Ý sốt bò bằm",
				"Lẩu thái hải sản",
				"Cơm tấm sườn bì",
				"Món chay thập cẩm",
			]),
			station: rng.pick(["bep-nong", "bep-nguoi"]),
			serve: "Tại quán / mang đi (demo)",
		}),
	},
	{
		key: "demo-fnb-drink",
		prefix: "FD",
		categorySlug: "ca-phe-quan",
		brands: ["mer-fnb-demo"],
		descriptor: "Đồ uống F&B",
		priceBand: [19_000, 99_000],
		margin: [0.5, 0.7],
		unit: "ly",
		warrantyMonths: 0,
		zoneCode: "C",
		perishable: true,
		weight: 1,
		popularity: 16,
		qty: [1, 6],
		stockScale: 220,
		group: "demo-fnb",
		industryKey: "fnb",
		variantAxis: [
			{
				key: "size",
				values: ["Size M", "Size L", "Thêm topping"],
				priceSteps: [1, 1.3, 1.45],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Cà phê sữa đá",
				"Trà sữa trân châu",
				"Trà đào cam sả",
				"Sinh tố bơ",
				"Nước ép cam",
				"Matcha latte",
			]),
			station: "bar",
			sugarLevel: rng.pick(["100% đường", "70% đường", "50% đường"]),
		}),
	},
	{
		key: "demo-realestate-deposit",
		prefix: "BDS",
		categorySlug: "can-ho-2pn",
		brands: ["mer-estate-demo"],
		descriptor: "Gói đặt chỗ bất động sản",
		priceBand: [20_000_000, 120_000_000],
		margin: [0.25, 0.4],
		unit: "gói đặt chỗ",
		warrantyMonths: 0,
		zoneCode: "A",
		weight: 1,
		popularity: 1,
		qty: [1, 1],
		stockScale: 3,
		group: "demo-bat-dong-san",
		industryKey: "bat-dong-san",
		variantAxis: [
			{
				key: "package",
				values: ["Đặt chỗ giữ suất", "Đặt cọc thiện chí"],
				priceSteps: [1, 2.2],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Căn hộ 2 phòng ngủ (demo)",
				"Căn hộ 1 phòng ngủ (demo)",
				"Nhà phố (demo)",
				"Đất nền dự án (demo)",
				"Văn phòng cho thuê (demo)",
			]),
			areaM2: rng.pick(["55", "68", "75", "90", "120"]),
			legalStatus: "Pháp lý demo — không phải tin đăng thật",
			note: "Giá là tiền đặt chỗ demo, không phải giá bán bất động sản",
		}),
	},
	{
		key: "demo-service-beauty",
		prefix: "DV",
		categorySlug: "cham-soc-da-spa",
		brands: ["mer-service-demo"],
		descriptor: "Dịch vụ spa & làm đẹp",
		priceBand: [199_000, 2_490_000],
		margin: [0.45, 0.65],
		unit: "suất",
		warrantyMonths: 0,
		zoneCode: "D",
		weight: 1,
		popularity: 7,
		qty: [1, 2],
		stockScale: 45,
		group: "demo-dich-vu",
		industryKey: "dich-vu",
		variantAxis: [
			{
				key: "package",
				values: ["1 buổi", "Combo 3 buổi", "Combo 5 buổi"],
				priceSteps: [1, 2.7, 4.2],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Chăm sóc da chuyên sâu",
				"Massage thư giãn 60 phút",
				"Làm nail gel",
				"Nối mi tự nhiên",
				"Gội đầu dưỡng sinh",
			]),
			durationMinutes: rng.pick(["45", "60", "90", "120"]),
			booking: "Đặt lịch trước (demo)",
		}),
	},
	{
		key: "demo-service-repair",
		prefix: "SC",
		categorySlug: "bao-tri-dien-may",
		brands: ["mer-service-demo"],
		descriptor: "Dịch vụ sửa chữa & bảo trì",
		priceBand: [149_000, 1_990_000],
		margin: [0.4, 0.6],
		unit: "lượt",
		warrantyMonths: 6,
		zoneCode: "B",
		weight: 1,
		popularity: 6,
		qty: [1, 2],
		stockScale: 40,
		group: "demo-dich-vu",
		industryKey: "dich-vu",
		variantAxis: [
			{
				key: "scope",
				values: [
					"Kiểm tra & báo giá",
					"Sửa chữa tiêu chuẩn",
					"Bảo trì định kỳ",
				],
				priceSteps: [0.5, 1, 1.3],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Vệ sinh máy lạnh",
				"Bảo trì tủ lạnh",
				"Sửa điện thoại tại nhà",
				"Bảo dưỡng máy giặt",
				"Kiểm tra hệ thống điện nước",
			]),
			sla: rng.pick([
				"Trong ngày (demo)",
				"24 giờ (demo)",
				"48 giờ (demo)",
			]),
			booking: "Đặt lịch kỹ thuật viên (demo)",
		}),
	},
	{
		key: "demo-service-training",
		prefix: "DT",
		categorySlug: "khoa-hoc-ngan-han",
		brands: ["mer-service-demo"],
		descriptor: "Đào tạo & tư vấn",
		priceBand: [499_000, 9_990_000],
		margin: [0.5, 0.7],
		unit: "khóa",
		warrantyMonths: 0,
		zoneCode: "D",
		weight: 1,
		popularity: 4,
		qty: [1, 3],
		stockScale: 30,
		group: "demo-dich-vu",
		industryKey: "dich-vu",
		variantAxis: [
			{
				key: "format",
				values: ["Online", "Tại lớp", "Doanh nghiệp"],
				priceSteps: [0.7, 1, 2.5],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Khóa bán hàng đa kênh",
				"Khóa quản trị vận hành",
				"Tư vấn chuyển đổi số",
				"Khóa chăm sóc khách hàng",
				"Đào tạo nhân viên mới",
			]),
			sessions: rng.pick(["4 buổi", "8 buổi", "12 buổi"]),
			booking: "Đăng ký giữ chỗ (demo)",
		}),
	},
	{
		key: "demo-auto-care",
		prefix: "XE",
		categorySlug: "rua-xe-detailing",
		brands: ["mer-auto-demo"],
		descriptor: "Chăm sóc & phụ kiện xe",
		priceBand: [99_000, 4_990_000],
		margin: [0.35, 0.55],
		unit: "gói",
		warrantyMonths: 12,
		zoneCode: "B",
		weight: 1,
		popularity: 6,
		qty: [1, 2],
		stockScale: 55,
		group: "demo-o-to-xe-may",
		industryKey: "o-to-xe-may",
		variantAxis: [
			{
				key: "vehicle",
				values: ["Xe máy", "Ô tô 4-5 chỗ", "Ô tô 7 chỗ"],
				priceSteps: [0.6, 1, 1.3],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Rửa xe detailing",
				"Phủ ceramic",
				"Camera hành trình",
				"Thay dầu nhớt",
				"Vệ sinh nội thất xe",
			]),
			durationMinutes: rng.pick(["30", "60", "120", "240"]),
			booking: "Đặt lịch gara (demo)",
		}),
	},
	{
		key: "demo-construction",
		prefix: "XD",
		categorySlug: "gach-op-lat",
		brands: ["mer-build-demo", "mer-home"],
		descriptor: "Vật liệu xây dựng",
		priceBand: [89_000, 899_000],
		margin: [0.18, 0.35],
		unit: "m2",
		conversions: [
			{ unit: "thùng", factor: 6 },
			{ unit: "pallet", factor: 60 },
		],
		warrantyMonths: 12,
		zoneCode: "B",
		weight: 1,
		popularity: 5,
		qty: [1, 20],
		stockScale: 320,
		group: "demo-xay-dung",
		industryKey: "xay-dung",
		variantAxis: [
			{
				key: "pack",
				values: ["Lẻ", "Thùng", "Pallet"],
				priceSteps: [1, 5.6, 52],
			},
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Gạch ốp lát 60x60",
				"Sơn nước nội thất",
				"Sàn gỗ công nghiệp",
				"Bồn cầu một khối",
				"Vòi sen tắm nóng lạnh",
			]),
			origin: "Demo",
			delivery: "Giao công trình (demo)",
		}),
	},
	{
		key: "demo-fashion-women",
		prefix: "TTN",
		categorySlug: "vay-dam-nu",
		brands: ["mer-fashion-demo", "bitis"],
		descriptor: "Thời trang nữ",
		priceBand: [249_000, 2_990_000],
		margin: [0.4, 0.6],
		unit: "cái",
		warrantyMonths: 3,
		zoneCode: "D",
		weight: 1,
		popularity: 8,
		qty: [1, 3],
		stockScale: 85,
		group: "demo-thoi-trang",
		industryKey: "thoi-trang",
		variantAxis: [
			{
				key: "size",
				values: ["S", "M", "L", "XL"],
				priceSteps: [1, 1, 1.05, 1.1],
			},
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			kind: rng.pick([
				"Váy liền hoa nhí",
				"Đầm dự tiệc",
				"Áo sơ mi nữ",
				"Chân váy xếp ly",
				"Set bộ công sở",
			]),
			material: rng.pick(["Voan", "Lụa nhân tạo", "Cotton", "Tuyết mưa"]),
			origin: "Demo",
		}),
	},
];

/**
 * Real-market families: stock/order/PO behaviour for the curated real
 * catalogue. Not part of the weighted core generation (FAMILIES) nor the
 * industry demo pack, so core/demo datasets stay prefix-stable. The
 * `real-*` supplier groups give opening-stock POs their own key space
 * (`seed-real-po-*`), mirroring the industry pack's `demo-*` groups.
 */
const REAL_FAMILIES: Family[] = [
	{
		key: "real-phone",
		prefix: "RDT",
		categorySlug: "dien-thoai-android",
		brands: [
			"apple",
			"samsung",
			"xiaomi",
			"oppo",
			"vivo",
			"realme",
			"honor",
		],
		descriptor: "Điện thoại",
		priceBand: [3_270_000, 47_990_000],
		margin: [0.07, 0.14],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 1,
		popularity: 10,
		qty: [1, 1],
		stockScale: 16,
		group: "real-dien-tu",
		variantAxis: [{ key: "storage", values: ["128GB"], priceSteps: [1] }],
		attributes: () => ({}),
	},
	{
		key: "real-laptop",
		prefix: "RLT",
		categorySlug: "laptop-van-phong",
		brands: ["asus", "lenovo", "acer"],
		descriptor: "Laptop",
		priceBand: [16_990_000, 36_990_000],
		margin: [0.08, 0.15],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "A",
		weight: 1,
		popularity: 6,
		qty: [1, 1],
		stockScale: 9,
		group: "real-dien-tu",
		variantAxis: [{ key: "ram", values: ["16GB"], priceSteps: [1] }],
		attributes: () => ({}),
	},
	{
		key: "real-tablet",
		prefix: "RTB",
		categorySlug: "tablet-android",
		brands: ["xiaomi", "samsung", "lenovo"],
		descriptor: "Máy tính bảng",
		priceBand: [3_690_000, 15_490_000],
		margin: [0.09, 0.16],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 1,
		popularity: 7,
		qty: [1, 1],
		stockScale: 14,
		group: "real-dien-tu",
		variantAxis: [{ key: "storage", values: ["128GB"], priceSteps: [1] }],
		attributes: () => ({}),
	},
	{
		key: "real-accessory",
		prefix: "RPK",
		categorySlug: "tai-nghe",
		brands: ["apple", "sony", "jbl", "anker", "ugreen"],
		descriptor: "Phụ kiện",
		priceBand: [290_000, 9_990_000],
		margin: [0.2, 0.4],
		unit: "cái",
		warrantyMonths: 12,
		zoneCode: "A",
		weight: 1,
		popularity: 12,
		qty: [1, 2],
		stockScale: 60,
		group: "real-dien-tu",
		variantAxis: [{ key: "color", values: ["Đen"], priceSteps: [1] }],
		attributes: () => ({}),
	},
	{
		key: "real-home",
		prefix: "RGD",
		categorySlug: "may-hut-bui",
		brands: ["xiaomi", "dreame"],
		descriptor: "Gia dụng",
		priceBand: [3_790_000, 39_990_000],
		margin: [0.12, 0.25],
		unit: "cái",
		warrantyMonths: 24,
		zoneCode: "B",
		weight: 1,
		popularity: 5,
		qty: [1, 1],
		stockScale: 8,
		group: "real-dien-may",
		variantAxis: [{ key: "color", values: ["Trắng"], priceSteps: [1] }],
		attributes: () => ({}),
		industryKey: "dien-may",
	},
];

const ALL_FAMILIES: Family[] = [
	...FAMILIES,
	...INDUSTRY_FAMILIES,
	...REAL_FAMILIES,
];

const BRAND_NAME = new Map(BRANDS);
const SERIES = [
	"A",
	"X",
	"Pro",
	"Ultra",
	"Neo",
	"Prime",
	"Max",
	"Lite",
	"Plus",
	"Air",
];

function ean13(sequence: number): string {
	const base = `893${String(sequence).padStart(9, "0")}`;
	let sum = 0;
	for (let i = 0; i < 12; i += 1) {
		sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
	}
	return `${base}${(10 - (sum % 10)) % 10}`;
}

function generateProducts(count: number): GeneratedProduct[] {
	const products: GeneratedProduct[] = [];
	const familyCounters = new Map<string, number>();
	for (let index = 0; index < count; index += 1) {
		const rng = rngFor("product", index);
		const family = rng.weighted(
			FAMILIES.map((f) => [f, f.weight] as const),
		);
		const familyIndex = (familyCounters.get(family.key) ?? 0) + 1;
		familyCounters.set(family.key, familyIndex);
		const brandId = rng.pick(family.brands);
		const brandName = BRAND_NAME.get(brandId) ?? brandId;
		const model = `${rng.pick(SERIES)}${rng.int(10, 99)}${rng.chance(0.3) ? ` ${rng.pick(SERIES)}` : ""}`;
		const attributes = family.attributes(rng);
		const kind = attributes.kind;
		const name = kind
			? `${kind} ${brandName} ${model}`
			: `${family.descriptor} ${brandName} ${model}`;
		const productSku = `MER-${family.prefix}-${String(index + 1).padStart(4, "0")}`;
		const basePrice = roundTo(
			rng.range(family.priceBand[0], family.priceBand[1]),
			family.priceBand[1] > 1_000_000 ? 10_000 : 1_000,
		);
		const used = family.zoneCode === "A" && rng.chance(0.04);
		// Variant combinations: primary axis values, secondary axis sampled.
		const primary = family.variantAxis[0];
		if (!primary)
			throw new Error(`family ${family.key} has no variant axis`);
		const variantCount = Math.min(
			primary.values.length,
			rng.weighted([
				[1, 2],
				[2, 5],
				[3, 4],
				[4, 2],
			] as const),
		);
		const variants: GeneratedVariant[] = [];
		for (let v = 0; v < variantCount; v += 1) {
			const vrng = rngFor(`variant-${index}`, v);
			const variantAttributes: Record<string, string> = {};
			let price = basePrice * (primary.priceSteps[v] ?? 1);
			const primaryValue = primary.values[v];
			if (primaryValue) variantAttributes[primary.key] = primaryValue;
			for (const axis of family.variantAxis.slice(1)) {
				const valueIndex = vrng.int(0, axis.values.length - 1);
				const value = axis.values[valueIndex];
				if (value) variantAttributes[axis.key] = value;
				price *= axis.priceSteps[valueIndex] ?? 1;
			}
			price = roundTo(price, price > 1_000_000 ? 10_000 : 1_000);
			const margin = vrng.range(family.margin[0], family.margin[1]);
			// ~6% of variants intentionally have no cost on file.
			const missingCost = vrng.chance(0.06);
			const costPrice = missingCost
				? null
				: Math.min(price - 1_000, roundTo(price * (1 - margin), 1_000));
			const suffix = String.fromCharCode(65 + v);
			variants.push({
				sku: `${productSku}-${suffix}`,
				attributes: variantAttributes,
				price,
				compareAtPrice: vrng.chance(0.55)
					? roundTo(price * vrng.range(1.08, 1.35), 1_000)
					: undefined,
				costPrice,
				barcode: ean13(index * 10 + v + 1),
				condition: used ? "used" : "new",
				grading: used ? vrng.pick(["A", "B"] as const) : undefined,
				warrantyMonths: used ? 6 : family.warrantyMonths,
				stockState: "normal",
			});
		}
		const tags: string[] = [];
		if (rng.chance(0.3)) tags.push("ban-chay");
		if (rng.chance(0.2)) tags.push("moi");
		if (rng.chance(0.25)) tags.push("gia-tot");
		if (family.priceBand[1] > 3_000_000 && rng.chance(0.5))
			tags.push("tra-gop-0");
		if (rng.chance(0.15)) tags.push("flash-sale");
		products.push({
			sku: productSku,
			name,
			brandId,
			brandName,
			categorySlug: family.categorySlug,
			description:
				`${name} thuộc nhóm ${family.descriptor.toLowerCase()} tại MER. ` +
				`Sản phẩm được kiểm tra chất lượng trước khi giao, đổi trả theo chính sách của hệ thống` +
				(family.warrantyMonths > 0
					? ` và bảo hành ${family.warrantyMonths} tháng.`
					: "."),
			tags,
			baseUnit: family.unit,
			unitConversions: family.conversions ?? [],
			attributeValues: {
				...attributes,
				brand: brandName,
				category: family.categorySlug,
				tags: tags.join(","),
				description: `${name} — hàng chính hãng, giao nhanh toàn quốc.`,
			},
			condition: used ? "used" : "new",
			warrantyMonths: used ? 6 : family.warrantyMonths,
			family: family.key,
			industryKey:
				family.industryKey ??
				CORE_FAMILY_INDUSTRY[family.key] ??
				"ban-le",
			isIndustryDemo: false,
			zoneCode: family.zoneCode,
			perishable: family.perishable ?? false,
			variants,
		});
	}
	return products;
}

/**
 * Industry demo products: fixed quota per family (prefix-stable across
 * profiles — small is a subset of large by SKU), demo-labelled names,
 * always costed so revenue/profit reports reconcile cleanly.
 */
function generateIndustryProducts(perFamily: number): GeneratedProduct[] {
	const products: GeneratedProduct[] = [];
	INDUSTRY_FAMILIES.forEach((family, familyIndex) => {
		const industryName =
			DEMO_INDUSTRIES.find((i) => i.key === family.industryKey)?.name ??
			family.industryKey ??
			"demo";
		for (let index = 1; index <= perFamily; index += 1) {
			const rng = rngFor(`industry-product-${family.key}`, index);
			const brandId = rng.pick(family.brands);
			const brandName = BRAND_NAME.get(brandId) ?? brandId;
			const model = `${rng.pick(SERIES)}${rng.int(10, 99)}`;
			const attributes = family.attributes(rng);
			const kind = attributes.kind;
			const name = kind
				? `[Demo] ${kind} ${brandName} ${model}`
				: `[Demo] ${family.descriptor} ${brandName} ${model}`;
			const productSku = `MER-DEMO-${family.prefix}-${String(index).padStart(3, "0")}`;
			const basePrice = roundTo(
				rng.range(family.priceBand[0], family.priceBand[1]),
				family.priceBand[1] > 1_000_000 ? 10_000 : 1_000,
			);
			const primary = family.variantAxis[0];
			if (!primary)
				throw new Error(`family ${family.key} has no variant axis`);
			const variantCount = Math.min(
				primary.values.length,
				2 + (index % 2),
			);
			const variants: GeneratedVariant[] = [];
			for (let v = 0; v < variantCount; v += 1) {
				const vrng = rngFor(
					`industry-variant-${family.key}-${index}`,
					v,
				);
				const variantAttributes: Record<string, string> = {
					demo: "true",
					industry: family.industryKey ?? "demo",
				};
				let price = basePrice * (primary.priceSteps[v] ?? 1);
				const primaryValue = primary.values[v];
				if (primaryValue) variantAttributes[primary.key] = primaryValue;
				for (const axis of family.variantAxis.slice(1)) {
					const valueIndex = vrng.int(0, axis.values.length - 1);
					const value = axis.values[valueIndex];
					if (value) variantAttributes[axis.key] = value;
					price *= axis.priceSteps[valueIndex] ?? 1;
				}
				price = roundTo(price, price > 1_000_000 ? 10_000 : 1_000);
				const margin = vrng.range(family.margin[0], family.margin[1]);
				const costPrice = Math.min(
					price - 1_000,
					roundTo(price * (1 - margin), 1_000),
				);
				variants.push({
					sku: `${productSku}-${String.fromCharCode(65 + v)}`,
					attributes: variantAttributes,
					price,
					compareAtPrice: vrng.chance(0.5)
						? roundTo(price * vrng.range(1.1, 1.4), 1_000)
						: undefined,
					costPrice,
					barcode: ean13(
						500_000 + familyIndex * 1_000 + index * 10 + v,
					),
					condition: "new",
					warrantyMonths: family.warrantyMonths,
					stockState: "normal",
				});
			}
			const tags = ["demo-nganh-hang", family.industryKey ?? "demo"];
			if (index % 3 === 0) tags.push("ban-chay");
			if (index % 4 === 0) tags.push("moi");
			const description =
				`${name} — dữ liệu demo ngành ${industryName} để hình dung ` +
				`luồng xử lý và vận hành trên admin MER. Không phải sản phẩm, ` +
				`dịch vụ hay thành tích khách hàng thật.`;
			products.push({
				sku: productSku,
				name,
				brandId,
				brandName,
				categorySlug: family.categorySlug,
				description,
				tags,
				baseUnit: family.unit,
				unitConversions: family.conversions ?? [],
				attributeValues: {
					...attributes,
					brand: brandName,
					category: family.categorySlug,
					tags: tags.join(","),
					industry: family.industryKey ?? "demo",
					industryName,
					demo: "true",
					description,
				},
				condition: "new",
				warrantyMonths: family.warrantyMonths,
				family: family.key,
				industryKey: family.industryKey ?? "demo",
				isIndustryDemo: true,
				zoneCode: family.zoneCode,
				perishable: family.perishable ?? false,
				variants,
			});
		}
	});
	return products;
}

/**
 * Real-market products: the curated catalogue from `./real-catalog.ts`
 * mapped onto GeneratedProduct. Same list in both profiles (the market
 * does not shrink with the seed profile); orders/stock scale instead.
 * Source + capture date are stamped into attributeValues so the seeded
 * catalogue itself carries its provenance (seed metadata).
 */
function generateRealProducts(): GeneratedProduct[] {
	const familyByKey = new Map(REAL_FAMILIES.map((f) => [f.key, f]));
	return REAL_PRODUCTS.map((spec, productIndex) => {
		const family = familyByKey.get(spec.family);
		if (!family) throw new Error(`unknown real family ${spec.family}`);
		const brandName = BRAND_NAME.get(spec.brandId) ?? spec.brandId;
		const productSku = `MER-REAL-${spec.code}`;
		const margin = (family.margin[0] + family.margin[1]) / 2;
		const variants: GeneratedVariant[] = spec.variants.map(
			(variant, v) => ({
				sku: `${productSku}-${String.fromCharCode(65 + v)}`,
				attributes: { ...variant.attributes },
				price: variant.price,
				compareAtPrice: variant.compareAtPrice,
				costPrice: Math.min(
					variant.price - 1_000,
					roundTo(variant.price * (1 - margin), 1_000),
				),
				barcode: ean13(900_000 + productIndex * 10 + v + 1),
				condition: "new",
				warrantyMonths: spec.warrantyMonths,
				stockState: "normal",
			}),
		);
		const tags = ["hang-that"];
		if (productIndex % 3 === 0) tags.push("ban-chay");
		if (Math.min(...spec.variants.map((x) => x.price)) > 3_000_000)
			tags.push("tra-gop-0");
		const specSummary = Object.values(spec.specs).slice(0, 3).join(" · ");
		const description =
			`${spec.name}${specSummary ? ` (${specSummary})` : ""}. ` +
			`Hàng chính hãng tại hệ thống MER, bảo hành ${spec.warrantyMonths} tháng, ` +
			`đổi trả theo chính sách của hệ thống.`;
		return {
			sku: productSku,
			name: spec.name,
			brandId: spec.brandId,
			brandName,
			categorySlug: spec.categorySlug,
			description,
			tags,
			baseUnit: family.unit,
			unitConversions: [],
			attributeValues: {
				...spec.specs,
				brand: brandName,
				category: spec.categorySlug,
				tags: tags.join(","),
				description,
				seedSource: spec.source,
				seedSourceCapturedAt: REAL_SEED_METADATA.capturedAt,
				seedPriceBasis: "observed-listing",
			},
			condition: "new",
			warrantyMonths: spec.warrantyMonths,
			family: family.key,
			industryKey: family.industryKey ?? "ban-le",
			isIndustryDemo: false,
			zoneCode: family.zoneCode,
			perishable: false,
			variants,
		};
	});
}

// ── Customers & suppliers ─────────────────────────────────────────────

const FAMILY_NAMES = [
	"Nguyễn",
	"Trần",
	"Lê",
	"Phạm",
	"Hoàng",
	"Huỳnh",
	"Vũ",
	"Đặng",
	"Bùi",
	"Đỗ",
	"Hồ",
	"Ngô",
	"Dương",
	"Lý",
];
const MIDDLE_NAMES = [
	"Văn",
	"Thị",
	"Minh",
	"Thanh",
	"Quốc",
	"Phương",
	"Đức",
	"Thu",
	"Hữu",
	"Ngọc",
];
const GIVEN_NAMES = [
	"An",
	"Bình",
	"Chi",
	"Dũng",
	"Hà",
	"Hùng",
	"Lan",
	"Linh",
	"Nam",
	"Phúc",
	"Quân",
	"Thảo",
	"Trang",
	"Tuấn",
	"Vy",
	"Khang",
	"My",
	"Sơn",
	"Tâm",
	"Yến",
];
const CITIES = [
	"Hồ Chí Minh",
	"Hà Nội",
	"Đà Nẵng",
	"Cần Thơ",
	"Hải Phòng",
	"Bình Dương",
	"Đồng Nai",
	"Khánh Hòa",
	"Nghệ An",
	"Quảng Ninh",
];
const STREETS = [
	"Nguyễn Huệ",
	"Lê Lợi",
	"Trần Hưng Đạo",
	"Nguyễn Trãi",
	"Điện Biên Phủ",
	"Hai Bà Trưng",
	"Lý Thường Kiệt",
	"Phạm Văn Đồng",
	"Võ Văn Kiệt",
	"Cách Mạng Tháng Tám",
];
const SEGMENTS = [
	{
		name: "Khách hàng thân thiết",
		description: "Mua sắm thường xuyên, tích điểm cao",
	},
	{
		name: "Học sinh & sinh viên",
		description: "Ưu đãi theo chương trình học sinh",
	},
	{ name: "Gia đình trẻ", description: "Nhu cầu mẹ bé và gia dụng" },
	{ name: "Khách doanh nghiệp", description: "Mua sỉ và trang bị văn phòng" },
	{ name: "Khách mua online", description: "Chủ yếu mua qua web và sàn" },
	{
		name: "Khách demo đa ngành",
		description:
			"Khách hàng mẫu (demo) của các ngành mỹ phẩm, nội thất, F&B, bất động sản, dịch vụ",
	},
];

function slugifyName(name: string): string {
	return name
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/đ/g, "d")
		.replace(/Đ/g, "D")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ".")
		.replace(/^\.|\.$/g, "");
}

function generateCustomers(count: number): GeneratedCustomer[] {
	const customers: GeneratedCustomer[] = [];
	for (let index = 0; index < count; index += 1) {
		const rng = rngFor("customer", index);
		const business = index % 14 === 13;
		const city = rng.pick(CITIES);
		const phone = `${rng.pick(["090", "091", "093", "094", "096", "097", "098", "032", "033", "035", "070", "077", "079"])}${String(1_000_000 + ((index * 7_919) % 8_999_999)).padStart(7, "0")}`;
		if (business) {
			const name = `Công ty TNHH ${rng.pick(["Thương mại", "Dịch vụ", "Phân phối", "Công nghệ"])} ${rng.pick(["An Phát", "Minh Khang", "Thịnh Vượng", "Đại Dương", "Hoàng Gia", "Phú Quý"])} ${index + 1}`;
			customers.push({
				key: `cus-rich-${String(index + 1).padStart(4, "0")}`,
				name,
				type: "business",
				phone,
				email: `lienhe${index + 1}@doanhnghiep.example.vn`,
				taxCode: String(3_000_000_000 + index * 137),
				address: `${rng.int(1, 499)} ${rng.pick(STREETS)}, ${city}`,
				city,
				segment: "Khách doanh nghiệp",
				isStudent: false,
			});
			continue;
		}
		const name = `${rng.pick(FAMILY_NAMES)} ${rng.pick(MIDDLE_NAMES)} ${rng.pick(GIVEN_NAMES)}`;
		const isStudent = rng.chance(0.14);
		customers.push({
			key: `cus-rich-${String(index + 1).padStart(4, "0")}`,
			name,
			type: "individual",
			phone,
			email: `${slugifyName(name)}.${index + 1}@example.vn`,
			address: `${rng.int(1, 499)} ${rng.pick(STREETS)}, ${city}`,
			city,
			segment: isStudent
				? "Học sinh & sinh viên"
				: rng.pick(
						SEGMENTS.slice(0, 3).concat(
							SEGMENTS[4] ? [SEGMENTS[4]] : [],
						),
					).name,
			isStudent,
		});
	}
	return customers;
}

/**
 * Industry demo customers: own natural keys (`cus-demo-*`, phone prefix
 * 089 which the core generator never uses), demo-labelled segment.
 * Prefix-stable across profiles.
 */
function generateIndustryCustomers(count: number): GeneratedCustomer[] {
	const customers: GeneratedCustomer[] = [];
	for (let index = 1; index <= count; index += 1) {
		const rng = rngFor("industry-customer", index);
		const business = index % 7 === 0;
		const city = rng.pick(CITIES);
		const phone = `089${String(2_000_000 + index * 1_013).padStart(7, "0")}`;
		if (business) {
			customers.push({
				key: `cus-demo-${String(index).padStart(4, "0")}`,
				name: `Doanh nghiệp demo ${index} (${city})`,
				type: "business",
				phone,
				email: `demo-doanh-nghiep-${index}@example.vn`,
				taxCode: String(3_200_000_000 + index * 149),
				address: `${rng.int(1, 499)} ${rng.pick(STREETS)}, ${city} (địa chỉ demo)`,
				city,
				segment: "Khách demo đa ngành",
				isStudent: false,
			});
			continue;
		}
		const name = `${rng.pick(FAMILY_NAMES)} ${rng.pick(MIDDLE_NAMES)} ${rng.pick(GIVEN_NAMES)} (demo)`;
		customers.push({
			key: `cus-demo-${String(index).padStart(4, "0")}`,
			name,
			type: "individual",
			phone,
			email: `khach-demo-${index}@example.vn`,
			address: `${rng.int(1, 499)} ${rng.pick(STREETS)}, ${city} (địa chỉ demo)`,
			city,
			segment: "Khách demo đa ngành",
			isStudent: false,
		});
	}
	return customers;
}

const SUPPLIER_DEFS: { group: string; names: string[] }[] = [
	{
		group: "dien-tu",
		names: [
			"Phân phối Điện tử An Phát",
			"Công nghệ Số Minh Khang",
			"Thiết bị Số Đại Dương",
		],
	},
	{
		group: "dien-may",
		names: [
			"Điện máy Hoàng Gia",
			"Gia dụng Thịnh Vượng",
			"Điện lạnh Phú Quý",
		],
	},
	{
		group: "tieu-dung",
		names: [
			"Hàng tiêu dùng Sông Hồng",
			"Thực phẩm An Bình",
			"Phân phối Bách Hóa Minh Anh",
			"Đồ uống Tân Tiến",
		],
	},
	{
		group: "thoi-trang",
		names: ["Thời trang Việt Tiến Phát", "Giày dép An Đông"],
	},
	// Industry demo pack suppliers (appended: core supplier codes stay stable).
	{
		group: "demo-my-pham",
		names: ["Mỹ phẩm Demo Sài Gòn", "Làm đẹp Demo Hà Nội"],
	},
	{
		group: "demo-noi-that",
		names: ["Nội thất Demo Bình Dương", "Trang trí Demo Đà Nẵng"],
	},
	{
		group: "demo-fnb",
		names: ["Nguyên liệu F&B Demo", "Thực phẩm Quán Demo"],
	},
	{
		group: "demo-bat-dong-san",
		names: ["Sàn giao dịch Demo Land", "Môi giới Demo Property"],
	},
	{
		group: "demo-dich-vu",
		names: ["Vận hành Dịch vụ Demo", "Đào tạo Demo Academy"],
	},
	{
		group: "demo-o-to-xe-may",
		names: ["Phụ kiện Xe Demo", "Chăm sóc Xe Demo Auto"],
	},
	{
		group: "demo-xay-dung",
		names: ["Vật liệu Xây dựng Demo", "Hoàn thiện Công trình Demo"],
	},
	{
		group: "demo-thoi-trang",
		names: ["Thời trang Nữ Demo", "May mặc Demo Fashion"],
	},
];

function generateSuppliers(): GeneratedSupplier[] {
	const suppliers: GeneratedSupplier[] = [];
	let index = 0;
	for (const def of SUPPLIER_DEFS) {
		for (const name of def.names) {
			index += 1;
			const rng = rngFor("supplier", index);
			suppliers.push({
				code: `NCC-${String(index).padStart(3, "0")}`,
				name: `Công ty TNHH ${name}`,
				taxCode: String(3_100_000_000 + index * 271),
				phone: `028${String(3_800_000 + index * 1_337).slice(0, 7)}`,
				email: `kinhdoanh${index}@nhacungcap.example.vn`,
				address: `${rng.int(10, 300)} ${rng.pick(STREETS)}, ${rng.pick(CITIES)}`,
				paymentTermDays: rng.pick([15, 30, 30, 45]),
				leadTimeDays: rng.int(2, 10),
				group: def.group,
			});
		}
	}
	return suppliers;
}

// ── Orders ────────────────────────────────────────────────────────────

/** Seasonality weight for a day offset: weekends, sale days, payday, trend. */
export function dayWeight(
	anchorMs: number,
	dayOffset: number,
	historyDays: number,
): number {
	const date = new Date(anchorMs - dayOffset * DAY_MS);
	const weekday = date.getUTCDay();
	const dayOfMonth = date.getUTCDate();
	let weight = 1;
	if (weekday === 0 || weekday === 6) weight *= 1.55;
	if (weekday === 5) weight *= 1.2;
	if ([9, 11, 15, 25].includes(dayOfMonth)) weight *= 1.7;
	if (dayOfMonth === 1 || dayOfMonth === 15) weight *= 1.25;
	// Gentle growth toward the present.
	weight *= 0.75 + 0.5 * (1 - dayOffset / Math.max(1, historyDays));
	return weight;
}

interface VariantRef {
	product: GeneratedProduct;
	variant: GeneratedVariant;
	family: Family;
}

function generateOrders(
	config: SeedProfileConfig,
	anchorMs: number,
	products: GeneratedProduct[],
	customers: GeneratedCustomer[],
	warehouses: GeneratedWarehouse[],
): GeneratedOrder[] {
	const familyByKey = new Map(FAMILIES.map((f) => [f.key, f]));
	const variantRefs: VariantRef[] = [];
	for (const product of products) {
		const family = familyByKey.get(product.family);
		if (!family) continue;
		for (const variant of product.variants) {
			variantRefs.push({ product, variant, family });
		}
	}
	const businessCustomers = customers.filter((c) => c.type === "business");
	const dayWeights: number[] = [];
	for (let offset = 0; offset < config.historyDays; offset += 1) {
		dayWeights.push(dayWeight(anchorMs, offset, config.historyDays));
	}
	const orders: GeneratedOrder[] = [];
	for (let index = 0; index < config.orders; index += 1) {
		const rng = rngFor("order", index);
		const channel = rng.weighted([
			["pos", 40],
			["web", 20],
			["marketplace", 18],
			["social", 10],
			["b2b", 12],
		] as const);
		const dayOffset = rng.weighted(
			dayWeights.map((weight, offset) => [offset, weight] as const),
		);
		const businessDateMs =
			anchorMs -
			dayOffset * DAY_MS +
			rng.int(8, 21) * 3_600_000 +
			rng.int(0, 59) * 60_000;
		const warehouse =
			channel === "pos"
				? rng.pick(warehouses.filter((w) => w.kind === "store"))
				: rng.weighted(
						warehouses.map(
							(w) =>
								[
									w,
									w.kind === "central"
										? 4
										: w.kind === "store"
											? 2
											: 1,
								] as const,
						),
					);
		const customer =
			channel === "b2b" && businessCustomers.length > 0
				? rng.pick(businessCustomers)
				: customers[
						Math.min(
							customers.length - 1,
							Math.floor(
								customers.length * Math.pow(rng.next(), 1.6),
							),
						)
					];
		if (!customer) throw new Error("no customers generated");
		const lineCount =
			channel === "b2b"
				? rng.weighted([
						[2, 3],
						[3, 4],
						[4, 2],
						[5, 1],
					] as const)
				: rng.weighted([
						[1, 5],
						[2, 4],
						[3, 2],
						[4, 1],
					] as const);
		const lines: GeneratedOrderLine[] = [];
		const usedSkus = new Set<string>();
		for (let l = 0; l < lineCount; l += 1) {
			const ref = rng.weighted(
				variantRefs.map((r) => [r, r.family.popularity] as const),
			);
			if (usedSkus.has(ref.variant.sku)) continue;
			usedSkus.add(ref.variant.sku);
			const quantity =
				channel === "b2b"
					? rng.int(2, 12)
					: rng.int(ref.family.qty[0], ref.family.qty[1]);
			// Channel price drift: marketplace/social run small promos.
			// B2B dealer orders price from the price list (= variant price),
			// so no drift there; marketplace/social run small promos.
			const drift =
				channel === "marketplace" || channel === "social"
					? rng.range(0.94, 1)
					: 1;
			const unitPrice = roundTo(ref.variant.price * drift, 1_000);
			lines.push({
				sku: ref.variant.sku,
				quantity,
				unitPrice,
				discountAmount: 0,
				costPrice: ref.variant.costPrice,
			});
		}
		if (lines.length === 0) continue;
		let subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
		// Promotion/voucher discount on a slice of retail orders.
		let discountTotal = 0;
		let voucherCode: string | undefined;
		let campaignKey: string | undefined;
		if (channel !== "b2b" && rng.chance(0.22)) {
			const rate = rng.range(0.03, 0.12);
			discountTotal = Math.min(roundTo(subtotal * rate, 1_000), 500_000);
			if (rng.chance(0.45)) {
				voucherCode = rng.pick([
					"MERGIAM5",
					"MERGIAM10",
					"MERFREESHIP",
					"MERHSSV",
				]);
			} else {
				campaignKey = rng.pick([
					"promo-percent",
					"promo-flash",
					"promo-payment",
				]);
			}
			if (channel === "pos") {
				// POS lines carry an explicit discountAmount.
				let remaining = discountTotal;
				lines.forEach((line, i) => {
					const share =
						i === lines.length - 1
							? remaining
							: Math.min(
									remaining,
									Math.floor(
										(discountTotal *
											line.quantity *
											line.unitPrice) /
											subtotal,
									),
								);
					line.discountAmount = share;
					remaining -= share;
				});
			} else {
				// Omnichannel/social lines have no discount field: fold the
				// promotion into the unit price so service totals match.
				const before = subtotal;
				for (const line of lines) {
					line.unitPrice = Math.max(
						1_000,
						roundTo(line.unitPrice * (1 - rate), 1_000),
					);
				}
				subtotal = lines.reduce(
					(s, l) => s + l.quantity * l.unitPrice,
					0,
				);
				discountTotal = before - subtotal;
			}
		}
		const total = subtotal - (channel === "pos" ? discountTotal : 0);
		let status: GeneratedOrderStatus;
		let paymentState: GeneratedPaymentState;
		let paymentMethod: GeneratedOrder["paymentMethod"];
		if (channel === "pos") {
			status = rng.weighted([
				["completed", 88],
				["partially-returned", 7],
				["returned", 3],
				["refunded", 2],
			] as const);
			paymentState = "paid";
			paymentMethod = rng.weighted([
				["cash", 45],
				["card", 35],
				["bank-transfer", 20],
			] as const);
		} else if (channel === "b2b") {
			status = rng.weighted([
				["confirmed", 22],
				["delivered", 18],
				["invoiced", 60],
			] as const);
			paymentMethod = "credit";
			paymentState =
				status === "invoiced"
					? rng.weighted([
							["paid", 45],
							["partial", 25],
							["unpaid", 30],
						] as const)
					: "unpaid";
		} else if (channel === "social") {
			status = rng.weighted([
				["delivered", 62],
				["confirmed", 13],
				["pending", 17],
				["cancelled", 8],
			] as const);
			paymentMethod = rng.weighted([
				["cod", 55],
				["bank-transfer", 45],
			] as const);
			paymentState =
				status === "delivered" || status === "confirmed"
					? rng.weighted([
							["paid", 78],
							["unpaid", 10],
							["partial", 6],
							["overdue", 6],
						] as const)
					: "unpaid";
		} else {
			status = rng.weighted([
				["delivered", 70],
				["shipping", 9],
				["confirmed", 7],
				["pending", 7],
				["cancelled", 7],
			] as const);
			paymentMethod = rng.weighted([
				["cod", 40],
				["bank-transfer", 35],
				["card", 25],
			] as const);
			paymentState =
				status === "delivered" ||
				status === "shipping" ||
				status === "confirmed"
					? rng.weighted([
							["paid", 80],
							["unpaid", 8],
							["partial", 6],
							["overdue", 6],
						] as const)
					: "unpaid";
		}
		const returnLines: { sku: string; quantity: number }[] = [];
		let refundAmount = 0;
		if (status === "returned" || status === "refunded") {
			for (const line of lines) {
				returnLines.push({ sku: line.sku, quantity: line.quantity });
			}
			refundAmount = total;
		} else if (status === "partially-returned") {
			const first = lines[0];
			if (first) {
				const quantity = Math.max(1, Math.ceil(first.quantity / 2));
				returnLines.push({ sku: first.sku, quantity });
				refundAmount = Math.round(
					((first.quantity * first.unitPrice - first.discountAmount) *
						quantity) /
						first.quantity,
				);
			}
		}
		const recognized =
			channel === "pos" ||
			status === "delivered" ||
			status === "shipping" ||
			status === "confirmed" ||
			status === "invoiced";
		const fees = {
			platform:
				recognized && channel === "marketplace"
					? Math.round(total * rng.range(0.04, 0.08))
					: 0,
			affiliate:
				recognized &&
				(channel === "marketplace" || channel === "social") &&
				rng.chance(0.35)
					? Math.round(total * rng.range(0.01, 0.03))
					: 0,
			shipping:
				recognized && channel !== "pos" ? rng.int(15, 45) * 1_000 : 0,
			ads:
				recognized && channel !== "pos" && channel !== "b2b"
					? Math.round(total * rng.range(0.008, 0.025))
					: 0,
			card:
				recognized && paymentMethod === "card"
					? Math.round(total * 0.011)
					: 0,
		};
		orders.push({
			key: `seed-rich-${channel}-${String(index + 1).padStart(6, "0")}`,
			channel,
			status,
			paymentState,
			paymentMethod,
			businessDateMs,
			dayOffset,
			customerKey: customer.key,
			warehouseCode: warehouse.code,
			lines,
			subtotal,
			discountTotal,
			total,
			returnLines,
			refundAmount,
			fees,
			voucherCode,
			campaignKey,
		});
	}
	return orders;
}

/**
 * Industry demo orders: same-industry baskets over the industry pack
 * only, with a deterministic channel/status cycle so every lifecycle
 * state (pending/confirmed/shipping/delivered/completed/cancelled/
 * returned/refunded/partially-returned/invoiced) and payment state
 * (paid/unpaid/partial/overdue) is guaranteed present in both
 * profiles. Totals always equal line sums (POS discount allocated per
 * line; other channels fold the promotion into unit price, mirroring
 * the core generator so service totals match).
 */
function generateIndustryOrders(
	config: SeedProfileConfig,
	anchorMs: number,
	industryProducts: GeneratedProduct[],
	demoCustomers: GeneratedCustomer[],
	warehouses: GeneratedWarehouse[],
): GeneratedOrder[] {
	const familyByKey = new Map(INDUSTRY_FAMILIES.map((f) => [f.key, f]));
	const refsByFamily = new Map<string, VariantRef[]>();
	for (const product of industryProducts) {
		const family = familyByKey.get(product.family);
		if (!family) continue;
		const refs = refsByFamily.get(family.key) ?? [];
		for (const variant of product.variants)
			refs.push({ product, variant, family });
		refsByFamily.set(family.key, refs);
	}
	const families = INDUSTRY_FAMILIES.filter((f) => refsByFamily.has(f.key));
	if (families.length === 0 || demoCustomers.length === 0) return [];
	const stores = warehouses.filter((w) => w.kind === "store");
	const central = warehouses[0];
	const dayWeights: number[] = [];
	for (let offset = 0; offset < config.historyDays; offset += 1) {
		dayWeights.push(dayWeight(anchorMs, offset, config.historyDays));
	}
	const channelCycle: GeneratedChannel[] = [
		"pos",
		"pos",
		"web",
		"pos",
		"marketplace",
		"web",
		"pos",
		"social",
		"b2b",
		"pos",
		"web",
		"marketplace",
		"pos",
		"web",
		"social",
		"pos",
		"b2b",
		"marketplace",
		"web",
		"pos",
	];
	const statusCycle: Record<GeneratedChannel, GeneratedOrderStatus[]> = {
		pos: [
			"completed",
			"completed",
			"completed",
			"partially-returned",
			"completed",
			"returned",
			"completed",
			"refunded",
		],
		web: [
			"delivered",
			"delivered",
			"shipping",
			"confirmed",
			"delivered",
			"pending",
			"cancelled",
		],
		marketplace: [
			"delivered",
			"shipping",
			"delivered",
			"confirmed",
			"pending",
			"cancelled",
		],
		social: ["delivered", "confirmed", "pending", "delivered", "cancelled"],
		b2b: ["invoiced", "invoiced", "delivered", "confirmed"],
	};
	const orders: GeneratedOrder[] = [];
	const channelCounters = new Map<GeneratedChannel, number>();
	for (let index = 0; index < config.industryOrders; index += 1) {
		const rng = rngFor("industry-order", index);
		const family = families[index % families.length];
		if (!family) continue;
		const refs = refsByFamily.get(family.key) ?? [];
		if (refs.length === 0) continue;
		// Real-estate deposits and furniture never go through marketplace
		// flash channels in this demo; route them to web/POS/B2B.
		let channel = channelCycle[index % channelCycle.length] ?? "pos";
		if (
			(family.industryKey === "bat-dong-san" ||
				family.industryKey === "noi-that") &&
			(channel === "marketplace" || channel === "social")
		) {
			channel = "web";
		}
		const statuses = statusCycle[channel];
		const channelIndex = channelCounters.get(channel) ?? 0;
		channelCounters.set(channel, channelIndex + 1);
		const status =
			statuses[channelIndex % statuses.length] ??
			statuses[0] ??
			"completed";
		const dayOffset = rng.weighted(
			dayWeights.map((weight, offset) => [offset, weight] as const),
		);
		const businessDateMs =
			anchorMs -
			dayOffset * DAY_MS +
			rng.int(8, 21) * 3_600_000 +
			rng.int(0, 59) * 60_000;
		const warehouse =
			channel === "pos"
				? (stores[index % Math.max(1, stores.length)] ?? central)
				: channel === "b2b"
					? rng.pick(warehouses)
					: central;
		if (!warehouse) continue;
		const customer =
			demoCustomers[(index * 7 + rng.int(0, 5)) % demoCustomers.length];
		if (!customer) continue;
		const lineCount = rng.weighted([
			[1, 5],
			[2, 4],
			[3, 2],
		] as const);
		const lines: GeneratedOrderLine[] = [];
		const usedSkus = new Set<string>();
		for (let l = 0; l < lineCount; l += 1) {
			const ref = rng.pick(refs);
			if (usedSkus.has(ref.variant.sku)) continue;
			usedSkus.add(ref.variant.sku);
			const quantity =
				channel === "b2b" && family.qty[1] > 1
					? rng.int(2, Math.min(12, family.qty[1] * 3))
					: rng.int(family.qty[0], family.qty[1]);
			const drift =
				channel === "marketplace" || channel === "social"
					? rng.range(0.94, 1)
					: 1;
			lines.push({
				sku: ref.variant.sku,
				quantity,
				unitPrice: roundTo(ref.variant.price * drift, 1_000),
				discountAmount: 0,
				costPrice: ref.variant.costPrice,
			});
		}
		if (lines.length === 0) continue;
		let subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
		let discountTotal = 0;
		let voucherCode: string | undefined;
		if (channel !== "b2b" && index % 5 === 4) {
			const rate = 0.05;
			if (channel === "pos") {
				discountTotal = Math.min(
					roundTo(subtotal * rate, 1_000),
					500_000,
				);
				let remaining = discountTotal;
				lines.forEach((line, i) => {
					const share =
						i === lines.length - 1
							? remaining
							: Math.min(
									remaining,
									Math.floor(
										(discountTotal *
											line.quantity *
											line.unitPrice) /
											subtotal,
									),
								);
					line.discountAmount = share;
					remaining -= share;
				});
				voucherCode = "MERGIAM5";
			} else {
				const before = subtotal;
				for (const line of lines) {
					line.unitPrice = Math.max(
						1_000,
						roundTo(line.unitPrice * (1 - rate), 1_000),
					);
				}
				subtotal = lines.reduce(
					(s, l) => s + l.quantity * l.unitPrice,
					0,
				);
				discountTotal = before - subtotal;
				voucherCode = "MERGIAM5";
			}
		}
		const total = subtotal - (channel === "pos" ? discountTotal : 0);
		const paymentMethod: GeneratedOrder["paymentMethod"] =
			channel === "pos"
				? rng.weighted([
						["cash", 40],
						["card", 35],
						["bank-transfer", 25],
					] as const)
				: channel === "b2b"
					? "credit"
					: rng.weighted([
							["cod", 45],
							["bank-transfer", 35],
							["card", 20],
						] as const);
		let paymentState: GeneratedPaymentState = "paid";
		if (status === "pending" || status === "cancelled")
			paymentState = "unpaid";
		else if (channel === "b2b" && status !== "invoiced")
			paymentState = "unpaid";
		else if (index % 11 === 10) paymentState = "overdue";
		else if (index % 7 === 6) paymentState = "partial";
		else if (index % 13 === 12) paymentState = "unpaid";
		if (channel === "pos") paymentState = "paid";
		const returnLines: { sku: string; quantity: number }[] = [];
		let refundAmount = 0;
		if (status === "returned" || status === "refunded") {
			for (const line of lines) {
				returnLines.push({ sku: line.sku, quantity: line.quantity });
			}
			refundAmount = total;
		} else if (status === "partially-returned") {
			const first = lines[0];
			if (first) {
				const quantity = Math.max(1, Math.ceil(first.quantity / 2));
				returnLines.push({ sku: first.sku, quantity });
				refundAmount = Math.round(
					((first.quantity * first.unitPrice - first.discountAmount) *
						quantity) /
						first.quantity,
				);
			}
		}
		const recognized =
			channel === "pos" ||
			status === "delivered" ||
			status === "shipping" ||
			status === "confirmed" ||
			status === "invoiced";
		const fees = {
			platform:
				recognized && channel === "marketplace"
					? Math.round(total * rng.range(0.04, 0.08))
					: 0,
			affiliate:
				recognized &&
				(channel === "marketplace" || channel === "social") &&
				rng.chance(0.35)
					? Math.round(total * rng.range(0.01, 0.03))
					: 0,
			shipping:
				recognized && channel !== "pos" ? rng.int(15, 45) * 1_000 : 0,
			ads:
				recognized && channel !== "pos" && channel !== "b2b"
					? Math.round(total * rng.range(0.008, 0.025))
					: 0,
			card:
				recognized && paymentMethod === "card"
					? Math.round(total * 0.011)
					: 0,
		};
		orders.push({
			key: `seed-demo-${channel}-${String(index + 1).padStart(6, "0")}`,
			channel,
			status,
			paymentState,
			paymentMethod,
			businessDateMs,
			dayOffset,
			customerKey: customer.key,
			warehouseCode: warehouse.code,
			lines,
			subtotal,
			discountTotal,
			total,
			returnLines,
			refundAmount,
			fees,
			voucherCode,
		});
	}
	return orders;
}

/**
 * Real-market orders: deterministic channel/status cycle over the
 * curated real catalogue only, reusing core customers (real products
 * sell to the same retail base). Own key space (`seed-real-*`) so
 * existing core/demo orders are never rewritten on re-seed; every
 * lifecycle status and payment state appears in both profiles.
 * Baskets stay same-family (a phone + its accessory family is the
 * realistic attach pattern; a fridge + earbuds is not).
 */
function generateRealOrders(
	config: SeedProfileConfig,
	anchorMs: number,
	realProducts: GeneratedProduct[],
	customers: GeneratedCustomer[],
	warehouses: GeneratedWarehouse[],
): GeneratedOrder[] {
	const familyByKey = new Map(REAL_FAMILIES.map((f) => [f.key, f]));
	const refsByFamily = new Map<string, VariantRef[]>();
	for (const product of realProducts) {
		const family = familyByKey.get(product.family);
		if (!family) continue;
		const refs = refsByFamily.get(family.key) ?? [];
		for (const variant of product.variants)
			refs.push({ product, variant, family });
		refsByFamily.set(family.key, refs);
	}
	const families = REAL_FAMILIES.filter((f) => refsByFamily.has(f.key));
	if (families.length === 0 || customers.length === 0) return [];
	const stores = warehouses.filter((w) => w.kind === "store");
	const central = warehouses[0];
	const dayWeights: number[] = [];
	for (let offset = 0; offset < config.historyDays; offset += 1) {
		dayWeights.push(dayWeight(anchorMs, offset, config.historyDays));
	}
	const channelCycle: GeneratedChannel[] = [
		"pos",
		"web",
		"pos",
		"marketplace",
		"pos",
		"web",
		"social",
		"pos",
		"b2b",
		"web",
		"pos",
		"marketplace",
		"pos",
		"web",
		"pos",
		"social",
		"pos",
		"b2b",
		"web",
		"pos",
	];
	const statusCycle: Record<GeneratedChannel, GeneratedOrderStatus[]> = {
		pos: [
			"completed",
			"completed",
			"completed",
			"partially-returned",
			"completed",
			"returned",
			"completed",
			"refunded",
		],
		web: [
			"delivered",
			"delivered",
			"shipping",
			"confirmed",
			"delivered",
			"pending",
			"cancelled",
		],
		marketplace: [
			"delivered",
			"shipping",
			"delivered",
			"confirmed",
			"pending",
			"cancelled",
		],
		social: ["delivered", "confirmed", "pending", "delivered", "cancelled"],
		b2b: ["invoiced", "invoiced", "delivered", "confirmed"],
	};
	const orders: GeneratedOrder[] = [];
	const channelCounters = new Map<GeneratedChannel, number>();
	for (let index = 0; index < config.realOrders; index += 1) {
		const rng = rngFor("real-order", index);
		// Weighted family rotation: phones/accessories sell most often.
		const family = rng.weighted(
			families.map((f) => [f, f.popularity] as const),
		);
		const refs = refsByFamily.get(family.key) ?? [];
		if (refs.length === 0) continue;
		const channel = channelCycle[index % channelCycle.length] ?? "pos";
		const statuses = statusCycle[channel];
		const channelIndex = channelCounters.get(channel) ?? 0;
		channelCounters.set(channel, channelIndex + 1);
		const status =
			statuses[channelIndex % statuses.length] ??
			statuses[0] ??
			"completed";
		const dayOffset = rng.weighted(
			dayWeights.map((weight, offset) => [offset, weight] as const),
		);
		const businessDateMs =
			anchorMs -
			dayOffset * DAY_MS +
			rng.int(8, 21) * 3_600_000 +
			rng.int(0, 59) * 60_000;
		const warehouse =
			channel === "pos"
				? (stores[index % Math.max(1, stores.length)] ?? central)
				: channel === "b2b"
					? rng.pick(warehouses)
					: central;
		if (!warehouse) continue;
		const customer =
			customers[
				Math.min(
					customers.length - 1,
					Math.floor(customers.length * Math.pow(rng.next(), 1.4)),
				)
			];
		if (!customer) continue;
		const lineCount = rng.weighted([
			[1, 6],
			[2, 3],
			[3, 1],
		] as const);
		const lines: GeneratedOrderLine[] = [];
		const usedSkus = new Set<string>();
		for (let l = 0; l < lineCount; l += 1) {
			const ref = rng.pick(refs);
			if (usedSkus.has(ref.variant.sku)) continue;
			usedSkus.add(ref.variant.sku);
			const quantity =
				channel === "b2b"
					? rng.int(2, 6)
					: rng.int(family.qty[0], family.qty[1]);
			const drift =
				channel === "marketplace" || channel === "social"
					? rng.range(0.95, 1)
					: 1;
			lines.push({
				sku: ref.variant.sku,
				quantity,
				unitPrice: roundTo(ref.variant.price * drift, 1_000),
				discountAmount: 0,
				costPrice: ref.variant.costPrice,
			});
		}
		if (lines.length === 0) continue;
		let subtotal = lines.reduce(
			(sum, l) => sum + l.quantity * l.unitPrice,
			0,
		);
		let discountTotal = 0;
		let voucherCode: string | undefined;
		if (channel !== "b2b" && index % 5 === 4) {
			const rate = 0.05;
			if (channel === "pos") {
				discountTotal = Math.min(
					roundTo(subtotal * rate, 1_000),
					500_000,
				);
				let remaining = discountTotal;
				lines.forEach((line, i) => {
					const share =
						i === lines.length - 1
							? remaining
							: Math.min(
									remaining,
									Math.floor(
										(discountTotal *
											line.quantity *
											line.unitPrice) /
											subtotal,
									),
								);
					line.discountAmount = share;
					remaining -= share;
				});
			} else {
				const before = subtotal;
				for (const line of lines) {
					line.unitPrice = Math.max(
						1_000,
						roundTo(line.unitPrice * (1 - rate), 1_000),
					);
				}
				subtotal = lines.reduce(
					(sum, l) => sum + l.quantity * l.unitPrice,
					0,
				);
				discountTotal = before - subtotal;
			}
			voucherCode = "MERGIAM5";
		}
		const total = subtotal - (channel === "pos" ? discountTotal : 0);
		const paymentMethod: GeneratedOrder["paymentMethod"] =
			channel === "pos"
				? rng.weighted([
						["cash", 35],
						["card", 40],
						["bank-transfer", 25],
					] as const)
				: channel === "b2b"
					? "credit"
					: rng.weighted([
							["cod", 40],
							["bank-transfer", 35],
							["card", 25],
						] as const);
		let paymentState: GeneratedPaymentState = "paid";
		if (status === "pending" || status === "cancelled")
			paymentState = "unpaid";
		else if (channel === "b2b" && status !== "invoiced")
			paymentState = "unpaid";
		else if (index % 11 === 10) paymentState = "overdue";
		else if (index % 7 === 6) paymentState = "partial";
		else if (index % 13 === 12) paymentState = "unpaid";
		if (channel === "pos") paymentState = "paid";
		const returnLines: { sku: string; quantity: number }[] = [];
		let refundAmount = 0;
		if (status === "returned" || status === "refunded") {
			for (const line of lines)
				returnLines.push({ sku: line.sku, quantity: line.quantity });
			refundAmount = total;
		} else if (status === "partially-returned") {
			const first = lines[0];
			if (first) {
				const quantity = Math.max(1, Math.ceil(first.quantity / 2));
				returnLines.push({ sku: first.sku, quantity });
				refundAmount = Math.round(
					((first.quantity * first.unitPrice - first.discountAmount) *
						quantity) /
						first.quantity,
				);
			}
		}
		const recognized =
			channel === "pos" ||
			status === "delivered" ||
			status === "shipping" ||
			status === "confirmed" ||
			status === "invoiced";
		const fees = {
			platform:
				recognized && channel === "marketplace"
					? Math.round(total * rng.range(0.04, 0.08))
					: 0,
			affiliate:
				recognized &&
				(channel === "marketplace" || channel === "social") &&
				rng.chance(0.35)
					? Math.round(total * rng.range(0.01, 0.03))
					: 0,
			shipping:
				recognized && channel !== "pos" ? rng.int(15, 45) * 1_000 : 0,
			ads:
				recognized && channel !== "pos" && channel !== "b2b"
					? Math.round(total * rng.range(0.008, 0.025))
					: 0,
			card:
				recognized && paymentMethod === "card"
					? Math.round(total * 0.011)
					: 0,
		};
		orders.push({
			key: `seed-real-${channel}-${String(index + 1).padStart(6, "0")}`,
			channel,
			status,
			paymentState,
			paymentMethod,
			businessDateMs,
			dayOffset,
			customerKey: customer.key,
			warehouseCode: warehouse.code,
			lines,
			subtotal,
			discountTotal,
			total,
			returnLines,
			refundAmount,
			fees,
			voucherCode,
		});
	}
	return orders;
}

/** Orders whose stock is issued by a domain service when seeded. */
export function orderIssuesStock(order: GeneratedOrder): boolean {
	if (order.channel === "pos") return true;
	if (order.channel === "b2b") {
		return order.status === "delivered" || order.status === "invoiced";
	}
	return (
		order.status === "delivered" ||
		order.status === "shipping" ||
		order.status === "confirmed"
	);
}

/** Orders whose revenue is recognized by a domain service when seeded. */
export function orderRecognizesRevenue(order: GeneratedOrder): boolean {
	if (order.channel === "pos") return true;
	if (order.channel === "b2b") return order.status === "invoiced";
	return orderIssuesStock(order);
}

// ── Stock plan ────────────────────────────────────────────────────────

function buildStockPlan(
	products: GeneratedProduct[],
	orders: GeneratedOrder[],
	warehouses: GeneratedWarehouse[],
): GeneratedStockPlanEntry[] {
	const familyByKey = new Map(ALL_FAMILIES.map((f) => [f.key, f]));
	const centralWarehouseCode = warehouses[0]?.code;
	interface Demand {
		grossIssued: number;
		returned: number;
		netIssued: number;
		peakNetIssued: number;
	}
	const demandByKey = new Map<string, Demand>();
	const keyOf = (sku: string, warehouseCode: string) =>
		`${warehouseCode}|${sku}`;
	const demandFor = (sku: string, warehouseCode: string): Demand => {
		const key = keyOf(sku, warehouseCode);
		let demand = demandByKey.get(key);
		if (!demand) {
			demand = {
				grossIssued: 0,
				returned: 0,
				netIssued: 0,
				peakNetIssued: 0,
			};
			demandByKey.set(key, demand);
		}
		return demand;
	};
	// Simulate the seeder's actual stock movements in dataset order.
	// POS and B2B issue from the generated order warehouse; web,
	// marketplace and social orders issue from the central channel
	// warehouse. POS returns are processed immediately after checkout,
	// so the peak cumulative net issue (not just final net demand)
	// determines how much sellable opening stock is required. Pending
	// pre-orders are created after final reserve/damage adjustments in
	// the seeder, so their holds cannot block seeded issues.
	for (const order of orders) {
		if (!orderIssuesStock(order)) continue;
		const warehouseCode =
			order.channel === "pos" || order.channel === "b2b"
				? order.warehouseCode
				: centralWarehouseCode;
		if (!warehouseCode) continue;
		for (const line of order.lines) {
			const demand = demandFor(line.sku, warehouseCode);
			demand.grossIssued += line.quantity;
			demand.netIssued += line.quantity;
			demand.peakNetIssued = Math.max(
				demand.peakNetIssued,
				demand.netIssued,
			);
		}
		for (const line of order.returnLines) {
			const demand = demandFor(line.sku, warehouseCode);
			demand.returned += line.quantity;
			demand.netIssued -= line.quantity;
		}
	}
	const plan: GeneratedStockPlanEntry[] = [];
	for (const product of products) {
		const family = familyByKey.get(product.family);
		if (!family) continue;
		for (const variant of product.variants) {
			const rng = new SeededRandom(
				`${SEED_GENERATOR_SEED}:stock:${variant.sku}`,
			);
			// Stocking warehouses: primary + one secondary (deterministic).
			const primaryIndex = hashSeed(variant.sku) % warehouses.length;
			const secondaryIndex =
				(primaryIndex +
					1 +
					(hashSeed(`${variant.sku}:b`) %
						Math.max(1, warehouses.length - 1))) %
				warehouses.length;
			const stocking = new Set([
				warehouses[primaryIndex]?.code,
				warehouses[secondaryIndex]?.code,
			]);
			// State assignment (expired/near-expiry only for perishables).
			const roll = rng.next();
			let state: StockState = "normal";
			if (roll < 0.07) state = "low";
			else if (roll < 0.12) state = "out";
			else if (roll < 0.19) state = "overstock";
			else if (roll < 0.25) state = "reserved";
			else if (roll < 0.29) state = "damaged";
			else if (roll < 0.34 && product.perishable) state = "expired";
			else if (roll < 0.4 && product.perishable) state = "near-expiry";
			variant.stockState = state;
			for (const warehouse of warehouses) {
				const demand = demandByKey.get(
					keyOf(variant.sku, warehouse.code),
				);
				const grossIssued = demand?.grossIssued ?? 0;
				const returned = demand?.returned ?? 0;
				const netIssued = demand?.netIssued ?? 0;
				const peakNetIssued = demand?.peakNetIssued ?? 0;
				const isStocking = stocking.has(warehouse.code);
				if (!isStocking && grossIssued <= 0) continue;
				const scale = family.stockScale;
				let desiredFinalOnHand = 0;
				if (isStocking) {
					switch (state) {
						case "out":
							desiredFinalOnHand = 0;
							break;
						case "low":
							desiredFinalOnHand = rng.int(1, 3);
							break;
						case "overstock":
							desiredFinalOnHand = Math.round(
								scale * rng.range(2.5, 4.5),
							);
							break;
						default:
							desiredFinalOnHand = Math.max(
								2,
								Math.round(scale * rng.range(0.35, 1.1)),
							);
					}
				}
				const desiredDamagedQty =
					isStocking && state === "damaged"
						? Math.max(1, Math.round(scale * 0.12))
						: 0;
				const expiredLotQty =
					isStocking && state === "expired"
						? Math.max(2, Math.round(scale * 0.2))
						: 0;
				const desiredNearExpiryLotQty =
					isStocking && state === "near-expiry"
						? Math.max(2, Math.round(scale * 0.25))
						: 0;
				const reserveQty =
					isStocking && state === "reserved"
						? Math.max(
								1,
								Math.min(
									desiredFinalOnHand - 1,
									Math.round(scale * 0.3),
								),
							)
						: 0;
				// Expired and near-expiry units remain physically on hand,
				// so final on-hand must cover the desired lot remainder.
				const finalOnHand = Math.max(
					desiredFinalOnHand,
					expiredLotQty,
					desiredNearExpiryLotQty,
				);
				// Additional damaged write-off absorbs the temporary stock
				// needed for gross checkout before returns, expired-lot
				// sellability, final reservation, and FEFO consumption of
				// the near-expiry lot, without changing the target final
				// on-hand state (notably low/out).
				const damagedQty = Math.max(
					desiredDamagedQty,
					peakNetIssued - netIssued + expiredLotQty - finalOnHand,
					reserveQty - finalOnHand,
					desiredNearExpiryLotQty + returned - finalOnHand,
					0,
				);
				const openingQty = netIssued + finalOnHand + damagedQty;
				// FEFO consumes the near-expiry lot first and POS returns
				// do not restore lot quantity, so receive enough lot stock
				// for seeded gross issues plus the desired remainder.
				const nearExpiryLotQty =
					desiredNearExpiryLotQty > 0
						? desiredNearExpiryLotQty + grossIssued
						: 0;
				plan.push({
					sku: variant.sku,
					warehouseCode: warehouse.code,
					openingQty,
					finalOnHand,
					replenishmentQty: 0,
					state: isStocking ? state : "normal",
					lowStockThreshold: Math.max(3, Math.round(scale * 0.18)),
					reserveQty: Math.max(0, reserveQty),
					damagedQty,
					expiredLotQty,
					nearExpiryLotQty,
					lotExpiryOffsetDays:
						state === "expired"
							? -rng.int(3, 40)
							: state === "near-expiry"
								? rng.int(4, 25)
								: undefined,
				});
			}
		}
	}
	return plan;
}

// ── Purchase orders ───────────────────────────────────────────────────

function buildPurchaseOrders(
	products: GeneratedProduct[],
	suppliers: GeneratedSupplier[],
	stockPlan: GeneratedStockPlanEntry[],
	warehouses: GeneratedWarehouse[],
): GeneratedPurchaseOrder[] {
	const familyByKey = new Map(ALL_FAMILIES.map((f) => [f.key, f]));
	const variantInfo = new Map<
		string,
		{ costPrice: number | null; group: string }
	>();
	for (const product of products) {
		const family = familyByKey.get(product.family);
		for (const variant of product.variants) {
			variantInfo.set(variant.sku, {
				costPrice: variant.costPrice,
				group: family?.group ?? "tieu-dung",
			});
		}
	}
	const central = warehouses[0];
	if (!central) return [];
	// Opening stock at the central warehouse is sourced through received
	// POs (grouped by supplier group) where the SKU has a known cost.
	const openingByGroup = new Map<
		string,
		{ sku: string; quantity: number; unitCost: number; vatRate: number }[]
	>();
	for (const entry of stockPlan) {
		if (entry.warehouseCode !== central.code || entry.openingQty <= 0)
			continue;
		const info = variantInfo.get(entry.sku);
		if (!info || info.costPrice === null) continue;
		// Dated-lot opening stock is received directly by the seeder so
		// the lot/expiry remains attached; the PO sources only plain stock.
		const quantity =
			entry.openingQty - entry.expiredLotQty - entry.nearExpiryLotQty;
		if (quantity <= 0) continue;
		const lines = openingByGroup.get(info.group) ?? [];
		lines.push({
			sku: entry.sku,
			quantity,
			unitCost: info.costPrice,
			vatRate:
				info.group === "tieu-dung" ||
				info.group === "demo-fnb" ||
				info.group === "demo-my-pham"
					? 0.08
					: 0.1,
		});
		openingByGroup.set(info.group, lines);
	}
	const purchaseOrders: GeneratedPurchaseOrder[] = [];
	let sequence = 0;
	const supplierFor = (group: string, salt: number): GeneratedSupplier => {
		// Real-market groups buy from the same electronics/appliance
		// distributors as the core catalogue.
		const supplierGroup = group.startsWith("real-")
			? group.slice("real-".length)
			: group;
		const pool = suppliers.filter((s) => s.group === supplierGroup);
		const supplier = pool[salt % Math.max(1, pool.length)] ?? suppliers[0];
		if (!supplier) throw new Error("no suppliers generated");
		return supplier;
	};
	// Industry demo opening POs use their own key space/sequence so the
	// core PO keys (and the replenishment sequence below) never shift
	// when the demo pack grows.
	let demoSequence = 0;
	let realSequence = 0;
	for (const [group, lines] of openingByGroup) {
		const isDemoGroup = group.startsWith("demo-");
		const isRealGroup = group.startsWith("real-");
		// Chunk into POs of at most 25 lines.
		for (let start = 0; start < lines.length; start += 25) {
			if (isDemoGroup) demoSequence += 1;
			else if (isRealGroup) realSequence += 1;
			else sequence += 1;
			const seq = isDemoGroup
				? demoSequence
				: isRealGroup
					? realSequence
					: sequence;
			const rng = rngFor(
				isDemoGroup
					? "industry-purchase-order"
					: isRealGroup
						? "real-purchase-order"
						: "purchase-order",
				seq,
			);
			purchaseOrders.push({
				key: isDemoGroup
					? `seed-demo-po-${String(seq).padStart(4, "0")}`
					: isRealGroup
						? `seed-real-po-${String(seq).padStart(4, "0")}`
					: `seed-rich-po-${String(seq).padStart(4, "0")}`,
				supplierCode: supplierFor(group, seq).code,
				warehouseCode: central.code,
				status: "received",
				lines: lines.slice(start, start + 25),
				receiveFraction: 1,
				dayOffset: rng.int(55, 88),
				paymentState: rng.weighted([
					["paid", 45],
					["partial", 20],
					["unpaid", 20],
					["overdue", 15],
				] as const),
				sourcesOpeningStock: true,
			});
		}
	}
	// Replenishment POs in every lifecycle state (extra stock on receipt).
	const stockEntryByKey = new Map(
		stockPlan.map((entry) => [
			`${entry.warehouseCode}|${entry.sku}`,
			entry,
		]),
	);
	const costedSkus = [...variantInfo.entries()]
		.filter(([, info]) => info.costPrice !== null)
		.map(([sku, info]) => ({ sku, ...info }));
	const extraStatuses: GeneratedPurchaseOrder["status"][] = [
		"draft",
		"approved",
		"partially-received",
		"received",
		"cancelled",
		"approved",
		"partially-received",
		"draft",
	];
	for (const status of extraStatuses) {
		sequence += 1;
		const rng = rngFor("purchase-order", sequence);
		// Core groups only: replenishment POs stay identical to pre-pack runs.
		const group = rng.pick(SUPPLIER_DEFS.slice(0, 4)).group;
		const warehouse = rng.pick(warehouses);
		const receivesStock =
			status === "received" || status === "partially-received";
		const pool = costedSkus.filter((s) => {
			if (s.group !== group) return false;
			if (!receivesStock) return true;
			// Received replenishment is included in finalOnHand; do not
			// turn a planned low/out balance into a stocked balance.
			const entry = stockEntryByKey.get(`${warehouse.code}|${s.sku}`);
			return (
				entry !== undefined &&
				entry.state !== "low" &&
				entry.state !== "out"
			);
		});
		const lines = [];
		const usedSkus = new Set<string>();
		for (let l = 0; l < rng.int(3, 7) && pool.length > 0; l += 1) {
			const item = rng.pick(pool);
			if (usedSkus.has(item.sku)) continue;
			usedSkus.add(item.sku);
			lines.push({
				sku: item.sku,
				quantity: rng.int(5, 60),
				unitCost: item.costPrice as number,
				vatRate: group === "tieu-dung" ? 0.08 : 0.1,
			});
		}
		if (lines.length === 0) continue;
		purchaseOrders.push({
			key: `seed-rich-po-${String(sequence).padStart(4, "0")}`,
			supplierCode: supplierFor(group, sequence).code,
			warehouseCode: warehouse.code,
			status,
			lines,
			receiveFraction: status === "partially-received" ? 0.5 : 1,
			dayOffset: rng.int(2, 40),
			paymentState: rng.weighted([
				["paid", 35],
				["partial", 25],
				["unpaid", 25],
				["overdue", 15],
			] as const),
			sourcesOpeningStock: false,
		});
		if (receivesStock) {
			for (const line of lines) {
				const entry = stockEntryByKey.get(
					`${warehouse.code}|${line.sku}`,
				);
				if (!entry) continue;
				const receivedQty =
					status === "received"
						? line.quantity
						: Math.floor(line.quantity * 0.5);
				entry.replenishmentQty += receivedQty;
				entry.finalOnHand += receivedQty;
			}
		}
	}
	return purchaseOrders;
}

// ── Promotions ────────────────────────────────────────────────────────

function buildPromotions(products: GeneratedProduct[]): {
	campaigns: GeneratedCampaign[];
	vouchers: GeneratedVoucher[];
	flashItems: GeneratedFlashItem[];
} {
	const skusByFamily = (family: string): string[] =>
		products
			.filter((p) => p.family === family)
			.flatMap((p) => p.variants.map((v) => v.sku))
			.slice(0, 12);
	const flashSkus = products
		.filter((p) => p.tags.includes("flash-sale"))
		.flatMap((p) => p.variants.slice(0, 1))
		.slice(0, 16);
	const campaigns: GeneratedCampaign[] = [
		{
			key: "promo-percent",
			name: "[Seed] Giảm giá phụ kiện & âm thanh",
			type: "promotion",
			channels: [],
			status: "active",
			startOffsetDays: -90,
			endOffsetDays: 25,
			priority: 10,
			budgetCap: 900_000_000,
			rules: [
				{
					kind: "percent",
					percentOff: 10,
					maxDiscount: 500_000,
					productSkus: [
						...skusByFamily("phone-accessory"),
						...skusByFamily("audio"),
					],
				},
			],
		},
		{
			key: "promo-fixed",
			name: "[Seed] Giảm trực tiếp đơn lớn",
			type: "promotion",
			channels: ["web", "marketplace"],
			status: "active",
			startOffsetDays: -90,
			endOffsetDays: 30,
			priority: 20,
			budgetCap: 600_000_000,
			rules: [
				{ kind: "fixed", fixedOff: 200_000, minSubtotal: 5_000_000 },
			],
		},
		{
			key: "promo-payment",
			name: "[Seed] Ưu đãi thanh toán thẻ",
			type: "promotion",
			channels: ["pos"],
			status: "active",
			startOffsetDays: -90,
			endOffsetDays: 45,
			priority: 30,
			budgetCap: 400_000_000,
			rules: [
				{
					kind: "payment-method",
					percentOff: 3,
					maxDiscount: 300_000,
					paymentMethod: "card",
				},
			],
		},
		{
			key: "promo-gift",
			name: "[Seed] Mua điện thoại tặng phụ kiện",
			type: "promotion",
			channels: [],
			status: "paused",
			startOffsetDays: -90,
			endOffsetDays: 10,
			priority: 15,
			budgetCap: 300_000_000,
			rules: [
				{
				kind: "gift",
				productSkus: skusByFamily("phone-android"),
				giftSku: skusByFamily("phone-accessory")[0],
				giftQuantity: 1,
				},
			],
		},
		{
			key: "promo-flash",
			name: "[Seed] Flash sale cuối tuần",
			type: "flash-sale",
			channels: ["web", "marketplace", "social"],
			status: "active",
			startOffsetDays: -90,
			endOffsetDays: 20,
			priority: 5,
			budgetCap: 1_200_000_000,
			rules: [
				{ kind: "percent", percentOff: 15, maxDiscount: 1_000_000 },
			],
		},
		{
			key: "promo-flash-ended",
			name: "[Seed] Flash sale tháng trước",
			type: "flash-sale",
			channels: ["web"],
			status: "ended",
			startOffsetDays: -85,
			endOffsetDays: -40,
			priority: 5,
			budgetCap: 500_000_000,
			rules: [{ kind: "percent", percentOff: 12, maxDiscount: 800_000 }],
		},
		{
			key: "promo-draft",
			name: "[Seed] Chương trình sắp triển khai",
			type: "promotion",
			channels: [],
			status: "draft",
			startOffsetDays: 7,
			endOffsetDays: 37,
			priority: 40,
			budgetCap: 250_000_000,
			rules: [{ kind: "percent", percentOff: 8, maxDiscount: 400_000 }],
		},
	];
	const vouchers: GeneratedVoucher[] = [
		{
			code: "MERGIAM5",
			campaignKey: "promo-percent",
			discountKind: "percent",
			percentOff: 5,
			maxDiscount: 300_000,
			maxUses: 5_000,
			startOffsetDays: -90,
			endOffsetDays: 30,
		},
		{
			code: "MERGIAM10",
			campaignKey: "promo-percent",
			discountKind: "percent",
			percentOff: 10,
			maxDiscount: 500_000,
			minSubtotal: 2_000_000,
			maxUses: 3_000,
			startOffsetDays: -90,
			endOffsetDays: 30,
		},
		{
			code: "MERFREESHIP",
			discountKind: "fixed",
			fixedOff: 30_000,
			maxUses: 8_000,
			startOffsetDays: -90,
			endOffsetDays: 30,
		},
		{
			code: "MERHSSV",
			discountKind: "percent",
			percentOff: 7,
			maxDiscount: 700_000,
			maxUses: 2_000,
			startOffsetDays: -90,
			endOffsetDays: 60,
		},
		{
			code: "MERHETHAN",
			discountKind: "fixed",
			fixedOff: 100_000,
			minSubtotal: 1_000_000,
			maxUses: 1_000,
			startOffsetDays: -90,
			endOffsetDays: -5,
		},
	];
	const flashItems: GeneratedFlashItem[] = flashSkus.map((variant, i) => ({
		campaignKey: i % 3 === 2 ? "promo-flash-ended" : "promo-flash",
		sku: variant.sku,
		campaignPrice: roundTo(variant.price * 0.85, 1_000),
		quota: 20 + (i % 5) * 15,
	}));
	return { campaigns, vouchers, flashItems };
}

// ── Dataset assembly & aggregates ─────────────────────────────────────

export function generateSeedDataset(
	profile: SeedProfileName,
	anchorMs: number,
): GeneratedDataset {
	const config = SEED_PROFILES[profile];
	const anchor = Math.floor(anchorMs / DAY_MS) * DAY_MS;
	const companies = COMPANIES.slice(0, config.companies);
	const warehouses = WAREHOUSES.slice(0, config.warehouses);
	// Core slice first (prefix-stable), industry demo pack appended with
	// its own natural keys so re-seeding an existing org only adds data.
	const coreProducts = generateProducts(config.products);
	const industryProducts = generateIndustryProducts(
		config.industryProductsPerFamily,
	);
	const realProducts = generateRealProducts();
	const products = [...coreProducts, ...industryProducts, ...realProducts];
	const coreCustomers = generateCustomers(config.customers);
	const demoCustomers = generateIndustryCustomers(config.industryCustomers);
	const customers = [...coreCustomers, ...demoCustomers];
	const suppliers = generateSuppliers();
	const orders = [
		...generateOrders(
			config,
			anchor,
			coreProducts,
			coreCustomers,
			warehouses,
		),
		...generateIndustryOrders(
			config,
			anchor,
			industryProducts,
			demoCustomers,
			warehouses,
		),
		...generateRealOrders(
			config,
			anchor,
			realProducts,
			coreCustomers,
			warehouses,
		),
	];
	const stockPlan = buildStockPlan(products, orders, warehouses);
	const purchaseOrders = buildPurchaseOrders(
		products,
		suppliers,
		stockPlan,
		warehouses,
	);
	const { campaigns, vouchers, flashItems } = buildPromotions(coreProducts);
	return {
		profile,
		config,
		anchorMs: anchor,
		industries: DEMO_INDUSTRIES,
		categories: flattenCategories(),
		brands: BRANDS.map(([id, name]) => ({ id, name })),
		companies,
		warehouses,
		zones: warehouses.flatMap((warehouse) =>
			ZONE_DEFS.map((zone) => ({
				warehouseCode: warehouse.code,
				code: zone.code,
				name: zone.name,
			})),
		),
		products,
		customers,
		suppliers,
		orders,
		stockPlan,
		purchaseOrders,
		campaigns,
		vouchers,
		flashItems,
		segments: SEGMENTS,
		realCatalog: {
			products: realProducts.length,
			variants: realProducts.reduce(
				(sum, x) => sum + x.variants.length,
				0,
			),
			orders: config.realOrders,
			capturedAt: REAL_SEED_METADATA.capturedAt,
			sources: REAL_SEED_METADATA.sources,
		},
		tags: [
			{ slug: "ban-chay", name: "Bán chạy" },
			{ slug: "moi", name: "Hàng mới" },
			{ slug: "gia-tot", name: "Giá tốt" },
			{ slug: "tra-gop-0", name: "Trả góp 0%" },
			{ slug: "flash-sale", name: "Flash sale" },
			{ slug: "demo-nganh-hang", name: "Demo ngành hàng" },
			{ slug: "hang-that", name: "Hàng thật thị trường" },
			{ slug: "my-pham", name: "Mỹ phẩm (demo)" },
			{ slug: "noi-that", name: "Nội thất (demo)" },
			{ slug: "fnb", name: "F&B (demo)" },
			{ slug: "bat-dong-san", name: "Bất động sản (demo)" },
			{ slug: "dich-vu", name: "Dịch vụ (demo)" },
		],
	};
}

export interface SeedAggregates {
	orderCount: number;
	byChannel: Record<string, number>;
	byStatus: Record<string, number>;
	byPaymentState: Record<string, number>;
	/** Revenue recognized by services, before refunds. */
	grossRevenue: number;
	refundAmount: number;
	netRevenue: number;
	cancelledRevenue: number;
	cancelledOrders: number;
	/** COGS of recognized orders where every line cost is known per line. */
	cogsKnown: number;
	cogsMissingCostLines: number;
	fees: {
		platform: number;
		affiliate: number;
		shipping: number;
		ads: number;
		card: number;
		total: number;
	};
	dailyNetRevenue: { dayOffset: number; total: number; orders: number }[];
}

/** Formula reconciliation source: aggregates computed from the orders. */
export function computeSeedAggregates(
	orders: readonly GeneratedOrder[],
): SeedAggregates {
	const byChannel: Record<string, number> = {};
	const byStatus: Record<string, number> = {};
	const byPaymentState: Record<string, number> = {};
	const daily = new Map<number, { total: number; orders: number }>();
	let grossRevenue = 0;
	let refundAmount = 0;
	let cancelledRevenue = 0;
	let cancelledOrders = 0;
	let cogsKnown = 0;
	let cogsMissingCostLines = 0;
	const fees = {
		platform: 0,
		affiliate: 0,
		shipping: 0,
		ads: 0,
		card: 0,
		total: 0,
	};
	for (const order of orders) {
		byChannel[order.channel] = (byChannel[order.channel] ?? 0) + 1;
		byStatus[order.status] = (byStatus[order.status] ?? 0) + 1;
		byPaymentState[order.paymentState] =
			(byPaymentState[order.paymentState] ?? 0) + 1;
		if (order.status === "cancelled") {
			cancelledRevenue += order.total;
			cancelledOrders += 1;
		}
		if (!orderRecognizesRevenue(order)) continue;
		grossRevenue += order.total;
		refundAmount += order.refundAmount;
		const day = daily.get(order.dayOffset) ?? { total: 0, orders: 0 };
		day.total += order.total - order.refundAmount;
		day.orders += 1;
		daily.set(order.dayOffset, day);
		const returnedQty = new Map(
			order.returnLines.map((line) => [line.sku, line.quantity]),
		);
		for (const line of order.lines) {
			const netQty = line.quantity - (returnedQty.get(line.sku) ?? 0);
			if (line.costPrice === null) {
				cogsMissingCostLines += 1;
			} else {
				cogsKnown += netQty * line.costPrice;
			}
		}
		fees.platform += order.fees.platform;
		fees.affiliate += order.fees.affiliate;
		fees.shipping += order.fees.shipping;
		fees.ads += order.fees.ads;
		fees.card += order.fees.card;
	}
	fees.total =
		fees.platform + fees.affiliate + fees.shipping + fees.ads + fees.card;
	return {
		orderCount: orders.length,
		byChannel,
		byStatus,
		byPaymentState,
		grossRevenue,
		refundAmount,
		netRevenue: grossRevenue - refundAmount,
		cancelledRevenue,
		cancelledOrders,
		cogsKnown,
		cogsMissingCostLines,
		fees,
		dailyNetRevenue: [...daily.entries()]
			.map(([dayOffset, value]) => ({ dayOffset, ...value }))
			.sort((a, b) => b.dayOffset - a.dayOffset),
	};
}
