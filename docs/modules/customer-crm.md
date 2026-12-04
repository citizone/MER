# modules-customer-crm (CRM)

**Group:** sales · **Notion:** modules-customer-crm · **REST base:** `/api/v1/orgs/:orgId/customers`

## Mission

Own the customer master record for every channel: individuals and
businesses, contacts, segments, loyalty points and membership tiers,
and the purchase history that sales channels write into. One customer
id across POS, B2B and omnichannel — history and points accumulate in
one place.

## Notion scope mapping

- Core scope (CRM cards): customer records (individual/business, tax
  code for VAT invoices), contacts and segments, loyalty points
  (1 point / 10,000 VND) with membership tiers, purchase history fed by
  sales events, duplicate merge that preserves history.
- NC01–NC04: covered by this implementation (model + API design, main
  flows, merge/exception handling, contract tests in
  `tests/contract/customer-crm.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Consumed by | modules-pos-sales | customer resolution at checkout (walk-in default), points + history via the `pos.order-completed` outbox handler |
| Consumed by | modules-user-accounts | portal accounts link to the CRM record by id |
| Consumed by | modules-product-seo / marketing (future) | segments as the targeting source |
| Emits events | — | `crm.customer-created`, `crm.customer-merged` |
| Audits to | modules-audit-activity | create/update/merge/purchase append to the shared AuditStore |

## GAP-05: spend-based tiers & automatic benefits (2026-12-04)

Alongside the original points mechanism, every purchase now also feeds
a cumulative-spend window (`spendCurrentYear` + `spendPreviousYear` on
the customer record, updated by `recordPurchase` / `recordReturn` from
the same events, idempotent by order id). The spend tier uses
Smember-style thresholds — silver 3tr, gold 15tr, platinum 50tr VND —
overridable per tenant through `LoyaltyConfig.spendThresholds`.

**Effective-tier decision.** The stored `customer.tier` field keeps its
original meaning — the *points* tier — so existing consumers and tests
see no behaviour change. The benefit-facing rule is
`effectiveTier = max(pointsTier, spendTier)`, exposed through
`getCustomerBenefits` (REST: `GET /customers/:customerId/benefits`,
optionally with `?categoryId=`). Benefits price off the effective tier:
per-category discount percentages (defaults in
`DEFAULT_TIER_CATEGORY_DISCOUNTS`, tenant-overridable), birthday-voucher
eligibility (requires a stored `birthDate`; one claim per customer per
year via `POST /customers/:customerId/benefits/birthday-voucher`), and
the student/teacher audience flag with its verification state
(`audience` on the customer record).

## GAP-06: two-way points ledger (2026-12-04)

Points are no longer a bare counter. Every earn creates a **point lot**
with its own expiry (default 12 months, `LoyaltyConfig.pointExpiryMonths`),
and the balance is the sum of lot remainings. Spending consumes lots
**FIFO by earliest expiry** and is recorded in a two-way ledger
(`earn` / `spend` / `expire` / `adjust`), idempotent by
(customer, type, reference):

- `POST /customers/:customerId/points/spend` — the POS touchpoint
  (service: `recordPointsSpend`, reference = order id). Conversion is
  **1 point = 1 VND** by default (`LoyaltyConfig.pointsToVnd`); the
  transaction carries its `vndValue`. Overspending the spendable
  (unexpired) balance is rejected with `INSUFFICIENT_POINTS` (409) —
  balances never go negative.
- `POST /customers/:customerId/points/adjust` — signed manual
  corrections with a reason.
- `POST /customers/:customerId/points/expire` — sweeps expired lots out
  of the balance (one `expire` entry per lot).
- `GET /customers/:customerId/points` — balance, spendable amount,
  expired-pending amount and the lot list;
  `GET /customers/:customerId/points/transactions` — ledger history.

Return clawbacks consume lots through the same FIFO path, so a refund
can never resurrect expired points. Merges move the duplicate's lots
(and spend window) to the primary record.

## Remaining work

- Persistent (PostgreSQL) CustomerStore behind the existing interface.
- Consent/preferences and customer data export/erasure workflows.
- RFM scoring on top of the purchase history.
- POS checkout wiring of `recordPointsSpend` into the payment step
  (the CRM-side service + REST surface are in place; the POS order
  payload does not carry a points-spend field yet).
