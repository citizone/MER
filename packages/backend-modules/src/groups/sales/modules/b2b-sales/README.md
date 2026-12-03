# modules-b2b-sales (SAL)

**Group:** sales · **Notion:** modules-b2b-sales · **REST base:** `/api/v1/orgs/:orgId/b2b`

## Mission

Run negotiated business-to-business sales: priced quotations for CRM
customers, orders confirmed from accepted quotations, delivery out of
the warehouse, and credit invoicing whose receivable is tracked to
settlement. B2B is where the ERP's modules meet on the sell side —
CRM identity and segments, INV stock, ACC revenue against account
131, FIN receivables — orchestrated here at service level.

## Notion scope mapping

- Core scope (SAL cards): price list per CRM segment (with a default
  price per SKU); quotations (draft → sent → accepted / expired) that
  resolve line prices from the customer's segment; one order per
  accepted quotation; delivery that issues stock through INV only
  when the full demand is available; credit invoices that post
  revenue via ACC (`postSalesRevenue`, method `credit` → Dr 131) and
  create the FIN receivable due in 30 days by default; order status
  tracking confirmed → delivered → invoiced → partially-paid → paid,
  driven by FIN payment events.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/b2b-sales.test.ts` and
  `tests/contract/batch2-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Customers & segments | modules-customer-crm | `resolveCustomer`; segment ids drive price-list resolution |
| Issues stock via | modules-catalog-inventory | `issueStock` on delivery (reference `b2b-order`), all-or-nothing |
| Posts revenue via | modules-accounting | `postSalesRevenue` with method `credit` (Dr 131 / Cr 511 / Cr 3331), idempotent by invoice id |
| Creates receivable in | modules-finance-receivables | `createReceivable` (source `b2b-invoice` / invoice id) at invoice time |
| Emits events | — | `b2b.order-confirmed`, `b2b.invoice-issued` (FIN also consumes the latter; creation is source-idempotent so no duplicate AR) |
| Subscribes to | modules-finance-receivables | `fin.payment-received` → invoice/order become partially-paid / paid |
| Audits to | modules-audit-activity | quotation, order, delivery and invoice actions |

## Remaining work

- Persistent (PostgreSQL) B2bSalesStore behind the existing interface.
- Partial deliveries and backorders; framework contracts with call-off orders.
- E-invoice provider export on top of the invoice document.
