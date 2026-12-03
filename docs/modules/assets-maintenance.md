# modules-assets-maintenance (AST)

**Group:** industry · **Notion:** modules-assets-maintenance · **REST base:** `/api/v1/orgs/:orgId/assets`

## Mission

Know what the business owns, what it is still worth, and when it
needs care: an asset register with straight-line depreciation,
recurring maintenance schedules that announce themselves when due,
and work tickets that record the care actually delivered.

## Notion scope mapping

- Core scope (AST cards): asset register (code unique per tenant,
  category, purchase date and price, useful life in months, optional
  HRM department and location); straight-line depreciation computed
  over whole calendar months — monthly charge = price / life, the
  final month absorbing the rounding remainder so the book value
  lands exactly on zero; retirement that freezes the register entry
  and announces the remaining book value; maintenance schedules
  (interval in months) with a due check that emits
  `ast.maintenance-due` exactly once per due date; work tickets
  (reported → in-progress → done) with an HRM assignee and a recorded
  cost, where completing a scheduled ticket rolls its schedule
  forward one interval from the completion time.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/assets-maintenance.test.ts` and
  `tests/contract/batch4a-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Validates ownership via | modules-hrm-payroll | `getDepartment` for the owning department, `getEmployee` for ticket assignees |
| Emits events | — | `ast.maintenance-due`, `ast.asset-retired` |
| Audits to | modules-audit-activity | asset, schedule and ticket actions |

## Remaining work

- Persistent (PostgreSQL) AssetsMaintenanceStore behind the existing interface.
- Depreciation postings into ACC (Dr expense / Cr accumulated depreciation) per period.
- Asset transfer between departments with history; QR/barcode labels for field checks.
