# modules-performance (PERF)

**Group:** people · **Notion:** modules-performance · **REST base:** `/api/v1/orgs/:orgId/performance`

## Mission

Run the review rhythm of the company: cycles (quarter/year), goals and
KPIs per employee, self + manager assessments, a weighted final score
with a rating band, and the per-employee review history.

## Notion scope mapping

- Core scope (PERF cards): review cycles with draft/open/closed
  lifecycle; goals/KPIs attached to HRM employees with weights;
  self-assessment and manager review (overall score and/or per-goal
  scores); completion computing the final score and rating; history
  per employee.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/performance.test.ts` and the cross-module flow in
  `tests/contract/batch3-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Scoring model

- Goal score = weight-averaged per-goal manager scores (weights are
  normalised, they do not need to sum to 100).
- Final score = goals 70% + manager overall score 30% when both exist;
  otherwise whichever exists. The self-assessment is recorded but never
  counted.
- Rating bands (configurable thresholds): >= 90 `outstanding`,
  >= 75 `good`, >= 60 `meets`, below `needs-improvement`.
- A completed review is frozen: completing or editing it again is
  rejected (409), so the history stays trustworthy.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Validates against | modules-hrm-payroll | employee existence read through `HrmPayrollService` |
| Emits events | — | `perf.review-completed` (stable event id = review id) |
| Audits to | modules-audit-activity | cycle, goal and review actions append to the shared AuditStore |

## Remaining work

- Persistent (PostgreSQL) PerformanceStore behind the existing interface.
- Calibration sessions and 360-degree feedback.
- Rating distribution analytics for HR.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- GET `/api/v1/orgs/:orgId/performance/goals/:goalId` — single goal.
