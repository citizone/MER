import { randomUUID } from "node:crypto"
import {
	ApiError,
	assertNonEmptyString,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform"
import type { PaginatedResult } from "@mer/backend-platform"
import {
	FACET_SORTS,
	PRODUCT_CONDITIONS,
	PRODUCT_TYPES,
	USED_GRADES,
	normalizeSku,
} from "../domain/product"
import type {
	BuildSpec,
	FacetGroup,
	FacetStockLookup,
	FacetValueCount,
	FacetedSearchItem,
	FacetedSearchQuery,
	FacetedSearchResult,
	ProductCondition,
	ProductRecord,
	ProductType,
	ProductVariant,
	UsedGrade,
} from "../domain/product"
import { evaluateBuild } from "../domain/build-config"
import type {
	BuildComponent,
	BuildEvaluation,
	BuildSelection,
} from "../domain/build-config"
import type { ProductListFilter, ProductRepository } from "./product-repository"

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

function assertPrice(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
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

/**
 * Catalog product CRUD use cases (ARCH-18). Create/update validate the
 * SKU through the domain normalizer and reject duplicates inside the
 * tenant; delete is a soft close so order/SEO history keeps resolving.
 */
export class ManageProducts {
	constructor(
		private readonly products: ProductRepository,
		private stockLookup?: FacetStockLookup,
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
		input: { sku: string; name: string } & ProductMasterDataInput,
	): Promise<ProductRecord> {
		const sku = normalizeSku(assertNonEmptyString(input.sku, "sku"))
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
		return this.products.create({
			id: randomUUID(),
			tenantId,
			sku,
			name,
			status: "active",
			brandId: input.brandId,
			brandName: input.brandName,
			categoryId: input.categoryId,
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
		if (patch.productType !== undefined || patch.buildSpec !== undefined) {
			const productType = assertProductType(
				patch.productType ?? product.productType,
			)
			product.productType =
				productType === "standard" ? undefined : productType
			product.buildSpec = assertBuildSpec(
				productType,
				patch.buildSpec ?? product.buildSpec,
			)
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
			sku: string
			attributes?: Record<string, string>
			price: number
			compareAtPrice?: number
		} & VariantConditionInput,
	): Promise<ProductVariant> {
		await this.requireProduct(tenantId, productId)
		const sku = normalizeSku(assertNonEmptyString(input.sku, "sku"))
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
		return this.products.createVariant({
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
		})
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
		} & VariantConditionInput,
	): Promise<ProductVariant> {
		const variant = await this.requireVariant(
			tenantId,
			productId,
			variantId,
		)
		if (patch.sku !== undefined) {
			const sku = normalizeSku(assertNonEmptyString(patch.sku, "sku"))
			const variantClash = await this.products.findVariantBySku(
				tenantId,
				sku,
			)
			const productClash = await this.products.findBySku(tenantId, sku)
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
		return this.products.updateVariant(variant)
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
		if (query.q !== undefined) {
			const needle = query.q.toLowerCase()
			if (
				!item.name.toLowerCase().includes(needle) &&
				!item.sku.toLowerCase().includes(needle)
			)
				return false
		}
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
			!query.brands.includes(item.brandName ?? "")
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
			if (value === undefined || !values.includes(value)) return false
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
				productId: string;
				variantId?: string;
				name: string;
				categoryId?: string;
				price?: number;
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
