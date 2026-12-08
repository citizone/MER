# Data safety: where MER's data lives and what survives a rebuild

*Ghi chú tiếng Việt: An toàn dữ liệu — rebuild/recreate container KHÔNG bao
giờ được làm mất dữ liệu hay hình ảnh người dùng đã tải lên.*

This document is the contract for every deployment of the MER stack. It
exists because of a hard lesson from a previous project: uploads that lived
inside a git working tree / container filesystem were wiped by a routine
redeploy. The rules below make that class of loss impossible by
construction.

## The three kinds of state

| State | Where it lives | Mechanism |
| --- | --- | --- |
| Database (PostgreSQL) | Docker **named volume** `mer-cms_mer-db` → `/var/lib/postgresql/data` in the `db` container | Declared in `compose.yaml` (key `mer-db`, project `mer-cms`); survives `down`, rebuilds and image updates |
| Uploaded media (product images, documents, attachments) | **Host directory** `$MER_UPLOADS_DIR`, default `/www/wwwroot/mer-uploads`, bind-mounted: `api` + `worker` read-write at `/app/uploads`, `nginx` read-only at `/var/www/uploads` (served at `/uploads/`) | Host bind-mount in `compose.yaml` / `compose.prod.yaml` |
| TLS certificates | Named volume `mer-cms_mer-letsencrypt` | Written by certbot, read by nginx |
| pgAdmin settings | Named volume `mer-cms_mer-pgadmin` | Profile `admin` only |
| Certbot webroot + reload signal | Named volumes `mer-cms_mer-certbot-www`, `mer-cms_mer-nginx-signal` | ARCH-14/15 renewal loop |

## The rules (non-negotiable)

1. **Uploads never live in the git working tree.** The uploads directory is
   an absolute host path outside the repository (`/www/wwwroot/mer-uploads`
   by default). Deploys that stash, reset or re-clone the repo cannot touch
   it.
2. **Uploads never live in a container layer.** Containers are disposable;
   anything written outside a volume/bind-mount is expected to vanish on
   recreate — so nothing persistent may be written there. The API/worker
   write uploads only under `/app/uploads` (the bind-mount).
3. **The database lives only in the `mer-cms_mer-db` named volume.** No host
   bind-mount of the Postgres data directory, no data files in the repo.
4. **`docker compose down -v` is forbidden** outside a deliberate,
   backed-up, full wipe: `-v` deletes the named volumes (database,
   certificates, pgAdmin). Plain `down`, `up -d --build`, `--force-recreate`
   and image updates are always safe for data.
5. **Backups are still required.** Volumes protect against rebuilds, not
   against disk failure or host loss. Database backup/restore is owned by
   `docs/runbooks/backup-restore.md`; the uploads directory must be part of
   the same backup policy (e.g. rsync of `/www/wwwroot/mer-uploads`
   alongside the nightly `pg_dump`).

## What survives what

| Operation | DB (`mer-cms_mer-db`) | Uploads (host dir) | Certificates |
| --- | --- | --- | --- |
| `docker compose up -d --build` (new code) | ✅ kept | ✅ kept | ✅ kept |
| `docker compose down` then `up` | ✅ kept | ✅ kept | ✅ kept |
| `docker compose up -d --force-recreate <svc>` | ✅ kept | ✅ kept | ✅ kept |
| Deleting/rebuilding images (`docker rmi`, prune of images) | ✅ kept | ✅ kept | ✅ kept |
| `git pull` / re-clone of the repo | ✅ kept | ✅ kept (outside the tree) | ✅ kept |
| `docker compose down -v` | ❌ **deleted** | ✅ kept | ❌ **deleted** |
| Host disk failure | ❌ (restore from backup) | ❌ (restore from backup) | re-issue via `init-ssl.sh` |

## Server preparation (once)

```bash
sudo mkdir -p /www/wwwroot/mer-uploads
sudo chown 1000:1000 /www/wwwroot/mer-uploads   # node user in api/worker
```

Set `MER_UPLOADS_DIR` in `.env` only when the default path cannot be used;
the replacement must still be an absolute path **outside** the repo
checkout.
