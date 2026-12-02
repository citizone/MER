# ADR-0002: Architecture & Operations decisions (modules-architecture-operations)

Status: Accepted · Date: 2026-12-02 · Extends ADR-0001 (foundation).
*Ghi chú tiếng Việt: Kiến trúc · REST API · bảo mật & vận hành.*

## Context

MER is a modular monolith that must stay operable by a small team while it
grows from a single shop to multi-entity tenants. ARCH-01 requires one
recorded decision per platform concern, with reasons and trade-offs.

## Decisions

| Concern | Decision | Why / trade-offs |
| --- | --- | --- |
| Frontend | Next.js App Router + TypeScript (per ADR-0001) | One framework for ERP + storefront; SSR only where SEO needs it. Trade-off: ERP screens stay client-heavy, storefront carries the SEO surface. |
| Backend shape | NestJS (Express) modular monolith; API and worker are two entry points of the same codebase | Clear module boundaries without microservice operations cost. Trade-off: scaling is vertical first; split only on measured bottlenecks. |
| Auth | Opaque session tokens, SHA-256 hashed at rest, expiry, bound to exactly one tenant; per-handler permission metadata | Simple to revoke, tenant binding is enforced in `SessionGuard`. Trade-off: a DB lookup per request; acceptable at current scale, cache later if metrics demand it. |
| ORM / data | TypeORM + PostgreSQL, `synchronize: false`, explicit migrations only | Schema changes are reviewable and reversible. Trade-off: more upfront migration work than auto-sync. |
| Migrations | Numbered migrations under `database/migrations`, run via `pnpm migrate`; validated in the release runbook before deploy | One migration path for every environment. |
| Deployment | Container images built from the monorepo, deployed to staging then production with manual approval; rollback = redeploy previous image + migration rollback plan | Matches team size; no GitHub Actions workflows are used in this repo by owner decision — the release runbook + package scripts are the pipeline contract. |
| Storage | Object storage behind an adapter; S3-compatible when the first file-heavy feature lands (per ADR-0001) | Avoids premature vendor lock-in. |
| Queue / jobs | Transactional outbox first; Redis/BullMQ when the first integration job lands. Every job carries an outbox envelope `(correlationId, tenantId, type, payload)` | Keeps ordering/audit guarantees of the outbox while tracing works end to end today via `runTracedJob`. Trade-off: poller latency until BullMQ arrives. |
| Observability | Structured JSON logs with mandatory redaction, correlation id from API → outbox → worker, in-memory `TraceStore` behind a stable interface, tenant-labelled counters | One id finds a whole transaction; the store interface allows a PostgreSQL/OTLP implementation later without changing callers. |
| i18n | Dictionary-based messages in `@mer/i18n` (`en`, `vi`), identical key sets enforced by contract test | Cheap, type-safe, no runtime dependency. |
| SEO | Public storefront is the only indexable surface; ERP is `noindex` (see `packages/ui/src/seo.ts`) | Prevents private app screens leaking into search indexes. |

## Consequences

- Every new module follows the catalog layout (`domain/`, `application/`,
  `infrastructure/`, `presentation/http/`, `public.ts`) and registers in
  `packages/backend-modules/src/public.ts`.
- API handlers must declare a permission via `SetMetadata`; the global
  `SessionGuard` denies handlers without one.
- Breaking any decision above requires a superseding ADR.
