import { joinUrl } from "./xml";

/**
 * Hreflang alternates (SEO-09). Every locale version of a page lists all
 * the others plus an `x-default` entry pointing at the default locale,
 * as Google requires for a complete alternate set.
 */
export interface HreflangLink {
    hreflang: string;
    href: string;
}

export interface BuildHreflangInput {
    baseUrl: string;
    /** Locale-free path of the page, e.g. `/products/ao-thun`. */
    path: string;
    locales: readonly string[];
    defaultLocale: string;
}

export function buildHreflangLinks(input: BuildHreflangInput): HreflangLink[] {
    const links = input.locales.map((locale) => ({
        hreflang: locale,
        href: joinUrl(
            input.baseUrl,
            `/${locale}${input.path.startsWith("/") ? input.path : `/${input.path}`}`,
        ),
    }));
    const fallback =
        links.find((link) => link.hreflang === input.defaultLocale) ?? links[0];
    if (fallback) links.push({ hreflang: "x-default", href: fallback.href });
    return links;
}
