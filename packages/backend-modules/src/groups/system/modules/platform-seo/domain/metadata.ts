import type {
  EntitySeoData,
  MetadataTemplate,
  RobotsValue,
  SeoPageType,
  SeoSettings,
} from "./platform-seo";
import { canonicalHostFor, forcedRobotsForHost } from "./host-policy";

/**
 * Shared metadata framework (PSEO-02): one template set per page type
 * for every module, resolved against tenant settings and the entity's
 * registered SEO data. Explicit entity fields win over templates;
 * templates interpolate {name}, {brand}, {price}, {category}, {site}
 * and any extra variable the owning module registered. The output is
 * the full meta set a public page must render — title, description,
 * canonical, robots, Open Graph, Twitter card and hreflang
 * alternates (PSEO-10) — so no module hand-rolls its own tags.
 */

export const DEFAULT_METADATA_TEMPLATES: readonly MetadataTemplate[] = [
  {
    pageType: "home",
    titleTemplate: "{site}",
    descriptionTemplate: "{site}",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "product",
    titleTemplate: "{name} | {brand}",
    descriptionTemplate: "{name} — {category} · {price}",
    ogType: "product",
    robots: "index,follow",
  },
  {
    pageType: "category",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "{name} at {site}",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "tag",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "Products tagged {name} at {site}",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "article",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "{name} — {site}",
    ogType: "article",
    robots: "index,follow",
  },
  {
    pageType: "service",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "{name} at {site} — book online",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "landing",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "{name} — {site}",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "job",
    titleTemplate: "{name} | Careers at {site}",
    descriptionTemplate: "{name} — join {site}",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "store-location",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "Visit {name} — address, hours and directions",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "faq",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "Frequently asked questions — {site}",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "event",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "{name} at {site}",
    ogType: "website",
    robots: "index,follow",
  },
  {
    pageType: "page",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "{name} — {site}",
    ogType: "website",
    robots: "index,follow",
  },
];

export function defaultTemplateFor(pageType: SeoPageType): MetadataTemplate {
  const found = DEFAULT_METADATA_TEMPLATES.find(
    (template) => template.pageType === pageType,
  );
  // SEO_PAGE_TYPES and the defaults are kept in lockstep; the last
  // entry ("page") is the safe fallback.
  return (
    found ??
    DEFAULT_METADATA_TEMPLATES[DEFAULT_METADATA_TEMPLATES.length - 1]!
  );
}

/** Substitutes {var} placeholders; missing vars collapse cleanly. */
export function renderTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  const rendered = template.replace(
    /\{(\w+)\}/g,
    (_match, key: string) => vars[key] ?? "",
  );
  return rendered
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s|·—-]+/, "")
    .replace(/[\s|·—-]+$/, "")
    .trim();
}

const DESCRIPTION_LIMIT = 160;

export function clampDescription(
  description: string | undefined,
): string | undefined {
  if (!description) return undefined;
  const trimmed = description.trim();
  if (trimmed === "") return undefined;
  if (trimmed.length <= DESCRIPTION_LIMIT) return trimmed;
  return `${[...trimmed].slice(0, DESCRIPTION_LIMIT - 1).join("")}…`;
}

export function joinPublicUrl(base: string, path: string): string {
  const cleanBase = base.replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export interface HreflangAlternate {
  locale: string;
  url: string;
}

export interface ResolvedMetadata {
  pageType: SeoPageType;
  path: string;
  title: string;
  description?: string;
  canonicalUrl: string;
  robots: RobotsValue;
  openGraph: {
    title: string;
    description?: string;
    url: string;
    type: string;
    imageUrl?: string;
    locale?: string;
  };
  twitter: {
    card: "summary_large_image" | "summary";
    title: string;
    description?: string;
    imageUrl?: string;
    site?: string;
  };
  hreflang: HreflangAlternate[];
}

export interface ResolveMetadataInput {
  settings: SeoSettings;
  /** Tenant override for the page type, or undefined for the default. */
  template?: MetadataTemplate;
  /** The domain the page is served on (primary when omitted). */
  domain: string;
  pageType: SeoPageType;
  path: string;
  locale?: string;
  entity?: EntitySeoData;
  /** Extra variables; entity vars and site name are merged in. */
  vars?: Record<string, string>;
}

/**
 * Resolves the full meta set for one public page. Returns the title
 * possibly empty — the service treats an empty title as a hard
 * failure (the SEO Gate blocks pages without metadata, PSEO-02/15).
 */
export function resolveMetadata(input: ResolveMetadataInput): ResolvedMetadata {
  const { settings, entity } = input;
  const template = input.template ?? defaultTemplateFor(input.pageType);
  const locale = input.locale ?? settings.defaultLocale;
  const vars: Record<string, string> = {
    site: settings.siteName,
    ...(entity?.vars ?? {}),
    ...(input.vars ?? {}),
  };
  if (entity?.title && vars.name === undefined) vars.name = entity.title;
  // Domain architecture (PSEO-23): canonical URLs always point at
  // the canonical host for the serving host (www -> apex), never at
  // the alias the crawler happened to arrive on.
  const base = `https://${canonicalHostFor(input.domain)}`;
  const canonicalUrl = joinPublicUrl(base, input.path);
  const title = (
    entity?.title ?? renderTemplate(template.titleTemplate, vars)
  ).trim();
  const description = clampDescription(
    entity?.description ?? renderTemplate(template.descriptionTemplate, vars),
  );
  // Domain architecture (PSEO-23): a non-indexable platform host
  // (admin/api) forces noindex on every page, whatever the template
  // or the entity registration says.
  const forcedRobots = forcedRobotsForHost(input.domain);
  const robots: RobotsValue =
    forcedRobots ??
    (entity && !entity.indexable ? "noindex,follow" : template.robots);
  const imageUrl = entity?.imageUrl ?? settings.defaultOgImageUrl;
  const hreflang: HreflangAlternate[] = [];
  if (entity && Object.keys(entity.localePaths).length > 0) {
    for (const [variantLocale, variantPath] of Object.entries(
      entity.localePaths,
    )) {
      hreflang.push({
        locale: variantLocale,
        url: joinPublicUrl(base, variantPath),
      });
    }
    hreflang.sort((a, b) => a.locale.localeCompare(b.locale));
    hreflang.push({ locale: "x-default", url: canonicalUrl });
  } else if (settings.locales.length > 1) {
    hreflang.push({
      locale: settings.defaultLocale,
      url: canonicalUrl,
    });
    hreflang.push({ locale: "x-default", url: canonicalUrl });
  }
  const metadata: ResolvedMetadata = {
    pageType: input.pageType,
    path: input.path,
    title,
    canonicalUrl,
    robots,
    openGraph: {
      title,
      url: canonicalUrl,
      type: template.ogType,
      locale,
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title,
    },
    hreflang,
  };
  if (description !== undefined) {
    metadata.description = description;
    metadata.openGraph.description = description;
    metadata.twitter.description = description;
  }
  if (imageUrl !== undefined) {
    metadata.openGraph.imageUrl = imageUrl;
    metadata.twitter.imageUrl = imageUrl;
  }
  if (settings.twitterHandle !== undefined)
    metadata.twitter.site = settings.twitterHandle;
  return metadata;
}
