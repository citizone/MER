import { joinUrl } from "./xml";
import type { PublishStatus } from "./published-product";
import { isTagIndexable } from "./tag";

/**
 * Page metadata (SEO-05): title/description templates per page type and
 * the robots matrix. This is the server-side counterpart of the ARCH-10
 * builder in `packages/ui/src/seo.ts` (`buildSeoMetadata`) — same output
 * shape, same 160-char description clamp, same rule that only the public
 * storefront is indexable. The templates here and in the UI package are
 * kept identical and are covered by a consistency contract test.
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

export type RobotsValue =
    "index,follow" | "noindex,follow" | "noindex,nofollow";

export interface RobotsInput {
    pageType: SeoPageType;
    /** Drafts are never indexed; omit for non-product pages. */
    status?: PublishStatus;
    /** Published product count, required to judge thin tag pages. */
    publishedCount?: number;
}

/** The robots matrix (SEO-05). */
export function robotsForPage(input: RobotsInput): RobotsValue {
    if (input.status === "draft") return "noindex,nofollow";
    if (input.pageType === "tag" && !isTagIndexable(input.publishedCount ?? 0))
        return "noindex,follow";
    return "index,follow";
}

export interface PageMetadata {
    title: string;
    description?: string;
    canonicalUrl: string;
    robots: RobotsValue;
    openGraph: {
        title: string;
        description?: string;
        url: string;
        type: "website";
        imageUrl?: string;
        locale?: string;
    };
}

const DESCRIPTION_LIMIT = 160;

export function clampSeoDescription(
    description: string | undefined,
): string | undefined {
    if (!description) return undefined;
    const trimmed = description.trim();
    return trimmed.length <= DESCRIPTION_LIMIT
        ? trimmed
        : `${trimmed.slice(0, DESCRIPTION_LIMIT - 1)}…`;
}

export interface BuildPageMetadataInput {
    pageType: SeoPageType;
    baseUrl: string;
    path: string;
    vars: SeoTemplateVars;
    /** Explicit fields win over templates when provided. */
    title?: string;
    description?: string;
    robots: RobotsValue;
    imageUrl?: string;
    locale?: string;
    titleTemplates?: Partial<Record<SeoPageType, string>>;
    descriptionTemplates?: Partial<Record<SeoPageType, string>>;
}

export function buildPageMetadata(input: BuildPageMetadataInput): PageMetadata {
    const titleTemplate =
        input.titleTemplates?.[input.pageType] ??
        SEO_TITLE_TEMPLATES[input.pageType];
    const descriptionTemplate =
        input.descriptionTemplates?.[input.pageType] ??
        SEO_DESCRIPTION_TEMPLATES[input.pageType];
    const title = (
        input.title ?? renderSeoTemplate(titleTemplate, input.vars)
    ).trim();
    if (!title) throw new RangeError("SEO title is required");
    const canonicalUrl = joinUrl(input.baseUrl, input.path);
    if (!/^https?:\/\//.test(canonicalUrl))
        throw new RangeError("SEO canonicalUrl must be absolute");
    const description = clampSeoDescription(
        input.description ?? renderSeoTemplate(descriptionTemplate, input.vars),
    );
    const metadata: PageMetadata = {
        title,
        canonicalUrl,
        robots: input.robots,
        openGraph: { title, url: canonicalUrl, type: "website" },
    };
    if (description !== undefined && description !== "")
        metadata.description = description;
    if (metadata.description !== undefined)
        metadata.openGraph.description = metadata.description;
    if (input.imageUrl !== undefined)
        metadata.openGraph.imageUrl = input.imageUrl;
    if (input.locale !== undefined) metadata.openGraph.locale = input.locale;
    return metadata;
}

/** Formats a price for template vars and feeds: "123000.00 VND". */
export function formatPrice(amount: number, currency: string): string {
    return `${amount.toFixed(2)} ${currency}`;
}
