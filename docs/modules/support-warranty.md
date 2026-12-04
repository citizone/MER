# modules-support-warranty (SUP)

**Group:** operations · **Notion:** modules-support-warranty · **REST base:** `/api/v1/orgs/:orgId/support`

## Mission

Know every unit you ever sold: a serial/IMEI registry written at the
moment of sale, warranty claims with a cost split decided by the
coverage snapshot at report time, 1-for-1 exchanges inside a
configurable window, per-component warranty for PC builds, and
extended-warranty packs sold alongside the product.

## Gap coverage (retail gap analysis, seed-data/GAP-ANALYSIS.md)

- **GAP-09 — serial/IMEI warranty tracking.** `registerSerial` (and
  the bulk `registerSerialsFromSale` for a whole sale document) ties
  each serial to its SKU, customer, sale reference and activation
  date; registration is idempotent by serial value and conflicting
  re-registration is rejected. `lookupSerial` answers coverage,
  components and claim history from the serial alone. Claims run
  reported → diagnosed → in-repair → done/rejected; in-warranty
  claims are fully covered, out-of-warranty claims bill the customer.
  The 1-for-1 exchange window for manufacturer defects is a tenant
  policy (default 30 days) with per-category overrides, matching the
  10–30 day windows the benchmarked retailers run. Component serials
  point at their parent build serial, so a PC's warranty lives per
  part. Extended-warranty packs extend a serial's expiry for a fee,
  and claims are handled by internal service centres.

## Notion scope mapping

- Core scope (SUP cards): serial registry + bulk sale registration,
  coverage lookup, claim lifecycle with cost split, exchange
  approval, extended packs, service centres, tenant policy — 19 REST
  routes.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/support-warranty.test.ts` and
  `tests/contract/batch4b-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Resolves customer via | modules-customer-crm | `resolveCustomer` when a serial is registered with a customer |
| References | modules-catalog-inventory | SKU strings on serial records (the inventory ledger stays the stock source of truth) |
| Fed by | modules-pos-sales, modules-b2b-sales, modules-omnichannel | sale references (sourceType + sourceId) at registration time |
| Emits events | — | `sup.claim-created`, `sup.claim-completed`, `sup.exchange-approved` |
| Audits to | modules-audit-activity | serial, claim, exchange, pack and policy actions |

## Remaining work

- Persistent (PostgreSQL) SupportWarrantyStore behind the existing interface.
- Automatic serial registration from POS/B2B completion events via outbox handlers.
- Supplier/manufacturer claim forwarding and RMA tracking.
