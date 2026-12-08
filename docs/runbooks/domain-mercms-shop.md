# Runbook: mercms.shop domain architecture go-live (ARCH-18..23, PSEO-23)

*Ghi chú tiếng Việt: Quy trình đưa kiến trúc domain mercms.shop lên thật. Repo đã có sẵn cấu hình/code — tài liệu này là phần CHỈ NGƯỜI VẬN HÀNH làm được (DNS ở nhà đăng ký, cấp chứng chỉ trên server, tạo Search Console property). Làm đúng thứ tự, từng bước một.*

**Where each step runs** is named in its heading: **[registrar]**
= the DNS provider's web console, **[server]** = SSH on the
production server, **[GSC]** = Google Search Console in a browser.
Values in `<angle brackets>` are the only things you type yourself —
everything else is copy-verbatim. Do NOT type a placeholder
(`<SERVER_IPV4>`) into any field.

Prerequisites: the production server exists, Docker + Compose ≥ 2.24
are installed (see `deployment-docker-ssl.md` §1), the repo is
cloned at the release commit, and you can SSH to the server.

---

## Step 1 — DNS records [registrar]

In the DNS console for mercms.shop, create these records, one at a
time. Field order in most consoles: **Type**, **Name/Host**, **Value**,
**TTL**.

| # | Type | Name | Value | TTL |
| --- | --- | --- | --- | --- |
| 1 | A | `@` (or blank = apex) | the server's public IPv4 | 3600 |
| 2 | A | `www` | the server's public IPv4 | 3600 |
| 3 | A | `admin` | the server's public IPv4 | 3600 |
| 4 | A | `api` | the server's public IPv4 | 3600 |
| 5 | A | `docs` | the server's public IPv4 | 3600 |
| 6 | CAA | `@` | `0 issue "letsencrypt.org"` | 3600 |

Leave every other field (priority, weight…) empty/default. If your
provider writes the apex name as `mercms.shop` instead of `@`, that
is the same record.

Wait for propagation, then verify from your own computer (not the
server):

```bash
for h in mercms.shop www.mercms.shop admin.mercms.shop api.mercms.shop docs.mercms.shop; do dig +short A $h; done
```

Every host must print the server's IPv4. Log the five records in
`docs/dns-inventory.md` §6 (the change log).

## Step 2 — Server environment [server]

```bash
cp .env.production.example .env
chmod 600 .env
```

Edit `.env` and set exactly: `DOMAIN=mercms.shop`, a real
`SSL_EMAIL`, and the real secrets (see `deployment-docker-ssl.md`
§2). Then choose how the wildcard certificate will prove DNS
control — set `CERTBOT_DNS_PLUGIN` in `.env` to your DNS provider
(`cloudflare`, `digitalocean`, `ovh`, `linode`, `rfc2136`,
`google`, `route53`) or leave `manual` if the provider has no
certbot plugin.

**Only when using a plugin** (skip for `manual` and `route53`):

```bash
cp infra/certbot/credentials.example.ini infra/certbot/dns-credentials.ini
chmod 600 infra/certbot/dns-credentials.ini
```

Edit `dns-credentials.ini`: delete the sections for other providers,
fill in ONLY your provider's token. Create that token at the
provider first, scoped to **only the mercms.shop zone, DNS edit**
(the example file names the exact setting per provider). This file
never goes into git or chat.

For `route53` instead: `export AWS_ACCESS_KEY_ID=...` and
`export AWS_SECRET_ACCESS_KEY=...` for an IAM user allowed to edit
the hosted zone, in the same shell you run Step 3 from.

## Step 3 — Issue the wildcard certificate [server]

Rehearse against Let's Encrypt staging first (avoids rate limits):

```bash
./infra/scripts/init-ssl-wildcard.sh --staging
```

With `CERTBOT_DNS_PLUGIN=manual`, certbot pauses and prints TXT
values: at the **[registrar]**, add BOTH values as TXT records for
the name `_acme-challenge` (two records, same name), wait ~2
minutes, check with `dig +short TXT _acme-challenge.mercms.shop`,
then press Enter in the server terminal.

When staging succeeds, run it for real:

```bash
./infra/scripts/init-ssl-wildcard.sh
```

The script ends by verifying all five hosts (certificate readable,
covers the host, > 30 days left). All five lines must say
"SAN coverage ok".

## Step 4 — Bring the stack up [server]

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d db migrate api worker web frontend nginx
docker compose -f compose.yaml -f compose.prod.yaml --profile docs up -d docs
docker compose -f compose.yaml -f compose.prod.yaml ps
```

**Shared-VPS port note:** this VPS already runs another project
whose stack owns host **80/443**, so MER's nginx does NOT bind them.
Compose publishes MER's nginx on the host ports `MER_HTTP_PORT` /
`MER_HTTPS_PORT` from `.env` (defaults **18080** / **18443**); inside
the container nginx still listens on 80/443, so every vhost and the
wildcard certificate work unchanged, and ACME stays DNS-01 (no
port-80 dependency). For the public names to answer, the host's
front proxy (the panel's nginx) must forward each of the five hosts
— `mercms.shop`, `www`, `admin`, `api`, `docs` — to this stack:
HTTPS traffic to `https://127.0.0.1:18443` with the original `Host`
header and SNI preserved, HTTP either redirected to HTTPS or
forwarded to `http://127.0.0.1:18080`. Only on a dedicated VPS
would you instead set `MER_HTTP_PORT=80` / `MER_HTTPS_PORT=443` in
`.env` and skip the front proxy entirely.

## Step 5 — Acceptance checks [your computer]

These checks use the public names on the standard ports — on the
shared VPS that traffic passes through the host's front proxy
(public 443 → MER nginx on 18443), which is exactly the path real
visitors take, so a pass here proves the whole chain.

```bash
curl -fsSI https://mercms.shop/ | head -n1                       # 200 from the storefront
curl -fsSI https://www.mercms.shop/bat-ky/trang-nao | head -n3   # 301, Location: https://mercms.shop/bat-ky/trang-nao
curl -fsS  https://api.mercms.shop/api/v1/health                 # {"status":"ok"}
curl -fsSI https://admin.mercms.shop/ | grep -i x-robots-tag     # noindex, nofollow
curl -fsS  https://admin.mercms.shop/robots.txt                  # Disallow: /
curl -fsS  https://api.mercms.shop/robots.txt                    # Disallow: /
curl -fsSI https://docs.mercms.shop/ | head -n1                  # 200, documentation portal
curl -fsS  https://mercms.shop/robots.txt                        # storefront robots: Allow + Sitemap line
```

Admin login must work at `https://admin.mercms.shop` (it redirects
to `/admin/` on the same host — the app keeps its `/admin` basePath
until a no-basePath rebuild is scheduled). A cross-origin check: the
admin console loads data from `https://api.mercms.shop`; an origin
that is NOT allowlisted (e.g. `https://example.com`) must receive no
`Access-Control-Allow-Origin` header:

```bash
curl -fsSI -H "Origin: https://example.com" https://api.mercms.shop/api/v1/health | grep -i access-control || echo "no CORS header — correct"
```

**On the server, bypassing the front proxy** — if a public check
above fails, test MER's nginx directly on its host port to learn
whether the fault is in this stack or in the front-proxy forwarding.
Run from the **[server]** (`--resolve` pins each name to localhost
while keeping the correct Host/SNI, so the right vhost and the
wildcard certificate are exercised; `-k` tolerates the staging /
dummy certificate during first boot):

```bash
curl -k --resolve mercms.shop:18443:127.0.0.1      https://mercms.shop:18443/ | head -c 200
curl -k --resolve www.mercms.shop:18443:127.0.0.1  https://www.mercms.shop:18443/ -o /dev/null -w '%{http_code} %{redirect_url}\n'   # 301 -> https://mercms.shop/
curl -k --resolve admin.mercms.shop:18443:127.0.0.1 https://admin.mercms.shop:18443/ -o /dev/null -w '%{http_code}\n'                  # 302 -> /admin/
curl -k --resolve api.mercms.shop:18443:127.0.0.1  https://api.mercms.shop:18443/api/v1/health                                        # {"status":"ok"}
curl -k --resolve docs.mercms.shop:18443:127.0.0.1 https://docs.mercms.shop:18443/ -o /dev/null -w '%{http_code}\n'                     # 200
```

(If you changed `MER_HTTPS_PORT` in `.env`, substitute that value
for `18443` in every `--resolve` and URL above.)

## Step 6 — Renewal automation [server]

The webroot lineage (if any) renews itself via the certbot service.
The **wildcard** lineage renews via its DNS plugin — schedule it on
the HOST (plugin mode only; manual mode means re-running Step 3
before expiry, so prefer a plugin):

```bash
crontab -e
# add one line (runs twice a month at 03:17, renews when due):
17 3 1,15 * * cd /opt/mer && ./infra/scripts/renew-ssl.sh --wildcard >> /var/log/mer-cert-renew.log 2>&1
```

(Adjust `/opt/mer` to the real clone path.) Independently, the
expiry watchdog from ARCH-16 keeps working — point it at all hosts:

```bash
17 4 * * * cd /opt/mer && ./infra/scripts/renew-ssl.sh --check-all || mail -s "MER cert problem" ops@example.com
```

## Step 7 — Search Console Domain Property [GSC] (PSEO-23)

1. Open Google Search Console → **Add property** → choose the
   **Domain** type (NOT "URL prefix") → enter exactly `mercms.shop`.
2. GSC shows a TXT token. At the **[registrar]**: Type `TXT`,
   Name `@`, Value = the token exactly as shown
   (`google-site-verification=...`), TTL 3600.
3. Back in GSC, click **Verify**. If it fails, wait 10 minutes for
   DNS and retry — do not create a second property.
4. Write the token into `docs/dns-inventory.md` §3 and log the
   record in §6. The token record must never be deleted while the
   property exists.
5. After a few days, GSC's Pages report should show data split by
   subdomain; admin/api hosts should show as excluded by
   robots/noindex — that is the policy working, not an error.

The platform's per-tenant SEO settings (platform-seo module) track
this property as the tenant's `gscProperty` for the mercms.shop
domain once it exists; real GSC data sync stays pilot scope
(PSEO-NC05).

## Step 8 — Email authentication [registrar] (ARCH-23)

Only after a transactional email provider is chosen:
publish SPF, DKIM and DMARC from the templates in
`docs/dns-inventory.md` §4 (values come from the provider's
dashboard), verify with `dig` + an external checker, and log each
record. Follow the DMARC rollout steps in the inventory — never
jump straight to `p=reject`.

## Remote dev database + laptop local dev (ARCH-28 / ARCH-29)

The domain architecture has a sixth name, `db.mercms.shop`, which
is NOT a website: it is the TLS name for reaching PostgreSQL on
this server from William's laptop (the wildcard certificate covers
it), for the laptop local-dev mode. One-time setup:

1. **[registrar]** Add the `db` A record (docs/dns-inventory.md §1).
2. **[server]** In `.env`, set `MER_DB_PORT` (default 15432) and a
   generated `MER_DEV_DB_PASSWORD` — it must differ from
   `POSTGRES_PASSWORD` (the bootstrap script enforces this).
3. **[server]** Recreate db WITH the opt-in overlay, then bootstrap
   the isolated dev database:

   ```bash
   docker compose -f compose.yaml -f compose.prod.yaml -f compose.db-access.yaml up -d db
   bash infra/scripts/init-dev-db.sh
   ```

4. **[laptop]** Follow `docs/runbooks/local-dev-laptop.md`.

Production data is not reachable with the dev credentials:
privileges grant mer_dev nothing on the production database, and
`infra/postgres/pg_hba.conf` pins mer_dev to the mer_dev database
with TLS mandatory. The full design is commented in
`compose.db-access.yaml` and `infra/postgres/pg_hba.conf`.

## Decisions still open (William)

- **Admin IP/VPN restriction** (ARCH-19): the hook is ready
  (`infra/nginx/snippets/admin-allowlist.conf.example`); enabling it
  needs the decision + the real office/VPN ranges.
- **Admin basePath**: the console currently lives under `/admin/` on
  its subdomain; removing the prefix needs a frontend rebuild with
  `NEXT_PUBLIC_BASE_PATH=""` — schedule it as a frontend change,
  not an ops change.
