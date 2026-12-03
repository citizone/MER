/**
 * Public product profile (SEO-01). A PublishedProduct is the storefront
 * projection of a catalog product: the catalog stays the system of record
 * for stock and pricing internals, this record carries everything a
 * public, indexable product page needs (slug, SEO fields, identifiers,
 * price snapshot, availability, optional rating).
 */
export type PublishStatus = "draft" | "published";

export type Availability =
    "in_stock" | "out_of_stock" | "preorder" | "backorder";

export interface ProductImage {
    url: string;
    alt: string;
}

export interface ProductPrice {
    amount: number;
    currency: string;
}

export interface ProductRating {
    average: number;
    count: number;
}

/** Optional per-locale overrides for the SEO fields (SEO-09). */
export interface LocalizedSeoFields {
    seoTitle?: Record<string, string>;
    seoDescription?: Record<string, string>;
}

export interface PublishedProduct {
    id: string;
    tenantId: string;
    /** Source product in modules-catalog. */
    catalogProductId: string;
    status: PublishStatus;
    slug: string;
    name: string;
    description?: string;
    seoTitle?: string;
    seoDescription?: string;
    localized?: LocalizedSeoFields;
    images: ProductImage[];
    brand?: string;
    gtin?: string;
    mpn?: string;
    sku: string;
    price: ProductPrice;
    availability: Availability;
    categoryIds: string[];
    tagIds: string[];
    rating?: ProductRating;
    createdAt: number;
    updatedAt: number;
}

/**
 * Storage contract for published products. The in-memory implementation
 * below is the current store; a PostgreSQL implementation can replace it
 * behind this interface without touching callers (same pattern as the
 * platform TraceStore / AuditStore).
 */
export interface PublishedProductStore {
    upsert(product: PublishedProduct): PublishedProduct;
    getById(tenantId: string, id: string): PublishedProduct | undefined;
    getBySlug(tenantId: string, slug: string): PublishedProduct | undefined;
    listByTenant(tenantId: string): PublishedProduct[];
    slugExists(tenantId: string, slug: string, exceptId?: string): boolean;
}

export class InMemoryPublishedProductStore implements PublishedProductStore {
    private readonly byId = new Map<string, PublishedProduct>();

    upsert(product: PublishedProduct): PublishedProduct {
        this.byId.set(product.id, product);
        return product;
    }

    getById(tenantId: string, id: string): PublishedProduct | undefined {
        const product = this.byId.get(id);
        return product && product.tenantId === tenantId ? product : undefined;
    }

    getBySlug(tenantId: string, slug: string): PublishedProduct | undefined {
        for (const product of this.byId.values()) {
            if (product.tenantId === tenantId && product.slug === slug)
                return product;
        }
        return undefined;
    }

    listByTenant(tenantId: string): PublishedProduct[] {
        return [...this.byId.values()].filter(
            (product) => product.tenantId === tenantId,
        );
    }

    slugExists(tenantId: string, slug: string, exceptId?: string): boolean {
        for (const product of this.byId.values()) {
            if (
                product.tenantId === tenantId &&
                product.slug === slug &&
                product.id !== exceptId
            )
                return true;
        }
        return false;
    }
}
