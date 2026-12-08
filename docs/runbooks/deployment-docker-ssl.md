# Runbook: Deployment with Docker, Nginx and SSL (ARCH-11..ARCH-17)

*Ghi chú tiếng Việt: Triển khai production · Docker Compose · Nginx · Let's Encrypt · pgAdmin.*

This runbook takes a fresh Linux host to a running production MER stack:
PostgreSQL + migrate + api + worker + web behind nginx with a Let's
Encrypt certificate that renews itself. Release *approval* flow (staging,
sign-off, rollback of application versions) stays in `ci-cd-release.md`;
this document owns the infrastructure mechanics.

## 0. Topology at a glance

```
internet ──80/443──> [host front proxy, shared VPS] ──18080/18443──> nginx ──/api/──> api:3001 ──┐
                      │                            ├── db:5432 (PostgreSQL)
                      ├─────/admin/──> frontend:3000 (admin console, Velzon)
                      ├─────/uploads/─> host dir /www/wwwroot/mer-uploads (ro)
                      └────────────> web:3000 ────┘   worker (jobs, outbox)
certbot ──webroot──> nginx /.well-known/acme-challenge/
pgAdmin (profile "admin") ── 127.0.0.1:15050 only, via SSH tunnel
```

Only nginx publishes ports in production, and even those are
env-parameterized: host `${MER_HTTP_PORT:-18080}` /
`${MER_HTTPS_PORT:-18443}` → container 80/443. The unusual defaults
let MER share a VPS with another stack that owns host 80/443 — the
host's front proxy terminates the public ports and forwards the
mercms.shop hosts to 18080/18443. On a dedicated VPS set
`MER_HTTP_PORT=80` / `MER_HTTPS_PORT=443` in `.env` and nginx is
exposed directly (the front-proxy hop disappears). api/web/db have
no host ports (`ports: !reset []` in `compose.prod.yaml`); everything
talks over the internal `mer-cms-net` bridge network. Container logs use
the `json-file` driver with rotation (10 MB × 3 files) so disks
cannot fill with logs.

## 1. Prepare the server and DNS

1. Install Docker Engine + the Compose v2 plugin (**≥ 2.24** required).
2. Point DNS **A/AAAA records for `$DOMAIN` and `www.$DOMAIN`** at the
   server and wait for propagation — `init-ssl.sh` checks this and
   refuses to continue on a mismatch (`--force` overrides).
3. Open firewall ports 22 (SSH) plus the two MER host ports
   (`MER_HTTP_PORT` / `MER_HTTPS_PORT`, defaults 18080/18443). On a
   shared VPS, public 80/443 belong to the host's front proxy — MER
   itself must not try to bind them.
4. Clone the repo and check out the release commit.

## 2. Create the environment file (secrets, ARCH-17)

```bash
cp .env.production.example .env
chmod 600 .env
# edit .env: real DOMAIN, SSL_EMAIL, and long random passwords
```

Rules: `.env` lives only on the server, is git-ignored (`.gitignore`
blocks `.env*` except the `*.example` templates), and is never pasted
into tickets or chat. Production compose *aborts* if `POSTGRES_PASSWORD`,
`DOMAIN` or `PGADMIN_DEFAULT_PASSWORD` are missing (`:?` interpolations),
so a forgotten `.env` fails loudly instead of booting with defaults.

**Rotating a secret:** edit `.env`, then recreate the service
(`docker compose -f compose.yaml -f compose.prod.yaml up -d --force-recreate api worker`).
For `POSTGRES_PASSWORD` the database itself must agree:
`docker compose ... exec db psql -U mer -c "ALTER USER mer PASSWORD '<new>'"`
*before* recreating the app services, or they will fail to connect.

## 3. First boot (before SSL)

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d db migrate api worker web
docker compose -f compose.yaml -f compose.prod.yaml ps
```

Migrations run once via the `migrate` service; api/worker/web wait for it
(`service_completed_successfully`) and for the db healthcheck.

## 4. Issue the first certificate (ARCH-14)

nginx cannot start before a certificate exists (its 443 block references
the cert files), and certbot cannot validate before nginx serves the
challenge — `init-ssl.sh` breaks the cycle with a 1-day dummy cert:

```bash
./infra/scripts/init-ssl.sh            # add --staging to rehearse against
                                       # the Let's Encrypt staging CA
```

What it does: DNS preflight → dummy self-signed cert in the
`mer-cms_mer-letsencrypt` volume → start nginx → delete dummy → request the real
cert for `$DOMAIN` + `www.$DOMAIN` via webroot → reload nginx.

## 5. Start the full stack and verify

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d
docker compose -f compose.yaml -f compose.prod.yaml ps        # all healthy
curl -fsS https://$DOMAIN/api/v1/health                       # API via nginx
curl -fsSI https://$DOMAIN/ | head -n1                        # web via nginx
curl -fsS http://$DOMAIN/ -o /dev/null -w '%{http_code}\n'    # expect 301
./infra/scripts/renew-ssl.sh --check                          # cert > 30 days
tests/e2e/infra-smoke.sh                                      # static checks
```

## 6. Certificate renewal (ARCH-15)

Automatic: the `certbot` service runs `certbot renew` every 12 hours.
On a successful renewal its deploy hook drops a flag file into the shared
`mer-cms_mer-nginx-signal` volume; the nginx container notices within a minute
and reloads gracefully — no dropped connections, no host cron needed.

Manual / monitoring hooks:

```bash
./infra/scripts/renew-ssl.sh           # renew now (if due) + reload + check
./infra/scripts/renew-ssl.sh --check   # exit 3 if < 30 days left, 4 if unreadable
```

To alert from the host scheduler instead, run `--check` daily, e.g. cron:

```cron
17 4 * * * cd /opt/mer && ./infra/scripts/renew-ssl.sh --check || mail -s "MER cert expiring" ops@example.com
```

or a systemd oneshot service + daily `.timer` executing the same command.

## 7. pgAdmin (ARCH-16)

MER uses PostgreSQL, so database administration is **pgAdmin** —
phpMyAdmin only supports MySQL/MariaDB and is deliberately not installed.

```bash
docker compose -f compose.yaml -f compose.prod.yaml --profile admin up -d pgadmin
ssh -L 15050:127.0.0.1:15050 user@server      # from your workstation
# open http://localhost:15050, log in with PGADMIN_DEFAULT_EMAIL/PASSWORD
```

The `db` server is pre-registered (`infra/pgadmin/servers.json`); pgAdmin
asks for the PostgreSQL password (`POSTGRES_PASSWORD`) on first connect.
pgAdmin binds localhost only — never publish port 15050.

## 8. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| nginx exits: `cannot load certificate` | Cert not issued yet, or the `mer-cms_mer-letsencrypt` volume was wiped. Re-run §4 (`init-ssl.sh` recreates the dummy and re-issues). |
| nginx runs but serves nothing (no vhosts, empty logs) | The rendered `conf.d/mer.conf` is missing. The wrapper command renders it explicitly and runs `nginx -t` before starting, so recreate the container (`up -d --force-recreate nginx`) and check `docker exec mer-cms-nginx ls /etc/nginx/conf.d/`. |
| certbot: DNS problem / NXDOMAIN / wrong IP | Records for `$DOMAIN`/`www.$DOMAIN` missing or not propagated. Fix DNS, wait, re-run `init-ssl.sh`. Use `--staging` while debugging to avoid Let's Encrypt rate limits. |
| `port is already allocated` on 18080/18443 | Another process holds the MER host ports (`MER_HTTP_PORT`/`MER_HTTPS_PORT`). Find it with `ss -ltnp`; either free the port or pick different values in `.env`. (On a shared VPS, host 80/443 belonging to the other project's front proxy is expected — MER must not bind them.) |
| api/web unhealthy in `docker compose ps` | Read their logs (`docker compose ... logs api`); the healthchecks probe `/api/v1/health` and `/` with node `fetch` from inside the container. |
| 502 from nginx on /api/ | api container down or still starting; nginx starts only after api/web report healthy (`depends_on: service_healthy`). |
| `POSTGRES_PASSWORD must be set` on `up` | `.env` missing or incomplete — see §2. This is intentional. |
| Certificate renewed but site serves the old one | The reload signal was missed: `docker compose ... exec nginx nginx -s reload`. |

## 9. Rollback

Infrastructure changes are files in this repo: revert the offending
commit, then
`docker compose -f compose.yaml -f compose.prod.yaml up -d --build`.
Application rollback (previous image/version + migration notes) is in
`ci-cd-release.md` §5. Database restore is in `backup-restore.md`.
Named volumes (`mer-cms_mer-db`, `mer-cms_mer-letsencrypt`, `mer-cms_mer-pgadmin`) survive
`docker compose down`; never use `down -v` outside a deliberate wipe.

## Known limits (read before optimising)

- The runtime image ships TypeScript sources and runs them via `tsx`
  (root scripts `dev:api` / `dev:worker`); it is therefore larger than a
  compiled-JS image and keeps devDependencies. Compiling the entry points
  to plain JS is an application change (ARCH-02/ARCH-03 territory) and
  must land before the Dockerfile can prune to production deps only.
- One host, one replica per service. Horizontal scaling is an ADR-0002
  "split on measured bottlenecks" step, not a compose edit.

## 10. Frontend admin

The admin console lives in `frontend/` (scaffolded from the Velzon
template in `template_admin/`, which remains the UI/UX standard) and
ships as the `frontend` service, defined in `compose.prod.yaml` and built
by `frontend/Dockerfile` (multi-stage: `npm ci` → `next build` →
`next start`, non-root, port 3000). On a fresh clone, run
`bash frontend/scripts/sync-template-assets.sh` once before the first
build — it mirrors the template's binary assets (fonts, images) that are
not duplicated into `frontend/` in git.

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d --build frontend
curl -fsSI https://$DOMAIN/admin/login | head -n1     # admin via nginx
```

Key facts:

- **Routing:** nginx proxies `/admin/` to `frontend:3000`. The app is
  built with `basePath=/admin` (`NEXT_PUBLIC_BASE_PATH`, wired through
  `frontend/next.config.js`), so no path rewrite is needed and the
  existing `$DOMAIN` + `www.$DOMAIN` certificate covers it — no extra
  subdomain or certificate.
- **Build-time env:** `NEXT_PUBLIC_MER_API_URL`,
  `NEXT_PUBLIC_USE_MOCK`, `NEXT_PUBLIC_MER_ORG_ID` and
  `NEXT_PUBLIC_BASE_PATH` are inlined into the client bundle at build time
  (see `.env.production.example`). Changing any of them requires
  `--build frontend`; a container restart is not enough.
- **API access:** the browser calls the public API origin
  (`https://$DOMAIN/api/v1`) — the same nginx `/api/` route as the web app.
  The frontend container itself publishes no host port.
- **Healthcheck:** the container probes `http://127.0.0.1:3000/admin/login`;
  nginx waits for `frontend` to be healthy (`depends_on: service_healthy`).
- **Local dev:** run `npm install && npm run dev` inside `frontend/`
  (base path empty, API at `http://localhost:13001/api/v1` per
  `frontend/.env.example` — the host port the compose stack publishes
  the API on), or build the production image as above.
- **Uploads:** user-uploaded media is NOT in this image and NOT in the
  repo — it lives on the host at `$MER_UPLOADS_DIR` and is served by
  nginx at `/uploads/`. See `docs/data-safety.md` before touching any
  volume or mount.
