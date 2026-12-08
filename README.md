# MER-ERP

An all-in-one ERP for growing businesses — from a single shop to chains,
SMEs and multi-entity groups — in one system, so a business never has to
switch software as it grows. Sales, inventory, purchasing, accounting, HR
and payroll, projects and industry workflows share one master-data set and
one audit trail.

Planned in Notion (MER-ERP delivery cockpit); this repository holds the
code: a pnpm + TypeScript monorepo with a NestJS-style modular backend.

## Architecture at a glance

- **19 backend modules in 7 group folders** under
  `packages/backend-modules/src/groups/` — system, ecommerce, finance,
  sales, supply, people, operations. Each module owns its domain, exposes
  a full REST API (234 routes, ARCH-03 standard) and documents itself in
  [docs/modules/](docs/modules/).
- **Cross-module backbone:** modules never copy each other's data. They
  reference shared master data by id (product, customer, warehouse,
  account), emit domain events through a transactional **outbox**
  (`packages/backend-platform/src/events/`), write sensitive actions to
  the audit log, and carry one **correlation id** per request from the API
  through the outbox to the worker.
- **Apps:** `apps/api` (REST API), `apps/web` (Next.js), `apps/worker`
  (background jobs). Platform code (events, database, observability) lives
  in `packages/backend-platform`; contracts, generated API client, UI and
  i18n live in the other `packages/*`.

Full documentation index: **[docs/README.md](docs/README.md)**.

## Option 1 — Run the full stack with Docker Compose

The production-like stack. Only Nginx is reachable from outside
(ports 80/443); the API, web app and database stay on the internal
network.

**Requirements:** Docker with Compose **≥ 2.24** (the production overlay
uses the `!reset` YAML tag).

```bash
cp .env.production.example .env   # then fill in real secrets — startup
                                  # fails fast if a required secret is missing
docker compose -f compose.yaml -f compose.prod.yaml up -d --build
```

Migrations run before the API and worker start. Then provision TLS:

```bash
./infra/scripts/init-ssl.sh --staging   # dry-run against Let's Encrypt staging
./infra/scripts/init-ssl.sh             # real certificate
./infra/scripts/renew-ssl.sh --check    # exits 3 when < 30 days remain
```

Certificates renew automatically (certbot loop inside the stack signals
Nginx to reload). Full walkthrough, including the renewal design:
[docs/runbooks/deployment-docker-ssl.md](docs/runbooks/deployment-docker-ssl.md).

**Database admin (pgAdmin):** MER uses PostgreSQL, so the admin tool is
pgAdmin (phpMyAdmin only supports MySQL/MariaDB). It is behind the
`admin` profile and binds to localhost only:

```bash
docker compose --profile admin up -d pgadmin   # http://127.0.0.1:15050
```

On a server, reach it through an SSH tunnel — never publish it.

**Local development stack:** the base compose file plus the dev overlay
publishes the database on `127.0.0.1:5432` for host-side tools:

```bash
docker compose -f compose.yaml -f compose.dev.yaml up --build
# web: http://localhost:13000 · api health: http://localhost:13001/api/v1/health
```

## Option 2 — Run on localhost (no Docker)

For day-to-day development you can run everything directly on your
machine; Docker is only needed if you want it to provide PostgreSQL.

**Requirements:** Node **22.22.0** (see `.nvmrc`) and pnpm **10.28.2**
(the `packageManager` pinned in `package.json`).

```bash
pnpm install
cp .env.example .env    # DATABASE_URL points at localhost:5432 by default
```

Provide a PostgreSQL database in one of two ways:

- a local PostgreSQL install matching `DATABASE_URL` in `.env`, or
- just the database container from the dev stack, nothing else:
  `docker compose -f compose.yaml -f compose.dev.yaml up db`

Then, in separate terminals:

```bash
pnpm migrate     # apply database migrations
pnpm dev:api     # API on port 3001 (PORT env) — health: http://localhost:3001/api/v1/health
pnpm dev:web     # Next.js web app on http://localhost:3000
pnpm dev:worker  # background worker
```

## Everyday commands

```bash
pnpm test            # contract test suite (node --test over tests/contract)
pnpm build           # type-check + build the web app
pnpm format          # prettier — repo standard is tabWidth 4 (see .editorconfig)
pnpm client:generate # regenerate the API client after editing packages/contracts/openapi
```

Code formatting is uniform across the repo: **one indentation level is
4 spaces**, pinned by `.editorconfig` and `.prettierrc.json` (ARCH-20).

## Repository layout

| Path | Contents |
| --- | --- |
| `apps/` | `api`, `web`, `worker` |
| `packages/backend-modules/` | the 19 business modules, grouped in 7 folders |
| `packages/backend-platform/` | events/outbox, database, observability |
| `packages/contracts/`, `packages/api-client/` | OpenAPI contract + generated client |
| `packages/ui/`, `packages/i18n/`, `packages/tooling/` | shared UI, translations, tooling |
| `database/` | migrations (transactional, advisory-locked) |
| `infra/` | Nginx config, pgAdmin seed, SSL scripts |
| `tests/` | contract tests + e2e smoke scripts |
| `docs/` | all documentation — start at [docs/README.md](docs/README.md) |
