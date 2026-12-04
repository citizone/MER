import { randomUUID } from "node:crypto"
import { ApiError, assertNonEmptyString } from "@mer/backend-platform"
import type { PaginatedResult } from "@mer/backend-platform"
import {
    PRODUCT_CONDITIONS,
    USED_GRADES,
    normalizeSku,
} from "../domain/product"
import type {
    ProductCondition,
    ProductRecord,
    ProductVariant,
    UsedGrade,
} from "../domain/product"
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
