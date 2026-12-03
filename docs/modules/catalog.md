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
  (duplicate SKU per tenant is rejected), update, and soft-close a product.
- `ListProducts` — read-side listing used by the controller's list handler.

## REST surface (5 routes, ARCH-03 standard)

Base path: `/api/v1/orgs/:orgId/products`

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/orgs/:orgId/products` | `catalog.product.read` |
| GET | `/orgs/:orgId/products/:productId` | `catalog.product.read` |
| POST | `/orgs/:orgId/products` | `catalog.product.manage` |
| PATCH | `/orgs/:orgId/products/:productId` | `catalog.product.manage` |
| DELETE | `/orgs/:orgId/products/:productId` | `catalog.product.manage` (soft close) |

List responses follow the shared paginated envelope; a product's status is
`active` or `closed` (DELETE performs a soft close, never a hard delete).
