# modules-advanced-warehouse (WMS)

**Group:** supply · **Notion:** modules-advanced-warehouse · **REST base:** `/api/v1/orgs/:orgId/warehouse`

## Mission

Run the physical warehouse: where goods are stored (zone → bin), what
work the floor still owes (putaway, picking) and whether the book
stock matches reality (cycle counts). WMS deliberately keeps **no
stock quantities of its own** — the catalog-inventory ledger (INV) is
the single source of truth; WMS reads it live and settles differences
through it.

## Notion scope mapping

- Core scope (WMS cards): warehouse layout (zones, bins, per-SKU bin
  assignments); putaway suggestions generated from INV receipt events
  (`inventory.stock-adjusted` with movement type receipt); picking
  tasks for POS/omnichannel orders, created only when the ledger's
  available quantity covers them; cycle count sessions that snapshot
  expected on-hand from INV, record physical counts and settle
  variances as reasoned INV adjustments (reference `cycle-count`) with
  audit + `warehouse.count-variance` events.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/advanced-warehouse.test.ts` and
  `tests/contract/batch2-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Reads / settles stock via | modules-catalog-inventory | live balances for pick checks and count expectations; `adjustStock` for count variances |
| Subscribes to | — | `inventory.stock-adjusted` (receipts → putaway), `omni.order-imported` (→ pick tasks) via `registerOutboxHandlers` |
| Emits events | — | `warehouse.count-variance` per variance line |
| Audits to | modules-audit-activity | pick task and count session actions |

Picking confirmation never moves stock: the sales flow that owns the
order performs the INV issue; WMS only tracks that the goods were
physically picked.

## Remaining work

- Persistent (PostgreSQL) AdvancedWarehouseStore behind the interface.
- Wave picking, bin capacity checks and travel-path optimisation.
- Barcode/handheld scanning flows on top of the same task API.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/warehouse/zones/:zoneId` — single zone.
- GET `/api/v1/orgs/:orgId/warehouse/bins/:binId` — single bin.
- POST `/api/v1/orgs/:orgId/warehouse/pick-tasks/:taskId/cancel` — cancel a pick task.
