import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK);
// the mock public responses are fixtures shaped like the real ones.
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

const API_BASE =
  process.env.NEXT_PUBLIC_MER_API_URL || "http://localhost:3001/api/v1";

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
const PUB1 = "ps111111-1111-4111-8111-111111111111";
const PUB2 = "ps222222-2222-4222-8222-222222222222";
const CAT1 = "pc111111-1111-4111-8111-111111111111";
const CAT2 = "pc222222-2222-4222-8222-222222222222";
const TAG1 = "pt111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockPublished: PublishedProduct[] = [
  {
    id: PUB1,
    tenantId: "mock",
    catalogProductId: "cp111111-1111-4111-8111-111111111111",
    status: "published",
    slug: "dien-thoai-xiaomi-14",
    name: "Điện thoại Xiaomi 14",
    description: "Flagship Xiaomi 14 — chip Snapdragon 8 Gen 3, camera Leica.",
    seoTitle: "Điện thoại Xiaomi 14 chính hãng, trả góp 0% | MER Store",
    seoDescription: "Mua điện thoại Xiaomi 14 chính hãng, bảo hành 12 tháng.",
    images: [{ url: "https://store.mer.vn/images/xiaomi-14.jpg", alt: "Xiaomi 14" }],
    brand: "Xiaomi",
    gtin: "6941812765203",
    sku: "DT-XIAOMI-14",
    price: { amount: 19990000, currency: "VND" },
    availability: "in_stock",
    categoryIds: [CAT2],
    tagIds: [TAG1],
    rating: { average: 4.8, count: 132 },
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: PUB2,
    tenantId: "mock",
    catalogProductId: "cp222222-2222-4222-8222-222222222222",
    status: "draft",
    slug: "pc-gaming-lap-rap",
    name: "PC gaming lắp ráp theo cấu hình",
    images: [],
    sku: "PC-BUILD-GAMING",
    price: { amount: 18500000, currency: "VND" },
    availability: "preorder",
    categoryIds: [CAT1],
    tagIds: [],
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockCategories: SeoCategory[] = [
  {
    id: CAT1,
    tenantId: "mock",
    slug: "may-tinh",
    name: "Máy tính",
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: CAT2,
    tenantId: "mock",
    parentId: CAT1,
    slug: "dien-thoai",
    name: "Điện thoại",
    description: "Điện thoại chính hãng các hãng.",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockTags: SeoTag[] = [
  {
    id: TAG1,
    tenantId: "mock",
    slug: "ban-chay",
    name: "Bán chạy",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockStorefronts: StorefrontConfig[] = [
  {
    tenantId: "mock",
    slug: "cua-hang-chinh",
    name: "MER Store — cửa hàng chính",
    baseUrl: "https://store.mer.vn",
    defaultLocale: "vi",
    locales: ["vi", "en"],
  },
];

const mockAudit: SeoAuditReport = {
  tenantId: "mock",
  score: 86,
  issues: [
    {
      code: "MISSING_IMAGE_ALT",
      severity: "warning",
      entityType: "product",
      entityId: PUB2,
      message: "Sản phẩm PC gaming lắp ráp chưa có ảnh/alt text",
    },
    {
      code: "MISSING_SEO_TITLE",
      severity: "warning",
      entityType: "product",
      entityId: PUB2,
      message: "Sản phẩm PC gaming lắp ráp chưa có SEO title riêng",
    },
  ],
  checkedAt: T0,
};

const MOCK_SITEMAP_INDEX = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>https://store.mer.vn/sitemaps/sitemap-products-1.xml</loc></sitemap>
  <sitemap><loc>https://store.mer.vn/sitemaps/sitemap-categories-1.xml</loc></sitemap>
</sitemapindex>`;

const MOCK_ROBOTS = `User-agent: *
Allow: /
Sitemap: https://store.mer.vn/sitemap.xml`;

const MOCK_FEED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>MER Store</title><link>https://store.mer.vn</link>
<item><g:id>DT-XIAOMI-14</g:id><title>Điện thoại Xiaomi 14</title><g:price>19990000 VND</g:price></item>
</channel></rss>`;

// ── Admin: published products ──────────────────────────────────────────────
export async function listPublishedProducts(
  orgId: string,
  filter: { status?: PublishedStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PublishedProduct>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockPublished.filter(p => !filter.status || p.status === filter.status),
        page,
        pageSize
      )
    );
  }
  return pageOf<PublishedProduct>(`${adminBase(orgId)}/products`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getPublishedProduct(
  orgId: string,
  productId: string
): Promise<PublishedProduct> {
  if (USE_MOCK) {
    return mockDelay(mockPublished.find(p => p.id === productId) as PublishedProduct);
  }
  return merGet<PublishedProduct>(`${adminBase(orgId)}/products/${productId}`);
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
  if (USE_MOCK) {
    const product: PublishedProduct = {
      id: `ps000000-0000-4000-8000-${String(mockPublished.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "published",
      images: body.images ?? [],
      availability: body.availability ?? "in_stock",
      categoryIds: body.categoryIds ?? [],
      tagIds: body.tagIds ?? [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPublished = [...mockPublished, product];
    return mockDelay(product);
  }
  return merPost<PublishedProduct>(`${adminBase(orgId)}/products/publish`, body);
}

export async function unpublishProduct(
  orgId: string,
  productId: string
): Promise<PublishedProduct> {
  if (USE_MOCK) {
    mockPublished = mockPublished.map(p =>
      p.id === productId ? { ...p, status: "draft" as const, updatedAt: Date.now() } : p
    );
    return mockDelay(mockPublished.find(p => p.id === productId) as PublishedProduct);
  }
  return merPost<PublishedProduct>(
    `${adminBase(orgId)}/products/${productId}/unpublish`,
    {}
  );
}

export async function updateProductSlug(
  orgId: string,
  productId: string,
  slug: string
): Promise<PublishedProduct> {
  if (USE_MOCK) {
    mockPublished = mockPublished.map(p =>
      p.id === productId ? { ...p, slug, updatedAt: Date.now() } : p
    );
    return mockDelay(mockPublished.find(p => p.id === productId) as PublishedProduct);
  }
  return merPut<PublishedProduct>(`${adminBase(orgId)}/products/${productId}/slug`, {
    slug,
  });
}

// ── Admin: SEO audit ───────────────────────────────────────────────────────
export async function getSeoAudit(orgId: string): Promise<SeoAuditReport> {
  if (USE_MOCK) return mockDelay({ ...mockAudit });
  return merGet<SeoAuditReport>(`${adminBase(orgId)}/audit`);
}

// ── Admin: categories ──────────────────────────────────────────────────────
export async function getCategoryTree(orgId: string): Promise<CategoryTreeNode[]> {
  if (USE_MOCK) {
    const build = (parentId?: string): CategoryTreeNode[] =>
      mockCategories
        .filter(c => c.parentId === parentId)
        .map(category => ({ category, children: build(category.id) }));
    return mockDelay(build(undefined));
  }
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
  if (USE_MOCK) {
    const category: SeoCategory = {
      id: `pc000000-0000-4000-8000-${String(mockCategories.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCategories = [...mockCategories, category];
    return mockDelay(category);
  }
  return merPost<SeoCategory>(`${adminBase(orgId)}/categories`, body);
}

export async function updateCategory(
  orgId: string,
  categoryId: string,
  body: Partial<CategoryBody>
): Promise<SeoCategory> {
  if (USE_MOCK) {
    mockCategories = mockCategories.map(c =>
      c.id === categoryId ? { ...c, ...body, updatedAt: Date.now() } : c
    );
    return mockDelay(mockCategories.find(c => c.id === categoryId) as SeoCategory);
  }
  return merPatch<SeoCategory>(`${adminBase(orgId)}/categories/${categoryId}`, body);
}

export async function deleteCategory(orgId: string, categoryId: string): Promise<void> {
  if (USE_MOCK) {
    mockCategories = mockCategories.filter(c => c.id !== categoryId);
    return mockDelay(undefined);
  }
  await merDelete(`${adminBase(orgId)}/categories/${categoryId}`);
}

// ── Admin: tags ────────────────────────────────────────────────────────────
export async function listTags(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SeoTag>> {
  if (USE_MOCK) return mockDelay(mockPage(mockTags, page, pageSize));
  return pageOf<SeoTag>(`${adminBase(orgId)}/tags`, { page, pageSize });
}

export async function getTagOverview(orgId: string, tagId: string): Promise<TagOverview> {
  if (USE_MOCK) {
    const tag = mockTags.find(t => t.id === tagId) as SeoTag;
    const count = mockPublished.filter(
      p => p.status === "published" && p.tagIds.includes(tagId)
    ).length;
    return mockDelay({ tag, publishedProductCount: count, indexable: count >= 3 });
  }
  return merGet<TagOverview>(`${adminBase(orgId)}/tags/${tagId}`);
}

export interface TagBody {
  slug: string;
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export async function createTag(orgId: string, body: TagBody): Promise<SeoTag> {
  if (USE_MOCK) {
    const tag: SeoTag = {
      id: `pt000000-0000-4000-8000-${String(mockTags.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockTags = [...mockTags, tag];
    return mockDelay(tag);
  }
  return merPost<SeoTag>(`${adminBase(orgId)}/tags`, body);
}

export async function updateTag(
  orgId: string,
  tagId: string,
  body: Partial<TagBody>
): Promise<SeoTag> {
  if (USE_MOCK) {
    mockTags = mockTags.map(t =>
      t.id === tagId ? { ...t, ...body, updatedAt: Date.now() } : t
    );
    return mockDelay(mockTags.find(t => t.id === tagId) as SeoTag);
  }
  return merPatch<SeoTag>(`${adminBase(orgId)}/tags/${tagId}`, body);
}

export async function deleteTag(orgId: string, tagId: string): Promise<void> {
  if (USE_MOCK) {
    mockTags = mockTags.filter(t => t.id !== tagId);
    return mockDelay(undefined);
  }
  await merDelete(`${adminBase(orgId)}/tags/${tagId}`);
}

// ── Admin: storefronts ─────────────────────────────────────────────────────
export async function listStorefronts(orgId: string): Promise<StorefrontConfig[]> {
  if (USE_MOCK) return mockDelay([...mockStorefronts]);
  const data: any = await merGet<any>(`${adminBase(orgId)}/storefronts`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getStorefront(
  orgId: string,
  slug: string
): Promise<StorefrontConfig> {
  if (USE_MOCK) {
    return mockDelay(mockStorefronts.find(s => s.slug === slug) as StorefrontConfig);
  }
  return merGet<StorefrontConfig>(`${adminBase(orgId)}/storefronts/${slug}`);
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
  if (USE_MOCK) {
    const storefront: StorefrontConfig = { tenantId: "mock", ...body };
    mockStorefronts = [...mockStorefronts, storefront];
    return mockDelay(storefront);
  }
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

function mockPublicProductPage(slug: string): PublicPageResult<PublicProductPage> {
  const product = mockPublished.find(p => p.slug === slug);
  if (!product) return { status: 404, raw: "Not Found" };
  const url = `https://store.mer.vn/products/${product.slug}`;
  return {
    status: 200,
    page: {
      product,
      metadata: {
        title: product.seoTitle ?? product.name,
        description: product.seoDescription,
        canonicalUrl: url,
        robots: "index,follow",
        openGraph: {
          title: product.seoTitle ?? product.name,
          description: product.seoDescription,
          url,
          type: "product",
          images: product.images.map(i => i.url),
        },
      },
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          sku: product.sku,
          offers: {
            "@type": "Offer",
            price: product.price.amount,
            priceCurrency: product.price.currency,
            availability: "https://schema.org/InStock",
          },
        },
      ],
      breadcrumbs: [
        { name: "Trang chủ", url: "https://store.mer.vn/" },
        { name: product.name, url },
      ],
      hreflang: [
        { locale: "vi", url },
        { locale: "en", url: `https://store.mer.vn/en/products/${product.slug}` },
      ],
    },
    raw: "",
  };
}

export async function fetchPublicProductPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicProductPage>> {
  if (USE_MOCK) return mockDelay(mockPublicProductPage(slug));
  return publicPage<PublicProductPage>(
    `/public/${storefront}/products/${encodeURIComponent(slug)}`
  );
}

export async function fetchPublicCategoryPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicListingPage>> {
  if (USE_MOCK) {
    return mockDelay({
      status: 200,
      page: {
        metadata: {
          title: "Điện thoại chính hãng | MER Store",
          canonicalUrl: `https://store.mer.vn/categories/${slug}`,
          robots: "index,follow",
          openGraph: {
            title: "Điện thoại",
            url: `https://store.mer.vn/categories/${slug}`,
            type: "website",
            images: [],
          },
        },
        products: mockPublished.filter(p => p.status === "published"),
      },
      raw: "",
    });
  }
  return publicPage<PublicListingPage>(
    `/public/${storefront}/categories/${encodeURIComponent(slug)}`
  );
}

export async function fetchPublicTagPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicListingPage>> {
  if (USE_MOCK) {
    return mockDelay({
      status: 200,
      page: {
        metadata: {
          title: "Bán chạy | MER Store",
          canonicalUrl: `https://store.mer.vn/tags/${slug}`,
          robots: "noindex,follow",
          openGraph: {
            title: "Bán chạy",
            url: `https://store.mer.vn/tags/${slug}`,
            type: "website",
            images: [],
          },
        },
        products: [],
        indexable: false,
      },
      raw: "",
    });
  }
  return publicPage<PublicListingPage>(
    `/public/${storefront}/tags/${encodeURIComponent(slug)}`
  );
}

export async function fetchSitemapIndex(storefront: string): Promise<PublicResponse> {
  if (USE_MOCK) {
    return mockDelay({ status: 200, contentType: "application/xml", text: MOCK_SITEMAP_INDEX });
  }
  return publicFetch(`/public/${storefront}/sitemap.xml`);
}

export async function fetchSitemapFile(
  storefront: string,
  fileName: string
): Promise<PublicResponse> {
  if (USE_MOCK) {
    return mockDelay({
      status: 200,
      contentType: "application/xml",
      text: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://store.mer.vn/products/dien-thoai-xiaomi-14</loc></url>\n</urlset>`,
    });
  }
  return publicFetch(`/public/${storefront}/sitemaps/${encodeURIComponent(fileName)}`);
}

export async function fetchRobots(storefront: string): Promise<PublicResponse> {
  if (USE_MOCK) {
    return mockDelay({ status: 200, contentType: "text/plain", text: MOCK_ROBOTS });
  }
  return publicFetch(`/public/${storefront}/robots.txt`);
}

export async function fetchMerchantFeed(storefront: string): Promise<PublicResponse> {
  if (USE_MOCK) {
    return mockDelay({ status: 200, contentType: "application/xml", text: MOCK_FEED });
  }
  return publicFetch(`/public/${storefront}/feeds/google-merchant.xml`);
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

let mockBrands: BrandLanding[] = [
  {
    id: BRAND1,
    tenantId: "mock",
    brand: "Xiaomi",
    slug: "xiaomi",
    intro:
      "Xiaomi chính hãng tại MER Store — điện thoại, phụ kiện và hệ sinh thái nhà thông minh, bảo hành 12 tháng tại trung tâm uỷ quyền.",
    seoTitle: "Xiaomi chính hãng | MER Store",
    featuredProductIds: [PUB1],
    status: "published",
    createdAt: T0,
    updatedAt: T0,
  },
];

export async function listBrandLandings(orgId: string): Promise<BrandLanding[]> {
  if (USE_MOCK) return mockDelay([...mockBrands]);
  const data: any = await merGet<any>(`${adminBase(orgId)}/brands`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function upsertBrandLanding(
  orgId: string,
  body: BrandLandingBody
): Promise<BrandUpsertResult> {
  if (USE_MOCK) {
    const slug =
      body.slug ||
      body.brand
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    const existing = mockBrands.find(b => b.slug === slug);
    const landing: BrandLanding = {
      id: existing?.id ?? `pb000000-0000-4000-8000-${String(mockBrands.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      brand: body.brand,
      slug,
      logoUrl: body.logoUrl,
      intro: body.intro,
      seoTitle: body.seoTitle,
      seoDescription: body.seoDescription,
      featuredProductIds: body.featuredProductIds ?? [],
      status: body.status ?? "draft",
      createdAt: existing?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    };
    mockBrands = existing
      ? mockBrands.map(b => (b.slug === slug ? landing : b))
      : [...mockBrands, landing];
    const warnings = mockPublished.some(
      p => p.status === "published" && p.brand === body.brand
    )
      ? []
      : [`Chưa có sản phẩm đã xuất bản nào mang thương hiệu "${body.brand}".`];
    return mockDelay({ landing, warnings });
  }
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

let mockTradeIn: TradeInLandingConfig | null = {
  tenantId: "mock",
  title: "Thu cũ đổi mới — lên đời điện thoại, trợ giá cao",
  description:
    "Thu mua điện thoại cũ mọi tình trạng, trợ giá khi lên đời máy mới tại MER Store.",
  intro:
    "Mang máy cũ tới bất kỳ cửa hàng MER Store nào để được định giá tại chỗ theo tình trạng thực tế (hạng A–D). Giá thu tham khảo theo bảng dưới đây; giá cuối cùng xác nhận sau khi kiểm tra máy.",
  ctaPath: "/trade-in",
  usedCategoryPath: "/categories/dien-thoai-cu",
  priceRows: [
    { modelLine: "iPhone 15", referencePrice: 16990000, currency: "VND" },
    { modelLine: "Samsung Galaxy S24", referencePrice: 15490000, currency: "VND" },
  ],
  status: "published",
  updatedAt: T0,
};

export async function getTradeInConfig(
  orgId: string
): Promise<TradeInLandingConfig | null> {
  if (USE_MOCK) return mockDelay(mockTradeIn ? { ...mockTradeIn } : null);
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
  if (USE_MOCK) {
    mockTradeIn = {
      tenantId: "mock",
      title: body.title,
      description: body.description,
      intro: body.intro,
      ctaPath: body.ctaPath ?? "/trade-in",
      usedCategoryPath: body.usedCategoryPath,
      priceRows: body.priceRows ?? [],
      status: body.status ?? "draft",
      updatedAt: Date.now(),
    };
    return mockDelay({ ...mockTradeIn });
  }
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

function mockPublicBrandPage(slug: string): PublicPageResult<PublicBrandPage> {
  const landing = mockBrands.find(b => b.slug === slug && b.status === "published");
  if (!landing) return { status: 404, raw: "Not Found" };
  const url = `https://store.mer.vn/brands/${landing.slug}`;
  const products = mockPublished.filter(
    p => p.status === "published" && p.brand === landing.brand
  );
  return {
    status: 200,
    page: {
      landing,
      products,
      featuredProducts: products.filter(p => landing.featuredProductIds.includes(p.id)),
      relatedCategories: mockCategories.filter(c =>
        products.some(p => p.categoryIds.includes(c.id))
      ),
      metadata: {
        title: landing.seoTitle ?? `${landing.brand} chính hãng | MER Store`,
        description: landing.seoDescription ?? landing.intro,
        canonicalUrl: url,
        robots: "index,follow",
        openGraph: {
          title: landing.seoTitle ?? landing.brand,
          description: landing.seoDescription,
          url,
          type: "website",
          images: landing.logoUrl ? [landing.logoUrl] : [],
        },
      },
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Brand",
          name: landing.brand,
          url,
        },
      ],
      breadcrumbs: [
        { name: "Trang chủ", url: "https://store.mer.vn/" },
        { name: landing.brand, url },
      ],
      hreflang: [{ locale: "vi", url }],
    },
    raw: "",
  };
}

export async function fetchPublicBrandPage(
  storefront: string,
  slug: string
): Promise<PublicPageResult<PublicBrandPage>> {
  if (USE_MOCK) return mockDelay(mockPublicBrandPage(slug));
  return publicPage<PublicBrandPage>(
    `/public/${storefront}/brands/${encodeURIComponent(slug)}`
  );
}

function mockPublicTradeInPage(): PublicPageResult<PublicTradeInPage> {
  if (!mockTradeIn || mockTradeIn.status !== "published") {
    return { status: 404, raw: "Not Found" };
  }
  const cfg = mockTradeIn;
  const url = "https://store.mer.vn/trade-in";
  const fmt = (amount: number, currency: string) =>
    currency === "VND" ? `${amount.toLocaleString("vi-VN")} ₫` : `${amount} ${currency}`;
  return {
    status: 200,
    page: {
      config: cfg,
      priceTable: cfg.priceRows.map(row => ({
        modelLine: row.modelLine,
        currency: row.currency,
        referencePrice: fmt(row.referencePrice, row.currency),
        byGrade: Object.fromEntries(
          Object.entries(TRADE_IN_GRADE_FACTORS).map(([grade, factor]) => [
            grade,
            fmt(Math.round(row.referencePrice * factor), row.currency),
          ])
        ),
      })),
      cta: { path: cfg.ctaPath, url: `https://store.mer.vn${cfg.ctaPath}` },
      usedCategoryUrl: cfg.usedCategoryPath
        ? `https://store.mer.vn${cfg.usedCategoryPath}`
        : undefined,
      metadata: {
        title: cfg.title,
        description: cfg.description,
        canonicalUrl: url,
        robots: "index,follow",
        openGraph: {
          title: cfg.title,
          description: cfg.description,
          url,
          type: "website",
          images: [],
        },
      },
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Service",
          name: cfg.title,
          url,
          serviceType: "Trade-in",
        },
      ],
      breadcrumbs: [
        { name: "Trang chủ", url: "https://store.mer.vn/" },
        { name: cfg.title, url },
      ],
      hreflang: [{ locale: "vi", url }],
    },
    raw: "",
  };
}

export async function fetchPublicTradeInPage(
  storefront: string
): Promise<PublicPageResult<PublicTradeInPage>> {
  if (USE_MOCK) return mockDelay(mockPublicTradeInPage());
  return publicPage<PublicTradeInPage>(`/public/${storefront}/trade-in`);
}
