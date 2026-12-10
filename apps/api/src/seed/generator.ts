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
 */

export type SeedProfileName = "small" | "large";

export interface SeedProfileConfig {
	products: number;
	customers: number;
	orders: number;
	companies: number;
	warehouses: number;
	/** Business-history window the orders are spread over. */
	historyDays: number;
}

export const SEED_PROFILES: Record<SeedProfileName, SeedProfileConfig> = {
	// Practical default: rich taxonomy, ~1/10 of the large transactions.
	small: {
		products: 80,
		customers: 160,
		orders: 280,
		companies: 4,
		warehouses: 4,
		historyDays: 90,
	},
	// Dashboard stress profile: thousands of transactional records.
	large: {
		products: 380,
		customers: 1_150,
		orders: 2_400,
		companies: 7,
		warehouses: 8,
		historyDays: 90,
	},
};

export function resolveSeedProfile(
	value: string | undefined,
): SeedProfileName {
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
	fees: { platform: number; affiliate: number; shipping: number; ads: number; card: number };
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
	status: "draft" | "approved" | "partially-received" | "received" | "cancelled";
	lines: { sku: string; quantity: number; unitCost: number; vatRate: number }[];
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
}

// ── Taxonomy ──────────────────────────────────────────────────────────

type CategoryNode = [slug: string, name: string, children?: CategoryNode[]];

const CATEGORY_TREE: CategoryNode[] = [
	["dien-thoai", "Điện thoại", [
		["dien-thoai-android", "Điện thoại Android"],
		["dien-thoai-ios", "Điện thoại iOS"],
		["dien-thoai-pho-thong", "Điện thoại phổ thông"],
		["phu-kien-dien-thoai", "Phụ kiện điện thoại", [
			["op-lung-bao-da", "Ốp lưng & bao da"],
			["sac-cap-du-phong", "Sạc, cáp & pin dự phòng"],
		]],
	]],
	["laptop-may-tinh", "Laptop & máy tính", [
		["laptop-van-phong", "Laptop văn phòng"],
		["laptop-gaming", "Laptop gaming"],
		["pc-may-bo", "PC & máy bộ"],
		["man-hinh-may-tinh", "Màn hình máy tính"],
		["linh-kien-may-tinh", "Linh kiện máy tính", [
			["ram-ssd", "RAM & SSD"],
			["card-do-hoa", "Card đồ họa"],
		]],
		["phu-kien-may-tinh", "Phụ kiện máy tính", [
			["chuot-ban-phim", "Chuột & bàn phím"],
			["tai-nghe-may-tinh", "Tai nghe máy tính"],
		]],
	]],
	["dien-may", "Điện máy", [
		["tivi", "Tivi"],
		["tu-lanh", "Tủ lạnh"],
		["may-giat-say", "Máy giặt & máy sấy"],
		["dieu-hoa", "Điều hòa"],
		["may-nuoc-nong", "Máy nước nóng"],
		["quat-may-loc-khong-khi", "Quạt & máy lọc không khí"],
	]],
	["gia-dung", "Gia dụng", [
		["do-dung-nha-bep", "Đồ dùng nhà bếp", [
			["noi-com-noi-chien", "Nồi cơm & nồi chiên"],
			["bep-tu-bep-dien", "Bếp từ & bếp điện"],
			["may-xay-ep", "Máy xay & máy ép"],
		]],
		["cham-soc-nha-cua", "Chăm sóc nhà cửa", [
			["may-hut-bui", "Máy hút bụi"],
			["ban-ui-may-say-toc", "Bàn ủi & máy sấy tóc"],
		]],
		["do-dung-gia-dinh", "Đồ dùng gia đình"],
	]],
	["am-thanh-thiet-bi-deo", "Âm thanh & thiết bị đeo", [
		["tai-nghe", "Tai nghe"],
		["loa-am-thanh", "Loa & âm thanh"],
		["dong-ho-thong-minh", "Đồng hồ thông minh"],
		["vong-deo-tay", "Vòng đeo tay thông minh"],
	]],
	["thuc-pham", "Thực phẩm", [
		["gao-mi-do-kho", "Gạo, mì & đồ khô", [
			["gao", "Gạo"],
			["mi-an-lien", "Mì ăn liền"],
			["gia-vi-do-hop", "Gia vị & đồ hộp"],
		]],
		["banh-keo", "Bánh kẹo"],
		["thuc-pham-dong-lanh", "Thực phẩm đông lạnh"],
		["rau-cu-trai-cay", "Rau củ & trái cây"],
	]],
	["do-uong", "Đồ uống", [
		["ca-phe-tra", "Cà phê & trà"],
		["nuoc-ngot-nuoc-suoi", "Nước ngọt & nước suối"],
		["sua-do-uong", "Sữa & đồ uống từ sữa"],
		["nuoc-tang-luc", "Nước tăng lực & thể thao"],
	]],
	["cham-soc-ca-nhan", "Chăm sóc cá nhân", [
		["cham-soc-da", "Chăm sóc da"],
		["cham-soc-toc", "Chăm sóc tóc"],
		["ve-sinh-ca-nhan", "Vệ sinh cá nhân"],
		["nuoc-hoa", "Nước hoa"],
	]],
	["me-be", "Mẹ & bé", [
		["sua-bot-cho-be", "Sữa bột cho bé"],
		["bim-ta", "Bỉm & tã"],
		["do-dung-cho-be", "Đồ dùng cho bé"],
		["do-choi-tre-em", "Đồ chơi trẻ em"],
	]],
	["thoi-trang", "Thời trang", [
		["quan-ao-nam", "Quần áo nam"],
		["quan-ao-nu", "Quần áo nữ"],
		["giay-dep", "Giày dép"],
		["tui-vi-phu-kien", "Túi, ví & phụ kiện"],
	]],
	["the-thao", "Thể thao", [
		["dung-cu-tap-luyen", "Dụng cụ tập luyện"],
		["xe-dap", "Xe đạp"],
		["trang-phuc-the-thao", "Trang phục thể thao"],
	]],
	["suc-khoe", "Sức khỏe", [
		["thuc-pham-chuc-nang", "Thực phẩm chức năng"],
		["thiet-bi-y-te", "Thiết bị y tế gia đình"],
		["khau-trang-sat-khuan", "Khẩu trang & sát khuẩn"],
	]],
	["van-phong-pham", "Văn phòng phẩm", [
		["but-vo-ghi", "Bút & vở ghi"],
		["giay-in", "Giấy in"],
		["do-dung-van-phong", "Đồ dùng văn phòng"],
	]],
	["thu-cung", "Thú cưng", [
		["thuc-an-thu-cung", "Thức ăn thú cưng"],
		["phu-kien-thu-cung", "Phụ kiện thú cưng"],
	]],
];

function flattenCategories(): GeneratedCategory[] {
	const out: GeneratedCategory[] = [];
	const walk = (nodes: CategoryNode[], parentSlug?: string) => {
		for (const [slug, name, children] of nodes) {
			out.push({
				slug,
				name,
				parentSlug,
				description: `Danh mục ${name.toLowerCase()} tại hệ thống bán lẻ MER.`,
			});
			if (children) walk(children, slug);
		}
	};
	walk(CATEGORY_TREE);
	return out;
}

const BRANDS: [string, string][] = [
	["samsung", "Samsung"], ["apple", "Apple"], ["xiaomi", "Xiaomi"],
	["oppo", "OPPO"], ["vivo", "vivo"], ["realme", "realme"],
	["honor", "HONOR"], ["asus", "ASUS"], ["lenovo", "Lenovo"],
	["hp", "HP"], ["dell", "Dell"], ["acer", "Acer"], ["msi", "MSI"],
	["lg", "LG"], ["sony", "Sony"], ["panasonic", "Panasonic"],
	["toshiba", "Toshiba"], ["sharp", "Sharp"], ["aqua", "Aqua"],
	["casper", "Casper"], ["daikin", "Daikin"], ["electrolux", "Electrolux"],
	["philips", "Philips"], ["sunhouse", "Sunhouse"], ["kangaroo", "Kangaroo"],
	["jbl", "JBL"], ["anker", "Anker"], ["logitech", "Logitech"],
	["razer", "Razer"], ["vinamilk", "Vinamilk"], ["nutifood", "Nutifood"],
	["acecook", "Acecook"], ["masan", "Masan"], ["th-true", "TH true"],
	["coca-cola", "Coca-Cola"], ["pepsi", "Pepsi"], ["nestle", "Nestlé"],
	["unilever", "Unilever"], ["pg", "P&G"], ["loreal", "L'Oréal"],
	["huggies", "Huggies"], ["pampers", "Pampers"], ["abbott", "Abbott"],
	["nike", "Nike"], ["adidas", "Adidas"], ["bitis", "Biti's"],
	["mer-home", "MER Home"], ["mer-fresh", "MER Fresh"],
	["mer-care", "MER Care"], ["mer-sport", "MER Sport"],
];

const COMPANIES: GeneratedCompany[] = [
	{ code: "MER-HQ", name: "MER Retail — Hội sở", city: "Hồ Chí Minh" },
	{ code: "MER-HCM", name: "MER Retail — Chi nhánh TP.HCM", city: "Hồ Chí Minh", parentCode: "MER-HQ" },
	{ code: "MER-HN", name: "MER Retail — Chi nhánh Hà Nội", city: "Hà Nội", parentCode: "MER-HQ" },
	{ code: "MER-DN", name: "MER Retail — Chi nhánh Đà Nẵng", city: "Đà Nẵng", parentCode: "MER-HQ" },
	{ code: "MER-CT", name: "MER Retail — Chi nhánh Cần Thơ", city: "Cần Thơ", parentCode: "MER-HQ" },
	{ code: "MER-HP", name: "MER Retail — Chi nhánh Hải Phòng", city: "Hải Phòng", parentCode: "MER-HQ" },
	{ code: "MER-BD", name: "MER Retail — Chi nhánh Bình Dương", city: "Bình Dương", parentCode: "MER-HQ" },
];

const WAREHOUSES: GeneratedWarehouse[] = [
	{ code: "MER-WH-TT", name: "Kho trung tâm MER — Bình Dương", city: "Bình Dương", companyCode: "MER-HQ", kind: "central" },
	{ code: "MER-WH-HCM", name: "Cửa hàng MER Quận 1, TP.HCM", city: "Hồ Chí Minh", companyCode: "MER-HCM", kind: "store" },
	{ code: "MER-WH-HN", name: "Cửa hàng MER Cầu Giấy, Hà Nội", city: "Hà Nội", companyCode: "MER-HN", kind: "store" },
	{ code: "MER-WH-DN", name: "Cửa hàng MER Hải Châu, Đà Nẵng", city: "Đà Nẵng", companyCode: "MER-DN", kind: "store" },
	{ code: "MER-WH-CT", name: "Cửa hàng MER Ninh Kiều, Cần Thơ", city: "Cần Thơ", companyCode: "MER-CT", kind: "store" },
	{ code: "MER-WH-HP", name: "Cửa hàng MER Lê Chân, Hải Phòng", city: "Hải Phòng", companyCode: "MER-HP", kind: "store" },
	{ code: "MER-WH-BD", name: "Cửa hàng MER Thủ Dầu Một, Bình Dương", city: "Bình Dương", companyCode: "MER-BD", kind: "store" },
	{ code: "MER-WH-HCM2", name: "Kho vệ tinh MER — TP. Thủ Đức", city: "Hồ Chí Minh", companyCode: "MER-HCM", kind: "branch" },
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
}

const COLORS = ["Đen", "Trắng", "Xanh", "Xám", "Bạc", "Vàng"];
const FAMILIES: Family[] = [
	{
		key: "phone-android", prefix: "DT", categorySlug: "dien-thoai-android",
		brands: ["samsung", "xiaomi", "oppo", "vivo", "realme", "honor"],
		descriptor: "Điện thoại", priceBand: [2_990_000, 24_990_000],
		margin: [0.08, 0.16], unit: "cái", warrantyMonths: 12, zoneCode: "A",
		weight: 10, popularity: 10, qty: [1, 1], stockScale: 18, group: "dien-tu",
		variantAxis: [
			{ key: "storage", values: ["128GB", "256GB", "512GB"], priceSteps: [1, 1.14, 1.3] },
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
		key: "phone-ios", prefix: "DI", categorySlug: "dien-thoai-ios",
		brands: ["apple"], descriptor: "Điện thoại",
		priceBand: [13_990_000, 36_990_000], margin: [0.07, 0.12],
		unit: "cái", warrantyMonths: 12, zoneCode: "A",
		weight: 4, popularity: 6, qty: [1, 1], stockScale: 14, group: "dien-tu",
		variantAxis: [
			{ key: "storage", values: ["128GB", "256GB", "512GB"], priceSteps: [1, 1.15, 1.32] },
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			screenInch: rng.pick(["6.1", "6.3", "6.9"]),
			refreshRate: rng.pick(["60Hz", "120Hz"]),
			network: "5G",
		}),
	},
	{
		key: "phone-accessory", prefix: "PK", categorySlug: "sac-cap-du-phong",
		brands: ["anker", "xiaomi", "samsung", "mer-home"],
		descriptor: "Phụ kiện sạc", priceBand: [99_000, 1_290_000],
		margin: [0.25, 0.45], unit: "cái", warrantyMonths: 12, zoneCode: "A",
		weight: 6, popularity: 12, qty: [1, 2], stockScale: 80, group: "dien-tu",
		variantAxis: [{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] }],
		attributes: (rng) => ({
			power: rng.pick(["20W", "25W", "45W", "65W", "10000mAh", "20000mAh"]),
			connector: rng.pick(["USB-C", "Lightning", "USB-A"]),
		}),
	},
	{
		key: "laptop", prefix: "LT", categorySlug: "laptop-van-phong",
		brands: ["asus", "lenovo", "hp", "dell", "acer", "msi"],
		descriptor: "Laptop", priceBand: [10_990_000, 42_990_000],
		margin: [0.08, 0.15], unit: "cái", warrantyMonths: 24, zoneCode: "A",
		weight: 7, popularity: 5, qty: [1, 1], stockScale: 10, group: "dien-tu",
		variantAxis: [
			{ key: "ram", values: ["16GB", "32GB"], priceSteps: [1, 1.18] },
			{ key: "storage", values: ["512GB SSD", "1TB SSD"], priceSteps: [1, 1.12] },
		],
		attributes: (rng) => ({
			screenInch: rng.pick(["14", "15.6", "16"]),
			cpuTier: rng.pick(["Core i5", "Core i7", "Ryzen 5", "Ryzen 7", "Core Ultra 7"]),
			weightKg: rng.pick(["1.3", "1.6", "1.9", "2.3"]),
		}),
	},
	{
		key: "monitor", prefix: "MH", categorySlug: "man-hinh-may-tinh",
		brands: ["lg", "samsung", "asus", "dell"],
		descriptor: "Màn hình", priceBand: [2_490_000, 14_990_000],
		margin: [0.1, 0.18], unit: "cái", warrantyMonths: 36, zoneCode: "B",
		weight: 3, popularity: 3, qty: [1, 1], stockScale: 12, group: "dien-tu",
		variantAxis: [{ key: "size", values: ["24 inch", "27 inch", "32 inch"], priceSteps: [1, 1.35, 1.8] }],
		attributes: (rng) => ({
			resolution: rng.pick(["FHD", "QHD", "4K"]),
			refreshRate: rng.pick(["75Hz", "100Hz", "165Hz"]),
			panel: rng.pick(["IPS", "VA", "OLED"]),
		}),
	},
	{
		key: "pc-accessory", prefix: "PC", categorySlug: "chuot-ban-phim",
		brands: ["logitech", "razer", "asus", "mer-home"],
		descriptor: "Phụ kiện máy tính", priceBand: [149_000, 3_490_000],
		margin: [0.2, 0.4], unit: "cái", warrantyMonths: 24, zoneCode: "A",
		weight: 4, popularity: 6, qty: [1, 2], stockScale: 50, group: "dien-tu",
		variantAxis: [{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] }],
		attributes: (rng) => ({
			connection: rng.pick(["Không dây 2.4GHz", "Bluetooth", "Có dây USB"]),
			kind: rng.pick(["Chuột", "Bàn phím cơ", "Combo chuột phím", "Webcam"]),
		}),
	},
	{
		key: "tv", prefix: "TV", categorySlug: "tivi",
		brands: ["samsung", "lg", "sony", "casper", "xiaomi"],
		descriptor: "Tivi", priceBand: [5_990_000, 49_990_000],
		margin: [0.09, 0.17], unit: "cái", warrantyMonths: 24, zoneCode: "B",
		weight: 5, popularity: 4, qty: [1, 1], stockScale: 8, group: "dien-may",
		variantAxis: [{ key: "size", values: ["43 inch", "55 inch", "65 inch", "75 inch"], priceSteps: [1, 1.4, 1.9, 2.6] }],
		attributes: (rng) => ({
			resolution: rng.pick(["4K UHD", "QLED 4K", "OLED 4K"]),
			smartTv: rng.pick(["Google TV", "Tizen", "webOS"]),
		}),
	},
	{
		key: "fridge", prefix: "TL", categorySlug: "tu-lanh",
		brands: ["samsung", "lg", "panasonic", "toshiba", "aqua", "sharp"],
		descriptor: "Tủ lạnh", priceBand: [5_490_000, 34_990_000],
		margin: [0.1, 0.18], unit: "cái", warrantyMonths: 24, zoneCode: "B",
		weight: 4, popularity: 3, qty: [1, 1], stockScale: 7, group: "dien-may",
		variantAxis: [{ key: "capacity", values: ["236L", "360L", "480L", "620L"], priceSteps: [1, 1.35, 1.8, 2.4] }],
		attributes: (rng) => ({
			inverter: "Có",
			energyLabel: rng.pick(["4 sao", "5 sao"]),
			doorType: rng.pick(["2 cánh", "Side by side", "Multi door"]),
		}),
	},
	{
		key: "washer", prefix: "MG", categorySlug: "may-giat-say",
		brands: ["lg", "samsung", "electrolux", "toshiba", "aqua"],
		descriptor: "Máy giặt", priceBand: [4_990_000, 24_990_000],
		margin: [0.1, 0.18], unit: "cái", warrantyMonths: 24, zoneCode: "B",
		weight: 4, popularity: 3, qty: [1, 1], stockScale: 7, group: "dien-may",
		variantAxis: [{ key: "capacity", values: ["8kg", "10kg", "12kg"], priceSteps: [1, 1.3, 1.65] }],
		attributes: (rng) => ({
			doorType: rng.pick(["Cửa trước", "Cửa trên"]),
			inverter: "Có",
		}),
	},
	{
		key: "aircon", prefix: "DH", categorySlug: "dieu-hoa",
		brands: ["daikin", "panasonic", "lg", "casper", "toshiba"],
		descriptor: "Điều hòa", priceBand: [7_490_000, 26_990_000],
		margin: [0.09, 0.16], unit: "bộ", warrantyMonths: 36, zoneCode: "B",
		weight: 4, popularity: 3, qty: [1, 1], stockScale: 9, group: "dien-may",
		variantAxis: [{ key: "capacity", values: ["1HP", "1.5HP", "2HP"], priceSteps: [1, 1.3, 1.7] }],
		attributes: (rng) => ({
			inverter: "Có",
			cooling: rng.pick(["1 chiều", "2 chiều"]),
		}),
	},
	{
		key: "kitchen", prefix: "GD", categorySlug: "noi-com-noi-chien",
		brands: ["philips", "sunhouse", "kangaroo", "sharp", "mer-home"],
		descriptor: "Thiết bị bếp", priceBand: [399_000, 6_990_000],
		margin: [0.18, 0.35], unit: "cái", warrantyMonths: 12, zoneCode: "B",
		weight: 6, popularity: 7, qty: [1, 1], stockScale: 35, group: "dien-may",
		variantAxis: [{ key: "capacity", values: ["1.2L", "1.8L", "5.5L"], priceSteps: [1, 1.25, 1.6] }],
		attributes: (rng) => ({
			kind: rng.pick(["Nồi cơm điện", "Nồi chiên không dầu", "Máy xay sinh tố", "Bếp từ đơn", "Ấm siêu tốc"]),
			power: rng.pick(["800W", "1200W", "1800W", "2000W"]),
		}),
	},
	{
		key: "home-care", prefix: "NC", categorySlug: "may-hut-bui",
		brands: ["philips", "xiaomi", "electrolux", "mer-home"],
		descriptor: "Thiết bị chăm sóc nhà", priceBand: [599_000, 12_990_000],
		margin: [0.16, 0.32], unit: "cái", warrantyMonths: 24, zoneCode: "B",
		weight: 3, popularity: 4, qty: [1, 1], stockScale: 20, group: "dien-may",
		variantAxis: [{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] }],
		attributes: (rng) => ({
			kind: rng.pick(["Máy hút bụi không dây", "Robot hút bụi", "Máy lọc không khí", "Bàn ủi hơi nước"]),
		}),
	},
	{
		key: "audio", prefix: "AT", categorySlug: "tai-nghe",
		brands: ["sony", "jbl", "apple", "samsung", "xiaomi"],
		descriptor: "Tai nghe", priceBand: [299_000, 8_990_000],
		margin: [0.18, 0.38], unit: "cái", warrantyMonths: 12, zoneCode: "A",
		weight: 5, popularity: 8, qty: [1, 1], stockScale: 45, group: "dien-tu",
		variantAxis: [{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] }],
		attributes: (rng) => ({
			kind: rng.pick(["True wireless", "Chụp tai", "In-ear có dây"]),
			noiseCancelling: rng.pick(["Có", "Không"]),
			batteryHours: rng.pick(["24", "30", "40", "60"]),
		}),
	},
	{
		key: "wearable", prefix: "DH2", categorySlug: "dong-ho-thong-minh",
		brands: ["apple", "samsung", "xiaomi", "honor"],
		descriptor: "Đồng hồ thông minh", priceBand: [990_000, 12_990_000],
		margin: [0.15, 0.3], unit: "cái", warrantyMonths: 12, zoneCode: "A",
		weight: 3, popularity: 5, qty: [1, 1], stockScale: 30, group: "dien-tu",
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
		key: "rice-noodle", prefix: "TP", categorySlug: "gao-mi-do-kho",
		brands: ["mer-fresh", "masan", "acecook"],
		descriptor: "Thực phẩm khô", priceBand: [12_000, 285_000],
		margin: [0.12, 0.25], unit: "gói",
		conversions: [{ unit: "thùng", factor: 24 }, { unit: "lốc", factor: 6 }],
		warrantyMonths: 0, zoneCode: "C", perishable: true,
		weight: 6, popularity: 16, qty: [1, 6], stockScale: 400, group: "tieu-dung",
		variantAxis: [{ key: "pack", values: ["Gói lẻ", "Lốc 6", "Thùng 24"], priceSteps: [1, 5.7, 21] }],
		attributes: (rng) => ({
			kind: rng.pick(["Gạo thơm", "Mì ăn liền", "Miến dong", "Bún khô", "Nước mắm", "Dầu ăn"]),
			origin: "Việt Nam",
		}),
	},
	{
		key: "snack", prefix: "BK", categorySlug: "banh-keo",
		brands: ["mer-fresh", "nestle", "masan"],
		descriptor: "Bánh kẹo", priceBand: [8_000, 189_000],
		margin: [0.15, 0.3], unit: "gói",
		conversions: [{ unit: "thùng", factor: 24 }],
		warrantyMonths: 0, zoneCode: "C", perishable: true,
		weight: 4, popularity: 14, qty: [1, 5], stockScale: 350, group: "tieu-dung",
		variantAxis: [{ key: "flavor", values: ["Truyền thống", "Phô mai", "Socola", "Matcha"], priceSteps: [1, 1.05, 1.1, 1.15] }],
		attributes: (rng) => ({
			kind: rng.pick(["Bánh quy", "Kẹo dẻo", "Snack khoai", "Bánh bông lan"]),
			weightGram: rng.pick(["100", "200", "400"]),
		}),
	},
	{
		key: "frozen", prefix: "DL", categorySlug: "thuc-pham-dong-lanh",
		brands: ["mer-fresh", "masan"],
		descriptor: "Thực phẩm đông lạnh", priceBand: [35_000, 329_000],
		margin: [0.14, 0.28], unit: "gói",
		conversions: [{ unit: "thùng", factor: 12 }],
		warrantyMonths: 0, zoneCode: "C", perishable: true,
		weight: 3, popularity: 8, qty: [1, 3], stockScale: 180, group: "tieu-dung",
		variantAxis: [{ key: "pack", values: ["250g", "500g", "1kg"], priceSteps: [1, 1.85, 3.4] }],
		attributes: (rng) => ({
			kind: rng.pick(["Xúc xích", "Chả giò", "Há cảo", "Cá viên", "Thịt viên"]),
			storage: "-18°C",
		}),
	},
	{
		key: "drink", prefix: "DU", categorySlug: "do-uong",
		brands: ["coca-cola", "pepsi", "nestle", "mer-fresh"],
		descriptor: "Đồ uống", priceBand: [6_000, 259_000],
		margin: [0.13, 0.27], unit: "chai",
		conversions: [{ unit: "lốc", factor: 6 }, { unit: "thùng", factor: 24 }],
		warrantyMonths: 0, zoneCode: "C", perishable: true,
		weight: 6, popularity: 18, qty: [1, 8], stockScale: 500, group: "tieu-dung",
		variantAxis: [{ key: "pack", values: ["Chai lẻ", "Lốc 6", "Thùng 24"], priceSteps: [1, 5.7, 21] }],
		attributes: (rng) => ({
			kind: rng.pick(["Nước ngọt", "Nước suối", "Trà đóng chai", "Cà phê đóng lon", "Nước tăng lực"]),
			volumeMl: rng.pick(["330", "500", "1500"]),
		}),
	},
	{
		key: "milk", prefix: "SU", categorySlug: "sua-do-uong",
		brands: ["vinamilk", "th-true", "nutifood"],
		descriptor: "Sữa", priceBand: [28_000, 549_000],
		margin: [0.1, 0.22], unit: "hộp",
		conversions: [{ unit: "lốc", factor: 4 }, { unit: "thùng", factor: 48 }],
		warrantyMonths: 0, zoneCode: "C", perishable: true,
		weight: 4, popularity: 12, qty: [1, 4], stockScale: 300, group: "tieu-dung",
		variantAxis: [{ key: "pack", values: ["Hộp lẻ", "Lốc 4", "Thùng 48"], priceSteps: [1, 3.8, 42] }],
		attributes: (rng) => ({
			kind: rng.pick(["Sữa tươi tiệt trùng", "Sữa chua uống", "Sữa hạt", "Sữa đặc"]),
			volumeMl: rng.pick(["110", "180", "1000"]),
		}),
	},
	{
		key: "personal-care", prefix: "CS", categorySlug: "cham-soc-ca-nhan",
		brands: ["unilever", "pg", "loreal", "mer-care"],
		descriptor: "Chăm sóc cá nhân", priceBand: [25_000, 689_000],
		margin: [0.2, 0.42], unit: "chai",
		conversions: [{ unit: "thùng", factor: 12 }],
		warrantyMonths: 0, zoneCode: "D", perishable: true,
		weight: 6, popularity: 13, qty: [1, 3], stockScale: 260, group: "tieu-dung",
		variantAxis: [{ key: "size", values: ["Nhỏ", "Tiêu chuẩn", "Lớn"], priceSteps: [0.7, 1, 1.6] }],
		attributes: (rng) => ({
			kind: rng.pick(["Dầu gội", "Sữa tắm", "Kem đánh răng", "Sữa rửa mặt", "Kem chống nắng", "Nước giặt"]),
			volumeMl: rng.pick(["100", "250", "500", "900"]),
		}),
	},
	{
		key: "mom-baby", prefix: "MB", categorySlug: "me-be",
		brands: ["huggies", "pampers", "abbott", "nutifood", "mer-care"],
		descriptor: "Sản phẩm mẹ & bé", priceBand: [45_000, 899_000],
		margin: [0.12, 0.26], unit: "gói",
		conversions: [{ unit: "thùng", factor: 6 }],
		warrantyMonths: 0, zoneCode: "D", perishable: true,
		weight: 5, popularity: 9, qty: [1, 3], stockScale: 220, group: "tieu-dung",
		variantAxis: [{ key: "size", values: ["Size M", "Size L", "Size XL"], priceSteps: [1, 1.1, 1.2] }],
		attributes: (rng) => ({
			kind: rng.pick(["Tã quần", "Sữa bột", "Khăn ướt", "Bình sữa"]),
		}),
	},
	{
		key: "fashion", prefix: "TT", categorySlug: "thoi-trang",
		brands: ["nike", "adidas", "bitis", "mer-sport"],
		descriptor: "Thời trang", priceBand: [129_000, 3_990_000],
		margin: [0.3, 0.55], unit: "cái", warrantyMonths: 3, zoneCode: "D",
		weight: 5, popularity: 7, qty: [1, 2], stockScale: 90, group: "thoi-trang",
		variantAxis: [
			{ key: "size", values: ["S", "M", "L", "XL"], priceSteps: [1, 1, 1.05, 1.1] },
			{ key: "color", values: COLORS, priceSteps: [1, 1, 1, 1, 1, 1] },
		],
		attributes: (rng) => ({
			kind: rng.pick(["Áo thun", "Quần jean", "Giày chạy bộ", "Áo khoác", "Váy liền"]),
			material: rng.pick(["Cotton", "Polyester", "Denim", "Lưới thoáng khí"]),
		}),
	},
	{
		key: "sport", prefix: "TH", categorySlug: "the-thao",
		brands: ["mer-sport", "nike", "adidas"],
		descriptor: "Đồ thể thao", priceBand: [99_000, 9_990_000],
		margin: [0.25, 0.45], unit: "cái", warrantyMonths: 12, zoneCode: "D",
		weight: 3, popularity: 4, qty: [1, 2], stockScale: 60, group: "thoi-trang",
		variantAxis: [{ key: "size", values: ["Nhỏ", "Tiêu chuẩn", "Lớn"], priceSteps: [0.8, 1, 1.4] }],
		attributes: (rng) => ({
			kind: rng.pick(["Thảm yoga", "Tạ tay", "Dây kháng lực", "Xe đạp thể thao", "Bóng đá"]),
		}),
	},
	{
		key: "health", prefix: "SK", categorySlug: "suc-khoe",
		brands: ["mer-care", "abbott", "nestle"],
		descriptor: "Sản phẩm sức khỏe", priceBand: [49_000, 1_490_000],
		margin: [0.22, 0.45], unit: "hộp",
		conversions: [{ unit: "thùng", factor: 24 }],
		warrantyMonths: 0, zoneCode: "D", perishable: true,
		weight: 3, popularity: 6, qty: [1, 3], stockScale: 200, group: "tieu-dung",
		variantAxis: [{ key: "pack", values: ["Hộp nhỏ", "Hộp tiêu chuẩn"], priceSteps: [0.65, 1] }],
		attributes: (rng) => ({
			kind: rng.pick(["Vitamin tổng hợp", "Máy đo huyết áp", "Khẩu trang y tế", "Nước súc miệng"]),
		}),
	},
	{
		key: "stationery", prefix: "VP", categorySlug: "van-phong-pham",
		brands: ["mer-home"],
		descriptor: "Văn phòng phẩm", priceBand: [5_000, 459_000],
		margin: [0.2, 0.4], unit: "cái",
		conversions: [{ unit: "hộp", factor: 12 }, { unit: "thùng", factor: 60 }],
		warrantyMonths: 0, zoneCode: "D",
		weight: 2, popularity: 5, qty: [1, 5], stockScale: 300, group: "tieu-dung",
		variantAxis: [{ key: "pack", values: ["Lẻ", "Hộp 12"], priceSteps: [1, 10.5] }],
		attributes: (rng) => ({
			kind: rng.pick(["Bút bi", "Vở ghi", "Giấy in A4", "Băng keo", "Kẹp giấy"]),
		}),
	},
	{
		key: "pet", prefix: "TC", categorySlug: "thu-cung",
		brands: ["mer-fresh", "nestle"],
		descriptor: "Sản phẩm thú cưng", priceBand: [35_000, 789_000],
		margin: [0.18, 0.35], unit: "gói",
		conversions: [{ unit: "thùng", factor: 12 }],
		warrantyMonths: 0, zoneCode: "D", perishable: true,
		weight: 2, popularity: 4, qty: [1, 3], stockScale: 160, group: "tieu-dung",
		variantAxis: [{ key: "pack", values: ["400g", "1.5kg", "3kg"], priceSteps: [1, 3.2, 5.8] }],
		attributes: (rng) => ({
			kind: rng.pick(["Thức ăn cho mèo", "Thức ăn cho chó", "Cát vệ sinh", "Pate thú cưng"]),
		}),
	},
];

const BRAND_NAME = new Map(BRANDS);
const SERIES = ["A", "X", "Pro", "Ultra", "Neo", "Prime", "Max", "Lite", "Plus", "Air"];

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
		const used =
			family.zoneCode === "A" && rng.chance(0.04);
		// Variant combinations: primary axis values, secondary axis sampled.
		const primary = family.variantAxis[0];
		if (!primary) throw new Error(`family ${family.key} has no variant axis`);
		const variantCount = Math.min(
			primary.values.length,
			rng.weighted([[1, 2], [2, 5], [3, 4], [4, 2]] as const),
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
		if (family.priceBand[1] > 3_000_000 && rng.chance(0.5)) tags.push("tra-gop-0");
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
			zoneCode: family.zoneCode,
			perishable: family.perishable ?? false,
			variants,
		});
	}
	return products;
}

// ── Customers & suppliers ─────────────────────────────────────────────

const FAMILY_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Vũ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"];
const MIDDLE_NAMES = ["Văn", "Thị", "Minh", "Thanh", "Quốc", "Phương", "Đức", "Thu", "Hữu", "Ngọc"];
const GIVEN_NAMES = ["An", "Bình", "Chi", "Dũng", "Hà", "Hùng", "Lan", "Linh", "Nam", "Phúc", "Quân", "Thảo", "Trang", "Tuấn", "Vy", "Khang", "My", "Sơn", "Tâm", "Yến"];
const CITIES = ["Hồ Chí Minh", "Hà Nội", "Đà Nẵng", "Cần Thơ", "Hải Phòng", "Bình Dương", "Đồng Nai", "Khánh Hòa", "Nghệ An", "Quảng Ninh"];
const STREETS = ["Nguyễn Huệ", "Lê Lợi", "Trần Hưng Đạo", "Nguyễn Trãi", "Điện Biên Phủ", "Hai Bà Trưng", "Lý Thường Kiệt", "Phạm Văn Đồng", "Võ Văn Kiệt", "Cách Mạng Tháng Tám"];
const SEGMENTS = [
	{ name: "Khách hàng thân thiết", description: "Mua sắm thường xuyên, tích điểm cao" },
	{ name: "Học sinh & sinh viên", description: "Ưu đãi theo chương trình học sinh" },
	{ name: "Gia đình trẻ", description: "Nhu cầu mẹ bé và gia dụng" },
	{ name: "Khách doanh nghiệp", description: "Mua sỉ và trang bị văn phòng" },
	{ name: "Khách mua online", description: "Chủ yếu mua qua web và sàn" },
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
				: rng.pick(SEGMENTS.slice(0, 3).concat(SEGMENTS[4] ? [SEGMENTS[4]] : [])).name,
			isStudent,
		});
	}
	return customers;
}

const SUPPLIER_DEFS: { group: string; names: string[] }[] = [
	{ group: "dien-tu", names: ["Phân phối Điện tử An Phát", "Công nghệ Số Minh Khang", "Thiết bị Số Đại Dương"] },
	{ group: "dien-may", names: ["Điện máy Hoàng Gia", "Gia dụng Thịnh Vượng", "Điện lạnh Phú Quý"] },
	{ group: "tieu-dung", names: ["Hàng tiêu dùng Sông Hồng", "Thực phẩm An Bình", "Phân phối Bách Hóa Minh Anh", "Đồ uống Tân Tiến"] },
	{ group: "thoi-trang", names: ["Thời trang Việt Tiến Phát", "Giày dép An Đông"] },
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
export function dayWeight(anchorMs: number, dayOffset: number, historyDays: number): number {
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
			["pos", 40], ["web", 20], ["marketplace", 18], ["social", 10], ["b2b", 12],
		] as const);
		const dayOffset = rng.weighted(
			dayWeights.map((weight, offset) => [offset, weight] as const),
		);
		const businessDateMs =
			anchorMs - dayOffset * DAY_MS + rng.int(8, 21) * 3_600_000 + rng.int(0, 59) * 60_000;
		const warehouse =
			channel === "pos"
				? rng.pick(warehouses.filter((w) => w.kind === "store"))
				: rng.weighted(
						warehouses.map(
							(w) => [w, w.kind === "central" ? 4 : w.kind === "store" ? 2 : 1] as const,
						),
					);
		const customer =
			channel === "b2b" && businessCustomers.length > 0
				? rng.pick(businessCustomers)
				: customers[
						Math.min(
							customers.length - 1,
							Math.floor(customers.length * Math.pow(rng.next(), 1.6)),
						)
					];
		if (!customer) throw new Error("no customers generated");
		const lineCount =
			channel === "b2b"
				? rng.weighted([[2, 3], [3, 4], [4, 2], [5, 1]] as const)
				: rng.weighted([[1, 5], [2, 4], [3, 2], [4, 1]] as const);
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
				voucherCode = rng.pick(["MERGIAM5", "MERGIAM10", "MERFREESHIP", "MERHSSV"]);
			} else {
				campaignKey = rng.pick(["promo-percent", "promo-flash", "promo-payment"]);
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
										(discountTotal * line.quantity * line.unitPrice) / subtotal,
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
				["completed", 88], ["partially-returned", 7], ["returned", 3], ["refunded", 2],
			] as const);
			paymentState = "paid";
			paymentMethod = rng.weighted([
				["cash", 45], ["card", 35], ["bank-transfer", 20],
			] as const);
		} else if (channel === "b2b") {
			status = rng.weighted([
				["confirmed", 22], ["delivered", 18], ["invoiced", 60],
			] as const);
			paymentMethod = "credit";
			paymentState =
				status === "invoiced"
					? rng.weighted([["paid", 45], ["partial", 25], ["unpaid", 30]] as const)
					: "unpaid";
		} else if (channel === "social") {
			status = rng.weighted([
				["delivered", 62], ["confirmed", 13], ["pending", 17], ["cancelled", 8],
			] as const);
			paymentMethod = rng.weighted([["cod", 55], ["bank-transfer", 45]] as const);
			paymentState =
				status === "delivered" || status === "confirmed"
					? rng.weighted([["paid", 78], ["unpaid", 10], ["partial", 6], ["overdue", 6]] as const)
					: "unpaid";
		} else {
			status = rng.weighted([
				["delivered", 70], ["shipping", 9], ["confirmed", 7],
				["pending", 7], ["cancelled", 7],
			] as const);
			paymentMethod = rng.weighted([
				["cod", 40], ["bank-transfer", 35], ["card", 25],
			] as const);
			paymentState =
				status === "delivered" || status === "shipping" || status === "confirmed"
					? rng.weighted([["paid", 80], ["unpaid", 8], ["partial", 6], ["overdue", 6]] as const)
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
					((first.quantity * first.unitPrice - first.discountAmount) * quantity) /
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
				recognized && (channel === "marketplace" || channel === "social") && rng.chance(0.35)
					? Math.round(total * rng.range(0.01, 0.03))
					: 0,
			shipping:
				recognized && channel !== "pos"
					? rng.int(15, 45) * 1_000
					: 0,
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
	const familyByKey = new Map(FAMILIES.map((f) => [f.key, f]));
	const centralWarehouseCode = warehouses[0]?.code;
	interface Demand {
		grossIssued: number;
		returned: number;
		netIssued: number;
		peakNetIssued: number;
	}
	const demandByKey = new Map<string, Demand>();
	const keyOf = (sku: string, warehouseCode: string) => `${warehouseCode}|${sku}`;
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
			const rng = new SeededRandom(`${SEED_GENERATOR_SEED}:stock:${variant.sku}`);
			// Stocking warehouses: primary + one secondary (deterministic).
			const primaryIndex = hashSeed(variant.sku) % warehouses.length;
			const secondaryIndex = (primaryIndex + 1 + (hashSeed(`${variant.sku}:b`) % Math.max(1, warehouses.length - 1))) % warehouses.length;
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
				const demand = demandByKey.get(keyOf(variant.sku, warehouse.code));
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
							desiredFinalOnHand = Math.round(scale * rng.range(2.5, 4.5));
							break;
						default:
							desiredFinalOnHand = Math.max(2, Math.round(scale * rng.range(0.35, 1.1)));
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
						? Math.max(1, Math.min(desiredFinalOnHand - 1, Math.round(scale * 0.3)))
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
						state === "expired" ? -rng.int(3, 40) : state === "near-expiry" ? rng.int(4, 25) : undefined,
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
	const familyByKey = new Map(FAMILIES.map((f) => [f.key, f]));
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
		if (entry.warehouseCode !== central.code || entry.openingQty <= 0) continue;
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
			vatRate: info.group === "tieu-dung" ? 0.08 : 0.1,
		});
		openingByGroup.set(info.group, lines);
	}
	const purchaseOrders: GeneratedPurchaseOrder[] = [];
	let sequence = 0;
	const supplierFor = (group: string, salt: number): GeneratedSupplier => {
		const pool = suppliers.filter((s) => s.group === group);
		const supplier = pool[salt % Math.max(1, pool.length)] ?? suppliers[0];
		if (!supplier) throw new Error("no suppliers generated");
		return supplier;
	};
	for (const [group, lines] of openingByGroup) {
		// Chunk into POs of at most 25 lines.
		for (let start = 0; start < lines.length; start += 25) {
			sequence += 1;
			const rng = rngFor("purchase-order", sequence);
			purchaseOrders.push({
				key: `seed-rich-po-${String(sequence).padStart(4, "0")}`,
				supplierCode: supplierFor(group, sequence).code,
				warehouseCode: central.code,
				status: "received",
				lines: lines.slice(start, start + 25),
				receiveFraction: 1,
				dayOffset: rng.int(55, 88),
				paymentState: rng.weighted([
					["paid", 45], ["partial", 20], ["unpaid", 20], ["overdue", 15],
				] as const),
				sourcesOpeningStock: true,
			});
		}
	}
	// Replenishment POs in every lifecycle state (extra stock on receipt).
	const stockEntryByKey = new Map(
		stockPlan.map((entry) => [`${entry.warehouseCode}|${entry.sku}`, entry]),
	);
	const costedSkus = [...variantInfo.entries()]
		.filter(([, info]) => info.costPrice !== null)
		.map(([sku, info]) => ({ sku, ...info }));
	const extraStatuses: GeneratedPurchaseOrder["status"][] = [
		"draft", "approved", "partially-received", "received", "cancelled",
		"approved", "partially-received", "draft",
	];
	for (const status of extraStatuses) {
		sequence += 1;
		const rng = rngFor("purchase-order", sequence);
		const group = rng.pick(SUPPLIER_DEFS).group;
		const warehouse = rng.pick(warehouses);
		const receivesStock =
			status === "received" || status === "partially-received";
		const pool = costedSkus.filter((s) => {
			if (s.group !== group) return false;
			if (!receivesStock) return true;
			// Received replenishment is included in finalOnHand; do not
			// turn a planned low/out balance into a stocked balance.
			const entry = stockEntryByKey.get(`${warehouse.code}|${s.sku}`);
			return entry !== undefined && entry.state !== "low" && entry.state !== "out";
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
				["paid", 35], ["partial", 25], ["unpaid", 25], ["overdue", 15],
			] as const),
			sourcesOpeningStock: false,
		});
		if (receivesStock) {
			for (const line of lines) {
				const entry = stockEntryByKey.get(`${warehouse.code}|${line.sku}`);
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
			key: "promo-percent", name: "[Seed] Giảm giá phụ kiện & âm thanh",
			type: "promotion", channels: [], status: "active",
			startOffsetDays: -90, endOffsetDays: 25, priority: 10,
			budgetCap: 900_000_000,
			rules: [{ kind: "percent", percentOff: 10, maxDiscount: 500_000, productSkus: [...skusByFamily("phone-accessory"), ...skusByFamily("audio")] }],
		},
		{
			key: "promo-fixed", name: "[Seed] Giảm trực tiếp đơn lớn",
			type: "promotion", channels: ["web", "marketplace"], status: "active",
			startOffsetDays: -90, endOffsetDays: 30, priority: 20,
			budgetCap: 600_000_000,
			rules: [{ kind: "fixed", fixedOff: 200_000, minSubtotal: 5_000_000 }],
		},
		{
			key: "promo-payment", name: "[Seed] Ưu đãi thanh toán thẻ",
			type: "promotion", channels: ["pos"], status: "active",
			startOffsetDays: -90, endOffsetDays: 45, priority: 30,
			budgetCap: 400_000_000,
			rules: [{ kind: "payment-method", percentOff: 3, maxDiscount: 300_000, paymentMethod: "card" }],
		},
		{
			key: "promo-gift", name: "[Seed] Mua điện thoại tặng phụ kiện",
			type: "promotion", channels: [], status: "paused",
			startOffsetDays: -90, endOffsetDays: 10, priority: 15,
			budgetCap: 300_000_000,
			rules: [{
				kind: "gift",
				productSkus: skusByFamily("phone-android"),
				giftSku: skusByFamily("phone-accessory")[0],
				giftQuantity: 1,
			}],
		},
		{
			key: "promo-flash", name: "[Seed] Flash sale cuối tuần",
			type: "flash-sale", channels: ["web", "marketplace", "social"], status: "active",
			startOffsetDays: -90, endOffsetDays: 20, priority: 5,
			budgetCap: 1_200_000_000,
			rules: [{ kind: "percent", percentOff: 15, maxDiscount: 1_000_000 }],
		},
		{
			key: "promo-flash-ended", name: "[Seed] Flash sale tháng trước",
			type: "flash-sale", channels: ["web"], status: "ended",
			startOffsetDays: -85, endOffsetDays: -40, priority: 5,
			budgetCap: 500_000_000,
			rules: [{ kind: "percent", percentOff: 12, maxDiscount: 800_000 }],
		},
		{
			key: "promo-draft", name: "[Seed] Chương trình sắp triển khai",
			type: "promotion", channels: [], status: "draft",
			startOffsetDays: 7, endOffsetDays: 37, priority: 40,
			budgetCap: 250_000_000,
			rules: [{ kind: "percent", percentOff: 8, maxDiscount: 400_000 }],
		},
	];
	const vouchers: GeneratedVoucher[] = [
		{ code: "MERGIAM5", campaignKey: "promo-percent", discountKind: "percent", percentOff: 5, maxDiscount: 300_000, maxUses: 5_000, startOffsetDays: -90, endOffsetDays: 30 },
		{ code: "MERGIAM10", campaignKey: "promo-percent", discountKind: "percent", percentOff: 10, maxDiscount: 500_000, minSubtotal: 2_000_000, maxUses: 3_000, startOffsetDays: -90, endOffsetDays: 30 },
		{ code: "MERFREESHIP", discountKind: "fixed", fixedOff: 30_000, maxUses: 8_000, startOffsetDays: -90, endOffsetDays: 30 },
		{ code: "MERHSSV", discountKind: "percent", percentOff: 7, maxDiscount: 700_000, maxUses: 2_000, startOffsetDays: -90, endOffsetDays: 60 },
		{ code: "MERHETHAN", discountKind: "fixed", fixedOff: 100_000, minSubtotal: 1_000_000, maxUses: 1_000, startOffsetDays: -90, endOffsetDays: -5 },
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
	const products = generateProducts(config.products);
	const customers = generateCustomers(config.customers);
	const suppliers = generateSuppliers();
	const orders = generateOrders(config, anchor, products, customers, warehouses);
	const stockPlan = buildStockPlan(products, orders, warehouses);
	const purchaseOrders = buildPurchaseOrders(
		products,
		suppliers,
		stockPlan,
		warehouses,
	);
	const { campaigns, vouchers, flashItems } = buildPromotions(products);
	return {
		profile,
		config,
		anchorMs: anchor,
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
		tags: [
			{ slug: "ban-chay", name: "Bán chạy" },
			{ slug: "moi", name: "Hàng mới" },
			{ slug: "gia-tot", name: "Giá tốt" },
			{ slug: "tra-gop-0", name: "Trả góp 0%" },
			{ slug: "flash-sale", name: "Flash sale" },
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
	fees: { platform: number; affiliate: number; shipping: number; ads: number; card: number; total: number };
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
	const fees = { platform: 0, affiliate: 0, shipping: 0, ads: 0, card: 0, total: 0 };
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
