import {
  MER_API_URL,
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// product-seo API surface (frontend Phase 5 — completes FE-06 together
// with Phase 1 catalog-inventory, Phase 4 product-pim and this
// phase's catalog).
//
// Mirrors the backend domain + service types 1:1
// (packages/backend-modules/src/groups/ecommerce/modules/product-seo).
// Two surfaces exist and the screens keep them visibly separate:
//
//  • Admin (ARCH-03 envelope, this org): publish/unpublish catalog
//    products onto a storefront, manage the SEO slug (a rename writes
//    a 301 redirect automatically), categories + tags, storefront
//    configs and the SEO audit report (score + issues).
//
//  • Public storefront (NO envelope — raw XML/JSON served to crawlers
//    and shoppers): product/category/tag pages with metadata, JSON-LD
//    and hreflang, the sitemap index + child sitemaps, robots.txt and
//    the Google Merchant feed. There are deliberately NO admin
//    endpoints for JSON-LD / sitemap / feed — the screens inspect the
//    real public responses by storefront slug, which is also the only
//    honest "status" for them.
//
// ─────────────────────────────────────────────────────────────────────────────

export type PublishedStatus = "draft" | "published";
export type Availability = "in_stock" | "out_of_stock" | "preorder" | "backorder";

export interface ProductImage {
  url: string;
  alt: string;
}

export interface LocalizedText {
  name?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface ProductRating {
  average: number;
  count: number;
}

export interface PublishedProduct {
  id: string;
  tenantId: string;
  catalogProductId: string;
  status: PublishedStatus;
  slug: string;
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  localized?: Record<string, LocalizedText>;
  images: ProductImage[];
  brand?: string;
  gtin?: string;
  mpn?: string;
  sku: string;
  price: { amount: number; currency: string };
  availability: Availability;
  categoryIds: string[];
  tagIds: string[];
  rating?: ProductRating;
  createdAt: number;
  updatedAt: number;
}

export type SeoIssueSeverity = "error" | "warning";

export interface SeoAuditIssue {
  code: string;
  severity: SeoIssueSeverity;
  entityType: string;
  entityId?: string;
  message: string;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
}

export interface SeoAuditReport {
  tenantId: string;
  score: number;
  issues: SeoAuditIssue[];
  checkedAt: number;
}

export interface SeoCategory {
  id: string;
  tenantId: string;
  parentId?: string;
  slug: string;
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CategoryTreeNode {
  category: SeoCategory;
  children: CategoryTreeNode[];
}

export interface SeoTag {
  id: string;
  tenantId: string;
  slug: string;
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TagOverview {
  tag: SeoTag;
  publishedProductCount: number;
  indexable: boolean;
}

export interface StorefrontConfig {
  tenantId: string;
  slug: string;
  name: string;
  baseUrl: string;
  publicApiUrl?: string;
  defaultLocale: string;
  locales: string[];
}

export interface PageMetadata {
  title: string;
  description?: string;
  canonicalUrl: string;
  robots: string;
  openGraph: {
    title: string;
    description?: string;
    url: string;
    type: string;
    images: string[];
  };
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface HreflangAlternate {
  locale: string;
  url: string;
}

export interface PublicProductPage {
  product: PublishedProduct;
  metadata: PageMetadata;
  jsonLd: Record<string, unknown>[];
  breadcrumbs: BreadcrumbItem[];
  hreflang: HreflangAlternate[];
}

/** Category/tag public pages: metadata + listings (loose — crawler surface). */
export interface PublicListingPage {
  metadata: PageMetadata;
  breadcrumbs?: BreadcrumbItem[];
  hreflang?: HreflangAlternate[];
  products?: PublishedProduct[];
  indexable?: boolean;
  [key: string]: unknown;
}

export interface PublicResponse {
  status: number;
  contentType: string;
  text: string;
}

export interface PublicPageResult<T> {
  status: number;
  page?: T;
  redirect?: { status: number; to: string };
  raw: string;
}

const adminBase = (orgId: string) => `/orgs/${orgId}/product-seo`;

export const productSeoOrgId = (): string => getDefaultOrgId();

const API_BASE = MER_API_URL;

async function pageOf<T>(
  dataPromise: Promise<any>,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await dataPromise;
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

const PUB1 = "ps111111-1111-4111-8111-111111111111";
const PUB2 = "ps222222-2222-4222-8222-222222222222";
const CAT1 = "pc111111-1111-4111-8111-111111111111";
const CAT2 = "pc222222-2222-4222-8222-222222222222";
const TAG1 = "pt111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── Admin: published products ──────────────────────────────────────────────
export async function listPublishedProducts(
  orgId: string,
  filter: { status?: PublishedStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PublishedProduct>> {
    return pageOf<PublishedProduct>(merGet<any>(`${adminBase(orgId)}/products`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function getPublishedProduct(
  orgId: string,
  productId: string
): Promise<PublishedProduct> {
    return merGet<PublishedProduct>(`${adminBase(orgId)}/products/${encodeURIComponent(productId)}`);
}

export interface PublishBody {
  catalogProductId: string;
  slug: string;
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  images?: ProductImage[];
  brand?: string;
  gtin?: string;
  mpn?: string;
  sku: string;
  price: { amount: number; currency: string };
  availability?: Availability;
  categoryIds?: string[];
  tagIds?: string[];
}

export async function publishProduct(
  orgId: string,
  body: PublishBody
): Promise<PublishedProduct> {
    return merPost<PublishedProduct>(`${adminBase(orgId)}/products/publish`, body);
}

export async function unpublishProduct(
  orgId: string,
  productId: string
): Promise<PublishedProduct> {
    return merPost<PublishedProduct>(
    `${adminBase(orgId)}/products/${encodeURIComponent(productId)}/unpublish`,
    {}
  );
}

export async function updateProductSlug(
  orgId: string,
  productId: string,
  slug: string
): Promise<PublishedProduct> {
    return merPut<PublishedProduct>(`${adminBase(orgId)}/products/${encodeURIComponent(productId)}/slug`, {
    slug,
  });
}

// ── Admin: SEO audit ───────────────────────────────────────────────────────
export async function getSeoAudit(orgId: string): Promise<SeoAuditReport> {
    return merGet<SeoAuditReport>(`${adminBase(orgId)}/audit`);
}

// ── Admin: categories ──────────────────────────────────────────────────────
export async function getCategoryTree(orgId: string): Promise<CategoryTreeNode[]> {
    const data: any = await merGet<any>(`${adminBase(orgId)}/categories`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export interface CategoryBody {
  slug: string;
  name: string;
  parentId?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export async function createCategory(
  orgId: string,
  body: CategoryBody
): Promise<SeoCategory> {
    return merPost<SeoCategory>(`${adminBase(orgId)}/categories`, body);
}

export async function updateCategory(
  orgId: string,
  categoryId: string,
  body: Partial<CategoryBody>
): Promise<SeoCategory> {
    return merPatch<SeoCategory>(`${adminBase(orgId)}/categories/${encodeURIComponent(categoryId)}`, body);
}

export async function deleteCategory(orgId: string, categoryId: string): Promise<void> {
    await merDelete(`${adminBase(orgId)}/categories/${encodeURIComponent(categoryId)}`);
}

// ── Admin: tags ────────────────────────────────────────────────────────────
export async function listTags(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SeoTag>> {
  // Backend returns tag overviews ({ tag, publishedProductCount,
  // indexable }); the list screen works with the tag records.
  const data: any = await merGet<any>(`${adminBase(orgId)}/tags`, {
    params: { page, pageSize },
  });
  const overviews: TagOverview[] = Array.isArray(data) ? data : (data?.items ?? []);
  const tags = overviews.map(entry => entry.tag ?? (entry as unknown as SeoTag));
  const start = (page - 1) * pageSize;
  return {
    items: tags.slice(start, start + pageSize),
    total: tags.length,
    page,
    pageSize,
    totalPages: tags.length > 0 ? Math.ceil(tags.length / pageSize) : 0,
  };
}

export async function getTagOverview(orgId: string, tagId: string): Promise<TagOverview> {
    return merGet<TagOverview>(`${adminBase(orgId)}/tags/${encodeURIComponent(tagId)}`);
}

export interface TagBody {
  slug: string;
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export async function createTag(orgId: string, body: TagBody): Promise<SeoTag> {
    return merPost<SeoTag>(`${adminBase(orgId)}/tags`, body);
}

export async function updateTag(
  orgId: string,
  tagId: string,
  body: Partial<TagBody>
): Promise<SeoTag> {
    return merPatch<SeoTag>(`${adminBase(orgId)}/tags/${encodeURIComponent(tagId)}`, body);
}

export async function deleteTag(orgId: string, tagId: string): Promise<void> {
    await merDelete(`${adminBase(orgId)}/tags/${encodeURIComponent(tagId)}`);
}

// ── Admin: storefronts ─────────────────────────────────────────────────────
export async function listStorefronts(orgId: string): Promise<StorefrontConfig[]> {
    const data: any = await merGet<any>(`${adminBase(orgId)}/storefronts`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getStorefront(
  orgId: string,
  slug: string
): Promise<StorefrontConfig> {
    return merGet<StorefrontConfig>(`${adminBase(orgId)}/storefronts/${encodeURIComponent(slug)}`);
}

export interface StorefrontBody {
  slug: string;
  name: string;
  baseUrl: string;
  publicApiUrl?: string;
  defaultLocale: string;
  locales: string[];
}

export async function createStorefront(
  orgId: string,
  body: StorefrontBody
): Promise<StorefrontConfig> {
    return merPost<StorefrontConfig>(`${adminBase(orgId)}/storefronts`, body);
}

// ── Public storefront surface (raw fetch — no ARCH-03 envelope) ──────────
async function publicFetch(path: string): Promise<PublicResponse> {
  const res = await fetch(`${API_BASE}${path}`);
  return {
    status: res.status,
    contentType: res.headers.get("content-type") ?? "",
    text: await res.text(),
  };
}

async function publicPage<T>(path: string): Promise<PublicPageResult<T>> {
  const res = await publicFetch(path);
  let parsed: any = undefined;
  try {
    parsed = JSON.parse(res.text);
  } catch {
    parsed = undefined;
  }
  if (parsed?.redirect) {
    return { status: res.status, redirect: parsed.redirect, raw: res.text };
  }
  return { status: res.status, page: parsed?.data as T, raw: res.text };
}

export async function fetchPublicProductPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicProductPage>> {
    return publicPage<PublicProductPage>(
    `/public/${encodeURIComponent(storefront)}/products/${encodeURIComponent(slug)}`
  );
}

export async function fetchPublicCategoryPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicListingPage>> {
    return publicPage<PublicListingPage>(
    `/public/${encodeURIComponent(storefront)}/categories/${encodeURIComponent(slug)}`
  );
}

export async function fetchPublicTagPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicListingPage>> {
    return publicPage<PublicListingPage>(
    `/public/${encodeURIComponent(storefront)}/tags/${encodeURIComponent(slug)}`
  );
}

export async function fetchSitemapIndex(storefront: string): Promise<PublicResponse> {
    return publicFetch(`/public/${encodeURIComponent(storefront)}/sitemap.xml`);
}

export async function fetchSitemapFile(
  storefront: string,
  fileName: string
): Promise<PublicResponse> {
    return publicFetch(`/public/${encodeURIComponent(storefront)}/sitemaps/${encodeURIComponent(fileName)}`);
}

export async function fetchRobots(storefront: string): Promise<PublicResponse> {
    return publicFetch(`/public/${encodeURIComponent(storefront)}/robots.txt`);
}

export async function fetchMerchantFeed(storefront: string): Promise<PublicResponse> {
    return publicFetch(`/public/${encodeURIComponent(storefront)}/feeds/google-merchant.xml`);
}

// ── Admin: brand landing pages (SEO-12, Batch 14) ─────────────────────────
// Mirrors domain/landing.ts BrandLanding + the admin controller:
// POST /orgs/:orgId/product-seo/brands (upsert — returns the landing
// plus cannibalization/empty-brand warnings), GET .../brands (list).
export type LandingStatus = "draft" | "published";

export interface BrandLanding {
  id: string;
  tenantId: string;
  brand: string;
  slug: string;
  logoUrl?: string;
  intro: string;
  seoTitle?: string;
  seoDescription?: string;
  featuredProductIds: string[];
  status: LandingStatus;
  createdAt: number;
  updatedAt: number;
}

export interface BrandLandingBody {
  brand: string;
  slug?: string;
  logoUrl?: string;
  intro: string;
  seoTitle?: string;
  seoDescription?: string;
  featuredProductIds?: string[];
  status?: LandingStatus;
}

export interface BrandUpsertResult {
  landing: BrandLanding;
  warnings: string[];
}

const BRAND1 = "pb111111-1111-4111-8111-111111111111";

export async function listBrandLandings(orgId: string): Promise<BrandLanding[]> {
    const data: any = await merGet<any>(`${adminBase(orgId)}/brands`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function upsertBrandLanding(
  orgId: string,
  body: BrandLandingBody
): Promise<BrandUpsertResult> {
    return merPost<BrandUpsertResult>(`${adminBase(orgId)}/brands`, body);
}

// ── Admin: trade-in landing config (SEO-13, Batch 14) ────────────────────
// PUT/GET /orgs/:orgId/product-seo/trade-in/config — a single config
// per tenant; GET answers 404 until the page is configured, which the
// screen renders as an honest "not configured yet" state.
export interface TradeInPriceRow {
  modelLine: string;
  referencePrice: number;
  currency: string;
}

export interface TradeInLandingConfig {
  tenantId: string;
  title: string;
  description: string;
  intro: string;
  ctaPath: string;
  usedCategoryPath?: string;
  priceRows: TradeInPriceRow[];
  status: LandingStatus;
  updatedAt: number;
}

export interface TradeInConfigBody {
  title: string;
  description: string;
  intro: string;
  ctaPath?: string;
  usedCategoryPath?: string;
  priceRows?: TradeInPriceRow[];
  status?: LandingStatus;
}

/** Condition-grade buy factors published by the trade-in module. */
export const TRADE_IN_GRADE_FACTORS: Record<string, number> = {
  A: 0.85,
  B: 0.7,
  C: 0.5,
  D: 0.3,
};

export async function getTradeInConfig(
  orgId: string
): Promise<TradeInLandingConfig | null> {
    try {
    return await merGet<TradeInLandingConfig>(`${adminBase(orgId)}/trade-in/config`);
  } catch (e) {
    if ((e as any)?.status === 404 || (e as any)?.code === "NOT_FOUND") return null;
    throw e;
  }
}

export async function upsertTradeInConfig(
  orgId: string,
  body: TradeInConfigBody
): Promise<TradeInLandingConfig> {
    return merPut<TradeInLandingConfig>(`${adminBase(orgId)}/trade-in/config`, body);
}

// ── Public: brand + trade-in landing pages (Batch 14) ────────────────────
export interface PublicBrandPage {
  landing: BrandLanding;
  products: PublishedProduct[];
  featuredProducts: PublishedProduct[];
  relatedCategories: SeoCategory[];
  metadata: PageMetadata;
  jsonLd: Record<string, unknown>[];
  breadcrumbs: BreadcrumbItem[];
  hreflang: HreflangAlternate[];
}

export interface TradeInPriceTableRow {
  modelLine: string;
  currency: string;
  /** Formatted by the backend (formatPrice). */
  referencePrice: string;
  byGrade: Record<string, string>;
}

export interface PublicTradeInPage {
  config: TradeInLandingConfig;
  priceTable: TradeInPriceTableRow[];
  cta: { path: string; url: string };
  usedCategoryUrl?: string;
  metadata: PageMetadata;
  jsonLd: Record<string, unknown>[];
  breadcrumbs: BreadcrumbItem[];
  hreflang: HreflangAlternate[];
}

export async function fetchPublicBrandPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicBrandPage>> {
    return publicPage<PublicBrandPage>(
    `/public/${encodeURIComponent(storefront)}/brands/${encodeURIComponent(slug)}`
  );
}

export async function fetchPublicTradeInPage(
  storefront: string
): Promise<PublicPageResult<PublicTradeInPage>> {
    return publicPage<PublicTradeInPage>(`/public/${encodeURIComponent(storefront)}/trade-in`);
}
