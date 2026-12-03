# modules-accounting (ACC)

**Group:** finance · **Notion:** modules-accounting · **REST base:** `/api/v1/orgs/:orgId/accounting`

## Mission

The double-entry ledger every money flow converges into. Source
modules never improvise journals: they publish events, and accounting
posts standardized, balanced entries that trace back to the source
document (order, return, invoice) by reference.

## Notion scope mapping

- Core scope (ACC cards): chart of accounts (reduced Vietnamese
  default chart, tenant-extensible), journal entries with the hard
  rule total debit = total credit, ledger queries per account/period
  with running balances, trial balance, basic period locking.
- NC01–NC04: covered by this implementation (model + API design,
  posting flows, balance/lock exception handling, contract tests in
  `tests/contract/accounting.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Consumes events | modules-pos-sales | `pos.order-completed` → revenue + VAT posting (Dr 111/112/131, Cr 511, Cr 3331); `pos.order-returned` → mirror reversal |
| Consumes events (future) | modules-purchasing, modules-hr-payroll | expense/payable postings through the same `postEntry` contract |
| Provides | modules-finance-receivables, BI/reporting (future) | ledger + trial balance reads by account and period |
| Emits events | — | `accounting.journal-posted` |
| Audits to | modules-audit-activity | every posting and period lock appends to the shared AuditStore |

Posting is idempotent by (referenceType, referenceId), so replayed
events never double-book revenue.

## Remaining work

- Persistent (PostgreSQL) AccountingStore behind the existing interface.
- Financial statements (balance sheet, P&L) on top of the trial balance.
- Multi-entity consolidation with modules-multi-company-governance.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/accounting/accounts/:accountCode` — single ledger account by code.
