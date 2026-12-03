# modules-architecture-operations

Architecture, REST API, Security & Operations · *Ghi chú tiếng Việt: Kiến trúc · REST API · bảo mật & vận hành.*

This module standardizes architecture, API contracts, testing and operations
for every MER development team. Platform primitives live in
`@mer/backend-platform`; this module owns the operations-facing surface
(trace lookup endpoint, permissions, runbooks).

## Structure

- `architecture-operations.module.ts` — NestJS module wiring.
- `application/get-trace.ts` — tenant-scoped trace lookup use case.
- `presentation/http/traces.controller.ts` — `GET /api/v1/orgs/:orgId/traces/:correlationId`,
  requires permission `architecture-operations.trace.read`.
- `presentation/http/permission.ts` — permission metadata key (same pattern as catalog).
- Platform code: `packages/backend-platform/src/api-standard.ts` (ARCH-03),
  `packages/backend-platform/src/tenant.ts` (ARCH-04),
  `packages/backend-platform/src/observability/` (ARCH-06).

## Decisions and runbooks

- ADR: `docs/adr/0002-architecture-operations.md` (ARCH-01)
- CI/CD and release: `docs/runbooks/ci-cd-release.md` (ARCH-05)
- Backup/restore: `docs/runbooks/backup-restore.md` (ARCH-07)
- Security: `docs/security/threat-model.md`, `docs/runbooks/incident-response.md` (ARCH-08)
- i18n standard: `docs/standards/i18n-standard.md` (ARCH-09)

## Development

```bash
pnpm install
pnpm test          # contract tests, includes tests/contract/tracing.test.ts
pnpm build         # typecheck + web build
pnpm dev:api       # API on PORT (default 3001)
pnpm dev:worker    # worker context; jobs run through runTracedJob
```

Seed/config notes: the module needs no extra seed data. It reads the shared
`DATABASE_URL`/`PORT` environment used by the whole monorepo, and the trace
store is in-memory until a persistent (PostgreSQL/OTLP) implementation lands
behind the same `TraceStore` interface.

## Implementation checklist (Notion cards NC01–NC05 for ARCH-06)

- [x] **ARCH-NC01 — Data & API design:** correlation id created at the API edge;
  `OutboxEnvelope` carries `(correlationId, tenantId, type, payload)`; trace
  query contract is `TraceView { steps[], totalDurationMs, lastError? }`.
- [x] **ARCH-NC02 — Main flow:** API step → outbox step → worker step
  (`runTracedJob` in `apps/worker/src/traced-job.ts`) recorded under one id;
  lookup endpoint returns steps in order.
- [x] **ARCH-NC03 — Exceptions & recovery:** failing steps are recorded with
  error code, redacted message and category (`data` vs `connection`);
  errors are rethrown so control flow and retries are unchanged.
- [x] **ARCH-NC04 — Tests & evidence:** `tests/contract/tracing.test.ts`
  covers the 3-point trace, log redaction and cross-tenant invisibility.
- [ ] **ARCH-NC05 — Pilot release & measurement:** enable trace lookup for the
  pilot tenant group, watch `api_requests_total`/error counters for two
  weeks, then decide rollout in the release runbook (operational step).

## ARCH-18 — Group folders & completed REST surface

This module now lives in the **system** group folder
(`packages/backend-modules/src/groups/system/modules/architecture-operations`);
the package root (`@mer/backend-modules`) re-exports the same names through
the group barrels, so consumers did not change. New read endpoints:

- `GET /api/v1/orgs/:orgId/traces` — paginated trace list for the tenant,
  optional `from`/`to` window; permission `architecture-operations.trace.read`.
- `GET /api/v1/orgs/:orgId/operations/metrics` — metrics snapshot filtered
  to the tenant; permission `architecture-operations.read`.
- `GET /api/v1/orgs/:orgId/operations/modules` — the CORE-11 module
  registry (classification incl. code folder); permission
  `architecture-operations.read`.
