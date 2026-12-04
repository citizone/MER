# modules-pos-sales (POS)

**Group:** sales · **Notion:** modules-pos-sales · **REST base:** `/api/v1/orgs/:orgId/pos`

## Mission

The point of sale: shifts with cash control, fast checkout, recorded
payments (cash / bank transfer / card — recording only, no live payment
gateway), receipts, and returns with a mandatory reason. POS is the
integration hub of batch-1: a single checkout coordinates inventory,
accounting and CRM so the four modules always agree.

## Notion scope mapping

- Core scope (POS cards): open/close shifts with opening float and
  expected-cash reconciliation; sale orders (SKU lines, per-line
  discount, VAT); payment recording; receipts; returns/refunds with
  reason and per-SKU quantity caps.
- NC01–NC04: covered by this implementation (model + API design,
  checkout/return flows, exception handling — overselling is rejected
  before any write — contract tests in `tests/contract/pos-sales.test.ts`
  and the cross-module proof in `tests/contract/batch1-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Calls | modules-catalog-inventory | stock availability check, then all-or-nothing `issueStock` / `returnStock`; `receiveStock` for buy-back units (reference `pos-buyback`) |
| Reads policy from | modules-support-warranty | exchange window via `SupportWarrantyService.getPolicy` (tenant default + per-category override) — POS keeps no copy of the policy (GAP-12) |
| Calls | modules-customer-crm | customer resolution (walk-in default), merge-aware |
| Emits events | — | `pos.order-completed`, `pos.payment-recorded`, `pos.shift-closed`, `pos.order-returned` |
| Consumed by | modules-accounting | handler on `pos.order-completed` posts revenue + VAT; on `pos.order-returned` posts the reversal |
| Consumed by | modules-customer-crm | handler on the same events records purchase history and loyalty points |
| Audits to | modules-audit-activity | order, payment, stock, journal and loyalty steps share one correlation id in the AuditStore |
| Traces to | modules-architecture-operations | checkout steps recorded in the TraceStore under the same correlation id |

Failure rule: if any line cannot be fulfilled from available stock,
checkout throws before writing anything — no order, no stock movement,
no journal, no loyalty change.

## Remaining work

- Persistent (PostgreSQL) PosStore behind the existing interface.
- Live payment gateways (the module records payments; it does not
  process them) and e-invoice issuance via modules-integrations-invoicing.
- Offline mode with later sync for unreliable store connectivity.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/pos/shifts/:shiftId` — single shift.

## Exchanges & buy-backs (GAP-12)

- **Exchanges** — `POST /pos/orders/:orderId/exchanges` records an
  exchange against a completed order. The window is read live from the
  support-warranty policy (`getPolicy`: per-category override wins over
  the tenant default, exactly as SUP resolves claim windows; when the
  SUP dep is not wired the service falls back to SUP's own 30-day
  default). An order older than the window is rejected with
  `POLICY_WINDOW_EXPIRED` (409). Returned goods are valued with the
  same per-line rounding as the return pipeline; the record snapshots
  `policyWindowDays` and carries both totals plus `priceDifference`
  (new − returned) and its `settlement` (`customer-pays` /
  `refund-due` / `even`). The exchange is a record-level link: goods
  and money settle through the existing return and sale pipelines, so
  no journal logic lives in the exchange itself. Quantities already
  returned or exchanged count against the sold quantity.
- **Buy-backs** — `POST /pos/buy-backs` records the store buying a
  used unit from a customer (optionally tied to the original order
  and/or a GAP-03 trade-in valuation by id — a reference only, POS
  does not depend on the trade-in module) and receives the unit into
  INV stock with reference type `pos-buyback`, feeding the used-goods
  line (GAP-13).

REST additions (4 routes): `POST/GET orders/:orderId/exchanges`,
`POST/GET buy-backs` — under the module base above,
`pos-sales.manage` for writes, `pos-sales.read` for reads.
