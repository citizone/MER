# modules-audit-activity

Audit & Activity · *Ghi chú tiếng Việt: Nhật ký kiểm toán & theo dõi hành vi.*

The append-only audit trail for MER: who did what, to which object, when,
from which request — with before/after diffs, a tamper-evident hash
chain, per-user behaviour timelines and retention tiering. Platform
primitives live in `packages/backend-platform/src/audit/`; this module
owns the read API and the shared `AuditStore` instance.

## Structure

- `audit-activity.module.ts` — NestJS wiring; provides and exports the
  shared `AuditStore` + `InMemoryAlertSink` so emitting modules (e.g.
  user-accounts) write into the same trail this module reads.
- `application/query-audit-log.ts` — `QueryAuditLogs` and
  `GetUserTimeline` use cases.
- `presentation/http/audit-logs.controller.ts` —
  `GET /api/v1/orgs/:orgId/audit-logs` (filters + pagination) and
  `GET /api/v1/orgs/:orgId/audit-logs/timeline/:userId`; both require
  permission `audit-activity.read`. Read-only by design.
- Platform code: `packages/backend-platform/src/audit/audit-event.ts`,
  `diff.ts`, `audit-store.ts`.

## Notion mapping (AUD-01..AUD-08)

- **AUD-01 — Event model & append-only store:** `AuditEvent` carries id,
  tenant, actor, action, object type/id, request & correlation ids,
  timestamp, before/after snapshots and metadata. The store has no
  update or delete API.
- **AUD-02 — Change diff:** `diffObjects(before, after)` returns
  `{field, from, to}` per changed field; sensitive keys and card/token
  patterns in free text are redacted with the observability redaction.
- **AUD-03 — Query:** filter by tenant, actor, action, object type/id
  and time range; pagination follows the platform api-standard
  (`parsePageQuery`/`paginate`), newest first.
- **AUD-04 — Behaviour timeline:** all events of one user inside a
  tenant, oldest first, paginated.
- **AUD-05 — Integrity:** per-tenant hash chain — each event stores the
  previous event's hash and its own SHA-256 over the canonical event;
  `verifyAuditChain` / `store.verifyChain` detect any edit, insertion
  or removal.
- **AUD-06 — Retention:** per-tenant policy (default 90 hot days).
  `applyRetention` only marks events `tier: 'cold'` (archival) — events
  are **never hard-deleted**, so the chain stays verifiable forever.
- **AUD-07 — Sensitive actions & alerts:** exports, permission changes,
  deletes and failed logins (`isSensitiveAction`) raise an alert through
  the `AlertSink` interface (in-memory implementation included).
- **AUD-08 — Read API:** the two endpoints above, guarded by
  `audit-activity.read`; other tenants' events are never returned.

## Implementation checklist (NC01–NC05)

- [x] **AUD-NC01 — Data & API design:** event schema, diff contract,
  hash-chain format, query/timeline contracts.
- [x] **AUD-NC02 — Main flow:** append with diff + chain, filtered
  query, user timeline endpoints.
- [x] **AUD-NC03 — Exceptions & recovery:** tamper detection via chain
  verification, redaction of sensitive fields, retention tiering
  without deletion.
- [x] **AUD-NC04 — Tests & evidence:** `tests/contract/audit-activity.test.ts`
  covers diff + redaction, chain pass/tamper-fail, timeline order,
  tenant isolation and append-only behaviour.
- [ ] **AUD-NC05 — Pilot release & measurement:** enable for the pilot
  tenant group, watch query latency and alert volume for two weeks,
  then decide rollout (operational step).

## Development

```bash
pnpm test   # includes tests/contract/audit-activity.test.ts
pnpm build
```

Seed/config notes: no extra seed data. The store is in-memory until the
PostgreSQL implementation lands behind the same `AuditStore` interface;
retention defaults can be overridden per tenant with
`setRetentionPolicy`.
