import { randomUUID } from "node:crypto"
import {
	ApiError,
	assertNonEmptyString,
	paginate,
	parsePageQuery,
	matchesSearch,
	normalizeSearchText,
} from "@mer/backend-platform"
import type { PaginatedResult } from "@mer/backend-platform"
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
		(!Number.isInteger(input.warrantyMonths) || input.warrantyMonths < 0)
	) {
		throw new ApiError(
			"INVALID_WARRANTY_MONTHS",
			"warrantyMonths must be a non-negative integer",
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
		(!Number.isInteger(input.weightGrams) || input.weightGrams < 0)
	) {
		throw new ApiError(
			"INVALID_WEIGHT",
			"weightGrams must be a non-negative integer",
			400,
		)
	}
	if (input.isDefault !== undefined && typeof input.isDefault !== "boolean") {
		throw new ApiError("INVALID_VARIANT", "isDefault must be true or false", 400)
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

	constructor(
		private readonly products: ProductRepository,
		private stockLookup?: FacetStockLookup,
		private barcodeRegistry?: BarcodeRegistryPort,
		private skuTransactions?: SkuTransactionLookup,
	) {}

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

	// ── PIM-01: automatic SKU generation ────────────────────────────

	/** Creates or replaces one SKU generation rule of the tenant. */
	setSkuRule(tenantId: string, rule: SkuGenerationRule): SkuGenerationRule {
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

	async get(tenantId: string, productId: string): Promise<ProductRecord> {
		return this.requireProduct(tenantId, productId)
	}

	async create(
		tenantId: string,
		input: { sku?: string; name: string } & ProductMasterDataInput,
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
				? await this.assertSlugFree(tenantId, assertProductSlug(input.slug))
				: await this.deriveFreeSlug(tenantId, name, sku)
		const storefront = assertStorefront(input.storefront)
		await this.assertStorefrontReferences(tenantId, storefront)
		return this.products.create({
			id: randomUUID(),
			tenantId,
			sku,
			name,
			status: "active",
			brandId: input.brandId,
			brandName: input.brandName,
			// The editor's multi-category list keeps categoryId as the
			// primary (first) category for legacy consumers.
			categoryId: input.categoryId ?? storefront?.categoryIds?.[0],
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
	}

	async update(
		tenantId: string,
		productId: string,
		patch: { sku?: string; name?: string } & ProductMasterDataInput,
	): Promise<ProductRecord> {
		const product = await this.requireProduct(tenantId, productId)
		if (patch.name !== undefined)
			product.name = assertNonEmptyString(patch.name, "name")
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
		if (patch.brandId !== undefined) product.brandId = patch.brandId
		if (patch.brandName !== undefined) product.brandName = patch.brandName
		if (patch.categoryId !== undefined)
			product.categoryId = patch.categoryId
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
				patch.slug.trim() === ""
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
		if (patch.storefront !== undefined) {
			const storefront = assertStorefront(patch.storefront)
			await this.assertStorefrontReferences(
				tenantId,
				storefront,
				product.id,
			)
			product.storefront = storefront
			if (
				patch.categoryId === undefined &&
				storefront?.categoryIds !== undefined
			) {
				product.categoryId = storefront.categoryIds[0]
			}
		}
		return this.products.update(product)
	}

	/** Soft delete: the record stays, flagged closed, and leaves list defaults. */
	async close(tenantId: string, productId: string): Promise<ProductRecord> {
		const product = await this.requireProduct(tenantId, productId)
		product.status = "closed"
		return this.products.update(product)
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
			await this.clearOtherDefaultVariants(tenantId, productId, created.id)
		}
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
	): Promise<ProductVariant> {
		const variant = await this.requireVariant(
			tenantId,
			productId,
			variantId,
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
			if (patch.image !== undefined) variant.image = variantStorefront.image
			if (patch.weightGrams !== undefined)
				variant.weightGrams = variantStorefront.weightGrams
			if (patch.isDefault !== undefined)
				variant.isDefault = variantStorefront.isDefault
		}
		const updated = await this.products.updateVariant(variant)
		if (updated.isDefault) {
			await this.clearOtherDefaultVariants(tenantId, productId, updated.id)
		}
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
	): Promise<ProductVariant> {
		const variant = await this.requireVariant(
			tenantId,
			productId,
			variantId,
		)
		variant.status = "closed"
		return this.products.updateVariant(variant)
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
		const items: FacetedSearchItem[] = []
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenantId,
				{ status: "active" },
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				const variants = await this.products.listVariants(
					tenantId,
					product.id,
				)
				for (const variant of variants) {
					if (variant.status !== "active") continue
					const availableQuantity = this.stockLookup
						? ((await this.stockLookup.availableQuantity(
								tenantId,
								variant.sku,
							)) ?? null)
						: null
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
						condition:
							variant.condition ?? product.condition ?? "new",
						grading: variant.grading ?? product.grading,
						attributes: {
							...(product.attributeValues ?? {}),
							...variant.attributes,
						},
						availableQuantity,
					})
				}
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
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
	 * Public product list for one tenant: active products whose
	 * storefront page is published (absent publishStatus = published
	 * for pre-STOREFRONT-01 records, per the domain rule; draft and
	 * pending never leak). Price/stock come from active variants and
	 * the wired inventory lookup; unknown stock stays null.
	 */
	async publicCatalogList(
		tenantId: string,
		query: PublicCatalogQuery = {},
	): Promise<PaginatedResult<PublicCatalogProduct>> {
		const parsed = this.parsePublicCatalogQuery(query)
		const views = await this.collectPublicCatalog(tenantId)
		const rows = views
			.filter((view) => this.matchesPublicCatalogQuery(view, parsed))
			.sort((a, b) => this.comparePublicCatalog(a, b, parsed.sort))
		const page = parsePageQuery({ page: query.page, pageSize: query.pageSize })
		return paginate(
			rows.slice((page.page - 1) * page.pageSize, page.page * page.pageSize),
			rows.length,
			page,
		)
	}

	/** Public detail by permalink slug; unpublished/closed is a 404. */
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
		const views = await this.collectPublicCatalog(tenantId)
		const found =
			views.find((view) => view.slug === wanted) ??
			views.find((view) => view.sku.toLowerCase() === wanted)
		if (!found) {
			throw new ApiError("PRODUCT_NOT_FOUND", "Product not found", 404, {
				slug: wanted,
			})
		}
		return found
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
			if (value === undefined || value === null || value === "") return undefined
			if (typeof value !== "string" || value.trim().length > max) {
				throw invalid(field, `${field} must be text of at most ${max} characters`)
			}
			return value.trim()
		}
		const sort = text(query.sort, "sort", 20) ?? "newest"
		if (!PUBLIC_CATALOG_SORTS.includes(sort as (typeof PUBLIC_CATALOG_SORTS)[number])) {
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
			if (value === undefined || value === null || value === "") return undefined
			const amount = typeof value === "number" ? value : Number(value)
			if (!Number.isInteger(amount) || amount < 0 || amount > 1_000_000_000_000) {
				throw invalid(field, `${field} must be a non-negative integer (VND)`)
			}
			return amount
		}
		const priceMin = priceBound(query.priceMin, "priceMin")
		const priceMax = priceBound(query.priceMax, "priceMax")
		if (priceMin !== undefined && priceMax !== undefined && priceMin > priceMax) {
			throw invalid("priceMax", "priceMax must be at least priceMin")
		}
		return {
			q: text(query.q, "q", 200),
			category: text(query.category, "category", 120),
			brand: text(query.brand, "brand", 120),
			condition: condition as ProductCondition | undefined,
			priceMin,
			priceMax,
			inStock: query.inStock === true || (query.inStock as unknown) === "true",
			sort,
		}
	}

	private async collectPublicCatalog(
		tenantId: string,
	): Promise<PublicCatalogProduct[]> {
		const tenant = tenantId.trim().toLowerCase()
		const views: PublicCatalogProduct[] = []
		let page = 1
		for (;;) {
			const result = await this.products.list(
				tenant,
				{ status: "active" },
				{ page, pageSize: 200 },
			)
			for (const product of result.items) {
				const publishStatus = product.storefront?.publishStatus
				if (publishStatus !== undefined && publishStatus !== "published") {
					continue
				}
				views.push(await this.publicCatalogView(tenant, product))
			}
			if (result.items.length === 0 || page >= result.totalPages) break
			page += 1
		}
		return views
	}

	private async publicCatalogView(
		tenant: string,
		product: ProductRecord,
	): Promise<PublicCatalogProduct> {
		const variants: PublicCatalogVariant[] = []
		for (const variant of await this.products.listVariants(tenant, product.id)) {
			if (variant.status !== "active") continue
			const availableQuantity = this.stockLookup
				? ((await this.stockLookup.availableQuantity(tenant, variant.sku)) ??
					null)
				: null
			variants.push({
				id: variant.id,
				sku: variant.sku,
				attributes: { ...variant.attributes },
				priceVnd: variant.price,
				compareAtPriceVnd: variant.compareAtPrice ?? null,
				condition: variant.condition ?? product.condition ?? "new",
				grading: variant.grading ?? product.grading,
				warrantyMonths: variant.warrantyMonths ?? product.warrantyMonths,
				image: variant.image,
				isDefault: variant.isDefault === true,
				availableQuantity,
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
			? variants.reduce((sum, variant) => sum + (variant.availableQuantity ?? 0), 0)
			: null
		const storefront = product.storefront
		return {
			id: product.id,
			slug:
				product.slug ??
				(slugifyProductName(product.name) || product.sku.toLowerCase()),
			sku: product.sku,
			name: product.name,
			brandId: product.brandId,
			brandName: product.brandName,
			categoryId: product.categoryId,
			categoryIds: [
				...new Set([
					...(product.categoryId ? [product.categoryId] : []),
					...(storefront?.categoryIds ?? []),
				]),
			],
			condition: product.condition ?? "new",
			grading: product.grading,
			warrantyMonths: product.warrantyMonths,
			productType: product.productType ?? "standard",
			description: storefront?.description,
			content: storefront?.content,
			featuredImage: storefront?.featuredImage,
			galleryImages: storefront?.galleryImages ?? [],
			tags: storefront?.tagIds ?? [],
			attributes: { ...(product.attributeValues ?? {}) },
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
		}
	}

	private matchesPublicCatalogQuery(
		view: PublicCatalogProduct,
		query: ReturnType<ManageProducts["parsePublicCatalogQuery"]>,
	): boolean {
		if (
			!matchesSearch(
				query.q,
				view.name,
				view.sku,
				view.brandName ?? "",
				view.slug,
				...Object.values(view.attributes),
				...view.variants.flatMap((variant) => [
					variant.sku,
					...Object.values(variant.attributes),
				]),
			)
		) {
			return false
		}
		if (query.category) {
			const wanted = normalizeSearchText(query.category)
			const matches = view.categoryIds.some(
				(categoryId) => normalizeSearchText(categoryId) === wanted,
			)
			if (!matches) return false
		}
		if (query.brand) {
			const wanted = normalizeSearchText(query.brand)
			if (
				normalizeSearchText(view.brandName ?? "") !== wanted &&
				normalizeSearchText(view.brandId ?? "") !== wanted
			) {
				return false
			}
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
			if (a.priceVnd === null && b.priceVnd === null) return a.slug.localeCompare(b.slug)
			if (a.priceVnd === null) return 1
			if (b.priceVnd === null) return -1
			return (a.priceVnd - b.priceVnd) * direction || a.slug.localeCompare(b.slug)
		}
		if (sort === "name-asc" || sort === "name-desc") {
			const direction = sort === "name-asc" ? 1 : -1
			return a.name.localeCompare(b.name) * direction || a.slug.localeCompare(b.slug)
		}
		return (
			(b.createdAt ?? 0) - (a.createdAt ?? 0) || a.slug.localeCompare(b.slug)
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
		const owners: { sku: string; productId?: string; variantId?: string }[] =
			[]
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
						owners.push({ sku: variant.sku, variantId: variant.id })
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
			const owners = await this.products.findBarcodeOwners(
				tenantId,
				code,
			)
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
		const base = slugifyProductName(name) || slugifyProductName(sku) || "san-pham"
		let candidate = base
		for (let suffix = 2; ; suffix += 1) {
			const clash = await this.findProductBySlug(tenantId, candidate)
			if (!clash || clash.id === exceptProductId) return candidate
			candidate = `${base}-${suffix}`
		}
	}

	/**
	 * Reference integrity for a storefront profile: assigned global
	 * options and collections/labels/taxes must exist in the tenant,
	 * and related/up-sell/cross-sell ids must be other products of the
	 * tenant. Category/tag ids belong to product-seo and are accepted
	 * as picked by the editor (that module owns their lifecycle).
	 */
	private async assertStorefrontReferences(
		tenantId: string,
		profile: ProductStorefront | undefined,
		selfProductId?: string,
	): Promise<void> {
		if (!profile) return
		const tenant = this.tenantKey(tenantId)
		for (const optionId of profile.optionIds ?? []) {
			if (!this.globalOptions.has(`${tenant}:${optionId}`)) {
				throw new ApiError(
					"OPTION_NOT_FOUND",
					`Global option ${optionId} does not exist in this tenant`,
					400,
					{ optionId },
				)
			}
		}
		const taxonomyChecks: [ProductTaxonomyKind, string[] | undefined][] = [
			["collections", profile.collectionIds],
			["labels", profile.labelIds],
			["taxes", profile.taxIds],
		]
		for (const [kind, ids] of taxonomyChecks) {
			for (const id of ids ?? []) {
				const item = this.taxonomyItems.get(`${tenant}:${id}`)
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
			for (const id of ids ?? []) {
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
			.filter((option) => option.tenantId === tenant)
			.sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1))
	}

	createGlobalOption(
		tenantId: string,
		input: GlobalOptionInput,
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
		return option
	}

	updateGlobalOption(
		tenantId: string,
		optionId: string,
		input: GlobalOptionInput,
	): GlobalProductOption {
		const tenant = this.tenantKey(tenantId)
		const existing = this.globalOptions.get(`${tenant}:${optionId}`)
		if (!existing) {
			throw new ApiError("OPTION_NOT_FOUND", "Global option not found", 404)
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
		return updated
	}

	async deleteGlobalOption(
		tenantId: string,
		optionId: string,
	): Promise<GlobalProductOption> {
		const tenant = this.tenantKey(tenantId)
		const existing = this.globalOptions.get(`${tenant}:${optionId}`)
		if (!existing) {
			throw new ApiError("OPTION_NOT_FOUND", "Global option not found", 404)
		}
		this.globalOptions.delete(`${tenant}:${optionId}`)
		await this.stripStorefrontReference(tenantId, "optionIds", optionId)
		return existing
	}

	// ── Collections / labels / taxes ────────────────────────────────

	listTaxonomyItems(
		tenantId: string,
		kindInput: unknown,
	): ProductTaxonomyItem[] {
		const tenant = this.tenantKey(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		return [...this.taxonomyItems.values()]
			.filter((item) => item.tenantId === tenant && item.kind === kind)
			.sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1))
	}

	createTaxonomyItem(
		tenantId: string,
		kindInput: unknown,
		input: TaxonomyItemInput,
	): ProductTaxonomyItem {
		const tenant = this.tenantKey(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const cleaned = assertTaxonomyItem(kind, input ?? {})
		this.assertTaxonomySlugFree(tenant, kind, cleaned.slug)
		const now = Date.now()
		const item: ProductTaxonomyItem = {
			id: randomUUID(),
			tenantId: tenant,
			kind,
			...cleaned,
			createdAt: now,
			updatedAt: now,
		}
		this.taxonomyItems.set(`${tenant}:${item.id}`, item)
		return item
	}

	updateTaxonomyItem(
		tenantId: string,
		kindInput: unknown,
		itemId: string,
		input: TaxonomyItemInput,
	): ProductTaxonomyItem {
		const tenant = this.tenantKey(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const existing = this.taxonomyItems.get(`${tenant}:${itemId}`)
		if (!existing || existing.kind !== kind) {
			throw new ApiError(
				"TAXONOMY_ITEM_NOT_FOUND",
				`${kind} entry not found`,
				404,
			)
		}
		const cleaned = assertTaxonomyItem(kind, {
			name: input?.name ?? existing.name,
			slug: input?.slug ?? existing.slug,
			description: input?.description ?? existing.description,
			rate: input?.rate ?? existing.rate,
			color: input?.color ?? existing.color,
		})
		this.assertTaxonomySlugFree(tenant, kind, cleaned.slug, itemId)
		const updated: ProductTaxonomyItem = {
			...existing,
			...cleaned,
			updatedAt: Date.now(),
		}
		this.taxonomyItems.set(`${tenant}:${itemId}`, updated)
		return updated
	}

	async deleteTaxonomyItem(
		tenantId: string,
		kindInput: unknown,
		itemId: string,
	): Promise<ProductTaxonomyItem> {
		const tenant = this.tenantKey(tenantId)
		const kind = assertTaxonomyKind(kindInput)
		const existing = this.taxonomyItems.get(`${tenant}:${itemId}`)
		if (!existing || existing.kind !== kind) {
			throw new ApiError(
				"TAXONOMY_ITEM_NOT_FOUND",
				`${kind} entry not found`,
				404,
			)
		}
		this.taxonomyItems.delete(`${tenant}:${itemId}`)
		const field =
			kind === "collections"
				? "collectionIds"
				: kind === "labels"
					? "labelIds"
					: "taxIds"
		await this.stripStorefrontReference(tenantId, field, itemId)
		return existing
	}

	private assertTaxonomySlugFree(
		tenant: string,
		kind: ProductTaxonomyKind,
		slug: string,
		exceptItemId?: string,
	): void {
		for (const item of this.taxonomyItems.values()) {
			if (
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
		field: "optionIds" | "collectionIds" | "labelIds" | "taxIds",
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

	async createReview(
		tenantId: string,
		productId: string,
		input: ProductReviewInput,
	): Promise<ProductReview> {
		await this.requireProduct(tenantId, productId)
		const tenant = this.tenantKey(tenantId)
		const cleaned = assertProductReview(input ?? {})
		const now = Date.now()
		const review: ProductReview = {
			id: randomUUID(),
			tenantId: tenant,
			productId,
			...cleaned,
			createdAt: now,
			updatedAt: now,
		}
		this.productReviews.set(`${tenant}:${review.id}`, review)
		return review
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
		PaginatedResult<ProductReview & { productName?: string; productSku?: string }>
	> {
		const tenant = this.tenantKey(tenantId)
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
			.filter((review) => review.tenantId === tenant)
			.filter(
				(review) =>
					filter.productId === undefined ||
					review.productId === filter.productId,
			)
			.filter(
				(review) =>
					filter.status === undefined || review.status === filter.status,
			)
			.filter((review) =>
				matchesSearch(
					filter.search,
					review.authorName,
					review.title,
					review.content,
				),
			)
			.sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1))
		const query = parsePageQuery({
			page: filter.page,
			pageSize: filter.pageSize,
		})
		const start = (query.page - 1) * query.pageSize
		const pageRows = matched.slice(start, start + query.pageSize)
		const enriched = []
		for (const review of pageRows) {
			const product = await this.products.getById(tenantId, review.productId)
			enriched.push({
				...review,
				productName: product?.name,
				productSku: product?.sku,
			})
		}
		return paginate(enriched, matched.length, query)
	}

	/** Moderation write: approve/hide/re-pend and/or set the merchant reply. */
	updateReview(
		tenantId: string,
		reviewId: string,
		patch: { status?: unknown; reply?: unknown },
	): ProductReview {
		const tenant = this.tenantKey(tenantId)
		const review = this.productReviews.get(`${tenant}:${reviewId}`)
		if (!review) {
			throw new ApiError("REVIEW_NOT_FOUND", "Review not found", 404)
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
		return review
	}

	deleteReview(tenantId: string, reviewId: string): ProductReview {
		const tenant = this.tenantKey(tenantId)
		const review = this.productReviews.get(`${tenant}:${reviewId}`)
		if (!review) {
			throw new ApiError("REVIEW_NOT_FOUND", "Review not found", 404)
		}
		this.productReviews.delete(`${tenant}:${reviewId}`)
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
				review.tenantId === tenant && review.productId === productId,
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
							(approved.reduce((sum, review) => sum + review.rating, 0) /
								approved.length) *
								10,
						) / 10,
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
