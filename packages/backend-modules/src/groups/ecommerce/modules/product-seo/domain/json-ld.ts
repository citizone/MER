import type { Availability, PublishedProduct } from "./published-product";

/**
 * JSON-LD structured-data builders (SEO-06). Pure functions producing
 * schema.org objects the storefront embeds as
 * `<script type="application/ld+json">`. Field choices follow Google's
 * product / breadcrumb / sitelinks-search documentation; the validator
 * below mirrors the required Product fields.
 */
export const SCHEMA_AVAILABILITY: Record<Availability, string> = {
    in_stock: "https://schema.org/InStock",
    out_of_stock: "https://schema.org/OutOfStock",
    preorder: "https://schema.org/PreOrder",
    backorder: "https://schema.org/BackOrder",
};

export type JsonLdObject = Record<string, unknown>;

export function buildProductJsonLd(
    product: PublishedProduct,
    url: string,
): JsonLdObject {
    const jsonLd: JsonLdObject = {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        image: product.images.map((image) => image.url),
        sku: product.sku,
        offers: {
            "@type": "Offer",
            url,
            priceCurrency: product.price.currency,
            price: product.price.amount.toFixed(2),
            availability: SCHEMA_AVAILABILITY[product.availability],
            itemCondition: "https://schema.org/NewCondition",
        },
    };
    if (product.description) jsonLd.description = product.description;
    else if (product.seoDescription)
        jsonLd.description = product.seoDescription;
    if (product.brand) jsonLd.brand = { "@type": "Brand", name: product.brand };
    if (product.gtin) jsonLd.gtin = product.gtin;
    if (product.mpn) jsonLd.mpn = product.mpn;
    if (product.rating) {
        jsonLd.aggregateRating = {
            "@type": "AggregateRating",
            ratingValue: product.rating.average,
            reviewCount: product.rating.count,
        };
    }
    return jsonLd;
}

export interface BreadcrumbItem {
    name: string;
    url: string;
}

export function buildBreadcrumbJsonLd(
    items: readonly BreadcrumbItem[],
): JsonLdObject {
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            item: item.url,
        })),
    };
}

export function buildItemListJsonLd(
    items: readonly BreadcrumbItem[],
): JsonLdObject {
    return {
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            url: item.url,
        })),
    };
}

export function buildOrganizationJsonLd(input: {
    name: string;
    url: string;
    logo?: string;
}): JsonLdObject {
    const jsonLd: JsonLdObject = {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: input.name,
        url: input.url,
    };
    if (input.logo) jsonLd.logo = input.logo;
    return jsonLd;
}

export function buildWebSiteJsonLd(input: {
    name: string;
    url: string;
    searchUrlTemplate: string;
}): JsonLdObject {
    return {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: input.name,
        url: input.url,
        potentialAction: {
            "@type": "SearchAction",
            target: {
                "@type": "EntryPoint",
                urlTemplate: input.searchUrlTemplate,
            },
            "query-input": "required name=search_term_string",
        },
    };
}

/**
 * Required-field check for Product JSON-LD, mirroring Google's product
 * structured-data requirements. Returns a list of problems (empty = ok).
 */
export function validateProductJsonLd(jsonLd: JsonLdObject): string[] {
    const errors: string[] = [];
    if (
        typeof jsonLd.name !== "string" ||
        (jsonLd.name as string).trim() === ""
    )
        errors.push("name is required");
    if (!Array.isArray(jsonLd.image) || jsonLd.image.length === 0)
        errors.push("image is required");
    const offers = (jsonLd.offers ?? {}) as Record<string, unknown>;
    if (offers.price === undefined || offers.price === "")
        errors.push("offers.price is required");
    if (!offers.priceCurrency) errors.push("offers.priceCurrency is required");
    if (!offers.availability) errors.push("offers.availability is required");
    return errors;
}
