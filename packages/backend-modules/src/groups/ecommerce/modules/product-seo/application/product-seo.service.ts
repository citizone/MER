import { ApiError, paginate, parsePageQuery } from "@mer/backend-platform";
import type { PaginatedResult } from "@mer/backend-platform";
import {
    buildCategoryBreadcrumb,
    collectCategorySubtreeIds,
} from "../domain/category";
import type { Category, CategoryStore } from "../domain/category";
import { buildHreflangLinks } from "../domain/hreflang";
import type { HreflangLink } from "../domain/hreflang";
import {
    buildBreadcrumbJsonLd,
    buildItemListJsonLd,
    buildProductJsonLd,
} from "../domain/json-ld";
import type { JsonLdObject } from "../domain/json-ld";
import {
    buildPageMetadata,
    formatPrice,
    robotsForPage,
} from "../domain/metadata";
import type { PageMetadata } from "../domain/metadata";
import { generateGoogleMerchantFeed } from "../domain/merchant-feed";
import type { MerchantFeedResult } from "../domain/merchant-feed";
import type {
    PublishStatus,
    PublishedProduct,
    PublishedProductStore,
} from "../domain/published-product";
import {
    RedirectRegistry,
    ensureUniqueSlug,
    slugifyVietnamese,
} from "../domain/slug";
import { generateRobotsTxt, generateSitemaps } from "../domain/sitemap";
import type { GeneratedSitemaps } from "../domain/sitemap";
import { isTagIndexable } from "../domain/tag";
import type { Tag, TagStore } from "../domain/tag";
import { runSeoAudit } from "../domain/audit";
import type { SeoAuditReport } from "../domain/audit";
import { joinUrl } from "../domain/xml";

/**
 * Storefront registry + use cases for modules-product-seo (SEO-01..10).
 * A storefront binds one tenant to a public base URL; every public read
 * resolves the storefront first and then only ever touches that tenant's
 * rows, so one tenant's products can never leak into another storefront.
 */
export interface StorefrontConfig {
    slug: string;
    tenantId: string;
    name: string;
    /** Public storefront origin, e.g. https://shop.example.com */
    baseUrl: string;
    /** URL the SEO files (sitemap, feed) are served from; defaults to baseUrl. */
    publicApiUrl?: string;
    defaultLocale: string;
    locales: readonly string[];
}

export interface PublicProductPage {
    product: PublishedProduct;
    metadata: PageMetadata;
    jsonLd: JsonLdObject[];
    breadcrumbs: { name: string; url: string }[];
    hreflang: HreflangLink[];
}

export interface PublicCategoryPage {
    category: Category;
    products: PublishedProduct[];
    metadata: PageMetadata;
    jsonLd: JsonLdObject[];
    breadcrumbs: { name: string; url: string }[];
    hreflang: HreflangLink[];
}

export interface PublicTagPage {
    tag: Tag;
    products: PublishedProduct[];
    indexable: boolean;
    metadata: PageMetadata;
    hreflang: HreflangLink[];
}

export interface CategoryTreeNode {
    category: Category;
    children: CategoryTreeNode[];
}

export interface TagOverview {
    tag: Tag;
    publishedProductCount: number;
    indexable: boolean;
}

export type PublicProductLookup =
    | { kind: "page"; page: PublicProductPage }
    | { kind: "redirect"; toSlug: string; url: string };

export class ProductSeoService {
    private readonly storefronts = new Map<string, StorefrontConfig>();

    constructor(
        private readonly products: PublishedProductStore,
        private readonly categories: CategoryStore,
        private readonly tags: TagStore,
        private readonly redirects: RedirectRegistry,
        private readonly now: () => number = () => Date.now(),
    ) {}

    registerStorefront(config: StorefrontConfig): StorefrontConfig {
        this.storefronts.set(config.slug, config);
        return config;
    }

    getStorefront(slug: string): StorefrontConfig | undefined {
        return this.storefronts.get(slug);
    }

    private requireStorefront(slug: string): StorefrontConfig {
        const storefront = this.storefronts.get(slug);
        if (!storefront)
            throw new ApiError(
                "NOT_FOUND",
                `Storefront not found: ${slug}`,
                404,
            );
        return storefront;
    }

    private requireProduct(
        tenantId: string,
        productId: string,
    ): PublishedProduct {
        const product = this.products.getById(tenantId, productId);
        if (!product) throw new ApiError("NOT_FOUND", "Product not found", 404);
        return product;
    }

    // ----- Admin use cases -------------------------------------------------

    publishProduct(tenantId: string, productId: string): PublishedProduct {
        const product = this.requireProduct(tenantId, productId);
        product.status = "published";
        product.updatedAt = this.now();
        return this.products.upsert(product);
    }

    unpublishProduct(tenantId: string, productId: string): PublishedProduct {
        const product = this.requireProduct(tenantId, productId);
        product.status = "draft";
        product.updatedAt = this.now();
        return this.products.upsert(product);
    }

    /**
     * Renames a product slug (SEO-04): the new slug is slugified, made
     * unique inside the tenant, and the old slug is registered as a 301
     * redirect straight to the new one.
     */
    renameProductSlug(
        tenantId: string,
        productId: string,
        requestedSlug: string,
    ): PublishedProduct {
        const product = this.requireProduct(tenantId, productId);
        const base = slugifyVietnamese(requestedSlug);
        if (!base)
            throw new ApiError(
                "INVALID_SLUG",
                "Slug must contain at least one letter or digit",
                400,
            );
        const unique = ensureUniqueSlug(base, (slug) =>
            this.products.slugExists(tenantId, slug, product.id),
        );
        if (unique === product.slug) return product;
        const oldSlug = product.slug;
        this.redirects.register(tenantId, oldSlug, unique);
        product.slug = unique;
        product.updatedAt = this.now();
        return this.products.upsert(product);
    }

    getAuditReport(tenantId: string): SeoAuditReport {
        const products = this.products.listByTenant(tenantId);
        const categories = this.categories.listByTenant(tenantId);
        const tags = this.tags.listByTenant(tenantId);
        const existingSlugs = new Set<string>([
            ...products
                .filter((product) => product.status === "published")
                .map((product) => product.slug),
            ...categories.map((category) => category.slug),
            ...tags.map((tag) => tag.slug),
        ]);
        return runSeoAudit({
            tenantId,
            products,
            categories,
            tags,
            redirects: this.redirects.entries(tenantId),
            existingSlugs,
            checkedAt: this.now(),
        });
    }

    /**
     * ARCH-18: paginated admin listing of the tenant's published-product
     * profiles, optionally filtered by publish status, newest first.
     */
    listPublishedProducts(
        tenantId: string,
        filter: { status?: PublishStatus } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PublishedProduct> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.products
            .listByTenant(tenantId)
            .filter(
                (product) =>
                    filter.status === undefined ||
                    product.status === filter.status,
            )
            .sort((a, b) => b.updatedAt - a.updatedAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /** ARCH-18: the tenant's category tree, roots first, children nested. */
    listCategoryTree(tenantId: string): CategoryTreeNode[] {
        const categories = this.categories.listByTenant(tenantId);
        const nodes = new Map<string, CategoryTreeNode>();
        for (const category of categories)
            nodes.set(category.id, { category, children: [] });
        const roots: CategoryTreeNode[] = [];
        for (const category of categories) {
            const node = nodes.get(category.id)!;
            const parent = category.parentId
                ? nodes.get(category.parentId)
                : undefined;
            if (parent) parent.children.push(node);
            else roots.push(node);
        }
        return roots;
    }

    /**
     * ARCH-18: tags with their published-product count and index status,
     * so admins see which tag pages Google may index (SEO-03 policy).
     */
    listTagsOverview(tenantId: string): TagOverview[] {
        const published = this.products
            .listByTenant(tenantId)
            .filter((product) => product.status === "published");
        return this.tags.listByTenant(tenantId).map((tag) => {
            const publishedProductCount = published.filter((product) =>
                product.tagIds.includes(tag.id),
            ).length;
            return {
                tag,
                publishedProductCount,
                indexable: isTagIndexable(publishedProductCount),
            };
        });
    }

    // ----- Public pages ----------------------------------------------------

    private productUrl(storefront: StorefrontConfig, slug: string): string {
        return joinUrl(storefront.baseUrl, `/products/${slug}`);
    }

    getPublicProduct(
        storefrontSlug: string,
        slug: string,
    ): PublicProductLookup | undefined {
        const storefront = this.requireStorefront(storefrontSlug);
        const product = this.products.getBySlug(storefront.tenantId, slug);
        if (!product || product.status !== "published") {
            const target = this.redirects.resolve(storefront.tenantId, slug);
            if (target)
                return {
                    kind: "redirect",
                    toSlug: target,
                    url: this.productUrl(storefront, target),
                };
            return undefined;
        }
        const categories = this.categories.listByTenant(storefront.tenantId);
        const primaryCategory = product.categoryIds
            .map((id) => categories.find((category) => category.id === id))
            .find((category) => category !== undefined);
        const breadcrumbCategories = primaryCategory
            ? buildCategoryBreadcrumb(categories, primaryCategory.id)
            : [];
        const breadcrumbs = [
            { name: storefront.name, url: storefront.baseUrl },
            ...breadcrumbCategories.map((category) => ({
                name: category.name,
                url: joinUrl(
                    storefront.baseUrl,
                    `/categories/${category.slug}`,
                ),
            })),
            {
                name: product.name,
                url: this.productUrl(storefront, product.slug),
            },
        ];
        const url = this.productUrl(storefront, product.slug);
        const metadata = buildPageMetadata({
            pageType: "product",
            baseUrl: storefront.baseUrl,
            path: `/products/${product.slug}`,
            vars: {
                name: product.name,
                brand: product.brand ?? "",
                price: formatPrice(
                    product.price.amount,
                    product.price.currency,
                ),
                category: primaryCategory?.name ?? "",
                storefront: storefront.name,
            },
            title: product.seoTitle,
            description: product.seoDescription,
            robots: robotsForPage({
                pageType: "product",
                status: product.status,
            }),
            imageUrl: product.images[0]?.url,
            locale: storefront.defaultLocale,
        });
        return {
            kind: "page",
            page: {
                product,
                metadata,
                jsonLd: [
                    buildProductJsonLd(product, url),
                    buildBreadcrumbJsonLd(breadcrumbs),
                ],
                breadcrumbs,
                hreflang: buildHreflangLinks({
                    baseUrl: storefront.baseUrl,
                    path: `/products/${product.slug}`,
                    locales: storefront.locales,
                    defaultLocale: storefront.defaultLocale,
                }),
            },
        };
    }

    getPublicCategory(
        storefrontSlug: string,
        slug: string,
    ): PublicCategoryPage | undefined {
        const storefront = this.requireStorefront(storefrontSlug);
        const category = this.categories.getBySlug(storefront.tenantId, slug);
        if (!category) return undefined;
        const categories = this.categories.listByTenant(storefront.tenantId);
        const subtreeIds = collectCategorySubtreeIds(categories, category.id);
        const products = this.products
            .listByTenant(storefront.tenantId)
            .filter(
                (product) =>
                    product.status === "published" &&
                    product.categoryIds.some((id) => subtreeIds.has(id)),
            );
        const breadcrumbCategories = buildCategoryBreadcrumb(
            categories,
            category.id,
        );
        const breadcrumbs = [
            { name: storefront.name, url: storefront.baseUrl },
            ...breadcrumbCategories.map((entry) => ({
                name: entry.name,
                url: joinUrl(storefront.baseUrl, `/categories/${entry.slug}`),
            })),
        ];
        const metadata = buildPageMetadata({
            pageType: "category",
            baseUrl: storefront.baseUrl,
            path: `/categories/${category.slug}`,
            vars: { name: category.name, storefront: storefront.name },
            description: category.description,
            robots: robotsForPage({ pageType: "category" }),
            locale: storefront.defaultLocale,
        });
        return {
            category,
            products,
            metadata,
            jsonLd: [
                buildBreadcrumbJsonLd(breadcrumbs),
                buildItemListJsonLd(
                    products.map((product) => ({
                        name: product.name,
                        url: this.productUrl(storefront, product.slug),
                    })),
                ),
            ],
            breadcrumbs,
            hreflang: buildHreflangLinks({
                baseUrl: storefront.baseUrl,
                path: `/categories/${category.slug}`,
                locales: storefront.locales,
                defaultLocale: storefront.defaultLocale,
            }),
        };
    }

    getPublicTag(
        storefrontSlug: string,
        slug: string,
    ): PublicTagPage | undefined {
        const storefront = this.requireStorefront(storefrontSlug);
        const tag = this.tags.getBySlug(storefront.tenantId, slug);
        if (!tag) return undefined;
        const products = this.products
            .listByTenant(storefront.tenantId)
            .filter(
                (product) =>
                    product.status === "published" &&
                    product.tagIds.includes(tag.id),
            );
        const metadata = buildPageMetadata({
            pageType: "tag",
            baseUrl: storefront.baseUrl,
            path: `/tags/${tag.slug}`,
            vars: { name: tag.name, storefront: storefront.name },
            robots: robotsForPage({
                pageType: "tag",
                publishedCount: products.length,
            }),
            locale: storefront.defaultLocale,
        });
        return {
            tag,
            products,
            indexable: isTagIndexable(products.length),
            metadata,
            hreflang: buildHreflangLinks({
                baseUrl: storefront.baseUrl,
                path: `/tags/${tag.slug}`,
                locales: storefront.locales,
                defaultLocale: storefront.defaultLocale,
            }),
        };
    }

    // ----- SEO files -------------------------------------------------------

    getSitemaps(storefrontSlug: string): GeneratedSitemaps {
        const storefront = this.requireStorefront(storefrontSlug);
        const products = this.products.listByTenant(storefront.tenantId);
        const tagProductCounts = new Map<string, number>();
        for (const product of products) {
            if (product.status !== "published") continue;
            for (const tagId of product.tagIds)
                tagProductCounts.set(
                    tagId,
                    (tagProductCounts.get(tagId) ?? 0) + 1,
                );
        }
        return generateSitemaps({
            siteBaseUrl: storefront.baseUrl,
            sitemapBaseUrl: storefront.publicApiUrl ?? storefront.baseUrl,
            products,
            categories: this.categories.listByTenant(storefront.tenantId),
            tags: this.tags.listByTenant(storefront.tenantId),
            tagProductCounts,
            staticPages: [{ path: "/", updatedAt: this.now() }],
        });
    }

    getRobotsTxt(storefrontSlug: string): string {
        const storefront = this.requireStorefront(storefrontSlug);
        const sitemapUrl = joinUrl(
            storefront.publicApiUrl ?? storefront.baseUrl,
            "/sitemap.xml",
        );
        return generateRobotsTxt({ sitemapUrl });
    }

    getMerchantFeed(storefrontSlug: string): MerchantFeedResult {
        const storefront = this.requireStorefront(storefrontSlug);
        return generateGoogleMerchantFeed(
            this.products.listByTenant(storefront.tenantId),
            {
                baseUrl: storefront.baseUrl,
                storefrontName: storefront.name,
                generatedAt: this.now(),
            },
        );
    }
}
