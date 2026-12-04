# modules-product-pim (PIM)

**Group:** ecommerce · **Notion:** modules-product-pim · **REST base:** `/api/v1/orgs/:orgId/pim`

## Mission

Everything a customer reads about a product: short and long
descriptions, structured attributes per category, and media
references — governed by a completeness score and an editorial
workflow, so only reviewed content reaches the storefront.

## Scope

- **Attribute sets** per category: typed attribute definitions
  (text / number / boolean / select with an option list), each marked
  required or optional; definitions are validated on write (unique
  keys, select sets must declare options).
- **Profiles**: one per catalog product, created by upsert. Attribute
  values are validated against the set (unknown keys and out-of-list
  select values are refused). The profile references the catalog
  `productId` exactly as the catalog exposes it — PIM never copies
  the transactional master record.
- **Completeness** is scored in explainable quarters: short
  description 25, long description 25, at least one media reference
  25, every required attribute filled 25.
- **Workflow**: draft → in-review → approved / rejected, with reopen
  for approved profiles. Editing is blocked while a profile is in
  review or approved. Approval emits `pim.product-approved` — the
  hand-off event product-seo publishes from; only approved profiles
  may be published.

Out of scope by design: variant pricing and attribute-driven variants
in the catalog master are **GAP-01** and belong to the later gap-fix
batch, not this module.

## Notion scope mapping

- Core scope (PIM cards): attribute sets, product profiles with media
  references, completeness scoring, editorial workflow — 13 REST
  routes.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/product-pim.test.ts` and
  `tests/contract/batch4b-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| References | modules-catalog | `productId` on every profile; the catalog stays the sellable-fact owner |
| Hands off to | modules-product-seo | `pim.product-approved` — SEO publishes only approved content |
| Emits events | — | `pim.product-approved` |
| Audits to | modules-audit-activity | attribute-set and profile workflow actions |

## Remaining work

- Persistent (PostgreSQL) ProductPimStore behind the existing interface.
- Bulk import/export of profiles and a media library with upload signing.
- Per-locale descriptions once the storefront goes multi-language.
