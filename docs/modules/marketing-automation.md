# modules-marketing-automation (MKT)

**Group:** sales · **Notion:** modules-marketing-automation · **REST base:** `/api/v1/orgs/:orgId/marketing`

## Mission

The promotion engine the whole ERP prices with: campaigns with typed
rules, vouchers with usage budgets, and flash sales with slot quotas.
POS and omnichannel hand the engine a basket and get back the ordered
discount lines, the gifts earned and the payable amount — the sale
itself stays with the caller.

## Gap coverage (retail gap analysis, seed-data/GAP-ANALYSIS.md)

- **GAP-04 — promotion & voucher engine.** Campaigns (name, channels,
  status draft → active → paused → ended, priority, stackable flag)
  carry rules of five kinds — percent, fixed, gift, bundle and
  payment-method — each with its own discount cap (`maxDiscount`),
  minimum basket and optional CRM-segment scoping. `evaluatePromotions`
  runs campaigns in priority order against the remaining amount; a
  non-stackable campaign that granted a discount blocks every later
  campaign; a voucher (unique code per tenant, total `maxUses`, per-
  customer limit, validity window) always evaluates last on what is
  left. Evaluation is pure — usage is only recorded by `redeemVoucher`,
  which is idempotent by (voucher, order reference).
- **GAP-07 — flash sales.** A flash-sale campaign carries items with a
  campaign price and a quota of slots ("suất"). Reserving holds slots
  for an in-flight checkout (idempotent by order reference),
  confirming converts them to sold, releasing frees them. The moment
  the last slot sells, the module emits `mkt.flash-sale-sold-out`
  exactly once so storefronts can flip the badge to "cháy suất".

## Notion scope mapping

- Core scope (MKT cards): campaign CRUD + lifecycle, voucher CRUD +
  redemption ledger, basket evaluation endpoint, flash-sale items and
  reservations — 20 REST routes.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/marketing-automation.test.ts` and
  `tests/contract/batch4b-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Resolves segments via | modules-customer-crm | `resolveCustomer` — segment-scoped rules only fire for members |
| Called by | modules-pos-sales, modules-omnichannel | `evaluatePromotions(lines, context)` in-process at checkout; the caller records redemptions |
| Emits events | — | `mkt.campaign-activated`, `mkt.flash-sale-sold-out` |
| Audits to | modules-audit-activity | campaign, voucher, redemption and flash-sale actions |

## Remaining work

- Persistent (PostgreSQL) MarketingAutomationStore behind the existing interface.
- Campaign analytics (redemption rates, discount cost per campaign) on top of the redemption ledger.
- Time-boxed voucher drops and member-tier auto-vouchers.
