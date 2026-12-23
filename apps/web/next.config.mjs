/**
 * API plumbing (BUGFIX-SEO-2112).
 *
 * Every deployment surface sets API_ORIGIN (compose.yaml /
 * compose.prod.yaml: http://api:3001, scripts/dev-local.mjs:
 * http://127.0.0.1:13001) but no code ever read it: the storefront
 * clients read MER_API_URL / NEXT_PUBLIC_MER_API_URL and fell back
 * to https://api.mercms.shop/api/v1, so a local/staging web app
 * silently submitted forms, checkout, orders and listings to the
 * PRODUCTION api (and SSR sitemap/content/catalog hair-pinned the
 * public host instead of the internal api service). Bridge the
 * parameter here, in the one config both `next dev` and
 * `next start` load:
 *
 * - server side: MER_API_URL defaults to ${API_ORIGIN}/api/v1, so
 *   SSR/sitemap fetches hit the co-deployed api directly;
 * - browser side: NEXT_PUBLIC_MER_API_URL defaults to the
 *   same-origin "/api/v1" and the rewrite below proxies it to
 *   API_ORIGIN, so form/checkout/order/listing calls need no CORS
 *   and can never land on the wrong host. An explicitly configured
 *   NEXT_PUBLIC_MER_API_URL (build arg) still wins.
 *
 * API_ORIGIN may be given with or without the /api/v1 suffix.
 * Without API_ORIGIN the rewrite falls back to the canonical api
 * host, matching the clients' previous default.
 */
function normalizeApiOrigin(raw) {
    const value = (raw || "").trim().replace(/\/+$/, "").replace(/\/api\/v1$/, "");
    return /^https?:\/\/[^/]+/.test(value) ? value : "";
}
const apiOrigin =
    normalizeApiOrigin(process.env.API_ORIGIN) ||
    normalizeApiOrigin(process.env.MER_API_URL) ||
    normalizeApiOrigin(process.env.NEXT_PUBLIC_MER_API_URL) ||
    "https://api.mercms.shop";
if (!process.env.MER_API_URL) {
    process.env.MER_API_URL = `${apiOrigin}/api/v1`;
}

/** @type {import('next').NextConfig} */
export default {
    env: process.env.NEXT_PUBLIC_MER_API_URL
        ? {}
        : { NEXT_PUBLIC_MER_API_URL: "/api/v1" },
    async rewrites() {
        return [
            {
                source: "/api/:path*",
                destination: `${apiOrigin}/api/:path*`,
            },
        ];
    },
    transpilePackages: ["@mer/api-client", "@mer/i18n", "@mer/ui"],
    webpack(config) {
        // PERF-2312: isolate the bilingual content corpus (articles,
        // guides, products, policies, module articles, pain/industry
        // sets) into its own chunk. Webpack's default splitting
        // merged it into the shared chunk that also carries the
        // locale dictionary + shell, so EVERY page — home included —
        // downloaded ~1MB of article/product text it never renders.
        // With a dedicated cache group, only routes that actually
        // import the corpus (listing/detail views, the lazy command
        // palette) load it; the shell/home stay slim.
        config.optimization = config.optimization || {};
        config.optimization.splitChunks = config.optimization.splitChunks || {};
        config.optimization.splitChunks.cacheGroups = {
            ...(config.optimization.splitChunks.cacheGroups || {}),
            merCorpus: {
                test: /[\\/]components[\\/]site[\\/](content|guides|products|policies|module-articles|pain-articles-\d+|industry-content-[abc])\.ts$/,
                name: "mer-corpus",
                chunks: "all",
                priority: 30,
                enforce: true,
            },
        };
        return config;
    },
    // One canonical URL shape: no trailing slash (Next 308-redirects
    // /bang-gia/ -> /bang-gia), matching canonicals and the sitemap.
    trailingSlash: false,
    // Do not advertise the framework in X-Powered-By.
    poweredByHeader: false,
    compress: true,
    images: {
        formats: ["image/avif", "image/webp"],
        // Optimized raster variants (CMS covers) are content-stable
        // per URL; the 60s default made browsers/CDN revalidate them
        // on nearly every visit.
        minimumCacheTTL: 86400,
        // No layout on the site renders wider than the 1240px
        // container, so 2048/3840 variants only waste optimizer CPU
        // and bandwidth on high-DPR phones.
        deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    },
    async redirects() {
        // Removed portfolio entries land on the projects index instead
        // of a dead detail page.
        return [
                { source: "/du-an/ottima-cheese", destination: "/du-an", permanent: false },
                { source: "/du-an/sofa-company", destination: "/du-an", permanent: false },
                { source: "/du-an/blingerie", destination: "/du-an", permanent: false },
                { source: "/du-an/heart-of-darkness", destination: "/du-an", permanent: false },
                { source: "/du-an/nespresso-vietnam", destination: "/du-an", permanent: false },
                { source: "/du-an/victoria-healthcare", destination: "/du-an", permanent: false },
                { source: "/du-an/efi-esbjerg", destination: "/du-an", permanent: false },
                { source: "/du-an/dream-shop", destination: "/du-an", permanent: false },
                { source: "/du-an/batdongsan68", destination: "/du-an", permanent: false },
                { source: "/du-an/odms-badudstyr", destination: "/du-an", permanent: false },
                { source: "/du-an/gk-concept", destination: "/du-an", permanent: false },
        ];
    },
    async headers() {
        return [
            {
                // Baseline hardening for every public page. No CSP
                // here: Next inline bootstrap + JSON-LD need a nonce
                // pipeline first, and a wrong CSP would blank the
                // storefront. HSTS stays with the aaPanel gateway.
                source: "/:path*",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    {
                        key: "Referrer-Policy",
                        value: "strict-origin-when-cross-origin",
                    },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), microphone=(), geolocation=()",
                    },
                ],
            },
            {
                // Crawler entry points are static; let CDNs/AI
                // crawlers reuse them instead of re-hitting origin.
                source: "/(sitemap.xml|robots.txt)",
                headers: [
                    {
                        key: "Cache-Control",
                        value: "public, max-age=3600, stale-while-revalidate=86400",
                    },
                ],
            },
            {
                // Site artwork: cache 30 days at the edge/browser
                // and revalidate in the background, so repeat visits
                // and crawls skip re-downloading ~100 SVG illustrations
                // (PageSpeed flagged the old 1-day TTL).
                source: "/images/:path*",
                headers: [
                    {
                        key: "Cache-Control",
                        value: "public, max-age=2592000, stale-while-revalidate=604800",
                    },
                ],
            },
        ];
    },
};
