export interface Product {
	id: string
	sku: string
	name: string
}
export function normalizeSku(value: string): string {
	const sku = value.trim().toUpperCase()
	if (!/^[A-Z0-9_-]{1,64}$/.test(sku)) throw new RangeError("Invalid SKU")
	return sku
}

/** Lifecycle status of a catalog product: deletion is a soft close (ARCH-18). */
export type ProductStatus = "active" | "closed"

/**
 * GAP-13: used goods are their own business line. A record is `new`
 * unless it explicitly says `used`; a used record may carry a grading
 * (the same A–D scale trade-in valuations use in GAP-03) and its own,
 * usually shorter, warranty in months.
 */
export type ProductCondition = "new" | "used"

export type UsedGrade = "A" | "B" | "C" | "D"

/**
 * GAP-16 / GAP-18 product kinds. `standard` is the default (absent =
 * standard, so pre-GAP-16 records are unchanged). A
 * `configurable-build` product is sold as a customer-composed build
 * (e.g. a PC): its price is the sum of the chosen components plus the
 * assembly fee in its BuildSpec. A `digital-service` product is a
 * non-physical service good (sim / scratch card / top-up): it carries
 * no warehouse stock movement at the till.
 */
export type ProductType =
	"standard" | "configurable-build" | "digital-service" | "combo"

export const PRODUCT_TYPES: ProductType[] = [
	"standard",
	"configurable-build",
	"digital-service",
	"combo",
]

/**
 * GAP-16: one component slot of a configurable build (e.g. "cpu").
 * The customer picks exactly one component SKU per required slot;
 * `componentSkus` is the allow-list of catalog SKUs (variant SKUs —
 * variants carry the price) that may fill the slot.
 */
export interface BuildSlot {
	key: string
	label: string
	required: boolean
	componentSkus: string[]
}

/**
 * GAP-16: a data-driven compatibility rule over the attributes of
 * the chosen components. Rules are evaluated by validateBuild in
 * domain/build-config.ts; a violated rule is reported by its id and
 * kind, never as a bare boolean.
 *
 * - attribute-match: the components in slotA and slotB must carry the
 *   same value of `attribute` (e.g. cpu.socket == mainboard.socket).
 * - attribute-includes: the component in slotA carries `attribute`
 *   as a comma-separated list that must contain the value of
 *   `attribute` on the component in slotB (e.g. case.supportedFormFactors
 *   must include mainboard.formFactor).
 * - power-budget: the sum of the `drawAttribute` values over every
 *   selected component must not exceed the `capacityAttribute` value
 *   of the component in `psuSlot` minus `reserveWatts` (e.g. total
 *   TDP vs PSU wattage).
 */
export type BuildCompatibilityRule =
	| {
			id: string
			kind: "attribute-match"
			slotA: string
			slotB: string
			attribute: string
	  }
	| {
			id: string
			kind: "attribute-includes"
			slotA: string
			slotB: string
			attribute: string
	  }
	| {
			id: string
			kind: "power-budget"
			psuSlot: string
			capacityAttribute: string
			drawAttribute: string
			reserveWatts: number
	  }

/** GAP-16: the build definition carried by a configurable-build product. */
export interface BuildSpec {
	/** Assembly fee in integer VND (may be 0 — free assembly). */
	assemblyFee: number
	slots: BuildSlot[]
	rules: BuildCompatibilityRule[]
}

/**
 * PIM-02: one component of a fixed combo product — a sellable SKU
 * (product or variant SKU; the tenant SKU namespace is shared) and
 * how many units of it one combo consumes.
 */
export interface ComboComponent {
	sku: string
	quantity: number
}

/**
 * PIM-02: the fixed bundle definition carried by a `combo` product.
 * Unlike a GAP-16 build, the composition is not customer-chosen: the
 * components, their quantities and the combo's own price are fixed
 * by the merchant. `version` starts at 1 and increments on every
 * composition/price change, so an order line's component snapshot can
 * be traced back to the definition it was sold under. The effective
 * window is optional; outside it the combo is not sellable as a combo.
 */
export interface ComboSpec {
	components: ComboComponent[]
	/** The combo's own selling price in integer VND. */
	price: number
	effectiveFrom?: number
	effectiveTo?: number
	version: number
}

/**
 * PIM-01: one non-base unit of measure of a product. `factor` says
 * how many base units one of this unit contains (a "box of 12" has
 * factor 12 when the base unit is the piece). Stock is always kept
 * in base units; conversions only translate quantities at the edges
 * (display, goods issue/receipt in trade units).
 */
export interface UnitConversion {
	unit: string
	factor: number
}

export const PRODUCT_CONDITIONS: ProductCondition[] = ["new", "used"]

export const USED_GRADES: UsedGrade[] = ["A", "B", "C", "D"]

export type ProductPublicVisibilityReason =
	| "closed"
	| "not-published"
	| "seed-demo"
	| "non-tech-category"
	| "no-sellable-variant"

/**
 * Computed MER Tech public visibility for admin reads (never stored):
 * explicit publishStatus alone does not mean public — seed/demo rows
 * and non-Tech categories stay off the public site, and the editor
 * must say so instead of showing a live permalink that 404s.
 */
export interface ProductPublicVisibility {
	eligible: boolean
	reasons: ProductPublicVisibilityReason[]
	/** Public path, present only when eligible. */
	publicPath?: string
}

/** Full catalog record as stored per tenant (ARCH-18 CRUD surface). */
export interface ProductRecord {
	id: string
	tenantId: string
	sku: string
	name: string
	status: ProductStatus
	/**
	 * GAP-01 master-data extension (all optional — records created before
	 * GAP-01 simply omit them, so the legacy SKU + name behaviour is
	 * unchanged): brand and category references plus structured attribute
	 * values keyed by attribute-set key (e.g. { screenSize: "6.1\"" }).
	 */
	brandId?: string
	brandName?: string
	categoryId?: string
	attributeValues?: Record<string, string>
	/**
	 * GAP-13 condition extension (optional, defaults to "new" when
	 * absent — GAP-13): condition, used-goods grading and the record's
	 * own warranty length in months.
	 */
	condition?: ProductCondition
	grading?: UsedGrade
	warrantyMonths?: number
	/**
	 * GAP-16/18 kind extension (optional, defaults to "standard" when
	 * absent): the product kind and, for configurable-build products,
	 * the build definition (slots + compatibility rules + fee).
	 */
	productType?: ProductType
	buildSpec?: BuildSpec
	/**
	 * PIM-01 master-data completion (all optional — records created
	 * before PIM-01 completion simply omit them): the scannable
	 * barcode of the record, kept in step with the INV-BARCODE-01
	 * registry (that registry is the assignment authority; this field
	 * is the master record's copy of the same code), the base unit of
	 * measure stock is kept in, and the product's other units with
	 * their conversion factors into the base unit.
	 */
	barcode?: string
	baseUnit?: string
	unitConversions?: UnitConversion[]
	/** PIM-02: the fixed bundle definition of a `combo` product. */
	comboSpec?: ComboSpec
	/**
	 * STOREFRONT-01 (Botble-style product editor): the permalink slug,
	 * unique per tenant when present, and the storefront presentation
	 * profile (description/content, images, merchandising links, FAQs,
	 * SEO). Both optional — pre-STOREFRONT-01 records omit them and the
	 * master-data behaviour is unchanged.
	 */
	slug?: string
	storefront?: ProductStorefront
	/** Computed on admin reads; absent on stored/public records. */
	publicVisibility?: ProductPublicVisibility
	createdAt?: number
	updatedAt?: number
}

/**
 * GAP-01: a priced variant of a product. Each variant carries its own
 * tenant-unique SKU, its attribute combination (e.g. storage + color)
 * and its own prices — retail catalogues price the variant, not the
 * base product. Prices are integer VND.
 */
export interface ProductVariant {
	id: string
	tenantId: string
	productId: string
	sku: string
	attributes: Record<string, string>
	price: number
	compareAtPrice?: number
	status: ProductStatus
	/** GAP-13: same condition extension as the product record. */
	condition?: ProductCondition
	grading?: UsedGrade
	warrantyMonths?: number
	/** PIM-01: the variant's own scannable barcode (see ProductRecord). */
	barcode?: string
	/**
	 * STOREFRONT-01: the variant's own image (shown when the shopper
	 * picks this variation), shipping weight in grams, and whether it
	 * is the default variation preselected on the product page.
	 */
	image?: string
	weightGrams?: number
	isDefault?: boolean
	createdAt?: number
	updatedAt?: number
}

// ── GAP-15: faceted search (Phase-2 Batch 9) ────────────────────────

/**
 * Stock lookup port for faceted search: the catalog never reads the
 * inventory store directly (master data is referenced, not copied);
 * the composition root wires this to catalog-inventory's balances.
 * Returns the total available quantity of a SKU across warehouses,
 * or undefined when the SKU has no balance record at all.
 */
export interface FacetStockLookup {
	availableQuantity(
		tenantId: string,
		sku: string,
	): Promise<number | undefined>
	/**
	 * Batch form (CATALOG-FIX-2012): one inventory pass for many SKUs.
	 * Public catalog / faceted search use this when wired so a page of
	 * products never costs one balance query per variant (the N+1 that
	 * pushed the public catalog past the storefront timeout). Missing
	 * keys mean "no balance record" (unknown), never zero.
	 */
	availableQuantities?(
		tenantId: string,
		skus: readonly string[],
	): Promise<Map<string, number>>
}

export type FacetSort = "price-asc" | "price-desc" | "name-asc" | "name-desc"

export const FACET_SORTS: FacetSort[] = [
	"price-asc",
	"price-desc",
	"name-asc",
	"name-desc",
]

/**
 * GAP-15 query: every filter is optional; attribute filters map an
 * attribute key (product attributeValues merged with variant
 * attributes) to the set of accepted values (OR inside one key, AND
 * across keys — the standard faceted-search semantics).
 */
export interface FacetedSearchQuery {
	/** Free-text match against product name or SKU (case-insensitive). */
	q?: string
	categoryIds?: string[]
	/** Brand match on brandId or brandName. */
	brands?: string[]
	attributes?: Record<string, string[]>
	priceMin?: number
	priceMax?: number
	condition?: ProductCondition
	/** Only items with a known available quantity > 0. */
	inStock?: boolean
	sort?: FacetSort
	page?: unknown
	pageSize?: unknown
}

/** One sellable storefront item: a priced variant with its product's master data. */
export interface FacetedSearchItem {
	productId: string
	variantId: string
	sku: string
	name: string
	brandId?: string
	brandName?: string
	categoryId?: string
	price: number
	compareAtPrice?: number
	condition: ProductCondition
	grading?: UsedGrade
	/** Product attributes merged with variant attributes (variant wins). */
	attributes: Record<string, string>
	/** Available quantity when a stock lookup is wired; null when unknown. */
	availableQuantity: number | null
}

export interface FacetValueCount {
	value: string
	count: number
}

/**
 * Counts for one facet dimension, computed over the items matching
 * every OTHER dimension's filters (the standard behaviour that keeps
 * the currently selected dimension fully visible).
 */
export interface FacetGroup {
	key: string
	values: FacetValueCount[]
}

export interface FacetedSearchResult {
	items: FacetedSearchItem[]
	total: number
	page: number
	pageSize: number
	facets: FacetGroup[]
}

// ── PIM-01 completion: SKU generation, barcode registry, SKU lock ──

/**
 * PIM-01: the tenant's automatic-SKU rule. A rule scoped to a
 * category wins over the tenant-wide rule; without any rule the
 * generator derives a prefix from the category (or "SP" for
 * products, "SKU" as the last resort). The sequence is per
 * (tenant, prefix) and always skips values already taken in the
 * shared product/variant SKU namespace, so generated SKUs are unique
 * by construction — and a caller-supplied SKU stays allowed.
 */
export interface SkuGenerationRule {
	/** Server-assigned identity (admin list key). */
	id?: string
	tenantId?: string
	createdAt?: number
	updatedAt?: number
	/** Uppercase prefix, e.g. "DT" for phones. */
	prefix: string
	/** Zero-padded width of the numeric sequence (default 6). */
	sequenceWidth?: number
	/** Separator between prefix and sequence (default ""). */
	separator?: string
	/** Catalog category this rule is scoped to; absent = tenant-wide. */
	categoryId?: string
}

/**
 * PIM-01: the barcode registry port. The INV-BARCODE-01 registry in
 * catalog-inventory is the one assignment authority for scannable
 * codes; the catalog never mints its own. The composition root
 * (catalog-inventory's module, which already wires the GAP-15 stock
 * lookup in this direction) satisfies this port over
 * BarcodeLabelService. `registerCode` throws BARCODE_TAKEN when the
 * code already belongs to another SKU.
 */
export interface BarcodeRegistryPort {
	/** The SKU's existing code, or a freshly assigned one. */
	ensureCode(tenantId: string, sku: string): string
	/** Records a merchant-supplied code for a SKU. */
	registerCode(tenantId: string, sku: string, code: string): void
	/**
	 * Mints a replacement when the registry's code is already carried
	 * by another catalog record (registry/catalog divergence after a
	 * partial seed or restore). Optional for narrow test doubles.
	 */
	replaceCode?(tenantId: string, sku: string, rejectedCode: string): string
	/** The SKU a code belongs to, when assigned. */
	ownerOf(tenantId: string, code: string): string | undefined
}

/**
 * PIM-01: has this SKU already transacted? A SKU that appears on
 * stock movements (every receipt, sale, return and transfer writes
 * one) is part of the tenant's history; renaming it would orphan
 * that history, so the catalog refuses the rename with
 * SKU_LOCKED_BY_TRANSACTIONS. Wired by catalog-inventory's module
 * over its movement ledger, like the other composition ports.
 */
export interface SkuTransactionLookup {
	hasTransactions(tenantId: string, sku: string): Promise<boolean>
}

// ── PIM-02: combo availability ──────────────────────────────────────

/** One component's contribution to a combo availability computation. */
export interface ComboComponentAvailability {
	sku: string
	/** Units of this component one combo consumes. */
	quantity: number
	/** Available stock across warehouses; null when no lookup is wired. */
	available: number | null
	/** Whole combos this component alone could supply; null likewise. */
	combos: number | null
}

export interface ComboAvailability {
	productId: string
	sku: string
	/** The combo definition version the computation ran against. */
	version: number
	/** The combo's own selling price (integer VND). */
	price: number
	/** True when now falls inside the spec's effective window. */
	active: boolean
	components: ComboComponentAvailability[]
	/**
	 * How many whole combos can still be sold: the minimum over the
	 * components (the limiting components are the ones attaining it).
	 * Null when no stock lookup is wired — availability is then
	 * unknown, never invented.
	 */
	combosAvailable: number | null
	/** SKUs of the components that limit the combo count. */
	limitingSkus: string[]
}

// ── STOREFRONT-01: Botble-style product presentation ─────────────────

/**
 * Editorial visibility of the storefront page, independent of the
 * master-data lifecycle (`status` active/closed): a product can be an
 * active catalog record while its page is still a draft. Absent =
 * NOT published on every public surface (fail-closed since the
 * 2026-12-21 seed leak: seed rows carry no storefront profile and
 * must never become public listings by default). Publishing is an
 * explicit admin action; editor saves always write it explicitly.
 */
export type ProductPublishStatus = "published" | "draft" | "pending"

export const PRODUCT_PUBLISH_STATUSES: ProductPublishStatus[] = [
	"published",
	"draft",
	"pending",
]

/** One FAQ entry rendered on the product page + FAQPage schema. */
export interface ProductFaq {
	question: string
	answer: string
}

/** Per-product SEO override; empty fields fall back to name/description. */
export interface ProductSeo {
	title?: string
	description?: string
	/** Social/OG image URL. */
	image?: string
	/** false = noindex; absent/true = indexable. */
	index?: boolean
}

/**
 * One variation attribute definition of a product (e.g. "Màu sắc" with
 * values ["Đen", "Trắng"]). Generating variations materialises the
 * cartesian product into priced ProductVariant rows whose `attributes`
 * carry the same names/values; the definition itself is kept here so
 * the editor can re-open with the same attribute sets.
 */
export interface VariationAttribute {
	name: string
	values: string[]
}

/**
 * The storefront presentation profile of a product — everything the
 * Botble-style editor edits beyond master data. Category/tag ids
 * reference the product-seo category/tag stores; collection/label/tax
 * and global-option ids reference the catalog taxonomy/option lists;
 * related/up-sell/cross-sell ids reference other catalog products of
 * the same tenant (validated on save).
 */
export interface ProductStorefront {
	publishStatus?: ProductPublishStatus
	/** Short description (rich text HTML) shown near the price. */
	description?: string
	/** Long product content (rich text HTML). */
	content?: string
	isFeatured?: boolean
	/** Epoch ms until which the product carries the "New" badge. */
	isNewUntil?: number
	/** Multi-category assignment; categoryId stays the primary one. */
	categoryIds?: string[]
	collectionIds?: string[]
	labelIds?: string[]
	tagIds?: string[]
	taxIds?: string[]
	/** Assigned global product options (see GlobalProductOption). */
	optionIds?: string[]
	featuredImage?: string
	galleryImages?: string[]
	relatedProductIds?: string[]
	upSellProductIds?: string[]
	crossSellProductIds?: string[]
	faqs?: ProductFaq[]
	seo?: ProductSeo
	variationAttributes?: VariationAttribute[]
}

/** Permalink slug shape shared by products, blog posts and taxonomies. */
export const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Derives a permalink slug from a display name: strips Vietnamese
 * diacritics (đ/Đ → d), lowercases, and collapses every run of
 * non-alphanumerics into one dash. Returns "" when nothing slug-able
 * remains (the caller then falls back to the SKU).
 */
export function slugifyProductName(name: string): string {
	return name
		.replace(/[đĐ]/g, "d")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 200)
		.replace(/-+$/g, "")
}

// ── STOREFRONT-01: global product options ───────────────────────────

export type GlobalOptionType =
	"dropdown" | "radio" | "checkbox" | "text" | "textarea"

export const GLOBAL_OPTION_TYPES: GlobalOptionType[] = [
	"dropdown",
	"radio",
	"checkbox",
	"text",
	"textarea",
]

/** One selectable value of a global option; priceDelta is integer VND. */
export interface GlobalOptionValue {
	label: string
	priceDelta: number
}

/**
 * A store-wide product option (Botble "Product options"): defined once
 * in the catalog, assigned to many products via storefront.optionIds.
 * Choice types carry values with price adjustments; text types take
 * free shopper input and carry no values.
 */
export interface GlobalProductOption {
	id: string
	tenantId: string
	name: string
	optionType: GlobalOptionType
	required: boolean
	values: GlobalOptionValue[]
	createdAt: number
	updatedAt: number
}

// ── STOREFRONT-01: collections, labels, taxes ───────────────────────

/**
 * CATALOG-FIX-2012: the catalog taxonomy registry is the ONE source of
 * truth for every product classification — categories (parent/child
 * tree), brands (canonical slug), tags and attribute definitions live
 * here next to collections/labels/taxes, instead of category/tag rows
 * in product-seo plus free-text brand/category strings on the product
 * (the split that left the owner catalog empty and unfilterable).
 * product-seo keeps a synced projection of categories/tags for its
 * SEO pages; it never originates them any more.
 */
export type ProductTaxonomyKind =
	| "categories"
	| "brands"
	| "tags"
	| "attributes"
	| "collections"
	| "labels"
	| "taxes"

export const PRODUCT_TAXONOMY_KINDS: ProductTaxonomyKind[] = [
	"categories",
	"brands",
	"tags",
	"attributes",
	"collections",
	"labels",
	"taxes",
]

/**
 * One entry of a merchandising taxonomy list. Taxes carry a rate
 * (percent, e.g. 10 for VAT 10%); collections/labels may carry a
 * badge colour (hex) used by the storefront.
 */
export interface ProductTaxonomyItem {
	id: string
	tenantId: string
	kind: ProductTaxonomyKind
	name: string
	/** Canonical slug, unique per tenant + kind. Products reference it. */
	slug: string
	description?: string
	/** Categories only: parent category id (tree); absent = root. */
	parentId?: string
	/** Categories only: parent slug denormalised for links/breadcrumbs. */
	parentSlug?: string
	/** Business line the entry belongs to: tech | market | platform. */
	pillar?: string
	/** Display order inside the parent / kind (ascending). */
	sortOrder?: number
	/** SEO override for the taxonomy landing page. */
	seoTitle?: string
	seoDescription?: string
	/** Cover/badge image URL. */
	image?: string
	/** Attributes only: known values (editor suggestions). */
	values?: string[]
	/** Taxes only: percent rate 0–100. */
	rate?: number
	/** Labels/collections only: #rrggbb badge colour. */
	color?: string
	/** Computed on list: products assigned (incl. descendants for categories). */
	productCount?: number
	createdAt: number
	updatedAt: number
}

// ── STOREFRONT-01: product reviews ──────────────────────────────────

export type ProductReviewStatus = "pending" | "approved" | "hidden"

export const PRODUCT_REVIEW_STATUSES: ProductReviewStatus[] = [
	"pending",
	"approved",
	"hidden",
]

/**
 * A shopper review of a product. Reviews enter through the API
 * (storefront submission, defaulting to "pending") and are moderated
 * in the admin: approve, hide, reply, delete. Only approved reviews
 * count toward the rating summary.
 */
export interface ProductReview {
	id: string
	tenantId: string
	productId: string
	authorName: string
	authorEmail?: string
	/** 1–5 stars. */
	rating: number
	title?: string
	content: string
	status: ProductReviewStatus
	/**
	 * Verified-purchase badge. Server-decided only: set exclusively
	 * when the review traces to a delivered order containing this
	 * product (order code + checkout phone verified by the public
	 * Tech facade). A client claim never sets it. Absent = unverified.
	 */
	verifiedPurchase?: boolean
	/** Internal order id backing a verified review; never public. */
	orderId?: string
	/** Human order code backing a verified review; never public. */
	orderCode?: string
	/** SHA-256 of the client idempotency key (CONT-BE-2112); never public. */
	idempotencyKeyHash?: string
	idempotencyFingerprint?: string
	/** Merchant reply shown under the review. */
	reply?: string
	repliedAt?: number
	createdAt: number
	updatedAt: number
}

export interface ProductRatingSummary {
	productId: string
	approvedCount: number
	pendingCount: number
	/** Mean of approved ratings, one decimal; null when none approved. */
	average: number | null
}

// ── P0-3MANG: public catalog read model (MER Tech storefront) ───────

/**
 * Public catalog query. All filters optional; search/category/brand
 * matching is accent-insensitive (MER search standard). Prices are
 * integer VND from active variants; products without an active
 * variant carry priceVnd null and never match a price bound.
 */
export interface PublicCatalogQuery {
	q?: string
	/** Matches categoryId or any storefront.categoryIds entry. */
	category?: string
	brand?: string
	condition?: string
	priceMin?: unknown
	priceMax?: unknown
	inStock?: boolean
	sort?: string
	page?: unknown
	pageSize?: unknown
}

export const PUBLIC_CATALOG_SORTS = [
	"newest",
	"price-asc",
	"price-desc",
	"name-asc",
	"name-desc",
] as const

export type PublicCatalogSort = (typeof PUBLIC_CATALOG_SORTS)[number]

export interface PublicCatalogVariant {
	id: string
	sku: string
	attributes: Record<string, string>
	priceVnd: number
	compareAtPriceVnd: number | null
	condition: ProductCondition
	grading?: UsedGrade
	warrantyMonths?: number
	image?: string
	isDefault: boolean
	/** Known available quantity; null when inventory has no record. */
	availableQuantity: number | null
}

export interface PublicCatalogProduct {
	id: string
	slug: string
	sku: string
	name: string
	brandId?: string
	brandName?: string
	/** Canonical brand slug (registry), when the brand is registered. */
	brandSlug?: string
	categoryId?: string
	categoryIds: string[]
	/** Canonical category slugs (registry) — the public filter keys. */
	categorySlugs: string[]
	/** Primary category slug + display name for cards/breadcrumbs. */
	categorySlug?: string
	categoryName?: string
	condition: ProductCondition
	grading?: UsedGrade
	warrantyMonths?: number
	productType: ProductType
	/** Short storefront description (sanitised rich text), when published. */
	description?: string
	/** Long storefront content (sanitised rich text), when published. */
	content?: string
	featuredImage?: string
	galleryImages: string[]
	tags: string[]
	/** Tag display names resolved from the registry. */
	tagNames: string[]
	isFeatured: boolean
	collectionSlugs: string[]
	labelSlugs: string[]
	/** Merchandising links resolved to public slugs (same tenant only). */
	relatedSlugs: string[]
	upSellSlugs: string[]
	crossSellSlugs: string[]
	/** Approved-review summary from the one catalog review store. */
	rating: { average: number | null; count: number }
	attributes: Record<string, string>
	/** Lowest active-variant price; null when no active variant is priced. */
	priceVnd: number | null
	compareAtPriceVnd: number | null
	/**
	 * Sum of known variant quantities when every active variant has an
	 * inventory record; null when availability is unknown (never
	 * invented).
	 */
	availableQuantity: number | null
	stockStatus: "in-stock" | "out-of-stock" | "unknown"
	variants: PublicCatalogVariant[]
	seo?: ProductSeo
	faqs: ProductFaq[]
	createdAt?: number
	updatedAt?: number
}
