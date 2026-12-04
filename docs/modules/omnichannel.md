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
| Holds stock via | modules-catalog-inventory | `reserveStock` / `releaseStock` / `issueStock` for pre-orders (reference `omni-preorder`) |
| Emits events | — | `omni.order-ready-for-pickup`, `omni.order-picked-up` (GAP-11) |
| Audits to | modules-audit-activity | channel and import actions |

Channel orders deliberately do **not** go through a POS shift: no
cashier session owns them. The service-level pipeline mirrors POS
checkout (same partner calls, `emitSideEffects: false`, one
correlation id) so stock, ledger and loyalty stay consistent.

## Pre-orders & click & collect (GAP-08 + GAP-11)

- **Pre-orders (GAP-08)** — `PreOrder` records reserve one SKU at one
  store for a CRM customer, with an optional deposit and a hold
  deadline (`holdUntil`, default 3 days). The hold is placed through
  INV's own reserve mechanism (`reserveStock`, reference type
  `omni-preorder`, reference id = the pre-order id), so a held unit is
  simply `reserved` in the ledger and every availability reader sees
  it. Creation tries the hold immediately; when stock is short the
  pre-order stays `pending` and `POST pre-orders/:id/reserve` retries
  it after a goods receipt. Cancelling releases the hold;
  `POST pre-orders/expire-overdue` releases and expires lapsed holds.
- **Click & collect (GAP-11)** — a pre-order with
  `fulfillment: "store-pickup"` flips to `ready-for-pickup` the moment
  its hold lands and emits `omni.order-ready-for-pickup`. Pickup is
  confirmed with the pre-order's pickup code
  (`POST pre-orders/:id/pickup`): a wrong code is rejected with
  `INVALID_PICKUP_CODE` (403); on a match the hold is released and the
  units are issued under reference `omni-preorder-pickup`, and
  `omni.order-picked-up` is emitted. Confirmation is idempotent — a
  second call returns the stored record and issues nothing again.

REST additions (7 routes): `POST/GET pre-orders`,
`POST pre-orders/expire-overdue`, `GET pre-orders/:preOrderId`,
`POST pre-orders/:preOrderId/reserve`, `POST pre-orders/:preOrderId/cancel`,
`POST pre-orders/:preOrderId/pickup` — under the module base above,
`omnichannel.manage` for writes, `omnichannel.read` for reads.

## Remaining work

- Persistent (PostgreSQL) OmnichannelStore behind the interface.
- Per-platform connectors/webhooks feeding the normalised import API.
- Channel returns/refunds mirroring the POS return flow.
- Deposit settlement for pre-orders (the deposit is recorded on the
  pre-order; applying it against the final sale stays with the POS /
  import pipeline).
