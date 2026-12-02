# ADR-0003: Infrastructure — Docker Compose, Nginx, Let's Encrypt, pgAdmin

Status: Accepted · Date: 2026-12-02 · Extends ADR-0002 (deployment row).
*Ghi chú tiếng Việt: Hạ tầng triển khai · Docker · Nginx · SSL · pgAdmin.*

## Context

ARCH-11..ARCH-17 require one recorded decision set for how MER is packaged
and run on a single host: container images, the compose stack, TLS,
database administration, and secrets. The team is small (ADR-0002), so the
answer must be boring, reproducible from this repo, and free of new
platforms (no Kubernetes, no GitHub Actions by owner decision).

## Decisions

| Concern | Decision | Why / trade-offs |
| --- | --- | --- |
| Images | One multi-stage Dockerfile (`infra/docker/Dockerfile`: deps → build → runtime), one image for migrate/api/worker/web, role chosen by compose `command:` | Matches the existing pattern; one build to verify and roll back. Trade-off: image ships sources + full `node_modules` because api/worker still execute TypeScript via `tsx` — pruning waits until entry points compile to plain JS (noted in the Dockerfile and runbook). Runtime runs as the non-root `node` user. |
| Orchestration | Docker Compose with three files: base + `compose.dev.yaml` (db port for local tools) + `compose.prod.yaml` (restart policy, resource limits, nginx, certbot) | Same commands in dev and prod; the overlays carry only their differences. Resource limits use the Compose `deploy.resources` syntax (Compose ≥ 2.24 also needed for `!reset` to unpublish api/web ports in prod). |
| Public entry | Nginx (official Alpine image) is the only service publishing ports in prod (80/443). api/web/db are never published; they live on the internal `mer-net` network | One hardened edge: TLS termination, gzip, security headers, `/api/` rate limiting in a single reviewed config. Trade-off: nginx config is code in this repo and must be reviewed like code. |
| TLS | Let's Encrypt via certbot **webroot** challenge; HTTP-01 files served by nginx from a shared volume; certificates in a named volume | No DNS-plugin credentials on the host, no downtime during issuance. First issuance needs the dummy-certificate bootstrap (runbook §4) because nginx refuses to start while its 443 block points at missing files. |
| Renewal | The certbot service renews every 12h; its deploy hook drops a flag in a shared signal volume and the nginx wrapper reloads within a minute | Fully in-stack, no host cron dependency. A host-side script (`infra/scripts/renew-ssl.sh`) provides manual renewal and an expiry check with alert-friendly exit codes for external monitoring. |
| DB admin | **pgAdmin 4** under compose profile `admin`, bound to `127.0.0.1:5050`, reached via SSH tunnel | MER runs PostgreSQL (ADR-0001/0002). **phpMyAdmin is not used**: it administers MySQL/MariaDB only and cannot manage PostgreSQL. Trade-off: pgAdmin is another credential to protect — hence localhost-only binding and its own password in `.env`. |
| Secrets | Plain `.env` file on the host (`chmod 600`), templates committed as `.env.example` / `.env.production.example`; `.gitignore` blocks `.env*` except templates; production compose aborts when required secrets are unset | Zero extra tooling at current scale. Trade-off: no rotation automation or audit trail — a secrets manager (SOPS/Doppler/Vault) supersedes this ADR when the team or compliance needs it. |
| Logs | Docker `json-file` driver with rotation (10 MB × 3) on every service | Prevents the classic full-disk outage; centralised log shipping stays a later observability step (ARCH-06). |

## Consequences

- `docker compose -f compose.yaml -f compose.prod.yaml config` must stay
  green; `tests/e2e/infra-smoke.sh` checks both overlays and `nginx -t`.
- Changing the proxy, TLS, or secrets approach requires a superseding ADR.
- The deployment procedure lives in
  `docs/runbooks/deployment-docker-ssl.md`; the release flow in
  `docs/runbooks/ci-cd-release.md` points there for production topology.
