import { createHash } from "node:crypto"
import type { ProductTaxonomyKind } from "../domain/product"

/**
 * CATALOG-FIX-2012 taxonomy bootstrap vocabulary.
 *
 * The owner/site tenant used to start with an EMPTY catalog taxonomy:
 * demo seed products landed in the demo org, the owner org had no
 * categories/brands at all, and MER Tech CMS items carried their own
 * category strings — so the admin catalog looked empty and the public
 * category filter matched nothing. This vocabulary is the idempotent
 * foundation every tenant gets (owner, demo and any new org): the MER
 * Tech tree with the six canonical slugs the storefront links to,
 * MER Market / MER Platform category roots, attribute definitions,
 * collections and labels. It seeds NO products, prices or stock —
 * taxonomy only, so an owner catalog stays honestly empty of goods
 * until real listings are entered.
 */

export interface TaxonomyBootstrapEntry {
	kind: ProductTaxonomyKind
	slug: string
	name: string
	parentSlug?: string
	pillar?: "tech" | "market" | "platform"
	description?: string
	values?: string[]
	color?: string
}

const cat = (
	slug: string,
	name: string,
	parentSlug: string | undefined,
	pillar: "tech" | "market" | "platform",
): TaxonomyBootstrapEntry => ({
	kind: "categories",
	slug,
	name,
	parentSlug,
	pillar,
})

/** MER Tech tree: root + the six canonical storefront slugs + children. */
export const CATALOG_BOOTSTRAP_TAXONOMY: readonly TaxonomyBootstrapEntry[] = [
	cat("mer-tech", "MER Tech", undefined, "tech"),
	cat("linh-kien", "Linh kiện máy tính", "mer-tech", "tech"),
	cat("cpu-vi-xu-ly", "CPU — Vi xử lý", "linh-kien", "tech"),
	cat("mainboard-bo-mach-chu", "Mainboard — Bo mạch chủ", "linh-kien", "tech"),
	cat("ram-bo-nho", "RAM — Bộ nhớ", "linh-kien", "tech"),
	cat("o-cung-ssd-hdd", "Ổ cứng SSD / HDD", "linh-kien", "tech"),
	cat("card-do-hoa-vga", "Card đồ họa (VGA)", "linh-kien", "tech"),
	cat("nguon-may-tinh-psu", "Nguồn máy tính (PSU)", "linh-kien", "tech"),
	cat("vo-case-may-tinh", "Vỏ case máy tính", "linh-kien", "tech"),
	cat("tan-nhiet", "Tản nhiệt", "linh-kien", "tech"),
	cat("man-hinh-may-tinh", "Màn hình máy tính", "linh-kien", "tech"),
	cat("laptop", "Laptop", "mer-tech", "tech"),
	cat("laptop-van-phong", "Laptop văn phòng", "laptop", "tech"),
	cat("laptop-gaming", "Laptop gaming", "laptop", "tech"),
	cat("laptop-do-hoa", "Laptop đồ họa / workstation", "laptop", "tech"),
	cat("pc-may-ban", "PC / Máy bàn", "mer-tech", "tech"),
	cat("pc-gaming", "PC gaming", "pc-may-ban", "tech"),
	cat("pc-van-phong", "PC văn phòng", "pc-may-ban", "tech"),
	cat("pc-workstation", "PC workstation", "pc-may-ban", "tech"),
	cat("dien-thoai", "Điện thoại", "mer-tech", "tech"),
	cat("dien-thoai-android", "Điện thoại Android", "dien-thoai", "tech"),
	cat("dien-thoai-ios", "Điện thoại iOS (iPhone)", "dien-thoai", "tech"),
	cat("may-tinh-bang", "Máy tính bảng", "mer-tech", "tech"),
	cat("phu-kien", "Phụ kiện", "mer-tech", "tech"),
	cat("chuot-ban-phim", "Chuột & bàn phím", "phu-kien", "tech"),
	cat("tai-nghe-loa", "Tai nghe & loa", "phu-kien", "tech"),
	cat("sac-cap-du-phong", "Sạc, cáp & pin dự phòng", "phu-kien", "tech"),
	cat("op-lung-bao-da", "Ốp lưng & bao da", "phu-kien", "tech"),
	// MER Market (ăn vặt / hải sản / rao vặt) — same registry, own root.
	cat("mer-market", "MER Market", undefined, "market"),
	cat("an-vat", "Ăn vặt", "mer-market", "market"),
	cat("do-an", "Đồ ăn", "mer-market", "market"),
	cat("hai-san", "Hải sản", "mer-market", "market"),
	cat("dac-san", "Đặc sản", "mer-market", "market"),
	cat("do-uong", "Đồ uống", "mer-market", "market"),
	cat("rao-vat", "Rao vặt", "mer-market", "market"),
	cat("dien-tu", "Điện tử (rao vặt)", "rao-vat", "market"),
	cat("xe-co", "Xe cộ", "rao-vat", "market"),
	cat("nha-dat", "Nhà đất", "rao-vat", "market"),
	cat("do-gia-dung", "Đồ gia dụng", "rao-vat", "market"),
	cat("thoi-trang", "Thời trang", "rao-vat", "market"),
	cat("viec-lam", "Việc làm", "rao-vat", "market"),
	cat("dich-vu", "Dịch vụ", "rao-vat", "market"),
	// MER Platform (website systems) — service catalogue categories.
	cat("mer-platform", "MER Platform", undefined, "platform"),
	cat("website-doanh-nghiep", "Website doanh nghiệp", "mer-platform", "platform"),
	cat("website-ban-hang", "Website bán hàng", "mer-platform", "platform"),
	cat("erp-quan-tri", "ERP / Phần mềm quản trị", "mer-platform", "platform"),
	cat("phan-mem-theo-nganh", "Phần mềm theo ngành", "mer-platform", "platform"),
	// Attribute definitions (editor suggestions; values stay open).
	{ kind: "attributes", slug: "mau-sac", name: "Màu sắc", values: ["Đen", "Trắng", "Bạc", "Xám", "Xanh", "Đỏ"] },
	{ kind: "attributes", slug: "dung-luong", name: "Dung lượng", values: ["64GB", "128GB", "256GB", "512GB", "1TB", "2TB"] },
	{ kind: "attributes", slug: "ram", name: "RAM", values: ["4GB", "8GB", "16GB", "32GB", "64GB"] },
	{ kind: "attributes", slug: "kich-thuoc-man-hinh", name: "Kích thước màn hình", values: ["13 inch", "14 inch", "15.6 inch", "16 inch", "24 inch", "27 inch"] },
	{ kind: "attributes", slug: "tinh-trang", name: "Tình trạng", values: ["Mới", "Đã qua sử dụng", "Tân trang"] },
	{ kind: "attributes", slug: "bao-hanh", name: "Bảo hành", values: ["6 tháng", "12 tháng", "24 tháng", "36 tháng"] },
	// Merchandising collections / labels (empty until products join).
	{ kind: "collections", slug: "noi-bat", name: "Nổi bật" },
	{ kind: "collections", slug: "moi-ve", name: "Mới về" },
	{ kind: "collections", slug: "ban-chay", name: "Bán chạy" },
	{ kind: "labels", slug: "giam-gia", name: "Giảm giá", color: "#d92d20" },
	{ kind: "labels", slug: "con-hang", name: "Còn hàng", color: "#067647" },
	{ kind: "labels", slug: "hang-moi", name: "Hàng mới", color: "#175cd3" },
]

/** The six canonical MER Tech category slugs the storefront links to. */
export const MER_TECH_CATEGORY_SLUGS = [
	"linh-kien",
	"laptop",
	"pc-may-ban",
	"dien-thoai",
	"may-tinh-bang",
	"phu-kien",
] as const

/**
 * Deterministic taxonomy id (name-based UUID layout, same scheme as the
 * first-run bootstrap): bootstrap/migration re-runs and cross-module
 * projections (product-seo) always agree on the id for a
 * tenant+kind+slug, so idempotency does not depend on snapshot state.
 */
export function taxonomyItemId(
	tenantId: string,
	kind: ProductTaxonomyKind,
	slug: string,
): string {
	const hash = createHash("sha256")
		.update(`mer:catalog-taxonomy:${tenantId.trim().toLowerCase()}:${kind}:${slug}`)
		.digest("hex")
	const variant = ((parseInt(hash.charAt(16), 16) & 0x3) | 0x8).toString(16)
	return [
		hash.slice(0, 8),
		hash.slice(8, 12),
		`5${hash.slice(13, 16)}`,
		`${variant}${hash.slice(17, 20)}`,
		hash.slice(20, 32),
	].join("-")
}

const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuidRef(value: string): boolean {
	return UUID_PATTERN.test(value.trim())
}

/** Display name for an auto-registered slug ("dien-thoai-gap" -> "Dien thoai gap"). */
export function titleizeSlug(slug: string): string {
	const words = slug.split("-").filter(Boolean)
	if (words.length === 0) return slug
	return words
		.map((word, index) =>
			index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word,
		)
		.join(" ")
}

/**
 * Parent inference for legacy/seed category slugs so auto-registered
 * categories land in the tree instead of floating as roots:
 * "dien-thoai-iphone" -> "dien-thoai", "laptop-gaming-x" -> "laptop".
 * Longest bootstrap slug that prefixes the slug wins.
 */
export function inferCategoryParentSlug(slug: string): string | undefined {
	let best: string | undefined
	for (const entry of CATALOG_BOOTSTRAP_TAXONOMY) {
		if (entry.kind !== "categories" || entry.slug === slug) continue
		if (
			slug.startsWith(`${entry.slug}-`) &&
			(best === undefined || entry.slug.length > best.length)
		) {
			best = entry.slug
		}
	}
	return best
}

export function bootstrapPillarOf(
	slug: string,
): "tech" | "market" | "platform" | undefined {
	const entry = CATALOG_BOOTSTRAP_TAXONOMY.find(
		(row) => row.kind === "categories" && row.slug === slug,
	)
	if (entry?.pillar) return entry.pillar
	const parent = inferCategoryParentSlug(slug)
	return parent ? bootstrapPillarOf(parent) : undefined
}
