# modules-projects-tasks (PRJ)

**Group:** operations · **Notion:** modules-projects-tasks · **REST base:** `/api/v1/orgs/:orgId/projects`

## Mission

Deliver work as projects: a project carries a budget and milestones;
tasks are assigned to HRM employees (or user ids) with status, due
date and priority; time logs turn worked hours into project cost that
rolls up against the budget in the progress report.

## Notion scope mapping

- Core scope (PRJ cards): projects with per-tenant unique code, budget
  and status; tasks (todo → in-progress → done) with assignee, due
  date, priority and milestone; time logs per task; project cost =
  logged hours × hourly rate; progress report (% tasks done, hours
  used, cost vs budget).
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/projects-tasks.test.ts` and the cross-module flow in
  `tests/contract/batch3-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Rules worth knowing

- The hourly rate is snapshotted per time log: the log's explicit rate
  wins, otherwise the project's default rate applies; a log with no
  resolvable rate is rejected. Cost = minutes / 60 × rate (integer
  VND).
- A done task is frozen: no status change, no edits, no further time
  logs (409).
- A project completes only when every task is done; completing twice
  is a safe no-op. Completion publishes the final roll-up.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Validates against | modules-hrm-payroll | employee assignees/workers read through `HrmPayrollService` |
| Emits events | — | `prj.task-completed`, `prj.project-completed` (stable event ids) |
| Audits to | modules-audit-activity | project, task and time-log actions append to the shared AuditStore |

## Remaining work

- Persistent (PostgreSQL) ProjectsTasksStore behind the existing interface.
- Gantt/timeline views and task dependencies.
- Billing approved project time into finance receivables.

## REST additions (ARCH-22)

The ARCH-22 sweep exposed service capabilities that previously had no
route; the module surface is now fully REST-covered:

- POST `/api/v1/orgs/:orgId/projects/:projectId/milestones/:milestoneId/complete` — complete a milestone.
