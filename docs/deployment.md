# MER — Deployment Guide (FED-05)

The consolidated operator guide for the whole MER stack. It is grounded
in the files that actually ship in this repository:

- `compose.yaml` — development stack
- `compose.prod.yaml` — production overrides (only Nginx publishes ports)
- `docs/data-safety.md` — the data-survival contract (read it first)
- `docs/runbooks/deployment-docker-ssl.md` — first-boot + SSL runbook
- `docs/runbooks/backup-restore.md` — backup/restore procedures
- `docs/runbooks/smoke-test.md` — post-deploy verification (FED-04)

This document ties them together; where a detail lives in a runbook,
follow the runbook — this guide does not duplicate step-by-step
commands that would drift.

## 1. Topology

Production (`docker compose -f compose.yaml -f compose.prod.yaml`):

| Service   | Role                                             | Published ports |
|-----------|--------------------------------------------------|-----------------|
| `nginx`   | Reverse proxy + TLS termination + `/uploads/`    | host 18080, 18443 (only) — env `MER_HTTP_PORT` / `MER_HTTPS_PORT` |
| `frontend`| Next.js admin UI (Velzon-based, `frontend/`)     | —               |
| `web`     | Storefront                                       | —               |
| `api`     | NestJS REST API (ARCH-03)                        | —               |
| `worker`  | Outbox / background jobs                         | —               |
| `migrate` | One-shot DB migrations, runs before `api`        | —               |
| `db`      | PostgreSQL on named volume `mer-db`              | —               |
| `certbot` | Let's Encrypt issue + 12h renewal loop           | —               |
| `pgadmin` | DB admin UI, profile `admin` only (see §5)       | —               |

Domains (see MEMORY/project decisions): apex `mercms.shop` is the
storefront (`www` redirects to apex); `admin.mercms.shop` serves the
admin UI, `api.mercms.shop` the REST API, `docs.mercms.shop` the
documentation. Admin/API subdomains are kept out of the Google index
(noindex + robots); docs may be indexed. The platform-seo settings
screen mirrors these values — keep the two in sync.

**Shared-VPS port isolation:** the production VPS also hosts another
project whose stack owns host 80/443, so MER never binds them. The
nginx container still listens on 80/443 *inside* the stack, but
compose publishes it on the host ports `MER_HTTP_PORT` /
`MER_HTTPS_PORT` (defaults **18080** / **18443**, set in `.env` — see
`.env.production.example`). The host's front proxy (the panel's
nginx) terminates the public 80/443 for the five mercms.shop hosts
and forwards to those ports with Host/SNI preserved; the domain
runbook (`docs/runbooks/domain-mercms-shop.md`, Step 4–5) has the
forwarding expectation and the direct `--resolve` checks against
18443 for bypassing the proxy while debugging. On a dedicated VPS,
setting `MER_HTTP_PORT=80` / `MER_HTTPS_PORT=443` restores direct
exposure with no other change. The localhost debug ports follow the
same "unusual port" rule in the base stack: API `127.0.0.1:13001`,
web `127.0.0.1:13000`, pgAdmin `127.0.0.1:15050`.

## 2. Data safety (non-negotiable)

From `docs/data-safety.md` — the lessons of a lost-uploads incident on
a sister project, applied here from day one:

- **Uploads live outside the git tree and outside container layers**,
  on the host bind mount `${MER_UPLOADS_DIR:-/www/wwwroot/mer-uploads}`.
  The API/worker write there; Nginx serves it read-only at `/uploads/`.
  A rebuild, `docker compose down`, or a git pull can never delete an
  uploaded file.
- **The database lives in the named volume `mer-db`.** Never run
  `docker compose down -v` in production — `-v` deletes the volume.
- **Never store uploads in the repository** (no `public/uploads`, no
  committing user files) and never in a container's writable layer.
- Backups are taken **before** migrations, in the order: database →
  uploads → code (see the backup runbook).

## 3. First deployment

Follow `docs/runbooks/deployment-docker-ssl.md` end to end:

1. Point DNS for the apex + `admin`/`api`/`docs` subdomains at the host.
2. Create the production `.env` (secrets via the compose `:?` guards —
   a missing required secret fails fast instead of booting insecure).
3. Ensure the uploads directory exists on the host
   (`/www/wwwroot/mer-uploads`, writable by the API/worker containers).
4. Issue the first certificate (certbot standalone flow in the runbook),
   then `docker compose -f compose.yaml -f compose.prod.yaml up -d`.
5. Verify with the smoke test (§7) before announcing the deploy.

## 4. SSL / certificates

- Certificates live in the `mer-letsencrypt` volume; the ACME webroot
  challenge is served from `mer-certbot-www`.
- `certbot` runs a 12-hour renewal loop. On renewal it touches the
  shared `mer-nginx-signal` volume; Nginx watches that signal and
  reloads, so renewed certificates are picked up without downtime.
- To check status: `docker compose ... logs certbot` and confirm the
  served certificate dates via the smoke test's TLS check.
- Do not bind-mount host certificate directories into the containers —
  the named volumes above are the single source of truth.

## 5. pgAdmin (database administration)

- pgAdmin is behind the compose profile `admin` and is **not**
  published on any host port. Start it only when needed:
  `docker compose -f compose.yaml -f compose.prod.yaml --profile admin up -d pgadmin`
- Reach it through an SSH tunnel from your workstation
  (`ssh -L 15050:127.0.0.1:15050 <host>`) — the runbook has the exact
  command. Never expose pgAdmin publicly.

## 6. Upgrade & rollback

Upgrade:

1. Back up (database → uploads → code), per the backup runbook.
2. `git pull` on the deploy branch; review migrations that will run.
3. `docker compose -f compose.yaml -f compose.prod.yaml build`
4. `docker compose -f compose.yaml -f compose.prod.yaml up -d`
   (the `migrate` one-shot runs before `api` starts).
5. Run the smoke test (§7). If it fails, roll back (below).

Rollback:

1. Check out the previous release commit/tag.
2. Rebuild and `up -d` again. Uploads and the DB volume are untouched
   by this — they never live in the image or the git tree.
3. If a migration must be reverted, restore the pre-upgrade database
   backup per `docs/runbooks/backup-restore.md` — do not hand-edit
   migration state.

## 7. Verification after every deploy

Run `scripts/smoke-test.sh` (see `docs/runbooks/smoke-test.md` for the
full checklist, including the frontend route sweep that needs a
browser). The script checks health endpoints, key public routes, the
admin login page and the TLS certificate; it exits non-zero on the
first failure class. A deploy is not "done" until the smoke test
passes on the live environment.

Note on the frontend healthcheck: the compose probe tries
`/admin/login` first and then `/login`, passing if either returns OK.
The login page lives at `/admin/login` only when the `/admin` basePath
was applied at build time (`NEXT_PUBLIC_BASE_PATH`); the current
production build serves it at `/login`, so a single-path probe against
`/admin/login` reported the healthy app as unhealthy and blocked
nginx from starting.

Note on nginx upstreams: every proxy location resolves its api/web/
frontend container through Docker DNS at request time (`resolver
127.0.0.11` + a variable `proxy_pass`, the same pattern the docs vhost
uses) — there are no static `upstream {}` blocks, so recreating a
service container (which gives it a new IP) never requires an nginx
restart.

## 8. API documentation (Swagger)

The API exposes its OpenAPI document from the running `api` service;
the Swagger UI is served behind the API subdomain in non-production
environments. Do not commit a generated `swagger.json` snapshot as
documentation — it drifts; link to the live document instead.

