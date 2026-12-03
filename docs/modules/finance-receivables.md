# modules-finance-receivables (FIN)

**Group:** finance · **Notion:** modules-finance-receivables · **REST base:** `/api/v1/orgs/:orgId/finance`

## Mission

Own the AR/AP subledger: who owes the business money, whom the
business owes, by when, and how payments settle those obligations.
The general ledger (modules-accounting) stays the book of record —
every subledger fact that moves money is journaled there; FIN tracks
the per-counterparty detail the GL cannot.

## Notion scope mapping

- Core scope (FIN cards): receivable documents from B2B invoices (and
  any credit sale registered through the API) and payable documents
  from purchasing goods receipts, each with issue/due dates and
  open → partially-paid → paid lifecycle; payments with allocation
  across multiple documents (allocations must sum to the payment and
  never exceed a document's outstanding balance); aging report
  (current, 1–30, 31–60, 61–90, 90+ days); reduced bank
  reconciliation — import statement lines, match manually or
  automatically by amount + reference.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/finance-receivables.test.ts` and
  `tests/contract/batch2-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Subscribes to | modules-purchasing | `pur.goods-received` → payable (due = receipt + supplier terms) + purchase journal |
| Subscribes to | modules-b2b-sales | `b2b.invoice-issued` → receivable |
| Journals via | modules-accounting | goods receipt Dr 156 / Dr 133 / Cr 331; payment in Dr 111·112 – Cr 131; payment out Dr 331 – Cr 111·112 — all idempotent by source/payment id |
| Emits events | — | `fin.payment-received`, `fin.payment-made` (B2B listens to settle invoice status) |
| Audits to | modules-audit-activity | document and payment actions |

### Account 133 (input VAT) decision

The default Vietnamese chart in modules-accounting has no account
133. The accounting module is **not** modified. Instead, before
posting a purchase journal this module ensures the account exists for
the tenant through accounting's own extension mechanism,
`AccountingService.createAccount` (code 133, "VAT deductible (input
VAT)", asset / debit) — tolerating `ACCOUNT_CODE_TAKEN` when another
flow created it first. The Dr 133 line is only posted when VAT > 0
and the account is available; if it cannot be ensured, the VAT is
capitalised into inventory (Dr 156 for the full total) so the journal
still balances.

## Remaining work

- Persistent (PostgreSQL) FinanceReceivablesStore behind the interface.
- Dunning/reminder workflows on overdue buckets; supplier statement import.
- Full bank feed import (CSV/OFX) on top of the statement-line model.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/finance/bank-reconciliation/lines/:lineId` — single bank statement line.
