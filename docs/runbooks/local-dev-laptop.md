# Runbook: laptop local-dev mode (ARCH-29, with ARCH-28)

*Ghi chú tiếng Việt: Chạy MER ngay trên laptop Windows bằng Node/pnpm — không Docker, không WAMP. Ứng dụng chạy local (storefront :13000, API :13001, admin :13002) nhưng dữ liệu nằm ở DB dev `mer_dev` trên VPS, nối qua `db.mercms.shop:15432` có SSL. DB production không bao giờ bị chạm tới: tài khoản dev bị khóa ngoài production ở cả hai lớp privileges + pg_hba.*

**Where each step runs** is named in its heading: **[server]** =
SSH on the production server, **[registrar]** = the DNS provider's
web console, **[laptop]** = William's Windows laptop. Do every step
in order; each step names its machine. Values in `<angle brackets>`
are the only things you replace — never type a placeholder itself
(`<...>`) into a field or a file.

---

## Part A — Server one-time setup [server] + [registrar]

Do this once. (If it was already done, skip to Part B.)

### A1. DNS record [registrar]

Create ONE record: Type `A`, Name `db`, Value = the server's public
IPv4, TTL 3600. Leave every other field empty/default. This is the
`db.mercms.shop` row in `docs/dns-inventory.md` §1 — log the change
in §6 there. (`db` is a database endpoint, not a website: it must
never appear in a sitemap or any index.)

### A2. Dev password + port in the server .env [server]

Generate the dev-database password ON THE SERVER (do not invent
one, do not reuse the production password):

```bash
openssl rand -base64 24
```

Copy the output. In the repo checkout on the server, edit `.env`
and add these two lines (the password goes in exactly as generated;
it never travels through chat):

```ini
MER_DB_PORT=15432
MER_DEV_DB_PASSWORD=<the generated value>
```

### A3. Restart db WITH the access overlay [server]

```bash
docker compose -f compose.yaml -f compose.prod.yaml -f compose.db-access.yaml up -d db
```

This publishes PostgreSQL on host port 15432 with SSL on (wildcard
certificate) and the restrictive `pg_hba.conf` from
`infra/postgres/`. The rest of the stack is untouched — nginx, api
and the others keep running as before. Note: from now on, whenever
the stack is started, include `-f compose.db-access.yaml` in the
command if you want the laptop path to stay available; without it
the port simply stays closed.

### A4. Create the isolated dev database [server]

```bash
bash infra/scripts/init-dev-db.sh
```

The script creates role + database `mer_dev`, locks it out of the
production database, and ends by printing the connection string
with the password redacted. If it prints a WARNING about missing
pg_hba rules, the db container was started without the overlay —
redo step A3 with `--force-recreate db` appended, then re-run A4.

**Recommended hardening:** if the server's firewall/panel allows
it, restrict host port 15432 to your home/office public IP (e.g.
`ufw allow from <YOUR_PUBLIC_IP> to any port 15432 proto tcp` and
no general allow for 15432). TLS + the dedicated password already
protect the port; the firewall rule is a second wall, not the only
one.

---

## Part B — Laptop setup [laptop]

### B1. Install nvm-windows, Node LTS, pnpm

1. Download `nvm-setup.exe` from the nvm-windows project releases
   (github.com/coreybutler/nvm-windows) and install it with the
   default options.
2. Open a NEW Command Prompt (so PATH is refreshed) and run, one
   line at a time:

```bat
nvm install 22
nvm use 22
node --version
```

The last line must print a `v22.x` version. Then enable the exact
pnpm the project pins:

```bat
corepack enable
corepack prepare pnpm@10.28.2 --activate
pnpm --version
```

### B2. Clone the project

```bat
git clone -b develop https://github.com/citizone/MER.git
cd MER
```

(If the repo already exists on the laptop: `cd MER` then
`git pull`.)

### B3. Create the laptop env file

```bat
copy .env.local.example .env.local
```

Open `.env.local` in a text editor and replace the single value
`CHANGE_ME` in `DATABASE_URL` with the `MER_DEV_DB_PASSWORD` value
from the SERVER's `.env` (step A2 — copy it by hand over a channel
you trust; it is not stored anywhere else). Change nothing else in
the file. Then the frontend's own env file:

```bat
copy frontend\.env.local.example frontend\.env.local
```

(That one needs no editing.)

### B4. Install dependencies

From the repo root on the laptop:

```bat
pnpm install
```

Then the admin console, which is a separate npm project (once):

```bat
cd frontend
npm install --legacy-peer-deps
cd ..
```

And the template's binary assets (fonts/images the console needs),
once, in **Git Bash** (installed with Git for Windows):

```bash
bash frontend/scripts/sync-template-assets.sh
```

### B5. Migrate the dev database

Still at the repo root. This applies every migration to `mer_dev`
on the VPS (the URL in `.env.local` decides where it lands — check
the file one more time before running):

```bat
pnpm migrate:local
```

There is deliberately no seed command: `mer_dev` starts with the
schema only. Create the first organisation through the
platform-admin API (see `docs/modules/platform-admin.md`); the
JSON files under `seed-data/` are reference data for imports, not
an automatic seed.

### B6. Run everything

```bat
pnpm dev
```

One terminal now runs all three apps with prefixed logs
(`[api]`, `[web]`, `[admin]`):

| App | URL |
| --- | --- |
| Storefront (web) | http://localhost:13000 |
| API health check | http://localhost:13001/api/v1/health |
| Admin console | http://localhost:13002/admin/ |

Open the health check first — it must answer `{"status":"ok"}`
before the other two are worth opening.

### B7. Stop

Press `Ctrl+C` once in the `pnpm dev` terminal. All three apps
stop together (on Windows the orchestrator kills the process
trees). Nothing on the VPS is affected — the dev database simply
stays there for next time.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| API logs `DATABASE_URL is required` at start | `.env.local` missing or not loaded | Redo B3 at the repo root; start with `pnpm dev` from the root, not from a subfolder |
| `connection refused` to db.mercms.shop:15432 | Overlay not active on the server, or DNS not propagated | Redo A3; check `dig +short A db.mercms.shop` prints the server IP |
| `no pg_hba.conf entry ... no encryption` | `DATABASE_URL` lost its `?sslmode=require` | Restore the exact line from `.env.local.example` (only the password may differ) |
| `password authentication failed for user "mer_dev"` | Laptop password ≠ server `MER_DEV_DB_PASSWORD` | Re-copy the value (A2/B3); if in doubt, rotate it in the server `.env` and re-run A4 |
| Admin console loads but data calls fail with CORS errors | API started without the laptop origins | `.env.local` must contain the `CORS_ALLOWED_ORIGINS` line from the example; restart `pnpm dev` |
| `EADDRINUSE` on 13000/13001/13002 | Something else on the laptop uses the port | Find and stop it (`netstat -ano \| findstr :13001`), or stop the other project first |
| Frontend install/build errors about missing fonts/images | Template assets not synced | Redo the Git Bash step in B4 |

## Safety recap (why this cannot hurt production)

- The laptop only ever holds the **mer_dev** credentials. That role
  owns only the `mer_dev` database; privileges on the production
  database were revoked, and `pg_hba.conf` rejects `mer_dev` on
  every other database even with the right password.
- All remote connections must be **TLS + scram-sha-256**; plain
  connections are rejected by pg_hba.
- The production stack does not change: the overlay is opt-in, and
  removing `-f compose.db-access.yaml` (plus recreating db) closes
  the port again.
- Certificate renewals: after a wildcard renewal, recreate db with
  the overlay command from A3 so PostgreSQL picks up the fresh
  certificate copy.
