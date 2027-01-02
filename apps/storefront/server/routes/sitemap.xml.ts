// Sitemap from the public API (sitemap-slugs) + static MER pages.
//
// The API shape is { data: { tech, food, classified, articles } }
// with { slug, updatedAt } rows (same contract the Next.js sitemap
// consumes in apps/web/components/site/storefront-api.ts). Only
// routes this Nuxt surface actually serves are advertised:
// tech -> /mer-tech/<slug>, classified -> /mer-market/<slug>.
// Food dishes and articles have no Nuxt detail route yet, so they
// stay out until the Next/Nuxt decision lands — advertising them
// here would publish 404s. Personal pages (/gio-hang, /tra-cuu)
// are never in the sitemap; they carry noindex instead.
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Whole-segment seed/demo markers, mirroring isSeedSlug in
// apps/web/components/site/pillars-data.ts: seed/demo rows are
// never public or indexable, whatever the API returns.
const SEED_SLUG = /(^|-)(seed|demo)(-|$)/;

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lastmod(updatedAt: unknown): string {
  // Only a plausible epoch-ms timestamp survives: a bogus lastmod
  // (1970 / far future) poisons the recrawl signal, and an
  // out-of-range number would throw in Date#toISOString.
  if (typeof updatedAt !== "number" || !Number.isFinite(updatedAt)) return "";
  if (updatedAt < Date.UTC(2020, 0, 1)
    || updatedAt > Date.now() + 86_400_000) return "";
  return `<lastmod>${new Date(updatedAt).toISOString()}</lastmod>`;
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  const site = String(config.public.siteUrl || "https://mercms.com")
    .replace(/\/+$/, "")
    .replace(/^https:\/\/(www\.)?mercms\.shop$/i, "https://mercms.com");
  const api = String(config.public.apiBase || "").replace(/\/+$/, "");
  const siteKey = String(config.public.siteKey || "mercms");
  const entries = new Map<string, string>([
    ["/", ""], ["/giai-phap", ""], ["/mer-tech", ""],
    ["/mer-market", ""], ["/lien-he", ""],
  ]);
  try {
    const res: any = await $fetch(
      `${api}/public/mer-platform/${encodeURIComponent(siteKey)}/sitemap-slugs`,
      { timeout: 6000 },
    );
    const data = res?.data ?? res ?? {};
    const add = (rows: unknown, prefix: string) => {
      for (const row of Array.isArray(rows) ? rows : []) {
        const slug = typeof row?.slug === "string"
          ? row.slug.trim().toLowerCase() : "";
        if (!SLUG.test(slug) || SEED_SLUG.test(slug)) continue;
        entries.set(`${prefix}/${slug}`, lastmod(row?.updatedAt));
      }
    };
    add(data.tech, "/mer-tech");
    add(data.classified, "/mer-market");
  } catch { /* API down: still serve the static sitemap */ }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n`
    + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
    + [...entries].map(([path, mod]) =>
      `  <url><loc>${xmlEscape(path === "/" ? site : `${site}${path}`)}</loc>${mod}</url>`)
      .join("\n")
    + `\n</urlset>\n`;
  setResponseHeader(event, "content-type", "application/xml; charset=utf-8");
  setResponseHeader(event, "cache-control", "public, max-age=300");
  return body;
});
