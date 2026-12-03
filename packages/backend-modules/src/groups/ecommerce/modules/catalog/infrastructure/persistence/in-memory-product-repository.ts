import { paginate, parsePageQuery } from "@mer/backend-platform";
import type { PaginatedResult } from "@mer/backend-platform";
import type { ProductRecord } from "../../domain/product";
import type {
    ProductListFilter,
    ProductRepository,
} from "../../application/product-repository";

/** In-memory ProductRepository backing the contract tests. */
export class InMemoryProductRepository implements ProductRepository {
    private readonly byId = new Map<string, ProductRecord>();

    async list(
        tenantId: string,
        filter: ProductListFilter,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): Promise<PaginatedResult<ProductRecord>> {
        const query = parsePageQuery(pageInput ?? {});
        const search = filter.search?.toLowerCase();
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
            .sort((a, b) => (a.sku < b.sku ? -1 : 1));
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    async getById(
        tenantId: string,
        productId: string,
    ): Promise<ProductRecord | undefined> {
        const record = this.byId.get(productId);
        return record && record.tenantId === tenantId ? record : undefined;
    }

    async findBySku(
        tenantId: string,
        sku: string,
    ): Promise<ProductRecord | undefined> {
        for (const record of this.byId.values()) {
            if (record.tenantId === tenantId && record.sku === sku)
                return record;
        }
        return undefined;
    }

    async create(record: ProductRecord): Promise<ProductRecord> {
        this.byId.set(record.id, { ...record });
        return record;
    }

    async update(record: ProductRecord): Promise<ProductRecord> {
        this.byId.set(record.id, { ...record });
        return record;
    }
}
