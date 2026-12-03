import { paginate, parsePageQuery } from "@mer/backend-platform";
import type { createDatabase } from "@mer/backend-platform";
import type { ProductRecord } from "../../domain/product";
import type {
    ProductListFilter,
    ProductRepository,
} from "../../application/product-repository";

interface ProductRow {
    id: string;
    tenant_id: string;
    sku: string;
    name: string;
    status: "active" | "closed";
}

function toRecord(row: ProductRow): ProductRecord {
    return {
        id: row.id,
        tenantId: row.tenant_id,
        sku: row.sku,
        name: row.name,
        status: row.status,
    };
}

/**
 * PostgreSQL implementation of ProductRepository over catalog_products
 * (migration 001 + status column from migration 002). Reads are paginated
 * in SQL; the count query shares the same filter so totals stay exact.
 */
export function productRepository(
    db: ReturnType<typeof createDatabase>,
): ProductRepository {
    return {
        async list(tenantId, filter: ProductListFilter, pageInput) {
            const query = parsePageQuery(pageInput ?? {});
            const clauses = ["tenant_id = $1"];
            const params: unknown[] = [tenantId];
            if (filter.status) {
                params.push(filter.status);
                clauses.push(`status = $${params.length}`);
            }
            if (filter.search) {
                params.push(`%${filter.search}%`);
                clauses.push(
                    `(sku ILIKE $${params.length} OR name ILIKE $${params.length})`,
                );
            }
            const where = clauses.join(" AND ");
            const totalRows = await db.query<{ count: string }[]>(
                `SELECT COUNT(*)::text AS count FROM catalog_products WHERE ${where}`,
                params,
            );
            const offset = (query.page - 1) * query.pageSize;
            const rows = await db.query<ProductRow[]>(
                `SELECT id, tenant_id, sku, name, status FROM catalog_products WHERE ${where} ORDER BY sku LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
                [...params, query.pageSize, offset],
            );
            return paginate(
                rows.map(toRecord),
                Number(totalRows[0]?.count ?? 0),
                query,
            );
        },

        async getById(tenantId, productId) {
            const rows = await db.query<ProductRow[]>(
                "SELECT id, tenant_id, sku, name, status FROM catalog_products WHERE tenant_id = $1 AND id = $2",
                [tenantId, productId],
            );
            return rows[0] ? toRecord(rows[0]) : undefined;
        },

        async findBySku(tenantId, sku) {
            const rows = await db.query<ProductRow[]>(
                "SELECT id, tenant_id, sku, name, status FROM catalog_products WHERE tenant_id = $1 AND sku = $2",
                [tenantId, sku],
            );
            return rows[0] ? toRecord(rows[0]) : undefined;
        },

        async create(record) {
            const rows = await db.query<ProductRow[]>(
                "INSERT INTO catalog_products (id, tenant_id, sku, name, status) VALUES ($1, $2, $3, $4, $5) RETURNING id, tenant_id, sku, name, status",
                [
                    record.id,
                    record.tenantId,
                    record.sku,
                    record.name,
                    record.status,
                ],
            );
            return toRecord(rows[0]!);
        },

        async update(record) {
            const rows = await db.query<ProductRow[]>(
                "UPDATE catalog_products SET sku = $3, name = $4, status = $5 WHERE tenant_id = $1 AND id = $2 RETURNING id, tenant_id, sku, name, status",
                [
                    record.tenantId,
                    record.id,
                    record.sku,
                    record.name,
                    record.status,
                ],
            );
            if (!rows[0]) throw new Error(`Product not found: ${record.id}`);
            return toRecord(rows[0]);
        },
    };
}
