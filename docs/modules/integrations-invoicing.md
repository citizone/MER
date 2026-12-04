# modules-integrations-invoicing (INT)

**Group:** finance · **Notion:** modules-integrations-invoicing · **REST base:** `/api/v1/orgs/:orgId/integrations`

## Mission

Model what happens outside the till: the payment-gateway transaction
behind every card/QR/wallet payment, reconciled against provider
statements, and the electronic invoice the law requires on top of a
sale — drafted from the source document, issued through a provider
adapter, and traceable by number for its whole life.

## Gap coverage (retail gap analysis, seed-data/GAP-ANALYSIS.md)

- **GAP-14 — payment gateways & e-invoicing.** Payment transactions
  sit behind a provider abstraction (card / QR / wallet /
  bank-transfer): each is recorded once, keyed by (provider,
  provider reference), so duplicate callbacks and client retries
  collapse onto one record; the lifecycle is pending → succeeded /
  failed with partial or full refunds, and `reconcileProvider` sorts
  a provider statement into matched, missing-in-system,
  missing-at-provider and amount mismatches without side effects.
  E-invoices are drafted from a source document — when the source is
  a finance-receivables document, its totals are pulled from FIN so
  the tax invoice can never disagree with the receivable — and issued
  through `EInvoiceProviderAdapter`; the bundled
  `MockEInvoiceProviderAdapter` honours the same contract (allocates
  the tenant-sequential invoice number, returns the provider invoice
  id) until a licensed provider is wired. Issued invoices can be
  cancelled or replaced; lookup by invoice number is supported. No
  real gateway or tax authority is called. Provider configurations
  are per tenant, unique per kind + provider.

## Notion scope mapping

- Core scope (INT cards): provider configuration, payment transaction
  ledger + refunds, provider reconciliation, e-invoice draft → issue
  → cancel/replace lifecycle — 17 REST routes.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/integrations-invoicing.test.ts` and
  `tests/contract/batch4b-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Pulls totals from | modules-finance-receivables | `getDocument` when an e-invoice is drafted from a finance document |
| References | modules-accounting | payments settle documents whose journals ACC owns; INT keeps the gateway ledger, not the books |
| Emits events | — | `int.payment-succeeded`, `int.einvoice-issued` |
| Audits to | modules-audit-activity | provider, payment, refund and e-invoice actions |

## Remaining work

- Persistent (PostgreSQL) IntegrationsInvoicingStore behind the existing interface.
- Real provider adapters (a licensed e-invoice provider; MoMo/VNPay/ZaloPay gateways) behind the existing interfaces.
- Webhook callback endpoints with signature verification per provider.
