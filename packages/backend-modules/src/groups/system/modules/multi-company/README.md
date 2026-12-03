# modules-multi-company (GOV)

**Group:** system · **Notion:** modules-multi-company · **REST base:** `/api/v1/orgs/:orgId/companies`

## Mission

Govern the group structure inside one tenant: the registry of
subsidiaries and branches, who owns whom, the intercompany
transactions between them, and a reduced consolidated view of the
group's books.

## Notion scope mapping

- Core scope (GOV cards): company registry (code, name, tax code as
  text, status) with parent → child ownership links; intercompany
  transaction records (from/to company, type, amount, reference —
  record-only, with the mirror booking described for the counterparty's
  books); reduced consolidated reporting.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/multi-company.test.ts` and the cross-module flow in
  `tests/contract/batch3-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Consolidation limitations (important)

`consolidate(orgIds)` sums the trial balances of the given org ids
account by account through one `AccountingService`. That means:

- It only sees companies whose books live in the **same process and
  accounting store**. A subsidiary keeping its books in another
  deployment contributes nothing — cross-process consolidation needs
  a reporting pipeline, not this service call.
- It is a **gross sum**: intercompany sales/purchases/loans between
  group companies are NOT eliminated, so group revenue and balances
  are overstated by internal trade until an elimination step exists.
- Ownership percentages and minority interests are not modelled; the
  registry records parent links only.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Reads books via | modules-accounting | `getTrialBalance(orgId)` per consolidated org |
| Audits to | modules-audit-activity | registry and intercompany actions append to the shared AuditStore |

## Remaining work

- Persistent (PostgreSQL) MultiCompanyStore behind the existing interface.
- Intercompany elimination rules and ownership percentages.
- Cross-process consolidation fed by the reporting layer (batch-4).
