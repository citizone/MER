# modules-catalog-inventory (INV)

**Group:** supply · **Notion:** modules-catalog-inventory · **REST base:** `/api/v1/orgs/:orgId/inventory`

## Mission

Be the single source of truth for physical stock: an append-only ledger
of stock movements per SKU and warehouse. Every other module that moves
goods (POS, purchasing, advanced warehouse) goes through this service,
so availability rules — on-hand, reserved, available — exist exactly
once and every movement is auditable.

## Notion scope mapping

- Core scope (INV cards): warehouses; stock receipts, issues,
  adjustments with mandatory reason, inter-warehouse transfers;
  reservations and releases; balances (onHand / reserved / available);
  low-stock thresholds and `inventory.low-stock` alerts; the immutable
  movement ledger.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling — insufficient stock is rejected
  atomically — and contract tests in `tests/contract/catalog-inventory.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Consumed by | modules-pos-sales | `issueStock` at checkout (all-or-nothing), `returnStock` on returns |
| Consumed by | modules-product-seo | availability feeds the public catalog (via service reads) |
| Emits events | — | `inventory.stock-adjusted`, `inventory.low-stock` (outbox, needs correlationId) |
| Audits to | modules-audit-activity | every movement appends to the shared AuditStore |
| References | catalog (ecommerce) | SKUs are referenced by code only; product master data stays in catalog |
| Reads condition from | catalog (ecommerce) | `ManageProducts.resolveSkuCondition` for the new/used stock split (GAP-13); SKUs unknown to the catalog fall back to the `USED-` prefix convention |

## Remaining work

- Persistent (PostgreSQL) InventoryStore behind the existing interface.
- Batch/lot and expiry tracking; serial numbers for high-value SKUs.
- Stock-taking (cycle count) workflow on top of adjustments.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/inventory/warehouses/:warehouseId` — single warehouse.

## New/used stock split (GAP-13)

`GET /api/v1/orgs/:orgId/inventory/balances/by-condition` reports every
balance split by goods condition, with per-condition totals. The
condition of a SKU comes from the catalog (`condition` field on the
product or variant record, GAP-13 in catalog); SKUs the catalog does
not know — e.g. trade-in buy-ins received before a catalog record
exists — follow the `USED-` prefix convention GAP-03/GAP-12 receive
stock under. The ledger itself is unchanged: condition is a read-side
classification, never a second stock book.

Remaining GAP-13 point: the ledger carries no `costPrice`. The
acquisition cost of a used unit lives on the record that created the
receipt — the POS buy-back (`amount`) or the trade-in valuation
(`tradeInValue`) — reachable through the movement's
`referenceType`/`referenceId`; a dedicated cost column is a future
migration if margin reporting needs it per movement.
