// Shared SEO head for the Nuxt storefront: every indexable page
// carries its own canonical (clean path, query never changes it),
// Open Graph and Twitter card, mirroring the Next.js surface policy
// in apps/web/components/site/seo.ts. No hreflang: this surface has
// no separate localized URLs, so alternate-language tags would be
// false. The canonical language of record is Vietnamese.
export function useMerSeo(input: {
  title: string;
  description: string;
  path: string;
  image?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}) {
  const config = useRuntimeConfig();
  const site = String(config.public.siteUrl || "https://mercms.com")
    .replace(/\/+$/, "")
    .replace(/^https:\/\/(www\.)?mercms\.shop$/i, "https://mercms.com");
  const path = input.path === "/" ? "" : `/${input.path.replace(/^\/+|\/+$/g, "")}`;
  const canonical = `${site}${path || "/"}`.replace(/\/$/, "") || site;
  const image = input.image
    && (/^https?:\/\//i.test(input.image) || input.image.startsWith("/"))
    ? (input.image.startsWith("/") ? `${site}${input.image}`
      : input.image.replace(/^https:\/\/(www\.)?mercms\.shop(?=[/?#]|$)/i, "https://mercms.com"))
    : undefined;
  useSeoMeta({
    title: input.title,
    description: input.description,
    robots: input.noIndex ? "noindex, follow" : "index, follow",
    ogTitle: input.title,
    ogDescription: input.description,
    ogUrl: canonical,
    ogType: "website",
    ogLocale: "vi_VN",
    ogSiteName: "MER Platform",
    ...(image ? { ogImage: image, twitterImage: image } : {}),
    twitterCard: image ? "summary_large_image" : "summary",
    twitterTitle: input.title,
    twitterDescription: input.description,
  });
  useHead({
    link: [{ rel: "canonical", href: canonical }],
    ...(input.jsonLd
      ? {
          script: [{
            type: "application/ld+json",
            // Escape "<" so a title/description from the API can
            // never break out of the script element.
            innerHTML: JSON.stringify(input.jsonLd).replace(/</g, "\\u003c"),
          }],
        }
      : {}),
  });
  return { canonical };
}
