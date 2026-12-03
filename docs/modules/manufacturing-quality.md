# modules-manufacturing-quality (MRP)

**Group:** industry · **Notion:** modules-manufacturing-quality · **REST base:** `/api/v1/orgs/:orgId/manufacturing`

## Mission

Light manufacturing on top of the inventory ledger: bills of
materials, production orders that issue raw materials when they start
and receive finished goods when they complete, and a quality gate
that keeps failed batches off the shelf.

## Notion scope mapping

- Core scope (MRP cards): BOM per finished product (material lines
  with per-unit quantities, one active BOM per product); production
  orders (planned → in-progress → completed / cancelled) with
  per-tenant numbering; starting an order issues the BOM demand for
  the planned quantity through INV, all-or-nothing — a shortage
  leaves the order planned and the ledger untouched; QC checks with
  per-criterion pass/fail recorded against the running order; a
  failed check puts the order on **quality hold**, which blocks the
  finished-goods receipt until the hold is resolved by disposition
  (accept → QC passed, rework → check again, scrap → order cancelled
  with the full planned quantity as loss); completion receives the
  actual produced quantity and records the loss
  (planned − produced), idempotently.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/manufacturing-quality.test.ts` and
  `tests/contract/batch4a-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Issues materials via | modules-catalog-inventory | `issueStock` at order start (reference `production-order`), pre-checked all-or-nothing |
| Receives products via | modules-catalog-inventory | `receiveStock` at completion for the actual produced quantity |
| Emits events | — | `mrp.production-completed` |
| Audits to | modules-audit-activity | BOM, order, QC and disposition actions |

## Remaining work

- Persistent (PostgreSQL) ManufacturingQualityStore behind the existing interface.
- Multi-level BOMs (sub-assemblies) and by-product outputs.
- Material return-to-stock for unused issues on rework; labour cost roll-up into ACC.
