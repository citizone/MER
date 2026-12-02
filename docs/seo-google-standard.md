# MER storefront SEO standard (Google)

The project rulebook for public storefront SEO, implemented by
**modules-product-seo** (`packages/backend-modules/src/modules/product-seo`).
Every rule maps to the code that enforces it and the contract test that
proves it. Sources: Google Search Essentials, the structured-data and
Merchant Center documentation, the sitemap protocol and the
international (hreflang) guidance.

## Principles

1. Only the public storefront is indexable. The ERP app is always
   `noindex,nofollow` (ADR-0001/0002, `packages/ui/src/seo.ts`).
2. One canonical URL per page, absolute, derived from the storefront
   base URL. Renamed slugs answer with a single 301 hop.
3. Structured data, the Merchant feed and the sitemap are generated
   from the same published product record — never maintained by hand.

## Rule map

| Area | Google rule | Implementation | Test |
| --- | --- | --- | --- |
| Search Essentials | Helpful, unique titles & descriptions; no duplicates per site | Templates per page type + explicit overrides (`domain/metadata.ts`); audit flags duplicates | `product-seo.test.ts` (metadata), `product-seo-feeds.test.ts` (audit) |
| Indexing policy | Thin/low-value pages should not consume crawl budget | Robots matrix: published → `index,follow`; tag with < 3 products → `noindex,follow`; draft → `noindex,nofollow` (`robotsForPage`) | `product-seo.test.ts` (robots matrix, tag threshold) |
| Canonical | Absolute canonical URL on every page | `buildPageMetadata` joins storefront base URL + path and rejects relative canonicals | `product-seo.test.ts` |
| Structured data — Product | Required: name, image, offers.price, offers.priceCurrency, offers.availability; recommended: brand, gtin/mpn, aggregateRating, itemCondition | `buildProductJsonLd` + `validateProductJsonLd` (`domain/json-ld.ts`) | `product-seo.test.ts` (JSON-LD) |
| Structured data — Breadcrumb | BreadcrumbList with positions in path order | `buildBreadcrumbJsonLd` over the category tree walk (`buildCategoryBreadcrumb`) | `product-seo.test.ts` (breadcrumb) |
| Structured data — Lists/Search | ItemList for listings; WebSite + SearchAction for sitelinks search box; Organization identity | `buildItemListJsonLd`, `buildWebSiteJsonLd`, `buildOrganizationJsonLd` | `product-seo.test.ts` |
| URLs | Descriptive, stable, language-appropriate slugs; avoid unnecessary changes, redirect when unavoidable | Vietnamese slugify (full diacritic stripping), per-tenant uniqueness, 301 registry with chain flattening + loop rejection (`domain/slug.ts`) | `product-seo.test.ts` (slugify, redirects) |
| Sitemaps | Max 50,000 URLs / 50MB per file, sitemap index for the set, accurate lastmod | `generateSitemaps` splits at `SITEMAP_MAX_URLS`, lastmod = entity `updatedAt`, image extension with alt as `image:title` | `product-seo-feeds.test.ts` (sitemap) |
| robots.txt | Block non-public areas, reference the sitemap | `generateRobotsTxt`: Allow /, Disallow /api/ + internal pages, final `Sitemap:` line | `product-seo-feeds.test.ts` (robots) |
| Merchant Center feed | Required attributes: id, title, description, link, image_link, availability, price (`<amount> <currency>`), condition, brand, gtin or mpn | `generateGoogleMerchantFeed` + `validateMerchantItem`; invalid items are reported per product and skipped (`domain/merchant-feed.ts`) | `product-seo-feeds.test.ts` (feed) |
| International | hreflang alternates for every locale version + x-default | `buildHreflangLinks` with locale-prefixed URLs; per-locale SEO overrides on the product model | `product-seo-feeds.test.ts` (hreflang) |
| Monitoring | Watch coverage, rich results and performance in Search Console | `runSeoAudit` scored report (SEO-10) + `GscMetrics`/`summarizeGsc` model ready for the Search Console API | `product-seo-feeds.test.ts` (audit, GSC) |
| Tenant isolation | A storefront only ever exposes its own tenant's published data | Storefront → tenant binding in `ProductSeoService`; all stores keyed by tenantId | `product-seo.test.ts` (cross-tenant) |

## Operating notes

- Submitting `sitemap.xml` in Search Console and connecting real
  `GscMetrics` rows are pilot steps (SEO-NC05), not code.
- Availability tokens are shared between JSON-LD
  (`https://schema.org/InStock`, ...) and the Merchant feed
  (`in_stock`, ...) from one source enum on the product record.
- When a rule here changes, update the builder, this table and the
  contract test in the same commit.
