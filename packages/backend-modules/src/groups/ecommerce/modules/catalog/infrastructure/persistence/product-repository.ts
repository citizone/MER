import {
	normalizeSearchText,
	paginate,
	parsePageQuery,
	searchTextSqlExpression,
} from "@mer/backend-platform"
import type { createDatabase } from "@mer/backend-platform"
import type {
	BuildSpec,
	ComboSpec,
	ProductRecord,
	ProductStorefront,
	ProductType,
	ProductVariant,
	UnitConversion,
} from "../../domain/product"
import type {
	ProductListFilter,
	ProductRepository,
} from "../../application/product-repository"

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

/** jsonb comes back parsed from pg, but tolerate a raw string too. */
function parseJsonObject(
	value: Record<string, string> | string | null,
): Record<string, string> {
	if (value === null || value === undefined) return {}
	if (typeof value === "string") {
		try {
			const parsed: unknown = JSON.parse(value)
			return parsed && typeof parsed === "object"
				? (parsed as Record<string, string>)
				: {}
		} catch {
			return {}
		}
	}
	return value
}

/** GAP-16: the build spec is a jsonb document; tolerate a raw string too. */
function parseBuildSpec(
	value: BuildSpec | string | null,
): BuildSpec | undefined {
	if (value === null || value === undefined) return undefined
	if (typeof value === "string") {
		try {
			const parsed: unknown = JSON.parse(value)
			return parsed && typeof parsed === "object"
				? (parsed as BuildSpec)
				: undefined
		} catch {
			return undefined
		}
	}
	return value
}

/** PIM-01/02 (migration 006): the unit-conversion list and the combo spec are jsonb documents too. */
function parseJsonArray<T>(value: T[] | string | null): T[] | undefined {
	if (value === null || value === undefined) return undefined
	if (typeof value === "string") {
		try {
			const parsed: unknown = JSON.parse(value)
			return Array.isArray(parsed) ? (parsed as T[]) : undefined
		} catch {
			return undefined
		}
	}
	return value
}

function parseComboSpec(
	value: ComboSpec | string | null,
): ComboSpec | undefined {
	if (value === null || value === undefined) return undefined
	if (typeof value === "string") {
		try {
			const parsed: unknown = JSON.parse(value)
			return parsed && typeof parsed === "object"
				? (parsed as ComboSpec)
				: undefined
		} catch {
			return undefined
		}
	}
	return value
}

/** STOREFRONT-01: the presentation profile is a jsonb document too. */
function parseStorefront(
	value: ProductStorefront | string | null,
): ProductStorefront | undefined {
	if (value === null || value === undefined) return undefined
	if (typeof value === "string") {
		try {
			const parsed: unknown = JSON.parse(value)
			return parsed && typeof parsed === "object" && !Array.isArray(parsed)
				? (parsed as ProductStorefront)
				: undefined
		} catch {
			return undefined
		}
	}
	return typeof value === "object" && !Array.isArray(value) ? value : undefined
}

function toRecord(row: ProductRow): ProductRecord {
	return {
		id: row.id,
		tenantId: row.tenant_id,
		sku: row.sku,
		name: row.name,
		status: row.status,
		brandId: row.brand_id ?? undefined,
		brandName: row.brand_name ?? undefined,
		categoryId: row.category_id ?? undefined,
		attributeValues: parseJsonObject(row.attribute_values),
		condition: row.condition ?? undefined,
		grading: row.grading ?? undefined,
		warrantyMonths:
			row.warranty_months === null
				? undefined
				: Number(row.warranty_months),
		productType:
			row.product_type === null
				? undefined
				: (row.product_type as ProductType),
		buildSpec: parseBuildSpec(row.build_spec),
		barcode: row.barcode ?? undefined,
		baseUnit: row.base_unit ?? undefined,
		unitConversions: parseJsonArray<UnitConversion>(row.unit_conversions),
		comboSpec: parseComboSpec(row.combo_spec),
		slug: row.slug ?? undefined,
		storefront: parseStorefront(row.storefront),
		createdAt: row.created_at ? new Date(row.created_at).getTime() : undefined,
		updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : undefined,
	}
}

function toVariant(row: VariantRow): ProductVariant {
	return {
		id: row.id,
		tenantId: row.tenant_id,
		productId: row.product_id,
		sku: row.sku,
		attributes: parseJsonObject(row.attributes),
		price: Number(row.price),
		compareAtPrice:
			row.compare_at_price === null
				? undefined
				: Number(row.compare_at_price),
		status: row.status,
		condition: row.condition ?? undefined,
		grading: row.grading ?? undefined,
		warrantyMonths:
			row.warranty_months === null
				? undefined
				: Number(row.warranty_months),
		barcode: row.barcode ?? undefined,
		image: row.image ?? undefined,
		weightGrams:
			row.weight_grams === null ? undefined : Number(row.weight_grams),
		isDefault: row.is_default === true ? true : undefined,
		createdAt: row.created_at ? new Date(row.created_at).getTime() : undefined,
		updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : undefined,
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
					`(lower(COALESCE(category_id, '')) = ANY($${at}::text[]) OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(storefront->'categoryIds') = 'array' THEN storefront->'categoryIds' ELSE '[]'::jsonb END) AS ref WHERE lower(ref) IN (SELECT lower(x) FROM jsonb_array_elements_text($${params.length}::jsonb) AS x)))`,
				)
			}
			if (filter.brandRefs && filter.brandRefs.length > 0) {
				params.push(filter.brandRefs.map((v) => v.toLowerCase()))
				clauses.push(
					`(lower(COALESCE(brand_id, '')) = ANY($${params.length}::text[]) OR lower(COALESCE(brand_name, '')) = ANY($${params.length}::text[]))`,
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
				rows.map(toRecord),
				Number(totalRows[0]?.count ?? 0),
				query,
			)
		},

		async getById(tenantId, productId) {
			const rows = await db.query<ProductRow[]>(
				`SELECT ${PRODUCT_COLUMNS} FROM catalog_products WHERE lower(tenant_id::text) = lower($1) AND id = $2`,
				[tenantId, productId],
			)
			return rows[0] ? toRecord(rows[0]) : undefined
		},

		async findBySku(tenantId, sku) {
			const rows = await db.query<ProductRow[]>(
				`SELECT ${PRODUCT_COLUMNS} FROM catalog_products WHERE lower(tenant_id::text) = lower($1) AND sku = $2`,
				[tenantId, sku],
			)
			return rows[0] ? toRecord(rows[0]) : undefined
		},

		async findBySlug(tenantId, slug) {
			const rows = await db.query<ProductRow[]>(
				`SELECT ${PRODUCT_COLUMNS} FROM catalog_products WHERE lower(tenant_id::text) = lower($1) AND slug = $2`,
				[tenantId, slug],
			)
			return rows[0] ? toRecord(rows[0]) : undefined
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
			return toRecord(rows[0]!)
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
			return rows.map(toVariant)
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
				for (const row of rows) {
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
			return rows[0] ? toVariant(rows[0]) : undefined
		},

		async findVariantBySku(tenantId, sku) {
			const rows = await db.query<VariantRow[]>(
				`SELECT ${VARIANT_COLUMNS} FROM catalog_product_variants WHERE lower(tenant_id::text) = lower($1) AND sku = $2`,
				[tenantId, sku],
			)
			return rows[0] ? toVariant(rows[0]) : undefined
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
			return toVariant(rows[0]!)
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
				`SELECT v.id, v.sku, v.product_id, v.created_at, p.created_at AS product_created_at FROM catalog_product_variants v JOIN catalog_products p ON p.id = v.product_id AND lower(p.tenant_id) = lower(v.tenant_id::text) WHERE lower(v.tenant_id::text) = lower($1) AND v.barcode = $2`,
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
