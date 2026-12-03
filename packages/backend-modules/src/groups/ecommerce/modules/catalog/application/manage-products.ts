import { randomUUID } from "node:crypto";
import { ApiError, assertNonEmptyString } from "@mer/backend-platform";
import type { PaginatedResult } from "@mer/backend-platform";
import { normalizeSku } from "../domain/product";
import type { ProductRecord } from "../domain/product";
import type {
    ProductListFilter,
    ProductRepository,
} from "./product-repository";

/**
 * Catalog product CRUD use cases (ARCH-18). Create/update validate the
 * SKU through the domain normalizer and reject duplicates inside the
 * tenant; delete is a soft close so order/SEO history keeps resolving.
 */
export class ManageProducts {
    constructor(private readonly products: ProductRepository) {}

    list(
        tenantId: string,
        filter: ProductListFilter = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): Promise<PaginatedResult<ProductRecord>> {
        return this.products.list(tenantId, filter, pageInput);
    }

    async get(tenantId: string, productId: string): Promise<ProductRecord> {
        return this.requireProduct(tenantId, productId);
    }

    async create(
        tenantId: string,
        input: { sku: string; name: string },
    ): Promise<ProductRecord> {
        const sku = normalizeSku(assertNonEmptyString(input.sku, "sku"));
        const name = assertNonEmptyString(input.name, "name");
        if (await this.products.findBySku(tenantId, sku)) {
            throw new ApiError(
                "PRODUCT_SKU_TAKEN",
                `A product with SKU ${sku} already exists in this tenant`,
                409,
            );
        }
        return this.products.create({
            id: randomUUID(),
            tenantId,
            sku,
            name,
            status: "active",
        });
    }

    async update(
        tenantId: string,
        productId: string,
        patch: { sku?: string; name?: string },
    ): Promise<ProductRecord> {
        const product = await this.requireProduct(tenantId, productId);
        if (patch.name !== undefined)
            product.name = assertNonEmptyString(patch.name, "name");
        if (patch.sku !== undefined) {
            const sku = normalizeSku(assertNonEmptyString(patch.sku, "sku"));
            const clash = await this.products.findBySku(tenantId, sku);
            if (clash && clash.id !== product.id) {
                throw new ApiError(
                    "PRODUCT_SKU_TAKEN",
                    `A product with SKU ${sku} already exists in this tenant`,
                    409,
                );
            }
            product.sku = sku;
        }
        return this.products.update(product);
    }

    /** Soft delete: the record stays, flagged closed, and leaves list defaults. */
    async close(tenantId: string, productId: string): Promise<ProductRecord> {
        const product = await this.requireProduct(tenantId, productId);
        product.status = "closed";
        return this.products.update(product);
    }

    private async requireProduct(
        tenantId: string,
        productId: string,
    ): Promise<ProductRecord> {
        const product = await this.products.getById(tenantId, productId);
        if (!product)
            throw new ApiError("PRODUCT_NOT_FOUND", "Product not found", 404);
        return product;
    }
}
