# Catalog

> **New document (ARCH-21, 2026-12-03).** The `catalog` module was the only
> backend module without a README. This summary was written during the
> ARCH-21 documentation consolidation from the module's public API and
> controller surface; every other module doc in this folder is the module's
> original README, moved unchanged.

**Group:** ecommerce · **Code:**
`packages/backend-modules/src/groups/ecommerce/modules/catalog/`

## Purpose

Tenant-scoped product master data for the ecommerce group: the canonical
product records (SKU + name + status) that the storefront/SEO pipeline in
[product-seo](product-seo.md) is built on, and that sales modules reference
by product id. Persistence is database-backed (Drizzle) through the shared
`DATABASE` provider from `@mer/backend-platform` — unlike most modules,
catalog does not keep an in-memory store.

## Public API (`public.ts`)

- `CatalogModule` — Nest module wiring `ProductsController` with the
  `ListProducts` and `ManageProducts` application services.
- `PRODUCT_LIST_PERMISSION` — the shared permission metadata key
  (`mer:required-permission`).

## Application services

- `ManageProducts` — list (search + status filter, paginated), get, create
  (duplicate SKU per tenant is rejected), update, and soft-close a product;
  plus the GAP-01 variant surface below.
- `ListProducts` — read-side listing used by the controller's list handler.

## GAP-01: master data + variants (2026-12-04)

The catalog record is now the retail master record, extended in a
backward-compatible way (every new field is optional; the original
create/read/update behaviour for SKU + name products is unchanged):

- **Brand & category references** — `brandId`, `brandName`, `categoryId`
  on the product record.
- **Structured attribute values** — `attributeValues`, a string map keyed
  by attribute-set key (e.g. `screenSize`, `chipset`), validated on write.
- **Variants** — each product can carry priced variants
  (`ProductVariant`): their own tenant-unique SKU, an attribute
  combination (e.g. `storage` + `color`), `price` and optional
  `compareAtPrice` (integer VND), and the same active/closed lifecycle.
  Variant SKUs share the tenant-wide SKU namespace with product SKUs, so
  a SKU always resolves to exactly one sellable record; clashes are
  rejected with `VARIANT_SKU_TAKEN` (409). Published products in
  product-seo can reference a variant by id through these records.

Persistence: migration `003-catalog-product-variants.sql` adds the
master-data columns to `catalog_products` (brand/category as plain
columns, attribute values as `jsonb`) and the `catalog_product_variants`
table. The SQL and in-memory repositories implement the same contract.

## Used goods (GAP-13)

Used goods are their own business line, modelled on the same records —
no separate used-goods catalog. Products and variants gain three
optional fields (absent means a new good, so nothing about existing
records changes):

- **Condition** — `condition`: `"new"` | `"used"`.
- **Grading** — `grading`: the A–D scale trade-in valuations use
  (GAP-03); only valid on a used record (`INVALID_GRADING` otherwise),
  and cleared automatically when a record becomes new again.
- **Warranty** — `warrantyMonths`: the record's own warranty length;
  used goods typically carry a shorter one than the manufacturer's.

`ManageProducts.resolveSkuCondition(tenantId, sku)` resolves a SKU
(product first, then variant — the namespace is shared) to its
condition data; inventory uses it for the new/used stock split
(`GET /inventory/balances/by-condition`), and trade-in buy-ins that
predate a catalog record are covered there by the `USED-` SKU prefix
convention. Persistence: migration
`004-catalog-product-condition.sql` adds `condition` (default `'new'`),
`grading` and `warranty_months` to both `catalog_products` and
`catalog_product_variants`. No new routes: the fields ride the existing
create/update bodies.

## REST surface (10 routes, ARCH-03 standard)

Base path: `/api/v1/orgs/:orgId/products`

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/orgs/:orgId/products` | `catalog.product.read` |
| GET | `/orgs/:orgId/products/:productId` | `catalog.product.read` |
| POST | `/orgs/:orgId/products` | `catalog.product.manage` |
| PATCH | `/orgs/:orgId/products/:productId` | `catalog.product.manage` |
| DELETE | `/orgs/:orgId/products/:productId` | `catalog.product.manage` (soft close) |
| GET | `/orgs/:orgId/products/:productId/variants` | `catalog.product.read` |
| POST | `/orgs/:orgId/products/:productId/variants` | `catalog.product.manage` |
| GET | `/orgs/:orgId/products/:productId/variants/:variantId` | `catalog.product.read` |
| PATCH | `/orgs/:orgId/products/:productId/variants/:variantId` | `catalog.product.manage` |
| DELETE | `/orgs/:orgId/products/:productId/variants/:variantId` | `catalog.product.manage` (soft close) |

List responses follow the shared paginated envelope; a product's status is
`active` or `closed` (DELETE performs a soft close, never a hard delete).
