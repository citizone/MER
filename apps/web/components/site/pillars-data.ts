/**
 * Shared data layer for the three MER pillars beyond the platform
 * itself: MER Tech (components, laptops, PCs, phones, tablets) and
 * MER Market (MER Ăn Vặt food + MER Rao Vặt classifieds).
 *
 * Everything sellable/listable comes from the MER Platform admin via
 * the public content API (fetchMerPlatformContent): kinds
 * "tech-product", "food-item" and "classified-listing". This module
 * only carries the fixed taxonomy (categories, labels, artwork) and
 * total parsers for those items — it never invents a product, price,
 * stock state or listing. When the admin has published nothing the
 * parsers return [] and the views render an honest empty state.
 *
 * Server-safe (no "use client"): route pages parse items for SEO
 * metadata/JSON-LD, client views re-select by the visitor language.
 */
import type {
	MerPlatformItem,
	MerPlatformLocale,
	MerPlatformPublicContent,
} from "./mer-platform";
import { formatMoney, normalizeSearchText, roundTo } from "@mer/i18n";

export type Localized = { vi: string; en: string };

/**
 * Seed/demo markers shared by every public pillar (live audit
 * 2026-12-21: approved seed classifieds with invented prices were
 * rendering on /mer-market/rao-vat and in sitemap.xml even though
 * the Tech catalog gate was already closed). A slug/category with a
 * whole "seed"/"demo" segment, or a title that is plainly a seed
 * fixture, is never a real listing/product/dish/article — parsers
 * refuse it regardless of source, so the honest empty state
 * renders instead. Whole-segment matching keeps real words
 * containing those letters (e.g. "seedless") publishable.
 */
export function isSeedSlug(slug: string): boolean {
	return /(^|-)(seed|demo)(-|$)/.test(slug.trim().toLowerCase());
}

/** Local YYYY-MM-DD (toISOString is UTC: early-morning VN visitors
 * would otherwise be offered yesterday as a bookable date). */
export function localToday(now: Date = new Date()): string {
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** True when a chosen date/time slot is already in the past. */
export function isPastSlot(
	date: string,
	time: string,
	now: Date = new Date(),
): boolean {
	if (!date) return false;
	const today = localToday(now);
	if (date < today) return true;
	if (date > today || !time) return false;
	const pad = (value: number) => String(value).padStart(2, "0");
	return time <= `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function isSeedTitle(title: string): boolean {
	const value = title.trim().toLowerCase();
	return (
		/^\[(demo|seed)\]/.test(value) ||
		/\((demo|seed)\)\s*$/.test(value) ||
		/\bseed\s+(approved|hidden|pending|rejected|draft|demo)\b/.test(value) ||
		/^(tin đăng|món|sản phẩm|bài viết)\s+seed\b/.test(value)
	);
}

export interface PillarCategory {
	slug: string;
	label: Localized;
	desc: Localized;
	/** Wide artwork that fills the whole card frame. */
	image: string;
}

export const TECH_CATEGORIES: PillarCategory[] = [
	{
		slug: "linh-kien",
		label: { vi: "Linh kiện", en: "Components" },
		desc: {
			vi: "CPU, mainboard, RAM, SSD, VGA, nguồn, vỏ case và tản nhiệt cho máy lắp ráp, nâng cấp.",
			en: "CPUs, motherboards, RAM, SSDs, GPUs, PSUs, cases and cooling for builds and upgrades.",
		},
		image: "/images/mer-wide-img-electronics.svg",
	},
	{
		slug: "laptop",
		label: { vi: "Laptop", en: "Laptops" },
		desc: {
			vi: "Laptop văn phòng, gaming, đồ họa và học tập — tư vấn đúng cấu hình theo nhu cầu thật.",
			en: "Office, gaming, design and study laptops — matched to what you actually run.",
		},
		image: "/images/mer-wide-img-erp-dashboard.svg",
	},
	{
		slug: "pc-may-ban",
		label: { vi: "PC & Máy bàn", en: "PCs & Desktops" },
		desc: {
			vi: "PC lắp sẵn và build theo yêu cầu cho game, đồ họa, văn phòng và doanh nghiệp.",
			en: "Prebuilt and custom PCs for gaming, design, office and business use.",
		},
		image: "/images/mer-wide-img-backend-server.svg",
	},
	{
		slug: "dien-thoai",
		label: { vi: "Điện thoại", en: "Phones" },
		desc: {
			vi: "Điện thoại chính hãng và máy đã qua sử dụng kiểm tra kỹ, rõ tình trạng, rõ bảo hành.",
			en: "Genuine phones and carefully checked pre-owned units with clear condition and warranty.",
		},
		image: "/images/mer-wide-img-retail-pos.svg",
	},
	{
		slug: "may-tinh-bang",
		label: { vi: "Máy tính bảng", en: "Tablets" },
		desc: {
			vi: "Máy tính bảng cho học tập, làm việc, vẽ và giải trí, kèm phụ kiện bút và bàn phím.",
			en: "Tablets for study, work, drawing and entertainment, with pen and keyboard accessories.",
		},
		image: "/images/mer-wide-img-design-figma.svg",
	},
	{
		slug: "phu-kien",
		label: { vi: "Phụ kiện", en: "Accessories" },
		desc: {
			vi: "Màn hình, bàn phím, chuột, tai nghe, ổ cứng di động, cáp sạc và đồ chơi công nghệ.",
			en: "Monitors, keyboards, mice, headsets, portable drives, cables and tech gear.",
		},
		image: "/images/mer-wide-img-wifi.svg",
	},
];

export const FOOD_CATEGORIES: PillarCategory[] = [
	{
		slug: "an-vat",
		label: { vi: "Ăn vặt", en: "Snacks" },
		desc: {
			vi: "Đồ ăn vặt đóng gói, khô, bánh kẹo và món nhâm nhi cho mọi lúc trong ngày.",
			en: "Packaged snacks, dried treats, cakes and sweets for any time of day.",
		},
		image: "/images/mer-wide-img-cafe-fnb.svg",
	},
	{
		slug: "do-an",
		label: { vi: "Đồ ăn", en: "Food" },
		desc: {
			vi: "Món ăn chế biến sẵn và đồ ăn nhà làm, đặt trước để MER chuẩn bị và giao tận nơi.",
			en: "Prepared dishes and home-style food, ordered ahead so MER can prepare and deliver.",
		},
		image: "/images/mer-module-fnb-kitchen.svg",
	},
	{
		slug: "hai-san",
		label: { vi: "Hải sản", en: "Seafood" },
		desc: {
			vi: "Hải sản tươi và đông lạnh rõ nguồn gốc, báo giá theo ngày để bạn chốt trước khi giao.",
			en: "Fresh and frozen seafood with clear sourcing, priced daily and confirmed before delivery.",
		},
		image: "/images/mer-wide-img-marine.svg",
	},
	{
		slug: "dac-san",
		label: { vi: "Đặc sản", en: "Specialties" },
		desc: {
			vi: "Đặc sản vùng miền chọn lọc, đóng gói kỹ để làm quà hoặc dùng trong gia đình.",
			en: "Selected regional specialties, carefully packed for gifts or family meals.",
		},
		image: "/images/mer-wide-img-cheese.svg",
	},
	{
		slug: "do-uong",
		label: { vi: "Đồ uống", en: "Drinks" },
		desc: {
			vi: "Cà phê, trà, nước đóng chai và đồ uống pha sẵn giao kèm món ăn của bạn.",
			en: "Coffee, tea, bottled and ready-to-drink beverages delivered with your order.",
		},
		image: "/images/mer-wide-img-coffee.svg",
	},
];

export const CLASSIFIED_CATEGORIES: PillarCategory[] = [
	{
		slug: "dien-tu",
		label: { vi: "Điện tử", en: "Electronics" },
		desc: {
			vi: "Điện thoại, laptop, máy tính, linh kiện và thiết bị điện tử đã qua sử dụng.",
			en: "Pre-owned phones, laptops, computers, components and electronics.",
		},
		image: "/images/mer-wide-img-electronics.svg",
	},
	{
		slug: "xe-co",
		label: { vi: "Xe cộ", en: "Vehicles" },
		desc: {
			vi: "Xe máy, ô tô, xe đạp và phụ tùng — xem xe trực tiếp trước khi quyết định.",
			en: "Motorbikes, cars, bicycles and parts — always inspect in person first.",
		},
		image: "/images/mer-wide-img-garage.svg",
	},
	{
		slug: "nha-dat",
		label: { vi: "Nhà đất", en: "Property" },
		desc: {
			vi: "Nhà, đất, phòng trọ và mặt bằng cho thuê hoặc chuyển nhượng.",
			en: "Houses, land, rooms and premises for rent or transfer.",
		},
		image: "/images/mer-wide-img-real-estate.svg",
	},
	{
		slug: "do-gia-dung",
		label: { vi: "Đồ gia dụng", en: "Home goods" },
		desc: {
			vi: "Nội thất, điện gia dụng và đồ dùng trong nhà còn tốt, giá hợp lý.",
			en: "Furniture, appliances and household items in good shape at fair prices.",
		},
		image: "/images/mer-wide-img-furniture.svg",
	},
	{
		slug: "thoi-trang",
		label: { vi: "Thời trang", en: "Fashion" },
		desc: {
			vi: "Quần áo, giày dép, túi xách và phụ kiện thời trang.",
			en: "Clothing, shoes, bags and fashion accessories.",
		},
		image: "/images/mer-wide-img-fashion-boutique.svg",
	},
	{
		slug: "viec-lam",
		label: { vi: "Việc làm", en: "Jobs" },
		desc: {
			vi: "Tuyển dụng và tìm việc tại địa phương, liên hệ trực tiếp với người đăng.",
			en: "Local hiring and job seeking, contacting posters directly.",
		},
		image: "/images/mer-wide-img-newsroom.svg",
	},
	{
		slug: "dich-vu",
		label: { vi: "Dịch vụ", en: "Services" },
		desc: {
			vi: "Sửa chữa, vận chuyển, vệ sinh, dạy kèm và các dịch vụ quanh bạn.",
			en: "Repairs, moving, cleaning, tutoring and other local services.",
		},
		image: "/images/mer-wide-img-delivery.svg",
	},
	{
		slug: "khac",
		label: { vi: "Khác", en: "Other" },
		desc: {
			vi: "Mọi thứ còn lại: đồ sưu tầm, thú cưng, cây cảnh và vật dụng linh tinh.",
			en: "Everything else: collectibles, pets, plants and miscellaneous items.",
		},
		image: "/images/mer-wide-img-classifieds.svg",
	},
];

export const STOCK_LABELS: Record<string, Localized> = {
	"in-stock": { vi: "Còn hàng", en: "In stock" },
	"low-stock": { vi: "Sắp hết hàng", en: "Low stock" },
	"out-of-stock": { vi: "Hết hàng", en: "Out of stock" },
	preorder: { vi: "Đặt trước", en: "Pre-order" },
};

export const CONDITION_LABELS: Record<string, Localized> = {
	new: { vi: "Mới", en: "New" },
	used: { vi: "Đã qua sử dụng", en: "Used" },
	refurbished: { vi: "Tân trang", en: "Refurbished" },
	"like-new": { vi: "Như mới", en: "Like new" },
	good: { vi: "Còn tốt", en: "Good" },
	fair: { vi: "Khá", en: "Fair" },
};

export interface PillarItemBase {
	slug: string;
	locale: string;
	title: string;
	summary: string;
	body: string;
	sortOrder: number;
	category: string;
	/** Real published price in VND; null = ask MER (never invented). */
	priceVnd: number | null;
	coverImageUrl: string;
	tags: string[];
	featured: boolean;
}

export interface TechVariant {
	id: string;
	sku: string;
	attributes: Record<string, string>;
	priceVnd: number;
	compareAtPriceVnd: number | null;
	condition: string;
	availableQuantity: number | null;
	isDefault: boolean;
}

export interface TechProduct extends PillarItemBase {
	brand: string;
	compareAtPriceVnd: number | null;
	stockStatus: string;
	condition: string;
	warranty: string;
	/** Catalog warranty length; display label is localized in views. */
	warrantyMonths?: number | null;
	/** "catalog" = live catalog API, "cms" = MER Platform CMS item. */
	source?: "catalog" | "cms";
	sku?: string;
	/** Known available quantity from inventory; null = unknown. */
	availableQuantity?: number | null;
	variants?: TechVariant[];
	galleryImages?: string[];
	attributes?: Record<string, string>;
	/** Canonical catalog taxonomy (CATALOG-FIX-2012). */
	brandSlug?: string;
	categorySlug?: string;
	categorySlugs?: string[];
	relatedSlugs?: string[];
	upSellSlugs?: string[];
	crossSellSlugs?: string[];
	rating?: { average: number | null; count: number };
	/** Admin SEO index flag; false = page must be noindex. */
	seoIndex?: boolean;
}

export interface FoodItem extends PillarItemBase {
	unit: string;
	/** null when the admin did not publish availability. */
	available: boolean | null;
}

export interface ClassifiedListing extends PillarItemBase {
	area: string;
	condition: string;
	sellerLabel: string;
	contactPhone: string;
	/** "classifieds" = approved backend listing, "cms" = CMS item. */
	source?: "classifieds" | "cms";
	listingId?: string;
	expiresAt?: number;
	galleryImages?: string[];
	attributes?: Record<string, string>;
}

function text(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function price(value: unknown): number | null {
	const amount = typeof value === "number" ? value : Number(value);
	return Number.isFinite(amount) && amount > 0 ? roundTo(amount) : null;
}

/** Only http(s) or site-relative covers render; anything else falls back. */
function coverUrl(value: unknown): string {
	const url = text(value);
	if (/^https?:\/\//i.test(url) || url.startsWith("/")) return url;
	return "";
}

function base(item: MerPlatformItem): PillarItemBase | null {
	const slug = text(item.slug).toLowerCase();
	const title = text(item.title);
	if (!slug || !title) return null;
	const data = item.data ?? {};
	// CMS seed/demo fixtures never render as real goods/listings.
	if (
		isSeedSlug(slug) ||
		isSeedSlug(text(data.category)) ||
		isSeedTitle(title)
	) {
		return null;
	}
	return {
		slug,
		locale: text(item.locale).toLowerCase(),
		title,
		summary: text(item.summary),
		body: typeof item.body === "string" ? item.body.trim() : "",
		sortOrder: Number.isFinite(item.sortOrder) ? item.sortOrder : 0,
		category: text(data.category).toLowerCase(),
		priceVnd: price(data.priceVnd),
		coverImageUrl: coverUrl(data.coverImageUrl),
		tags: Array.isArray(data.tags)
			? data.tags
					.filter(
						(tag): tag is string =>
							typeof tag === "string" && tag.trim().length > 0,
					)
					.map((tag) => tag.trim())
					.slice(0, 12)
			: [],
		featured: data.featured === true,
	};
}

function parseKind<T extends PillarItemBase>(
	content: MerPlatformPublicContent | null | undefined,
	kind: string,
	extend: (item: MerPlatformItem, parsed: PillarItemBase) => T,
): T[] {
	const raw = content?.items?.[kind];
	if (!Array.isArray(raw)) return [];
	const parsed: T[] = [];
	for (const item of raw) {
		if (!item || typeof item !== "object") continue;
		const parsedBase = base(item);
		if (parsedBase) parsed.push(extend(item, parsedBase));
	}
	return parsed;
}

export function techProducts(
	content: MerPlatformPublicContent | null | undefined,
): TechProduct[] {
	return parseKind(content, "tech-product", (item, parsed) => {
		const data = item.data ?? {};
		return {
			...parsed,
			brand: text(data.brand),
			compareAtPriceVnd: price(data.compareAtPriceVnd),
			stockStatus: text(data.stockStatus).toLowerCase(),
			condition: text(data.condition).toLowerCase(),
			warranty: text(data.warranty),
		};
	});
}

export function foodItems(
	content: MerPlatformPublicContent | null | undefined,
): FoodItem[] {
	return parseKind(content, "food-item", (item, parsed) => {
		const data = item.data ?? {};
		return {
			...parsed,
			unit: text(data.unit),
			available:
				typeof data.available === "boolean" ? data.available : null,
		};
	});
}

export function classifiedListings(
	content: MerPlatformPublicContent | null | undefined,
): ClassifiedListing[] {
	return parseKind(content, "classified-listing", (item, parsed) => {
		const data = item.data ?? {};
		return {
			...parsed,
			area: text(data.area),
			condition: text(data.condition).toLowerCase(),
			sellerLabel: text(data.sellerLabel),
			contactPhone: text(data.contactPhone),
		};
	});
}

/**
 * One entry per slug for the visitor language: exact locale wins,
 * then Vietnamese, then any published locale. Admin sortOrder leads,
 * featured items surface first inside the same order band.
 */
export function selectPillarItems<T extends PillarItemBase>(
	items: readonly T[],
	locale: MerPlatformLocale,
): T[] {
	const bySlug = new Map<string, T>();
	const rank = (item: T): number =>
		item.locale === locale
			? 0
			: item.locale === "vi" || !item.locale
				? 1
				: 2;
	for (const item of items) {
		const current = bySlug.get(item.slug);
		if (!current || rank(item) < rank(current)) bySlug.set(item.slug, item);
	}
	return [...bySlug.values()].sort(
		(a, b) =>
			a.sortOrder - b.sortOrder ||
			Number(b.featured) - Number(a.featured) ||
			a.title.localeCompare(b.title),
	);
}

export function findPillarItem<T extends PillarItemBase>(
	items: readonly T[],
	slug: string,
	locale: MerPlatformLocale,
): T | undefined {
	return selectPillarItems(items, locale).find(
		(item) => item.slug === slug.toLowerCase(),
	);
}

/**
 * Payload slice for list/detail props: cards, search, sort, cart
 * panels and related strips never read `body` — only the detail
 * page of that one slug renders it. List pages drop every body;
 * detail pages keep the current slug's body (both locales, so
 * client-side language switching still works) and drop the rest.
 */
export function slicePillarItemsForList<T extends PillarItemBase>(
	items: readonly T[],
): T[] {
	return items.map((item) => (item.body ? { ...item, body: "" } : item));
}

export function slicePillarItemsForDetail<T extends PillarItemBase>(
	items: readonly T[],
	slug: string,
): T[] {
	return items.map((item) =>
		item.slug === slug || !item.body ? item : { ...item, body: "" },
	);
}

export function categoryOf(
	categories: readonly PillarCategory[],
	slug: string,
): PillarCategory | undefined {
	return categories.find((category) => category.slug === slug);
}

/** Cover for a card/detail: admin image first, category artwork next. */
export function itemCover(
	item: PillarItemBase,
	categories: readonly PillarCategory[],
	fallbackImage: string,
): string {
	return (
		item.coverImageUrl ||
		categoryOf(categories, item.category)?.image ||
		fallbackImage
	);
}

/** "1.290.000 ₫" — only ever called with a real published price. */
export function formatVnd(amount: number): string {
	return formatMoney(amount, { locale: "vi" });
}

/**
 * Search normalization per the MER standard: trim, collapse
 * whitespace, case-fold and strip Vietnamese diacritics (including
 * đ) so spacing/diacritics never skew results.
 */
export function normalizePillarSearch(value: string): string {
	return normalizeSearchText(value);
}

export function matchesPillarSearch(haystack: string, query: string): boolean {
	const needle = normalizePillarSearch(query);
	if (!needle) return true;
	const target = normalizePillarSearch(haystack);
	return needle.split(" ").every((word) => target.includes(word));
}

/** The three pillars, shared by the header menu, footer and home. */
export interface Pillar {
	id: "platform" | "tech" | "market";
	href: string;
	name: Localized;
	tagline: Localized;
	desc: Localized;
	image: string;
	links: { href: string; label: Localized }[];
}

export const PILLARS: Pillar[] = [
	{
		id: "platform",
		href: "/giai-phap",
		name: { vi: "MER Platform", en: "MER Platform" },
		tagline: {
			vi: "Xây dựng hệ thống website",
			en: "Website systems, built end to end",
		},
		desc: {
			vi: "Website và hệ thống quản trị code tay theo Figma: frontend, backend, admin và bảo trì dài hạn cho doanh nghiệp.",
			en: "Hand-coded websites and management systems from Figma: frontend, backend, admin and long-term maintenance.",
		},
		image: "/images/mer-wide-img-erp-dashboard.svg",
		links: [
			{
				href: "/giai-phap",
				label: { vi: "Giải pháp theo ngành", en: "Industry solutions" },
			},
			{
				href: "/san-pham",
				label: { vi: "Sản phẩm & module", en: "Products & modules" },
			},
			{
				href: "/du-an",
				label: { vi: "Dự án đã làm", en: "Delivered projects" },
			},
			{ href: "/bang-gia", label: { vi: "Bảng giá", en: "Pricing" } },
		],
	},
	{
		id: "tech",
		href: "/mer-tech",
		name: { vi: "MER Tech", en: "MER Tech" },
		tagline: {
			vi: "Linh kiện, laptop, PC & thiết bị số",
			en: "Components, laptops, PCs & devices",
		},
		desc: {
			vi: "Linh kiện, laptop, PC, máy bàn, điện thoại và máy tính bảng — tư vấn đúng cấu hình, build máy, nâng cấp và sửa chữa.",
			en: "Components, laptops, PCs, desktops, phones and tablets — honest advice, custom builds, upgrades and repairs.",
		},
		image: "/images/mer-wide-img-electronics.svg",
		links: [
			...TECH_CATEGORIES.map((category) => ({
				href: `/mer-tech?danh-muc=${category.slug}`,
				label: category.label,
			})),
			{
				href: "/mer-tech#tra-cuu-don",
				label: { vi: "Tra cứu đơn hàng", en: "Track your order" },
			},
		],
	},
	{
		id: "market",
		href: "/mer-market",
		name: { vi: "MER Market", en: "MER Market" },
		tagline: {
			vi: "Chợ online: ăn vặt & rao vặt",
			en: "Online market: snacks & classifieds",
		},
		desc: {
			vi: "MER Ăn Vặt giao đồ ăn, hải sản, đặc sản tận nơi; MER Rao Vặt là nơi đăng tin mua bán quanh bạn, tin được duyệt trước khi hiển thị.",
			en: "MER Ăn Vặt delivers food, seafood and specialties; MER Rao Vặt is the local classifieds board, reviewed before listings go live.",
		},
		image: "/images/mer-wide-img-classifieds.svg",
		links: [
			{
				href: "/mer-market/an-vat",
				label: { vi: "MER Ăn Vặt", en: "MER Ăn Vặt (food)" },
			},
			{
				href: "/mer-market/an-vat?danh-muc=hai-san",
				label: { vi: "Hải sản", en: "Seafood" },
			},
			{
				href: "/mer-market/rao-vat",
				label: { vi: "MER Rao Vặt", en: "MER Rao Vặt (classifieds)" },
			},
			{
				href: "/mer-market/rao-vat#dang-tin",
				label: { vi: "Đăng tin rao vặt", en: "Post a listing" },
			},
		],
	},
];

/** Header/footer labels for the MER Tech + MER Market menus. */
export const PILLAR_NAV_TEXT: Record<string, Localized> = {
	techDevices: { vi: "Thiết bị", en: "Devices" },
	techServices: { vi: "Dịch vụ MER Tech", en: "MER Tech services" },
	techOrder: { vi: "Đặt hàng / hỏi hàng", en: "Order or ask" },
	techOrderDesc: {
		vi: "Build PC, nâng cấp, sửa chữa, thu cũ đổi mới",
		en: "Custom builds, upgrades, repairs, trade-ins",
	},
	techWebsites: {
		vi: "Website điện thoại, điện máy",
		en: "Phone & electronics websites",
	},
	techFeaturedDesc: {
		vi: "Linh kiện, laptop, PC, điện thoại và máy tính bảng — tư vấn đúng cấu hình, giá rõ ràng.",
		en: "Components, laptops, PCs, phones and tablets — honest advice, clear prices.",
	},
	techBrowse: { vi: "Xem sản phẩm", en: "Browse products" },
	foodBrand: { vi: "MER Ăn Vặt", en: "MER Ăn Vặt (food)" },
	foodAll: { vi: "Tất cả món ăn", en: "All dishes" },
	foodOrder: { vi: "Đặt món", en: "Order food" },
	classifiedBrand: { vi: "MER Rao Vặt", en: "MER Rao Vặt (classifieds)" },
	classifiedPost: { vi: "Đăng tin miễn phí", en: "Post a free listing" },
	classifiedPostDesc: {
		vi: "Tin được duyệt trước khi hiển thị",
		en: "Reviewed before going live",
	},
	marketFeaturedDesc: {
		vi: "Chợ online của MER: ăn vặt giao tận nơi và rao vặt mua bán quanh bạn.",
		en: "MER's online market: delivered food and local classifieds.",
	},
	marketEnter: { vi: "Vào chợ MER", en: "Enter MER Market" },
	seafood: { vi: "Hải sản", en: "Seafood" },
	classifiedAll: { vi: "Tất cả tin đăng", en: "All listings" },
	classifiedPostFooter: { vi: "Đăng tin rao vặt", en: "Post a listing" },
	composer: { vi: "Cấu hình giải pháp", en: "Solution configurator" },
	composerDesc: {
		vi: "Ghép module theo ngành & quy mô, nhận gói đề xuất",
		en: "Compose modules by industry & scale, get a package recommendation",
	},
	foodTrack: { vi: "Tra cứu đơn món", en: "Track a food order" },
	foodTrackDesc: {
		vi: "Xem trạng thái bếp bằng mã đơn + số điện thoại",
		en: "Kitchen status by order code + phone",
	},
	techCart: { vi: "Giỏ hàng", en: "Cart" },
	techWishlist: { vi: "Sản phẩm đã lưu", en: "Saved products" },
	techCompare: { vi: "So sánh sản phẩm", en: "Compare products" },
	techTrack: { vi: "Tra cứu đơn hàng", en: "Track your order" },
};
