import { matchesSearch, paginate, parsePageQuery } from "@mer/backend-platform"
import type { PaginatedResult } from "@mer/backend-platform"
import type { ProductRecord, ProductVariant } from "../../domain/product"
import type {
	BarcodeOwner,
	ProductListFilter,
	ProductRepository,
} from "../../application/product-repository"
import {
	isPlainRecord,
	stringList,
} from "../../application/public-catalog-policy"

function cloneVariant(variant: ProductVariant): ProductVariant {
	return {
		...variant,
		attributes: isPlainRecord(variant.attributes)
			? { ...variant.attributes }
			: {},
	}
}

function cloneRecord(record: ProductRecord): ProductRecord {
	return {
		...record,
		storefront: record.storefront
			? (JSON.parse(
					JSON.stringify(record.storefront),
				) as ProductRecord["storefront"])
			: undefined,
		// Legacy shapes (prodedit2-2312): cloning a stored record
		// must not throw on scalar slots/components or a non-object
		// attribute map — the PG repository parse guards the same
		// shapes, this double mirrors it for tests/dev.
		attributeValues: isPlainRecord(record.attributeValues)
			? { ...record.attributeValues }
			: undefined,
		buildSpec: isPlainRecord(record.buildSpec)
			? {
					...record.buildSpec,
					slots: (Array.isArray(record.buildSpec.slots)
						? record.buildSpec.slots
						: []
					).map((slot) =>
						isPlainRecord(slot)
							? {
									...slot,
									componentSkus: stringList(slot.componentSkus),
								}
							: slot,
					),
					rules: (Array.isArray(record.buildSpec.rules)
						? record.buildSpec.rules
						: []
					).map((rule) => (isPlainRecord(rule) ? { ...rule } : rule)),
				}
			: undefined,
		unitConversions: Array.isArray(record.unitConversions)
			? record.unitConversions.map((conversion) =>
					isPlainRecord(conversion) ? { ...conversion } : conversion,
				)
			: undefined,
		comboSpec: isPlainRecord(record.comboSpec)
			? {
					...record.comboSpec,
					components: (Array.isArray(record.comboSpec.components)
						? record.comboSpec.components
						: []
					).map((component) =>
						isPlainRecord(component) ? { ...component } : component,
					),
				}
			: undefined,
	}
}

/** In-memory ProductRepository backing the contract tests. */
export class InMemoryProductRepository implements ProductRepository {
	private readonly byId = new Map<string, ProductRecord>()
	private readonly variantsById = new Map<string, ProductVariant>()

	async list(
		tenantId: string,
		filter: ProductListFilter,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): Promise<PaginatedResult<ProductRecord>> {
		const query = parsePageQuery(pageInput ?? {})
		const tenant = tenantId.trim().toLowerCase()
		const refs = (values?: string[]) =>
			values && values.length > 0
				? new Set(values.map((v) => v.trim().toLowerCase()))
				: undefined
		const categoryRefs = refs(filter.categoryRefs)
		const brandRefs = refs(filter.brandRefs)
		const tagRefs = refs(filter.tagRefs)
		const collectionRefs = refs(filter.collectionRefs)
		const labelRefs = refs(filter.labelRefs)
		const hasRef = (wanted: Set<string> | undefined, values: (string | undefined)[]) =>
			!wanted ||
			values.some((v) => v !== undefined && wanted.has(v.trim().toLowerCase()))
		const matched = [...this.byId.values()]
			.filter((record) => record.tenantId.trim().toLowerCase() === tenant)
			.filter((record) =>
				hasRef(categoryRefs, [
					record.categoryId,
					...stringList(
						isPlainRecord(record.storefront)
							? record.storefront.categoryIds
							: undefined,
					),
				]),
			)
			.filter((record) => hasRef(brandRefs, [record.brandId, record.brandName]))
			.filter((record) => hasRef(tagRefs, stringList(isPlainRecord(record.storefront) ? record.storefront.tagIds : undefined)))
			.filter((record) =>
				hasRef(collectionRefs, stringList(isPlainRecord(record.storefront) ? record.storefront.collectionIds : undefined)),
			)
			.filter((record) => hasRef(labelRefs, stringList(isPlainRecord(record.storefront) ? record.storefront.labelIds : undefined)))
			.filter(
				(record) =>
					filter.condition === undefined ||
					(record.condition ?? "new") === filter.condition,
			)
			.filter(
				(record) =>
					filter.publishStatus === undefined ||
					(record.storefront?.publishStatus ?? "draft") ===
						filter.publishStatus,
			)
			.filter(
				(record) =>
					filter.explicitPublishStatus === undefined ||
					record.storefront?.publishStatus ===
						filter.explicitPublishStatus,
			)
			.filter(
				(record) =>
					filter.featured === undefined ||
					(record.storefront?.isFeatured === true) === filter.featured,
			)
			.filter(
				(record) =>
					filter.status === undefined ||
					record.status === filter.status,
			)
			.filter((record) =>
				matchesSearch(
					filter.search,
					record.sku,
					record.name,
					record.slug,
					record.brandName,
				),
			)
			.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
		const start = (query.page - 1) * query.pageSize
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		)
	}

	async getById(
		tenantId: string,
		productId: string,
	): Promise<ProductRecord | undefined> {
		const record = this.byId.get(productId)
		return record && record.tenantId.trim().toLowerCase() === tenantId.trim().toLowerCase() ? record : undefined
	}

	async findBySku(
		tenantId: string,
		sku: string,
	): Promise<ProductRecord | undefined> {
		for (const record of this.byId.values()) {
			if (record.tenantId.trim().toLowerCase() === tenantId.trim().toLowerCase() && record.sku === sku)
				return record
		}
		return undefined
	}

	async findBySlug(
		tenantId: string,
		slug: string,
	): Promise<ProductRecord | undefined> {
		for (const record of this.byId.values()) {
			if (record.tenantId.trim().toLowerCase() === tenantId.trim().toLowerCase() && record.slug === slug)
				return cloneRecord(record)
		}
		return undefined
	}

	async create(record: ProductRecord): Promise<ProductRecord> {
		const now = Date.now()
		record.createdAt = record.createdAt ?? now
		record.updatedAt = now
		this.byId.set(record.id, cloneRecord(record))
		return record
	}

	async update(record: ProductRecord): Promise<ProductRecord> {
		record.updatedAt = Date.now()
		this.byId.set(record.id, cloneRecord(record))
		return record
	}

	async listVariants(
		tenantId: string,
		productId: string,
	): Promise<ProductVariant[]> {
		return [...this.variantsById.values()]
			.filter(
				(variant) =>
					variant.tenantId.trim().toLowerCase() ===
						tenantId.trim().toLowerCase() &&
					variant.productId === productId,
			)
			.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
			.map(cloneVariant)
	}

	async listVariantsForProducts(
		tenantId: string,
		productIds: readonly string[],
	): Promise<Map<string, ProductVariant[]>> {
		const wanted = new Set(productIds)
		const tenant = tenantId.trim().toLowerCase()
		const grouped = new Map<string, ProductVariant[]>()
		for (const variant of this.variantsById.values()) {
			if (
				variant.tenantId.trim().toLowerCase() !== tenant ||
				!wanted.has(variant.productId)
			)
				continue
			const list = grouped.get(variant.productId) ?? []
			list.push(cloneVariant(variant))
			grouped.set(variant.productId, list)
		}
		for (const list of grouped.values())
			list.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
		return grouped
	}

	async getVariantById(
		tenantId: string,
		variantId: string,
	): Promise<ProductVariant | undefined> {
		const variant = this.variantsById.get(variantId)
		return variant && variant.tenantId.trim().toLowerCase() === tenantId.trim().toLowerCase()
			? cloneVariant(variant)
			: undefined
	}

	async findVariantBySku(
		tenantId: string,
		sku: string,
	): Promise<ProductVariant | undefined> {
		for (const variant of this.variantsById.values()) {
			if (variant.tenantId.trim().toLowerCase() === tenantId.trim().toLowerCase() && variant.sku === sku)
				return cloneVariant(variant)
		}
		return undefined
	}

	async createVariant(record: ProductVariant): Promise<ProductVariant> {
		const now = Date.now()
		record.createdAt = record.createdAt ?? now
		record.updatedAt = now
		this.variantsById.set(record.id, cloneVariant(record))
		return cloneVariant(record)
	}

	async updateVariant(record: ProductVariant): Promise<ProductVariant> {
		record.updatedAt = Date.now()
		this.variantsById.set(record.id, cloneVariant(record))
		return cloneVariant(record)
	}

	/**
	 * Single pass over products + variants (grouped by product),
	 * replacing the O(products x variants) scan the uniqueness check
	 * used to run per create. Order matches that scan exactly:
	 * products newest-first, each product before its variants
	 * newest-first, insertion order breaking createdAt ties.
	 */
	async findBarcodeOwners(
		tenantId: string,
		barcode: string,
	): Promise<BarcodeOwner[]> {
		const variantsByProduct = new Map<string, ProductVariant[]>()
		for (const variant of this.variantsById.values()) {
			if (variant.tenantId.trim().toLowerCase() !== tenantId.trim().toLowerCase() || variant.barcode !== barcode)
				continue
			const list = variantsByProduct.get(variant.productId) ?? []
			list.push(variant)
			variantsByProduct.set(variant.productId, list)
		}
		const owners: BarcodeOwner[] = []
		const products = [...this.byId.values()]
			.filter((record) => record.tenantId.trim().toLowerCase() === tenantId.trim().toLowerCase())
			.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
		for (const product of products) {
			if (product.barcode === barcode)
				owners.push({ sku: product.sku, productId: product.id })
			const variants = (variantsByProduct.get(product.id) ?? []).sort(
				(a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0),
			)
			for (const variant of variants)
				owners.push({ sku: variant.sku, variantId: variant.id })
		}
		return owners
	}
}
