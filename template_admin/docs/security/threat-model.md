# Threat model and security review (ARCH-08)

*Ghi chú tiếng Việt: Mô hình mối đe dọa và rà soát bảo mật.*

Scope: `modules-architecture-operations` platform surface — API, worker,
sessions, tenant data, logs/traces, backups.

## Assets and trust boundaries

- Tenant business data in PostgreSQL (boundary: tenant scope on every query).
- Session tokens (boundary: client → API; tokens are opaque, SHA-256 at rest).
- Logs, traces and metrics (boundary: may be read by operators; must never
  become a side channel for secrets or customer PII).
- Backups (boundary: encrypted storage, named-operator access only).

## Threats and controls

| Threat | Control in code/process |
| --- | --- |
| Cross-tenant data leak via crafted `orgId` | Session is bound to one tenant; `SessionGuard` compares session tenant with the route param; `assertSameTenant`/`scopeToTenant` in `@mer/backend-platform`; contract test `tests/contract/tenant-isolation.test.ts` |
| Handler reachable without a permission | Global guard denies handlers with no permission metadata; every controller declares `SetMetadata(...)` |
| Secret/PII leakage into logs or traces | `redactRecord`/`redactText` in the structured logger and trace store; metrics reject sensitive label keys; contract tests in `tests/contract/tracing.test.ts` |
| Trace lookup abused to peek at another tenant's transaction | `TraceStore` is keyed by `(tenantId, correlationId)`; other tenants get not-found/403; contract test covers it |
| Token theft/replay | Tokens hashed at rest, expiry enforced in the session query, 32–256 char bearer format check |
| Duplicate writes on client retry | `Idempotency-Key` required on retryable write endpoints (`requireIdempotencyKey`) |
| Supply-chain compromise | Lockfile-pinned installs (`--frozen-lockfile`); dependency scanning below |
| Backup theft or silent corruption | Encryption at rest, checksums recorded, monthly restore drill (`backup-restore.md`) |

## Dependency scanning

- Before each release: run `pnpm audit` and record the result in the
  release ticket; critical/high findings block the release unless a
  documented exception with an expiry date is approved by the tech lead.
- Review new direct dependencies in PRs (owner, maintenance status,
  license). No new dependency without a stated need.

## Access review (quarterly)

- List operators with production, database and backup access; remove
  access that is no longer needed; confirm session/permission tables match
  the current team roster.
- Re-run the permission contract tests (`tenant-isolation`, `tracing`) and
  record the run in the review note.

## Incident handling

Follow `docs/runbooks/incident-response.md`. Security incidents (suspected
cross-tenant exposure, token leak, backup access anomaly) are always
severity 1.
