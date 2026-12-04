export interface Product {
    id: string
    sku: string
    name: string
}
export function normalizeSku(value: string): string {
    const sku = value.trim().toUpperCase()
    if (!/^[A-Z0-9_-]{1,64}$/.test(sku)) throw new RangeError("Invalid SKU")
    return sku
}

/** Lifecycle status of a catalog product: deletion is a soft close (ARCH-18). */
export type ProductStatus = "active" | "closed"

/** Full catalog record as stored per tenant (ARCH-18 CRUD surface). */
export interface ProductRecord {
    id: string
    tenantId: string
    sku: string
    name: string
    status: ProductStatus
    /**
     * GAP-01 master-data extension (all optional — records created before
     * GAP-01 simply omit them, so the legacy SKU + name behaviour is
     * unchanged): brand and category references plus structured attribute
     * values keyed by attribute-set key (e.g. { screenSize: "6.1\"" }).
     */
    brandId?: string
    brandName?: string
    categoryId?: string
    attributeValues?: Record<string, string>
}

/**
 * GAP-01: a priced variant of a product. Each variant carries its own
 * tenant-unique SKU, its attribute combination (e.g. storage + color)
 * and its own prices — retail catalogues price the variant, not the
 * base product. Prices are integer VND.
 */
export interface ProductVariant {
    id: string
    tenantId: string
    productId: string
    sku: string
    attributes: Record<string, string>
    price: number
    compareAtPrice?: number
    status: ProductStatus
}
