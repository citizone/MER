import {
  merDelete,
  merGet,
  merPost,
  merPut,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// platform-seo API surface (frontend Phase 6 — platform SEO screens).
//
// Mirrors the backend domain models 1:1
// (packages/backend-modules/src/groups/system/modules/platform-seo/
// domain/*.ts, PSEO-01..22): the shared Google-standard SEO foundation
// for the WHOLE project — tenant/domain settings, metadata templates,
// SSR/prerender rules, the shared slug/redirect registry, aggregated
// sitemaps, the JSON-LD registry, local business + per-branch
// profiles with Google Business Profile sync, CWV budgets, internal
// linking, indexation monitoring, Search Console metrics, the
// site-wide audit + SEO gate, and the Batch 14 search-visibility
// extension (sitelinks readiness, sitelink searchbox, geo/region
// pages, topic clusters, SERP-feature tracking).
//
// Honest boundaries the screens repeat: Search Console / GBP / SERP
// data arrives through provider seams — the bundled providers are
//
// ─────────────────────────────────────────────────────────────────────────────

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

export const SEO_PAGE_TYPES: SeoPageType[] = [
  "home", "product", "category", "tag", "article", "service",
  "landing", "job", "store-location", "faq", "event", "page",
];

export type RobotsValue = "index,follow" | "noindex,follow" | "noindex,nofollow";

export interface SeoGateThresholds {
  minHealthScore: number;
  maxCriticalFindings: number;
  maxCwvBreaches: number;
}

export interface SeoDomainConfig {
  domain: string;
  isPrimary: boolean;
  defaultLocale: string;
  locales: string[];
  gscProperty?: string;
  ga4PropertyId?: string;
  /** Appears only once in the register/reissue token response; settings never return it again. */
  verificationToken?: string;
  verificationStatus: "pending" | "verified" | "failed";
  verifiedAt?: number;
  extraDisallow: string[];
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

export interface MetadataTemplate {
  pageType: SeoPageType;
  titleTemplate: string;
  descriptionTemplate: string;
  ogType: string;
  robots: RobotsValue;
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
  hreflang: { locale: string; url: string }[];
}

export interface EntitySeoData {
  id: string;
  tenantId: string;
  module: string;
  entityType: string;
  entityId: string;
  pageType: SeoPageType;
  path: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  images: { url: string; alt?: string }[];
  vars: Record<string, string>;
  schemaFields: Record<string, unknown>;
  localePaths: Record<string, string>;
  linksTo: string[];
  indexable: boolean;
  createdAt: number;
  updatedAt: number;
}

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

export interface PathDecision {
  path: string;
  action: "serve" | "redirect" | "gone" | "not-found";
  statusCode: 200 | 301 | 410 | 404;
  location?: string;
}

export interface SitemapUrlEntry {
  path: string;
  lastmod?: number;
  images?: { url: string; title?: string }[];
}

export interface SitemapProviderRegistration {
  id: string;
  tenantId: string;
  module: string;
  type: string;
  urls: SitemapUrlEntry[];
  registeredAt: number;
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

export interface JsonLdTemplate {
  entityType: string;
  schemaType: string;
  requiredFields: string[];
}

export interface JsonLdValidationResult {
  valid: boolean;
  errors: { field: string; message: string }[];
}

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
  openingHours: string[];
  sameAs: string[];
  updatedAt: number;
}

export interface CwvBudget {
  pageType: SeoPageType;
  lcpMs: number;
  inpMs: number;
  cls: number;
}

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

export interface CwvBreach {
  measurementId: string;
  path: string;
  pageType: string;
  detail: string;
  measuredAt: number;
}

export interface LinkGraph {
  nodes: { path: string; module: string; inbound: number; outbound: number }[];
  edges: { from: string; to: string }[];
}

export interface LinkSuggestion {
  fromPath: string;
  toPath: string;
  score: number;
  reasons: string[];
}

export interface UrlIndexRecord {
  id: string;
  tenantId: string;
  path: string;
  module?: string;
  statusCode: number | null;
  indexStatus: "unknown" | "indexed" | "not-indexed" | "error";
  lastCrawledAt?: number;
  botHits: number;
  issues: string[];
  contentHash?: string;
  wordCount?: number;
}

export interface SearchMetricRecord {
  tenantId: string;
  domain: string;
  date: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  sessions: number;
}

export interface SearchConsoleStatus {
  domains: {
    domain: string;
    verified: boolean;
    property: string;
    ga4PropertyId?: string;
  }[];
  note: string;
}

export type SeoFindingSeverity = "critical" | "major" | "minor";

export interface SeoAuditFinding {
  code: string;
  severity: SeoFindingSeverity;
  message: string;
  path?: string;
  module?: string;
}

export interface SeoAuditRun {
  id: string;
  tenantId: string;
  ranAt: number;
  healthScore: number;
  findings: SeoAuditFinding[];
  counts: { critical: number; major: number; minor: number };
  byModule: Record<
    string,
    { critical: number; major: number; minor: number }
  >;
}

export interface SeoGateResult {
  passed: boolean;
  releaseId?: string;
  auditId?: string;
  healthScore?: number;
  thresholds: SeoGateThresholds;
  reasons: string[];
}

export interface RenderingRules {
  rules: { key: string; description: string }[];
  pageTypes: readonly SeoPageType[];
}

export interface RenderingEvaluation {
  path: string;
  statusCode: number;
  action: string;
  location?: string;
  prerender: boolean;
}

// ── Batch 14: search visibility (PSEO-16..22) ──────────────────────────────
export interface SitelinkCheck {
  key: string;
  passed: boolean;
  detail: string;
}

export interface SitelinkCandidateReport {
  path: string;
  pageType: string;
  depth?: number;
  score: number;
  checks: SitelinkCheck[];
}

export interface SitelinksReadinessReport {
  domain: string;
  score: number;
  candidates: SitelinkCandidateReport[];
  summary: {
    candidateCount: number;
    orphanCount: number;
    beyondMaxDepth: number;
    duplicateTitles: string[];
  };
  notes: string[];
}

export interface SearchActionConfig {
  tenantId: string;
  searchPath: string;
  queryParam: string;
  targetTemplate: string;
  enabled: boolean;
  updatedAt: number;
}

export interface BranchAddress {
  street: string;
  locality: string;
  region?: string;
  postalCode?: string;
  country: string;
}

export interface BranchProfile {
  id: string;
  tenantId: string;
  branchEntityId: string;
  name: string;
  category?: string;
  address: BranchAddress;
  geo?: { latitude: number; longitude: number };
  phone?: string;
  openingHours: string[];
  sameAs: string[];
  path: string;
  regionCode: string;
  status: "active" | "inactive";
  createdAt: number;
  updatedAt: number;
}

export interface GbpSyncRecord {
  id: string;
  tenantId: string;
  branchId: string;
  provider: string;
  remoteLocationId: string;
  status: "synced" | "error";
  fieldMapping: { local: string; gbp: string }[];
  errors: { field: string; message: string }[];
  profileHash: string;
  lastSyncedAt: number;
  reviewResponseHandledAt?: number;
}

export interface NapMismatch {
  field: string;
  local: string;
  remote: string;
}

export interface RegionPage {
  id: string;
  tenantId: string;
  regionCode: string;
  name: string;
  path: string;
  locale: string;
  title: string;
  description: string;
  sections: string[];
  contentHash: string;
  branchIds: string[];
  featuredPaths: string[];
  status: "active" | "inactive";
  createdAt: number;
  updatedAt: number;
}

export interface RegionSelection {
  tenantId: string;
  visitorId: string;
  regionCode: string;
  updatedAt: number;
}

export interface TopicClusterMember {
  path: string;
  role: "pillar" | "satellite";
  intent: string;
}

export interface TopicCluster {
  id: string;
  tenantId: string;
  name: string;
  pillarPath: string;
  members: TopicClusterMember[];
  createdAt: number;
  updatedAt: number;
}

export interface ClusterConflict {
  kind: "duplicate-intent" | "duplicate-title" | "unregistered-page" | "pillar-missing";
  detail: string;
  paths: string[];
}

export type SerpFeature =
  | "sitelinks"
  | "local-pack"
  | "rich-results"
  | "grouped-results"
  | "searchbox";

export interface SerpFeatureRecord {
  id: string;
  tenantId: string;
  domain: string;
  date: string;
  page: string;
  query: string;
  feature: SerpFeature;
  present: boolean;
  clicks: number;
  impressions: number;
  position: number;
}

export interface SerpTrends {
  provider: string;
  mockData: boolean;
  series: {
    feature: SerpFeature;
    date: string;
    pagesPresent: number;
    clicks: number;
    impressions: number;
  }[];
}

export interface SerpFeatureAlert {
  page: string;
  feature: SerpFeature;
  domain: string;
  lastPresentDate: string;
  detail: string;
}

const base = (orgId: string) => `/orgs/${orgId}/seo`;

export const platformSeoOrgId = (): string => getDefaultOrgId();

function toPage<T>(data: any, page: number, pageSize: number): PageResult<T> {
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

function toList<T>(data: any): T[] {
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Settings & domains ─────────────────────────────────────────────────────
export async function getSeoSettings(orgId: string): Promise<SeoSettings> {
    return merGet<SeoSettings>(`${base(orgId)}/settings`);
}

export interface SeoDomainInput {
  domain: string;
  isPrimary?: boolean;
  defaultLocale?: string;
  locales?: string[];
  gscProperty?: string;
  ga4PropertyId?: string;
  extraDisallow?: string[];
}

export interface UpdateSeoSettingsInput {
  siteName?: string;
  titleSeparator?: string;
  defaultLocale?: string;
  locales?: string[];
  domains?: SeoDomainInput[];
  defaultOgImageUrl?: string;
  twitterHandle?: string;
  gateThresholds?: Partial<SeoGateThresholds>;
}

export async function updateSeoSettings(
  orgId: string,
  body: UpdateSeoSettingsInput
): Promise<SeoSettings> {
    return merPut<SeoSettings>(`${base(orgId)}/settings`, body);
}

export async function addSeoDomain(
  orgId: string,
  body: SeoDomainInput & { primary?: boolean }
): Promise<SeoDomainConfig> {
  const { primary, ...rest } = body;
    return merPost<SeoDomainConfig>(`${base(orgId)}/settings/domains`, {
    ...rest,
    isPrimary: body.isPrimary ?? primary,
  });
}

/**
 * Ownership is proven by the DNS TXT record itself; no token is
 * presented. The optional third argument is accepted for call-site
 * compatibility and deliberately not sent.
 */
export async function verifySeoDomain(
  orgId: string,
  domain: string,
  _presentedToken?: string
): Promise<SeoDomainConfig> {
    return merPost<SeoDomainConfig>(
    `${base(orgId)}/settings/domains/${encodeURIComponent(domain)}/verify`,
    {}
  );
}

export async function reissueSeoDomainVerificationToken(
  orgId: string,
  domain: string
): Promise<SeoDomainConfig> {
    return merPost<SeoDomainConfig>(
    `${base(orgId)}/settings/domains/${encodeURIComponent(domain)}/verification-token`,
    {}
  );
}

// ── Metadata ───────────────────────────────────────────────────────────────
export async function listMetadataTemplates(orgId: string): Promise<MetadataTemplate[]> {
    return toList<MetadataTemplate>(await merGet<any>(`${base(orgId)}/metadata/templates`));
}

export async function upsertMetadataTemplate(
  orgId: string,
  pageType: SeoPageType,
  body: Omit<MetadataTemplate, "pageType">
): Promise<MetadataTemplate> {
    return merPut<MetadataTemplate>(`${base(orgId)}/metadata/templates/${encodeURIComponent(pageType)}`, body);
}

export async function resolveMetadata(
  orgId: string,
  body: {
    pageType: SeoPageType;
    path: string;
    domain?: string;
    locale?: string;
    entityType?: string;
    entityId?: string;
    vars?: Record<string, string>;
  }
): Promise<ResolvedMetadata> {
    return merPost<ResolvedMetadata>(`${base(orgId)}/metadata/resolve`, body);
}

// ── Rendering ──────────────────────────────────────────────────────────────
export async function getRenderingRules(orgId: string): Promise<RenderingRules> {
    return merGet<RenderingRules>(`${base(orgId)}/rendering/rules`);
}

export async function evaluateRendering(
  orgId: string,
  body: { path: string; userAgent?: string }
): Promise<RenderingEvaluation> {
    return merPost<RenderingEvaluation>(`${base(orgId)}/rendering/evaluate`, body);
}

// ── Entities, slugs, redirects ─────────────────────────────────────────────
export async function listEntities(
  orgId: string,
  page = 1,
  pageSize = 20,
  filter: { module?: string; q?: string } = {}
): Promise<PageResult<EntitySeoData>> {
    return toPage<EntitySeoData>(await merGet<any>(`${base(orgId)}/entities`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function registerEntity(
  orgId: string,
  body: Partial<EntitySeoData> & { module: string; entityType: string; entityId: string; pageType: SeoPageType; path: string }
): Promise<EntitySeoData> {
    return merPost<EntitySeoData>(`${base(orgId)}/entities`, body);
}

export async function listSlugs(
  orgId: string,
  page = 1,
  pageSize = 20,
  filter: { q?: string; status?: "active" | "gone" } = {}
): Promise<PageResult<SlugRecord>> {
    return toPage<SlugRecord>(await merGet<any>(`${base(orgId)}/slugs`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function registerSlug(
  orgId: string,
  body: {
    path?: string;
    slug?: string;
    entityType: string;
    entityId: string;
    module: string;
  }
): Promise<SlugRecord> {
  const slug = (body.slug ?? body.path ?? "").replace(/^\/+/, "");
    return merPost<SlugRecord>(`${base(orgId)}/slugs`, {
    slug,
    entityType: body.entityType,
    entityId: body.entityId,
    module: body.module,
  });
}

export async function markSlugGone(orgId: string, path: string): Promise<SlugRecord> {
    return merPost<SlugRecord>(`${base(orgId)}/slugs/gone`, { path });
}

export async function listRedirects(
  orgId: string,
  page = 1,
  pageSize = 20,
  filter: { q?: string } = {}
): Promise<PageResult<RedirectRule>> {
    return toPage<RedirectRule>(await merGet<any>(`${base(orgId)}/redirects`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function createRedirect(
  orgId: string,
  body: { fromPath: string; toPath: string; statusCode: 301 | 410; module?: string }
): Promise<RedirectRule> {
    return merPost<RedirectRule>(`${base(orgId)}/redirects`, body);
}

export async function deleteRedirect(
  orgId: string,
  redirectId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/redirects/${encodeURIComponent(redirectId)}`, {
    data: {},
  });
}

export async function resolvePath(orgId: string, path: string): Promise<PathDecision> {
    return merGet<PathDecision>(`${base(orgId)}/redirects/resolve`, {
    params: { path },
  });
}

// ── Sitemaps ───────────────────────────────────────────────────────────────
export async function listSitemapProviders(orgId: string): Promise<SitemapProviderRegistration[]> {
  const data: any = await merGet<any>(`${base(orgId)}/sitemaps/providers`);
  return Array.isArray(data) ? data : (data?.providers ?? []);
}

export async function registerSitemapProvider(
  orgId: string,
  body: { module: string; type: string; urls: SitemapUrlEntry[] }
): Promise<SitemapProviderRegistration> {
    return merPost<SitemapProviderRegistration>(`${base(orgId)}/sitemaps/providers`, body);
}

export async function getSitemapIndex(
  orgId: string,
  domain?: string
): Promise<GeneratedSitemapIndex> {
    return merGet<GeneratedSitemapIndex>(`${base(orgId)}/sitemaps/index`, {
    params: domain ? { domain } : {},
  });
}

export async function getRobots(
  orgId: string,
  domain?: string
): Promise<{ robots: string }> {
  const data: any = await merGet<any>(`${base(orgId)}/sitemaps/robots`, {
    params: domain ? { domain } : {},
  });
  return { robots: typeof data === "string" ? data : (data?.body ?? data?.robots ?? "") };
}

// ── Schema / JSON-LD ───────────────────────────────────────────────────────
export async function listSchemaRegistry(orgId: string): Promise<JsonLdTemplate[]> {
    return toList<JsonLdTemplate>(await merGet<any>(`${base(orgId)}/schema/registry`));
}

export async function registerSchemaTemplate(
  orgId: string,
  body: JsonLdTemplate
): Promise<JsonLdTemplate> {
    return merPost<JsonLdTemplate>(`${base(orgId)}/schema/registry`, body);
}

export async function validateJsonLd(
  orgId: string,
  body: { entityType: string; jsonLd: Record<string, unknown> }
): Promise<JsonLdValidationResult> {
    return merPost<JsonLdValidationResult>(`${base(orgId)}/schema/validate`, body);
}

export async function renderJsonLd(
  orgId: string,
  body: { entityType: string; entityId: string; domain?: string }
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/schema/render`, body);
}

// ── Local business ─────────────────────────────────────────────────────────
export async function getLocalBusiness(orgId: string): Promise<LocalBusinessConfig> {
    return merGet<LocalBusinessConfig>(`${base(orgId)}/local/business`);
}

export async function updateLocalBusiness(
  orgId: string,
  body: Partial<LocalBusinessConfig>
): Promise<LocalBusinessConfig> {
    return merPut<LocalBusinessConfig>(`${base(orgId)}/local/business`, body);
}

// ── Core Web Vitals ────────────────────────────────────────────────────────
export async function listCwvBudgets(orgId: string): Promise<CwvBudget[]> {
    return toList<CwvBudget>(await merGet<any>(`${base(orgId)}/cwv/budgets`));
}

export async function updateCwvBudget(
  orgId: string,
  pageType: SeoPageType,
  body: Omit<CwvBudget, "pageType">
): Promise<CwvBudget> {
    return merPut<CwvBudget>(`${base(orgId)}/cwv/budgets/${encodeURIComponent(pageType)}`, body);
}

export async function recordCwvMeasurement(
  orgId: string,
  body: { pageType: string; path: string; lcpMs: number; inpMs: number; cls: number }
): Promise<CwvMeasurement> {
    return merPost<CwvMeasurement>(`${base(orgId)}/cwv/measurements`, body);
}

export async function listCwvBreaches(orgId: string): Promise<CwvBreach[]> {
  const data: any = await merGet<any>(`${base(orgId)}/cwv/breaches`);
  return Array.isArray(data) ? data : (data?.breaches ?? []);
}

// ── Internal linking ───────────────────────────────────────────────────────
export async function getLinkGraph(orgId: string): Promise<LinkGraph> {
    return merGet<LinkGraph>(`${base(orgId)}/links/graph`);
}

export async function getLinkSuggestions(
  orgId: string,
  targetPath: string,
  limit = 5
): Promise<LinkSuggestion[]> {
  const data: any = await merGet<any>(`${base(orgId)}/links/suggestions`, { params: {
    targetPath,
    limit,
  } });
  return Array.isArray(data) ? data : (data?.suggestions ?? []);
}

// ── Indexation ─────────────────────────────────────────────────────────────
export async function listIndexUrls(
  orgId: string,
  page = 1,
  pageSize = 20,
  filter: { q?: string; status?: UrlIndexRecord["indexStatus"] } = {}
): Promise<PageResult<UrlIndexRecord>> {
    return toPage<UrlIndexRecord>(await merGet<any>(`${base(orgId)}/indexation/urls`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function registerIndexUrl(
  orgId: string,
  body: { path: string; module?: string }
): Promise<{ registered: number }> {
    return merPost<{ registered: number }>(`${base(orgId)}/indexation/urls`, {
    urls: [body],
  });
}

export async function registerIndexUrls(
  orgId: string,
  urls: { path: string; module?: string }[]
): Promise<{ registered: number }> {
    return merPost<{ registered: number }>(`${base(orgId)}/indexation/urls`, {
    urls,
  });
}

export async function runIndexationCrawl(orgId: string): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/indexation/crawl`, {});
}

// ── Search Console ─────────────────────────────────────────────────────────
export async function getSearchConsoleStatus(orgId: string): Promise<SearchConsoleStatus> {
    return merGet<SearchConsoleStatus>(`${base(orgId)}/search-console/status`);
}

function defaultSyncWindow(body: { fromDate?: string; toDate?: string }) {
  const to = body.toDate ?? new Date().toISOString().slice(0, 10);
  const from =
    body.fromDate ??
    new Date(Date.parse(`${to}T00:00:00Z`) - 27 * 86_400_000)
      .toISOString()
      .slice(0, 10);
  return { fromDate: from, toDate: to };
}

export async function syncSearchConsole(
  orgId: string,
  body: { domain: string; fromDate?: string; toDate?: string }
): Promise<{ synced: number; domain: string }> {
    return merPost<{ synced: number; domain: string }>(
    `${base(orgId)}/search-console/sync`,
    { domain: body.domain, ...defaultSyncWindow(body) }
  );
}

export async function listSearchMetrics(
  orgId: string,
  domain?: string,
  page = 1,
  pageSize = 200
): Promise<SearchMetricRecord[]> {
    return toList<SearchMetricRecord>(await merGet<any>(`${base(orgId)}/search-console/metrics`, { params: {
    ...(domain ? { domain } : {}),
    page,
    pageSize,
  } }));
}

// ── Audits & gate ──────────────────────────────────────────────────────────
export async function runSeoAudit(orgId: string): Promise<SeoAuditRun> {
    return merPost<SeoAuditRun>(`${base(orgId)}/audits/run`, {});
}

export async function listSeoAudits(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SeoAuditRun>> {
    return toPage<SeoAuditRun>(await merGet<any>(`${base(orgId)}/audits`, { params: { page, pageSize } }), page, pageSize);
}

export async function getSeoAudit(orgId: string, auditId: string): Promise<SeoAuditRun> {
    return merGet<SeoAuditRun>(`${base(orgId)}/audits/${encodeURIComponent(auditId)}`);
}

export async function getSeoGate(orgId: string, releaseId?: string): Promise<SeoGateResult> {
    return merGet<SeoGateResult>(`${base(orgId)}/gate`, {
    params: releaseId ? { releaseId } : {},
  });
}

// ── Batch 14: sitelinks & searchbox ────────────────────────────────────────
export async function getSitelinksReadiness(orgId: string): Promise<SitelinksReadinessReport> {
    return merGet<SitelinksReadinessReport>(`${base(orgId)}/sitelinks/readiness`);
}

export async function getSearchboxConfig(orgId: string): Promise<SearchActionConfig> {
    return merGet<SearchActionConfig>(`${base(orgId)}/searchbox/config`);
}

export async function updateSearchboxConfig(
  orgId: string,
  body: Partial<SearchActionConfig>
): Promise<SearchActionConfig> {
    return merPut<SearchActionConfig>(`${base(orgId)}/searchbox/config`, body);
}

export async function getSearchboxSchema(orgId: string): Promise<Record<string, unknown>> {
    return merGet<Record<string, unknown>>(`${base(orgId)}/searchbox/schema`);
}

export async function validateSearchbox(orgId: string): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/searchbox/validate`, {});
}

// ── Batch 14: branches & GBP ───────────────────────────────────────────────
export async function listBranches(
  orgId: string,
  page = 1,
  pageSize = 20,
  filter: { q?: string } = {}
): Promise<PageResult<BranchProfile>> {
    return toPage<BranchProfile>(await merGet<any>(`${base(orgId)}/branches`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function getBranch(orgId: string, branchId: string): Promise<BranchProfile> {
    return merGet<BranchProfile>(`${base(orgId)}/branches/${encodeURIComponent(branchId)}`);
}

export async function createBranch(
  orgId: string,
  body: Partial<BranchProfile> & { branchEntityId: string; name: string; path: string; regionCode: string }
): Promise<BranchProfile> {
    return merPost<BranchProfile>(`${base(orgId)}/branches`, body);
}

export async function getBranchSchema(
  orgId: string,
  branchId: string
): Promise<Record<string, unknown>> {
    return merGet<Record<string, unknown>>(`${base(orgId)}/branches/${encodeURIComponent(branchId)}/schema`);
}

export async function syncBranchGbp(
  orgId: string,
  branchId: string
): Promise<GbpSyncRecord> {
    return merPost<GbpSyncRecord>(`${base(orgId)}/branches/${encodeURIComponent(branchId)}/gbp/sync`, {});
}

export interface BranchGbpStatus {
  record: GbpSyncRecord;
  profileHash: string;
  drifted: boolean;
  reviewResponseDue: boolean;
}

export async function getBranchGbpStatus(
  orgId: string,
  branchId: string
): Promise<BranchGbpStatus> {
    return merGet<BranchGbpStatus>(`${base(orgId)}/branches/${encodeURIComponent(branchId)}/gbp`);
}

export async function getBranchGbp(orgId: string, branchId: string): Promise<GbpSyncRecord> {
  const data: any = await merGet<any>(`${base(orgId)}/branches/${encodeURIComponent(branchId)}/gbp`);
  return data?.record ?? data;
}

export async function markGbpReviewHandled(
  orgId: string,
  branchId: string
): Promise<GbpSyncRecord> {
    return merPost<GbpSyncRecord>(
    `${base(orgId)}/branches/${encodeURIComponent(branchId)}/gbp/review-response`,
    {}
  );
}

export async function getGbpConsistency(orgId: string): Promise<Record<string, unknown>> {
    return merGet<Record<string, unknown>>(`${base(orgId)}/gbp/consistency`);
}

export async function exportGbp(orgId: string): Promise<Record<string, unknown>> {
    return merGet<Record<string, unknown>>(`${base(orgId)}/gbp/export`);
}

// ── Batch 14: regions ──────────────────────────────────────────────────────
export interface RegionPageResult {
  page: RegionPage;
  branches?: (BranchProfile & { gbp: GbpSyncRecord | null })[];
  wordCount: number;
  duplicateThreshold: number;
  warnings: {
    kind: "near-duplicate";
    regionCode: string;
    similarity: number;
    threshold: number;
  }[];
}

export async function listRegions(orgId: string): Promise<RegionPage[]> {
  const data: any = await merGet<any>(`${base(orgId)}/regions`);
  const rows = Array.isArray(data) ? data : (data?.items ?? []);
  return rows.map((row: any) => row?.page ?? row);
}

export async function getRegion(orgId: string, regionCode: string): Promise<RegionPage> {
  const data: any = await merGet<any>(`${base(orgId)}/regions/${encodeURIComponent(regionCode)}`);
  return data?.page ?? data;
}

export async function createRegion(
  orgId: string,
  body: Partial<RegionPage> & {
    regionCode: string;
    name: string;
    path: string;
    title: string;
    description: string;
  }
): Promise<RegionPage> {
  const data: any = await merPost<any>(`${base(orgId)}/regions`, body);
  return data?.page ?? data;
}

export async function selectRegion(
  orgId: string,
  body: { visitorId: string; regionCode: string }
): Promise<RegionSelection> {
    return merPost<RegionSelection>(`${base(orgId)}/regions/selection`, body);
}

export async function getRegionSelection(
  orgId: string,
  visitorId: string
): Promise<RegionSelection> {
    return merGet<RegionSelection>(`${base(orgId)}/regions/selection/${encodeURIComponent(visitorId)}`);
}

// ── Batch 14: clusters & SERP ──────────────────────────────────────────────
export async function listClusters(orgId: string): Promise<TopicCluster[]> {
    return toList<TopicCluster>(await merGet<any>(`${base(orgId)}/clusters`));
}

export async function createCluster(
  orgId: string,
  body: { name: string; pillarPath: string; members: TopicClusterMember[] }
): Promise<TopicCluster> {
    return merPost<TopicCluster>(`${base(orgId)}/clusters`, body);
}

export interface ClusterEvaluation {
  cluster: TopicCluster;
  conflicts: ClusterConflict[];
  suggestions: LinkSuggestion[];
}

export async function evaluateCluster(
  orgId: string,
  clusterId: string
): Promise<ClusterEvaluation> {
    return merGet<ClusterEvaluation>(`${base(orgId)}/clusters/${encodeURIComponent(clusterId)}/evaluate`);
}

export async function syncSerp(
  orgId: string,
  body: { domain?: string; fromDate?: string; toDate?: string }
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(
    `${base(orgId)}/search-console/serp/sync`,
    { domain: body.domain, ...defaultSyncWindow(body) }
  );
}

export async function listSerpRecords(
  orgId: string,
  filter: { domain?: string; feature?: SerpFeature } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SerpFeatureRecord>> {
    return toPage<SerpFeatureRecord>(await merGet<any>(`${base(orgId)}/search-console/serp`, { params: {
    ...filter,
    page,
    pageSize,
  } }), page, pageSize);
}

export async function getSerpTrends(orgId: string, domain?: string): Promise<SerpTrends> {
    return merGet<SerpTrends>(`${base(orgId)}/search-console/serp/trends`, {
    params: domain ? { domain } : {},
  });
}

export async function evaluateSerpAlerts(
  orgId: string,
  splitDate: string
): Promise<{ splitDate: string; alerts: SerpFeatureAlert[] }> {
    return merPost<any>(`${base(orgId)}/search-console/serp/alerts/evaluate`, {
    splitDate,
  });
}


// ── Search health (PSEO-UP26) ──────────────────────────────────────────────
export interface SeoPageHealth {
  path: string;
  entityType: string;
  entityId: string;
  module: string;
  pageType: string;
  indexable: boolean;
  score: number;
  grade: "good" | "needs-work" | "poor";
  issues: Record<string, unknown>[];
}

export interface SeoHealthReport {
  generatedAt: number;
  siteScore: number;
  pageCount: number;
  gradeCounts: { good: number; needsWork: number; poor: number };
  pages: SeoPageHealth[];
  fixQueue: Record<string, unknown>[];
}

export async function getSeoPageHealth(
  orgId: string,
  fixLimit?: number
): Promise<SeoHealthReport> {
    return merGet<SeoHealthReport>(`${base(orgId)}/health/pages`, {
    params: fixLimit === undefined ? {} : { fixLimit },
  });
}

export interface SearchSnapshotRow {
  path: string;
  query?: string;
  position?: number | null;
  indexed: boolean;
  impressions?: number;
  clicks?: number;
}

export async function importSearchSnapshot(
  orgId: string,
  body: {
    source: string;
    capturedAt?: number;
    rankDropThreshold?: number;
    rows: SearchSnapshotRow[];
  }
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(
    `${base(orgId)}/health/snapshots/import`,
    body
  );
}

export async function listSearchSnapshots(
  orgId: string,
  page = 1,
  pageSize = 20,
  filter: { path?: string } = {}
): Promise<PageResult<Record<string, unknown>>> {
    return toPage<Record<string, unknown>>(await merGet<any>(`${base(orgId)}/health/snapshots`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function listSearchHealthAlerts(
  orgId: string,
  page = 1,
  pageSize = 20,
  filter: { status?: string; type?: string } = {}
): Promise<PageResult<Record<string, unknown>>> {
    return toPage<Record<string, unknown>>(await merGet<any>(`${base(orgId)}/health/alerts`, { params: { ...filter, page, pageSize } }), page, pageSize);
}

export async function acknowledgeSearchHealthAlert(
  orgId: string,
  alertId: string
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(
    `${base(orgId)}/health/alerts/${encodeURIComponent(alertId)}/acknowledge`,
    {}
  );
}

export async function provisionSeoPage(
  orgId: string,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/pages/provision`, body);
}
