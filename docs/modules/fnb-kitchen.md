# modules-fnb-kitchen (FNB)

**Group:** industry · **Notion:** modules-fnb-kitchen · **REST base:** `/api/v1/orgs/:orgId/fnb`

## Mission

Run the dining room and the kitchen pass for cafés and restaurants:
areas and tables with a live seating state, orders that stay POS
orders, and kitchen tickets that convert finished dishes back into
ingredient consumption against the inventory ledger.

## Notion scope mapping

- Core scope (FNB cards): dining areas and tables (code unique per
  tenant, status free / occupied / reserved); opening a table order
  through POS at service level — the sale is recorded once by
  `PosSalesService.recordCompletedOrder`, revenue is posted once via
  ACC and the guest's visit lands in CRM, mirroring the omnichannel
  pipeline with the POS order id as the shared reference, so POS logic
  is never duplicated; one kitchen ticket per order with the flow
  queued → cooking → served / cancelled; recipes that map a dish SKU
  to its ingredients, issued from INV when a ticket completes
  (all-or-nothing availability check, idempotent per ticket — a
  served ticket never deducts twice); closing a table only when no
  ticket is still in the kitchen.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/fnb-kitchen.test.ts` and
  `tests/contract/batch4a-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Records the sale via | modules-pos-sales | `recordCompletedOrder` on the table's open shift; the POS order is the receipt and reporting record |
| Consumes stock via | modules-catalog-inventory | `issueStock` per recipe ingredient on ticket completion (reference `fnb-ticket`) |
| Posts revenue via | modules-accounting | `postSalesRevenue` with the POS order id, idempotent by reference |
| Records the visit in | modules-customer-crm | `recordPurchase` (named customer or walk-in) |
| Emits events | — | `fnb.ticket-completed` |
| Audits to | modules-audit-activity | area, table, recipe, order and ticket actions |

## Remaining work

- Persistent (PostgreSQL) FnbKitchenStore behind the existing interface.
- Split bills, table transfers and merged tables; course firing (starters before mains).
- Kitchen display aggregates (queue time per station) on top of ticket timestamps.
