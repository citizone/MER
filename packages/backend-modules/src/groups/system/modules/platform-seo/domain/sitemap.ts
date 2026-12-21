import type {
  SeoDomainConfig,
  SitemapProviderRegistration,
} from "./platform-seo";
import { joinPublicUrl } from "./metadata";
import {
  isRobotsDisallowAllHost,
  isSitemapEligibleHost,
} from "./host-policy";

/**
 * Aggregated sitemap index (PSEO-05): every module registers its
 * public URL set as a provider; platform-seo merges them into one
 * sitemap index per tenant domain, one child file per provider type,
 * split at the sitemap protocol limit (50,000 URLs per file). Image
 * entries ride the Google image extension inside the same urlset
 * (PSEO-09). robots.txt is generated per tenant/domain from the same
 * settings, so the two files can never disagree about the host.
 */

export const SITEMAP_MAX_URLS = 50_000;

export function escapeXml(value: string): string {
  return value
    .replace(
      /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,
      "",
    )
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface GeneratedSitemapFile {
  name: string;
  urlCount: number;
  xml: string;
}

export interface GeneratedSitemapIndex {
  indexName: string;
  indexXml: string;
  files: GeneratedSitemapFile[];
  totalUrls: number;
}

export function generateSitemapIndex(input: {
  domain: string;
  providers: readonly SitemapProviderRegistration[];
  maxUrlsPerFile?: number;
}): GeneratedSitemapIndex {
  // Domain architecture (PSEO-23): sitemaps are generated ONLY for
  // indexable public hosts. Asking for one on admin/api/www (or any
  // unlisted platform subdomain) is a configuration error, not an
  // empty sitemap — fail loudly so it can never ship by accident.
  if (!isSitemapEligibleHost(input.domain))
    throw new Error(
      `Host ${input.domain} is not sitemap-eligible under the domain ` +
        `architecture policy (PSEO-23): non-public hosts never appear ` +
        `in any sitemap`,
    );
  const max = input.maxUrlsPerFile ?? SITEMAP_MAX_URLS;
  if (max < 1) throw new RangeError("maxUrlsPerFile must be >= 1");
  const base = `https://${input.domain}`;
  const files: GeneratedSitemapFile[] = [];
  let totalUrls = 0;
  const sorted = [...input.providers].sort((a, b) =>
    a.type.localeCompare(b.type),
  );
  for (const provider of sorted) {
    const entries = [...provider.urls].sort((a, b) =>
      a.path.localeCompare(b.path),
    );
    for (
      let start = 0, part = 1;
      start < entries.length;
      start += max, part += 1
    ) {
      const slice = entries.slice(start, start + max);
      // Two modules can register the same type; file names must
      // stay unique inside one index or a provider is shadowed.
      const baseName =
        sorted.filter((p) => p.type === provider.type).length > 1
          ? `sitemap-${provider.module}-${provider.type}`
          : `sitemap-${provider.type}`;
      const name =
        part === 1 ? `${baseName}.xml` : `${baseName}-${part}.xml`;
      const lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      ];
      for (const entry of slice) {
        const parts = [
          `<url><loc>${escapeXml(joinPublicUrl(base, entry.path))}</loc>`,
        ];
        if (
          entry.lastmod !== undefined &&
          Number.isFinite(entry.lastmod) &&
          entry.lastmod > 0 &&
          entry.lastmod <= 253402300799999
        )
          parts.push(
            `<lastmod>${new Date(entry.lastmod).toISOString()}</lastmod>`,
          );
        for (const image of entry.images ?? []) {
          parts.push("<image:image>");
          parts.push(`<image:loc>${escapeXml(image.url)}</image:loc>`);
          if (image.title)
            parts.push(`<image:title>${escapeXml(image.title)}</image:title>`);
          parts.push("</image:image>");
        }
        parts.push("</url>");
        lines.push(parts.join(""));
      }
      lines.push("</urlset>");
      files.push({ name, urlCount: slice.length, xml: lines.join("\n") });
      totalUrls += slice.length;
    }
  }
  const indexLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...files.map(
      (file) =>
        `<sitemap><loc>${escapeXml(joinPublicUrl(base, `/${file.name}`))}</loc></sitemap>`,
    ),
    "</sitemapindex>",
  ];
  return {
    indexName: "sitemap.xml",
    indexXml: indexLines.join("\n"),
    files,
    totalUrls,
  };
}

/** Paths that must never be crawled, before per-domain additions. */
export const DEFAULT_ROBOTS_DISALLOW: readonly string[] = [
  "/api/",
  "/admin",
  "/checkout",
  "/account",
  "/cart",
];

export function generateRobotsTxt(input: {
  domain: string;
  domainConfig?: SeoDomainConfig;
  extraDisallow?: readonly string[];
}): string {
  // Domain architecture (PSEO-23): admin/api hosts disallow every
  // path and advertise no sitemap at all.
  if (isRobotsDisallowAllHost(input.domain))
    return ["User-agent: *", "Disallow: /"].join("\n");
  const lines = ["User-agent: *", "Allow: /"];
  const disallow = new Set<string>([
    ...DEFAULT_ROBOTS_DISALLOW,
    ...(input.domainConfig?.extraDisallow ?? []),
    ...(input.extraDisallow ?? []),
  ]);
  for (const path of [...disallow].sort()) lines.push(`Disallow: ${path}`);
  lines.push(
    "",
    `Sitemap: ${joinPublicUrl(`https://${input.domain}`, "/sitemap.xml")}`,
  );
  return lines.join("\n");
}
