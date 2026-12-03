export interface Product {
    id: string;
    sku: string;
    name: string;
}
export function normalizeSku(value: string): string {
    const sku = value.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{1,64}$/.test(sku)) throw new RangeError("Invalid SKU");
    return sku;
}

/** Lifecycle status of a catalog product: deletion is a soft close (ARCH-18). */
export type ProductStatus = "active" | "closed";

/** Full catalog record as stored per tenant (ARCH-18 CRUD surface). */
export interface ProductRecord {
    id: string;
    tenantId: string;
    sku: string;
    name: string;
    status: ProductStatus;
}
