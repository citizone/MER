export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event);
  const site = String(config.public.siteUrl || "https://mercms.com").replace(/\/+$/, "")
    .replace(/^https:\/\/(www\.)?mercms\.shop$/i, "https://mercms.com");
  setResponseHeader(event, "content-type", "text/plain; charset=utf-8");
  return `User-agent: *\nAllow: /\nDisallow: /gio-hang\nSitemap: ${site}/sitemap.xml\n`;
});
