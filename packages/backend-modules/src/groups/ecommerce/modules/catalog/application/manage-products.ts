import { createHash, randomUUID } from "node:crypto"
import {
	ApiError,
	assertNonEmptyString,
	paginate,
	parsePageQuery,
	matchesSearch,
	normalizeSearchText,
	createStructuredLogger,
	toCsv,
} from "@mer/backend-platform"
import type { AuditStore, PaginatedResult } from "@mer/backend-platform"
import {
	FACET_SORTS,
	PUBLIC_CATALOG_SORTS,
	PRODUCT_CONDITIONS,
	PRODUCT_REVIEW_STATUSES,
	PRODUCT_TYPES,
	USED_GRADES,
	normalizeSku,
	slugifyProductName,
} from "../domain/product"
import type {
	BarcodeRegistryPort,
	BuildSpec,
	ComboAvailability,
	ComboSpec,
	FacetGroup,
	FacetStockLookup,
	FacetValueCount,
	FacetedSearchItem,
	FacetedSearchQuery,
	FacetedSearchResult,
	GlobalProductOption,
	ProductCondition,
	ProductRatingSummary,
	ProductPublicVisibility,
	ProductRecord,
	ProductReview,
	PublicCatalogProduct,
	PublicCatalogQuery,
	PublicCatalogVariant,
	ProductReviewStatus,
	ProductStorefront,
	ProductTaxonomyItem,
	ProductTaxonomyKind,
	ProductType,
	ProductVariant,
	SkuGenerationRule,
	SkuTransactionLookup,
	UnitConversion,
	UsedGrade,
	VariationAttribute,
} from "../domain/product"
import { evaluateBuild } from "../domain/build-config"
import type {
	BuildComponent,
	BuildEvaluation,
	BuildSelection,
} from "../domain/build-config"
import type { ProductListFilter, ProductRepository } from "./product-repository"
import {
	CATALOG_BOOTSTRAP_TAXONOMY,
	bootstrapPillarOf,
	inferCategoryParentSlug,
	isUuidRef,
	taxonomyItemId,
	titleizeSlug,
} from "./catalog-taxonomy"
import {
	assertGlobalOption,
	assertMediaUrl,
	assertProductReview,
	assertProductSlug,
	assertStorefront,
	assertTaxonomyItem,
	assertTaxonomyKind,
	assertVariationAttributes,
} from "./product-storefront"
import type {
	GlobalOptionInput,
	ProductReviewInput,
	TaxonomyItemInput,
} from "./product-storefront"
import {
	coerceStringAttributeMap,
	isExplicitlyPublished,
	isMerTechCategory,
	isMerTechPublicProduct,
	isPlainRecord,
	isPublicVariant,
	isSeedOrDemoProduct,
	sanitizePublicAttributes,
	stringList,
} from "./public-catalog-policy"

/** GAP-01: optional master-data fields accepted on product create/update. */
export interface ProductMasterDataInput {
	brandId?: string
	brandName?: string
	categoryId?: string
	attributeValues?: Record<string, string>
	/** GAP-13: condition fields (see assertConditionFields for the rules). */
	condition?: ProductCondition
	grading?: UsedGrade
	warrantyMonths?: number
	/** GAP-16/18: product kind + build definition (configurable-build). */
	productType?: ProductType
	buildSpec?: BuildSpec
	/**
	 * PIM-01 completion: the record's scannable barcode (unique per
	 * tenant across products and variants, registered with the
	 * INV-BARCODE-01 registry when one is wired), the base unit of
	 * measure and the product's unit conversions into it.
	 */
	barcode?: string
	baseUnit?: string
	unitConversions?: UnitConversion[]
	/** PIM-02: fixed bundle definition (only on `combo` products). */
	comboSpec?: ComboSpec
	/**
	 * STOREFRONT-01: permalink slug (derived from the name when omitted
	 * on create) and the Botble-style presentation profile. A provided
	 * profile replaces the stored one wholesale.
	 */
	slug?: string
	storefront?: ProductStorefront
}

/** STOREFRONT-01 fields accepted on variant create/update. */
export interface VariantStorefrontInput {
	image?: string
	weightGrams?: number
	isDefault?: boolean
}

/** GAP-13 fields accepted on variant create/update. */
export interface VariantConditionInput {
	condition?: ProductCondition
	grading?: UsedGrade
	warrantyMonths?: number
}

/**
 * CATALOG-FIX-2012 composition ports, wired by catalog.module from
 * product-seo (which never imports catalog, so no cycle):
 * - taxonomySync mirrors registry categories/tags into the product-seo
 *   stores (same deterministic ids) and resolves legacy product-seo
 *   UUID references back to canonical slugs;
 * - seoProjection auto-generates the product-seo published-product
 *   projection from the catalog publish state, so publishing happens
 *   in ONE place (the catalog editor) instead of two publish buttons.
 * Both optional: unit tests construct ManageProducts without them and
 * the registry still works standalone.
 */
export interface CatalogTaxonomySyncPort {
	upsertCategory(tenantId: string, item: ProductTaxonomyItem): void
	upsertTag(tenantId: string, item: ProductTaxonomyItem): void
	deleteCategory(tenantId: string, itemId: string): void
	deleteTag(tenantId: string, itemId: string): void
	categoryById(
		tenantId: string,
		id: string,
	): { id: string; slug: string; name: string; parentId?: string } | undefined
	tagById(
		tenantId: string,
		id: string,
	): { id: string; slug: string; name: string } | undefined
	listCategories(
		tenantId: string,
	): { id: string; slug: string; name: string; parentId?: string }[]
	listTags(tenantId: string): { id: string; slug: string; name: string }[]
}

export interface CatalogSeoProjectionPort {
	syncProduct(
		tenantId: string,
		input: {
			catalogProductId: string
			slug: string
			name: string
			description?: string
			seoTitle?: string
			seoDescription?: string
			images: { url: string; alt: string }[]
			brand?: string
			gtin?: string
			sku: string
			priceVnd: number
			availability: "in_stock" | "out_of_stock" | "preorder" | "backorder"
			categoryIds: string[]
			tagIds: string[]
			rating?: { average: number; count: number }
		} | null,
		catalogProductId: string,
	): void
}

export interface CatalogBootstrapReport {
	tenantId: string
	created: number
	existing: number
	byKind: Record<string, number>
	techCategorySlugs: string[]
}

/** One legacy MER Tech CMS item handed to the catalog migration. */
export interface TechProductMigrationInput {
	slug: string
	locale?: string
	title: string
	summary?: string
	body?: string
	status: "draft" | "published" | "archived"
	category?: string
	brand?: string
	priceVnd?: number
	compareAtPriceVnd?: number
	stockStatus?: string
	condition?: string
	warranty?: string
	coverImageUrl?: string
	tags?: string[]
	featured?: boolean
}

export interface TechProductMigrationReport {
	tenantId: string
	created: string[]
	updated: string[]
	unchanged: string[]
	conflicts: { slug: string; reason: string }[]
}

/**
 * GAP-13 condition rules, shared by products and variants: condition
 * is "new" or "used"; grading is the A–D used-goods scale and only
 * makes sense on a used record (passing one for a new record is a
 * client error, never silently stored); warrantyMonths is a
 * non-negative integer. `effectiveCondition` is the condition the
 * record will carry after the write (patch wins over stored).
 */
function assertConditionFields(
	input: VariantConditionInput,
	effectiveCondition: ProductCondition,
): void {
	if (
		input.condition !== undefined &&
		!PRODUCT_CONDITIONS.includes(input.condition)
	) {
		throw new ApiError(
			"INVALID_CONDITION",
			`condition must be one of: ${PRODUCT_CONDITIONS.join(", ")}`,
			400,
		)
	}
	if (input.grading !== undefined) {
		if (!USED_GRADES.includes(input.grading)) {
			throw new ApiError(
				"INVALID_GRADING",
				`grading must be one of: ${USED_GRADES.join(", ")}`,
				400,
			)
		}
		if (effectiveCondition !== "used") {
			throw new ApiError(
				"INVALID_GRADING",
				"grading applies only to used products",
				400,
			)
		}
	}
	if (
		input.warrantyMonths !== undefined &&
		(!Number.isInteger(input.warrantyMonths) ||
			input.warrantyMonths < 0 ||
			input.warrantyMonths > 600)
	) {
		throw new ApiError(
			"INVALID_WARRANTY_MONTHS",
			"warrantyMonths must be an integer between 0 and 600",
			400,
		)
	}
}

function assertAttributeValues(
	input: Record<string, string> | undefined,
	field: string,
): Record<string, string> | undefined {
	if (input === undefined) return undefined
	if (typeof input !== "object" || input === null || Array.isArray(input)) {
		throw new ApiError(
			"INVALID_ATTRIBUTE_VALUES",
			`${field} must be an object of string keys and values`,
			400,
		)
	}
	const result: Record<string, string> = {}
	for (const [key, value] of Object.entries(input)) {
		if (key.trim().length === 0 || typeof value !== "string") {
			throw new ApiError(
				"INVALID_ATTRIBUTE_VALUES",
				`${field} keys must be non-empty and values must be strings`,
				400,
			)
		}
		result[key] = value
	}
	return result
}

/** STOREFRONT-01 variant fields: image URL, weight, default flag. */
function assertVariantStorefront(input: VariantStorefrontInput): {
	image?: string
	weightGrams?: number
	isDefault?: boolean
} {
	if (
		input.weightGrams !== undefined &&
		(!Number.isInteger(input.weightGrams) ||
			input.weightGrams < 0 ||
			input.weightGrams > 2_147_483_647)
	) {
		throw new ApiError(
			"INVALID_WEIGHT",
			"weightGrams must be an integer between 0 and 2147483647",
			400,
		)
	}
	if (input.isDefault !== undefined && typeof input.isDefault !== "boolean") {
		throw new ApiError(
			"INVALID_VARIANT",
			"isDefault must be true or false",
			400,
		)
	}
	return {
		image:
			input.image === undefined || input.image === ""
				? undefined
				: assertMediaUrl(input.image, "image"),
		weightGrams: input.weightGrams,
		isDefault: input.isDefault,
	}
}

function assertPrice(value: unknown, field: string): number {
	if (
		typeof value !== "number" ||
		!Number.isInteger(value) ||
		value < 0 ||
		value > 1_000_000_000_000
	) {
		throw new ApiError(
			"INVALID_PRICE",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		)
	}
	return value
}

/**
 * GAP-16 build-spec rules: a build spec is only meaningful on a
 * configurable-build product; slots need unique keys and at least
 * one allowed component SKU; the assembly fee is a non-negative
 * integer; rules must reference declared slots.
 */
function assertBuildSpec(
	productType: ProductType,
	buildSpec: BuildSpec | undefined,
): BuildSpec | undefined {
	if (productType !== "configurable-build") {
		if (buildSpec !== undefined) {
			throw new ApiError(
				"BUILD_SPEC_NOT_ALLOWED",
				"buildSpec is only allowed on configurable-build products",
				400,
			)
		}
		return undefined
	}
	if (buildSpec === undefined) {
		throw new ApiError(
			"BUILD_SPEC_REQUIRED",
			"A configurable-build product requires a buildSpec",
			400,
		)
	}
	assertPrice(buildSpec.assemblyFee, "buildSpec.assemblyFee")
	if (!Array.isArray(buildSpec.slots) || buildSpec.slots.length === 0) {
		throw new ApiError(
			"INVALID_BUILD_SPEC",
			"buildSpec.slots must be a non-empty array",
			400,
		)
	}
	const keys = new Set<string>()
	for (const slot of buildSpec.slots) {
		const key = assertNonEmptyString(slot.key, "buildSpec.slots.key")
		if (keys.has(key)) {
			throw new ApiError(
				"INVALID_BUILD_SPEC",
				`Duplicate build slot key: ${key}`,
				400,
			)
		}
		keys.add(key)
		assertNonEmptyString(slot.label, "buildSpec.slots.label")
		if (
			!Array.isArray(slot.componentSkus) ||
			slot.componentSkus.length === 0
		) {
			throw new ApiError(
				"INVALID_BUILD_SPEC",
				`Build slot ${key} must allow at least one component SKU`,
				400,
			)
		}
	}
	for (const rule of buildSpec.rules ?? []) {
		const referenced =
			rule.kind === "power-budget"
				? [rule.psuSlot]
				: [rule.slotA, rule.slotB]
		for (const slotKey of referenced) {
			if (!keys.has(slotKey)) {
				throw new ApiError(
					"INVALID_BUILD_SPEC",
					`Compatibility rule ${rule.id} references unknown slot ${slotKey}`,
					400,
				)
			}
		}
	}
	return {
		assemblyFee: buildSpec.assemblyFee,
		slots: buildSpec.slots.map((slot) => ({
			key: slot.key,
			label: slot.label,
			required: slot.required === true,
			componentSkus: [...slot.componentSkus],
		})),
		rules: (buildSpec.rules ?? []).map((rule) => ({ ...rule })),
	}
}

function assertProductType(value: ProductType | undefined): ProductType {
	const productType = value ?? "standard"
	if (!PRODUCT_TYPES.includes(productType)) {
		throw new ApiError(
			"INVALID_PRODUCT_TYPE",
			`productType must be one of: ${PRODUCT_TYPES.join(", ")}`,
			400,
		)
	}
	return productType
}

/** PIM-01: a barcode is a non-empty scannable code (digits/letters/dashes). */
function assertBarcode(value: string | undefined): string | undefined {
	if (value === undefined) return undefined
	const code = value.trim()
	if (!/^[A-Za-z0-9-]{4,64}$/.test(code)) {
		throw new ApiError(
			"INVALID_BARCODE",
			"barcode must be 4-64 characters of letters, digits or dashes",
			400,
		)
	}
	return code
}

/**
 * PIM-01 unit-conversion rules: the base unit is implicit with
 * factor 1 and must not be redeclared; every other unit needs a
 * unique name and a positive factor (how many base units one of
 * this unit contains). Factors may be fractional (a "half box").
 */
function assertUnitConversions(
	baseUnit: string | undefined,
	conversions: UnitConversion[] | undefined,
): UnitConversion[] | undefined {
	if (conversions === undefined) return undefined
	if (!Array.isArray(conversions)) {
		throw new ApiError(
			"INVALID_UNIT_CONVERSION",
			"unitConversions must be an array",
			400,
		)
	}
	const seen = new Set<string>()
	const result: UnitConversion[] = []
	for (const conversion of conversions) {
		const unit = assertNonEmptyString(
			conversion.unit,
			"unitConversions.unit",
		)
		if (baseUnit !== undefined && unit === baseUnit) {
			throw new ApiError(
				"INVALID_UNIT_CONVERSION",
				`Unit ${unit} is the base unit and cannot be redeclared`,
				400,
			)
		}
		if (seen.has(unit)) {
			throw new ApiError(
				"INVALID_UNIT_CONVERSION",
				`Duplicate unit conversion for ${unit}`,
				400,
			)
		}
		seen.add(unit)
		if (
			typeof conversion.factor !== "number" ||
			!Number.isFinite(conversion.factor) ||
			conversion.factor <= 0
		) {
			throw new ApiError(
				"INVALID_UNIT_CONVERSION",
				`Conversion factor for ${unit} must be a positive number`,
				400,
			)
		}
		result.push({ unit, factor: conversion.factor })
	}
	return result
}

/**
 * PIM-02 combo rules: a combo spec is only meaningful on a combo
 * product; it needs at least one component with a positive integer
 * quantity, no component twice, its own non-negative price, and a
 * sane effective window. The version is server-owned: creates start
 * at 1, updates increment — a caller-supplied version is ignored.
 */
function assertComboSpec(
	productType: ProductType,
	comboSpec: ComboSpec | undefined,
	previous?: ComboSpec,
): ComboSpec | undefined {
	if (productType !== "combo") {
		if (comboSpec !== undefined) {
			throw new ApiError(
				"COMBO_SPEC_NOT_ALLOWED",
				"comboSpec is only allowed on combo products",
				400,
			)
		}
		return undefined
	}
	if (comboSpec === undefined) {
		throw new ApiError(
			"COMBO_SPEC_REQUIRED",
			"A combo product requires a comboSpec",
			400,
		)
	}
	if (
		!Array.isArray(comboSpec.components) ||
		comboSpec.components.length === 0
	) {
		throw new ApiError(
			"INVALID_COMBO_SPEC",
			"comboSpec.components must be a non-empty array",
			400,
		)
	}
	const seen = new Set<string>()
	const components = comboSpec.components.map((component) => {
		const sku = normalizeSku(
			assertNonEmptyString(component.sku, "comboSpec.components.sku"),
		)
		if (seen.has(sku)) {
			throw new ApiError(
				"INVALID_COMBO_SPEC",
				`Duplicate combo component SKU: ${sku}`,
				400,
			)
		}
		seen.add(sku)
		if (!Number.isInteger(component.quantity) || component.quantity <= 0) {
			throw new ApiError(
				"INVALID_COMBO_SPEC",
				`Combo component ${sku} needs a positive integer quantity`,
				400,
			)
		}
		return { sku, quantity: component.quantity }
	})
	assertPrice(comboSpec.price, "comboSpec.price")
	if (
		comboSpec.effectiveFrom !== undefined &&
		comboSpec.effectiveTo !== undefined &&
		comboSpec.effectiveFrom >= comboSpec.effectiveTo
	) {
		throw new ApiError(
			"INVALID_COMBO_SPEC",
			"comboSpec effectiveFrom must be before effectiveTo",
			400,
		)
	}
	return {
		components,
		price: comboSpec.price,
		effectiveFrom: comboSpec.effectiveFrom,
		effectiveTo: comboSpec.effectiveTo,
		version: (previous?.version ?? 0) + 1,
	}
}

/**
 * Catalog product CRUD use cases (ARCH-18). Create/update validate the
 * SKU through the domain normalizer and reject duplicates inside the
 * tenant; delete is a soft close so order/SEO history keeps resolving.
 */
const catalogLogger = createStructuredLogger(undefined, {
	service: "catalog",
});

/**
 * Legacy snapshot/jsonb rows (prodedit2-2312): the taxonomy/option/
 * review maps are restored from a persisted snapshot and product
 * jsonb can nest wrong types, so a row may be null, a scalar, or
 * carry non-string name/slug and non-number sortOrder/createdAt/
 * rating. List/sort/count paths skip or neutralise such rows instead
 * of throwing TypeError — one legacy row must never 500 the whole
 * admin product editor (taxonomy + options + reviews panels).
 */
function legacyRowLabel(row: { name?: unknown; slug?: unknown }): string {
	if (typeof row.name === "string" && row.name) return row.name
	return typeof row.slug === "string" ? row.slug : ""
}

function legacySortOrder(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) ? value : 9999
}

function legacyTimestamp(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) ? value : 0
}

function legacyId(value: unknown): string {
	return typeof value === "string" ? value : ""
}

function legacyRating(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) ? value : 0
}

export interface CatalogCallOptions {
	actorId?: string
}

export class ManageProducts {
	/** PIM-01: SKU rules by `${tenant}` and `${tenant}:${categoryId}`. */
	private readonly skuRules = new Map<string, SkuGenerationRule>()
	/** PIM-01: last issued sequence per `${tenant}:${prefix}`. */
	private readonly skuSequences = new Map<string, number>()
	/**
	 * STOREFRONT-01 editor state, keyed `${tenant}:${id}` and persisted
	 * through the same store snapshot as the SKU rules: global product
	 * options, collections/labels/taxes and product reviews.
	 */
	private readonly globalOptions = new Map<string, GlobalProductOption>()
	private readonly taxonomyItems = new Map<string, ProductTaxonomyItem>()
	private readonly productReviews = new Map<string, ProductReview>()

	private taxonomySync?: CatalogTaxonomySyncPort
	private seoProjection?: CatalogSeoProjectionPort
	private auditStore?: AuditStore
	/** Tenants whose bootstrap vocabulary is already ensured this process. */
	private readonly bootstrappedTenants = new Set<string>()

	constructor(
		private readonly products: ProductRepository,
		private stockLookup?: FacetStockLookup,
		private barcodeRegistry?: BarcodeRegistryPort,
		private skuTransactions?: SkuTransactionLookup,
	) {}

	setTaxonomySync(port: CatalogTaxonomySyncPort): void {
		this.taxonomySync = port
	}

	/** Shared append-only audit trail, wired by catalog.module. */
	setAuditStore(audit: AuditStore): void {
		this.auditStore = audit
	}

	private audit(
		tenantId: string,
		options: CatalogCallOptions | undefined,
		action: string,
		objectType: string,
		objectId: string,
		before?: Record<string, unknown>,
		after?: Record<string, unknown>,
		metadata?: Record<string, unknown>,
	): void {
		try {
			this.auditStore?.append({
				tenantId,
				actorId: options?.actorId || "system",
				action,
				objectType,
				objectId,
				before,
				after,
				metadata,
			})
		} catch {
			/* audit must never break a catalog write */
		}
	}

	private productSnapshot(
		product: ProductRecord,
	): Record<string, unknown> {
		const storefront = isPlainRecord(product.storefront)
			? product.storefront
			: undefined
		const seo = isPlainRecord(storefront?.seo) ? storefront.seo : undefined
		return {
			sku: product.sku,
			name: product.name,
			status: product.status,
			slug: product.slug ?? null,
			brandId: product.brandId ?? null,
			brandName: product.brandName ?? null,
			categoryId: product.categoryId ?? null,
			publishStatus: storefront?.publishStatus ?? null,
			seoTitle: seo?.title ?? null,
			seoDescription: seo?.description ?? null,
			condition: product.condition ?? "new",
			barcode: product.barcode ?? null,
			productType: product.productType ?? "standard",
			comboPriceVnd: product.comboSpec?.price ?? null,
			attributeValues: isPlainRecord(product.attributeValues)
				? { ...product.attributeValues }
				: {},
		}
	}

	private variantSnapshot(
		variant: ProductVariant,
		stockQuantity?: number | null,
	): Record<string, unknown> {
		return {
			productId: variant.productId,
			sku: variant.sku,
			status: variant.status,
			priceVnd: variant.price,
			compareAtPriceVnd: variant.compareAtPrice ?? null,
			stockQuantity: stockQuantity ?? null,
			attributes: { ...variant.attributes },
			condition: variant.condition ?? "new",
			barcode: variant.barcode ?? null,
			isDefault: variant.isDefault ?? false,
		}
	}

	private async stockFor(
		tenantId: string,
		sku: string,
	): Promise<number | null> {
		if (!this.stockLookup) return null
		try {
			return (await this.stockLookup.availableQuantity(tenantId, sku)) ?? null
		} catch {
			return null
		}
	}

	private taxonomySnapshot(
		item: ProductTaxonomyItem,
	): Record<string, unknown> {
		return {
			kind: item.kind,
			name: item.name,
			slug: item.slug,
			parentSlug: item.parentSlug ?? null,
			seoTitle: item.seoTitle ?? null,
			seoDescription: item.seoDescription ?? null,
			sortOrder: item.sortOrder ?? null,
		}
	}

	setSeoProjection(port: CatalogSeoProjectionPort): void {
		this.seoProjection = port
	}

	/**
	 * GAP-15 composition seam: catalog-inventory's module wires its
	 * balance view in as the stock lookup (it already imports this
	 * module for the GAP-13 condition lookup, so the wiring lives
	 * there and no import cycle appears). Until a lookup is wired,
	 * faceted search reports availability as unknown (null) and the
	 * inStock filter matches nothing — it never invents stock.
	 */
	setStockLookup(lookup: FacetStockLookup): void {
		this.stockLookup = lookup
	}

	/**
	 * PIM-01 composition seams, wired by catalog-inventory's module
	 * for the same cycle reason as the stock lookup: the barcode
	 * registry (INV-BARCODE-01 stays the one assignment authority for
	 * scannable codes) and the transaction lookup behind the SKU-edit
	 * guard (the inventory movement ledger). Until they are wired,
	 * barcodes are catalog-local facts and SKUs stay freely editable.
	 */
	setBarcodeRegistry(registry: BarcodeRegistryPort): void {
		this.barcodeRegistry = registry
	}

	setSkuTransactionLookup(lookup: SkuTransactionLookup): void {
		this.skuTransactions = lookup
	}

	// ── CATALOG-FIX-2012: taxonomy registry (one source of truth) ────

	private taxonomyKey(
		tenant: string,
		kind: ProductTaxonomyKind,
		slug: string,
	): string {
		return `${tenant}:${kind}:${slug}`
	}

	private findTaxonomyBySlug(
		tenant: string,
		kind: ProductTaxonomyKind,
		slug: string,
	): ProductTaxonomyItem | undefined {
		const item = this.taxonomyItems.get(
			this.taxonomyKey(tenant, kind, slug),
		)
		return isPlainRecord(item) ? item : undefined
	}

	private findTaxonomyById(
		tenant: string,
		id: string,
	): ProductTaxonomyItem | undefined {
		// Legacy snapshot rows are keyed `${tenant}:${id}`; registry rows
		// are keyed `${tenant}:${kind}:${slug}`. Accept both.
		const legacy = this.taxonomyItems.get(`${tenant}:${id}`)
		if (isPlainRecord(legacy)) return legacy
		for (const item of this.taxonomyItems.values()) {
			if (
				isPlainRecord(item) &&
				item.tenantId === tenant &&
				item.id === id
			) {
				return item
			}
		}
		return undefined
	}

	/** Category registry of one tenant keyed by slug (public gate). */
	private categoryBySlugMap(
		tenant: string,
	): Map<string, ProductTaxonomyItem> {
		const map = new Map<string, ProductTaxonomyItem>()
		for (const item of this.taxonomyItems.values()) {
			if (
				isPlainRecord(item) &&
				item.tenantId === tenant &&
				item.kind === "categories" &&
				typeof item.slug === "string" &&
				item.slug
			) {
				map.set(item.slug, item)
			}
		}
		return map
	}

	/**
	 * MER Tech public gate (see public-catalog-policy): explicitly
	 * published + Tech category + not seed/demo. Variant sellability
	 * is checked where variants are loaded.
	 */
	private isPublicTechProduct(
		tenant: string,
		product: ProductRecord,
		bySlug?: ReadonlyMap<string, ProductTaxonomyItem>,
	): boolean {
		const categories = bySlug ?? this.categoryBySlugMap(tenant)
		return isMerTechPublicProduct(
			product,
			(ref) =>
				this.findTaxonomyBySlug(tenant, "categories", ref) ??
				this.findTaxonomyById(tenant, ref),
			categories,
		)
	}

	/**
	 * Truthful MER Tech visibility for admin reads. Explicit
	 * publishStatus is only one gate: seed/demo rows, non-Tech
	 * categories and products without a sellable variant are not
	 * public, and the editor/detail must show that (with reasons)
	 * instead of a live-looking permalink that returns 404.
	 */
	publicVisibility(
		tenantId: string,
		product: ProductRecord,
		variants?: readonly ProductVariant[],
	): ProductPublicVisibility {
		const tenant = this.ensureBootstrapped(tenantId)
		const reasons: ProductPublicVisibility["reasons"] = []
		if (product.status !== "active") reasons.push("closed")
		if (product.storefront?.publishStatus !== "published") {
			reasons.push("not-published")
		}
		if (isSeedOrDemoProduct(product)) reasons.push("seed-demo")
		const categories = this.categoryBySlugMap(tenant)
		const refs = [
			...(typeof product.categoryId === "string" && product.categoryId
				? [product.categoryId]
				: []),
			...stringList(
				isPlainRecord(product.storefront)
					? product.storefront.categoryIds
					: undefined,
			),
		]
		const hasTechCategory = refs.some((ref) => {
			const category =
				this.findTaxonomyBySlug(tenant, "categories", ref) ??
				this.findTaxonomyById(tenant, ref)
			return category
				? isMerTechCategory(category, categories)
				: false
		})
		if (!hasTechCategory) reasons.push("non-tech-category")
		if (
			variants !== undefined &&
			!(Array.isArray(variants) ? variants : []).some((variant) =>
				isPublicVariant(variant),
			)
		) {
			reasons.push("no-sellable-variant")
		}
		const eligible = reasons.length === 0
		return {
			eligible,
			reasons,
			publicPath:
				eligible && typeof product.slug === "string" && product.slug
					? `/mer-tech/${product.slug}`
					: undefined,
		}
	}

	/**
	 * Attach truthful public visibility without ever failing the
	 * read/write that carries it. If the variant load fails, the
	 * fallback is fail-closed and explicit: visibility is computed
	 * with NO variants, so `no-sellable-variant` is always present
	 * and `eligible` is false — the editor shows "not public"
	 * instead of a 500 banner or a guessed live permalink. The
	 * failure is logged; the next successful load recomputes it.
	 */
	private async withPublicVisibility(
		tenantId: string,
		product: ProductRecord,
	): Promise<ProductRecord> {
		let variants: ProductVariant[] = []
		try {
			const loaded = await this.products.listVariants(
				tenantId,
				product.id,
			)
			variants = Array.isArray(loaded) ? loaded : []
		} catch (error) {
			catalogLogger.error(
				"public visibility variant load failed; reporting no-sellable-variant",
				{
					tenantId,
					productId: product.id,
					error:
						error instanceof Error ? error.message : String(error),
				},
			)
		}
		try {
			return {
				...product,
				publicVisibility: this.publicVisibility(
					tenantId,
					product,
					variants,
				),
			}
		} catch (error) {
			catalogLogger.error("public visibility computation failed", {
				tenantId,
				productId: product.id,
				error: error instanceof Error ? error.message : String(error),
			})
			return {
				...product,
				publicVisibility: {
					eligible: false,
					reasons: ["no-sellable-variant"],
				},
			}
		}
	}

	/**
	 * Post-write tail for create/update: the record is already saved,
	 * so SEO projection sync and visibility decoration must never
	 * turn a successful save into a 500 (the editor would show an
	 * error banner for a change that actually persisted, and a retry
	 * could duplicate/conflict). Failures are logged and the saved
	 * record is returned as-is.
	 */
	private async afterProductWrite(
		tenantId: string,
		record: ProductRecord,
	): Promise<ProductRecord> {
		try {
			await this.syncSeoProjection(tenantId, record)
		} catch (error) {
			catalogLogger.error("SEO projection sync failed after save", {
				tenantId,
				productId: record.id,
				error: error instanceof Error ? error.message : String(error),
			})
		}
		try {
			return await this.withPublicVisibility(tenantId, record)
		} catch (error) {
			catalogLogger.error(
				"public visibility decoration failed after save",
				{
					tenantId,
					productId: record.id,
					error:
						error instanceof Error ? error.message : String(error),
				},
			)
			return record
		}
	}

	private putTaxonomyItem(item: ProductTaxonomyItem): ProductTaxonomyItem {
		this.taxonomyItems.set(
			this.taxonomyKey(item.tenantId, item.kind, item.slug),
			item,
		)
		// The product-seo mirror is derived data: a legacy row there
		// (or a sync failure) must never break bootstrap/reads/writes
		// in the catalog, which is the source of truth.
		try {
			if (item.kind === "categories") {
				this.taxonomySync?.upsertCategory(item.tenantId, item)
			} else if (item.kind === "tags") {
				this.taxonomySync?.upsertTag(item.tenantId, item)
			}
		} catch (error) {
			catalogLogger.error("taxonomy sync failed", {
				tenantId: item.tenantId,
				kind: item.kind,
				slug: item.slug,
				error: error instanceof Error ? error.message : String(error),
			})
		}
		return item
	}

	/**
	 * Idempotent tenant bootstrap: MER Tech tree (six canonical slugs),
	 * Market/Platform roots, attributes, collections, labels — taxonomy
	 * only, never products/prices/stock. Safe on every API start, seed
	 * run and admin open; existing (admin-edited) entries are kept.
	 * Legacy product-seo categories/tags are imported first so their
	 * UUIDs keep resolving to the same slugs.
	 */
	ensureCatalogBootstrap(tenantId: string): CatalogBootstrapReport {
		const tenant = this.tenantKey(tenantId)
		let created = 0
		let existing = 0
		const byKind: Record<string, number> = {}
		// Import legacy product-seo taxonomy (UUID -> slug mapping).
		// Legacy rows can be null or carry non-string slug/name/id:
		// skip anything unusable instead of letting one bad row throw
		// out of bootstrap and 500 every catalog read for the tenant.
		if (this.taxonomySync) {
			try {
				const legacyCategories = this.taxonomySync.listCategories(tenant)
				for (const row of Array.isArray(legacyCategories)
					? legacyCategories
					: []) {
					if (
						!isPlainRecord(row) ||
						typeof row.slug !== "string" ||
						!row.slug.trim() ||
						typeof row.id !== "string" ||
						!row.id
					) {
						continue
					}
					if (!this.findTaxonomyBySlug(tenant, "categories", row.slug)) {
						const parentId =
							typeof row.parentId === "string" && row.parentId
								? row.parentId
								: undefined
						const parent = parentId
							? this.taxonomySync.categoryById(tenant, parentId)
							: undefined
						const now = Date.now()
						this.taxonomyItems.set(
							this.taxonomyKey(tenant, "categories", row.slug),
							{
								id: row.id,
								tenantId: tenant,
								kind: "categories",
								name:
									typeof row.name === "string" && row.name
										? row.name
										: row.slug,
								slug: row.slug,
								parentId,
								parentSlug:
									isPlainRecord(parent) &&
									typeof parent.slug === "string"
										? parent.slug
										: undefined,
								pillar: bootstrapPillarOf(row.slug),
								createdAt: now,
								updatedAt: now,
							},
						)
					}
				}
				const legacyTags = this.taxonomySync.listTags(tenant)
				for (const row of Array.isArray(legacyTags) ? legacyTags : []) {
					if (
						!isPlainRecord(row) ||
						typeof row.slug !== "string" ||
						!row.slug.trim() ||
						typeof row.id !== "string" ||
						!row.id
					) {
						continue
					}
					if (!this.findTaxonomyBySlug(tenant, "tags", row.slug)) {
						const now = Date.now()
						this.taxonomyItems.set(
							this.taxonomyKey(tenant, "tags", row.slug),
							{
								id: row.id,
								tenantId: tenant,
								kind: "tags",
								name:
									typeof row.name === "string" && row.name
										? row.name
										: row.slug,
								slug: row.slug,
								createdAt: now,
								updatedAt: now,
							},
						)
					}
				}
			} catch (error) {
				// Bootstrap vocabulary below still ensures the registry;
				// a broken legacy import must not block the tenant.
				catalogLogger.error("legacy taxonomy import failed", {
					tenantId: tenant,
					error:
						error instanceof Error ? error.message : String(error),
				})
			}
		}
		let sortOrder = 0
		for (const entry of CATALOG_BOOTSTRAP_TAXONOMY) {
			sortOrder += 1
			byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1
			const found = this.findTaxonomyBySlug(
				tenant,
				entry.kind,
				entry.slug,
			)
			if (found) {
				existing += 1
				// Repair a missing parent link without touching admin edits.
				if (
					entry.kind === "categories" &&
					entry.parentSlug &&
					!found.parentSlug
				) {
					const parent = this.findTaxonomyBySlug(
						tenant,
						"categories",
						entry.parentSlug,
					)
					found.parentSlug = entry.parentSlug
					found.parentId = parent?.id
					found.pillar = found.pillar ?? entry.pillar
					this.putTaxonomyItem(found)
				} else if (
					entry.kind === "categories" ||
					entry.kind === "tags"
				) {
					// Keep the product-seo projection in step after restarts.
					this.putTaxonomyItem(found)
				}
				continue
			}
			const parent = entry.parentSlug
				? this.findTaxonomyBySlug(
						tenant,
						"categories",
						entry.parentSlug,
					)
				: undefined
			const now = Date.now()
			this.putTaxonomyItem({
				id: taxonomyItemId(tenant, entry.kind, entry.slug),
				tenantId: tenant,
				kind: entry.kind,
				name: entry.name,
				slug: entry.slug,
				description: entry.description,
				parentId: parent?.id,
				parentSlug: entry.parentSlug,
				pillar: entry.pillar,
				sortOrder,
				values: entry.values,
				color: entry.color,
				createdAt: now,
				updatedAt: now,
			})
			created += 1
		}
		this.bootstrappedTenants.add(tenant)
		if (created > 0) {
			this.audit(
				tenant,
				undefined,
				"catalog.taxonomy.bootstrapped",
				"catalog-taxonomy",
				tenant,
				undefined,
				{ created, existing, byKind },
			)
		}
		return {
			tenantId: tenant,
			created,
			existing,
			byKind,
			techCategorySlugs: CATALOG_BOOTSTRAP_TAXONOMY.filter(
				(entry) =>
					entry.kind === "categories" &&
					entry.parentSlug === "mer-tech",
			).map((entry) => entry.slug),
		}
	}

	private ensureBootstrapped(tenantId: string): string {
		const tenant = this.tenantKey(tenantId)
		if (!this.bootstrappedTenants.has(tenant)) {
			this.ensureCatalogBootstrap(tenant)
		}
		return tenant
	}

	/**
	 * Resolve one taxonomy reference (canonical slug, registry UUID or
	 * legacy product-seo UUID) to the registry entry. Slug references
	 * auto-register (seed/legacy vocabulary becomes real taxonomy with
	 * an inferred parent); unknown UUIDs and garbage are rejected —
	 * a product can never point at a category/brand/tag that does not
	 * exist in its tenant.
	 */
	resolveTaxonomyRef(
		tenantId: string,
		kind: ProductTaxonomyKind,
		ref: string,
		options: { name?: string; autoRegister?: boolean } = {},
	): ProductTaxonomyItem {
		const tenant = this.ensureBootstrapped(tenantId)
		const raw = typeof ref === "string" ? ref.trim() : ""
		if (!raw) {
			throw new ApiError(
				"TAXONOMY_ITEM_NOT_FOUND",
				`${kind} reference is required`,
				400,
				{ kind },
			)
		}
		if (isUuidRef(raw)) {
			const byId =
				this.findTaxonomyById(tenant, raw.toLowerCase()) ??
				this.findTaxonomyById(tenant, raw)
			if (byId && byId.kind === kind) return byId
			const legacy =
				kind === "categories"
					? this.taxonomySync?.categoryById(tenant, raw)
					: kind === "tags"
						? this.taxonomySync?.tagById(tenant, raw)
						: undefined
			if (legacy) {
				return this.resolveTaxonomyRef(tenant, kind, legacy.slug, {
					name: legacy.name,
				})
			}
			throw new ApiError(
				kind === "categories"
					? "CATEGORY_NOT_FOUND"
					: kind === "brands"
						? "BRAND_NOT_FOUND"
						: kind === "tags"
							? "TAG_NOT_FOUND"
							: "TAXONOMY_ITEM_NOT_FOUND",
				`${kind} entry ${raw} does not exist in this tenant`,
				400,
				{ kind, ref: raw },
			)
		}
		const slug = slugifyProductName(raw)
		if (!slug) {
			throw new ApiError(
				"INVALID_TAXONOMY_REF",
				`${kind} reference "${raw}" is not a valid slug`,
				400,
				{ kind, ref: raw },
			)
		}
		const found = this.findTaxonomyBySlug(tenant, kind, slug)
		if (found) {
			if (options.name && found.name === titleizeSlug(slug)) {
				found.name = options.name
				found.updatedAt = Date.now()
				this.putTaxonomyItem(found)
			}
			return found
		}
		if (options.autoRegister === false) {
			throw new ApiError(
				"TAXONOMY_ITEM_NOT_FOUND",
				`${kind} entry ${slug} does not exist in this tenant`,
				400,
				{ kind, slug },
			)
		}
		const parentSlug =
			kind === "categories" ? inferCategoryParentSlug(slug) : undefined
		const parent = parentSlug
			? this.findTaxonomyBySlug(tenant, "categories", parentSlug)
			: undefined
		const now = Date.now()
		return this.putTaxonomyItem({
			id: taxonomyItemId(tenant, kind, slug),
			tenantId: tenant,
			kind,
			name:
				(typeof options.name === "string"
					? options.name.trim()
					: "") || titleizeSlug(slug),
			slug,
			parentId: parent?.id,
			parentSlug,
			pillar: kind === "categories" ? bootstrapPillarOf(slug) : undefined,
			createdAt: now,
			updatedAt: now,
		})
	}

	/** Category subtree slugs (self + descendants) for filter expansion. */
	categorySubtreeSlugs(tenantId: string, slug: string): string[] {
		const tenant = this.ensureBootstrapped(tenantId)
		const categories = [...this.taxonomyItems.values()].filter(
			(item) =>
				isPlainRecord(item) &&
				item.tenantId === tenant &&
				item.kind === "categories" &&
				typeof item.slug === "string",
		)
		const result = [slug]
		for (let index = 0; index < result.length; index += 1) {
			for (const item of categories) {
				if (
					item.parentSlug === result[index] &&
					!result.includes(item.slug)
				) {
					result.push(item.slug)
				}
			}
		}
		return result
	}

	/** Registry lookup without auto-register (public view resolution). */
	taxonomyBySlug(
		tenantId: string,
		kind: ProductTaxonomyKind,
		slug: string,
	): ProductTaxonomyItem | undefined {
		const tenant = this.tenantKey(tenantId)
		return this.findTaxonomyBySlug(tenant, kind, slug)
	}

	/**
	 * Canonicalise every classification reference on a product write:
	 * brand/category/tag become registry slugs (legacy UUIDs mapped,
	 * slug vocabulary auto-registered, unknown UUIDs rejected),
	 * collection/label/tax/option refs become registry ids, attribute
	 * keys register as attribute definitions. This is the write-side
	 * half of the one-source-of-truth fix; reads resolve slugs back to
	 * names/tree for display and filtering.
	 */
	private canonicalizeProductRefs(
		tenantId: string,
		input: {
			brandId?: string
			brandName?: string
			categoryId?: string
			attributeValues?: Record<string, string>
			storefront?: ProductStorefront
		},
	): {
		brandId?: string
		brandName?: string
		categoryId?: string
		storefront?: ProductStorefront
	} {
		const tenant = this.ensureBootstrapped(tenantId)
		for (const [field, value] of [["brandId", input.brandId], ["brandName", input.brandName], ["categoryId", input.categoryId]] as const) {
			if (value !== undefined && typeof value !== "string") throw new ApiError("INVALID_PRODUCT", `${field} must be a string`, 400)
		}
		let brandId: string | undefined
		let brandName: string | undefined
		const brandRef = (typeof input.brandId === "string" ? input.brandId.trim() : "") || (typeof input.brandName === "string" ? input.brandName.trim() : "")
		if (brandRef) {
			const brand = this.resolveTaxonomyRef(tenant, "brands", brandRef, {
				name: typeof input.brandName === "string" ? input.brandName.trim() || undefined : undefined,
			})
			brandId = brand.slug
			brandName = (typeof input.brandName === "string" ? input.brandName.trim() : "") || brand.name
		}
		const storefront = input.storefront
			? { ...input.storefront }
			: undefined
		const categorySlugs: string[] = []
		const pushCategory = (ref?: string) => {
			if (typeof ref !== "string" || !ref.trim()) return
			const category = this.resolveTaxonomyRef(tenant, "categories", ref)
			if (!categorySlugs.includes(category.slug)) {
				categorySlugs.push(category.slug)
			}
		}
		pushCategory(input.categoryId)
		// Legacy stored profiles can carry scalar/object ref lists:
		// stringList reads those as absent instead of iterating
		// characters (scalar categoryIds) or throwing on .map
		// (scalar tagIds). Client patches are asserted before here,
		// so this tolerance only ever heals stored legacy shapes.
		for (const ref of stringList(storefront?.categoryIds)) {
			pushCategory(ref)
		}
		if (storefront) {
			storefront.categoryIds =
				categorySlugs.length > 0
					? categorySlugs
					: Array.isArray(storefront.categoryIds)
						? []
						: undefined
			storefront.tagIds = Array.isArray(storefront.tagIds)
				? [
						...new Set(
							stringList(storefront.tagIds).map(
								(ref) =>
									this.resolveTaxonomyRef(tenant, "tags", ref)
										.slug,
							),
						),
					]
				: undefined
		}
		const idRefs = (
			kind: ProductTaxonomyKind,
			refs: string[] | undefined,
		): string[] | undefined => {
			if (!Array.isArray(refs)) return undefined
			const clean = stringList(refs)
			return [
				...new Set(
					clean.map(
						(ref) =>
							this.resolveTaxonomyRef(tenant, kind, ref, {
								autoRegister: false,
							}).id,
					),
				),
			]
		}
		if (storefront) {
			storefront.collectionIds = idRefs(
				"collections",
				storefront.collectionIds,
			)
			storefront.labelIds = idRefs("labels", storefront.labelIds)
			storefront.taxIds = idRefs("taxes", storefront.taxIds)
			// Self-heal the remaining ref lists on write so a legacy
			// scalar/object shape is not persisted back verbatim.
			for (const field of [
				"optionIds",
				"galleryImages",
				"relatedProductIds",
				"upSellProductIds",
				"crossSellProductIds",
			] as const) {
				storefront[field] = Array.isArray(storefront[field])
					? stringList(storefront[field])
					: undefined
			}
		}
		for (const key of Object.keys(
			isPlainRecord(input.attributeValues) ? input.attributeValues : {},
		)) {
			const slug = slugifyProductName(key)
			if (slug && !this.findTaxonomyBySlug(tenant, "attributes", slug)) {
				const now = Date.now()
				this.putTaxonomyItem({
					id: taxonomyItemId(tenant, "attributes", slug),
					tenantId: tenant,
					kind: "attributes",
					name: key,
					slug,
					createdAt: now,
					updatedAt: now,
				})
			}
		}
		return {
			brandId,
			brandName,
			categoryId: categorySlugs[0],
			storefront,
		}
	}

	// ── PIM-01: automatic SKU generation ────────────────────────────

	/** Creates or replaces one SKU generation rule of the tenant. */
	setSkuRule(
		tenantId: string,
		rule: SkuGenerationRule,
		options?: CatalogCallOptions,
	): SkuGenerationRule {
		const prefix = assertNonEmptyString(rule.prefix, "prefix")
			.trim()
			.toUpperCase()
		if (!/^[A-Z0-9]{1,16}$/.test(prefix)) {
			throw new ApiError(
				"INVALID_SKU_RULE",
				"prefix must be 1-16 uppercase letters or digits",
				400,
			)
		}
		const sequenceWidth = rule.sequenceWidth ?? 6
		if (
			!Number.isInteger(sequenceWidth) ||
			sequenceWidth < 1 ||
			sequenceWidth > 12
		) {
			throw new ApiError(
				"INVALID_SKU_RULE",
				"sequenceWidth must be an integer between 1 and 12",
				400,
			)
		}
		const existing = this.skuRules.get(
			this.skuRuleKey(tenantId, rule.categoryId),
		)
		const now = Date.now()
		const stored: SkuGenerationRule = {
			id: existing?.id ?? randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
			prefix,
			sequenceWidth,
			separator: rule.separator ?? "",
			categoryId: rule.categoryId,
		}
		this.skuRules.set(this.skuRuleKey(tenantId, rule.categoryId), stored)
		this.audit(
			tenantId,
			options,
			existing ? "catalog.sku-rule.updated" : "catalog.sku-rule.created",
			"catalog-sku-rule",
			stored.id ?? tenantId,
			existing
				? {
						prefix: existing.prefix,
						sequenceWidth: existing.sequenceWidth ?? null,
						categoryId: existing.categoryId ?? null,
					}
				: undefined,
			{
				prefix: stored.prefix,
				sequenceWidth: stored.sequenceWidth ?? null,
				categoryId: stored.categoryId ?? null,
			},
		)
		return stored
	}

	listSkuRules(tenantId: string): SkuGenerationRule[] {
		const prefix = `${tenantId.trim().toLowerCase()}:`
		return [...this.skuRules.entries()]
			.filter(
				([key]) =>
					key === tenantId.trim().toLowerCase() ||
					key.startsWith(prefix),
			)
			.map(([, rule]) => rule)
			.sort((a, b) =>
				(a.categoryId ?? "") < (b.categoryId ?? "") ? -1 : 1,
			)
	}

	/**
	 * Generates the next free SKU for a tenant: the category rule
	 * wins over the tenant rule, which wins over the derived default
	 * (the category id uppercased, else "SP"). The sequence advances
	 * past every value already taken in the shared product/variant
	 * namespace, so a generated SKU can never collide — even when a
	 * merchant hand-created SKUs inside the generated range.
	 */
	async generateSku(
		tenantId: string,
		input: { categoryId?: string } = {},
	): Promise<string> {
		const tenant = tenantId.trim().toLowerCase()
		const rule =
			(input.categoryId !== undefined
				? this.skuRules.get(this.skuRuleKey(tenantId, input.categoryId))
				: undefined) ??
			this.skuRules.get(this.skuRuleKey(tenantId, undefined))
		const derived = (input.categoryId ?? "SP")
			.toUpperCase()
			.replace(/[^A-Z0-9]/g, "")
			.slice(0, 16)
		const prefix = rule?.prefix ?? (derived.length > 0 ? derived : "SP")
		const width = rule?.sequenceWidth ?? 6
		const separator = rule?.separator ?? ""
		const key = `${tenant}:${prefix}`
		let sequence = this.skuSequences.get(key) ?? 0
		for (;;) {
			sequence += 1
			const candidate = normalizeSku(
				`${prefix}${separator}${String(sequence).padStart(width, "0")}`,
			)
			const taken =
				(await this.products.findBySku(tenantId, candidate)) ??
				(await this.products.findVariantBySku(tenantId, candidate))
			if (!taken) {
				this.skuSequences.set(key, sequence)
				return candidate
			}
		}
	}

	private skuRuleKey(tenantId: string, categoryId?: string): string {
		const tenant = tenantId.trim().toLowerCase()
		return categoryId === undefined ? tenant : `${tenant}:${categoryId}`
	}

	list(
		tenantId: string,
		filter: ProductListFilter = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): Promise<PaginatedResult<ProductRecord>> {
		return this.products.list(tenantId, filter, pageInput)
	}

	/**
	 * Admin product list: structured filters (category/brand/
	 * collection/label/tag/status/publish/stock) resolved through the
	 * registry, rows enriched with variant count, price range, stock
	 * status and taxonomy names so the table links instead of showing
	 * raw ids. Stock filtering scans the filtered set with batch
	 * variant/stock loads (bounded pages), never per-row queries.
	 */
	async listAdmin(
		tenantId: string,
		filter: ProductListFilter & { stock?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): Promise<
		PaginatedResult<
			ProductRecord & {
				variantCount: number
				priceMinVnd: number | null
				priceMaxVnd: number | null
				availableQuantity: number | null
				stockStatus: "in-stock" | "out-of-stock" | "unknown"
				categoryName?: string
				categorySlug?: string
				brandSlug?: string
				publishStatus: string
			}
		>
	> {
		const tenant = this.ensureBootstrapped(tenantId)
		const resolved: ProductListFilter = { ...filter }
		const resolveFilter = (
			kind: ProductTaxonomyKind,
			refs: string[] | undefined,
			subtree = false,
		): string[] | undefined =>
			refs?.flatMap((ref) => {
				try {
					const item = this.resolveTaxonomyRef(tenant, kind, ref, {
						autoRegister: false,
					})
					return subtree
						? [
								...this.categorySubtreeSlugs(tenant, item.slug),
								item.id,
							]
						: [item.slug, item.id, item.name]
				} catch {
					return [ref]
				}
			})
		resolved.categoryRefs = resolveFilter(
			"categories",
			filter.categoryRefs,
			true,
		)
		resolved.brandRefs = resolveFilter("brands", filter.brandRefs)
		resolved.tagRefs = resolveFilter("tags", filter.tagRefs)
		resolved.collectionRefs = resolveFilter(
			"collections",
			filter.collectionRefs,
		)
		resolved.labelRefs = resolveFilter("labels", filter.labelRefs)
		const page = parsePageQuery(pageInput ?? {})
		const enrich = async (rows: ProductRecord[]) => {
			const variantsByProduct = await this.variantsForProducts(
				tenantId,
				rows.map((row) => row.id),
			)
			const skus = rows.flatMap((row) =>
				(variantsByProduct.get(row.id) ?? [])
					.filter(
						(variant) =>
							isPlainRecord(variant) &&
							variant.status === "active" &&
							typeof variant.sku === "string",
					)
					.map((variant) => variant.sku),
			)
			const stock = await this.stockQuantities(tenantId, skus)
			return rows.map((row) => {
				const variants = (variantsByProduct.get(row.id) ?? []).filter(
					(variant) =>
						isPlainRecord(variant) && variant.status === "active",
				)
				const prices = variants.map((variant) => variant.price)
				const known =
					variants.length > 0 &&
					variants.every((variant) => stock.has(variant.sku))
				const availableQuantity = known
					? variants.reduce(
							(sum, variant) =>
								sum + (stock.get(variant.sku) ?? 0),
							0,
						)
					: null
				const categorySlug = row.categoryId
					? (this.findTaxonomyBySlug(
							tenant,
							"categories",
							row.categoryId,
						)?.slug ??
						this.findTaxonomyById(tenant, row.categoryId)?.slug ??
						row.categoryId)
					: undefined
				return {
					...row,
					variantCount: variants.length,
					priceMinVnd: prices.length ? Math.min(...prices) : null,
					priceMaxVnd: prices.length ? Math.max(...prices) : null,
					availableQuantity,
					stockStatus: (availableQuantity === null
						? "unknown"
						: availableQuantity > 0
							? "in-stock"
							: "out-of-stock") as
						"in-stock" | "out-of-stock" | "unknown",
					categorySlug,
					categoryName: categorySlug
						? this.findTaxonomyBySlug(
								tenant,
								"categories",
								categorySlug,
							)?.name
						: undefined,
					brandSlug: row.brandId
						? (this.findTaxonomyBySlug(
								tenant,
								"brands",
								row.brandId,
							)?.slug ?? row.brandId)
						: undefined,
					// Absent publishStatus = not published publicly (seed/
					// legacy rows); the admin badge must say so truthfully
					// instead of claiming "published" (2026-12-21 leak).
					publishStatus: row.storefront?.publishStatus ?? "draft",
					publicVisibility: this.publicVisibility(
						tenantId,
						row,
						variantsByProduct.get(row.id) ?? [],
					),
				}
			})
		}
		if (filter.stock === "in-stock" || filter.stock === "out-of-stock") {
			const all: ProductRecord[] = []
			let pageNo = 1
			for (;;) {
				const result = await this.products.list(tenantId, resolved, {
					page: pageNo,
					pageSize: 200,
				})
				all.push(...result.items)
				if (result.items.length === 0 || pageNo >= result.totalPages)
					break
				pageNo += 1
			}
			const enriched = (await enrich(all)).filter(
				(row) => row.stockStatus === filter.stock,
			)
			return paginate(
				enriched.slice(
					(page.page - 1) * page.pageSize,
					page.page * page.pageSize,
				),
				enriched.length,
				page,
			)
		}
		const result = await this.products.list(tenantId, resolved, pageInput)
		return paginate(await enrich(result.items), result.total, page)
	}

	/**
	 * Legacy MER Tech CMS -> catalog migration (idempotent by
	 * tenant+slug). Catalog wins on conflict: an existing catalog
	 * product keeps its name/SKU/variants, missing presentation fields
	 * are filled from the CMS item, and every conflict is reported —
	 * never silently overwritten. The default variant SKU is stable
	 * (derived from the slug) so re-runs update in place.
	 */
	/**
	 * DASHFIX-2212: dashboard KPI counts. Explicit publishStatus
	 * only — absent means draft (same rule as the admin list and
	 * the public gate), never the repository filter's legacy
	 * absent-means-published default. Counts only, no prices/cost.
	 */
	async productCounts(tenantId: string): Promise<{
		published: number
		draft: number
		pending: number
		closed: number
		total: number
	}> {
		const counts = { published: 0, draft: 0, pending: 0, closed: 0, total: 0 }
		let page = 1
		for (;;) {
			const result = await this.products.list(tenantId, {}, {
				page,
				pageSize: 200,
			})
			for (const row of result.items) {
				counts.total += 1
				if (row.status === "closed") counts.closed += 1
				else if (row.storefront?.publishStatus === "published")
					counts.published += 1
				else if (row.storefront?.publishStatus === "pending")
					counts.pending += 1
				else counts.draft += 1
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
		return counts
	}

	async migrateTechProducts(
		tenantId: string,
		items: TechProductMigrationInput[],
		options?: CatalogCallOptions,
	): Promise<TechProductMigrationReport> {
		const tenant = this.ensureBootstrapped(tenantId)
		const report: TechProductMigrationReport = {
			tenantId: tenant,
			created: [],
			updated: [],
			unchanged: [],
			conflicts: [],
		}
		// vi/en rows of the same slug collapse to one catalog product;
		// the vi row wins for copy, published wins for visibility.
		const bySlug = new Map<string, TechProductMigrationInput>()
		for (const item of items) {
			const slug = slugifyProductName(item.slug ?? "")
			if (!slug || !item.title?.trim()) {
				report.conflicts.push({
					slug: item.slug ?? "",
					reason: "missing slug or title",
				})
				continue
			}
			const current = bySlug.get(slug)
			if (!current) {
				bySlug.set(slug, { ...item, slug })
			} else {
				const preferNew =
					(item.locale === "vi" && current.locale !== "vi") ||
					(item.status === "published" &&
						current.status !== "published")
				if (preferNew) bySlug.set(slug, { ...item, slug })
			}
		}
		for (const item of bySlug.values()) {
			try {
				const outcome = await this.migrateTechProduct(
					tenantId,
					item,
					report,
					options,
				)
				report[outcome].push(item.slug)
			} catch (error) {
				report.conflicts.push({
					slug: item.slug,
					reason:
						error instanceof Error
							? error.message
							: "migration failed",
				})
			}
		}
		this.audit(
			tenant,
			options,
			"catalog.product.migration-completed",
			"catalog-product",
			tenant,
			undefined,
			{
				created: report.created.length,
				updated: report.updated.length,
				unchanged: report.unchanged.length,
				conflicts: report.conflicts.length,
			},
		)
		return report
	}

	private async migrateTechProduct(
		tenantId: string,
		item: TechProductMigrationInput,
		report: TechProductMigrationReport,
		options?: CatalogCallOptions,
	): Promise<"created" | "updated" | "unchanged"> {
		const publishStatus =
			item.status === "published"
				? "published"
				: item.status === "archived"
					? "draft"
					: "draft"
		const condition =
			item.condition === "used" || item.condition === "refurbished"
				? "used"
				: "new"
		const warrantyMonths = parseWarrantyMonths(item.warranty)
		const storefront: ProductStorefront = {
			publishStatus,
			description: item.summary?.trim() || undefined,
			content: item.body?.trim() || undefined,
			isFeatured: item.featured === true,
			categoryIds: item.category ? [item.category] : undefined,
			tagIds: item.tags?.length ? item.tags : undefined,
			featuredImage: item.coverImageUrl?.trim() || undefined,
			seo: {
				title: item.title.trim(),
				description: item.summary?.trim() || undefined,
				image: item.coverImageUrl?.trim() || undefined,
			},
		}
		const existing = await this.findProductBySlug(tenantId, item.slug)
		const variantSku = techMigrationSku(item.slug)
		if (!existing) {
			const created = await this.create(tenantId, {
				sku: variantSku,
				name: item.title.trim(),
				slug: item.slug,
				brandName: item.brand?.trim() || undefined,
				categoryId: item.category,
				condition,
				warrantyMonths,
				attributeValues:
					item.condition === "refurbished"
						? { "tinh-trang": "Tân trang (refurbished)" }
						: undefined,
				storefront,
			}, options)
			if (item.priceVnd !== undefined && item.priceVnd !== null) {
				await this.createVariant(tenantId, created.id, {
					sku: `${variantSku}-V1`.slice(0, 64),
					price: item.priceVnd,
					compareAtPrice: item.compareAtPriceVnd,
					condition,
					warrantyMonths,
					isDefault: true,
					image: item.coverImageUrl?.trim() || undefined,
				}, options)
				const fresh = await this.get(tenantId, created.id)
				await this.syncSeoProjection(tenantId, fresh)
			}
			if (item.status === "archived") {
				await this.close(tenantId, created.id, options)
			}
			return "created"
		}
		// Existing catalog product: fill gaps only, report conflicts.
		let changed = false
		const patch: { name?: string } & ProductMasterDataInput = {}
		if (existing.name !== item.title.trim()) {
			report.conflicts.push({
				slug: item.slug,
				reason: `catalog name "${existing.name}" kept over CMS title "${item.title.trim()}"`,
			})
		}
		const mergedStorefront: ProductStorefront = {
			...storefront,
			...(existing.storefront ?? {}),
			publishStatus: existing.storefront?.publishStatus ?? publishStatus,
			description:
				existing.storefront?.description ?? storefront.description,
			content: existing.storefront?.content ?? storefront.content,
			featuredImage:
				existing.storefront?.featuredImage ?? storefront.featuredImage,
			categoryIds: existing.storefront?.categoryIds?.length
				? existing.storefront.categoryIds
				: storefront.categoryIds,
			tagIds: existing.storefront?.tagIds?.length
				? existing.storefront.tagIds
				: storefront.tagIds,
			isFeatured:
				existing.storefront?.isFeatured ?? storefront.isFeatured,
			seo: existing.storefront?.seo ?? storefront.seo,
		}
		if (
			JSON.stringify(mergedStorefront) !==
			JSON.stringify(existing.storefront ?? {})
		) {
			patch.storefront = mergedStorefront
			changed = true
		}
		if (!existing.brandId && item.brand?.trim()) {
			patch.brandName = item.brand.trim()
			changed = true
		}
		if (!existing.categoryId && item.category) {
			patch.categoryId = item.category
			changed = true
		}
		if (
			existing.warrantyMonths === undefined &&
			warrantyMonths !== undefined
		) {
			patch.warrantyMonths = warrantyMonths
			changed = true
		}
		if (changed) await this.update(tenantId, existing.id, patch, options)
		const variants = await this.listVariants(tenantId, existing.id)
		const migrationVariant = variants.find(
			(variant) => variant.sku === `${variantSku}-V1`.slice(0, 64),
		)
		if (item.priceVnd !== undefined && item.priceVnd !== null) {
			if (!migrationVariant && variants.length === 0) {
				await this.createVariant(tenantId, existing.id, {
					sku: `${variantSku}-V1`.slice(0, 64),
					price: item.priceVnd,
					compareAtPrice: item.compareAtPriceVnd,
					condition,
					warrantyMonths,
					isDefault: true,
				}, options)
				changed = true
			} else if (
				migrationVariant &&
				(migrationVariant.price !== item.priceVnd ||
					migrationVariant.compareAtPrice !== item.compareAtPriceVnd)
			) {
				// Catalog wins: an admin price edit after migration is
				// never overwritten by re-running the migration; the
				// divergence is reported as a conflict instead.
				report.conflicts.push({
					slug: item.slug,
					reason: `catalog price ${migrationVariant.price} kept over CMS price ${item.priceVnd}`,
				})
			} else if (!migrationVariant && variants.length > 0) {
				report.conflicts.push({
					slug: item.slug,
					reason: "catalog variants already exist; CMS price not applied",
				})
			}
		}
		return changed ? "updated" : "unchanged"
	}

	async get(tenantId: string, productId: string): Promise<ProductRecord> {
		return this.withPublicVisibility(
			tenantId,
			await this.requireProduct(tenantId, productId),
		)
	}

	/**
	 * Platform P0 picker validation: does this tenant's catalog carry a
	 * variant (or product) with exactly this SKU?
	 */
	async hasVariantSku(tenantId: string, sku: string): Promise<boolean> {
		const variant = await this.products.findVariantBySku(tenantId, sku)
		if (variant) return true
		const page = await this.products.list(
			tenantId,
			{ search: sku },
			{ page: 1, pageSize: 50 },
		)
		return page.items.some(
			(product) => product.sku?.toLowerCase() === sku.toLowerCase(),
		)
	}

	async create(
		tenantId: string,
		input: { sku?: string; name: string } & ProductMasterDataInput,
		options?: CatalogCallOptions,
	): Promise<ProductRecord> {
		// PIM-01: the SKU is optional now — without one, the tenant's
		// generation rule mints the next free SKU. A supplied SKU keeps
		// the exact legacy behaviour (normalize + duplicate check).
		const sku =
			input.sku === undefined
				? await this.generateSku(tenantId, {
						categoryId: input.categoryId,
					})
				: normalizeSku(assertNonEmptyString(input.sku, "sku"))
		const name = assertNonEmptyString(input.name, "name")
		if (name.length > 150) throw new ApiError("INVALID_NAME", "name must be at most 150 characters", 400)
		if (await this.products.findBySku(tenantId, sku)) {
			throw new ApiError(
				"PRODUCT_SKU_TAKEN",
				`A product with SKU ${sku} already exists in this tenant`,
				409,
			)
		}
		assertConditionFields(input, input.condition ?? "new")
		const productType = assertProductType(input.productType)
		const buildSpec = assertBuildSpec(productType, input.buildSpec)
		const comboSpec = assertComboSpec(productType, input.comboSpec)
		const barcode = await this.resolveBarcodeOnCreate(
			tenantId,
			sku,
			input.barcode,
		)
		// STOREFRONT-01: an explicit permalink must be free; a derived
		// one (from the name, else the SKU) is suffixed until free so
		// creating a second "Áo thun" never fails on the slug alone.
		const slug =
			input.slug !== undefined && input.slug.trim() !== ""
				? await this.assertSlugFree(
						tenantId,
						assertProductSlug(input.slug),
					)
				: await this.deriveFreeSlug(tenantId, name, sku)
		const assertedStorefront = assertStorefront(input.storefront)
		const canonical = this.canonicalizeProductRefs(tenantId, {
			brandId: input.brandId,
			brandName: input.brandName,
			categoryId: input.categoryId,
			attributeValues: input.attributeValues,
			storefront: assertedStorefront,
		})
		const storefront = canonical.storefront
		await this.assertStorefrontReferences(tenantId, storefront)
		const created = await this.products.create({
			id: randomUUID(),
			tenantId,
			sku,
			name,
			status: "active",
			brandId: canonical.brandId,
			brandName: canonical.brandName,
			// Canonical category slug; the editor's multi-category list
			// keeps categoryId as the primary (first) category.
			categoryId: canonical.categoryId,
			attributeValues: assertAttributeValues(
				input.attributeValues,
				"attributeValues",
			),
			condition: input.condition,
			grading: input.grading,
			warrantyMonths: input.warrantyMonths,
			// "standard" stays absent on the record (the domain default).
			productType: productType === "standard" ? undefined : productType,
			buildSpec,
			barcode,
			baseUnit:
				input.baseUnit === undefined
					? undefined
					: assertNonEmptyString(input.baseUnit, "baseUnit"),
			unitConversions: assertUnitConversions(
				input.baseUnit,
				input.unitConversions,
			),
			comboSpec,
			slug,
			storefront,
		})
		this.audit(
			tenantId,
			options,
			"catalog.product.created",
			"catalog-product",
			created.id,
			undefined,
			this.productSnapshot(created),
			{ idd4: created.id, sku: created.sku },
		)
		return this.afterProductWrite(tenantId, created)
	}

	async update(
		tenantId: string,
		productId: string,
		patch: { sku?: string; name?: string } & ProductMasterDataInput,
		options?: CatalogCallOptions,
	): Promise<ProductRecord> {
		const product = await this.requireProduct(tenantId, productId)
		const before = this.productSnapshot(product)
		if (product.attributeValues !== undefined) {
			product.attributeValues = coerceStringAttributeMap(
				product.attributeValues,
			)
		}
		if (patch.name !== undefined)
			product.name = assertNonEmptyString(patch.name, "name")
			if (product.name.length > 150) throw new ApiError("INVALID_NAME", "name must be at most 150 characters", 400)
		if (patch.sku !== undefined) {
			const sku = normalizeSku(assertNonEmptyString(patch.sku, "sku"))
			if (sku !== product.sku) {
				// PIM-01: a SKU with transaction history is locked —
				// renaming it would orphan every movement and order
				// line that references it.
				await this.assertSkuEditable(tenantId, product.sku)
				const clash = await this.products.findBySku(tenantId, sku)
				if (clash && clash.id !== product.id) {
					throw new ApiError(
						"PRODUCT_SKU_TAKEN",
						`A product with SKU ${sku} already exists in this tenant`,
						409,
					)
				}
				product.sku = sku
			}
		}
		if (patch.barcode !== undefined) {
			product.barcode = await this.resolveBarcodeOnUpdate(
				tenantId,
				product.sku,
				patch.barcode,
				{ productId: product.id },
			)
		}
		if (patch.baseUnit !== undefined)
			product.baseUnit = assertNonEmptyString(patch.baseUnit, "baseUnit")
		if (patch.unitConversions !== undefined) {
			product.unitConversions = assertUnitConversions(
				patch.baseUnit ?? product.baseUnit,
				patch.unitConversions,
			)
		}
		// Brand/category canonicalisation runs with the storefront
		// patch below (one registry resolution for the whole write);
		// empty strings clear the reference.
		if (patch.attributeValues !== undefined) {
			product.attributeValues = assertAttributeValues(
				patch.attributeValues,
				"attributeValues",
			)
		}
		if (
			patch.condition !== undefined ||
			patch.grading !== undefined ||
			patch.warrantyMonths !== undefined
		) {
			assertConditionFields(
				patch,
				patch.condition ?? product.condition ?? "new",
			)
			if (patch.condition !== undefined) {
				product.condition = patch.condition
				// A record that becomes new no longer carries a grading.
				if (patch.condition === "new") product.grading = undefined
			}
			if (patch.grading !== undefined) product.grading = patch.grading
			if (patch.warrantyMonths !== undefined)
				product.warrantyMonths = patch.warrantyMonths
		}
		if (
			patch.productType !== undefined ||
			patch.buildSpec !== undefined ||
			patch.comboSpec !== undefined
		) {
			const productType = assertProductType(
				patch.productType ?? product.productType,
			)
			product.productType =
				productType === "standard" ? undefined : productType
			product.buildSpec = assertBuildSpec(
				productType,
				patch.buildSpec ?? product.buildSpec,
			)
			product.comboSpec = assertComboSpec(
				productType,
				patch.comboSpec ??
					(productType === "combo" ? product.comboSpec : undefined),
				product.comboSpec,
			)
		}
		if (patch.slug !== undefined) {
			product.slug =
				(typeof patch.slug !== "string" ? (() => { throw new ApiError("INVALID_SLUG", "slug must be a string", 400) })() : patch.slug.trim() === "")
					? await this.deriveFreeSlug(
							tenantId,
							product.name,
							product.sku,
							product.id,
						)
					: await this.assertSlugFree(
							tenantId,
							assertProductSlug(patch.slug),
							product.id,
						)
		}
		if (
			patch.storefront !== undefined ||
			patch.brandId !== undefined ||
			patch.brandName !== undefined ||
			patch.categoryId !== undefined ||
			patch.attributeValues !== undefined
		) {
			const asserted =
				patch.storefront !== undefined
					? assertStorefront(patch.storefront)
					: isPlainRecord(product.storefront)
						? product.storefront
						: undefined
			const canonical = this.canonicalizeProductRefs(tenantId, {
				brandId:
					patch.brandId !== undefined
						? patch.brandId
						: patch.brandName !== undefined &&
							  (typeof patch.brandName !== "string" || !patch.brandName.trim())
							? ""
							: typeof product.brandId === "string"
								? product.brandId
								: undefined,
				brandName:
					patch.brandName !== undefined
						? patch.brandName
						: typeof product.brandName === "string"
							? product.brandName
							: undefined,
				categoryId:
					patch.categoryId !== undefined
						? patch.categoryId
						: patch.storefront !== undefined
							? undefined
							: typeof product.categoryId === "string"
								? product.categoryId
								: undefined,
				attributeValues: product.attributeValues,
				storefront: asserted,
			})
			await this.assertStorefrontReferences(
				tenantId,
				canonical.storefront,
				product.id,
			)
			product.brandId = canonical.brandId
			product.brandName = canonical.brandName
			product.categoryId = canonical.categoryId
			product.storefront = canonical.storefront
		}
		const updated = await this.products.update(product)
		const after = this.productSnapshot(updated)
		const publishChanged = before.publishStatus !== after.publishStatus
		this.audit(
			tenantId,
			options,
			publishChanged
				? after.publishStatus === "published"
					? "catalog.product.published"
					: "catalog.product.unpublished"
				: "catalog.product.updated",
			"catalog-product",
			updated.id,
			before,
			after,
			{ idd4: updated.id, sku: updated.sku },
		)
		return this.afterProductWrite(tenantId, updated)
	}

	/** Soft delete: the record stays, flagged closed, and leaves list defaults. */
	async close(
		tenantId: string,
		productId: string,
		options?: CatalogCallOptions,
	): Promise<ProductRecord> {
		const product = await this.requireProduct(tenantId, productId)
		const before = this.productSnapshot(product)
		product.status = "closed"
		const updated = await this.products.update(product)
		this.audit(
			tenantId,
			options,
			"catalog.product.deleted",
			"catalog-product",
			updated.id,
			before,
			this.productSnapshot(updated),
			{ idd4: updated.id, sku: updated.sku, softDelete: true },
		)
		// Already saved: projection sync must not 500 the close.
		try {
			await this.syncSeoProjection(tenantId, updated)
		} catch (error) {
			catalogLogger.error("SEO projection sync failed after close", {
				tenantId,
				productId: updated.id,
				error: error instanceof Error ? error.message : String(error),
			})
		}
		return updated
	}

	// ── GAP-01 variants ─────────────────────────────────────────────────

	async listVariants(
		tenantId: string,
		productId: string,
	): Promise<ProductVariant[]> {
		await this.requireProduct(tenantId, productId)
		return this.products.listVariants(tenantId, productId)
	}

	async getVariant(
		tenantId: string,
		productId: string,
		variantId: string,
	): Promise<ProductVariant> {
		return this.requireVariant(tenantId, productId, variantId)
	}

	/**
	 * Variant SKUs share the tenant-wide SKU namespace with product SKUs:
	 * a SKU must resolve to exactly one sellable record per tenant, so a
	 * clash with either a product or another variant is rejected.
	 */
	async createVariant(
		tenantId: string,
		productId: string,
		input: {
			sku?: string
			attributes?: Record<string, string>
			price: number
			compareAtPrice?: number
			/** PIM-01: the variant's own scannable barcode. */
			barcode?: string
		} & VariantConditionInput &
			VariantStorefrontInput,
		options?: CatalogCallOptions,
	): Promise<ProductVariant> {
		const product = await this.requireProduct(tenantId, productId)
		// PIM-01: variants mint SKUs from the same generator (the
		// parent product's category rule applies), sharing the
		// tenant-wide namespace with products.
		const sku =
			input.sku === undefined
				? await this.generateSku(tenantId, {
						categoryId: product.categoryId,
					})
				: normalizeSku(assertNonEmptyString(input.sku, "sku"))
		if (
			(await this.products.findVariantBySku(tenantId, sku)) ||
			(await this.products.findBySku(tenantId, sku))
		) {
			throw new ApiError(
				"VARIANT_SKU_TAKEN",
				`A product or variant with SKU ${sku} already exists in this tenant`,
				409,
			)
		}
		assertConditionFields(input, input.condition ?? "new")
		const barcode = await this.resolveBarcodeOnCreate(
			tenantId,
			sku,
			input.barcode,
		)
		const variantStorefront = assertVariantStorefront(input)
		if (variantStorefront.isDefault) {
			await this.clearOtherDefaultVariants(tenantId, productId, "")
		}
		const created = await this.products.createVariant({
			id: randomUUID(),
			tenantId,
			productId,
			sku,
			attributes:
				assertAttributeValues(input.attributes, "attributes") ?? {},
			price: assertPrice(input.price, "price"),
			compareAtPrice:
				input.compareAtPrice === undefined
					? undefined
					: assertPrice(input.compareAtPrice, "compareAtPrice"),
			status: "active",
			condition: input.condition,
			grading: input.grading,
			warrantyMonths: input.warrantyMonths,
			barcode,
			image: variantStorefront.image,
			weightGrams: variantStorefront.weightGrams,
			isDefault: variantStorefront.isDefault,
		})
		if (created.isDefault) {
			await this.clearOtherDefaultVariants(
				tenantId,
				productId,
				created.id,
			)
		}
		await this.syncSeoProjection(tenantId, product)
		this.audit(
			tenantId,
			options,
			"catalog.variant.created",
			"catalog-variant",
			created.id,
			undefined,
			this.variantSnapshot(
				created,
				await this.stockFor(tenantId, created.sku),
			),
			{ idd4: created.id, productId, sku: created.sku },
		)
		return created
	}

	async updateVariant(
		tenantId: string,
		productId: string,
		variantId: string,
		patch: {
			sku?: string
			attributes?: Record<string, string>
			price?: number
			compareAtPrice?: number
			/** PIM-01: the variant's own scannable barcode. */
			barcode?: string
		} & VariantConditionInput &
			VariantStorefrontInput,
		options?: CatalogCallOptions,
	): Promise<ProductVariant> {
		const variant = await this.requireVariant(
			tenantId,
			productId,
			variantId,
		)
		const before = this.variantSnapshot(
			variant,
			await this.stockFor(tenantId, variant.sku),
		)
		if (patch.sku !== undefined) {
			const sku = normalizeSku(assertNonEmptyString(patch.sku, "sku"))
			if (sku !== variant.sku) {
				// PIM-01: the SKU-edit guard applies to variants too.
				await this.assertSkuEditable(tenantId, variant.sku)
				const variantClash = await this.products.findVariantBySku(
					tenantId,
					sku,
				)
				const productClash = await this.products.findBySku(
					tenantId,
					sku,
				)
				if (
					(variantClash && variantClash.id !== variant.id) ||
					productClash
				) {
					throw new ApiError(
						"VARIANT_SKU_TAKEN",
						`A product or variant with SKU ${sku} already exists in this tenant`,
						409,
					)
				}
				variant.sku = sku
			}
		}
		if (patch.barcode !== undefined) {
			variant.barcode = await this.resolveBarcodeOnUpdate(
				tenantId,
				variant.sku,
				patch.barcode,
				{ variantId: variant.id },
			)
		}
		if (patch.attributes !== undefined) {
			variant.attributes =
				assertAttributeValues(patch.attributes, "attributes") ?? {}
		}
		if (patch.price !== undefined)
			variant.price = assertPrice(patch.price, "price")
		if (patch.compareAtPrice !== undefined) {
			variant.compareAtPrice = assertPrice(
				patch.compareAtPrice,
				"compareAtPrice",
			)
		}
		if (
			patch.condition !== undefined ||
			patch.grading !== undefined ||
			patch.warrantyMonths !== undefined
		) {
			assertConditionFields(
				patch,
				patch.condition ?? variant.condition ?? "new",
			)
			if (patch.condition !== undefined) {
				variant.condition = patch.condition
				if (patch.condition === "new") variant.grading = undefined
			}
			if (patch.grading !== undefined) variant.grading = patch.grading
			if (patch.warrantyMonths !== undefined)
				variant.warrantyMonths = patch.warrantyMonths
		}
		if (
			patch.image !== undefined ||
			patch.weightGrams !== undefined ||
			patch.isDefault !== undefined
		) {
			const variantStorefront = assertVariantStorefront(patch)
			if (patch.image !== undefined)
				variant.image = variantStorefront.image
			if (patch.weightGrams !== undefined)
				variant.weightGrams = variantStorefront.weightGrams
			if (patch.isDefault !== undefined)
				variant.isDefault = variantStorefront.isDefault
		}
		if (variant.isDefault) {
			await this.clearOtherDefaultVariants(tenantId, productId, variant.id)
		}
		const updated = await this.products.updateVariant(variant)
		await this.syncSeoProjection(
			tenantId,
			await this.requireProduct(tenantId, productId),
		)
		const after = this.variantSnapshot(
			updated,
			await this.stockFor(tenantId, updated.sku),
		)
		this.audit(
			tenantId,
			options,
			before.priceVnd !== after.priceVnd
				? "catalog.variant.price-changed"
				: "catalog.variant.updated",
			"catalog-variant",
			updated.id,
			before,
			after,
			{ idd4: updated.id, productId, sku: updated.sku },
		)
		return updated
	}

	/** STOREFRONT-01: at most one default variation per product. */
	private async clearOtherDefaultVariants(
		tenantId: string,
		productId: string,
		keepVariantId: string,
	): Promise<void> {
		const variants = await this.products.listVariants(tenantId, productId)
		for (const other of variants) {
			if (other.id !== keepVariantId && other.isDefault) {
				other.isDefault = undefined
				await this.products.updateVariant(other)
			}
		}
	}

	/** Soft delete, mirroring product close semantics. */
	async closeVariant(
		tenantId: string,
		productId: string,
		variantId: string,
		options?: CatalogCallOptions,
	): Promise<ProductVariant> {
		const variant = await this.requireVariant(
			tenantId,
			productId,
			variantId,
		)
		const before = this.variantSnapshot(
			variant,
			await this.stockFor(tenantId, variant.sku),
		)
		variant.status = "closed"
		const updated = await this.products.updateVariant(variant)
		await this.syncSeoProjection(
			tenantId,
			await this.requireProduct(tenantId, productId),
		)
		this.audit(
			tenantId,
			options,
			"catalog.variant.deleted",
			"catalog-variant",
			updated.id,
			before,
			this.variantSnapshot(
				updated,
				await this.stockFor(tenantId, updated.sku),
			),
			{ idd4: updated.id, productId, sku: updated.sku, softDelete: true },
		)
		return updated
	}

	// ── GAP-15: faceted search ──────────────────────────────────────

	/**
	 * Faceted search over the tenant's sellable items (active variants
	 * of active products — variants carry the price, GAP-01). Facet
	 * counts follow the standard rule: the counts of one dimension
	 * are computed over the items matching every OTHER dimension, so
	 * the selected dimension stays fully visible. Sorting is
	 * deterministic (price/name with SKU as the tiebreak).
	 */
	async facetedSearch(
		tenantId: string,
		query: FacetedSearchQuery = {},
	): Promise<FacetedSearchResult> {
		if (query.sort !== undefined && !FACET_SORTS.includes(query.sort)) {
			throw new ApiError(
				"INVALID_SORT",
				`sort must be one of: ${FACET_SORTS.join(", ")}`,
				400,
			)
		}
		if (
			query.condition !== undefined &&
			!PRODUCT_CONDITIONS.includes(query.condition)
		) {
			throw new ApiError(
				"INVALID_CONDITION",
				`condition must be one of: ${PRODUCT_CONDITIONS.join(", ")}`,
				400,
			)
		}
		// Category/brand filters accept slug or legacy UUID alike.
		const resolveRefs = (
			kind: ProductTaxonomyKind,
			refs: string[] | undefined,
		): string[] | undefined =>
			refs?.flatMap((ref) => {
				try {
					const item = this.resolveTaxonomyRef(tenantId, kind, ref, {
						autoRegister: false,
					})
					return kind === "categories"
						? this.categorySubtreeSlugs(tenantId, item.slug)
						: [item.slug]
				} catch {
					return [ref]
				}
			})
		query = {
			...query,
			categoryIds: resolveRefs("categories", query.categoryIds),
			brands: resolveRefs("brands", query.brands),
		}
		const items = await this.collectFacetItems(tenantId)
		const facets = this.computeFacets(items, query)
		const matched = items.filter((item) =>
			this.matchesFacetQuery(item, query),
		)
		const sort = query.sort ?? "name-asc"
		matched.sort((a, b) => {
			if (sort === "price-asc")
				return a.price - b.price || (a.sku < b.sku ? -1 : 1)
			if (sort === "price-desc")
				return b.price - a.price || (a.sku < b.sku ? -1 : 1)
			if (sort === "name-desc")
				return b.name.localeCompare(a.name) || (a.sku < b.sku ? -1 : 1)
			return a.name.localeCompare(b.name) || (a.sku < b.sku ? -1 : 1)
		})
		const page = parsePageQuery({
			page: query.page,
			pageSize: query.pageSize,
		})
		const result = paginate(
			matched.slice(
				(page.page - 1) * page.pageSize,
				page.page * page.pageSize,
			),
			matched.length,
			page,
		)
		return {
			items: result.items,
			total: result.total,
			page: result.page,
			pageSize: result.pageSize,
			facets,
		}
	}

	/** The facet index alone (same computation, no item page). */
	async getFacets(
		tenantId: string,
		query: FacetedSearchQuery = {},
	): Promise<{ facets: FacetGroup[]; total: number }> {
		const result = await this.facetedSearch(tenantId, {
			...query,
			page: 1,
			pageSize: 1,
		})
		return { facets: result.facets, total: result.total }
	}

	private async collectFacetItems(
		tenantId: string,
	): Promise<FacetedSearchItem[]> {
		// Batch variants + stock: two passes total, not one query per
		// product and one balance lookup per variant.
		const products: ProductRecord[] = []
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{ status: "active" },
				{ page, pageSize: 200 },
			)
			products.push(...result.items)
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
		const variantsByProduct = await this.variantsForProducts(
			tenantId,
			products.map((product) => product.id),
		)
		const skus = products.flatMap((product) =>
			(variantsByProduct.get(product.id) ?? [])
				.filter((variant) => isPublicVariant(variant))
				.map((variant) => variant.sku),
		)
		const stock = await this.stockQuantities(tenantId, skus)
		const items: FacetedSearchItem[] = []
		for (const product of products) {
			for (const variant of variantsByProduct.get(product.id) ?? []) {
				if (variant.status !== "active") continue
				items.push({
					productId: product.id,
					variantId: variant.id,
					sku: variant.sku,
					name: product.name,
					brandId: product.brandId,
					brandName: product.brandName,
					categoryId: product.categoryId,
					price: variant.price,
					compareAtPrice: variant.compareAtPrice,
					condition: variant.condition ?? product.condition ?? "new",
					grading: variant.grading ?? product.grading,
					// Read API (incl. read-only viewer/demo roles):
					// never expose cost/stockState/seed internals.
					attributes: sanitizePublicAttributes({
						...(product.attributeValues ?? {}),
						...variant.attributes,
					}),
					availableQuantity: stock.has(variant.sku)
						? (stock.get(variant.sku) ?? null)
						: null,
				})
			}
		}
		return items
	}

	private matchesFacetQuery(
		item: FacetedSearchItem,
		query: FacetedSearchQuery,
		except?: string,
	): boolean {
		if (!matchesSearch(query.q, item.name, item.sku)) return false
		if (
			except !== "category" &&
			query.categoryIds !== undefined &&
			query.categoryIds.length > 0 &&
			(item.categoryId === undefined ||
				!query.categoryIds.includes(item.categoryId))
		)
			return false
		if (
			except !== "brand" &&
			query.brands !== undefined &&
			query.brands.length > 0 &&
			!query.brands.includes(item.brandId ?? "") &&
			!query.brands.some(
				(brand) =>
					normalizeSearchText(brand) ===
					normalizeSearchText(item.brandName ?? ""),
			)
		)
			return false
		if (
			except !== "condition" &&
			query.condition !== undefined &&
			item.condition !== query.condition
		)
			return false
		if (query.priceMin !== undefined && item.price < query.priceMin)
			return false
		if (query.priceMax !== undefined && item.price > query.priceMax)
			return false
		if (
			query.inStock === true &&
			(item.availableQuantity === null || item.availableQuantity <= 0)
		)
			return false
		for (const [key, values] of Object.entries(query.attributes ?? {})) {
			if (except === `attr:${key}`) continue
			if (values.length === 0) continue
			const value = item.attributes[key]
			if (
				value === undefined ||
				!values.some(
					(candidate) =>
						normalizeSearchText(candidate) ===
						normalizeSearchText(value),
				)
			)
				return false
		}
		return true
	}

	private computeFacets(
		items: FacetedSearchItem[],
		query: FacetedSearchQuery,
	): FacetGroup[] {
		const groups: FacetGroup[] = []
		const countBy = (
			subset: FacetedSearchItem[],
			keyOf: (item: FacetedSearchItem) => string | undefined,
		): FacetValueCount[] => {
			const counts = new Map<string, number>()
			for (const item of subset) {
				const value = keyOf(item)
				if (value === undefined) continue
				counts.set(value, (counts.get(value) ?? 0) + 1)
			}
			return [...counts.entries()]
				.map(([value, count]) => ({ value, count }))
				.sort(
					(a, b) => b.count - a.count || (a.value < b.value ? -1 : 1),
				)
		}
		groups.push({
			key: "category",
			values: countBy(
				items.filter((item) =>
					this.matchesFacetQuery(item, query, "category"),
				),
				(item) => item.categoryId,
			),
		})
		groups.push({
			key: "brand",
			values: countBy(
				items.filter((item) =>
					this.matchesFacetQuery(item, query, "brand"),
				),
				(item) => item.brandName ?? item.brandId,
			),
		})
		groups.push({
			key: "condition",
			values: countBy(
				items.filter((item) =>
					this.matchesFacetQuery(item, query, "condition"),
				),
				(item) => item.condition,
			),
		})
		const attributeKeys = new Set<string>()
		for (const item of items) {
			for (const key of Object.keys(item.attributes))
				attributeKeys.add(key)
		}
		for (const key of [...attributeKeys].sort()) {
			groups.push({
				key: `attr:${key}`,
				values: countBy(
					items.filter((item) =>
						this.matchesFacetQuery(item, query, `attr:${key}`),
					),
					(item) => item.attributes[key],
				),
			})
		}
		return groups
	}

	// ── P0-3MANG: public catalog (MER Tech storefront, read-only) ──

	/**
	 * Public MER Tech product list for one tenant. Fail-closed gate
	 * (public-catalog-policy): active + EXPLICITLY published + MER
	 * Tech category + not seed/demo + a priced sellable variant.
	 * Absent publishStatus is unpublished — seed rows created without
	 * a storefront profile can never become public listings again
	 * (2026-12-21: 428 seeded grocery/fashion/F&B rows on /mer-tech).
	 * Price/stock come from sellable variants and the wired inventory
	 * lookup; unknown stock stays null, internal fields never leave.
	 */
	async publicCatalogList(
		tenantId: string,
		query: PublicCatalogQuery = {},
	): Promise<PaginatedResult<PublicCatalogProduct>> {
		const parsed = this.parsePublicCatalogQuery(query)
		const views = await this.collectPublicCatalog(tenantId, parsed)
		const rows = views
			.filter((view) =>
				this.matchesPublicCatalogQuery(tenantId, view, parsed),
			)
			.sort((a, b) => this.comparePublicCatalog(a, b, parsed.sort))
		const page = parsePageQuery({
			page: query.page,
			pageSize: query.pageSize,
		})
		return paginate(
			rows.slice(
				(page.page - 1) * page.pageSize,
				page.page * page.pageSize,
			),
			rows.length,
			page,
		)
	}

	/**
	 * Public detail by permalink slug. Anything outside the public
	 * gate (draft/pending/archived, seed/demo, non-Tech category, no
	 * sellable variant) is the same 404 as a missing product, so old
	 * demo URLs die cleanly instead of rendering fake listings.
	 */
	async publicCatalogDetail(
		tenantId: string,
		slug: string,
	): Promise<PublicCatalogProduct> {
		const wanted = typeof slug === "string" ? slug.trim().toLowerCase() : ""
		if (!wanted || wanted.length > 220) {
			throw new ApiError("PRODUCT_NOT_FOUND", "Product not found", 404, {
				slug: wanted,
			})
		}
		const tenant = this.ensureBootstrapped(tenantId)
		// Direct slug lookup (indexed), never a whole-catalog scan.
		let product = await this.findProductBySlug(tenantId, wanted)
		if (!product) {
			const bySku = await this.products.findBySku(
				tenantId,
				wanted.toUpperCase(),
			)
			if (bySku && (bySku.slug ?? "").toLowerCase() === wanted) {
				product = bySku
			} else if (bySku && !bySku.slug) {
				product = bySku
			}
		}
		if (!product || !this.isPublicTechProduct(tenant, product)) {
			throw new ApiError("PRODUCT_NOT_FOUND", "Product not found", 404, {
				slug: wanted,
			})
		}
		const [view] = await this.publicCatalogViews(tenantId, [product])
		if (!view) {
			throw new ApiError("PRODUCT_NOT_FOUND", "Product not found", 404, {
				slug: wanted,
			})
		}
		return view
	}

	/**
	 * Sitemap slugs: exactly the products the public detail would
	 * serve (same gate, incl. a sellable variant and seo.index), so
	 * the sitemap never advertises a demo/dead URL. DB-filtered
	 * paging + one batch variant load per page — no N+1 at seed
	 * volume.
	 */
	async publicCatalogSlugs(
		tenantId: string,
	): Promise<{ slug: string; updatedAt?: number }[]> {
		const tenant = this.ensureBootstrapped(tenantId)
		const bySlug = this.categoryBySlugMap(tenant)
		const rows: { slug: string; updatedAt?: number }[] = []
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{ status: "active", explicitPublishStatus: "published" },
				{ page, pageSize: 200 },
			)
			const eligible = result.items.filter(
				(product) =>
					this.isPublicTechProduct(tenant, product, bySlug) &&
					product.storefront?.seo?.index !== false,
			)
			const variantsByProduct = await this.variantsForProducts(
				tenantId,
				eligible.map((product) => product.id),
			)
			for (const product of eligible) {
				const sellable = (variantsByProduct.get(product.id) ?? []).some(
					(variant) => isPublicVariant(variant),
				)
				if (!sellable) continue
				const slug =
					product.slug ??
					(slugifyProductName(product.name) ||
						product.sku.toLowerCase())
				if (slug) rows.push({ slug, updatedAt: product.updatedAt })
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
			if (page > 100) break
		}
		return rows.sort((a, b) => a.slug.localeCompare(b.slug))
	}

	/**
	 * Public taxonomy for MER Tech filters: the Tech category tree
	 * only, and brands/tags/collections/labels actually used by
	 * gate-passing products — seed industries and their brands never
	 * surface as storefront filters.
	 */
	async publicTaxonomy(tenantId: string): Promise<{
		categories: Omit<ProductTaxonomyItem, "tenantId">[]
		brands: Omit<ProductTaxonomyItem, "tenantId">[]
		tags: Omit<ProductTaxonomyItem, "tenantId">[]
		collections: Omit<ProductTaxonomyItem, "tenantId">[]
		labels: Omit<ProductTaxonomyItem, "tenantId">[]
	}> {
		const tenant = this.ensureBootstrapped(tenantId)
		const bySlug = this.categoryBySlugMap(tenant)
		const categories = this.listTaxonomyItems(
			tenantId,
			"categories",
		).filter((item) => isMerTechCategory(item, bySlug))
		const views = await this.collectPublicCatalog(tenantId, {
			inStock: false,
			sort: "newest",
		})
		const usedBrands = new Set(
			views.flatMap((view) =>
				[view.brandSlug, view.brandId].filter(
					(value): value is string => value !== undefined,
				),
			),
		)
		const usedTags = new Set(views.flatMap((view) => view.tags))
		const usedCollections = new Set(
			views.flatMap((view) => view.collectionSlugs),
		)
		const usedLabels = new Set(views.flatMap((view) => view.labelSlugs))
		// Public allowlist: never leak the internal tenantId UUID.
		const pub = (
			items: ProductTaxonomyItem[],
		): Omit<ProductTaxonomyItem, "tenantId">[] =>
			items.map(({ tenantId: _tenantId, ...rest }) => rest)
		return {
			categories: pub(categories),
			brands: pub(
				this.listTaxonomyItems(tenantId, "brands").filter((item) =>
					usedBrands.has(item.slug),
				),
			),
			tags: pub(
				this.listTaxonomyItems(tenantId, "tags").filter((item) =>
					usedTags.has(item.slug),
				),
			),
			collections: pub(
				this.listTaxonomyItems(tenantId, "collections").filter((item) =>
					usedCollections.has(item.slug),
				),
			),
			labels: pub(
				this.listTaxonomyItems(tenantId, "labels").filter((item) =>
					usedLabels.has(item.slug),
				),
			),
		}
	}

	private parsePublicCatalogQuery(query: PublicCatalogQuery): {
		q?: string
		category?: string
		brand?: string
		condition?: ProductCondition
		priceMin?: number
		priceMax?: number
		inStock: boolean
		sort: string
	} {
		const invalid = (field: string, message: string) =>
			new ApiError("VALIDATION_FAILED", message, 400, {
				fields: [{ field, code: "INVALID_VALUE", message }],
			})
		const text = (value: unknown, field: string, max: number) => {
			if (value === undefined || value === null || value === "")
				return undefined
			if (typeof value !== "string" || value.trim().length > max) {
				throw invalid(
					field,
					`${field} must be text of at most ${max} characters`,
				)
			}
			return value.trim()
		}
		const sort = text(query.sort, "sort", 20) ?? "newest"
		if (
			!PUBLIC_CATALOG_SORTS.includes(
				sort as (typeof PUBLIC_CATALOG_SORTS)[number],
			)
		) {
			throw invalid(
				"sort",
				`sort must be one of: ${PUBLIC_CATALOG_SORTS.join(", ")}`,
			)
		}
		const condition = text(query.condition, "condition", 20)
		if (
			condition !== undefined &&
			!PRODUCT_CONDITIONS.includes(condition as ProductCondition)
		) {
			throw invalid(
				"condition",
				`condition must be one of: ${PRODUCT_CONDITIONS.join(", ")}`,
			)
		}
		const priceBound = (value: unknown, field: string) => {
			if (value === undefined || value === null || value === "")
				return undefined
			const amount = typeof value === "number" ? value : Number(value)
			if (
				!Number.isInteger(amount) ||
				amount < 0 ||
				amount > 1_000_000_000_000
			) {
				throw invalid(
					field,
					`${field} must be a non-negative integer (VND)`,
				)
			}
			return amount
		}
		const priceMin = priceBound(query.priceMin, "priceMin")
		const priceMax = priceBound(query.priceMax, "priceMax")
		if (
			priceMin !== undefined &&
			priceMax !== undefined &&
			priceMin > priceMax
		) {
			throw invalid("priceMax", "priceMax must be at least priceMin")
		}
		return {
			q: text(query.q, "q", 200),
			category: text(query.category, "category", 120),
			brand: text(query.brand, "brand", 120),
			condition: condition as ProductCondition | undefined,
			priceMin,
			priceMax,
			inStock:
				query.inStock === true || (query.inStock as unknown) === "true",
			sort,
		}
	}

	private async collectPublicCatalog(
		tenantId: string,
		parsed: ReturnType<ManageProducts["parsePublicCatalogQuery"]>,
	): Promise<PublicCatalogProduct[]> {
		const tenant = this.ensureBootstrapped(tenantId)
		// Structured filters run in the repository (SQL WHERE); only
		// price/stock/sort — which need variants — finish in memory,
		// over the already-filtered set with batch variant/stock loads.
		const filter: ProductListFilter = {
			status: "active",
			// Explicit publish only: the SQL filter already drops every
			// seed/legacy row (no storefront profile) before paging.
			explicitPublishStatus: "published",
			search: parsed.q,
			condition: parsed.condition,
		}
		if (parsed.category) {
			try {
				const category = this.resolveTaxonomyRef(
					tenant,
					"categories",
					parsed.category,
					{ autoRegister: false },
				)
				filter.categoryRefs = [
					...this.categorySubtreeSlugs(tenant, category.slug),
					category.id,
				]
			} catch {
				filter.categoryRefs = [parsed.category]
			}
		}
		if (parsed.brand) {
			try {
				const brand = this.resolveTaxonomyRef(
					tenant,
					"brands",
					parsed.brand,
					{
						autoRegister: false,
					},
				)
				filter.brandRefs = [brand.slug, brand.name, brand.id]
			} catch {
				filter.brandRefs = [parsed.brand]
			}
		}
		const products: ProductRecord[] = []
		let page = 1
		for (;;) {
			const result = await this.products.list(tenantId, filter, {
				page,
				pageSize: 200,
			})
			products.push(...result.items)
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
		// Tech-category + seed/demo gate before any variant/stock load,
		// so a tenant full of seeded rows costs no variant queries.
		const bySlug = this.categoryBySlugMap(tenant)
		const eligible = products.filter((product) =>
			this.isPublicTechProduct(tenant, product, bySlug),
		)
		return this.publicCatalogViews(tenantId, eligible)
	}

	private async publicCatalogViews(
		tenantId: string,
		products: ProductRecord[],
	): Promise<PublicCatalogProduct[]> {
		const tenant = this.ensureBootstrapped(tenantId)
		const variantsByProduct = await this.variantsForProducts(
			tenantId,
			products.map((product) => product.id),
		)
		const skus = products.flatMap((product) =>
			(variantsByProduct.get(product.id) ?? [])
				.filter((variant) => variant.status === "active")
				.map((variant) => variant.sku),
		)
		const stock = await this.stockQuantities(tenantId, skus)
		// Related/up-sell/cross-sell slugs resolved in one batch.
		const linkedIds = new Set<string>()
		for (const product of products) {
			for (const id of [
				...(product.storefront?.relatedProductIds ?? []),
				...(product.storefront?.upSellProductIds ?? []),
				...(product.storefront?.crossSellProductIds ?? []),
			]) {
				linkedIds.add(id)
			}
		}
		// Related/up-sell/cross-sell may only point at products that
		// pass the same public gate — never a demo/draft slug.
		const bySlug = this.categoryBySlugMap(tenant)
		const slugById = new Map<string, string>()
		for (const product of products) {
			if (product.slug) slugById.set(product.id, product.slug)
		}
		const missing = [...linkedIds].filter((id) => !slugById.has(id))
		for (let start = 0; start < missing.length; start += 32) {
			const chunk = missing.slice(start, start + 32)
			const rows = await Promise.all(
				chunk.map((id) => this.products.getById(tenantId, id)),
			)
			for (const row of rows) {
				if (
					row?.slug &&
					this.isPublicTechProduct(tenant, row, bySlug)
				) {
					slugById.set(row.id, row.slug)
				}
			}
		}
		const resolveSlugs = (ids: string[] | undefined): string[] =>
			(ids ?? [])
				.map((id) => slugById.get(id))
				.filter((slug): slug is string => slug !== undefined)
		const taxonomyName = (kind: ProductTaxonomyKind, ref: string): string =>
			this.findTaxonomyBySlug(tenant, kind, ref)?.name ??
			this.findTaxonomyById(tenant, ref)?.name ??
			ref
		const taxonomySlug = (kind: ProductTaxonomyKind, ref: string): string =>
			this.findTaxonomyBySlug(tenant, kind, ref)?.slug ??
			this.findTaxonomyById(tenant, ref)?.slug ??
			ref

		const views: PublicCatalogProduct[] = []
		for (const product of products) {
			const variants: PublicCatalogVariant[] = []
			for (const variant of variantsByProduct.get(product.id) ?? []) {
				// Sellable only: active, priced, not seed/demo, not
				// expired/damaged. Attributes are sanitised — costPrice,
				// stockState and other internal fields never leave.
				if (!isPublicVariant(variant)) continue
				variants.push({
					id: variant.id,
					sku: variant.sku,
					attributes: sanitizePublicAttributes(variant.attributes),
					priceVnd: variant.price,
					compareAtPriceVnd: variant.compareAtPrice ?? null,
					condition: variant.condition ?? product.condition ?? "new",
					grading: variant.grading ?? product.grading,
					warrantyMonths:
						variant.warrantyMonths ?? product.warrantyMonths,
					image: variant.image,
					isDefault: variant.isDefault === true,
					availableQuantity: stock.has(variant.sku)
						? (stock.get(variant.sku) ?? null)
						: null,
				})
			}
			variants.sort(
				(a, b) =>
					Number(b.isDefault) - Number(a.isDefault) ||
					a.priceVnd - b.priceVnd ||
					a.sku.localeCompare(b.sku),
			)
			const cheapest = variants.reduce<PublicCatalogVariant | undefined>(
				(best, variant) =>
					!best || variant.priceVnd < best.priceVnd ? variant : best,
				undefined,
			)
			const knownStock =
				variants.length > 0 &&
				variants.every((variant) => variant.availableQuantity !== null)
			const availableQuantity = knownStock
				? variants.reduce(
						(sum, variant) =>
							sum + (variant.availableQuantity ?? 0),
						0,
					)
				: null
			const storefront = product.storefront
			const categoryRefs = [
				...new Set([
					...(product.categoryId ? [product.categoryId] : []),
					...(storefront?.categoryIds ?? []),
				]),
			]
			const directCategorySlugs = [
				...new Set(
					categoryRefs.map((ref) => taxonomySlug("categories", ref)),
				),
			]
			// Ancestors included so storefront filters/breadcrumbs by a
			// parent slug (linh-kien) match child-category products.
			const categorySlugs = [...directCategorySlugs]
			for (const slug of directCategorySlugs) {
				let current = this.findTaxonomyBySlug(
					tenant,
					"categories",
					slug,
				)
				const seen = new Set<string>([slug])
				while (current?.parentSlug && !seen.has(current.parentSlug)) {
					seen.add(current.parentSlug)
					if (!categorySlugs.includes(current.parentSlug)) {
						categorySlugs.push(current.parentSlug)
					}
					current = this.findTaxonomyBySlug(
						tenant,
						"categories",
						current.parentSlug,
					)
				}
			}
			// No sellable variant = not a public listing (no fake
			// price/stock page for an unpriced or expired product).
			if (variants.length === 0) continue
			const primarySlug = directCategorySlugs[0]
			const tagSlugs = (storefront?.tagIds ?? [])
				.map((ref) => taxonomySlug("tags", ref))
				.filter(
					(slug) =>
						!["demo-nganh-hang", "demo", "seed"].includes(slug),
				)
			const rating = this.ratingSummarySync(tenant, product.id)
			views.push({
				id: product.id,
				slug:
					product.slug ??
					(slugifyProductName(product.name) ||
						product.sku.toLowerCase()),
				sku: product.sku,
				name: product.name,
				brandId: product.brandId,
				brandName: product.brandName,
				brandSlug: product.brandId
					? taxonomySlug("brands", product.brandId)
					: undefined,
				categoryId: product.categoryId,
				categoryIds: categoryRefs,
				categorySlugs,
				categorySlug: primarySlug,
				categoryName: primarySlug
					? taxonomyName("categories", primarySlug)
					: undefined,
				condition: product.condition ?? "new",
				grading: product.grading,
				warrantyMonths: product.warrantyMonths,
				productType: product.productType ?? "standard",
				description: storefront?.description,
				content: storefront?.content,
				featuredImage: storefront?.featuredImage,
				galleryImages: storefront?.galleryImages ?? [],
				tags: tagSlugs,
				tagNames: tagSlugs.map((slug) => taxonomyName("tags", slug)),
				isFeatured: storefront?.isFeatured === true,
				collectionSlugs: (storefront?.collectionIds ?? []).map((ref) =>
					taxonomySlug("collections", ref),
				),
				labelSlugs: (storefront?.labelIds ?? []).map((ref) =>
					taxonomySlug("labels", ref),
				),
				relatedSlugs: resolveSlugs(storefront?.relatedProductIds),
				upSellSlugs: resolveSlugs(storefront?.upSellProductIds),
				crossSellSlugs: resolveSlugs(storefront?.crossSellProductIds),
				rating: {
					average: rating.average,
					count: rating.approvedCount,
				},
				attributes: sanitizePublicAttributes(product.attributeValues, [
					"brand",
					"category",
					"tags",
					"description",
				]),
				priceVnd: cheapest ? cheapest.priceVnd : null,
				compareAtPriceVnd: cheapest?.compareAtPriceVnd ?? null,
				availableQuantity,
				stockStatus:
					availableQuantity === null
						? "unknown"
						: availableQuantity > 0
							? "in-stock"
							: "out-of-stock",
				variants,
				seo: storefront?.seo,
				faqs: storefront?.faqs ?? [],
				createdAt: product.createdAt,
				updatedAt: product.updatedAt,
			})
		}
		return views
	}

	private matchesPublicCatalogQuery(
		tenantId: string,
		view: PublicCatalogProduct,
		query: ReturnType<ManageProducts["parsePublicCatalogQuery"]>,
	): boolean {
		// q/category/brand/condition already filtered in the repository;
		// re-checking category/brand here keeps legacy rows (UUID refs
		// the SQL filter could not map) honest instead of leaking.
		if (query.category) {
			const wanted = normalizeSearchText(query.category)
			const matches = [...view.categorySlugs, ...view.categoryIds].some(
				(ref) => normalizeSearchText(ref) === wanted,
			)
			// Subtree matches arrive via categoryRefs expansion; a view
			// whose category is a descendant of the wanted slug matches.
			let wantedSlug = wanted
			try {
				wantedSlug = this.resolveTaxonomyRef(
					tenantId,
					"categories",
					query.category,
					{ autoRegister: false },
				).slug
			} catch {
				// Unknown category: only exact legacy refs can match.
			}
			const subtree =
				!matches &&
				view.categorySlugs.some((slug) =>
					this.categorySubtreeSlugs(tenantId, wantedSlug).includes(
						slug,
					),
				)
			if (!matches && !subtree) return false
		}
		if (query.brand) {
			const wanted = normalizeSearchText(query.brand)
			if (
				normalizeSearchText(view.brandName ?? "") !== wanted &&
				normalizeSearchText(view.brandId ?? "") !== wanted &&
				normalizeSearchText(view.brandSlug ?? "") !== wanted
			)
				return false
		}
		if (query.condition && view.condition !== query.condition) return false
		if (
			query.priceMin !== undefined &&
			(view.priceVnd === null || view.priceVnd < query.priceMin)
		) {
			return false
		}
		if (
			query.priceMax !== undefined &&
			(view.priceVnd === null || view.priceVnd > query.priceMax)
		) {
			return false
		}
		if (
			query.inStock &&
			(view.availableQuantity === null || view.availableQuantity <= 0)
		) {
			return false
		}
		return true
	}

	private comparePublicCatalog(
		a: PublicCatalogProduct,
		b: PublicCatalogProduct,
		sort: string,
	): number {
		if (sort === "price-asc" || sort === "price-desc") {
			const direction = sort === "price-asc" ? 1 : -1
			if (a.priceVnd === null && b.priceVnd === null)
				return a.slug.localeCompare(b.slug)
			if (a.priceVnd === null) return 1
			if (b.priceVnd === null) return -1
			return (
				(a.priceVnd - b.priceVnd) * direction ||
				a.slug.localeCompare(b.slug)
			)
		}
		if (sort === "name-asc" || sort === "name-desc") {
			const direction = sort === "name-asc" ? 1 : -1
			return (
				(a.name ?? a.slug ?? "").localeCompare(b.name ?? b.slug ?? "") * direction ||
				a.slug.localeCompare(b.slug)
			)
		}
		return (
			Number(b.isFeatured) - Number(a.isFeatured) ||
			(b.createdAt ?? 0) - (a.createdAt ?? 0) ||
			a.slug.localeCompare(b.slug)
		)
	}

	// ── GAP-16: build-to-order evaluation ───────────────────────────

	/**
	 * Quotes a customer build against a configurable-build product:
	 * resolves every selected component SKU through the catalog
	 * (variant price + merged attributes + warranty months) and runs
	 * the spec's compatibility rules. The same evaluation backs the
	 * catalog quote endpoint and the POS build-order flow, so a build
	 * can never be priced one way and sold another.
	 */
	async evaluateBuildQuote(
		tenantId: string,
		productId: string,
		selections: BuildSelection[],
	): Promise<BuildEvaluation & { product: ProductRecord }> {
		const product = await this.requireProduct(tenantId, productId)
		if (
			(product.productType ?? "standard") !== "configurable-build" ||
			!product.buildSpec
		) {
			throw new ApiError(
				"NOT_A_BUILD_PRODUCT",
				`Product ${product.sku} is not a configurable-build product`,
				400,
			)
		}
		const resolved = new Map<string, BuildComponent>()
		for (const selection of selections) {
			if (resolved.has(selection.sku)) continue
			const component = await this.resolveBuildComponent(
				tenantId,
				selection.sku,
			)
			if (component) resolved.set(selection.sku, component)
		}
		const evaluation = evaluateBuild(product.buildSpec, selections, (sku) =>
			resolved.get(sku),
		)
		return { ...evaluation, product }
	}

	/** Resolves one component SKU to its priced catalog component. */
	async resolveBuildComponent(
		tenantId: string,
		sku: string,
	): Promise<BuildComponent | undefined> {
		const normalized = normalizeSku(assertNonEmptyString(sku, "sku"))
		const variant = await this.products.findVariantBySku(
			tenantId,
			normalized,
		)
		if (variant) {
			const product = await this.products.getById(
				tenantId,
				variant.productId,
			)
			return {
				sku: variant.sku,
				price: variant.price,
				attributes: {
					...(product?.attributeValues ?? {}),
					...variant.attributes,
				},
				warrantyMonths:
					variant.warrantyMonths ?? product?.warrantyMonths,
			}
		}
		// A bare product SKU carries no price in this catalog (variants
		// are priced), so it can never be a build component.
		return undefined
	}

	/**
	 * GAP-13: resolve one SKU to its condition data — product first,
	 * then variant (SKUs share one tenant namespace, so at most one of
	 * them can match). Returns undefined when the SKU is unknown to the
	 * catalog; callers (the INV new/used stock split) then fall back to
	 * their own convention. Absent condition fields mean "new".
	 */
	async resolveSkuCondition(
		tenantId: string,
		sku: string,
	): Promise<
		| {
				condition: ProductCondition
				grading?: UsedGrade
				warrantyMonths?: number
		  }
		| undefined
	> {
		const normalized = normalizeSku(assertNonEmptyString(sku, "sku"))
		const product = await this.products.findBySku(tenantId, normalized)
		if (product) {
			return {
				condition: product.condition ?? "new",
				grading: product.grading,
				warrantyMonths: product.warrantyMonths,
			}
		}
		const variant = await this.products.findVariantBySku(
			tenantId,
			normalized,
		)
		if (variant) {
			return {
				condition: variant.condition ?? "new",
				grading: variant.grading,
				warrantyMonths: variant.warrantyMonths,
			}
		}
		return undefined
	}

	/**
	 * Phase-2 Batch 10: resolve one SKU to the catalog facts the
	 * inventory surfaces need — display name and category for the
	 * INV-EXPIRY-01 per-category thresholds, name + price for the
	 * INV-BARCODE-01 label payloads. Same lookup order as
	 * resolveSkuCondition (product first, then variant; a variant
	 * resolves its name/category through its parent product and
	 * contributes its own price). Returns undefined when the SKU is
	 * unknown to the catalog.
	 */
	async resolveSkuCatalogInfo(
		tenantId: string,
		sku: string,
	): Promise<
		| {
				productId: string
				variantId?: string
				name: string
				categoryId?: string
				price?: number
		  }
		| undefined
	> {
		const normalized = normalizeSku(assertNonEmptyString(sku, "sku"))
		const product = await this.products.findBySku(tenantId, normalized)
		if (product) {
			return {
				productId: product.id,
				name: product.name,
				categoryId: product.categoryId,
			}
		}
		const variant = await this.products.findVariantBySku(
			tenantId,
			normalized,
		)
		if (variant) {
			const parent = await this.products.getById(
				tenantId,
				variant.productId,
			)
			return {
				productId: variant.productId,
				variantId: variant.id,
				name: parent?.name ?? variant.sku,
				categoryId: parent?.categoryId,
				price: variant.price,
			}
		}
		return undefined
	}

	// ── PIM-01: unit conversions ────────────────────────────────────

	/**
	 * PIM-01: converts a quantity between two units of a product.
	 * Everything is anchored on the base unit: baseQuantity =
	 * quantity × factor(from); the result is baseQuantity /
	 * factor(to). `exact` reports whether the result is a whole
	 * number — stock itself only ever moves in whole base units.
	 */
	async convertQuantity(
		tenantId: string,
		productId: string,
		input: { quantity: number; fromUnit?: string; toUnit?: string },
	): Promise<{
		productId: string
		sku: string
		fromUnit: string
		toUnit: string
		quantity: number
		baseQuantity: number
		exact: boolean
	}> {
		const product = await this.requireProduct(tenantId, productId)
		if (
			typeof input.quantity !== "number" ||
			!Number.isFinite(input.quantity) ||
			input.quantity <= 0
		) {
			throw new ApiError(
				"INVALID_QUANTITY",
				"quantity must be a positive number",
				400,
			)
		}
		const fromUnit = input.fromUnit ?? product.baseUnit ?? "unit"
		const toUnit = input.toUnit ?? product.baseUnit ?? "unit"
		const fromFactor = this.unitFactor(product, fromUnit)
		const toFactor = this.unitFactor(product, toUnit)
		const baseQuantity = input.quantity * fromFactor
		const quantity = baseQuantity / toFactor
		return {
			productId: product.id,
			sku: product.sku,
			fromUnit,
			toUnit,
			quantity,
			baseQuantity,
			exact: Number.isInteger(quantity),
		}
	}

	/**
	 * PIM-01: the conversion factor of one unit of a SKU (product
	 * SKU or variant SKU — a variant converts with its parent
	 * product's units). Satisfies the catalog-inventory port that
	 * lets stock movements be expressed in trade units. Returns
	 * undefined when the SKU or the unit is unknown.
	 */
	async resolveUnitConversion(
		tenantId: string,
		sku: string,
		unit: string,
	): Promise<{ factor: number; baseUnit: string } | undefined> {
		const normalized = normalizeSku(assertNonEmptyString(sku, "sku"))
		let product = await this.products.findBySku(tenantId, normalized)
		if (!product) {
			const variant = await this.products.findVariantBySku(
				tenantId,
				normalized,
			)
			if (!variant) return undefined
			product = await this.products.getById(tenantId, variant.productId)
			if (!product) return undefined
		}
		const baseUnit = product.baseUnit ?? "unit"
		if (unit === baseUnit) return { factor: 1, baseUnit }
		const conversion = (product.unitConversions ?? []).find(
			(entry) => entry.unit === unit,
		)
		if (!conversion) return undefined
		return { factor: conversion.factor, baseUnit }
	}

	private unitFactor(product: ProductRecord, unit: string): number {
		const baseUnit = product.baseUnit ?? "unit"
		if (unit === baseUnit) return 1
		const conversion = (product.unitConversions ?? []).find(
			(entry) => entry.unit === unit,
		)
		if (!conversion) {
			throw new ApiError(
				"UNKNOWN_UNIT",
				`Product ${product.sku} has no unit ${unit}`,
				400,
				{ sku: product.sku, unit },
			)
		}
		return conversion.factor
	}

	// ── PIM-02: combos ──────────────────────────────────────────────

	/**
	 * PIM-02: how many whole combos can still be sold, from the
	 * available stock of every component (the GAP-15 stock lookup —
	 * totals across warehouses). The limiting components are the
	 * ones attaining the minimum; the acceptance scenario of the
	 * card (2×A + 1×B with 5 A and 4 B on hand) yields exactly 2,
	 * limited by A.
	 */
	async getComboAvailability(
		tenantId: string,
		productId: string,
	): Promise<ComboAvailability> {
		const product = await this.requireProduct(tenantId, productId)
		if (
			(product.productType ?? "standard") !== "combo" ||
			!product.comboSpec
		) {
			throw new ApiError(
				"NOT_A_COMBO_PRODUCT",
				`Product ${product.sku} is not a combo product`,
				400,
			)
		}
		const spec = product.comboSpec
		const components: ComboAvailability["components"] = []
		for (const component of spec.components) {
			const available = this.stockLookup
				? ((await this.stockLookup.availableQuantity(
						tenantId,
						component.sku,
					)) ?? 0)
				: null
			components.push({
				sku: component.sku,
				quantity: component.quantity,
				available,
				combos:
					available === null
						? null
						: Math.floor(available / component.quantity),
			})
		}
		const known = components.filter((entry) => entry.combos !== null)
		const combosAvailable =
			known.length === components.length && known.length > 0
				? Math.min(...known.map((entry) => entry.combos!))
				: null
		return {
			productId: product.id,
			sku: product.sku,
			version: spec.version,
			price: spec.price,
			active: this.comboIsActive(spec),
			components,
			combosAvailable,
			limitingSkus:
				combosAvailable === null
					? []
					: components
							.filter((entry) => entry.combos === combosAvailable)
							.map((entry) => entry.sku),
		}
	}

	/**
	 * PIM-02: resolves a SKU to its combo definition for the POS
	 * checkout — the combo product behind the SKU, its spec and
	 * whether the spec is inside its effective window right now.
	 * Returns undefined when the SKU is not a combo product at all.
	 */
	async resolveComboBySku(
		tenantId: string,
		sku: string,
	): Promise<
		| { product: ProductRecord; comboSpec: ComboSpec; active: boolean }
		| undefined
	> {
		const normalized = normalizeSku(assertNonEmptyString(sku, "sku"))
		const product = await this.products.findBySku(tenantId, normalized)
		if (
			!product ||
			(product.productType ?? "standard") !== "combo" ||
			!product.comboSpec
		) {
			return undefined
		}
		return {
			product,
			comboSpec: product.comboSpec,
			active: this.comboIsActive(product.comboSpec),
		}
	}

	private comboIsActive(spec: ComboSpec, at = Date.now()): boolean {
		if (spec.effectiveFrom !== undefined && at < spec.effectiveFrom)
			return false
		if (spec.effectiveTo !== undefined && at >= spec.effectiveTo)
			return false
		return true
	}

	// ── PIM-01 internals: SKU guard + barcode registry ─────────────

	/** The SKU-edit guard: transacted SKUs keep their SKU forever. */
	private async assertSkuEditable(
		tenantId: string,
		sku: string,
	): Promise<void> {
		if (!this.skuTransactions) return
		if (await this.skuTransactions.hasTransactions(tenantId, sku)) {
			throw new ApiError(
				"SKU_LOCKED_BY_TRANSACTIONS",
				`SKU ${sku} already has transactions and cannot be renamed`,
				409,
				{ sku },
			)
		}
	}

	/**
	 * Barcode on create: a supplied code must be free across the
	 * whole tenant catalog and is registered with the INV-BARCODE-01
	 * registry when one is wired (the registry stays the assignment
	 * authority). Without a supplied code, a wired registry assigns
	 * the SKU's one code so the master record and the registry agree
	 * from birth; without a registry the record simply has no code.
	 */
	private async resolveBarcodeOnCreate(
		tenantId: string,
		sku: string,
		supplied: string | undefined,
	): Promise<string | undefined> {
		const code = assertBarcode(supplied)
		if (code !== undefined) {
			await this.assertBarcodeFree(tenantId, code)
			this.barcodeRegistry?.registerCode(tenantId, sku, code)
			return code
		}
		if (this.barcodeRegistry) {
			let code = this.barcodeRegistry.ensureCode(tenantId, sku)
			// Registry/catalog divergence (partial seed, restore, or a
			// snapshot flush that missed the registry) can leave the
			// registry sequence pointing at codes another catalog record
			// already carries — the DB unique index then kills the
			// insert (observed seeding MER-REAL-DT-IP17PM). Walk to the
			// next free code instead of failing the create.
			for (let attempt = 0; attempt < 100_000; attempt += 1) {
				const owners = await this.barcodeOwners(tenantId, code)
				if (owners.every((owner) => owner.sku === sku)) return code
				if (!this.barcodeRegistry.replaceCode) {
					throw new ApiError(
						"BARCODE_TAKEN",
						`Barcode ${code} already belongs to SKU ${owners[0]?.sku}`,
						409,
						{ barcode: code, sku: owners[0]?.sku },
					)
				}
				code = this.barcodeRegistry.replaceCode(tenantId, sku, code)
			}
			throw new ApiError(
				"BARCODE_TAKEN",
				`No free barcode available for SKU ${sku}`,
				409,
				{ sku },
			)
		}
		return undefined
	}

	/** Barcode on update: same uniqueness rule, excluding the record itself. */
	private async resolveBarcodeOnUpdate(
		tenantId: string,
		sku: string,
		supplied: string,
		self: { productId?: string; variantId?: string },
	): Promise<string> {
		const code = assertBarcode(supplied)
		if (code === undefined) {
			throw new ApiError(
				"INVALID_BARCODE",
				"barcode must be a non-empty code",
				400,
			)
		}
		await this.assertBarcodeFree(tenantId, code, self)
		this.barcodeRegistry?.registerCode(tenantId, sku, code)
		return code
	}

	/** Every catalog record (product or variant) carrying `code`. */
	private async barcodeOwners(
		tenantId: string,
		code: string,
	): Promise<{ sku: string; productId?: string; variantId?: string }[]> {
		if (this.products.findBarcodeOwners) {
			return this.products.findBarcodeOwners(tenantId, code)
		}
		const owners: {
			sku: string
			productId?: string
			variantId?: string
		}[] = []
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				if (product.barcode === code) {
					owners.push({ sku: product.sku, productId: product.id })
				}
				for (const variant of await this.products.listVariants(
					tenantId,
					product.id,
				)) {
					if (variant.barcode === code) {
						owners.push({
							sku: variant.sku,
							variantId: variant.id,
						})
					}
				}
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
		return owners
	}

	/**
	 * A barcode belongs to exactly one sellable record per tenant:
	 * the check walks products and their variants (the same full
	 * scan the faceted search performs), plus the registry when one
	 * is wired — a code the registry gave to another SKU is taken
	 * even before that SKU's record carries it.
	 */
	private async assertBarcodeFree(
		tenantId: string,
		code: string,
		self: { productId?: string; variantId?: string } = {},
	): Promise<void> {
		const owner = this.barcodeRegistry?.ownerOf(tenantId, code)
		if (owner !== undefined) {
			const selfSku =
				self.productId !== undefined
					? (await this.products.getById(tenantId, self.productId))
							?.sku
					: self.variantId !== undefined
						? (
								await this.products.getVariantById(
									tenantId,
									self.variantId,
								)
							)?.sku
						: undefined
			if (owner !== selfSku) {
				throw new ApiError(
					"BARCODE_TAKEN",
					`Barcode ${code} already belongs to SKU ${owner}`,
					409,
					{ barcode: code, sku: owner },
				)
			}
		}
		if (this.products.findBarcodeOwners) {
			const owners = await this.products.findBarcodeOwners(tenantId, code)
			for (const owner of owners) {
				if (
					owner.productId !== undefined &&
					owner.productId === self.productId
				)
					continue
				if (
					owner.variantId !== undefined &&
					owner.variantId === self.variantId
				)
					continue
				throw new ApiError(
					"BARCODE_TAKEN",
					`Barcode ${code} already belongs to SKU ${owner.sku}`,
					409,
					{ barcode: code, sku: owner.sku },
				)
			}
			return
		}
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				if (product.barcode === code && product.id !== self.productId) {
					throw new ApiError(
						"BARCODE_TAKEN",
						`Barcode ${code} already belongs to SKU ${product.sku}`,
						409,
						{ barcode: code, sku: product.sku },
					)
				}
				const variants = await this.products.listVariants(
					tenantId,
					product.id,
				)
				for (const variant of variants) {
					if (
						variant.barcode === code &&
						variant.id !== self.variantId
					) {
						throw new ApiError(
							"BARCODE_TAKEN",
							`Barcode ${code} already belongs to SKU ${variant.sku}`,
							409,
							{ barcode: code, sku: variant.sku },
						)
					}
				}
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
	}

	// ── STOREFRONT-01: slug, duplicate, variations, options, taxonomy, reviews ──

	private tenantKey(tenantId: string): string {
		return tenantId.trim().toLowerCase()
	}

	private async findProductBySlug(
		tenantId: string,
		slug: string,
	): Promise<ProductRecord | undefined> {
		if (this.products.findBySlug) {
			return this.products.findBySlug(tenantId, slug)
		}
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			const found = result.items.find((item) => item.slug === slug)
			if (found) return found
			if (result.items.length === 0 || page >= result.totalPages) {
				return undefined
			}
			page += 1
		}
	}

	/** An explicit permalink must be free in the tenant (409 otherwise). */
	private async assertSlugFree(
		tenantId: string,
		slug: string,
		exceptProductId?: string,
	): Promise<string> {
		const clash = await this.findProductBySlug(tenantId, slug)
		if (clash && clash.id !== exceptProductId) {
			throw new ApiError(
				"PRODUCT_SLUG_TAKEN",
				`A product with slug ${slug} already exists in this tenant`,
				409,
				{ slug },
			)
		}
		return slug
	}

	/** Derived permalink: slugified name (else SKU), suffixed until free. */
	private async deriveFreeSlug(
		tenantId: string,
		name: string,
		sku: string,
		exceptProductId?: string,
	): Promise<string> {
		const base =
			slugifyProductName(typeof name === "string" ? name : "") ||
			slugifyProductName(typeof sku === "string" ? sku : "") ||
			"san-pham"
		let candidate = base
		for (let suffix = 2; ; suffix += 1) {
			const clash = await this.findProductBySlug(tenantId, candidate)
			if (!clash || clash.id === exceptProductId) return candidate
			candidate = `${base}-${suffix}`
		}
	}

	/**
	 * One publish source (CATALOG-FIX-2012): the catalog publish state
	 * drives the product-seo projection automatically. Explicitly
	 * published + active + not seed/demo + sellable variant ->
	 * projection upserted; anything else (incl. absent publishStatus,
	 * the seed-row shape) -> projection unpublished, so the public
	 * product-seo pages/sitemap/feed cannot leak demo rows either.
	 * Admins never press a
	 * second publish button in product-seo. Projection failures never
	 * fail the catalog write (the catalog is the source of truth; the
	 * next save re-syncs), but they are not swallowed silently in logs
	 * by the wiring layer.
	 */
	async syncSeoProjection(
		tenantId: string,
		product: ProductRecord,
	): Promise<void> {
		if (!this.seoProjection) return
		let tenant = ""
		try {
			tenant = this.tenantKey(tenantId)
			if (!isExplicitlyPublished(product)) {
				this.seoProjection.syncProduct(tenant, null, product.id)
				return
			}
			const variants = (
				await this.products.listVariants(tenantId, product.id)
			).filter((variant) => isPublicVariant(variant))
			if (variants.length === 0) {
				this.seoProjection.syncProduct(tenant, null, product.id)
				return
			}
			const cheapest = variants.reduce((best, variant) =>
				variant.price < best.price ? variant : best,
			)
			const stock = this.stockLookup
				? await this.stockQuantities(
						tenantId,
						variants.map((variant) => variant.sku),
					)
				: new Map<string, number>()
			const known = variants.every((variant) => stock.has(variant.sku))
			const totalStock = variants.reduce(
				(sum, variant) => sum + (stock.get(variant.sku) ?? 0),
				0,
			)
			const categoryIds = [
				...new Set(
					[
						...(typeof product.categoryId === "string" &&
						product.categoryId
							? [product.categoryId]
							: []),
						...stringList(
							isPlainRecord(product.storefront)
								? product.storefront.categoryIds
								: undefined,
						),
					]
						.map(
							(slug) =>
								this.findTaxonomyBySlug(
									tenant,
									"categories",
									slug,
								)?.id,
						)
						.filter((id): id is string => id !== undefined),
				),
			]
			const tagIds = stringList(
				isPlainRecord(product.storefront)
					? product.storefront.tagIds
					: undefined,
			)
				.map(
					(slug) => this.findTaxonomyBySlug(tenant, "tags", slug)?.id,
				)
				.filter((id): id is string => id !== undefined)
			const summary = this.ratingSummarySync(tenant, product.id)
			this.seoProjection.syncProduct(
				tenant,
				{
					catalogProductId: product.id,
					slug: product.slug ?? slugifyProductName(product.name),
					name: product.name,
					description: product.storefront?.description,
					seoTitle: product.storefront?.seo?.title,
					seoDescription: product.storefront?.seo?.description,
					images: [
						...(product.storefront?.featuredImage
							? [
									{
										url: product.storefront.featuredImage,
										alt: product.name,
									},
								]
							: []),
						...stringList(
							isPlainRecord(product.storefront)
								? product.storefront.galleryImages
								: undefined,
						).map((url) => ({
							url,
							alt: product.name,
						})),
					],
					brand: product.brandName,
					gtin: cheapest.barcode ?? product.barcode,
					sku: cheapest.sku,
					priceVnd: cheapest.price,
					availability:
						known && totalStock <= 0 ? "out_of_stock" : "in_stock",
					categoryIds,
					tagIds,
					rating:
						summary.average !== null
							? {
									average: summary.average,
									count: summary.approvedCount,
								}
							: undefined,
				},
				product.id,
			)
		} catch (error) {
			// Projection is derived data; catalog write already succeeded.
			// Never silent: the next save re-syncs, but operators must see it.
			catalogLogger.error("SEO projection sync failed", {
				tenantId: tenant,
				productId: product.id,
				error: error instanceof Error ? error.message : String(error),
			})
		}
	}

	/**
	 * Reconcile every product-seo projection of a tenant against the
	 * public gate. Runs on API start for the owner/demo orgs: rows
	 * the seeder published directly into product-seo (or projected
	 * under the old absent-means-published rule) are unpublished,
	 * gate-passing products are (re)projected. Catalog data itself
	 * is never deleted — admin keeps the full demo/seed catalogue.
	 * Paged + per-product variant loads only for explicit-published
	 * rows; the rest short-circuit in syncSeoProjection.
	 */
	async reconcileSeoProjections(tenantId: string): Promise<{
		tenantId: string
		scanned: number
	}> {
		this.ensureBootstrapped(tenantId)
		let scanned = 0
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				scanned += 1
				await this.syncSeoProjection(tenantId, product)
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
		return { tenantId: this.tenantKey(tenantId), scanned }
	}

	/**
	 * Public-checkout sellability for one SKU (price authority):
	 * explicitly published, not seed/demo, sellable variant. No
	 * category restriction here — that is the MER Tech catalog's
	 * rule; a tenant's own storefront may sell its other industries,
	 * but never its seed/demo rows or unpublished products.
	 */
	async isPubliclySellableSku(
		tenantId: string,
		sku: string,
	): Promise<boolean> {
		this.ensureBootstrapped(tenantId)
		if (typeof sku !== "string" || !sku.trim()) return false
		const variant = await this.products.findVariantBySku(
			tenantId,
			sku.trim().toUpperCase(),
		)
		if (variant) {
			if (!isPublicVariant(variant)) return false
			const product = await this.products.getById(
				tenantId,
				variant.productId,
			)
			return product !== undefined && isExplicitlyPublished(product)
		}
		const product = await this.products.findBySku(
			tenantId,
			sku.trim().toUpperCase(),
		)
		if (!product || !isExplicitlyPublished(product)) return false
		// Bare product SKU: only a combo carries its own price.
		return (
			product.productType === "combo" &&
			isPlainRecord(product.comboSpec) &&
			typeof product.comboSpec.price === "number" &&
			product.comboSpec.price > 0
		)
	}

	/** Approved-review summary without the product existence check. */
	private ratingSummarySync(
		tenant: string,
		productId: string,
	): { approvedCount: number; average: number | null } {
		const approved = [...this.productReviews.values()].filter(
			(review) =>
				isPlainRecord(review) &&
				review.tenantId === tenant &&
				review.productId === productId &&
				review.status === "approved",
		)
		return {
			approvedCount: approved.length,
			average:
				approved.length === 0
					? null
					: Math.round(
							(approved.reduce(
								(sum, review) => sum + legacyRating(review.rating),
								0,
							) /
								approved.length) *
								10,
						) / 10,
		}
	}

	/** Batch stock quantities (one inventory pass when the port supports it). */
	async stockQuantities(
		tenantId: string,
		skus: readonly string[],
	): Promise<Map<string, number>> {
		const result = new Map<string, number>()
		if (!this.stockLookup || skus.length === 0) return result
		const unique = [...new Set(skus)]
		if (this.stockLookup.availableQuantities) {
			const batch = await this.stockLookup.availableQuantities(
				tenantId,
				unique,
			)
			for (const [sku, quantity] of batch) result.set(sku, quantity)
			return result
		}
		// Fallback for narrow test doubles: bounded concurrency, not serial.
		for (let start = 0; start < unique.length; start += 32) {
			const chunk = unique.slice(start, start + 32)
			const quantities = await Promise.all(
				chunk.map((sku) =>
					this.stockLookup!.availableQuantity(tenantId, sku),
				),
			)
			chunk.forEach((sku, index) => {
				const quantity = quantities[index]
				if (quantity !== undefined) result.set(sku, quantity)
			})
		}
		return result
	}

	/** Batch variants grouped by product (repository fast path or fallback). */
	async variantsForProducts(
		tenantId: string,
		productIds: readonly string[],
	): Promise<Map<string, ProductVariant[]>> {
		if (this.products.listVariantsForProducts) {
			return this.products.listVariantsForProducts(tenantId, productIds)
		}
		const grouped = new Map<string, ProductVariant[]>()
		for (let start = 0; start < productIds.length; start += 32) {
			const chunk = productIds.slice(start, start + 32)
			const lists = await Promise.all(
				chunk.map((id) => this.products.listVariants(tenantId, id)),
			)
			chunk.forEach((id, index) => grouped.set(id, lists[index] ?? []))
		}
		return grouped
	}

	/**
	 * Reference integrity for a storefront profile: assigned global
	 * options, categories/tags (canonical slugs) and
	 * collections/labels/taxes (registry ids) must exist in the tenant
	 * registry, and related/up-sell/cross-sell ids must be other
	 * products of the tenant. (CATALOG-FIX-2012: category/tag are no
	 * longer accepted blind from product-seo.)
	 */
	private async assertStorefrontReferences(
		tenantId: string,
		profile: ProductStorefront | undefined,
		selfProductId?: string,
	): Promise<void> {
		if (!profile || typeof profile !== "object" || Array.isArray(profile)) return
		const tenant = this.tenantKey(tenantId)
		for (const optionId of stringList(profile.optionIds)) {
			if (!this.globalOptions.has(`${tenant}:${optionId}`)) {
				throw new ApiError(
					"OPTION_NOT_FOUND",
					`Global option ${optionId} does not exist in this tenant`,
					400,
					{ optionId },
				)
			}
		}
		for (const slug of stringList(profile.categoryIds)) {
			if (!this.findTaxonomyBySlug(tenant, "categories", slug)) {
				throw new ApiError(
					"CATEGORY_NOT_FOUND",
					`Category ${slug} does not exist in this tenant`,
					400,
					{ slug },
				)
			}
		}
		for (const slug of stringList(profile.tagIds)) {
			if (!this.findTaxonomyBySlug(tenant, "tags", slug)) {
				throw new ApiError(
					"TAG_NOT_FOUND",
					`Tag ${slug} does not exist in this tenant`,
					400,
					{ slug },
				)
			}
		}
		const taxonomyChecks: [ProductTaxonomyKind, string[] | undefined][] = [
			["collections", profile.collectionIds],
			["labels", profile.labelIds],
			["taxes", profile.taxIds],
		]
		for (const [kind, ids] of taxonomyChecks) {
			for (const id of stringList(ids)) {
				const item = this.findTaxonomyById(tenant, id)
				if (!item || item.kind !== kind) {
					throw new ApiError(
						"TAXONOMY_ITEM_NOT_FOUND",
						`${kind} entry ${id} does not exist in this tenant`,
						400,
						{ kind, id },
					)
				}
			}
		}
		const linkChecks: [string, string[] | undefined][] = [
			["relatedProductIds", profile.relatedProductIds],
			["upSellProductIds", profile.upSellProductIds],
			["crossSellProductIds", profile.crossSellProductIds],
		]
		for (const [field, ids] of linkChecks) {
			for (const id of stringList(ids)) {
				if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
					throw new ApiError("INVALID_PRODUCT_LINK", `storefront.${field} must contain product UUIDs`, 400, { field, id })
				}
				if (selfProductId !== undefined && id === selfProductId) {
					throw new ApiError(
						"INVALID_PRODUCT_LINK",
						`storefront.${field} cannot contain the product itself`,
						400,
						{ field, id },
					)
				}
				if (!(await this.products.getById(tenantId, id))) {
					throw new ApiError(
						"INVALID_PRODUCT_LINK",
						`storefront.${field} references unknown product ${id}`,
						400,
						{ field, id },
					)
				}
			}
		}
	}

	/**
	 * Botble "Duplicate": copies the product, its storefront profile
	 * (as a draft) and its variations under a fresh SKU/slug. Barcodes
	 * are not copied (unique per tenant); reviews stay with the
	 * original.
	 */
	async duplicate(
		tenantId: string,
		productId: string,
		options?: CatalogCallOptions,
	): Promise<ProductRecord> {
		const source = await this.requireProduct(tenantId, productId)
		let sku = ""
		for (let attempt = 1; ; attempt += 1) {
			const suffix = attempt === 1 ? "-COPY" : `-COPY${attempt}`
			const candidate = normalizeSku(
				`${source.sku.slice(0, 64 - suffix.length)}${suffix}`,
			)
			if (
				!(await this.products.findBySku(tenantId, candidate)) &&
				!(await this.products.findVariantBySku(tenantId, candidate))
			) {
				sku = candidate
				break
			}
		}
		const name = `${source.name} (copy)`.slice(0, 150)
		const storefront: ProductStorefront | undefined = source.storefront
			? {
					...JSON.parse(JSON.stringify(source.storefront)),
					publishStatus: "draft",
				}
			: { publishStatus: "draft" }
		const copy = await this.products.create({
			...source,
			id: randomUUID(),
			sku,
			name,
			status: "active",
			barcode: undefined,
			slug: await this.deriveFreeSlug(tenantId, name, sku),
			storefront,
			createdAt: undefined,
			updatedAt: undefined,
		})
		const variants = await this.products.listVariants(tenantId, productId)
		for (const variant of [...variants].reverse()) {
			let variantSku = ""
			for (let attempt = 1; ; attempt += 1) {
				const suffix = attempt === 1 ? "-COPY" : `-COPY${attempt}`
				const candidate = normalizeSku(
					`${variant.sku.slice(0, 64 - suffix.length)}${suffix}`,
				)
				if (
					!(await this.products.findBySku(tenantId, candidate)) &&
					!(await this.products.findVariantBySku(tenantId, candidate))
				) {
					variantSku = candidate
					break
				}
			}
			await this.products.createVariant({
				...variant,
				id: randomUUID(),
				productId: copy.id,
				sku: variantSku,
				barcode: undefined,
				createdAt: undefined,
				updatedAt: undefined,
			})
		}
		this.audit(
			tenantId,
			options,
			"catalog.product.duplicated",
			"catalog-product",
			copy.id,
			this.productSnapshot(source),
			this.productSnapshot(copy),
			{
				idd4: copy.id,
				sourceProductId: source.id,
				sourceSku: source.sku,
				sku: copy.sku,
				variantCount: variants.length,
			},
		)
		return copy
	}

	/**
	 * Generates the cartesian product of the given variation
	 * attributes into priced variants, skipping combinations that
	 * already exist. The attribute definitions are stored on the
	 * profile so the editor re-opens with the same sets.
	 */
	async generateVariants(
		tenantId: string,
		productId: string,
		input: {
			attributes?: VariationAttribute[]
			price?: number
			compareAtPrice?: number
		},
		options?: CatalogCallOptions,
	): Promise<{
		created: ProductVariant[]
		skipped: number
		variants: ProductVariant[]
	}> {
		const product = await this.requireProduct(tenantId, productId)
		const attributes = assertVariationAttributes(
			input?.attributes,
			"attributes",
		)
		if (!attributes || attributes.length === 0) {
			throw new ApiError(
				"INVALID_VARIATION_ATTRIBUTES",
				"attributes must define at least one variation attribute",
				400,
			)
		}
		const price = assertPrice(input?.price, "price")
		const compareAtPrice =
			input?.compareAtPrice === undefined
				? undefined
				: assertPrice(input.compareAtPrice, "compareAtPrice")
		const combinations: Record<string, string>[] = [{}]
		for (const attribute of attributes) {
			const next: Record<string, string>[] = []
			for (const combo of combinations) {
				for (const value of attribute.values) {
					next.push({ ...combo, [attribute.name]: value })
				}
			}
			combinations.splice(0, combinations.length, ...next)
			if (combinations.length > 200) {
				throw new ApiError(
					"TOO_MANY_VARIATIONS",
					"Variation attributes produce more than 200 combinations",
					400,
				)
			}
		}
		const comboKey = (attrs: Record<string, string>) =>
			JSON.stringify(
				Object.entries(attrs).sort(([a], [b]) => (a < b ? -1 : 1)),
			)
		const existing = await this.products.listVariants(tenantId, productId)
		const existingKeys = new Set(
			existing
				.filter((variant) => variant.status === "active")
				.map((variant) => comboKey(variant.attributes)),
		)
		const created: ProductVariant[] = []
		let skipped = 0
		for (const combo of combinations) {
			if (existingKeys.has(comboKey(combo))) {
				skipped += 1
				continue
			}
			const valueSlug = Object.values(combo)
				.map((value) => slugifyProductName(value).toUpperCase())
				.filter((value) => value.length > 0)
				.join("-")
			let sku = ""
			for (let attempt = 1; ; attempt += 1) {
				const base = valueSlug
					? `${product.sku}-${valueSlug}`
					: product.sku
				const candidate = normalizeSku(
					(attempt === 1 ? base : `${base}-${attempt}`).slice(0, 64),
				)
				if (
					!(await this.products.findBySku(tenantId, candidate)) &&
					!(await this.products.findVariantBySku(tenantId, candidate))
				) {
					sku = candidate
					break
				}
			}
			created.push(
				await this.products.createVariant({
					id: randomUUID(),
					tenantId,
					productId,
					sku,
					attributes: combo,
					price,
					compareAtPrice,
					status: "active",
					condition: product.condition,
					grading: product.grading,
					warrantyMonths: product.warrantyMonths,
				}),
			)
		}
		product.storefront = {
			...(product.storefront ?? {}),
			variationAttributes: attributes,
		}
		await this.products.update(product)
		for (const variant of created) {
			this.audit(
				tenantId,
				options,
				"catalog.variant.created",
				"catalog-variant",
				variant.id,
				undefined,
				this.variantSnapshot(
					variant,
					await this.stockFor(tenantId, variant.sku),
				),
				{ idd4: variant.id, productId, sku: variant.sku, generated: true },
			)
		}
		return {
			created,
			skipped,
			variants: await this.products.listVariants(tenantId, productId),
		}
	}

	// ── Global product options ──────────────────────────────────────

	listGlobalOptions(tenantId: string): GlobalProductOption[] {
		const tenant = this.tenantKey(tenantId)
		return [...this.globalOptions.values()]
			.filter(
				(option) => isPlainRecord(option) && option.tenantId === tenant,
			)
			.sort(
				(a, b) =>
					legacyTimestamp(b.createdAt) - legacyTimestamp(a.createdAt) ||
					(legacyId(a.id) < legacyId(b.id) ? 1 : -1),
			)
	}

	createGlobalOption(
		tenantId: string,
		input: GlobalOptionInput,
		options?: CatalogCallOptions,
	): GlobalProductOption {
		const tenant = this.tenantKey(tenantId)
		const cleaned = assertGlobalOption(input ?? {})
		const now = Date.now()
		const option: GlobalProductOption = {
			id: randomUUID(),
			tenantId: tenant,
			...cleaned,
			createdAt: now,
			updatedAt: now,
		}
		this.globalOptions.set(`${tenant}:${option.id}`, option)
		this.audit(
			tenant,
			options,
			"catalog.global-option.created",
			"catalog-global-option",
			option.id,
			undefined,
			{
				name: option.name,
				optionType: option.optionType,
				required: option.required,
				values: option.values,
			},
		)
		return option
	}

	updateGlobalOption(
		tenantId: string,
		optionId: string,
		input: GlobalOptionInput,
		options?: CatalogCallOptions,
	): GlobalProductOption {
		const tenant = this.tenantKey(tenantId)
		const existing = this.globalOptions.get(`${tenant}:${optionId}`)
		if (!isPlainRecord(existing)) {
			throw new ApiError(
				"OPTION_NOT_FOUND",
				"Global option not found",
				404,
			)
		}
		const cleaned = assertGlobalOption({
			name: input?.name ?? existing.name,
			optionType: input?.optionType ?? existing.optionType,
			required: input?.required ?? existing.required,
			values: input?.values ?? existing.values,
		})
		const updated: GlobalProductOption = {
			...existing,
			...cleaned,
			updatedAt: Date.now(),
		}
		this.globalOptions.set(`${tenant}:${optionId}`, updated)
		this.audit(
			tenant,
			options,
			"catalog.global-option.updated",
			"catalog-global-option",
			optionId,
			{
				name: existing.name,
				optionType: existing.optionType,
				required: existing.required,
				values: existing.values,
			},
			{
				name: updated.name,
				optionType: updated.optionType,
				required: updated.required,
				values: updated.values,
			},
		)
		return updated
	}

	async deleteGlobalOption(
		tenantId: string,
		optionId: string,
		options?: CatalogCallOptions,
	): Promise<GlobalProductOption> {
		const tenant = this.tenantKey(tenantId)
		const existing = this.globalOptions.get(`${tenant}:${optionId}`)
		if (!isPlainRecord(existing)) {
			throw new ApiError(
				"OPTION_NOT_FOUND",
				"Global option not found",
				404,
			)
		}
		this.globalOptions.delete(`${tenant}:${optionId}`)
		await this.stripStorefrontReference(tenantId, "optionIds", optionId)
		this.audit(
			tenant,
			options,
			"catalog.global-option.deleted",
			"catalog-global-option",
			optionId,
			{
				name: existing.name,
				optionType: existing.optionType,
				required: existing.required,
				values: existing.values,
			},
			{ deleted: true },
		)
		return existing
	}

	// ── Taxonomy registry CRUD (categories/brands/tags/attributes/…) ──

	listTaxonomyItems(
		tenantId: string,
		kindInput: unknown,
	): ProductTaxonomyItem[] {
		const tenant = this.ensureBootstrapped(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const items = [...this.taxonomyItems.values()].filter(
			(item) =>
				isPlainRecord(item) &&
				item.tenantId === tenant &&
				item.kind === kind,
		)
		if (kind === "categories") {
			// Tree order: parents before children, siblings by
			// sortOrder then name — the admin renders depth from
			// parentSlug, the storefront filters by slug.
			const bySlug = new Map(
				items
					.filter(
						(item) => typeof item.slug === "string" && item.slug,
					)
					.map((item) => [item.slug, item]),
			)
			const depth = (item: ProductTaxonomyItem): number => {
				let level = 0
				let current: ProductTaxonomyItem | undefined = item
				const seen = new Set<string>()
				while (
					current &&
					typeof current.parentSlug === "string" &&
					current.parentSlug &&
					typeof current.slug === "string" &&
					!seen.has(current.slug)
				) {
					seen.add(current.slug)
					current = bySlug.get(current.parentSlug)
					level += 1
				}
				return level
			}
			return items.sort(
				(a, b) =>
					depth(a) - depth(b) ||
					legacySortOrder(a.sortOrder) - legacySortOrder(b.sortOrder) ||
					legacyRowLabel(a).localeCompare(legacyRowLabel(b)),
			)
		}
		return items.sort(
			(a, b) =>
				legacySortOrder(a.sortOrder) - legacySortOrder(b.sortOrder) ||
				legacyRowLabel(a).localeCompare(legacyRowLabel(b)),
		)
	}

	/** Taxonomy list with assigned-product counts (admin rows + links). */
	async listTaxonomyItemsWithCounts(
		tenantId: string,
		kindInput: unknown,
	): Promise<ProductTaxonomyItem[]> {
		const tenant = this.ensureBootstrapped(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const items = this.listTaxonomyItems(tenant, kind)
		const counts = new Map<string, number>()
		const bump = (key: unknown) => {
			if (typeof key === "string" && key) {
				counts.set(key, (counts.get(key) ?? 0) + 1)
			}
		}
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of Array.isArray(result.items)
				? result.items
				: []) {
				if (!isPlainRecord(product)) continue
				const profile = isPlainRecord(product.storefront)
					? product.storefront
					: undefined
				if (kind === "categories") {
					const slugs = new Set([
						...(typeof product.categoryId === "string" &&
						product.categoryId
							? [product.categoryId]
							: []),
						...stringList(profile?.categoryIds),
					])
					// Count descendants toward ancestors too.
					for (const slug of slugs) {
						let current: string | undefined = slug
						const seen = new Set<string>()
						while (current && !seen.has(current)) {
							seen.add(current)
							bump(current)
							const parentSlug: unknown = this.findTaxonomyBySlug(
								tenant,
								"categories",
								current,
							)?.parentSlug
							current =
								typeof parentSlug === "string" && parentSlug
									? parentSlug
									: undefined
						}
					}
				} else if (kind === "brands") {
					bump(product.brandId)
				} else if (kind === "tags") {
					for (const slug of stringList(profile?.tagIds)) bump(slug)
				} else if (kind === "collections") {
					for (const id of stringList(profile?.collectionIds)) bump(id)
				} else if (kind === "labels") {
					for (const id of stringList(profile?.labelIds)) bump(id)
				} else if (kind === "taxes") {
					// Legacy scalar/object taxIds previously iterated
					// characters or threw "not iterable".
					for (const id of stringList(profile?.taxIds)) bump(id)
				} else if (kind === "attributes") {
					for (const key of Object.keys(
						isPlainRecord(product.attributeValues)
							? product.attributeValues
							: {},
					)) {
						bump(slugifyProductName(key))
					}
				}
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
		return items.map((item) => ({
			...item,
			productCount:
				counts.get(
					kind === "categories" ||
						kind === "brands" ||
						kind === "tags" ||
						kind === "attributes"
						? legacyId(item.slug)
						: legacyId(item.id),
				) ?? 0,
		}))
	}

	private resolveParentCategory(
		tenant: string,
		parentRef: string | undefined,
		selfSlug?: string,
	): ProductTaxonomyItem | undefined {
		if (!parentRef) return undefined
		const parent = this.resolveTaxonomyRef(
			tenant,
			"categories",
			parentRef,
			{
				autoRegister: false,
			},
		)
		if (selfSlug && parent.slug === selfSlug) {
			throw new ApiError(
				"INVALID_TAXONOMY",
				"A category cannot be its own parent",
				400,
			)
		}
		if (
			selfSlug &&
			this.categorySubtreeSlugs(tenant, selfSlug).includes(parent.slug)
		) {
			throw new ApiError(
				"INVALID_TAXONOMY",
				"parentId would create a category cycle",
				400,
			)
		}
		return parent
	}

	createTaxonomyItem(
		tenantId: string,
		kindInput: unknown,
		input: TaxonomyItemInput,
		options?: CatalogCallOptions,
	): ProductTaxonomyItem {
		const tenant = this.ensureBootstrapped(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const cleaned = assertTaxonomyItem(kind, input ?? {})
		this.assertTaxonomySlugFree(tenant, kind, cleaned.slug)
		const parent =
			kind === "categories"
				? this.resolveParentCategory(
						tenant,
						cleaned.parentRef,
						cleaned.slug,
					)
				: undefined
		const now = Date.now()
		const item: ProductTaxonomyItem = {
			id: taxonomyItemId(tenant, kind, cleaned.slug),
			tenantId: tenant,
			kind,
			name: cleaned.name,
			slug: cleaned.slug,
			description: cleaned.description,
			parentId: parent?.id,
			parentSlug: parent?.slug,
			pillar: cleaned.pillar ?? parent?.pillar,
			sortOrder: cleaned.sortOrder,
			seoTitle: cleaned.seoTitle,
			seoDescription: cleaned.seoDescription,
			image: cleaned.image,
			values: cleaned.values,
			rate: cleaned.rate,
			color: cleaned.color,
			createdAt: now,
			updatedAt: now,
		}
		const saved = this.putTaxonomyItem(item)
		this.audit(
			tenant,
			options,
			`catalog.${kind}.created`,
			`catalog-${kind}`,
			saved.id,
			undefined,
			this.taxonomySnapshot(saved),
			{ idd4: saved.id, slug: saved.slug },
		)
		return saved
	}

	async updateTaxonomyItem(
		tenantId: string,
		kindInput: unknown,
		itemId: string,
		input: TaxonomyItemInput,
		options?: CatalogCallOptions,
	): Promise<ProductTaxonomyItem> {
		const tenant = this.ensureBootstrapped(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const existing =
			this.findTaxonomyById(tenant, itemId) ??
			this.findTaxonomyBySlug(tenant, kind, slugifyProductName(itemId))
		if (!existing || existing.kind !== kind) {
			throw new ApiError(
				"TAXONOMY_ITEM_NOT_FOUND",
				`${kind} entry not found`,
				404,
			)
		}
		const before = this.taxonomySnapshot(existing)
		const cleaned = assertTaxonomyItem(kind, {
			name: input?.name ?? existing.name,
			slug: input?.slug ?? existing.slug,
			description: input?.description ?? existing.description,
			rate: input?.rate ?? existing.rate,
			color: input?.color ?? existing.color,
			parentSlug:
				input?.parentSlug !== undefined || input?.parentId !== undefined
					? (input.parentSlug ?? input.parentId)
					: existing.parentSlug,
			pillar: input?.pillar ?? existing.pillar,
			sortOrder: input?.sortOrder ?? existing.sortOrder,
			seoTitle: input?.seoTitle ?? existing.seoTitle,
			seoDescription: input?.seoDescription ?? existing.seoDescription,
			image: input?.image ?? existing.image,
			values: input?.values ?? existing.values,
		})
		this.assertTaxonomySlugFree(tenant, kind, cleaned.slug, existing.id)
		const parent =
			kind === "categories"
				? this.resolveParentCategory(
						tenant,
						cleaned.parentRef,
						existing.slug,
					)
				: undefined
		const oldSlug = existing.slug
		const updated: ProductTaxonomyItem = {
			...existing,
			name: cleaned.name,
			slug: cleaned.slug,
			description: cleaned.description,
			parentId: parent?.id,
			parentSlug: parent?.slug,
			pillar: cleaned.pillar ?? parent?.pillar ?? existing.pillar,
			sortOrder: cleaned.sortOrder,
			seoTitle: cleaned.seoTitle,
			seoDescription: cleaned.seoDescription,
			image: cleaned.image,
			values: cleaned.values,
			rate: cleaned.rate,
			color: cleaned.color,
			updatedAt: Date.now(),
		}
		this.taxonomyItems.delete(this.taxonomyKey(tenant, kind, oldSlug))
		this.taxonomyItems.delete(`${tenant}:${existing.id}`)
		this.putTaxonomyItem(updated)
		if (kind === "categories") {
			// Children follow a renamed/reparented category.
			for (const item of this.taxonomyItems.values()) {
				if (
					isPlainRecord(item) &&
					item.tenantId === tenant &&
					item.kind === "categories" &&
					item.parentSlug === oldSlug
				) {
					item.parentSlug = updated.slug
					item.parentId = updated.id
					this.putTaxonomyItem(item)
				}
			}
		}
		if (oldSlug !== updated.slug) {
			await this.renameTaxonomySlugOnProducts(
				tenantId,
				kind,
				oldSlug,
				updated.slug,
			)
		}
		this.audit(
			tenant,
			options,
			`catalog.${kind}.updated`,
			`catalog-${kind}`,
			updated.id,
			before,
			this.taxonomySnapshot(updated),
			{ idd4: updated.id, slug: updated.slug },
		)
		return updated
	}

	/** Slug rename propagates to every product reference (no orphans). */
	private async renameTaxonomySlugOnProducts(
		tenantId: string,
		kind: ProductTaxonomyKind,
		oldSlug: string,
		newSlug: string,
	): Promise<void> {
		if (!["categories", "brands", "tags"].includes(kind)) return
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				let changed = false
				if (kind === "categories") {
					if (product.categoryId === oldSlug) {
						product.categoryId = newSlug
						changed = true
					}
					if (product.storefront?.categoryIds?.includes(oldSlug)) {
						product.storefront = {
							...product.storefront,
							categoryIds: product.storefront.categoryIds.map(
								(slug) => (slug === oldSlug ? newSlug : slug),
							),
						}
						changed = true
					}
				} else if (kind === "brands" && product.brandId === oldSlug) {
					product.brandId = newSlug
					changed = true
				} else if (
					kind === "tags" &&
					product.storefront?.tagIds?.includes(oldSlug)
				) {
					product.storefront = {
						...product.storefront,
						tagIds: product.storefront.tagIds.map((slug) =>
							slug === oldSlug ? newSlug : slug,
						),
					}
					changed = true
				}
				if (changed) await this.products.update(product)
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
	}

	async deleteTaxonomyItem(
		tenantId: string,
		kindInput: unknown,
		itemId: string,
		options?: CatalogCallOptions,
	): Promise<ProductTaxonomyItem> {
		const tenant = this.ensureBootstrapped(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const existing =
			this.findTaxonomyById(tenant, itemId) ??
			this.findTaxonomyBySlug(tenant, kind, slugifyProductName(itemId))
		if (!existing || existing.kind !== kind) {
			throw new ApiError(
				"TAXONOMY_ITEM_NOT_FOUND",
				`${kind} entry not found`,
				404,
			)
		}
		this.taxonomyItems.delete(this.taxonomyKey(tenant, kind, existing.slug))
		this.taxonomyItems.delete(`${tenant}:${existing.id}`)
		if (kind === "categories") {
			try {
				this.taxonomySync?.deleteCategory(tenant, existing.id)
			} catch (error) {
				catalogLogger.error("taxonomy sync delete failed", {
					tenantId: tenant,
					kind,
					slug: existing.slug,
					error:
						error instanceof Error ? error.message : String(error),
				})
			}
			// No orphans: children move up to the deleted category's
			// parent (or root), products move to that parent too.
			for (const item of this.taxonomyItems.values()) {
				if (
					isPlainRecord(item) &&
					item.tenantId === tenant &&
					item.kind === "categories" &&
					item.parentSlug === existing.slug
				) {
					item.parentSlug = existing.parentSlug
					item.parentId = existing.parentId
					this.putTaxonomyItem(item)
				}
			}
			await this.reassignCategoryOnProducts(
				tenantId,
				existing.slug,
				existing.parentSlug,
			)
		} else if (kind === "tags") {
			try {
				this.taxonomySync?.deleteTag(tenant, existing.id)
			} catch (error) {
				catalogLogger.error("taxonomy sync delete failed", {
					tenantId: tenant,
					kind,
					slug: existing.slug,
					error:
						error instanceof Error ? error.message : String(error),
				})
			}
			await this.stripStorefrontReference(
				tenantId,
				"tagIds",
				existing.slug,
			)
		} else if (kind === "brands") {
			await this.stripBrandOnProducts(tenantId, existing.slug)
		} else if (kind === "attributes") {
			await this.stripAttributeOnProducts(tenantId, existing.slug)
		} else {
			const field =
				kind === "collections"
					? "collectionIds"
					: kind === "labels"
						? "labelIds"
						: "taxIds"
			await this.stripStorefrontReference(tenantId, field, existing.id)
		}
		this.audit(
			tenant,
			options,
			`catalog.${kind}.deleted`,
			`catalog-${kind}`,
			existing.id,
			this.taxonomySnapshot(existing),
			{ deleted: true },
			{ idd4: existing.id, slug: existing.slug },
		)
		return existing
	}

	private async reassignCategoryOnProducts(
		tenantId: string,
		fromSlug: string,
		toSlug: string | undefined,
	): Promise<void> {
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				let changed = false
				if (product.categoryId === fromSlug) {
					product.categoryId = toSlug
					changed = true
				}
				if (product.storefront?.categoryIds?.includes(fromSlug)) {
					const next = product.storefront.categoryIds
						.map((slug) => (slug === fromSlug ? toSlug : slug))
						.filter((slug): slug is string => slug !== undefined)
					product.storefront = {
						...product.storefront,
						categoryIds: [...new Set(next)],
					}
					changed = true
				}
				if (changed) await this.products.update(product)
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
	}

	private async stripBrandOnProducts(
		tenantId: string,
		slug: string,
	): Promise<void> {
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				if (product.brandId === slug) {
					product.brandId = undefined
					await this.products.update(product)
				}
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
	}

	private async stripAttributeOnProducts(
		tenantId: string,
		slug: string,
	): Promise<void> {
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				const keys = Object.keys(product.attributeValues ?? {}).filter(
					(key) => slugifyProductName(key) === slug,
				)
				if (keys.length > 0) {
					const next = { ...(product.attributeValues ?? {}) }
					for (const key of keys) delete next[key]
					product.attributeValues = next
					await this.products.update(product)
				}
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
	}

	private assertTaxonomySlugFree(
		tenant: string,
		kind: ProductTaxonomyKind,
		slug: string,
		exceptItemId?: string,
	): void {
		for (const item of this.taxonomyItems.values()) {
			if (
				isPlainRecord(item) &&
				item.tenantId === tenant &&
				item.kind === kind &&
				item.slug === slug &&
				item.id !== exceptItemId
			) {
				throw new ApiError(
					"TAXONOMY_SLUG_TAKEN",
					`A ${kind} entry with slug ${slug} already exists in this tenant`,
					409,
					{ kind, slug },
				)
			}
		}
	}

	/** Removing an option/taxonomy entry unassigns it from every product. */
	private async stripStorefrontReference(
		tenantId: string,
		field: "optionIds" | "collectionIds" | "labelIds" | "taxIds" | "tagIds",
		id: string,
	): Promise<void> {
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{},
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				const ids = product.storefront?.[field]
				if (ids?.includes(id)) {
					product.storefront = {
						...product.storefront,
						[field]: ids.filter((entry) => entry !== id),
					}
					await this.products.update(product)
				}
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
	}

	// ── Product reviews ─────────────────────────────────────────────

	/** Reviews are the one rating source; SEO summary follows them. */
	private resyncProjectionForReview(
		tenantId: string,
		productId: string,
	): void {
		void this.products
			.getById(tenantId, productId)
			.then((product) =>
				product ? this.syncSeoProjection(tenantId, product) : undefined,
			)
			.catch((error: unknown) =>
				catalogLogger.error("review projection resync failed", {
					productId,
					error: error instanceof Error ? error.message : String(error),
				}),
			)
	}

	async createReview(
		tenantId: string,
		productId: string,
		input: ProductReviewInput,
		options: {
			/**
			 * Server-decided verified purchase (delivered order checked
			 * by the caller). Deliberately NOT part of ProductReviewInput
			 * so no request body can forge the badge.
			 */
			verifiedPurchase?: boolean
			orderId?: string
			orderCode?: string
			/** Public submissions always enter moderation as pending. */
			forcePending?: boolean
			/** CONT-BE-2112: replay-safe public review submission. */
			idempotencyKey?: string
			actorId?: string
		} = {},
	): Promise<ProductReview> {
		await this.requireProduct(tenantId, productId)
		const tenant = this.tenantKey(tenantId)
		const cleaned = assertProductReview(input ?? {})
		// CONT-BE-2112 idempotency: same key + same review returns the
		// original pending row (double-submit safe); same key with a
		// different review is a 409. Only hashes are stored.
		const keyHash = options.idempotencyKey
			? createHash("sha256")
					.update(`${tenant}|review:${productId}|${options.idempotencyKey}`)
					.digest("hex")
			: undefined
		const fingerprint = keyHash
			? createHash("sha256")
					.update(
						JSON.stringify({
							authorName: cleaned.authorName,
							authorEmail: cleaned.authorEmail ?? "",
							rating: cleaned.rating,
							title: cleaned.title ?? "",
							content: cleaned.content,
							orderId: options.orderId ?? "",
						}),
					)
					.digest("hex")
			: undefined
		if (keyHash) {
			const replay = [...this.productReviews.values()].find(
				(review) =>
					isPlainRecord(review) &&
					review.tenantId === tenant &&
					review.idempotencyKeyHash === keyHash,
			)
			if (replay) {
				if (replay.idempotencyFingerprint !== fingerprint)
					throw new ApiError(
						"IDEMPOTENCY_KEY_REUSED",
						"idempotencyKey was already used with a different payload",
						409,
						{ productId },
					)
				return replay
			}
		}
		if (options.orderId) {
			const duplicate = [...this.productReviews.values()].some(
				(review) =>
					isPlainRecord(review) &&
					review.tenantId === tenant &&
					review.productId === productId &&
					review.orderId === options.orderId &&
					review.status !== "hidden",
			)
			if (duplicate) {
				throw new ApiError(
					"REVIEW_DUPLICATE",
					"This order already reviewed this product",
					409,
					{ productId },
				)
			}
		}
		const now = Date.now()
		const review: ProductReview = {
			id: randomUUID(),
			tenantId: tenant,
			productId,
			...cleaned,
			status: options.forcePending ? "pending" : cleaned.status,
			verifiedPurchase: options.verifiedPurchase === true || undefined,
			...(keyHash
				? { idempotencyKeyHash: keyHash, idempotencyFingerprint: fingerprint }
				: {}),
			orderId: options.orderId,
			orderCode: options.orderCode,
			createdAt: now,
			updatedAt: now,
		}
		this.productReviews.set(`${tenant}:${review.id}`, review)
		this.resyncProjectionForReview(tenantId, productId)
		this.audit(
			tenant,
			{ actorId: options.actorId },
			"catalog.review.created",
			"catalog-review",
			review.id,
			undefined,
			{
				productId,
				authorName: review.authorName,
				rating: review.rating,
				status: review.status,
			},
		)
		return review
	}

	/**
	 * CONT-BE-2112 catalog export: spreadsheet-safe CSV of the admin
	 * list (same filters as listAdmin), capped at 5,000 rows so one
	 * request can never stream the whole tenant unbounded. Cost price
	 * is deliberately not a column.
	 */
	async exportProductsCsv(
		tenantId: string,
		filter: ProductListFilter & { stock?: string } = {},
		options?: CatalogCallOptions,
	): Promise<string> {
		const rows: unknown[][] = []
		let pageNo = 1
		for (;;) {
			const result = await this.listAdmin(tenantId, filter, {
				page: pageNo,
				pageSize: 200,
			})
			for (const row of result.items) {
				rows.push([
					row.sku,
					row.name,
					row.slug ?? "",
					row.status,
					row.publishStatus,
					row.categorySlug ?? "",
					row.brandSlug ?? "",
					row.variantCount,
					row.priceMinVnd ?? "",
					row.priceMaxVnd ?? "",
					row.availableQuantity ?? "",
					row.stockStatus,
					row.barcode ?? "",
					row.condition ?? "new",
					row.warrantyMonths ?? "",
				])
				if (rows.length >= 5_000) break
			}
			if (rows.length >= 5_000 || result.items.length === 0 || pageNo >= result.totalPages)
				break
			pageNo += 1
		}
		this.audit(
			tenantId,
			options,
			"catalog.product.export",
			"catalog-product",
			tenantId.trim().toLowerCase(),
			undefined,
			{ rowCount: rows.length },
		)
		return toCsv(
			[
				"sku", "name", "slug", "status", "publishStatus", "category",
				"brand", "variantCount", "priceMinVnd", "priceMaxVnd",
				"availableQuantity", "stockStatus", "barcode", "condition",
				"warrantyMonths",
			],
			rows,
		)
	}

	/**
	 * CONT-BE-2112 catalog import (JSON rows; the admin UI parses the
	 * spreadsheet client-side). Safety contract:
	 *  - every row is validated first and ALL row errors are reported
	 *    together; if any row is invalid nothing is created;
	 *  - SKU is required and is the idempotency anchor: a row whose
	 *    SKU already exists in the tenant is skipped, so re-running
	 *    the same import never duplicates products;
	 *  - imported products are always drafts (never auto-published,
	 *    never seed/demo) — an admin reviews then publishes;
	 *  - priceVnd, when present, creates the default variant
	 *    (`<sku>-1`); no price means no variant, honestly unpriced.
	 * dryRun validates and reports would-create/skipped only.
	 */
	async importProducts(
		tenantId: string,
		input: unknown,
		options?: CatalogCallOptions,
	): Promise<{
		dryRun: boolean
		created: { sku: string; id: string; slug?: string }[]
		skipped: { sku: string; reason: string }[]
		wouldCreate: string[]
	}> {
		const body =
			input && typeof input === "object" && !Array.isArray(input)
				? (input as Record<string, unknown>)
				: {}
		const dryRun = body.dryRun === true
		const rawRows = body.rows
		const errors: { field: string; code: string; message: string }[] = []
		if (!Array.isArray(rawRows) || rawRows.length === 0)
			errors.push({ field: "rows", code: "REQUIRED", message: "rows must contain at least one product" })
		else if (rawRows.length > 200)
			errors.push({ field: "rows", code: "TOO_MANY", message: "rows accepts at most 200 products per import" })
		const allowed = new Set([
			"sku", "name", "slug", "category", "brand", "priceVnd",
			"compareAtPriceVnd", "barcode", "condition", "warrantyMonths",
			"description", "featuredImage",
		])
		interface ImportRow {
			sku: string; name: string; slug?: string; category?: string
			brand?: string; priceVnd?: number; compareAtPriceVnd?: number
			barcode?: string; condition?: string; warrantyMonths?: number
			description?: string; featuredImage?: string
		}
		const rows: ImportRow[] = []
		const seenSku = new Set<string>()
		const text = (value: unknown) =>
			typeof value === "string" ? value.trim() : ""
		if (Array.isArray(rawRows)) {
			rawRows.slice(0, 200).forEach((raw, index) => {
				const at = `rows[${index}]`
				if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
					errors.push({ field: at, code: "INVALID_TYPE", message: `${at} must be an object` })
					return
				}
				const row = raw as Record<string, unknown>
				for (const key of Object.keys(row))
					if (!allowed.has(key))
						errors.push({ field: `${at}.${key}`, code: "UNKNOWN_FIELD", message: `${at}.${key} is not an import field` })
				const sku = text(row.sku).toUpperCase()
				if (!sku || sku.length > 64 || !/^[A-Z0-9][A-Z0-9._-]*$/.test(sku))
					errors.push({ field: `${at}.sku`, code: "INVALID_SKU", message: `${at}.sku is required (max 64 chars, A-Z 0-9 . _ -)` })
				else if (seenSku.has(sku))
					errors.push({ field: `${at}.sku`, code: "DUPLICATE_SKU", message: `${at}.sku duplicates an earlier row` })
				else seenSku.add(sku)
				const name = text(row.name)
				if (name.length < 2 || name.length > 255)
					errors.push({ field: `${at}.name`, code: "REQUIRED", message: `${at}.name must be 2-255 characters` })
				const money = (field: string, value: unknown) => {
					if (value === undefined || value === null || value === "") return undefined
					const amount = typeof value === "string" ? Number(value) : value
					if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0 || amount > 1_000_000_000_000) {
						errors.push({ field: `${at}.${field}`, code: "INVALID_MONEY", message: `${at}.${field} must be a positive integer (VND)` })
						return undefined
					}
					return amount
				}
				const priceVnd = money("priceVnd", row.priceVnd)
				const compareAtPriceVnd = money("compareAtPriceVnd", row.compareAtPriceVnd)
				if (priceVnd !== undefined && compareAtPriceVnd !== undefined && compareAtPriceVnd < priceVnd)
					errors.push({ field: `${at}.compareAtPriceVnd`, code: "INVALID_MONEY", message: `${at}.compareAtPriceVnd must be >= priceVnd` })
				const condition = text(row.condition) || undefined
				if (condition && !(PRODUCT_CONDITIONS as readonly string[]).includes(condition))
					errors.push({ field: `${at}.condition`, code: "INVALID_ENUM", message: `${at}.condition must be one of: ${PRODUCT_CONDITIONS.join(", ")}` })
				const warranty = row.warrantyMonths
				if (warranty !== undefined && warranty !== null && warranty !== "" &&
					(typeof warranty !== "number" || !Number.isInteger(warranty) || warranty < 0 || warranty > 600))
					errors.push({ field: `${at}.warrantyMonths`, code: "INVALID", message: `${at}.warrantyMonths must be an integer 0-600` })
				const featuredImage = text(row.featuredImage) || undefined
				if (featuredImage && !/^https:\/\//.test(featuredImage) && !featuredImage.startsWith("/"))
					errors.push({ field: `${at}.featuredImage`, code: "INVALID_URL", message: `${at}.featuredImage must be an https URL or site path` })
				rows.push({
					sku, name,
					slug: text(row.slug) || undefined,
					category: text(row.category) || undefined,
					brand: text(row.brand) || undefined,
					priceVnd, compareAtPriceVnd,
					barcode: text(row.barcode) || undefined,
					condition,
					warrantyMonths: typeof warranty === "number" ? warranty : undefined,
					description: text(row.description).slice(0, 5_000) || undefined,
					featuredImage,
				})
			})
		}
		if (errors.length > 0)
			throw new ApiError("VALIDATION_FAILED", "catalog import validation failed", 400, { fields: errors })
		const created: { sku: string; id: string; slug?: string }[] = []
		const skipped: { sku: string; reason: string }[] = []
		const wouldCreate: string[] = []
		for (const row of rows) {
			const existing = await this.products.findBySku(tenantId, normalizeSku(row.sku))
			if (existing) {
				skipped.push({ sku: row.sku, reason: "sku-exists" })
				continue
			}
			if (dryRun) {
				wouldCreate.push(row.sku)
				continue
			}
			const product = await this.create(tenantId, {
				sku: row.sku,
				name: row.name,
				slug: row.slug,
				categoryId: row.category,
				brandName: row.brand,
				barcode: row.barcode,
				condition: row.condition as never,
				warrantyMonths: row.warrantyMonths,
				storefront: {
					publishStatus: "draft",
					description: row.description,
					featuredImage: row.featuredImage,
				},
			}, options)
			if (row.priceVnd !== undefined) {
				await this.createVariant(tenantId, product.id, {
					sku: `${row.sku}-1`,
					price: row.priceVnd,
					compareAtPrice: row.compareAtPriceVnd,
				}, options)
			}
			created.push({ sku: row.sku, id: product.id, slug: product.slug })
		}
		if (!dryRun) {
			this.audit(
				tenantId,
				options,
				"catalog.product.imported",
				"catalog-product",
				tenantId.trim().toLowerCase(),
				undefined,
				{
					created: created.length,
					skipped: skipped.length,
					createdSkus: created.map((row) => row.sku),
				},
			)
		}
		return { dryRun, created, skipped, wouldCreate }
	}

	/**
	 * Moderation list: newest first, optionally scoped to one product
	 * and/or status, accent-insensitive search over author/title/body.
	 * Each row carries the product name/SKU so the queue is readable
	 * without a second lookup per row.
	 */
	async listReviews(
		tenantId: string,
		filter: {
			productId?: string
			status?: string
			search?: string
			page?: unknown
			pageSize?: unknown
		} = {},
	): Promise<
		PaginatedResult<
			ProductReview & { productName?: string; productSku?: string }
		>
	> {
		const tenant = this.tenantKey(tenantId)
		if (filter.productId !== undefined && (typeof filter.productId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(filter.productId))) {
			throw new ApiError("INVALID_PRODUCT_ID", "productId must be a UUID", 400)
		}
		if (
			filter.status !== undefined &&
			!PRODUCT_REVIEW_STATUSES.includes(
				filter.status as ProductReviewStatus,
			)
		) {
			throw new ApiError(
				"INVALID_REVIEW_STATUS",
				`status must be one of: ${PRODUCT_REVIEW_STATUSES.join(", ")}`,
				400,
			)
		}
		const matched = [...this.productReviews.values()]
			.filter(
				(review) => isPlainRecord(review) && review.tenantId === tenant,
			)
			.filter(
				(review) =>
					filter.productId === undefined ||
					review.productId === filter.productId,
			)
			.filter(
				(review) =>
					filter.status === undefined ||
					review.status === filter.status,
			)
			.filter((review) =>
				matchesSearch(
					filter.search,
					review.authorName,
					review.title,
					review.content,
				),
			)
			.sort(
				(a, b) =>
					legacyTimestamp(b.createdAt) - legacyTimestamp(a.createdAt) ||
					(legacyId(a.id) < legacyId(b.id) ? 1 : -1),
			)
		const query = parsePageQuery({
			page: filter.page,
			pageSize: filter.pageSize,
		})
		const start = (query.page - 1) * query.pageSize
		const pageRows = matched.slice(start, start + query.pageSize)
		const productIds = [
			...new Set(
				pageRows
					.map((r) => r.productId)
					.filter(
						(id): id is string =>
							typeof id === "string" && id.length > 0,
					),
			),
		]
		const products = await Promise.all(productIds.map((id) => this.products.getById(tenantId, id).catch(() => undefined)))
		const byId = new Map(productIds.map((id, i) => [id, products[i]]))
		const enriched = pageRows.map((review) => ({ ...review, productName: byId.get(review.productId)?.name, productSku: byId.get(review.productId)?.sku }))
		return paginate(enriched, matched.length, query)
	}

	/** Moderation write: approve/hide/re-pend and/or set the merchant reply. */
	updateReview(
		tenantId: string,
		reviewId: string,
		patch: { status?: unknown; reply?: unknown },
		options?: CatalogCallOptions,
	): ProductReview {
		const tenant = this.tenantKey(tenantId)
		const review = this.productReviews.get(`${tenant}:${reviewId}`)
		if (!isPlainRecord(review)) {
			throw new ApiError("REVIEW_NOT_FOUND", "Review not found", 404)
		}
		const before = {
			productId: review.productId,
			authorName: review.authorName,
			rating: review.rating,
			status: review.status,
			hasReply: Boolean(review.reply),
		}
		if (patch?.status !== undefined) {
			if (
				!PRODUCT_REVIEW_STATUSES.includes(
					patch.status as ProductReviewStatus,
				)
			) {
				throw new ApiError(
					"INVALID_REVIEW_STATUS",
					`status must be one of: ${PRODUCT_REVIEW_STATUSES.join(", ")}`,
					400,
				)
			}
			review.status = patch.status as ProductReviewStatus
		}
		if (patch?.reply !== undefined) {
			if (typeof patch.reply !== "string" || patch.reply.length > 5000) {
				throw new ApiError(
					"INVALID_REVIEW",
					"reply must be a string of at most 5000 characters",
					400,
				)
			}
			const reply = patch.reply.trim()
			review.reply = reply.length > 0 ? reply : undefined
			review.repliedAt = reply.length > 0 ? Date.now() : undefined
		}
		review.updatedAt = Date.now()
		this.productReviews.set(`${tenant}:${reviewId}`, review)
		this.resyncProjectionForReview(tenantId, review.productId)
		this.audit(
			tenant,
			options,
			"catalog.review.updated",
			"catalog-review",
			review.id,
			before,
			{
				productId: review.productId,
				authorName: review.authorName,
				rating: review.rating,
				status: review.status,
				hasReply: Boolean(review.reply),
			},
		)
		return review
	}

	deleteReview(
		tenantId: string,
		reviewId: string,
		options?: CatalogCallOptions,
	): ProductReview {
		const tenant = this.tenantKey(tenantId)
		const review = this.productReviews.get(`${tenant}:${reviewId}`)
		if (!isPlainRecord(review)) {
			throw new ApiError("REVIEW_NOT_FOUND", "Review not found", 404)
		}
		this.productReviews.delete(`${tenant}:${reviewId}`)
		this.resyncProjectionForReview(tenantId, review.productId)
		this.audit(
			tenant,
			options,
			"catalog.review.deleted",
			"catalog-review",
			review.id,
			{
				productId: review.productId,
				authorName: review.authorName,
				rating: review.rating,
				status: review.status,
			},
			{ deleted: true },
		)
		return review
	}

	async getRatingSummary(
		tenantId: string,
		productId: string,
	): Promise<ProductRatingSummary> {
		await this.requireProduct(tenantId, productId)
		const tenant = this.tenantKey(tenantId)
		const reviews = [...this.productReviews.values()].filter(
			(review) =>
				isPlainRecord(review) &&
				review.tenantId === tenant &&
				review.productId === productId,
		)
		const approved = reviews.filter(
			(review) => review.status === "approved",
		)
		return {
			productId,
			approvedCount: approved.length,
			pendingCount: reviews.filter(
				(review) => review.status === "pending",
			).length,
			average:
				approved.length === 0
					? null
					: Math.round(
							(approved.reduce(
								(sum, review) => sum + legacyRating(review.rating),
								0,
							) /
								approved.length) *
								10,
						) / 10,
		}
	}

	/**
	 * Public review list for one product: approved only, newest
	 * first, sanitised (no author email, no order id/code, no tenant).
	 * The summary counts the same approved set the rating/SEO use —
	 * one catalog review store for admin, storefront and search.
	 */
	async publicProductReviews(
		tenantId: string,
		productId: string,
		pageInput: { page?: unknown; pageSize?: unknown } = {},
	): Promise<{
		items: {
			id: string
			authorName: string
			rating: number
			title?: string
			content: string
			verifiedPurchase: boolean
			reply?: string
			repliedAt?: number
			createdAt: number
		}[]
		total: number
		page: number
		pageSize: number
		totalPages: number
		summary: {
			average: number | null
			count: number
			verifiedCount: number
			distribution: Record<"1" | "2" | "3" | "4" | "5", number>
		}
	}> {
		await this.requireProduct(tenantId, productId)
		const tenant = this.tenantKey(tenantId)
		const approved = [...this.productReviews.values()]
			.filter(
				(review) =>
					isPlainRecord(review) &&
					review.tenantId === tenant &&
					review.productId === productId &&
					review.status === "approved",
			)
			.sort(
				(a, b) =>
					legacyTimestamp(b.createdAt) - legacyTimestamp(a.createdAt) ||
					(legacyId(a.id) < legacyId(b.id) ? 1 : -1),
			)
		const distribution: Record<"1" | "2" | "3" | "4" | "5", number> = {
			"1": 0,
			"2": 0,
			"3": 0,
			"4": 0,
			"5": 0,
		}
		for (const review of approved) {
			const bucket = String(legacyRating(review.rating)) as keyof typeof distribution
			if (bucket in distribution) distribution[bucket] += 1
		}
		const page = parsePageQuery(pageInput)
		const result = paginate(
			approved
				.slice(
					(page.page - 1) * page.pageSize,
					page.page * page.pageSize,
				)
				.map((review) => ({
					id: review.id,
					authorName: review.authorName,
					rating: review.rating,
					title: review.title,
					content: review.content,
					verifiedPurchase: review.verifiedPurchase === true,
					reply: review.reply,
					repliedAt: review.repliedAt,
					createdAt: review.createdAt,
				})),
			approved.length,
			page,
		)
		return {
			...result,
			summary: {
				average:
					approved.length === 0
						? null
						: Math.round(
								(approved.reduce(
									(sum, review) => sum + legacyRating(review.rating),
									0,
								) /
									approved.length) *
									10,
							) / 10,
				count: approved.length,
				verifiedCount: approved.filter(
					(review) => review.verifiedPurchase === true,
				).length,
				distribution,
			},
		}
	}

	private async requireVariant(
		tenantId: string,
		productId: string,
		variantId: string,
	): Promise<ProductVariant> {
		await this.requireProduct(tenantId, productId)
		const variant = await this.products.getVariantById(tenantId, variantId)
		if (!variant || variant.productId !== productId)
			throw new ApiError("VARIANT_NOT_FOUND", "Variant not found", 404)
		return variant
	}

	private async requireProduct(
		tenantId: string,
		productId: string,
	): Promise<ProductRecord> {
		const product = await this.products.getById(tenantId, productId)
		if (!product)
			throw new ApiError("PRODUCT_NOT_FOUND", "Product not found", 404)
		return product
	}
}

/** Stable migration SKU from a slug (idempotent re-runs). */
function techMigrationSku(slug: string): string {
	const base = slug
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
	return `TECH-${base}`.slice(0, 58).replace(/-+$/g, "") || "TECH-PRODUCT"
}

/** "12 tháng" / "1 năm" / "24 months" -> warranty months. */
function parseWarrantyMonths(value: string | undefined): number | undefined {
	if (!value) return undefined
	const text = value.toLowerCase()
	const match = text.match(/(\d+)\s*(tháng|thang|months?|năm|nam|years?)/)
	if (!match) return undefined
	const amount = Number(match[1])
	if (!Number.isInteger(amount) || amount <= 0) return undefined
	return /năm|nam|year/.test(match[2] ?? "") ? amount * 12 : amount
}
