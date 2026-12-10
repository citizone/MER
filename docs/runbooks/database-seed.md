# Database seed & store persistence

MER has **no frontend mock mode**. The admin always talks to the real
API and shows honest empty/error states. Demo data lives in Postgres,
seeded from `seed-data/*.json` through the real domain services.

## Persistence foundation (migration 008)

Module stores are durable via JSONB snapshots in `mer_store_snapshots`
(one row per registered store, `<module>:<StoreClass>`):

- Every `InMemory*` store (plus `AuditStore`, `OutboxStore`,
  `TraceStore`, `RedirectRegistry`, `MetricsRegistry` and a few
  stateful services) is registered in its Nest module factory with
  `registerPersistentStore(...)` from `@mer/backend-platform`.
- `apps/api/src/main.ts` hydrates all registered stores from the
  database before listening, then write-throughs mutations on a
  debounced hash-diff loop (`MER_STORE_FLUSH_MS`, default 2000 ms)
  and flushes on SIGTERM/SIGINT.
- Serialization round-trips Maps/Sets/Dates/plain data; wiring
  (functions, class instances such as event handlers) is never
  persisted or clobbered.
- Catalog products/variants and `api_sessions` keep their dedicated
  tables. Trade-off: snapshots are one JSONB document per store, not
  normalized per-entity tables — no data loss on restart today, hot
  modules can graduate to real tables later. Assumes a single API
  writer process (last-write-wins per store).

Apply with the normal migration flow:

```bash
pnpm migrate          # or pnpm migrate:local
```

The API also creates the snapshot table if missing, so a deploy that
forgets migrations still persists.

## Seeding demo data

```bash
pnpm migrate && pnpm db:seed        # local laptop mode: pnpm db:seed:local
```

`database/seed.ts` boots the Nest application context, hydrates
existing snapshots, then seeds a demo org (slug `mer-demo`) from
`seed-data/*.json` through the domain services — companies, catalog
products/variants, warehouses + opening inventory, CRM customers,
HRM departments/positions/employees, POS orders (full checkout) and
web/marketplace orders (omnichannel import) — and flushes snapshots
back to Postgres. The running API picks the data up on next start
(or immediately if seeded before first boot).

**Idempotent:** every entity is existence-checked by natural key, so
re-running creates nothing twice and prints `created` vs `skipped`
counts.

**Safety (mirrors `pnpm db:reset`):**

- `DATABASE_URL` must be set, otherwise the seeder refuses.
- With `NODE_ENV=production` it refuses unless
  `MER_SEED_ALLOW_PRODUCTION=yes` is set explicitly.
- The demo owner account is provisioned with a generated password
  that is never printed or stored; sign in with a real account
  (`BOOTSTRAP_*` first-run bootstrap or invite flow). There is no
  default password.

Optional overrides: `MER_SEED_ORG_SLUG`, `MER_SEED_ORG_NAME`,
`MER_SEED_OWNER_EMAIL`.

**Seed into the admin's org:** by default data lands in a separate
`mer-demo` org, while the admin signs in to the bootstrap org
(`NEXT_PUBLIC_MER_ORG_ID`) — the dashboard then shows empty widgets.
Set `MER_SEED_ORG_ID=<bootstrap org uuid>` to seed into that existing
org instead (the tenant must already exist). The seeder also creates
reporting definitions, BI KPI definitions and a low-stock alert rule
there; their values are computed live from the seeded POS/inventory/
accounting data, so reporting metrics/alerts, BI KPIs and the
executive overview return real rows.

Not seeded (no owning service surface yet): `promotions.json`,
`cashflow.json`, `brands.json`, `categories.json` taxonomy files.
