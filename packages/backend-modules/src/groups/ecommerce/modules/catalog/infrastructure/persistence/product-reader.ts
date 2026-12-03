import { createDatabase } from "@mer/backend-platform";
import type { ProductReader } from "../../application/list-products";
import type { Product } from "../../domain/product";

export function productReader(
    db: ReturnType<typeof createDatabase>,
): ProductReader {
    return {
        list(tenantId, limit) {
            return db.query<Product[]>(
                "SELECT id, sku, name FROM catalog_products WHERE tenant_id = $1 ORDER BY sku LIMIT $2",
                [tenantId, limit],
            );
        },
    };
}
