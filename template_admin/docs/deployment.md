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
| `db`      | PostgreSQL on named volume `mer-cms_mer-db`      | —               |
| `certbot` | Let's Encrypt issue + 12h renewal loop           | —               |
| `pgadmin` | DB admin UI, profile `admin` only (see §5)       | —               |

**Stack identity:** the Compose project is pinned to **`mer-cms`**
(`name: mer-cms` in `compose.yaml`), and every service carries an
explicit `container_name`, so on the host everything belonging to this
stack is namespaced: containers `mer-cms-db`, `mer-cms-migrate`,
`mer-cms-api`, `mer-cms-web`, `mer-cms-worker`, `mer-cms-frontend`,
`mer-cms-nginx`, `mer-cms-certbot`, `mer-cms-docs`, `mer-cms-pgadmin`;
volumes `mer-cms_mer-db`, `mer-cms_mer-letsencrypt`,
`mer-cms_mer-certbot-www`, `mer-cms_mer-nginx-signal`,
`mer-cms_mer-pgadmin`; network `mer-cms-net`; locally built images
`mer-cms-api`, `mer-cms-web`, `mer-cms-worker`, `mer-cms-migrate`,
`mer-cms-frontend`. The production VPS is shared with another project
— this namespace is what keeps the two stacks from ever colliding.
(In compose files the volume/network *keys* are still `mer-db`,
`mer-letsencrypt`, `mer-net`, etc.; the `mer-cms` prefix comes from
the project name. The PostgreSQL database and user are both still
named `mer`, and uploads still live at `/www/wwwroot/mer-uploads` —
those are data/host names, not stack identity, and do not change.)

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
- **The database lives in the named volume `mer-cms_mer-db`.** Never
  run `docker compose down -v` in production — `-v` deletes the volume.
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

- Certificates live in the `mer-cms_mer-letsencrypt` volume; the ACME
  webroot challenge is served from `mer-cms_mer-certbot-www`.
- `certbot` runs a 12-hour renewal loop. On renewal it touches the
  shared `mer-cms_mer-nginx-signal` volume; Nginx watches that signal
  and reloads, so renewed certificates are picked up without downtime.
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

Note on the frontend healthcheck: the compose probe fetches `/login`
on the frontend container. The admin app serves at the root of its
subdomain (no `/admin` basePath — `NEXT_PUBLIC_BASE_PATH` is empty),
so the login page is `https://admin.mercms.shop/login`. (An earlier
build carried the `/admin` basePath; a probe aimed at `/admin/login`
then reported the healthy app as unhealthy and blocked nginx from
starting — that is why the probe targets the root login path.)

Note on nginx upstreams: every proxy location resolves its api/web/
frontend container through Docker DNS at request time (`resolver
127.0.0.11` + a variable `proxy_pass`, the same pattern the docs vhost
uses) — there are no static `upstream {}` blocks, so recreating a
service container (which gives it a new IP) never requires an nginx
restart.

Note on nginx config rendering: the nginx container's wrapper command
renders `infra/nginx/templates/mer.conf.template` to
`/etc/nginx/conf.d/mer.conf` itself (envsubst restricted to
`${DOMAIN}`) and runs `nginx -t` before starting nginx. It does not
rely on the image entrypoint's template rendering, which on the
production VPS silently produced an empty `conf.d/` — nginx ran with
no vhosts, listened on no port, and (having no server block to serve)
wrote no access/error log lines, which is why `docker compose logs
nginx` was empty during that outage.

## 8. API documentation (Swagger)

The API exposes its OpenAPI document from the running `api` service;
the Swagger UI is served behind the API subdomain in non-production
environments. Do not commit a generated `swagger.json` snapshot as
documentation — it drifts; link to the live document instead.

## 9. One-time migration: stack rename `mer` → `mer-cms`

The stack identity was renamed (project `mer` → `mer-cms`, December
2026) so this stack can never collide with the other project on the
shared production VPS. Renaming the project **orphans the old
volumes**: `mer_mer-db`, `mer_mer-letsencrypt`, `mer_mer-certbot-www`,
`mer_mer-nginx-signal` and `mer_mer-pgadmin` keep all existing data,
but the new stack creates fresh, empty `mer-cms_*` volumes. Run this
migration **once**, on the server, in order. Never use `down -v`
anywhere in this procedure.

```bash
cd /www/wwwroot/MER        # the production checkout

# 1. Stop the OLD stack. The old project name was `mer`; pin it with
#    -p mer so Compose stops the old containers even if you have
#    already pulled the renamed compose files. The database must be
#    stopped before its volume is copied (step 3).
docker compose -p mer -f compose.yaml -f compose.prod.yaml down

# 2. Pull the renamed stack (name: mer-cms + container_name values).
git pull origin develop

# 3. Create the new volumes and copy the data across, volume by
#    volume. (Compose may warn that a volume "was not created by
#    Docker Compose" on the first `up` — expected; it adopts them.)
docker volume create mer-cms_mer-db
docker volume create mer-cms_mer-letsencrypt
docker volume create mer-cms_mer-certbot-www
docker volume create mer-cms_mer-nginx-signal
docker volume create mer-cms_mer-pgadmin
docker run --rm -v mer_mer-db:/from:ro -v mer-cms_mer-db:/to alpine sh -c 'cp -a /from/. /to/'
docker run --rm -v mer_mer-letsencrypt:/from:ro -v mer-cms_mer-letsencrypt:/to alpine sh -c 'cp -a /from/. /to/'
docker run --rm -v mer_mer-certbot-www:/from:ro -v mer-cms_mer-certbot-www:/to alpine sh -c 'cp -a /from/. /to/'
docker run --rm -v mer_mer-nginx-signal:/from:ro -v mer-cms_mer-nginx-signal:/to alpine sh -c 'cp -a /from/. /to/'
docker run --rm -v mer_mer-pgadmin:/from:ro -v mer-cms_mer-pgadmin:/to alpine sh -c 'cp -a /from/. /to/'

# 4. Bring the renamed stack up and verify (§7 smoke test). The
#    uploads bind mount (/www/wwwroot/mer-uploads) and .env are
#    untouched by the rename — no data moves there.
docker compose -f compose.yaml -f compose.prod.yaml up -d
docker compose -f compose.yaml -f compose.prod.yaml ps

# 5. Only AFTER the new stack is verified healthy and serving, the
#    old volumes may be removed (step 1's `down` already removed the
#    old containers and the old network) — this is the point of no
#    return, so keep them for a few days if disk allows:
#    docker volume rm mer_mer-db mer_mer-letsencrypt mer_mer-certbot-www mer_mer-nginx-signal mer_mer-pgadmin
```

## 10. Day-to-day control: `manage.sh`

`manage.sh` at the repository root (a thin locator wrapper, like the
sister project's) delegates to `scripts/manage.sh` and controls the
whole production stack from any directory; as root it also installs a
global `mer-manage` symlink (deliberately **not** `manage` — the
WECONS stack on the same VPS owns that name). Run it bare in a
terminal for the grouped interactive menu, or pass a command:

| Command | What it does |
|---|---|
| `status` | One dashboard: container state/health, git branch/HEAD + ahead/behind, SSL days left (read from the `mer-cms_mer-letsencrypt` volume), uploads + volume disk usage, `.env` sanity (key names only — secret values are never printed) |
| `deploy` | Preflight (disk, `.env`, clean tree) → safe pull → build all → migrate → up → two-layer health check |
| `update [service]` | Safe pull, then build/recreate **only** the services whose code changed (path→service mapping: `frontend/**` → frontend; `apps/**`/`packages/**`/`infra/docker/**` → api+worker+web; `infra/nginx/**` → nginx recreate; `infra/docs-site/**` → docs; compose changes → whole stack) |
| `health` | Checks MER nginx directly (`127.0.0.1:18443` with SNI/Host) **and** the public hosts through the panel nginx, and says which layer failed |
| `ssl check\|renew\|init` | Wraps `infra/scripts/renew-ssl.sh` / `init-ssl-wildcard.sh`; after a renewal it reloads **both** MER nginx and the panel nginx (the panel reads the certificate straight from the volume path, so it would otherwise keep serving the old cert from memory) |
| `bootstrap` | Verifies `BOOTSTRAP_*` is present (count only), recreates `api`, extracts the org id from the `[bootstrap]` log line and prints the `NEXT_PUBLIC_MER_ORG_ID` + frontend-rebuild follow-up |
| `backup` / `backups` / `restore <file>` | `pg_dump` to `/www/wwwroot/mer-backups/mer-<timestamp>.sql.gz` (outside the repo, keeps the last 7); restore takes a fresh backup first |
| `up/down/restart/stop/ps/logs/shell/rebuild/rebuild-clean` | Everyday control; `shell db` drops into `psql` |

Safety contract (the reason this script exists — a sister project
once lost production uploads to a manage script): it **never** runs
`git stash`, `git reset --hard`, `docker compose down -v`, or any
volume deletion. Pulls are fetch + `merge --ff-only` only; a dirty
tree or a diverged history is a hard stop with the offending files
listed. `down`, `rebuild-clean` and `restore` require typing the
command word as confirmation, and `rebuild-clean` (build `--no-cache`)
preserves every `mer-cms_*` volume and the uploads directory by
construction. Configuration knobs: `MER_DEPLOY_BRANCH`,
`MER_BACKUP_DIR`, `MER_BACKUP_KEEP`, `MER_MIN_FREE_GB`, and
`MER_DB_ACCESS=1` to add the `compose.db-access.yaml` overlay.
Full command surface: `bash manage.sh help`.

## 11. Resource caps (~80% of the host)

The production VPS has **6 CPUs / 11 GiB RAM** and is shared with
another project. `compose.prod.yaml` therefore caps **every** service
with `deploy.resources.limits`, sized so the always-on services sum
to ≈80% of the host: **4.8 of 6 CPUs** and **8960 MiB of ≈11 GiB
RAM**. They are limits, not reservations — there are deliberately no
`reservations` anywhere in the overlay, so a MER container consumes
only what it actually uses and never pins CPU/RAM away from the
other stack; the caps only bite under contention or a runaway
process.

| Service | CPU cap | Mem cap | % host CPU | % host RAM | Notes |
|---|---|---|---|---|---|
| `db` | 1.5 | 3584M | 25% | 32% | Largest share — PostgreSQL |
| `api` | 1.25 | 1536M | 21% | 14% | |
| `worker` | 0.75 | 1280M | 13% | 11% | |
| `frontend` | 0.5 | 1280M | 8% | 11% | |
| `web` | 0.5 | 1024M | 8% | 9% | |
| `nginx` | 0.2 | 128M | 3% | 1% | Hard-coded |
| `certbot` | 0.1 | 128M | 2% | 1% | Hard-coded |
| **Always-on total** | **4.8** | **8960M** | **80%** | **≈80%** | |
| `migrate` | 0.5 | 512M | — | — | One-shot, hard-coded; outside the always-on budget |
| `pgadmin` | 0.25 | 256M | — | — | Profile `admin` only, hard-coded |
| `docs` | 0.25 | 64M | — | — | Profile `docs` only, hard-coded |

The five big services are tunable from `.env` (`MER_DB_CPU` /
`MER_DB_MEM`, `MER_API_*`, `MER_WORKER_*`, `MER_WEB_*`,
`MER_FRONTEND_*` — see `.env.production.example`); unset variables
fall back to exactly the values in this table. The base
`compose.yaml` (local dev) intentionally carries no caps.

**Applying a change:** limits live in the service configuration, not
the images, so no rebuild is needed — pull and recreate:

```
git pull origin develop
docker compose -f compose.yaml -f compose.prod.yaml up -d
```

Compose recreates only the containers whose configuration changed
(theirs will show as recreated) and leaves the rest running. Verify
with `docker stats` or `bash manage.sh status` afterwards.

## 12. Build performance

Why rebuilds used to be slow even though `template_admin/` was never a
Docker service (audit 2026-12-09; timings measured in a staging workspace
with a warm pnpm store — the VPS is slower in absolute terms, but the
proportions hold):

- **The compile steps were never the bottleneck.** Measured locally:
  `pnpm fetch` ≈ 3 s, `pnpm install --offline` ≈ 1–3 s, the root `tsc`
  typecheck ≈ 10 s (already scoped: backend apps/packages, `database/`,
  contract tests — it does not typecheck the whole repo), and the
  `@mer/web` Next build ≈ 28 s. The frontend admin's own Next build
  measured ≈ 50 s after the demo-slice prune.
- **The build context was.** The root `.dockerignore` did not exclude
  `template_admin/` (2,816 files in the repo, most of them binary demo
  assets), `frontend/`, or `docs/`, so every monorepo build hashed and
  transferred all of them, baked two dead trees into the image, and —
  worst of all — any edit in those trees invalidated the `COPY . .`
  layer and forced the install + full build to re-run. No Dockerfile
  reads `template_admin/` from the context: its assets are mirrored into
  `frontend/` and `apps/web/` on the host by the sync scripts before
  building. The root `.dockerignore` now excludes `template_admin/`,
  `frontend/` and `docs/`, and `frontend/` has its own `.dockerignore`.
- **The install layer was ordered after the source copy.** The deps
  stage now installs from the workspace manifests only (root + 3 apps +
  7 packages) before `COPY . .` lands the sources over them, so a
  source-only change no longer re-runs `pnpm install`.
- **Downloads now survive cache invalidation.** BuildKit cache mounts
  persist the pnpm store (`infra/docker/Dockerfile`) and the npm cache
  (`frontend/Dockerfile`), so a lockfile change downloads only the delta
  instead of the full dependency set.

Operator notes:

- The **first** build after this change is still cold (new layers, new
  cache mounts) — judge the improvement from the second build onward.
- Avoid routine `docker compose build --no-cache` and
  `docker builder prune`: both throw away the layer + mount caches that
  make incremental rebuilds fast.
- Rebuild only what changed (`bash manage.sh update <service>`); a
  frontend-only change no longer touches the backend image at all.

Đợt tối ưu 10/12/2026 (rebuild trên VPS 6 CPU/16 GB vẫn lâu):

- **Một image backend dùng chung.** `migrate`/`api`/`worker`/`web` trước
  đây không có `image:` chung nên Compose build + export cùng một
  Dockerfile cho từng service (layer runtime chứa toàn bộ workspace).
  Nay cả bốn dùng `image: mer-cms-app:latest`, frontend dùng
  `mer-cms-frontend:latest` — build một lần.
- **Cache Next build.** Cả hai Dockerfile mount cache `.next/cache`
  qua BuildKit, thay đổi source-only biên dịch tăng dần thay vì cold.
- **Build song song.** `manage.sh` đặt `COMPOSE_BAKE=true` để image
  backend và frontend build đồng thời thay vì nối tiếp.

Lệnh cập nhật nhanh trên VPS (chỉ build service có code thay đổi,
không build toàn bộ, không `--no-cache`):

```bash
cd /www/wwwroot/MER
bash manage.sh update
```

Build đầu tiên sau đợt này vẫn lạnh (layer mới); từ lần thứ hai trở đi
mới thấy rõ tốc độ. Tránh `docker builder prune` định kỳ vì xoá chính
cache làm rebuild nhanh.

Đợt tối ưu 2 (10/12/2026, rebuild vẫn lâu sau đợt 1 — đo lại tại chỗ):
bước biên dịch không phải phần nặng nhất; phần nặng là **copy toàn bộ
cây thư mục sang image runtime** ở cuối mỗi Dockerfile. Frontend
`node_modules` ≈ 2,7 GB, backend ≈ 470 MB, và layer copy đó bị vô hiệu
bởi bất kỳ thay đổi source nào nên mỗi lần rebuild lại export lại toàn
bộ. Nay:

- **Runtime không copy nữa.** Stage runtime kế thừa thẳng stage
  `deps`/`build` (chỉ `mkdir` + `chown` thư mục `.next/cache` cho user
  `node`), bỏ layer copy ~2,7 GB (frontend) / ~470 MB (backend).
- **Tách target backend/web** trong `infra/docker/Dockerfile`:
  `runtime-api` (migrate/api/worker — `tsx` chạy thẳng source, không
  biên dịch) và `runtime-web` (tsc + Next build của storefront).
  Thay đổi chỉ ở backend không còn trả chi phí tsc (~30 s lạnh) +
  Next build web (~28 s), và ngược lại.
- **tsc tăng dần.** `.tsbuildinfo` nằm trong BuildKit cache mount;
  typecheck lặp lại ~4 s thay vì ~30 s.
- **`manage.sh update` ánh xạ hẹp hơn:** `apps/web`, `packages/ui`,
  `packages/api-client`, `packages/i18n` chỉ build `web`;
  `database/` + `seed-data/` (trước đây bị sót, không build/migrate)
  nay build `api`/`worker` và chạy migrate.

Lưu ý: lần `update` đầu tiên sau đợt này vẫn phải build cả hai image
mới (compose đổi → build toàn bộ) và cache tsc/Next còn lạnh; tốc độ
thật thấy từ lần update thứ hai. Đừng `docker builder prune` định kỳ.
