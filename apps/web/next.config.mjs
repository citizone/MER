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
                // Site artwork: cache a day at the edge/browser and
                // revalidate in the background, so repeat visits and
                // crawls skip re-downloading ~100 SVG illustrations.
                source: "/images/:path*",
                headers: [
                    {
                        key: "Cache-Control",
                        value: "public, max-age=86400, stale-while-revalidate=604800",
                    },
                ],
            },
        ];
    },
};
