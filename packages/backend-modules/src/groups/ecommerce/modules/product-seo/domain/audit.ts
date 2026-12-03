import type { Category } from "./category";
import type { PublishedProduct } from "./published-product";
import type { RedirectEntry } from "./slug";
import { MIN_PRODUCTS_FOR_INDEX } from "./tag";
import type { Tag } from "./tag";

/**
 * SEO audit (SEO-10): a pure scan over one tenant's storefront data
 * returning scored issues — missing/duplicate titles, broken redirects,
 * products without usable images, identifier gaps that would fail the
 * Merchant feed, empty categories and thin tags.
 */
export type SeoIssueSeverity = "error" | "warning";

export interface SeoAuditIssue {
    code: string;
    severity: SeoIssueSeverity;
    entityType: "product" | "category" | "tag" | "redirect";
    entityId?: string;
    message: string;
}

export interface SeoAuditReport {
    tenantId: string;
    score: number;
    issues: SeoAuditIssue[];
    checkedAt: number;
}

export interface SeoAuditInput {
    tenantId: string;
    products: readonly PublishedProduct[];
    categories: readonly Category[];
    tags: readonly Tag[];
    redirects: readonly RedirectEntry[];
    /** Every slug that currently resolves to a live page in the tenant. */
    existingSlugs: ReadonlySet<string>;
    checkedAt?: number;
}

export function runSeoAudit(input: SeoAuditInput): SeoAuditReport {
    const issues: SeoAuditIssue[] = [];
    const published = input.products.filter(
        (product) => product.status === "published",
    );

    const titleOwners = new Map<string, string[]>();
    for (const product of published) {
        if (!product.seoTitle?.trim()) {
            issues.push({
                code: "MISSING_SEO_TITLE",
                severity: "warning",
                entityType: "product",
                entityId: product.id,
                message: `Product ${product.slug} has no seoTitle`,
            });
        }
        if (!product.seoDescription?.trim()) {
            issues.push({
                code: "MISSING_SEO_DESCRIPTION",
                severity: "warning",
                entityType: "product",
                entityId: product.id,
                message: `Product ${product.slug} has no seoDescription`,
            });
        }
        const titleKey = (product.seoTitle ?? product.name)
            .trim()
            .toLowerCase();
        titleOwners.set(titleKey, [
            ...(titleOwners.get(titleKey) ?? []),
            product.id,
        ]);
        if (product.images.length === 0) {
            issues.push({
                code: "MISSING_IMAGE",
                severity: "error",
                entityType: "product",
                entityId: product.id,
                message: `Published product ${product.slug} has no image`,
            });
        } else if (product.images.some((image) => !image.alt.trim())) {
            issues.push({
                code: "MISSING_IMAGE_ALT",
                severity: "warning",
                entityType: "product",
                entityId: product.id,
                message: `Product ${product.slug} has an image without alt text`,
            });
        }
        if (!product.gtin?.trim() && !product.mpn?.trim()) {
            issues.push({
                code: "MISSING_PRODUCT_IDENTIFIER",
                severity: "warning",
                entityType: "product",
                entityId: product.id,
                message: `Product ${product.slug} has neither gtin nor mpn (Merchant feed will reject it)`,
            });
        }
    }
    for (const [title, owners] of titleOwners) {
        if (owners.length > 1) {
            issues.push({
                code: "DUPLICATE_TITLE",
                severity: "error",
                entityType: "product",
                entityId: owners[0],
                message: `Title "${title}" is used by ${owners.length} published products: ${owners.join(", ")}`,
            });
        }
    }

    for (const redirect of input.redirects) {
        if (!input.existingSlugs.has(redirect.to)) {
            issues.push({
                code: "BROKEN_REDIRECT",
                severity: "error",
                entityType: "redirect",
                message: `Redirect ${redirect.from} -> ${redirect.to} points at a missing page`,
            });
        }
    }

    const publishedCountByCategory = new Map<string, number>();
    const publishedCountByTag = new Map<string, number>();
    for (const product of published) {
        for (const categoryId of product.categoryIds) {
            publishedCountByCategory.set(
                categoryId,
                (publishedCountByCategory.get(categoryId) ?? 0) + 1,
            );
        }
        for (const tagId of product.tagIds) {
            publishedCountByTag.set(
                tagId,
                (publishedCountByTag.get(tagId) ?? 0) + 1,
            );
        }
    }
    for (const category of input.categories) {
        if ((publishedCountByCategory.get(category.id) ?? 0) === 0) {
            issues.push({
                code: "EMPTY_CATEGORY",
                severity: "warning",
                entityType: "category",
                entityId: category.id,
                message: `Category ${category.slug} has no published products`,
            });
        }
    }
    for (const tag of input.tags) {
        const count = publishedCountByTag.get(tag.id) ?? 0;
        if (count === 0) {
            issues.push({
                code: "EMPTY_TAG",
                severity: "warning",
                entityType: "tag",
                entityId: tag.id,
                message: `Tag ${tag.slug} has no published products`,
            });
        } else if (count < MIN_PRODUCTS_FOR_INDEX) {
            issues.push({
                code: "THIN_TAG",
                severity: "warning",
                entityType: "tag",
                entityId: tag.id,
                message: `Tag ${tag.slug} has only ${count} published products (< ${MIN_PRODUCTS_FOR_INDEX}); it is served noindex`,
            });
        }
    }

    const errors = issues.filter((issue) => issue.severity === "error").length;
    const warnings = issues.length - errors;
    const score = Math.max(0, 100 - errors * 10 - warnings * 3);
    return {
        tenantId: input.tenantId,
        score,
        issues,
        checkedAt: input.checkedAt ?? Date.now(),
    };
}

/**
 * Search Console performance model (SEO-10). This is the data contract
 * plus aggregation only — no Google API call is made from here; a future
 * integration fills GscMetrics rows from the Search Console API.
 */
export interface GscMetrics {
    page: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
}

export interface GscSummary {
    pages: number;
    totalClicks: number;
    totalImpressions: number;
    ctr: number;
    averagePosition: number;
}

export function summarizeGsc(rows: readonly GscMetrics[]): GscSummary {
    const totalClicks = rows.reduce((sum, row) => sum + row.clicks, 0);
    const totalImpressions = rows.reduce(
        (sum, row) => sum + row.impressions,
        0,
    );
    const weightedPosition = rows.reduce(
        (sum, row) => sum + row.position * row.impressions,
        0,
    );
    return {
        pages: rows.length,
        totalClicks,
        totalImpressions,
        ctr: totalImpressions > 0 ? totalClicks / totalImpressions : 0,
        averagePosition:
            totalImpressions > 0 ? weightedPosition / totalImpressions : 0,
    };
}
