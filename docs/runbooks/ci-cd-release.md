# Runbook: CI/CD and release (ARCH-05)

*Ghi chú tiếng Việt: Quy trình kiểm tra, phát hành và rollback.*

This repository intentionally has **no GitHub Actions workflows** (owner
decision). The pipeline contract is this runbook plus the root package
scripts; every step is run by the releaser (or a CI runner configured
outside this repo) in order, and the release stops at the first failure.

## 1. Verify (blocking)

```bash
pnpm install --frozen-lockfile
pnpm build        # tsc typecheck for api/worker/packages + web build
pnpm test         # contract tests: node --import tsx --test tests/contract/*.test.ts
```

Also run lint/format checks configured in `packages/tooling` when present.

## 2. Migration validation (blocking)

1. Back up the target database first (see `backup-restore.md`).
2. Apply migrations to a throwaway copy of production-like data:
   `DATABASE_URL=<copy> pnpm migrate`.
3. Run `pnpm test` against the migrated copy where the suite supports it.
4. Confirm each new migration has a written rollback note in its PR.

## 3. Staging deployment

1. Build one container image per entry point (api, worker, web) tagged with
   the commit SHA.
2. Deploy to staging, run `tests/e2e/smoke.sh` against staging.
3. Product + tech lead approve the staging build (approval is recorded in
   the release ticket, including commit SHA and migration list).

## 4. Production deployment

1. Announce the window; deploy the approved image tags unchanged.
2. Run migrations (`pnpm migrate`) before starting the new API version.
3. Watch the operations dashboard for 30 minutes: API error rate, queue
   depth, trace lookups by correlation id for any failed transaction.

## 5. Rollback

1. Redeploy the previous image tags (no rebuild).
2. If a migration was applied, follow its rollback note; if the migration
   is not safely reversible, restore from the pre-release backup instead
   (see `backup-restore.md`) and record the data-loss window.
3. File an incident note using `incident-response.md` and link the failing
   correlation ids.

## Release checklist

- [ ] `pnpm build` and `pnpm test` green on the release commit
- [ ] Migrations validated on a data copy; rollback notes present
- [ ] Staging smoke test passed; approvals recorded
- [ ] Backup taken immediately before production migration
- [ ] 30-minute post-deploy watch completed


## 6. Production topology (Docker + Nginx + SSL)

Sections 3-5 describe *what* is deployed and approved; the mechanics of
the production host — the compose stack, nginx reverse proxy, Let's
Encrypt issuance/renewal, pgAdmin access and `.env` secrets
(ARCH-11..ARCH-17, ADR-0003) — live in
[`deployment-docker-ssl.md`](deployment-docker-ssl.md). Follow that
runbook for first-time provisioning and certificate operations; follow
this one for the release itself.
