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

## Remaining work

- Persistent (PostgreSQL) CustomerStore behind the existing interface.
- Consent/preferences and customer data export/erasure workflows.
- RFM scoring on top of the purchase history.
