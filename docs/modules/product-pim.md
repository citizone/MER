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
- **Channel profiles (PIM-03, Batch 11)**: per-channel layers over the
  master profile (channel title, description overrides, attribute
  overrides, media override). Reads return the effective merged view —
  the layer wins where set, the master fills the rest.
- **Version history (PIM-03, Batch 11)**: every master or channel
  change appends a version entry with a field-level diff summary and
  the author; the master profile carries a monotonically increasing
  `version`.
- **Channel SKU mapping (PIM-03, Batch 11)**: one mapping per
  (product, channel) with `channelSku` / `externalSku`; the pair
  (channel, channelSku) is unique per tenant (409 on clash).
- **Price lists (PIM-04, Batch 11)**: governed lists scoped by
  channel / branch / customer segment with priority and an effective
  window (scheduled / active / expired derived from the window).
  Saving a list whose scope + priority + window overlaps another list
  over a shared SKU is refused with 409 `PRICE_SCHEDULE_CONFLICT`
  before anything is stored. `GET price-resolution` returns the
  winning price for (sku, channel/branch/segment, at) with the list
  that won.
- **Bulk channel publishing (PIM-05, Batch 11)**: per-channel
  required-field rule sets gate publication; a preview endpoint (and
  the validation stored at batch creation) reports per-SKU × channel ×
  field errors before anything is sent; a publish run sends valid
  items only through the channel adapter seam
  (`MockChannelPublisher`, deterministic external ids — a re-send can
  never create a second channel product), records per-item results,
  and a re-send run retries only the failed items. Every run emits
  `pim.bulk-publish-completed`. Batch items may carry channel-profile
  overrides, upserted before validation (bulk import of channel
  profiles).

Out of scope by design: variant pricing and attribute-driven variants
in the catalog master are **GAP-01** and belong to the later gap-fix
batch, not this module. Master-record completion (auto-SKU, barcode,
unit conversions, SKU-edit guard — PIM-01) and fixed combos (PIM-02)
live in the catalog / catalog-inventory / pos-sales modules.

## Notion scope mapping

- Core scope (PIM cards): attribute sets, product profiles with media
  references, completeness scoring, editorial workflow — 13 REST
  routes.
- PIM-03 / PIM-04 / PIM-05 (+ T1 preview, T2 selective re-send):
  Batch 11 — 20 further REST routes (33 total).
- PIM-NC01–NC04 describe the PIM-05 bulk-publishing feature as a
  workflow: NC01 the data model + API design (rule sets, batch / item
  / run schema), NC02 the main flow (preview → batch → publish →
  per-item results), NC03 exception handling (partial failure per
  item, channel failure isolation, duplicate-item refusal, retry via
  re-send), NC04 the contract tests in
  `tests/contract/batch11-pim.test.ts`. The module's own workflow
  cards are additionally covered by `tests/contract/product-pim.test.ts`
  and `tests/contract/batch4b-integration.test.ts`.
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| References | modules-catalog | `productId` on every profile; the catalog stays the sellable-fact owner |
| Hands off to | modules-product-seo | `pim.product-approved` — SEO publishes only approved content |
| Emits events | — | `pim.product-approved`, `pim.bulk-publish-completed` |
| Audits to | modules-audit-activity | attribute-set, profile workflow, price-list, mapping and publish-run actions |

## Remaining work

- Persistent (PostgreSQL) ProductPimStore behind the existing interface.
- A real channel integration behind the `ChannelPublisher` seam
  (the mock adapter is wired until a pilot channel is chosen), and a
  media library with upload signing.
- Per-locale descriptions once the storefront goes multi-language.
