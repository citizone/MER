# modules-automation-api (AUT)

**Group:** system · **Notion:** modules-automation-api · **REST base:** `/api/v1/orgs/:orgId/automation`

## Mission

Open the ERP to machines safely: tenant API keys that are stored only
as hashes, webhook subscriptions fed by the domain-event outbox, and
simple automation rules that react to events with internal actions —
every fan-out recorded, replayable and loop-free.

## Scope

- **API keys**: creation returns the plain key (`mer_live_…`) exactly
  once; storage keeps only its SHA-256 hash plus a display prefix,
  scopes and a per-minute rate-limit setting. Verification is a hash
  lookup that stamps last use; unknown and revoked keys are refused
  identically (`API_KEY_INVALID`, 401). Revocation is idempotent.
- **Webhooks**: subscriptions name event types (validated against the
  platform event registry, or `*`) and a URL; the secret is stored as
  a hash. Delivery is a simulated dispatch recorded in a delivery
  ledger — no real HTTP leaves the process: a reachable URL succeeds
  on attempt 1 with a simulated 200, a URL containing `unreachable`
  fails after 3 attempts with a simulated 503. Successful deliveries
  emit `aut.webhook-delivered`. Deliveries are idempotent per
  (subscription, event id), so a redelivered envelope never produces
  a second record.
- **Rules**: trigger event type (registry-validated), an optional
  condition (dot-path payload field + eq/neq/gt/gte/lt/lte/contains),
  and one internal action — notification record, action-log entry, or
  a task created in projects-tasks through its service. Executions
  are logged with succeeded / skipped (condition unmet) / failed and
  are idempotent per (rule, trigger event); success emits
  `aut.rule-executed`.
- **Fan-out**: `registerOutboxHandlers` subscribes the module to the
  shared outbox (`*`); its own `aut.*` events are skipped so output
  can never loop back into input. The simulate endpoint
  (`POST /events/handle`) runs the exact same entry point.

## Notion scope mapping

- Core scope (AUT cards): API key lifecycle, webhook subscriptions +
  delivery ledger, automation rules + execution log — 17 REST routes.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/automation-api.test.ts` and
  `tests/contract/batch4b-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Subscribes to | backend-platform outbox | `registerOutboxHandlers` — every domain event fans out to subscriptions and rules |
| Creates tasks in | modules-projects-tasks | `createTask` for create-task rule actions, with side effects owned by AUT |
| Validates against | backend-platform event registry | subscription and rule event types must be registered domain events |
| Emits events | — | `aut.webhook-delivered`, `aut.rule-executed` |
| Audits to | modules-audit-activity | key, subscription and rule actions |

## Remaining work

- Persistent (PostgreSQL) AutomationApiStore behind the existing interface.
- Real webhook transport (signed HTTP POST with backoff) behind the delivery ledger.
- Rate-limit enforcement middleware for API keys, and key rotation.
