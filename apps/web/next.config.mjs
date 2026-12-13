/** @type {import('next').NextConfig} */
export default {
    transpilePackages: ["@mer/api-client", "@mer/i18n", "@mer/ui"],
    // One canonical URL shape: no trailing slash (Next 308-redirects
    // /bang-gia/ -> /bang-gia), matching canonicals and the sitemap.
    trailingSlash: false,
    // Do not advertise the framework in X-Powered-By.
    poweredByHeader: false,
    compress: true,
    images: {
        formats: ["image/avif", "image/webp"],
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
