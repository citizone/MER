/**
 * Platform SEO domain (modules-platform-seo, PSEO-01..15). This module
 * is the shared Google-standard SEO foundation for the WHOLE project:
 * every public surface of every module resolves its metadata,
 * canonical, redirects, sitemap entries and structured data through
 * here. It is deliberately distinct from modules-product-seo, which
 * owns product/catalogue/tag content SEO and the Merchant feed and
 * registers into this foundation like any other module (PSEO-NC02).
 *
 * Everything is keyed by tenant (the orgId of the org-scoped routes):
 * one tenant's settings, slugs, redirects and audit history can never
 * leak into another tenant's public surface.
 */

import type { HostRole } from "./host-policy";

/** Page types the shared metadata framework knows templates for. */
export type SeoPageType =
  | "home"
  | "product"
  | "category"
  | "tag"
  | "article"
  | "service"
  | "landing"
  | "job"
  | "store-location"
  | "faq"
  | "event"
  | "page";

export const SEO_PAGE_TYPES: readonly SeoPageType[] = [
  "home",
  "product",
  "category",
  "tag",
  "article",
  "service",
  "landing",
  "job",
  "store-location",
  "faq",
  "event",
  "page",
];

export type RobotsValue =
  "index,follow" | "noindex,follow" | "noindex,nofollow";

/** SEO Gate thresholds (PSEO-15): the acceptance gate for public pages. */
export interface SeoGateThresholds {
  /** Minimum site health score (0-100) an audit must reach. */
  minHealthScore: number;
  /** Critical findings tolerated by the gate (normally zero). */
  maxCriticalFindings: number;
  /** Pages allowed to breach their Core Web Vitals budget. */
  maxCwvBreaches: number;
}

export interface SeoDomainConfig {
  /** Host only, lowercase, e.g. "shop.example.com". */
  domain: string;
  isPrimary: boolean;
  defaultLocale: string;
  locales: string[];
  /** Search Console property (URL-prefix or domain property). */
  gscProperty?: string;
  /** GA4 property id, e.g. "properties/123456789". */
  ga4PropertyId?: string;
  /**
   * Plaintext DNS TXT token, present ONLY in the response that
   * issues it (domain registration / token reissue) so the operator
   * can publish it in DNS. It is never persisted: storage keeps
   * `verificationTokenHash` only.
   */
  verificationToken?: string;
  /** SHA-256 hex of the issued TXT token; the only persisted form. */
  verificationTokenHash?: string;
  /** Epoch ms after which the issued token can no longer verify. */
  verificationTokenExpiresAt?: number;
  verificationStatus: "pending" | "verified" | "failed";
  verifiedAt?: number;
  /** Epoch ms of the most recent DNS verification attempt. */
  verificationLastAttemptAt?: number;
  /** Why the most recent verification attempt failed, if it did. */
  verificationFailureReason?: string;
  /** Extra robots.txt Disallow paths for this domain. */
  extraDisallow: string[];
  /**
   * Role of this host in the mercms.shop domain architecture
   * (PSEO-23): stamped from the platform host policy for platform
   * hosts, "tenant" for custom domains. Undefined on records saved
   * before PSEO-23.
   */
  hostRole?: HostRole;
  /**
   * Indexation decision for this host (PSEO-23). For platform hosts
   * the domain-architecture policy wins over tenant preference:
   * admin/api hosts are always "noindex".
   */
  indexation?: "index" | "noindex";
}

export interface SeoSettings {
  tenantId: string;
  siteName: string;
  titleSeparator: string;
  defaultLocale: string;
  locales: string[];
  twitterHandle?: string;
  defaultOgImageUrl?: string;
  domains: SeoDomainConfig[];
  gate: SeoGateThresholds;
  version: number;
  updatedAt: number;
}

export const DEFAULT_GATE_THRESHOLDS: SeoGateThresholds = {
  minHealthScore: 80,
  maxCriticalFindings: 0,
  maxCwvBreaches: 0,
};

/** A title/description template pair for one page type (PSEO-02). */
export interface MetadataTemplate {
  pageType: SeoPageType;
  /** Supports {name}, {brand}, {price}, {category}, {site} tokens. */
  titleTemplate: string;
  descriptionTemplate: string;
  /** Open Graph type: "website", "article", "product", ... */
  ogType: string;
  robots: RobotsValue;
}

/**
 * SEO source data an owning module registers for one public entity
 * (PSEO-NC02). Platform-seo never reaches into another module's
 * store: the owner pushes the public projection here (ids and public
 * fields only), or platform-seo resolves it through the owner's
 * public service (products, via product-seo).
 */
export interface EntitySeoData {
  id: string;
  tenantId: string;
  /** Owning catalog module slug, e.g. "product-seo", "services-booking". */
  module: string;
  entityType: string;
  entityId: string;
  /** Page type whose metadata template renders this entity (PSEO-02). */
  pageType: SeoPageType;
  /** Public path, always starting with "/". */
  path: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  images: { url: string; alt?: string }[];
  /** Template variables for metadata resolution. */
  vars: Record<string, string>;
  /** Source fields for JSON-LD builders (schema.org field names). */
  schemaFields: Record<string, unknown>;
  /** locale -> public path of that locale's variant (PSEO-10). */
  localePaths: Record<string, string>;
  /** Outbound internal links the owner declares (PSEO-12). */
  linksTo: string[];
  indexable: boolean;
  createdAt: number;
  updatedAt: number;
}

/** One registered public URL/slug (PSEO-04). */
export interface SlugRecord {
  id: string;
  tenantId: string;
  path: string;
  entityType: string;
  entityId: string;
  module: string;
  status: "active" | "gone";
  createdAt: number;
  updatedAt: number;
}

/** One redirect rule of the shared registry (PSEO-04). */
export interface RedirectRule {
  id: string;
  tenantId: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 410;
  module?: string;
  createdAt: number;
  updatedAt: number;
}

/** One URL a sitemap provider contributes (PSEO-05). */
export interface SitemapUrlEntry {
  path: string;
  lastmod?: number;
  images?: { url: string; title?: string }[];
}

/** A module's sitemap registration: its public URL set (PSEO-05). */
export interface SitemapProviderRegistration {
  id: string;
  tenantId: string;
  module: string;
  /** Provider key, becomes the child sitemap name: sitemap-<type>.xml. */
  type: string;
  urls: SitemapUrlEntry[];
  registeredAt: number;
}

/** One JSON-LD registry entry (PSEO-06). */
export interface JsonLdTemplate {
  entityType: string;
  /** schema.org type emitted as @type. */
  schemaType: string;
  /** Fields Google requires for this type; the validator enforces them. */
  requiredFields: string[];
}

/** Local business profile feeding LocalBusiness schema + GBP (PSEO-08). */
export interface LocalBusinessConfig {
  tenantId: string;
  name: string;
  branchEntityId?: string;
  address: {
    street: string;
    locality: string;
    region?: string;
    postalCode?: string;
    country: string;
  };
  geo?: { latitude: number; longitude: number };
  phone?: string;
  /** schema.org openingHours strings, e.g. "Mo-Fr 08:00-17:00". */
  openingHours: string[];
  sameAs: string[];
  updatedAt: number;
}

/** Core Web Vitals budget for one page type (PSEO-11). */
export interface CwvBudget {
  pageType: SeoPageType;
  /** Largest Contentful Paint budget, milliseconds (Google: 2500). */
  lcpMs: number;
  /** Interaction to Next Paint budget, milliseconds (Google: 200). */
  inpMs: number;
  /** Cumulative Layout Shift budget (Google: 0.1). */
  cls: number;
}

/** One recorded Core Web Vitals measurement (PSEO-11). */
export interface CwvMeasurement {
  id: string;
  tenantId: string;
  pageType: string;
  path: string;
  lcpMs: number;
  inpMs: number;
  cls: number;
  measuredAt: number;
}

/** One tracked URL of the indexation monitor (PSEO-13). */
export interface UrlIndexRecord {
  id: string;
  tenantId: string;
  path: string;
  module?: string;
  /** HTTP status the crawler last observed; null before any crawl. */
  statusCode: number | null;
  indexStatus: "unknown" | "indexed" | "not-indexed" | "error";
  lastCrawledAt?: number;
  botHits: number;
  /** Computed flags: "orphan", "thin-content", "duplicate-content", "http-error". */
  issues: string[];
  contentHash?: string;
  wordCount?: number;
}

/** One day of Search Console + GA4 metrics for one domain (PSEO-14). */
export interface SearchMetricRecord {
  tenantId: string;
  domain: string;
  /** ISO date, yyyy-mm-dd. */
  date: string;
  clicks: number;
  impressions: number;
  /** clicks / impressions, 0 when no impressions. */
  ctr: number;
  /** Average position in search results. */
  position: number;
  /** GA4 sessions for the same property/day. */
  sessions: number;
}

export type SeoFindingSeverity = "critical" | "major" | "minor";

/** One finding of a site-wide SEO audit (PSEO-15). */
export interface SeoAuditFinding {
  code: string;
  severity: SeoFindingSeverity;
  message: string;
  path?: string;
  module?: string;
}

/** One completed site-wide audit run with its health score (PSEO-15). */
export interface SeoAuditRun {
  id: string;
  tenantId: string;
  ranAt: number;
  healthScore: number;
  findings: SeoAuditFinding[];
  counts: { critical: number; major: number; minor: number };
  /** Findings per owning module, for the module health breakdown. */
  byModule: Record<string, { critical: number; major: number; minor: number }>;
}

const DOMAIN_PATTERN =
  /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

export function isValidDomain(value: unknown): value is string {
  return typeof value === "string" && DOMAIN_PATTERN.test(value.trim());
}

export function normalizeDomain(value: string): string {
  return (typeof value === "string" ? value : "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
}

/**
 * Public paths always start with "/" and never carry a query string.
 * Hardened against open-redirect / injection payloads: protocol-
 * relative "//evil.com", backslash "/\\evil.com", fragments,
 * dot-segments, whitespace/control characters and HTML metachars
 * are all rejected, so a stored path can never leave the origin.
 */
export function isValidPublicPath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 2048 &&
    /^\/(?![/\\])/.test(value) &&
    !/[\s\\#<>"'`\u0000-\u001F\u007F]/.test(value) &&
    !value.split("/").some((segment) => segment === "." || segment === "..")
  );
}

export function isSeoPageType(value: unknown): value is SeoPageType {
  return (
    typeof value === "string" &&
    (SEO_PAGE_TYPES as readonly string[]).includes(value)
  );
}

const LOCALE_PATTERN = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;

export function isValidLocaleCode(value: unknown): value is string {
  return typeof value === "string" && LOCALE_PATTERN.test(value.trim());
}

/** Deterministic FNV-1a hash — stable across runs, no randomness. */
export function stableHash(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** Prefix of the DNS TXT value proving domain ownership. */
export const DOMAIN_VERIFICATION_TOKEN_PREFIX =
  "mer-seo-site-verification=";

/** How long an issued verification token stays usable (7 days). */
export const DOMAIN_VERIFICATION_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * @deprecated Deterministic tokens are predictable from tenant +
 * domain, so they prove nothing. Kept only so legacy imports keep
 * compiling; verification now issues a random token per domain and
 * stores only its hash (see PlatformSeoService).
 */
export function verificationTokenFor(tenantId: string, domain: string): string {
  const hex = stableHash(`${tenantId}:${domain}`).toString(16).padStart(8, "0");
  const hex2 = stableHash(`${domain}:${tenantId}:seo`)
    .toString(16)
    .padStart(8, "0");
  return `mer-seo-site-verification=${hex}${hex2}`;
}

/** Google's "good" Core Web Vitals thresholds, the default budgets. */
export function defaultCwvBudget(pageType: SeoPageType): CwvBudget {
  return { pageType, lcpMs: 2500, inpMs: 200, cls: 0.1 };
}

/**
 * Evaluates one measurement against its page type's budget
 * (PSEO-11). Returns one human-readable breach string per metric
 * over budget; an empty list means the page passes.
 */
export function evaluateCwvMeasurement(
  budget: CwvBudget,
  measurement: Pick<CwvMeasurement, "lcpMs" | "inpMs" | "cls">,
): string[] {
  const breaches: string[] = [];
  if (measurement.lcpMs > budget.lcpMs)
    breaches.push(
      `LCP ${measurement.lcpMs}ms exceeds budget ${budget.lcpMs}ms`,
    );
  if (measurement.inpMs > budget.inpMs)
    breaches.push(
      `INP ${measurement.inpMs}ms exceeds budget ${budget.inpMs}ms`,
    );
  if (measurement.cls > budget.cls)
    breaches.push(`CLS ${measurement.cls} exceeds budget ${budget.cls}`);
  return breaches;
}
