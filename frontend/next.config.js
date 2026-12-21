const path = require("path");

const silenceDeprecations = [
  "import",
  "mixed-decls",
  "color-functions",
  "global-builtin",
  // Suppress legacy JS API deprecation warning
  "legacy-js-api",
];

/**
 * API plumbing (BUGFIX-SEO-2112): the admin client
 * (src/lib/mer/api.ts) defaults to http://localhost:3001/api/v1
 * when NEXT_PUBLIC_MER_API_URL was not inlined at build time —
 * a port nothing listens on (local api is 13001, production is
 * api.<DOMAIN>), so a build without the arg rendered an admin
 * where every module call failed. Default the browser to the
 * same-origin "/api/v1" and proxy it here to API_ORIGIN (or the
 * canonical api host): no CORS, no wrong host/port, and the
 * session cookie stays host-only on the admin origin. An
 * explicitly built NEXT_PUBLIC_MER_API_URL still wins.
 * API_ORIGIN may carry the /api/v1 suffix or not.
 */
function normalizeApiOrigin(raw) {
  const value = (raw || "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/, "");
  return /^https?:\/\/[^/]+/.test(value) ? value : "";
}
const apiOrigin =
  normalizeApiOrigin(process.env.API_ORIGIN) ||
  normalizeApiOrigin(process.env.NEXT_PUBLIC_MER_API_URL) ||
  "https://api.mercms.shop";

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: process.env.NEXT_PUBLIC_MER_API_URL
    ? {}
    : { NEXT_PUBLIC_MER_API_URL: "/api/v1" },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
  async headers() {
    // The console must never be indexed, even when reached on a
    // host without the nginx X-Robots-Tag (local/staging/direct).
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // FED-03: the console serves at the ROOT of its own host
  // (https://admin.<DOMAIN> in production, localhost in dev) — there is
  // no basePath. NEXT_PUBLIC_BASE_PATH stays as an escape hatch only:
  // it is empty by default and next.config applies a prefix solely
  // when a non-empty value is provided at build time.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  // Use webpack instead of Turbopack for better Sass support
  // turbopack: {},
  webpack: config => {
    // Replace react-apexcharts with our safe version to handle frozen objects
    // This prevents "Cannot add property group, object is not extensible" errors
    // by deep cloning frozen objects before passing to ApexCharts
    const safeApexChartsPath = path.resolve(
      __dirname,
      "src/lib/react-apexcharts-safe.tsx"
    );
    config.resolve.alias = {
      ...config.resolve.alias,
      "react-apexcharts": safeApexChartsPath,
    };

    // Exclude our safe wrapper from the alias to prevent circular dependency
    config.resolve.alias = {
      ...config.resolve.alias,
      "react-apexcharts-original": path.resolve(
        __dirname,
        "node_modules/react-apexcharts/dist/react-apexcharts.esm.js"
      ),
    };

    // Handle asset files like fonts and images
    config.module.rules.push({
      test: /\.(png|jpg|gif|svg|eot|ttf|woff|woff2)$/,
      type: "asset",
    });

    // Patch sass-loader to silence deprecation warnings and add includePaths
    config.module.rules.forEach(rule => {
      if (Array.isArray(rule.oneOf)) {
        rule.oneOf.forEach(one => {
          if (
            one.use &&
            one.use.find &&
            one.use.find(u => u.loader && u.loader.includes("sass-loader"))
          ) {
            one.use.forEach(u => {
              if (u.loader && u.loader.includes("sass-loader")) {
                u.options = {
                  ...u.options,
                  sassOptions: {
                    ...u.options?.sassOptions,
                    silenceDeprecations,
                    includePaths: [
                      ...(u.options?.sassOptions?.includePaths || []),
                      path.resolve(__dirname, "node_modules/bootstrap/scss"),
                    ],
                  },
                };
              }
            });
          }
        });
      }
    });

    return config;
  },
};

module.exports = nextConfig;
