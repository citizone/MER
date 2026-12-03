# modules-omnichannel (OMNI)

**Group:** ecommerce · **Notion:** modules-omnichannel · **REST base:** `/api/v1/orgs/:orgId/omnichannel`

## Mission

Connect the sales channels MER does not itself operate — the business's
own web storefront, generic marketplaces, social shops — to the same
stock, revenue and customer records the in-store flow uses, so a unit
can never be sold twice and a channel order is accounted exactly like
any other sale.

## Notion scope mapping

- Core scope (OMNI cards): channel registration (type, selling
  warehouse, per-channel stock buffer, active flag); channel
  availability derived live from the inventory ledger (available minus
  buffer, floored at zero); normalised external order import that
  creates an internal order and fulfils it through INV issue + ACC
  revenue + CRM purchase history; duplicate protection — the same
  (channel, externalOrderId) is processed exactly once, retries return
  the original order flagged `duplicated`.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/omnichannel.test.ts` and
  `tests/contract/batch2-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Reads / issues stock via | modules-catalog-inventory | live balances for availability; `issueStock` per imported order (reference `omni-order`) |
| Posts revenue via | modules-accounting | `postSalesRevenue` (bank-transfer), reference = external order id, idempotent |
| Records purchases in | modules-customer-crm | `recordPurchase` keyed by the internal order id; customers resolved/created/walk-in |
| Emits events | — | `omni.order-imported` (WMS builds pick tasks from its lines) |
| Audits to | modules-audit-activity | channel and import actions |

Channel orders deliberately do **not** go through a POS shift: no
cashier session owns them. The service-level pipeline mirrors POS
checkout (same partner calls, `emitSideEffects: false`, one
correlation id) so stock, ledger and loyalty stay consistent.

## Remaining work

- Persistent (PostgreSQL) OmnichannelStore behind the interface.
- Per-platform connectors/webhooks feeding the normalised import API.
- Channel returns/refunds mirroring the POS return flow.
