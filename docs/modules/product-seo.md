# modules-product-seo

Product SEO · *Ghi chú tiếng Việt: SEO sản phẩm, danh mục và tags theo chuẩn Google.*

The public storefront SEO pipeline for MER: published product profiles,
category/tag landing pages, a Vietnamese slug engine with 301 redirects,
metadata + JSON-LD generation, sitemaps, the Google Merchant Center
feed, hreflang alternates and a tenant SEO audit — the "Rich Results
Pipeline": from one product record to an indexable page, structured
data, feed entry and sitemap entry that stay in sync. The rule set is
documented in `docs/standards/seo-google-standard.md`.

## Structure

- `domain/published-product.ts` — public product profile + store (SEO-01).
- `domain/category.ts` — category tree, breadcrumb, subtree ids (SEO-02).
- `domain/tag.ts` — tags + index policy `MIN_PRODUCTS_FOR_INDEX = 3` (SEO-03).
- `domain/slug.ts` — Vietnamese slugify, per-tenant uniqueness, 301
  redirect registry with chain flattening and loop rejection (SEO-04).
- `domain/metadata.ts` — title/description templates per page type and
  the robots matrix; server-side counterpart of the ARCH-10 builder in
  `packages/ui/src/seo.ts` (SEO-05).
- `domain/json-ld.ts` — Product/BreadcrumbList/ItemList/Organization/
  WebSite builders + required-field validator (SEO-06).
- `domain/sitemap.ts` — sitemap index + per-type files, 50k URL split,
  image extension, robots.txt (SEO-07).
- `domain/merchant-feed.ts` — Google Merchant RSS feed + per-item
  validation/reporting (SEO-08).
- `domain/hreflang.ts` — locale alternates + x-default (SEO-09).
- `domain/audit.ts` — `runSeoAudit` scoring and the Search Console
  metrics model + summary (SEO-10).
- `application/product-seo.service.ts` — storefront registry (one
  storefront = one tenant + base URL) and every use case.
- `presentation/http/public-seo.controller.ts` — public, unauthenticated
  storefront routes (the SessionGuard exempts this controller, like
  HealthController); `presentation/http/admin-seo.controller.ts` —
  permission-guarded admin routes (`product-seo.read` / `.manage`).

## Public routes

- `GET /api/v1/public/:storefront/products/:slug` — page payload
  (product, metadata, JSON-LD, breadcrumbs, hreflang) or a 301 redirect
  payload for a renamed slug.
- `GET /api/v1/public/:storefront/categories/:slug`
- `GET /api/v1/public/:storefront/tags/:slug`
- `GET /api/v1/public/:storefront/sitemap.xml` and
  `GET /api/v1/public/:storefront/sitemaps/:fileName` (child files are
  named `sitemap-products.xml`, `sitemap-products-2.xml`, ...; the
  `sitemap-:type.xml` shape is served under `sitemaps/` because the
  router does not support parameters inside a path segment).
- `GET /api/v1/public/:storefront/robots.txt`
- `GET /api/v1/public/:storefront/feeds/google-merchant.xml`

## Notion mapping (SEO-01..SEO-10)

- **SEO-01 — Published product profile:** tenant + storefront scoped,
  draft/published, slug, SEO fields (+ optional per-locale overrides),
  images with alt, brand, gtin/mpn, sku, price, availability, rating.
- **SEO-02 — Categories:** parent/child tree, breadcrumb builder,
  ItemList JSON-LD for category pages (subtree listings).
- **SEO-03 — Tags:** many-to-many via `tagIds`; tag pages index only at
  ≥ 3 published products, otherwise `noindex,follow`.
- **SEO-04 — Slug engine:** full Vietnamese diacritic stripping,
  per-tenant uniqueness with `-2`, `-3` suffixes; renames register a
  flattened 301 (resolution is always one hop, loops rejected).
- **SEO-05 — Metadata:** templates with `{name} {brand} {price}
  {category} {storefront}` vars, absolute canonical from the storefront
  base URL, robots matrix (published → index, thin tag → noindex,follow,
  draft → noindex,nofollow).
- **SEO-06 — JSON-LD:** Product + Offer (price, currency, schema.org
  availability, condition, brand, gtin/mpn, aggregateRating),
  BreadcrumbList, ItemList, Organization, WebSite + SearchAction;
  `validateProductJsonLd` mirrors Google's required Product fields.
- **SEO-07 — Sitemap & robots:** index + products/categories/tags/pages
  files, split at `SITEMAP_MAX_URLS = 50000`, `lastmod` from the entity,
  image extension with alt as title; robots.txt blocks `/api/` and
  internal pages and ends with the Sitemap line.
- **SEO-08 — Merchant feed:** RSS 2.0 + `g:` namespace with every
  required attribute (`g:id`, title, description, link, `g:image_link`,
  `g:availability`, `g:price` as `123000.00 VND`, `g:condition`,
  `g:brand`, gtin or mpn); items missing an identifier are reported and
  skipped, never blocking the feed.
- **SEO-09 — Hreflang:** locale-prefixed URLs for every locale plus
  `x-default` at the default locale; per-locale SEO field overrides on
  the product model.
- **SEO-10 — SEO audit:** scored report (missing/duplicate titles,
  broken redirects, missing images/alt, gtin+mpn gaps, empty
  categories, thin tags) and the `GscMetrics` model + `summarizeGsc`
  aggregation (model only — no Search Console API call yet).

## Implementation checklist (NC01–NC05)

- [x] **SEO-NC01 — Data & API design:** product/category/tag models,
  storefront registry, slug/redirect contracts, feed + sitemap formats.
- [x] **SEO-NC02 — Main flow:** publish → public page with metadata +
  JSON-LD, sitemap, robots.txt and Merchant feed generated from the
  same records.
- [x] **SEO-NC03 — Exceptions & recovery:** slug renames keep 301
  redirects (no chains, no loops), invalid feed items are isolated and
  reported, thin tags fall back to noindex instead of disappearing.
- [x] **SEO-NC04 — Tests & evidence:** `tests/contract/product-seo.test.ts`
  and `tests/contract/product-seo-feeds.test.ts` cover slugify,
  uniqueness, redirects, JSON-LD validation, breadcrumbs, the tag
  threshold, sitemap splitting, feed escaping/reporting, audit findings
  and cross-tenant isolation.
- [ ] **SEO-NC05 — Pilot release & measurement:** publish the pilot
  storefront catalog, submit the sitemap in Search Console, connect
  real `GscMetrics` rows and watch rich-result coverage for two weeks
  (operational step).

## Development

```bash
pnpm test   # includes tests/contract/product-seo*.test.ts
pnpm build
```

Seed/config notes: register a storefront per tenant with
`ProductSeoService.registerStorefront` (slug, tenantId, base URL,
locales). Stores are in-memory until PostgreSQL implementations land
behind the same interfaces.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- POST `/api/v1/orgs/:orgId/product-seo/storefronts` — register a storefront for the organization.
- GET `/api/v1/orgs/:orgId/product-seo/storefronts/:slug` — read one of the organization's storefronts.
