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
