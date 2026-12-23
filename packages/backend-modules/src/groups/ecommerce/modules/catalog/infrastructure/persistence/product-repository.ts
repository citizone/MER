import {
	normalizeSearchText,
	paginate,
	parsePageQuery,
	searchTextSqlExpression,
} from "@mer/backend-platform"
import type { createDatabase } from "@mer/backend-platform"
import type {
	BuildCompatibilityRule,
	BuildSlot,
	BuildSpec,
	ComboComponent,
	ComboSpec,
	ProductRecord,
	ProductSeo,
	ProductStorefront,
	ProductType,
	ProductVariant,
	UnitConversion,
	VariationAttribute,
} from "../../domain/product"
import { PRODUCT_TYPES } from "../../domain/product"
import type {
	ProductListFilter,
	ProductRepository,
} from "../../application/product-repository"
import {
	coerceStringAttributeMap,
	isPlainRecord,
	stringList,
} from "../../application/public-catalog-policy"

interface ProductRow {
	id: string
	tenant_id: string
	sku: string
	name: string
	status: "active" | "closed"
	brand_id: string | null
	brand_name: string | null
	category_id: string | null
	attribute_values: Record<string, string> | string | null
	condition: "new" | "used" | null
	grading: "A" | "B" | "C" | "D" | null
	warranty_months: number | string | null
	product_type: string | null
	build_spec: BuildSpec | string | null
	barcode: string | null
	base_unit: string | null
	unit_conversions: UnitConversion[] | string | null
	combo_spec: ComboSpec | string | null
	slug: string | null
	storefront: ProductStorefront | string | null
	created_at: string | Date | null
	updated_at: string | Date | null
}

interface VariantRow {
	id: string
	tenant_id: string
	product_id: string
	sku: string
	attributes: Record<string, string> | string | null
	price: string
	compare_at_price: string | null
	status: "active" | "closed"
	condition: "new" | "used" | null
	grading: "A" | "B" | "C" | "D" | null
	warranty_months: number | string | null
	barcode: string | null
	image: string | null
	weight_grams: number | string | null
	is_default: boolean | null
	created_at: string | Date | null
	updated_at: string | Date | null
}

/**
 * Legacy jsonb tolerance (prodedit2-2312). jsonb comes back parsed
 * from pg, but older seed/import rows nest wrong types inside it:
 * numeric/boolean/object attribute values, scalar tagIds, gallery
 * entries that are objects, build/combo specs with scalar slots.
 * Casting those verbatim into the domain record made downstream
 * `.trim()`/`.map()`/spread throw TypeError — the admin product
 * GET/PATCH 500 banner on seed rows. Every parse below is total:
 * known fields are coerced to their domain shape or dropped to
 * undefined, never passed through mistyped and never thrown on.
 * Unknown storefront keys are preserved (read→update round-trips
 * must not erase fields this build does not know yet).
 */

/** jsonb document: tolerate a raw JSON string as well as parsed. */
function parseJsonValue(value: unknown): unknown {
	if (typeof value !== "string") return value
	try {
		return JSON.parse(value) as unknown
	} catch {
		return undefined
	}
}

function optionalString(value: unknown): string | undefined {
	return typeof value === "string" && value !== "" ? value : undefined
}

/** Finite number from a number or numeric string, else undefined. */
function optionalNumber(value: unknown): number | undefined {
	if (typeof value === "number") {
		return Number.isFinite(value) ? value : undefined
	}
	if (typeof value === "string" && value.trim() !== "") {
		const parsed = Number(value)
		return Number.isFinite(parsed) ? parsed : undefined
	}
	return undefined
}

/**
 * Nested string-list field (categoryIds/tagIds/galleryImages/...):
 * an array keeps only its string entries; a scalar/object legacy
 * value reads as absent (undefined) instead of iterating characters
 * or throwing "not iterable" downstream.
 */
function optionalStringList(value: unknown): string[] | undefined {
	return Array.isArray(value) ? stringList(value) : undefined
}

/** attribute_values / variant attributes -> Record<string, string>. */
function parseAttributeMap(value: unknown): Record<string, string> {
	return coerceStringAttributeMap(parseJsonValue(value))
}

function parseBuildSlot(value: unknown): BuildSlot | undefined {
	if (!isPlainRecord(value)) return undefined
	const key = optionalString(value.key)
	const label = optionalString(value.label)
	if (!key || !label) return undefined
	return {
		key,
		label,
		required: value.required === true,
		componentSkus: stringList(value.componentSkus),
	}
}

function parseBuildRule(value: unknown): BuildCompatibilityRule | undefined {
	if (!isPlainRecord(value)) return undefined
	const id = optionalString(value.id)
	if (!id) return undefined
	if (value.kind === "attribute-match" || value.kind === "attribute-includes") {
		const slotA = optionalString(value.slotA)
		const slotB = optionalString(value.slotB)
		const attribute = optionalString(value.attribute)
		return slotA && slotB && attribute
			? { id, kind: value.kind, slotA, slotB, attribute }
			: undefined
	}
	if (value.kind === "power-budget") {
		const capacityAttribute = optionalString(value.capacityAttribute)
		const drawAttribute = optionalString(value.drawAttribute)
		const psuSlot = optionalString(value.psuSlot)
		const reserveWatts = optionalNumber(value.reserveWatts)
		return capacityAttribute && drawAttribute && psuSlot &&
			reserveWatts !== undefined
			? {
					id,
					kind: "power-budget",
					capacityAttribute,
					drawAttribute,
					psuSlot,
					reserveWatts,
				}
			: undefined
	}
	return undefined
}

/** GAP-16: the build spec is a jsonb document; guard its whole shape. */
function parseBuildSpec(value: unknown): BuildSpec | undefined {
	const parsed = parseJsonValue(value)
	if (!isPlainRecord(parsed)) return undefined
	const assemblyFee = optionalNumber(parsed.assemblyFee)
	// Scalar/missing slots or a mistyped fee: the spec cannot be
	// trusted to price a build, so it reads as absent (fail-closed)
	// instead of crashing slot iteration in the editor/evaluator.
	if (assemblyFee === undefined || !Array.isArray(parsed.slots)) {
		return undefined
	}
	return {
		assemblyFee,
		slots: parsed.slots
			.map(parseBuildSlot)
			.filter((slot): slot is BuildSlot => slot !== undefined),
		rules: Array.isArray(parsed.rules)
			? parsed.rules
					.map(parseBuildRule)
					.filter(
						(rule): rule is BuildCompatibilityRule =>
							rule !== undefined,
					)
			: [],
	}
}

/** PIM-01: unit conversions are a jsonb list of {unit, factor}. */
function parseUnitConversions(
	value: unknown,
): UnitConversion[] | undefined {
	const parsed = parseJsonValue(value)
	if (!Array.isArray(parsed)) return undefined
	const conversions: UnitConversion[] = []
	for (const entry of parsed) {
		if (!isPlainRecord(entry)) continue
		const unit = optionalString(entry.unit)
		const factor = optionalNumber(entry.factor)
		if (unit && factor !== undefined) conversions.push({ unit, factor })
	}
	return conversions
}

/** PIM-02: the combo spec is a jsonb document; guard its whole shape. */
function parseComboSpec(value: unknown): ComboSpec | undefined {
	const parsed = parseJsonValue(value)
	if (!isPlainRecord(parsed)) return undefined
	const price = optionalNumber(parsed.price)
	if (price === undefined || !Array.isArray(parsed.components)) {
		return undefined
	}
	const components: ComboComponent[] = []
	for (const entry of parsed.components) {
		if (!isPlainRecord(entry)) continue
		const sku = optionalString(entry.sku)
		const quantity = optionalNumber(entry.quantity)
		if (sku && quantity !== undefined && quantity > 0) {
			components.push({ sku, quantity })
		}
	}
	return {
		components,
		price,
		effectiveFrom: optionalNumber(parsed.effectiveFrom),
		effectiveTo: optionalNumber(parsed.effectiveTo),
		version: optionalNumber(parsed.version) ?? 1,
	}
}

function parseStorefrontSeo(value: unknown): ProductSeo | undefined {
	if (!isPlainRecord(value)) return undefined
	return {
		title: optionalString(value.title),
		description: optionalString(value.description),
		image: optionalString(value.image),
		index: typeof value.index === "boolean" ? value.index : undefined,
	}
}

function parseVariationAttributes(
	value: unknown,
): VariationAttribute[] | undefined {
	if (!Array.isArray(value)) return undefined
	const attributes: VariationAttribute[] = []
	for (const entry of value) {
		if (!isPlainRecord(entry)) continue
		const name = optionalString(entry.name)
		if (name && Array.isArray(entry.values)) {
			attributes.push({ name, values: stringList(entry.values) })
		}
	}
	return attributes
}

/** STOREFRONT-01: the presentation profile is a jsonb document too. */
function parseStorefront(value: unknown): ProductStorefront | undefined {
	const parsed = parseJsonValue(value)
	if (!isPlainRecord(parsed)) return undefined
	// Start from the stored document so unknown keys survive the
	// round-trip, then overwrite every known field with its guarded
	// shape (undefined = absent; JSON.stringify drops it on write).
	const storefront: Record<string, unknown> = { ...parsed }
	storefront.publishStatus =
		parsed.publishStatus === "published" ||
		parsed.publishStatus === "draft" ||
		parsed.publishStatus === "pending"
			? parsed.publishStatus
			: undefined
	storefront.description =
		typeof parsed.description === "string" ? parsed.description : undefined
	storefront.content =
		typeof parsed.content === "string" ? parsed.content : undefined
	storefront.isFeatured =
		parsed.isFeatured === true || parsed.isFeatured === "true"
			? true
			: parsed.isFeatured === false || parsed.isFeatured === "false"
				? false
				: undefined
	storefront.isNewUntil = optionalNumber(parsed.isNewUntil)
	for (const field of [
		"categoryIds",
		"collectionIds",
		"labelIds",
		"tagIds",
		"taxIds",
		"optionIds",
		"galleryImages",
		"relatedProductIds",
		"upSellProductIds",
		"crossSellProductIds",
	] as const) {
		storefront[field] = optionalStringList(parsed[field])
	}
	storefront.featuredImage = optionalString(parsed.featuredImage)
	storefront.faqs = Array.isArray(parsed.faqs)
		? parsed.faqs.flatMap((faq) =>
				isPlainRecord(faq) &&
				typeof faq.question === "string" &&
				typeof faq.answer === "string"
					? [{ question: faq.question, answer: faq.answer }]
					: [],
			)
		: undefined
	storefront.seo = parseStorefrontSeo(parsed.seo)
	storefront.variationAttributes = parseVariationAttributes(
		parsed.variationAttributes,
	)
	return storefront as ProductStorefront
}

function toRecord(row: ProductRow): ProductRecord {
	const raw = (isPlainRecord(row) ? row : {}) as Record<string, unknown>
	return {
		id: typeof raw.id === "string" ? raw.id : String(raw.id ?? ""),
		tenantId:
			typeof raw.tenant_id === "string"
				? raw.tenant_id
				: String(raw.tenant_id ?? ""),
		sku: typeof raw.sku === "string" ? raw.sku : String(raw.sku ?? ""),
		name: typeof raw.name === "string" ? raw.name : String(raw.name ?? ""),
		status: raw.status === "closed" ? "closed" : "active",
		brandId: optionalString(raw.brand_id),
		brandName: optionalString(raw.brand_name),
		categoryId: optionalString(raw.category_id),
		attributeValues: parseAttributeMap(raw.attribute_values),
		condition:
			raw.condition === "used" || raw.condition === "new"
				? raw.condition
				: undefined,
		grading:
			raw.grading === "A" || raw.grading === "B" ||
			raw.grading === "C" || raw.grading === "D"
				? raw.grading
				: undefined,
		warrantyMonths: optionalNumber(raw.warranty_months),
		productType: PRODUCT_TYPES.includes(raw.product_type as ProductType)
			? (raw.product_type as ProductType)
			: undefined,
		buildSpec: parseBuildSpec(raw.build_spec),
		barcode: optionalString(raw.barcode),
		baseUnit: optionalString(raw.base_unit),
		unitConversions: parseUnitConversions(raw.unit_conversions),
		comboSpec: parseComboSpec(raw.combo_spec),
		slug: optionalString(raw.slug),
		storefront: parseStorefront(raw.storefront),
		createdAt: raw.created_at
			? new Date(raw.created_at as string).getTime()
			: undefined,
		updatedAt: raw.updated_at
			? new Date(raw.updated_at as string).getTime()
			: undefined,
	}
}

function toVariant(row: VariantRow): ProductVariant {
	const raw = (isPlainRecord(row) ? row : {}) as Record<string, unknown>
	return {
		id: typeof raw.id === "string" ? raw.id : String(raw.id ?? ""),
		tenantId:
			typeof raw.tenant_id === "string"
				? raw.tenant_id
				: String(raw.tenant_id ?? ""),
		productId:
			typeof raw.product_id === "string"
				? raw.product_id
				: String(raw.product_id ?? ""),
		sku: typeof raw.sku === "string" ? raw.sku : String(raw.sku ?? ""),
		attributes: parseAttributeMap(raw.attributes),
		price: optionalNumber(raw.price) ?? 0,
		compareAtPrice: optionalNumber(raw.compare_at_price),
		status: raw.status === "closed" ? "closed" : "active",
		condition:
			raw.condition === "used" || raw.condition === "new"
				? raw.condition
				: undefined,
		grading:
			raw.grading === "A" || raw.grading === "B" ||
			raw.grading === "C" || raw.grading === "D"
				? raw.grading
				: undefined,
		warrantyMonths: optionalNumber(raw.warranty_months),
		barcode: optionalString(raw.barcode),
		image: optionalString(raw.image),
		weightGrams: optionalNumber(raw.weight_grams),
		isDefault: raw.is_default === true ? true : undefined,
		createdAt: raw.created_at
			? new Date(raw.created_at as string).getTime()
			: undefined,
		updatedAt: raw.updated_at
			? new Date(raw.updated_at as string).getTime()
			: undefined,
	}
}

const PRODUCT_COLUMNS =
	"id, tenant_id, sku, name, status, brand_id, brand_name, category_id, attribute_values, condition, grading, warranty_months, product_type, build_spec, barcode, base_unit, unit_conversions, combo_spec, slug, storefront, created_at, updated_at"
const VARIANT_COLUMNS =
	"id, tenant_id, product_id, sku, attributes, price, compare_at_price, status, condition, grading, warranty_months, barcode, image, weight_grams, is_default, created_at, updated_at"

/**
 * PostgreSQL implementation of ProductRepository over catalog_products
 * (migration 001 + status column from migration 002 + GAP-01 master-data
 * columns and the catalog_product_variants table from migration 003 +
 * GAP-13 condition columns from migration 004 + GAP-16/18 product_type
 * and build_spec columns from migration 005 + PIM-01/02 barcode,
 * base_unit, unit_conversions and combo_spec columns from
 * migration 006).
 * Reads are paginated in SQL; the count query shares the same filter so
 * totals stay exact.
 */
export function productRepository(
	db: ReturnType<typeof createDatabase>,
): ProductRepository {
	return {
		async list(tenantId, filter: ProductListFilter, pageInput) {
			const query = parsePageQuery(pageInput ?? {})
			const clauses = ["lower(tenant_id::text) = $1"]
			const params: unknown[] = [tenantId.trim().toLowerCase()]
			if (filter.status) {
				params.push(filter.status)
				clauses.push(`status = $${params.length}`)
			}
			// CATALOG-FIX-2012 structured filters in SQL (no tenant scan
			// in the caller): category/brand on columns + storefront
			// jsonb assignments, publish/featured on the profile.
			const jsonbRefs = (field: string, values?: string[]) => {
				if (!values || values.length === 0) return
				params.push(JSON.stringify(values))
				clauses.push(
					`EXISTS (SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(storefront->'${field}') = 'array' THEN storefront->'${field}' ELSE '[]'::jsonb END) AS ref WHERE lower(ref) IN (SELECT lower(x) FROM jsonb_array_elements_text($${params.length}::jsonb) AS x))`,
				)
			}
			if (filter.categoryRefs && filter.categoryRefs.length > 0) {
				params.push(filter.categoryRefs.map((v) => v.toLowerCase()))
				const at = params.length
				params.push(JSON.stringify(filter.categoryRefs))
				clauses.push(
					`(lower(COALESCE(category_id::text, '')) = ANY($${at}::text[]) OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(storefront->'categoryIds') = 'array' THEN storefront->'categoryIds' ELSE '[]'::jsonb END) AS ref WHERE lower(ref) IN (SELECT lower(x) FROM jsonb_array_elements_text($${params.length}::jsonb) AS x)))`,
				)
			}
			if (filter.brandRefs && filter.brandRefs.length > 0) {
				params.push(filter.brandRefs.map((v) => v.toLowerCase()))
				clauses.push(
					`(lower(COALESCE(brand_id::text, '')) = ANY($${params.length}::text[]) OR lower(COALESCE(brand_name, '')) = ANY($${params.length}::text[]))`,
				)
			}
			jsonbRefs("tagIds", filter.tagRefs)
			jsonbRefs("collectionIds", filter.collectionRefs)
			jsonbRefs("labelIds", filter.labelRefs)
			if (filter.condition) {
				params.push(filter.condition)
				clauses.push(`COALESCE(condition, 'new') = $${params.length}`)
			}
			if (filter.publishStatus) {
				params.push(filter.publishStatus)
				clauses.push(
					`COALESCE(storefront->>'publishStatus', 'draft') = $${params.length}`,
				)
			}
			if (filter.explicitPublishStatus) {
				// Public gate: no COALESCE — absent means unpublished,
				// so seed rows never reach the public catalog query.
				params.push(filter.explicitPublishStatus)
				clauses.push(
					`storefront->>'publishStatus' = $${params.length}`,
				)
			}
			if (filter.featured !== undefined) {
				params.push(filter.featured)
				clauses.push(
					`(CASE WHEN storefront->>'isFeatured' IN ('true','false') THEN (storefront->>'isFeatured')::boolean ELSE false END) = $${params.length}`,
				)
			}
			const needle = normalizeSearchText(filter.search)
			if (needle) {
				// Accent/whitespace/case-insensitive, mirroring
				// matchesSearch (incl. the space-free variant).
				params.push(`%${needle}%`, `%${needle.replace(/ /g, "")}%`)
				const skuExpr = searchTextSqlExpression("sku")
				const nameExpr = searchTextSqlExpression("name")
				const slugExpr = searchTextSqlExpression("slug")
				const brandExpr = searchTextSqlExpression("brand_name")
				clauses.push(
					`(${skuExpr} LIKE $${params.length - 1} OR ${nameExpr} LIKE $${params.length - 1} OR ${slugExpr} LIKE $${params.length - 1} OR ${brandExpr} LIKE $${params.length - 1} OR replace(${skuExpr}, ' ', '') LIKE $${params.length} OR replace(${nameExpr}, ' ', '') LIKE $${params.length})`,
				)
			}
			const where = clauses.join(" AND ")
			const totalRows = await db.query<{ count: string }[]>(
				`SELECT COUNT(*)::text AS count FROM catalog_products WHERE ${where}`,
				params,
			)
			const offset = (query.page - 1) * query.pageSize
			const rows = await db.query<ProductRow[]>(
				`SELECT ${PRODUCT_COLUMNS} FROM catalog_products WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
				[...params, query.pageSize, offset],
			)
			return paginate(
				(Array.isArray(rows) ? rows : []).filter(isPlainRecord).map(toRecord),
				Number(totalRows[0]?.count ?? 0),
				query,
			)
		},

		async getById(tenantId, productId) {
			const rows = await db.query<ProductRow[]>(
				`SELECT ${PRODUCT_COLUMNS} FROM catalog_products WHERE lower(tenant_id::text) = lower($1) AND id = $2`,
				[tenantId, productId],
			)
			return isPlainRecord(rows?.[0]) ? toRecord(rows[0]) : undefined
		},

		async findBySku(tenantId, sku) {
			const rows = await db.query<ProductRow[]>(
				`SELECT ${PRODUCT_COLUMNS} FROM catalog_products WHERE lower(tenant_id::text) = lower($1) AND sku = $2`,
				[tenantId, sku],
			)
			return isPlainRecord(rows?.[0]) ? toRecord(rows[0]) : undefined
		},

		async findBySlug(tenantId, slug) {
			const rows = await db.query<ProductRow[]>(
				`SELECT ${PRODUCT_COLUMNS} FROM catalog_products WHERE lower(tenant_id::text) = lower($1) AND slug = $2`,
				[tenantId, slug],
			)
			return isPlainRecord(rows?.[0]) ? toRecord(rows[0]) : undefined
		},

		async create(record) {
			const rows = await db.query<ProductRow[]>(
				`INSERT INTO catalog_products (id, tenant_id, sku, name, status, brand_id, brand_name, category_id, attribute_values, condition, grading, warranty_months, product_type, build_spec, barcode, base_unit, unit_conversions, combo_spec, slug, storefront) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20) RETURNING ${PRODUCT_COLUMNS}`,
				[
					record.id,
					record.tenantId,
					record.sku,
					record.name,
					record.status,
					record.brandId ?? null,
					record.brandName ?? null,
					record.categoryId ?? null,
					JSON.stringify(record.attributeValues ?? {}),
					record.condition ?? "new",
					record.grading ?? null,
					record.warrantyMonths ?? null,
					record.productType ?? null,
					record.buildSpec ? JSON.stringify(record.buildSpec) : null,
					record.barcode ?? null,
					record.baseUnit ?? null,
					record.unitConversions
						? JSON.stringify(record.unitConversions)
						: null,
					record.comboSpec ? JSON.stringify(record.comboSpec) : null,
					record.slug ?? null,
					record.storefront ? JSON.stringify(record.storefront) : null,
				],
			)
			if (!isPlainRecord(rows?.[0])) throw new Error(`Product insert returned no row: ${record.id}`)
			return toRecord(rows[0])
		},

		async update(record) {
			const rows = await db.query<ProductRow[]>(
				`UPDATE catalog_products SET sku = $3, name = $4, status = $5, brand_id = $6, brand_name = $7, category_id = $8, attribute_values = $9, condition = $10, grading = $11, warranty_months = $12, product_type = $13, build_spec = $14, barcode = $15, base_unit = $16, unit_conversions = $17, combo_spec = $18, slug = $19, storefront = $20, updated_at = now() WHERE lower(tenant_id::text) = lower($1) AND id = $2 RETURNING ${PRODUCT_COLUMNS}`,
				[
					record.tenantId,
					record.id,
					record.sku,
					record.name,
					record.status,
					record.brandId ?? null,
					record.brandName ?? null,
					record.categoryId ?? null,
					JSON.stringify(record.attributeValues ?? {}),
					record.condition ?? "new",
					record.grading ?? null,
					record.warrantyMonths ?? null,
					record.productType ?? null,
					record.buildSpec ? JSON.stringify(record.buildSpec) : null,
					record.barcode ?? null,
					record.baseUnit ?? null,
					record.unitConversions
						? JSON.stringify(record.unitConversions)
						: null,
					record.comboSpec ? JSON.stringify(record.comboSpec) : null,
					record.slug ?? null,
					record.storefront ? JSON.stringify(record.storefront) : null,
				],
			)
			if (!rows[0]) throw new Error(`Product not found: ${record.id}`)
			return toRecord(rows[0])
		},

		async listVariants(tenantId, productId) {
			const rows = await db.query<VariantRow[]>(
				`SELECT ${VARIANT_COLUMNS} FROM catalog_product_variants WHERE lower(tenant_id::text) = lower($1) AND product_id = $2 ORDER BY created_at DESC, id DESC`,
				[tenantId, productId],
			)
			return (Array.isArray(rows) ? rows : []).filter(isPlainRecord).map(toVariant)
		},

		async listVariantsForProducts(tenantId, productIds) {
			const grouped = new Map<string, ProductVariant[]>()
			if (productIds.length === 0) return grouped
			// One indexed query per chunk instead of one per product.
			for (let start = 0; start < productIds.length; start += 500) {
				const chunk = productIds.slice(start, start + 500)
				const rows = await db.query<VariantRow[]>(
					`SELECT ${VARIANT_COLUMNS} FROM catalog_product_variants WHERE lower(tenant_id::text) = lower($1) AND product_id = ANY($2::uuid[]) ORDER BY created_at DESC, id DESC`,
					[tenantId, chunk],
				)
				for (const row of Array.isArray(rows) ? rows : []) {
					if (!isPlainRecord(row)) continue
					const variant = toVariant(row)
					const list = grouped.get(variant.productId) ?? []
					list.push(variant)
					grouped.set(variant.productId, list)
				}
			}
			return grouped
		},

		async getVariantById(tenantId, variantId) {
			const rows = await db.query<VariantRow[]>(
				`SELECT ${VARIANT_COLUMNS} FROM catalog_product_variants WHERE lower(tenant_id::text) = lower($1) AND id = $2`,
				[tenantId, variantId],
			)
			return isPlainRecord(rows?.[0]) ? toVariant(rows[0]) : undefined
		},

		async findVariantBySku(tenantId, sku) {
			const rows = await db.query<VariantRow[]>(
				`SELECT ${VARIANT_COLUMNS} FROM catalog_product_variants WHERE lower(tenant_id::text) = lower($1) AND sku = $2`,
				[tenantId, sku],
			)
			return isPlainRecord(rows?.[0]) ? toVariant(rows[0]) : undefined
		},

		async createVariant(record) {
			const rows = await db.query<VariantRow[]>(
				`INSERT INTO catalog_product_variants (id, tenant_id, product_id, sku, attributes, price, compare_at_price, status, condition, grading, warranty_months, barcode, image, weight_grams, is_default) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING ${VARIANT_COLUMNS}`,
				[
					record.id,
					record.tenantId,
					record.productId,
					record.sku,
					JSON.stringify(record.attributes),
					record.price,
					record.compareAtPrice ?? null,
					record.status,
					record.condition ?? "new",
					record.grading ?? null,
					record.warrantyMonths ?? null,
					record.barcode ?? null,
					record.image ?? null,
					record.weightGrams ?? null,
					record.isDefault === true,
				],
			)
			if (!isPlainRecord(rows?.[0])) throw new Error(`Variant insert returned no row: ${record.id}`)
			return toVariant(rows[0])
		},

		async updateVariant(record) {
			const rows = await db.query<VariantRow[]>(
				`UPDATE catalog_product_variants SET sku = $3, attributes = $4, price = $5, compare_at_price = $6, status = $7, condition = $8, grading = $9, warranty_months = $10, barcode = $11, image = $12, weight_grams = $13, is_default = $14, updated_at = now() WHERE lower(tenant_id::text) = lower($1) AND id = $2 RETURNING ${VARIANT_COLUMNS}`,
				[
					record.tenantId,
					record.id,
					record.sku,
					JSON.stringify(record.attributes),
					record.price,
					record.compareAtPrice ?? null,
					record.status,
					record.condition ?? "new",
					record.grading ?? null,
					record.warrantyMonths ?? null,
					record.barcode ?? null,
					record.image ?? null,
					record.weightGrams ?? null,
					record.isDefault === true,
				],
			)
			if (!rows[0]) throw new Error(`Variant not found: ${record.id}`)
			return toVariant(rows[0])
		},

		/**
		 * Barcode owners via the per-tenant barcode unique indexes
		 * (migration 006): two indexed lookups instead of paging the
		 * whole catalog and querying variants per product. Owners are
		 * ordered as the old full scan met them — products
		 * newest-first (created_at DESC, id DESC), each product
		 * before its variants newest-first — so the SKU named in a
		 * BARCODE_TAKEN error is unchanged.
		 */
		async findBarcodeOwners(tenantId, barcode) {
			const productRows = await db.query<
				{ id: string; sku: string; created_at: string | Date | null }[]
			>(
				`SELECT id, sku, created_at FROM catalog_products WHERE lower(tenant_id::text) = lower($1) AND barcode = $2`,
				[tenantId, barcode],
			)
			const variantRows = await db.query<
				{
					id: string
					sku: string
					product_id: string
					created_at: string | Date | null
					product_created_at: string | Date | null
				}[]
			>(
				`SELECT v.id, v.sku, v.product_id, v.created_at, p.created_at AS product_created_at FROM catalog_product_variants v JOIN catalog_products p ON p.id = v.product_id AND lower(p.tenant_id::text) = lower(v.tenant_id::text) WHERE lower(v.tenant_id::text) = lower($1) AND v.barcode = $2`,
				[tenantId, barcode],
			)
			const at = (value: string | Date | null) =>
				value ? new Date(value).getTime() : 0
			const owners = [
				...productRows.map((row) => ({
					sku: row.sku,
					productId: row.id,
					productAt: at(row.created_at),
					rank: 0,
					at: at(row.created_at),
					id: row.id,
				})),
				...variantRows.map((row) => ({
					sku: row.sku,
					variantId: row.id,
					productAt: at(row.product_created_at),
					rank: 1,
					at: at(row.created_at),
					id: row.id,
				})),
			]
			owners.sort(
				(a, b) =>
					b.productAt - a.productAt ||
					a.rank - b.rank ||
					b.at - a.at ||
					(a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
			)
			return owners.map((owner) =>
				"productId" in owner
					? { sku: owner.sku, productId: owner.productId }
					: { sku: owner.sku, variantId: owner.variantId },
			)
		},
	}
}
