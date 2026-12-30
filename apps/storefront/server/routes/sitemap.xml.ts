// Sitemap tu API public (sitemap-slugs) + trang tinh MER.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  const site = String(config.public.siteUrl || "https://mercms.shop").replace(/\/+$/, "");
  const api = String(config.public.apiBase || "").replace(/\/+$/, "");
  const siteKey = String(config.public.siteKey || "mercms");
  const urls = new Set<string>(["/", "/mer-tech", "/mer-market", "/tra-cuu"]);
  try {
    const res: any = await $fetch(
      `${api}/public/mer-platform/${encodeURIComponent(siteKey)}/sitemap-slugs`,
      { timeout: 6000 },
    );
    const slugs = res?.data?.slugs || res?.data || res?.slugs || [];
    for (const entry of Array.isArray(slugs) ? slugs : []) {
      const path = typeof entry === "string" ? entry : entry?.path || entry?.slug;
      if (path) urls.add(path.startsWith("/") ? path : `/${path}`);
    }
  } catch { /* API loi: van tra sitemap trang tinh */ }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    [...urls].map((u) => `  <url><loc>${site}${u}</loc></url>`).join("\n") +
    `\n</urlset>\n`;
  setResponseHeader(event, "content-type", "application/xml; charset=utf-8");
  return body;
});
