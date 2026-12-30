# MER-ERP

An all-in-one ERP for growing businesses — from a single shop to chains,
SMEs and multi-entity groups — in one system, so a business never has to
switch software as it grows. Sales, inventory, purchasing, accounting, HR
and payroll, projects and industry workflows share one master-data set and
one audit trail.

Planned in Notion (MER-ERP delivery cockpit); this repository holds the
code: a pnpm + TypeScript monorepo with a NestJS-style modular backend.

## Architecture at a glance

- **Backend modules in group folders** under
  `packages/backend-modules/src/groups/`. Each module owns its domain and
  exposes a full REST API (ARCH-03 standard); the current module list,
  groups and route counts live in the module catalog code.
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

Documentation: **[template_admin/docs/README.md](template_admin/docs/README.md)**.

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
[template_admin/docs/runbooks/deployment-docker-ssl.md](template_admin/docs/runbooks/deployment-docker-ssl.md).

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

## Option 2 — Run on localhost, database on the VPS (no Docker on the laptop)

Day-to-day development mode: the apps run directly on your laptop
under Node, and the database is the isolated dev database `mer_dev`
in Docker on the VPS (`db.mercms.shop:15432`, TLS). The laptop needs
**only nvm + Node 22** (see `.nvmrc`) — no Docker, no PostgreSQL, no
WAMP. pnpm is activated through Corepack, which ships with Node.

```bash
git clone -b develop https://github.com/citizone/MER.git
cd MER
nvm install 22 && nvm use 22     # Windows: nvm-windows, new terminal after
node scripts/setup-local.mjs     # env files, template assets, deps, migrate
```

The setup script creates `.env.local` / `frontend/.env.local` (never
overwriting), syncs the `template_admin` binary assets, installs root
and frontend dependencies, and migrates `mer_dev`. The one manual
step: replace `CHANGE_ME` in `.env.local` with `MER_DEV_DB_PASSWORD`
from the VPS `.env`, then re-run
`node scripts/setup-local.mjs --skip-install`.

Then one command runs everything (Ctrl+C stops all):

```bash
pnpm dev
# storefront  http://localhost:13000
# API health  http://localhost:13001/api/v1/health
# admin       http://localhost:13002/
```

Demo data (no frontend mock mode — the admin always calls the real
API): `pnpm db:seed:local` seeds `seed-data/*.json` into a demo org
in the database through the domain services; module data persists in
Postgres across restarts. See `template_admin/docs/runbooks/database-seed.md`.

Laptop mode can never touch production data: the `mer_dev` role owns
only the `mer_dev` database and is locked out of production by both
privileges and `pg_hba.conf`. Full walkthrough (including the one-time
VPS setup): [template_admin/docs/runbooks/local-dev-laptop.md](template_admin/docs/runbooks/local-dev-laptop.md).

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
| `packages/backend-modules/` | the business modules, grouped in folders  |
| `packages/backend-platform/` | events/outbox, database, observability |
| `packages/contracts/`, `packages/api-client/` | OpenAPI contract + generated client |
| `packages/ui/`, `packages/i18n/`, `packages/tooling/` | shared UI, translations, tooling |
| `database/` | migrations (transactional, advisory-locked) |
| `infra/` | Nginx config, pgAdmin seed, SSL scripts |
| `tests/` | contract tests + e2e smoke scripts |
| `template_admin/docs/` | runbooks and core documentation — start at [template_admin/docs/README.md](template_admin/docs/README.md) |
