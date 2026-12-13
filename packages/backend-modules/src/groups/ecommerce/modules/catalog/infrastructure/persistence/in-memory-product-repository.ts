import { matchesSearch, paginate, parsePageQuery } from "@mer/backend-platform"
import type { PaginatedResult } from "@mer/backend-platform"
import type { ProductRecord, ProductVariant } from "../../domain/product"
import type {
	BarcodeOwner,
	ProductListFilter,
	ProductRepository,
} from "../../application/product-repository"

function cloneVariant(variant: ProductVariant): ProductVariant {
	return { ...variant, attributes: { ...variant.attributes } }
}

function cloneRecord(record: ProductRecord): ProductRecord {
	return {
		...record,
		storefront: record.storefront
			? (JSON.parse(
					JSON.stringify(record.storefront),
				) as ProductRecord["storefront"])
			: undefined,
		attributeValues: record.attributeValues
			? { ...record.attributeValues }
			: undefined,
		buildSpec: record.buildSpec
			? {
					...record.buildSpec,
					slots: record.buildSpec.slots.map((slot) => ({
						...slot,
						componentSkus: [...slot.componentSkus],
					})),
					rules: record.buildSpec.rules.map((rule) => ({ ...rule })),
				}
			: undefined,
		unitConversions: record.unitConversions
			? record.unitConversions.map((conversion) => ({ ...conversion }))
			: undefined,
		comboSpec: record.comboSpec
			? {
					...record.comboSpec,
					components: record.comboSpec.components.map(
						(component) => ({
							...component,
						}),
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
		const matched = [...this.byId.values()]
			.filter((record) => record.tenantId === tenantId)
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
		return record && record.tenantId === tenantId ? record : undefined
	}

	async findBySku(
		tenantId: string,
		sku: string,
	): Promise<ProductRecord | undefined> {
		for (const record of this.byId.values()) {
			if (record.tenantId === tenantId && record.sku === sku)
				return record
		}
		return undefined
	}

	async findBySlug(
		tenantId: string,
		slug: string,
	): Promise<ProductRecord | undefined> {
		for (const record of this.byId.values()) {
			if (record.tenantId === tenantId && record.slug === slug)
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
					variant.tenantId === tenantId &&
					variant.productId === productId,
			)
			.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
			.map(cloneVariant)
	}

	async getVariantById(
		tenantId: string,
		variantId: string,
	): Promise<ProductVariant | undefined> {
		const variant = this.variantsById.get(variantId)
		return variant && variant.tenantId === tenantId
			? cloneVariant(variant)
			: undefined
	}

	async findVariantBySku(
		tenantId: string,
		sku: string,
	): Promise<ProductVariant | undefined> {
		for (const variant of this.variantsById.values()) {
			if (variant.tenantId === tenantId && variant.sku === sku)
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
			if (variant.tenantId !== tenantId || variant.barcode !== barcode)
				continue
			const list = variantsByProduct.get(variant.productId) ?? []
			list.push(variant)
			variantsByProduct.set(variant.productId, list)
		}
		const owners: BarcodeOwner[] = []
		const products = [...this.byId.values()]
			.filter((record) => record.tenantId === tenantId)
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
