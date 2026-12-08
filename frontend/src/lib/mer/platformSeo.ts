import {
  merDelete,
  merGet,
  merPost,
  merPut,
  USE_MOCK,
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
// deterministic mocks and their payloads are labelled as such
// (mockData flags below); real Google data is the PSEO-NC05 pilot.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
  verificationToken: string;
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
  measurement: CwvMeasurement;
  breaches: string[];
  [key: string]: unknown;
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

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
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

async function listOf<T>(path: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const data: any = await merGet<any>(path, { params });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const T0 = 1733500000000;

let mockSettings: SeoSettings = {
  tenantId: "mock",
  siteName: "MER Shop",
  titleSeparator: " | ",
  defaultLocale: "vi-VN",
  locales: ["vi-VN"],
  domains: [
    {
      domain: "mercms.shop",
      isPrimary: true,
      defaultLocale: "vi-VN",
      locales: ["vi-VN"],
      verificationToken: "mer-seo-site-verification=0123456789abcdef",
      verificationStatus: "verified",
      verifiedAt: T0,
      extraDisallow: ["/admin/", "/api/"],
    },
  ],
  gate: { minHealthScore: 80, maxCriticalFindings: 0, maxCwvBreaches: 0 },
  version: 3,
  updatedAt: T0,
};

let mockTemplates: MetadataTemplate[] = [
  {
    pageType: "product",
    titleTemplate: "{name} | {site}",
    descriptionTemplate: "Mua {name} chính hãng tại {site}.",
    ogType: "product",
    robots: "index,follow",
  },
  {
    pageType: "home",
    titleTemplate: "{site} — Quản trị bán hàng, tất cả trong một",
    descriptionTemplate: "{site}: bán hàng đa kênh, tồn kho, công nợ.",
    ogType: "website",
    robots: "index,follow",
  },
];

let mockEntities: EntitySeoData[] = [
  {
    id: "en1",
    tenantId: "mock",
    module: "product-seo",
    entityType: "product",
    entityId: "DT-XIAOMI-14",
    pageType: "product",
    path: "/dien-thoai/xiaomi-14",
    title: "Điện thoại Xiaomi 14",
    images: [],
    vars: { name: "Điện thoại Xiaomi 14" },
    schemaFields: {},
    localePaths: {},
    linksTo: ["/dien-thoai"],
    indexable: true,
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: "en2",
    tenantId: "mock",
    module: "product-seo",
    entityType: "category",
    entityId: "cat-dien-thoai",
    pageType: "category",
    path: "/dien-thoai",
    title: "Điện thoại",
    images: [],
    vars: { name: "Điện thoại" },
    schemaFields: {},
    localePaths: {},
    linksTo: ["/"],
    indexable: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockSlugs: SlugRecord[] = [
  {
    id: "sl1",
    tenantId: "mock",
    path: "/dien-thoai/xiaomi-14",
    entityType: "product",
    entityId: "DT-XIAOMI-14",
    module: "product-seo",
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockRedirects: RedirectRule[] = [
  {
    id: "rd1",
    tenantId: "mock",
    fromPath: "/xiaomi-14-cu",
    toPath: "/dien-thoai/xiaomi-14",
    statusCode: 301,
    module: "product-seo",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockProviders: SitemapProviderRegistration[] = [
  {
    id: "sp1",
    tenantId: "mock",
    module: "product-seo",
    type: "products",
    urls: [{ path: "/dien-thoai/xiaomi-14" }, { path: "/dien-thoai" }],
    registeredAt: T0,
  },
];

let mockRegistry: JsonLdTemplate[] = [
  { entityType: "product", schemaType: "Product", requiredFields: ["name", "image", "offers"] },
  { entityType: "article", schemaType: "Article", requiredFields: ["headline", "datePublished"] },
];

let mockLocal: LocalBusinessConfig = {
  tenantId: "mock",
  name: "MER Shop — Cửa hàng chính",
  address: { street: "123 Nguyễn Huệ", locality: "TP. Hồ Chí Minh", country: "VN" },
  geo: { latitude: 10.7769, longitude: 106.7009 },
  phone: "0909000111",
  openingHours: ["Mo-Sa 08:00-21:00"],
  sameAs: [],
  updatedAt: T0,
};

let mockBranches: BranchProfile[] = [
  {
    id: "br1",
    tenantId: "mock",
    branchEntityId: "branch-hcm-q1",
    name: "MER Shop Quận 1",
    category: "Electronics store",
    address: { street: "123 Nguyễn Huệ", locality: "TP. Hồ Chí Minh", country: "VN" },
    geo: { latitude: 10.7769, longitude: 106.7009 },
    phone: "0909000111",
    openingHours: ["Mo-Sa 08:00-21:00"],
    sameAs: [],
    path: "/stores/mer-hcm-q1",
    regionCode: "hcm",
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockSearchbox: SearchActionConfig = {
  tenantId: "mock",
  searchPath: "/search",
  queryParam: "q",
  targetTemplate: "/search?q={search_term_string}",
  enabled: true,
  updatedAt: T0,
};

let mockRegions: RegionPage[] = [
  {
    id: "rg1",
    tenantId: "mock",
    regionCode: "hcm",
    name: "TP. Hồ Chí Minh",
    path: "/regions/hcm",
    locale: "vi-VN",
    title: "MER Shop tại TP. Hồ Chí Minh",
    description: "Hệ thống cửa hàng MER tại TP. Hồ Chí Minh.",
    sections: ["Cửa hàng Quận 1 phục vụ khách khu vực trung tâm."],
    contentHash: "abc123",
    branchIds: ["br1"],
    featuredPaths: ["/dien-thoai"],
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockClusters: TopicCluster[] = [
  {
    id: "cl1",
    tenantId: "mock",
    name: "Cụm điện thoại",
    pillarPath: "/dien-thoai",
    members: [
      { path: "/dien-thoai", role: "pillar", intent: "mua điện thoại" },
      { path: "/dien-thoai/xiaomi-14", role: "satellite", intent: "mua xiaomi 14" },
    ],
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockAudits: SeoAuditRun[] = [
  {
    id: "au1",
    tenantId: "mock",
    ranAt: T0,
    healthScore: 86,
    findings: [
      { code: "thin-content", severity: "major", message: "Trang có nội dung mỏng (< 30 từ).", path: "/tin-tuc/bai-1", module: "product-seo" },
    ],
    counts: { critical: 0, major: 1, minor: 2 },
    byModule: { "product-seo": { critical: 0, major: 1, minor: 2 } },
  },
];

const mockMetrics: SearchMetricRecord[] = [
  {
    tenantId: "mock",
    domain: "mercms.shop",
    date: "2026-12-07",
    clicks: 412,
    impressions: 19800,
    ctr: 0.0208,
    position: 6.4,
    sessions: 388,
  },
];

// ── Settings & domains ─────────────────────────────────────────────────────
export async function getSeoSettings(orgId: string): Promise<SeoSettings> {
  if (USE_MOCK) return mockDelay({ ...mockSettings });
  return merGet<SeoSettings>(`${base(orgId)}/settings`);
}

export async function updateSeoSettings(
  orgId: string,
  body: Partial<SeoSettings>
): Promise<SeoSettings> {
  if (USE_MOCK) {
    mockSettings = { ...mockSettings, ...body, version: mockSettings.version + 1, updatedAt: Date.now() };
    return mockDelay({ ...mockSettings });
  }
  return merPut<SeoSettings>(`${base(orgId)}/settings`, body);
}

export async function addSeoDomain(
  orgId: string,
  body: { domain: string; primary?: boolean }
): Promise<SeoSettings> {
  if (USE_MOCK) {
    mockSettings = {
      ...mockSettings,
      domains: [
        ...mockSettings.domains,
        {
          domain: body.domain,
          isPrimary: body.primary ?? false,
          defaultLocale: "vi-VN",
          locales: ["vi-VN"],
          verificationToken: "mer-seo-site-verification=mocktoken",
          verificationStatus: "pending",
          extraDisallow: [],
        },
      ],
    };
    return mockDelay({ ...mockSettings });
  }
  return merPost<SeoSettings>(`${base(orgId)}/settings/domains`, body);
}

export async function verifySeoDomain(
  orgId: string,
  domain: string,
  presentedToken: string
): Promise<SeoSettings> {
  if (USE_MOCK) {
    mockSettings = {
      ...mockSettings,
      domains: mockSettings.domains.map(d =>
        d.domain === domain
          ? { ...d, verificationStatus: "verified" as const, verifiedAt: Date.now() }
          : d
      ),
    };
    return mockDelay({ ...mockSettings });
  }
  return merPost<SeoSettings>(
    `${base(orgId)}/settings/domains/${encodeURIComponent(domain)}/verify`,
    { presentedToken }
  );
}

// ── Metadata ───────────────────────────────────────────────────────────────
export async function listMetadataTemplates(orgId: string): Promise<MetadataTemplate[]> {
  if (USE_MOCK) return mockDelay(mockTemplates);
  return listOf<MetadataTemplate>(`${base(orgId)}/metadata/templates`);
}

export async function upsertMetadataTemplate(
  orgId: string,
  pageType: SeoPageType,
  body: Omit<MetadataTemplate, "pageType">
): Promise<MetadataTemplate> {
  if (USE_MOCK) {
    const t = { pageType, ...body };
    mockTemplates = [
      ...mockTemplates.filter(x => x.pageType !== pageType),
      t,
    ];
    return mockDelay(t);
  }
  return merPut<MetadataTemplate>(`${base(orgId)}/metadata/templates/${pageType}`, body);
}

export async function resolveMetadata(
  orgId: string,
  body: { pageType: SeoPageType; path: string; domain?: string; locale?: string; entityId?: string }
): Promise<ResolvedMetadata> {
  if (USE_MOCK) {
    return mockDelay({
      pageType: body.pageType,
      path: body.path,
      title: `Trang mẫu | MER Shop`,
      description: "Mô tả mẫu do khung metadata dùng chung dựng.",
      canonicalUrl: `https://mercms.shop${body.path}`,
      robots: "index,follow",
      openGraph: { title: "Trang mẫu", url: `https://mercms.shop${body.path}`, type: "website" },
      twitter: { card: "summary", title: "Trang mẫu" },
      hreflang: [{ locale: "vi-VN", url: `https://mercms.shop${body.path}` }],
    });
  }
  return merPost<ResolvedMetadata>(`${base(orgId)}/metadata/resolve`, body);
}

// ── Rendering ──────────────────────────────────────────────────────────────
export async function getRenderingRules(orgId: string): Promise<RenderingRules> {
  if (USE_MOCK) {
    return mockDelay({
      rules: [
        { key: "prerender-bots", description: "Crawler nhận bản HTML prerender; trình duyệt nhận SSR — nội dung và metadata giống hệt nhau." },
        { key: "status-from-registry", description: "Mã trạng thái HTTP lấy từ sổ slug/redirect dùng chung: 200 / 301 / 410 / 404." },
      ],
      pageTypes: SEO_PAGE_TYPES,
    });
  }
  return merGet<RenderingRules>(`${base(orgId)}/rendering/rules`);
}

export async function evaluateRendering(
  orgId: string,
  body: { path: string; userAgent?: string }
): Promise<RenderingEvaluation> {
  if (USE_MOCK) {
    return mockDelay({
      path: body.path,
      statusCode: 200,
      action: "serve",
      prerender: (body.userAgent ?? "").toLowerCase().includes("bot"),
    });
  }
  return merPost<RenderingEvaluation>(`${base(orgId)}/rendering/evaluate`, body);
}

// ── Entities, slugs, redirects ─────────────────────────────────────────────
export async function listEntities(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<EntitySeoData>> {
  if (USE_MOCK) return mockDelay(mockPage(mockEntities, page, pageSize));
  return pageOf<EntitySeoData>(`${base(orgId)}/entities`, { page, pageSize });
}

export async function registerEntity(
  orgId: string,
  body: Partial<EntitySeoData> & { module: string; entityType: string; entityId: string; pageType: SeoPageType; path: string }
): Promise<EntitySeoData> {
  if (USE_MOCK) {
    const e: EntitySeoData = {
      id: `en${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      images: [],
      vars: {},
      schemaFields: {},
      localePaths: {},
      linksTo: [],
      indexable: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as EntitySeoData;
    mockEntities = [e, ...mockEntities];
    return mockDelay(e);
  }
  return merPost<EntitySeoData>(`${base(orgId)}/entities`, body);
}

export async function listSlugs(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SlugRecord>> {
  if (USE_MOCK) return mockDelay(mockPage(mockSlugs, page, pageSize));
  return pageOf<SlugRecord>(`${base(orgId)}/slugs`, { page, pageSize });
}

export async function registerSlug(
  orgId: string,
  body: { path: string; entityType: string; entityId: string; module: string }
): Promise<SlugRecord> {
  if (USE_MOCK) {
    const s: SlugRecord = {
      id: `sl${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockSlugs = [s, ...mockSlugs];
    return mockDelay(s);
  }
  return merPost<SlugRecord>(`${base(orgId)}/slugs`, body);
}

export async function markSlugGone(orgId: string, path: string): Promise<SlugRecord> {
  if (USE_MOCK) {
    const s = mockSlugs.find(x => x.path === path) ?? mockSlugs[0];
    if (s) s.status = "gone";
    return mockDelay(s);
  }
  return merPost<SlugRecord>(`${base(orgId)}/slugs/gone`, { path });
}

export async function listRedirects(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<RedirectRule>> {
  if (USE_MOCK) return mockDelay(mockPage(mockRedirects, page, pageSize));
  return pageOf<RedirectRule>(`${base(orgId)}/redirects`, { page, pageSize });
}

export async function createRedirect(
  orgId: string,
  body: { fromPath: string; toPath: string; statusCode: 301 | 410; module?: string }
): Promise<RedirectRule> {
  if (USE_MOCK) {
    const r: RedirectRule = {
      id: `rd${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockRedirects = [r, ...mockRedirects];
    return mockDelay(r);
  }
  return merPost<RedirectRule>(`${base(orgId)}/redirects`, body);
}

export async function deleteRedirect(
  orgId: string,
  redirectId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockRedirects = mockRedirects.filter(r => r.id !== redirectId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/redirects/${redirectId}`, {
    data: {},
  });
}

export async function resolvePath(orgId: string, path: string): Promise<PathDecision> {
  if (USE_MOCK) {
    const rule = mockRedirects.find(r => r.fromPath === path);
    if (rule) {
      return mockDelay({
        action: rule.statusCode === 410 ? "gone" : "redirect",
        statusCode: rule.statusCode,
        location: rule.toPath,
      });
    }
    return mockDelay({ action: "not-found", statusCode: 404 });
  }
  return merGet<PathDecision>(`${base(orgId)}/redirects/resolve`, {
    params: { path },
  });
}

// ── Sitemaps ───────────────────────────────────────────────────────────────
export async function listSitemapProviders(orgId: string): Promise<SitemapProviderRegistration[]> {
  if (USE_MOCK) return mockDelay(mockProviders);
  return listOf<SitemapProviderRegistration>(`${base(orgId)}/sitemaps/providers`);
}

export async function registerSitemapProvider(
  orgId: string,
  body: { module: string; type: string; urls: SitemapUrlEntry[] }
): Promise<SitemapProviderRegistration> {
  if (USE_MOCK) {
    const p: SitemapProviderRegistration = {
      id: `sp${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      registeredAt: Date.now(),
      ...body,
    };
    mockProviders = [p, ...mockProviders];
    return mockDelay(p);
  }
  return merPost<SitemapProviderRegistration>(`${base(orgId)}/sitemaps/providers`, body);
}

export async function getSitemapIndex(
  orgId: string,
  domain?: string
): Promise<GeneratedSitemapIndex> {
  if (USE_MOCK) {
    return mockDelay({
      indexName: "sitemap.xml",
      indexXml: "<sitemapindex>…</sitemapindex>",
      files: [{ name: "sitemap-products.xml", urlCount: 2, xml: "<urlset>…</urlset>" }],
      totalUrls: 2,
    });
  }
  return merGet<GeneratedSitemapIndex>(`${base(orgId)}/sitemaps/index`, {
    params: domain ? { domain } : {},
  });
}

export async function getRobots(orgId: string, domain?: string): Promise<{ robots: string } | string> {
  if (USE_MOCK) {
    return mockDelay("User-agent: *\nDisallow: /admin/\nDisallow: /api/\nSitemap: https://mercms.shop/sitemap.xml");
  }
  return merGet<any>(`${base(orgId)}/sitemaps/robots`, {
    params: domain ? { domain } : {},
  });
}

// ── Schema / JSON-LD ───────────────────────────────────────────────────────
export async function listSchemaRegistry(orgId: string): Promise<JsonLdTemplate[]> {
  if (USE_MOCK) return mockDelay(mockRegistry);
  return listOf<JsonLdTemplate>(`${base(orgId)}/schema/registry`);
}

export async function registerSchemaTemplate(
  orgId: string,
  body: JsonLdTemplate
): Promise<JsonLdTemplate> {
  if (USE_MOCK) {
    mockRegistry = [
      ...mockRegistry.filter(t => t.entityType !== body.entityType),
      body,
    ];
    return mockDelay(body);
  }
  return merPost<JsonLdTemplate>(`${base(orgId)}/schema/registry`, body);
}

export async function validateJsonLd(
  orgId: string,
  body: { entityType: string; jsonLd: Record<string, unknown> }
): Promise<JsonLdValidationResult> {
  if (USE_MOCK) {
    const t = mockRegistry.find(x => x.entityType === body.entityType);
    const errors = (t?.requiredFields ?? [])
      .filter(f => body.jsonLd[f] === undefined)
      .map(f => ({ field: f, message: `Thiếu trường bắt buộc: ${f}` }));
    return mockDelay({ valid: errors.length === 0, errors });
  }
  return merPost<JsonLdValidationResult>(`${base(orgId)}/schema/validate`, body);
}

export async function renderJsonLd(
  orgId: string,
  body: { entityType: string; entityId: string; domain?: string }
): Promise<Record<string, unknown>> {
  if (USE_MOCK) {
    return mockDelay({ "@context": "https://schema.org", "@type": "Product", name: "Điện thoại Xiaomi 14" });
  }
  return merPost<Record<string, unknown>>(`${base(orgId)}/schema/render`, body);
}

// ── Local business ─────────────────────────────────────────────────────────
export async function getLocalBusiness(orgId: string): Promise<LocalBusinessConfig> {
  if (USE_MOCK) return mockDelay({ ...mockLocal });
  return merGet<LocalBusinessConfig>(`${base(orgId)}/local/business`);
}

export async function updateLocalBusiness(
  orgId: string,
  body: Partial<LocalBusinessConfig>
): Promise<LocalBusinessConfig> {
  if (USE_MOCK) {
    mockLocal = { ...mockLocal, ...body, updatedAt: Date.now() };
    return mockDelay({ ...mockLocal });
  }
  return merPut<LocalBusinessConfig>(`${base(orgId)}/local/business`, body);
}

// ── Core Web Vitals ────────────────────────────────────────────────────────
export async function listCwvBudgets(orgId: string): Promise<CwvBudget[]> {
  if (USE_MOCK) {
    return mockDelay(
      SEO_PAGE_TYPES.map(pageType => ({ pageType, lcpMs: 2500, inpMs: 200, cls: 0.1 }))
    );
  }
  return listOf<CwvBudget>(`${base(orgId)}/cwv/budgets`);
}

export async function updateCwvBudget(
  orgId: string,
  pageType: SeoPageType,
  body: Omit<CwvBudget, "pageType">
): Promise<CwvBudget> {
  if (USE_MOCK) return mockDelay({ pageType, ...body });
  return merPut<CwvBudget>(`${base(orgId)}/cwv/budgets/${pageType}`, body);
}

export async function recordCwvMeasurement(
  orgId: string,
  body: { pageType: string; path: string; lcpMs: number; inpMs: number; cls: number }
): Promise<CwvMeasurement> {
  if (USE_MOCK) {
    return mockDelay({
      id: `cw${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      measuredAt: Date.now(),
      ...body,
    });
  }
  return merPost<CwvMeasurement>(`${base(orgId)}/cwv/measurements`, body);
}

export async function listCwvBreaches(orgId: string): Promise<CwvBreach[]> {
  if (USE_MOCK) {
    return mockDelay([
      {
        measurement: {
          id: "cw1",
          tenantId: "mock",
          pageType: "product",
          path: "/dien-thoai/xiaomi-14",
          lcpMs: 2900,
          inpMs: 180,
          cls: 0.08,
          measuredAt: T0,
        },
        breaches: ["LCP 2900ms exceeds budget 2500ms"],
      },
    ]);
  }
  return listOf<CwvBreach>(`${base(orgId)}/cwv/breaches`);
}

// ── Internal linking ───────────────────────────────────────────────────────
export async function getLinkGraph(orgId: string): Promise<LinkGraph> {
  if (USE_MOCK) {
    return mockDelay({
      nodes: mockEntities.map(e => ({
        path: e.path,
        module: e.module,
        inbound: e.path === "/dien-thoai" ? 1 : 0,
        outbound: e.linksTo.length,
      })),
      edges: [{ from: "/dien-thoai/xiaomi-14", to: "/dien-thoai" }],
    });
  }
  return merGet<LinkGraph>(`${base(orgId)}/links/graph`);
}

export async function getLinkSuggestions(
  orgId: string,
  targetPath: string,
  limit = 5
): Promise<LinkSuggestion[]> {
  if (USE_MOCK) {
    return mockDelay([
      { fromPath: "/dien-thoai", toPath: targetPath, score: 0.82, reasons: ["Cùng danh mục", "Trang nguồn có nhiều liên kết vào"] },
    ]);
  }
  return listOf<LinkSuggestion>(`${base(orgId)}/links/suggestions`, {
    targetPath,
    limit,
  });
}

// ── Indexation ─────────────────────────────────────────────────────────────
export async function listIndexUrls(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<UrlIndexRecord>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        [
          {
            id: "ix1",
            tenantId: "mock",
            path: "/dien-thoai/xiaomi-14",
            module: "product-seo",
            statusCode: 200,
            indexStatus: "indexed" as const,
            lastCrawledAt: T0,
            botHits: 14,
            issues: [],
            wordCount: 420,
          },
        ],
        page,
        pageSize
      )
    );
  }
  return pageOf<UrlIndexRecord>(`${base(orgId)}/indexation/urls`, { page, pageSize });
}

export async function registerIndexUrl(
  orgId: string,
  body: { path: string; module?: string }
): Promise<UrlIndexRecord> {
  if (USE_MOCK) {
    return mockDelay({
      id: `ix${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      path: body.path,
      module: body.module,
      statusCode: null,
      indexStatus: "unknown",
      botHits: 0,
      issues: [],
    });
  }
  return merPost<UrlIndexRecord>(`${base(orgId)}/indexation/urls`, body);
}

export async function runIndexationCrawl(orgId: string): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ crawled: 1, updated: 1 });
  return merPost<Record<string, unknown>>(`${base(orgId)}/indexation/crawl`, {});
}

// ── Search Console ─────────────────────────────────────────────────────────
export async function getSearchConsoleStatus(orgId: string): Promise<SearchConsoleStatus> {
  if (USE_MOCK) {
    return mockDelay({
      domains: [
        { domain: "mercms.shop", verified: true, property: "https://mercms.shop/", ga4PropertyId: "properties/123456789" },
      ],
      note: "Dữ liệu qua SearchProvider seam — provider kèm theo là mock xác định, số liệu được dán nhãn mock cho tới pilot PSEO-NC05.",
    });
  }
  return merGet<SearchConsoleStatus>(`${base(orgId)}/search-console/status`);
}

export async function syncSearchConsole(
  orgId: string,
  body: { domain: string }
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ synced: 1, domain: body.domain, mockData: true });
  return merPost<Record<string, unknown>>(`${base(orgId)}/search-console/sync`, body);
}

export async function listSearchMetrics(
  orgId: string,
  domain?: string
): Promise<SearchMetricRecord[]> {
  if (USE_MOCK) return mockDelay(mockMetrics);
  return listOf<SearchMetricRecord>(`${base(orgId)}/search-console/metrics`, {
    ...(domain ? { domain } : {}),
  });
}

// ── Audits & gate ──────────────────────────────────────────────────────────
export async function runSeoAudit(orgId: string): Promise<SeoAuditRun> {
  if (USE_MOCK) {
    const run: SeoAuditRun = {
      ...mockAudits[0],
      id: `au${Math.floor(Math.random() * 1e6)}`,
      ranAt: Date.now(),
    };
    mockAudits = [run, ...mockAudits];
    return mockDelay(run);
  }
  return merPost<SeoAuditRun>(`${base(orgId)}/audits/run`, {});
}

export async function listSeoAudits(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SeoAuditRun>> {
  if (USE_MOCK) return mockDelay(mockPage(mockAudits, page, pageSize));
  return pageOf<SeoAuditRun>(`${base(orgId)}/audits`, { page, pageSize });
}

export async function getSeoAudit(orgId: string, auditId: string): Promise<SeoAuditRun> {
  if (USE_MOCK) {
    return mockDelay(mockAudits.find(a => a.id === auditId) ?? mockAudits[0]);
  }
  return merGet<SeoAuditRun>(`${base(orgId)}/audits/${auditId}`);
}

export async function getSeoGate(orgId: string, releaseId?: string): Promise<SeoGateResult> {
  if (USE_MOCK) {
    return mockDelay({
      passed: true,
      releaseId,
      auditId: mockAudits[0].id,
      healthScore: mockAudits[0].healthScore,
      thresholds: mockSettings.gate,
      reasons: [],
    });
  }
  return merGet<SeoGateResult>(`${base(orgId)}/gate`, {
    params: releaseId ? { releaseId } : {},
  });
}

// ── Batch 14: sitelinks & searchbox ────────────────────────────────────────
export async function getSitelinksReadiness(orgId: string): Promise<SitelinksReadinessReport> {
  if (USE_MOCK) {
    return mockDelay({
      score: 86,
      candidates: [
        {
          path: "/dien-thoai",
          pageType: "category",
          depth: 1,
          score: 92,
          checks: [{ key: "indexable", passed: true, detail: "Trang được phép index" }],
        },
        {
          path: "/dien-thoai/xiaomi-14",
          pageType: "product",
          depth: 2,
          score: 80,
          checks: [{ key: "unique-title", passed: true, detail: "Tiêu đề duy nhất" }],
        },
      ],
      summary: { candidateCount: 2, orphanCount: 0, beyondMaxDepth: 0, duplicateTitles: [] },
      notes: ["Điểm sẵn sàng sitelinks là điểm trung bình của các trang ứng viên."],
    });
  }
  return merGet<SitelinksReadinessReport>(`${base(orgId)}/sitelinks/readiness`);
}

export async function getSearchboxConfig(orgId: string): Promise<SearchActionConfig> {
  if (USE_MOCK) return mockDelay({ ...mockSearchbox });
  return merGet<SearchActionConfig>(`${base(orgId)}/searchbox/config`);
}

export async function updateSearchboxConfig(
  orgId: string,
  body: Partial<SearchActionConfig>
): Promise<SearchActionConfig> {
  if (USE_MOCK) {
    mockSearchbox = { ...mockSearchbox, ...body, updatedAt: Date.now() };
    return mockDelay({ ...mockSearchbox });
  }
  return merPut<SearchActionConfig>(`${base(orgId)}/searchbox/config`, body);
}

export async function getSearchboxSchema(orgId: string): Promise<Record<string, unknown>> {
  if (USE_MOCK) {
    return mockDelay({
      "@context": "https://schema.org",
      "@type": "WebSite",
      url: "https://mercms.shop/",
      potentialAction: {
        "@type": "SearchAction",
        target: "https://mercms.shop/search?q={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    });
  }
  return merGet<Record<string, unknown>>(`${base(orgId)}/searchbox/schema`);
}

export async function validateSearchbox(orgId: string): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ valid: true, errors: [] });
  return merPost<Record<string, unknown>>(`${base(orgId)}/searchbox/validate`, {});
}

// ── Batch 14: branches & GBP ───────────────────────────────────────────────
export async function listBranches(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<BranchProfile>> {
  if (USE_MOCK) return mockDelay(mockPage(mockBranches, page, pageSize));
  return pageOf<BranchProfile>(`${base(orgId)}/branches`, { page, pageSize });
}

export async function getBranch(orgId: string, branchId: string): Promise<BranchProfile> {
  if (USE_MOCK) {
    return mockDelay(mockBranches.find(b => b.id === branchId) ?? mockBranches[0]);
  }
  return merGet<BranchProfile>(`${base(orgId)}/branches/${branchId}`);
}

export async function createBranch(
  orgId: string,
  body: Partial<BranchProfile> & { branchEntityId: string; name: string; path: string; regionCode: string }
): Promise<BranchProfile> {
  if (USE_MOCK) {
    const b: BranchProfile = {
      id: `br${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      address: { street: "", locality: "", country: "VN" },
      openingHours: [],
      sameAs: [],
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as BranchProfile;
    mockBranches = [b, ...mockBranches];
    return mockDelay(b);
  }
  return merPost<BranchProfile>(`${base(orgId)}/branches`, body);
}

export async function getBranchSchema(
  orgId: string,
  branchId: string
): Promise<Record<string, unknown>> {
  if (USE_MOCK) {
    return mockDelay({
      "@context": "https://schema.org",
      "@type": "ElectronicsStore",
      name: "MER Shop Quận 1",
      url: "https://mercms.shop/stores/mer-hcm-q1",
    });
  }
  return merGet<Record<string, unknown>>(`${base(orgId)}/branches/${branchId}/schema`);
}

export async function syncBranchGbp(
  orgId: string,
  branchId: string
): Promise<GbpSyncRecord> {
  if (USE_MOCK) {
    return mockDelay({
      id: "gb1",
      tenantId: "mock",
      branchId,
      provider: "mock-gbp-provider",
      remoteLocationId: "locations/mock-1",
      status: "synced",
      fieldMapping: [
        { local: "name", gbp: "title" },
        { local: "phone", gbp: "phoneNumbers.primaryPhone" },
      ],
      errors: [],
      profileHash: "f00d",
      lastSyncedAt: Date.now(),
    });
  }
  return merPost<GbpSyncRecord>(`${base(orgId)}/branches/${branchId}/gbp/sync`, {});
}

export async function getBranchGbp(orgId: string, branchId: string): Promise<GbpSyncRecord> {
  if (USE_MOCK) return syncBranchGbp(orgId, branchId);
  return merGet<GbpSyncRecord>(`${base(orgId)}/branches/${branchId}/gbp`);
}

export async function markGbpReviewHandled(
  orgId: string,
  branchId: string
): Promise<GbpSyncRecord> {
  if (USE_MOCK) {
    const r = await syncBranchGbp(orgId, branchId);
    return { ...r, reviewResponseHandledAt: Date.now() };
  }
  return merPost<GbpSyncRecord>(
    `${base(orgId)}/branches/${branchId}/gbp/review-response`,
    {}
  );
}

export async function getGbpConsistency(orgId: string): Promise<Record<string, unknown>> {
  if (USE_MOCK) {
    return mockDelay({ provider: "mock-gbp-provider", mockData: true, branches: [], mismatches: [] });
  }
  return merGet<Record<string, unknown>>(`${base(orgId)}/gbp/consistency`);
}

export async function exportGbp(orgId: string): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ provider: "mock-gbp-provider", locations: [] });
  return merGet<Record<string, unknown>>(`${base(orgId)}/gbp/export`);
}

// ── Batch 14: regions ──────────────────────────────────────────────────────
export async function listRegions(orgId: string): Promise<RegionPage[]> {
  if (USE_MOCK) return mockDelay(mockRegions);
  return listOf<RegionPage>(`${base(orgId)}/regions`);
}

export async function getRegion(orgId: string, regionCode: string): Promise<RegionPage> {
  if (USE_MOCK) {
    return mockDelay(mockRegions.find(r => r.regionCode === regionCode) ?? mockRegions[0]);
  }
  return merGet<RegionPage>(`${base(orgId)}/regions/${regionCode}`);
}

export async function createRegion(
  orgId: string,
  body: Partial<RegionPage> & { regionCode: string; name: string; path: string }
): Promise<RegionPage> {
  if (USE_MOCK) {
    const r: RegionPage = {
      id: `rg${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      locale: "vi-VN",
      title: body.name,
      description: "",
      sections: [],
      contentHash: "mock",
      branchIds: [],
      featuredPaths: [],
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as RegionPage;
    mockRegions = [r, ...mockRegions];
    return mockDelay(r);
  }
  return merPost<RegionPage>(`${base(orgId)}/regions`, body);
}

export async function selectRegion(
  orgId: string,
  body: { visitorId: string; regionCode: string }
): Promise<RegionSelection> {
  if (USE_MOCK) {
    return mockDelay({ tenantId: "mock", ...body, updatedAt: Date.now() });
  }
  return merPost<RegionSelection>(`${base(orgId)}/regions/selection`, body);
}

export async function getRegionSelection(
  orgId: string,
  visitorId: string
): Promise<RegionSelection> {
  if (USE_MOCK) {
    return mockDelay({ tenantId: "mock", visitorId, regionCode: "hcm", updatedAt: T0 });
  }
  return merGet<RegionSelection>(`${base(orgId)}/regions/selection/${visitorId}`);
}

// ── Batch 14: clusters & SERP ──────────────────────────────────────────────
export async function listClusters(orgId: string): Promise<TopicCluster[]> {
  if (USE_MOCK) return mockDelay(mockClusters);
  return listOf<TopicCluster>(`${base(orgId)}/clusters`);
}

export async function createCluster(
  orgId: string,
  body: { name: string; pillarPath: string; members: TopicClusterMember[] }
): Promise<TopicCluster> {
  if (USE_MOCK) {
    const c: TopicCluster = {
      id: `cl${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockClusters = [c, ...mockClusters];
    return mockDelay(c);
  }
  return merPost<TopicCluster>(`${base(orgId)}/clusters`, body);
}

export async function evaluateCluster(
  orgId: string,
  clusterId: string
): Promise<{ conflicts: ClusterConflict[] } | ClusterConflict[]> {
  if (USE_MOCK) return mockDelay({ conflicts: [] });
  return merGet<any>(`${base(orgId)}/clusters/${clusterId}/evaluate`);
}

export async function syncSerp(orgId: string, body: { domain: string }): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ synced: 4, domain: body.domain, mockData: true });
  return merPost<Record<string, unknown>>(`${base(orgId)}/search-console/serp/sync`, body);
}

export async function listSerpRecords(
  orgId: string,
  filter: { domain?: string; feature?: SerpFeature } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<SerpFeatureRecord>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        [
          {
            id: "sr1",
            tenantId: "mock",
            domain: "mercms.shop",
            date: "2026-12-07",
            page: "/dien-thoai",
            query: "mer shop",
            feature: "sitelinks" as SerpFeature,
            present: true,
            clicks: 96,
            impressions: 2100,
            position: 1.8,
          },
        ],
        page,
        pageSize
      )
    );
  }
  return pageOf<SerpFeatureRecord>(`${base(orgId)}/search-console/serp`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getSerpTrends(orgId: string, domain?: string): Promise<SerpTrends> {
  if (USE_MOCK) {
    return mockDelay({
      provider: "mock-serp-provider",
      mockData: true,
      series: [
        { feature: "sitelinks", date: "2026-12-07", pagesPresent: 6, clicks: 210, impressions: 5300 },
      ],
    });
  }
  return merGet<SerpTrends>(`${base(orgId)}/search-console/serp/trends`, {
    params: domain ? { domain } : {},
  });
}

export async function evaluateSerpAlerts(
  orgId: string,
  splitDate: string
): Promise<{ alerts: SerpFeatureAlert[] } | SerpFeatureAlert[]> {
  if (USE_MOCK) return mockDelay({ alerts: [] });
  return merPost<any>(`${base(orgId)}/search-console/serp/alerts/evaluate`, {
    splitDate,
  });
}
