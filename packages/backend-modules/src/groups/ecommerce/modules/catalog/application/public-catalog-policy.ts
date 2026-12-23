import type {
	ProductRecord,
	ProductTaxonomyItem,
	ProductVariant,
} from "../domain/product"
import { CATALOG_BOOTSTRAP_TAXONOMY } from "./catalog-taxonomy"

/**
 * Public-catalog gate (2026-12-21 incident: /mer-tech showed 428
 * seeded products — grocery/fashion/F&B demo rows with fake prices,
 * stock and a raw `costPrice`/`stockState` in variant attributes).
 *
 * Root causes this policy closes, fail-closed:
 *  - a product with NO explicit storefront publishStatus was treated
 *    as published, so every seed row (created without a storefront
 *    profile) became a public listing;
 *  - the public catalog had no category restriction, so non-Tech
 *    industries rendered under MER Tech and in the sitemap;
 *  - variant/product attributes were copied verbatim into the
 *    public view, leaking internal cost/stock/seed fields.
 *
 * A product is public on MER Tech only when ALL hold:
 *  active + explicitly published + belongs to the MER Tech category
 *  tree + not seed/demo-flagged + at least one active, priced,
 *  non-expired variant. Admin reads are untouched: demo/seed data
 *  stays fully visible in its own organisation's admin.
 */

/** Bootstrap MER Tech category slugs (root + six + children). */
export const MER_TECH_BOOTSTRAP_CATEGORY_SLUGS: ReadonlySet<string> =
	new Set(
		CATALOG_BOOTSTRAP_TAXONOMY.filter(
			(entry) => entry.kind === "categories" && entry.pillar === "tech",
		).map((entry) => entry.slug),
	)

const CORE_SEED_SKU_PREFIXES = [
	"DT","DI","PK","LT","MH","PC","TV","TL","MG","DH","GD","NC","AT","DH2",
	"TP","BK","DL","DU","SU","CS","MB","TT","TH","SK","VP","TC","MP","MK",
	"NT","NN","FB","FD","BDS","DV","SC","XE","XD","TTN","RDT","RLT","RTB",
	"RPK","RGD",
] as const
// Core demo generator SKUs (MER-MB-0380 etc.) are seed rows even though
// older seed data did not stamp attributes. Exact generator namespace
// only: MER-<known prefix>-<4 digits> (+ optional variant suffix).
const SEED_SKU_PATTERN = new RegExp(
	`^(MER-DEMO-|SEED-|MER-REAL-|MER-(?:${CORE_SEED_SKU_PREFIXES.join("|")})-\\d{4}(?:-[A-Z0-9]+)?$)`,
	"i",
)

function normalizedKey(key: string): string {
	return key.toLowerCase().replace(/[^a-z0-9]/g, "")
}

function truthyFlag(value: string | undefined): boolean {
	if (value === undefined) return false
	return ["true", "1", "yes"].includes(value.trim().toLowerCase())
}

/**
 * Attribute keys that must never reach a public surface, whatever
 * record carries them: cost/margin, raw stock state, warehouse/bin
 * placement, supplier terms, seed provenance and demo markers.
 * Matching is on the alphanumeric-folded key so `costPrice`,
 * `cost_price` and `Cost Price` are all caught.
 */
const INTERNAL_ATTRIBUTE_KEYS: ReadonlySet<string> = new Set([
	"cost",
	"costprice",
	"unitcost",
	"purchaseprice",
	"buyprice",
	"margin",
	"marginpct",
	"profit",
	"stockstate",
	"stockstatus",
	"inventorystate",
	"warehouse",
	"warehousecode",
	"bin",
	"bincode",
	"zone",
	"zonecode",
	"supplier",
	"supplierid",
	"suppliername",
	"demo",
	"isdemo",
	"seed",
	"isseed",
	"industry",
	"industryname",
	"internal",
	"internalnote",
	"adminnote",
])

export function isInternalAttributeKey(key: string): boolean {
	const folded = normalizedKey(key)
	if (INTERNAL_ATTRIBUTE_KEYS.has(folded)) return true
	// Seed provenance stamps: seedSource, seedPriceBasis, ...
	if (folded.startsWith("seed")) return true
	if (folded.startsWith("internal")) return true
	return false
}

/** Public copy of an attribute map: internal keys removed. */
export function sanitizePublicAttributes(
	attributes: Record<string, string> | undefined,
	extraDrop: readonly string[] = [],
): Record<string, string> {
	const drop = new Set(extraDrop.map(normalizedKey))
	const result: Record<string, string> = {}
	for (const [key, value] of Object.entries(attributes ?? {})) {
		if (isInternalAttributeKey(key) || drop.has(normalizedKey(key))) {
			continue
		}
		result[key] = value
	}
	return result
}

/** Seed/demo markers on the product record itself. */
export function isSeedOrDemoProduct(product: ProductRecord): boolean {
	if (SEED_SKU_PATTERN.test(product.sku.trim())) return true
	const name = product.name.trim()
	if (/^\[demo\]/i.test(name) || /\(seed\)\s*$/i.test(name)) return true
	const attributes = product.attributeValues ?? {}
	for (const [key, value] of Object.entries(attributes)) {
		const folded = normalizedKey(key)
		if (
			(folded === "demo" || folded === "isdemo" || folded === "seed" ||
				folded === "isseed") &&
			truthyFlag(value)
		) {
			return true
		}
		// Real-catalog seed provenance (seedSource/seedPriceBasis/...).
		if (folded.startsWith("seed")) return true
		if (
			folded === "tags" &&
			value
				.split(",")
				.some((tag) => tag.trim().toLowerCase() === "demo-nganh-hang")
		) {
			return true
		}
	}
	const tagIds = product.storefront?.tagIds ?? []
	if (
		tagIds.some((tag) =>
			["demo-nganh-hang", "demo", "seed"].includes(tag.trim().toLowerCase()),
		)
	) {
		return true
	}
	const copy = `${product.storefront?.description ?? ""} ${product.storefront?.content ?? ""}`
	if (/dữ liệu demo|du lieu demo/i.test(copy)) return true
	return false
}

export function isSeedOrDemoVariant(variant: ProductVariant): boolean {
	if (SEED_SKU_PATTERN.test(variant.sku.trim())) return true
	return truthyFlag(variant.attributes?.demo) ||
		truthyFlag(variant.attributes?.isDemo) ||
		truthyFlag(variant.attributes?.seed)
}

/** Raw internal stock states that must never be sold publicly. */
export function isExpiredOrDamagedVariant(
	variant: ProductVariant,
): boolean {
	const state = (variant.attributes?.stockState ?? "")
		.trim()
		.toLowerCase()
	return state === "expired" || state === "damaged"
}

/** A variant a customer may actually buy: active, priced, sellable. */
export function isPublicVariant(variant: ProductVariant): boolean {
	return (
		variant.status === "active" &&
		Number.isFinite(variant.price) &&
		variant.price > 0 &&
		!isSeedOrDemoVariant(variant) &&
		!isExpiredOrDamagedVariant(variant)
	)
}

/**
 * Explicit-publish gate shared by every public surface (MER Tech
 * catalog, product-seo projection, public checkout): absent
 * publishStatus means NOT published. Seed rows never carry an
 * explicit publish, so they can never leak by default again.
 */
export function isExplicitlyPublished(product: ProductRecord): boolean {
	return (
		product.status === "active" &&
		product.storefront?.publishStatus === "published" &&
		!isSeedOrDemoProduct(product)
	)
}

/**
 * Does this taxonomy category belong to the MER Tech tree? Walks the
 * ancestor chain: a category qualifies when it (or an ancestor) is a
 * bootstrap Tech slug, carries pillar "tech", or sits under the
 * "mer-tech" root — so admin-created Tech subcategories qualify,
 * while auto-registered seed industries (grocery, fashion, F&B...)
 * and Market/Platform roots never do.
 */
export function isMerTechCategory(
	category: ProductTaxonomyItem | undefined,
	bySlug: ReadonlyMap<string, ProductTaxonomyItem>,
): boolean {
	let current = category
	const seen = new Set<string>()
	while (current && !seen.has(current.slug)) {
		seen.add(current.slug)
		if (current.slug === "mer-tech") return true
		if (MER_TECH_BOOTSTRAP_CATEGORY_SLUGS.has(current.slug)) return true
		if (current.pillar === "tech") return true
		if (current.pillar === "market" || current.pillar === "platform") {
			return false
		}
		current = current.parentSlug
			? bySlug.get(current.parentSlug)
			: undefined
	}
	return false
}

/**
 * Product-level MER Tech eligibility (variant check is separate so
 * list/sitemap can filter before loading variants): explicitly
 * published, not seed/demo, at least one MER Tech category and no
 * category from another pillar (Market/Platform).
 */
export function isMerTechPublicProduct(
	product: ProductRecord,
	resolveCategory: (ref: string) => ProductTaxonomyItem | undefined,
	bySlug: ReadonlyMap<string, ProductTaxonomyItem>,
): boolean {
	if (!isExplicitlyPublished(product)) return false
	const refs = [
		...(product.categoryId ? [product.categoryId] : []),
		...(product.storefront?.categoryIds ?? []),
	]
	if (refs.length === 0) return false
	let hasTech = false
	for (const ref of refs) {
		const category = resolveCategory(ref)
		if (!category) {
			// Unresolvable legacy ref: only a known Tech slug counts.
			if (MER_TECH_BOOTSTRAP_CATEGORY_SLUGS.has(ref.trim().toLowerCase())) {
				hasTech = true
			}
			continue
		}
		if (isMerTechCategory(category, bySlug)) {
			hasTech = true
		} else if (
			category.pillar === "market" ||
			category.pillar === "platform"
		) {
			return false
		}
	}
	return hasTech
}
