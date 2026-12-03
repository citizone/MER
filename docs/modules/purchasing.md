# modules-purchasing (PUR)

**Group:** supply · **Notion:** modules-purchasing · **REST base:** `/api/v1/orgs/:orgId/purchasing`

## Mission

Own the buy side of the supply chain: suppliers, purchase orders and
goods receipts. A receipt is where purchasing meets the rest of the
ERP — stock enters through the inventory ledger and the
`pur.goods-received` event lets finance build the payable and the
purchase journal. Purchasing never edits stock or money books itself.

## Notion scope mapping

- Core scope (PUR cards): supplier master data with payment terms;
  purchase orders (draft → approved → partially-received → received /
  cancelled) with per-line quantity, purchase price and input VAT;
  goods receipts against approved orders (over-receipt is rejected
  atomically before any stock moves); receipt history per order.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/purchasing.test.ts` and the cross-module flow in
  `tests/contract/batch2-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Moves stock via | modules-catalog-inventory | `receiveStock` per receipt line, reference `goods-receipt` / receipt id |
| Emits events | — | `pur.order-approved`, `pur.goods-received` (stable event id = receipt id) |
| Consumed by | modules-finance-receivables | goods-received → accounts payable + purchase journal (Dr 156 / Dr 133 / Cr 331) |
| Audits to | modules-audit-activity | supplier, order and receipt actions append to the shared AuditStore |
| References | catalog (ecommerce) | SKUs are referenced by code only |

## Remaining work

- Persistent (PostgreSQL) PurchasingStore behind the existing interface.
- Supplier price history and purchase returns to supplier.
- Three-way match (PO ↔ receipt ↔ supplier invoice) in finance.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/purchasing/receipts/:receiptId` — single goods receipt.
