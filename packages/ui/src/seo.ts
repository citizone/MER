export type SeoSurface = "storefront" | "erp";

export interface SeoInput {
    title: string;
    description?: string;
    /** Absolute canonical URL for the page. */
    canonicalUrl: string;
    /** Public storefront pages are indexable; the ERP app is always noindex. */
    surface: SeoSurface;
    /**
     * Optional robots override for storefront pages (e.g. `noindex,follow`
     * for thin tag pages, `noindex,nofollow` for drafts). Ignored on the
     * ERP surface, which is always `noindex,nofollow`. Mirrors the robots
     * matrix of modules-product-seo (SEO-05).
     */
    robots?: string;
    imageUrl?: string;
    locale?: string;
}

export interface SeoMetadata {
    title: string;
    description?: string;
    canonicalUrl: string;
    robots: string;
    openGraph: {
        title: string;
        description?: string;
        url: string;
        type: "website";
        imageUrl?: string;
        locale?: string;
    };
}

const DEFAULT_DESCRIPTION_LIMIT = 160;

const ALLOWED_ROBOTS: ReadonlySet<string> = new Set([
    "index,follow",
    "noindex,follow",
    "noindex,nofollow",
]);

function clampDescription(description: string | undefined): string | undefined {
    if (!description) return undefined;
    const trimmed = description.trim();
    return trimmed.length <= DEFAULT_DESCRIPTION_LIMIT
        ? trimmed
        : `${trimmed.slice(0, DEFAULT_DESCRIPTION_LIMIT - 1)}…`;
}

/**
 * SEO metadata builder for public surfaces (ARCH-10). Storefront pages are
 * indexable with a canonical URL and Open Graph tags; ERP screens always
 * emit noindex/nofollow per ADR-0001/0002.
 */
export function buildSeoMetadata(input: SeoInput): SeoMetadata {
    const title = input.title.trim();
    if (!title) throw new RangeError("SEO title is required");
    if (!/^https?:\/\//.test(input.canonicalUrl))
        throw new RangeError("SEO canonicalUrl must be absolute");
    if (input.robots !== undefined && !ALLOWED_ROBOTS.has(input.robots)) {
        throw new RangeError(`Unsupported robots value: ${input.robots}`);
    }
    const description = clampDescription(input.description);
    const metadata: SeoMetadata = {
        title,
        canonicalUrl: input.canonicalUrl,
        robots:
            input.surface === "storefront"
                ? (input.robots ?? "index,follow")
                : "noindex,nofollow",
        openGraph: { title, url: input.canonicalUrl, type: "website" },
    };
    if (description !== undefined) {
        metadata.description = description;
        metadata.openGraph.description = description;
    }
    if (input.imageUrl !== undefined)
        metadata.openGraph.imageUrl = input.imageUrl;
    if (input.locale !== undefined) metadata.openGraph.locale = input.locale;
    return metadata;
}

/**
 * Title/description templates per storefront page type (SEO-05, added for
 * modules-product-seo). Kept identical to the server-side templates in
 * `packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/metadata.ts`;
 * a contract test asserts both renderers agree.
 */
export type SeoPageType = "product" | "category" | "tag" | "home";

export const SEO_TITLE_TEMPLATES: Record<SeoPageType, string> = {
    product: "{name} | {brand}",
    category: "{name} | {storefront}",
    tag: "{name} | {storefront}",
    home: "{storefront}",
};

export const SEO_DESCRIPTION_TEMPLATES: Record<SeoPageType, string> = {
    product: "{name} — {category} · {price}",
    category: "{name} at {storefront}",
    tag: "Products tagged {name} at {storefront}",
    home: "{storefront}",
};

export type SeoTemplateVars = Partial<
    Record<"name" | "brand" | "price" | "category" | "storefront", string>
>;

/** Substitutes {var} placeholders; missing vars collapse cleanly. */
export function renderSeoTemplate(
    template: string,
    vars: SeoTemplateVars,
): string {
    const rendered = template.replace(
        /\{(\w+)\}/g,
        (_match, key: string) => vars[key as keyof SeoTemplateVars] ?? "",
    );
    return rendered
        .replace(/\s{2,}/g, " ")
        .replace(/^[\s|·—-]+/, "")
        .replace(/[\s|·—-]+$/, "")
        .trim();
}
