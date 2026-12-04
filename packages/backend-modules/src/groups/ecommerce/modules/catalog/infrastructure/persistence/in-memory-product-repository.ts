import { paginate, parsePageQuery } from "@mer/backend-platform"
import type { PaginatedResult } from "@mer/backend-platform"
import type { ProductRecord, ProductVariant } from "../../domain/product"
import type {
    ProductListFilter,
    ProductRepository,
} from "../../application/product-repository"

function cloneVariant(variant: ProductVariant): ProductVariant {
    return { ...variant, attributes: { ...variant.attributes } }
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
        const search = filter.search?.toLowerCase()
        const matched = [...this.byId.values()]
            .filter((record) => record.tenantId === tenantId)
            .filter(
                (record) =>
                    filter.status === undefined ||
                    record.status === filter.status,
            )
            .filter(
                (record) =>
                    search === undefined ||
                    record.sku.toLowerCase().includes(search) ||
                    record.name.toLowerCase().includes(search),
            )
            .sort((a, b) => (a.sku < b.sku ? -1 : 1))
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

    async create(record: ProductRecord): Promise<ProductRecord> {
        this.byId.set(record.id, {
            ...record,
            attributeValues: record.attributeValues
                ? { ...record.attributeValues }
                : undefined,
        })
        return record
    }

    async update(record: ProductRecord): Promise<ProductRecord> {
        this.byId.set(record.id, {
            ...record,
            attributeValues: record.attributeValues
                ? { ...record.attributeValues }
                : undefined,
        })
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
            .sort((a, b) => (a.sku < b.sku ? -1 : 1))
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
        this.variantsById.set(record.id, cloneVariant(record))
        return cloneVariant(record)
    }

    async updateVariant(record: ProductVariant): Promise<ProductVariant> {
        this.variantsById.set(record.id, cloneVariant(record))
        return cloneVariant(record)
    }
}
