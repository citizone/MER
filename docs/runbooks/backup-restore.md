# Runbook: Backup and restore (ARCH-07)

*Ghi chú tiếng Việt: Sao lưu, mã hóa, phân quyền và diễn tập phục hồi.*

## Policy

| Item | Rule |
| --- | --- |
| Scope | PostgreSQL database (all tenants), uploaded files, environment configuration inventory (no secret values in the repo) |
| Schedule | Automated daily backup; extra manual backup before every production migration |
| Retention | Daily backups 14 days, weekly backups 8 weeks, monthly backups 12 months |
| Encryption | Backups encrypted at rest (provider-managed keys or `age`/KMS for file exports); keys are never stored next to the backup |
| Access | Restore-capable access limited to named operators; every restore is logged with operator, time, reason and correlation/ticket id |
| Format | `pg_dump -Fc` custom format, restored with `pg_restore` (same tooling as the development runbook) |

## Backup procedure

```bash
pg_dump -Fc "$DATABASE_URL" > mer-$(date +%F-%H%M).dump
# encrypt and upload to the backup bucket; record checksum + size in the ops log
sha256sum mer-*.dump
```

## Restore drill (monthly, mandatory)

A backup that has never been restored is not a backup. Once a month an
operator performs a drill on an **isolated** database — never over
production:

1. Pick the most recent daily backup; record its checksum.
2. Restore into a scratch database: `pg_restore -d "$SCRATCH_DATABASE_URL" <file>`.
3. Run migrations status check and the business sanity queries (tenant
   count, latest order per tenant, session table readable).
4. Time each phase; fill in the drill record below and file it in the ops log.

## Drill record template

| Field | Value |
| --- | --- |
| Date / operator | |
| Backup file + checksum | |
| Restore started / finished (total restore time) | |
| Sanity checks result (per check: pass/fail) | |
| Issues found and follow-ups | |

## Real restore (incident only)

1. Declare an incident (`incident-response.md`); freeze writes if possible.
2. Snapshot the current (damaged) database before overwriting anything.
3. Restore the chosen backup to a new database, validate, then switch the
   application `DATABASE_URL` to it.
4. Announce the data-loss window (time between backup and incident) and
   replay outbox/integration events where possible.
