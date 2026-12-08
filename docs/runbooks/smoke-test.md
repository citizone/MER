# Smoke test & healthcheck checklist (FED-04)

Run after **every** deploy (see `docs/deployment.md` §7) and record
the result in the release's verification checklist (release-progress →
Checklist kiểm chứng). Nothing in this checklist may be marked as
executed without a live environment — the deliverable here is the
runnable script + this checklist, not a claimed result.

## 1. Automated — `scripts/smoke-test.sh`

```bash
BASE_URL=https://mercms.shop scripts/smoke-test.sh
# or: scripts/smoke-test.sh https://mercms.shop
```

Environment overrides: `API_URL` (default `https://api.mercms.shop`),
`ADMIN_URL` (default `https://admin.mercms.shop`).

| # | Check | Pass condition |
|---|-------|----------------|
| 1 | Storefront home | `GET /` → 200 |
| 2 | API health | `GET /health` (or `/api/health`, `/v1/health`) → 200 |
| 3 | Admin login page | `GET https://admin.mercms.shop/login` → 200 |
| 4 | Uploads mount | `GET /uploads/` → 200/403/404 (proves Nginx + bind mount answer; 000/5xx fails) |
| 5 | TLS certificate | Valid, ≥ 14 days to expiry |
| 6 | www redirect | `https://www.<apex>/` redirects to the apex |

Exit code is non-zero when any check fails. The script only reads —
no logins, no writes, no database access.

## 2. Manual — frontend route sweep (needs a browser + a test account)

With a non-production (or read-only operator) account, open each route
and confirm it renders real data (or the honest mock notice when
`NEXT_PUBLIC_USE_MOCK=true`), with no console errors:

- [ ] `/dashboard` — overview widgets load (sales, attention list, KPI, OKR/budget)
- [ ] `/modules/catalog-inventory/balances` and the 8 Batch-10 screens (`lots`, `expiry-thresholds`, `expiry-report`, `fefo-suggestion`, `expiry-scan`, `label-templates`, `label-print-jobs`, `barcodes`)
- [ ] One screen per Phase 6 module: `user-accounts/accounts`, `audit-activity/audit-logs`, `automation-api/api-keys`, `reporting-alerts/alerts`, `bi-budgeting/dashboard-compare`, `strategy-okr/cycles`, `executive-workspace/overview`, `release-progress/releases`, `ai-copilot/copilot`, `customer-self-service/requests`, `trade-in/valuations`
- [ ] `/modules/platform-admin/own-branding` — change the primary colour, save, confirm the shell re-themes immediately (title/logo/colours), then change it back
- [ ] `/modules/platform-seo/settings` — health score renders; one Batch-14 screen (`sitelinks` or `gbp`) renders
- [ ] Header shows the tenant logo/app name after branding loads; template logos appear when no branding exists
- [ ] A module menu sweep: sidebar shows 43 modules / 837 routes worth of menus with no dead submenu (every submenu id resolves in the dispatcher)

## 3. Manual — stack checks (server)

- [ ] `docker compose -f compose.yaml -f compose.prod.yaml ps` — all services `Up` (migrate `Exited (0)` is expected)
- [ ] Upload a test file through the admin, confirm it lands in `/www/wwwroot/mer-uploads` on the host and **not** in the git tree, then rebuild the `frontend`/`api` images and confirm the file is still served at `/uploads/…`
- [ ] `docker compose ... logs certbot` — no renewal errors; certificate dates match the script's TLS check
- [ ] pgAdmin only via SSH tunnel (never a public port) — `docs/deployment.md` §5

## 4. What still needs a live environment

Everything above is written and statically checked, but **none of it
has been executed**: there is no deployed MER environment and no local
clone in the build pipeline. First real run happens at William's
acceptance/deploy step, together with `npm run build` for the
frontend and `pnpm build` / `pnpm test` for the backend.
