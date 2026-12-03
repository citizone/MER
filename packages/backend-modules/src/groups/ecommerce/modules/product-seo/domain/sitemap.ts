import { escapeXml, joinUrl } from "./xml";
import type { Category } from "./category";
import type { PublishedProduct } from "./published-product";
import type { Tag } from "./tag";
import { isTagIndexable } from "./tag";

/**
 * Sitemap generation (SEO-07). Produces a sitemap index plus per-type
 * child sitemaps (products, categories, tags, pages). A child is split
 * into `-2`, `-3`, ... files once it passes SITEMAP_MAX_URLS entries
 * (Google's per-file limit); the limit is a parameter so tests can use
 * a small override. Product entries carry the image extension using
 * each image's alt text as image:title.
 */
export const SITEMAP_MAX_URLS = 50_000;

export interface SitemapFile {
    name: string;
    xml: string;
}

export interface GenerateSitemapsInput {
    /** Public storefront base URL, used for page locations. */
    siteBaseUrl: string;
    /** Base URL the sitemap files themselves are served from. */
    sitemapBaseUrl: string;
    products: readonly PublishedProduct[];
    categories: readonly Category[];
    tags: readonly Tag[];
    /** Published product count per tag id (thin tags stay out). */
    tagProductCounts: ReadonlyMap<string, number>;
    staticPages?: readonly { path: string; updatedAt: number }[];
    maxUrlsPerSitemap?: number;
}

interface UrlEntry {
    loc: string;
    lastmod?: number;
    images?: { loc: string; title?: string }[];
}

function urlEntryXml(entry: UrlEntry): string {
    const parts = [`<url><loc>${escapeXml(entry.loc)}</loc>`];
    if (entry.lastmod !== undefined)
        parts.push(
            `<lastmod>${new Date(entry.lastmod).toISOString()}</lastmod>`,
        );
    for (const image of entry.images ?? []) {
        parts.push("<image:image>");
        parts.push(`<image:loc>${escapeXml(image.loc)}</image:loc>`);
        if (image.title)
            parts.push(`<image:title>${escapeXml(image.title)}</image:title>`);
        parts.push("</image:image>");
    }
    parts.push("</url>");
    return parts.join("");
}

function urlsetXml(entries: readonly UrlEntry[]): string {
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
        ...entries.map(urlEntryXml),
        "</urlset>",
    ].join("\n");
}

export interface GeneratedSitemaps {
    indexName: string;
    indexXml: string;
    files: SitemapFile[];
}

export function generateSitemaps(
    input: GenerateSitemapsInput,
): GeneratedSitemaps {
    const max = input.maxUrlsPerSitemap ?? SITEMAP_MAX_URLS;
    if (max < 1) throw new RangeError("maxUrlsPerSitemap must be >= 1");
    const groups: { type: string; entries: UrlEntry[] }[] = [
        {
            type: "products",
            entries: input.products
                .filter((product) => product.status === "published")
                .map((product) => ({
                    loc: joinUrl(
                        input.siteBaseUrl,
                        `/products/${product.slug}`,
                    ),
                    lastmod: product.updatedAt,
                    images: product.images.map((image) => ({
                        loc: image.url,
                        title: image.alt || undefined,
                    })),
                })),
        },
        {
            type: "categories",
            entries: input.categories.map((category) => ({
                loc: joinUrl(input.siteBaseUrl, `/categories/${category.slug}`),
                lastmod: category.updatedAt,
            })),
        },
        {
            type: "tags",
            entries: input.tags
                .filter((tag) =>
                    isTagIndexable(input.tagProductCounts.get(tag.id) ?? 0),
                )
                .map((tag) => ({
                    loc: joinUrl(input.siteBaseUrl, `/tags/${tag.slug}`),
                    lastmod: tag.updatedAt,
                })),
        },
        {
            type: "pages",
            entries: (input.staticPages ?? []).map((page) => ({
                loc: joinUrl(input.siteBaseUrl, page.path),
                lastmod: page.updatedAt,
            })),
        },
    ];

    const files: SitemapFile[] = [];
    for (const group of groups) {
        if (group.entries.length === 0) continue;
        for (
            let start = 0, part = 1;
            start < group.entries.length;
            start += max, part += 1
        ) {
            const name =
                part === 1
                    ? `sitemap-${group.type}.xml`
                    : `sitemap-${group.type}-${part}.xml`;
            files.push({
                name,
                xml: urlsetXml(group.entries.slice(start, start + max)),
            });
        }
    }

    const indexXml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...files.map(
            (file) =>
                `<sitemap><loc>${escapeXml(joinUrl(input.sitemapBaseUrl, `/${file.name}`))}</loc></sitemap>`,
        ),
        "</sitemapindex>",
    ].join("\n");

    return { indexName: "sitemap.xml", indexXml, files };
}

/** Paths that must never be crawled (SEO-07). */
export const DEFAULT_ROBOTS_DISALLOW: readonly string[] = [
    "/api/",
    "/admin",
    "/checkout",
    "/account",
    "/cart",
];

export function generateRobotsTxt(input: {
    sitemapUrl: string;
    disallow?: readonly string[];
}): string {
    const lines = ["User-agent: *", "Allow: /"];
    for (const path of input.disallow ?? DEFAULT_ROBOTS_DISALLOW)
        lines.push(`Disallow: ${path}`);
    lines.push("", `Sitemap: ${input.sitemapUrl}`);
    return lines.join("\n");
}
