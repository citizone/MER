# modules-trade-in (GAP-03)

**Group:** sales · **Notion:** modules-trade-in (thu cũ đổi mới) · **REST base:** `/api/v1/orgs/:orgId/trade-in`

## Mission

Own the old-device buy-back that rides along with a new-device sale:
grade the customer's old device, price it, add the loyalty and
target-model incentives, and collect the device into used stock —
so the amount the customer actually pays is one auditable figure:

```
amountDue = salePrice − (tradeInValue + tierBonus + subsidy)
```

## Pricing model

- **Condition grades:** A like-new ×0.85, B good ×0.70, C fair ×0.50,
  D poor ×0.30 of the appraiser-supplied base price. The factor table
  is per-tenant configuration (`GET/PUT /trade-in/condition-grades`),
  together with the tier-bonus cap and the collection window
  (default 3 days).
- **Tier bonus:** the customer's effective CRM tier (GAP-05) adds a
  percent on the buy-back price — gold +3%, platinum +5%, capped per
  valuation (default 500,000 VND). Standard/silver get nothing.
- **Subsidy:** per-tenant rules pay a fixed amount when the customer
  buys a target model whose name contains the rule pattern
  (`POST /trade-in/subsidies`); the most specific (longest) matching
  pattern wins.

## Flow (buy first, collect later)

1. `POST /trade-in/valuations` quotes a valuation (`quoted`) with the
   full deduction breakdown and a generated used-goods SKU.
2. `POST /trade-in/valuations/:id/accept` links the quote to the new
   sale (`orderReference`, `salePrice`), fixes `amountDue` and emits
   `tradein.valuation-completed`.
3. `POST /trade-in/valuations/:id/collect` receives the device into
   stock through modules-catalog-inventory (receipt movement,
   reference `trade-in` / valuation id) and emits
   `tradein.device-collected`. Collection is idempotent — a second
   call returns the valuation without a second movement.
4. Quotes/acceptances past their collection deadline expire
   (`POST /trade-in/valuations/expire-overdue`, and lazily on
   accept/collect); an expired valuation can no longer be collected.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Reads | modules-customer-crm | effective tier via `getCustomerBenefits` (GAP-05) for the tier bonus |
| Writes via | modules-catalog-inventory | `receiveStock` of the collected device under its used SKU |
| Linked from | modules-pos-sales / modules-b2b-sales | the new sale references the valuation through `orderReference` |
| Emits events | — | `tradein.valuation-completed`, `tradein.device-collected` |
| Audits to | modules-audit-activity | config, subsidy, valuation and collection actions |

## Notes

- Used-goods pricing/warranty tiers for the collected device itself
  belong to GAP-13; this module only guarantees the device lands in
  stock under a stable `usedSkuCode` (overridable at quote time).
- Contract tests: `tests/contract/trade-in.test.ts`.
