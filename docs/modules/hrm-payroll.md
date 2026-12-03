# modules-hrm-payroll (HRM)

**Group:** people · **Notion:** modules-hrm-payroll · **REST base:** `/api/v1/orgs/:orgId/hrm`

## Mission

Own the people master data and the monthly payroll: departments,
positions, employees (optionally linked to a user-accounts login via
`userId`), employment contracts, attendance, leave, and payroll runs
that post their cost into the accounting ledger.

## Notion scope mapping

- Core scope (HRM cards): department/position master data; employee
  records with a per-tenant unique code; contracts (type, base salary,
  allowances, overtime rate); attendance check-in/out per day; leave
  requests (draft → approved/rejected, paid vs unpaid); payroll runs
  producing one payslip per employee; posting to accounting and paying
  the run.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/hrm-payroll.test.ts` and the cross-module flow in
  `tests/contract/batch3-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Payroll model (reduced — read before trusting the numbers)

- Insurance base = contractual base salary. Employee: BHXH 8% + BHYT
  1.5% + BHTN 1% (10.5%). Employer: BHXH 17.5% + BHYT 3% + BHTN 1%
  (21.5%), an extra employer cost, never deducted from the employee.
- PIT: standard 7-bracket progressive monthly table, personal
  deduction 11,000,000 VND/month. Dependent deductions, the insurance
  salary cap, annual finalisation and non-resident rules are NOT
  modelled.
- Unpaid leave deducts baseSalary / workingDays per day (default 26
  working days); paid leave does not deduct. Overtime hours come from
  attendance beyond 8h/day (or an explicit run adjustment) at the
  contract's flat hourly rate (derived as base / (days × 8) × 1.5 when
  the contract sets none).
- Posting a run: Dr 642 = gross + employer insurance; Cr 334 = net pay;
  Cr 338 = employee + employer insurance; Cr 3335 = PIT. Accounts
  334/338/3335 are ensured per tenant via accounting's `createAccount`
  (the finance/133 pattern); if one cannot be ensured its amount folds
  into 334 so the entry always balances. Paying: Dr 334 / Cr 111.
- One run per period per tenant: re-creating is rejected (409),
  re-posting a posted run is a safe no-op, and the journal itself is
  idempotent by (referenceType, run id).

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Posts journals via | modules-accounting | `postEntry` with references `payroll-run` / `payroll-payment` |
| References | modules-user-accounts | employee `userId` link only — accounts stay owned by user-accounts |
| Emits events | — | `hrm.employee-created`, `hrm.payroll-posted`, `hrm.payroll-paid` (stable event ids) |
| Consumed by | modules-performance, modules-projects-tasks | employee master data read through `HrmPayrollService` |
| Audits to | modules-audit-activity | department, employee, contract, leave and payroll actions append to the shared AuditStore |

## Remaining work

- Persistent (PostgreSQL) HrmPayrollStore behind the existing interface.
- Dependent deductions, insurance salary cap and annual PIT
  finalisation in the payroll model.
- Shift calendars and holiday calendars for attendance/overtime.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/hrm/positions/:positionId` — single position.
- GET `/api/v1/orgs/:orgId/hrm/contracts/:contractId` — single contract.
- GET `/api/v1/orgs/:orgId/hrm/leave-requests/:leaveId` — single leave request.
