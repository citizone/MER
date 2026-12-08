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
export type ProductType = "standard" | "configurable-build" | "digital-service"

export const PRODUCT_TYPES: ProductType[] = [
	"standard",
	"configurable-build",
	"digital-service",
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

export const PRODUCT_CONDITIONS: ProductCondition[] = ["new", "used"]

export const USED_GRADES: UsedGrade[] = ["A", "B", "C", "D"]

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
