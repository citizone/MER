# Repository inventory

> Snapshot lịch sử 2026-12-03. Cấu trúc và số liệu hiện hành: [index.md](index.md).

Snapshot of `develop` taken for the ARCH-19..ARCH-23 sweep on 2026-12-03
(before the sweep commits). Generated from the Git tree listing; counts
below describe the pre-sweep state unless marked otherwise.

- **Files:** 286
- **Directories:** 148
- **Markdown files before consolidation:** 32

## Files by top-level area

| Area | Files |
| --- | ---: |
| `packages` | 205 |
| `tests` | 33 |
| `apps` | 14 |
| `docs` | 12 |
| `infra` | 6 |
| `database` | 3 |
| `.dockerignore` | 1 |
| `.env.example` | 1 |
| `.env.production.example` | 1 |
| `.gitignore` | 1 |
| `.nvmrc` | 1 |
| `README.md` | 1 |
| `compose.dev.yaml` | 1 |
| `compose.prod.yaml` | 1 |
| `compose.yaml` | 1 |
| `package.json` | 1 |
| `pnpm-lock.yaml` | 1 |
| `pnpm-workspace.yaml` | 1 |
| `tsconfig.json` | 1 |

## Files by extension

| Extension | Files |
| --- | ---: |
| `ts` | 215 |
| `md` | 32 |
| `json` | 16 |
| `yaml` | 5 |
| `sh` | 4 |
| `tsx` | 3 |
| `example` | 2 |
| `sql` | 2 |
| `dockerignore` | 1 |
| `gitignore` | 1 |
| `nvmrc` | 1 |
| `mjs` | 1 |
| `(no extension)` | 1 |
| `conf` | 1 |
| `template` | 1 |

## Markdown consolidation (ARCH-21)

Before the sweep, Markdown lived both in `docs/` and scattered through
the source tree (one README per module, a package README, two standards
at the `docs/` root). After ARCH-21 every Markdown file lives under
`docs/`, except the top-level `README.md`.

### Markdown files before (32)

- `README.md`
- `docs/adr/0001-foundation.md`
- `docs/adr/0002-architecture-operations.md`
- `docs/adr/0003-infrastructure-docker-nginx-ssl.md`
- `docs/i18n-standard.md`
- `docs/module-classification.md`
- `docs/runbooks/backup-restore.md`
- `docs/runbooks/ci-cd-release.md`
- `docs/runbooks/deployment-docker-ssl.md`
- `docs/runbooks/development.md`
- `docs/runbooks/incident-response.md`
- `docs/security/threat-model.md`
- `docs/seo-google-standard.md`
- `packages/backend-modules/README.md`
- `packages/backend-modules/src/groups/ecommerce/modules/omnichannel/README.md`
- `packages/backend-modules/src/groups/ecommerce/modules/product-seo/README.md`
- `packages/backend-modules/src/groups/finance/modules/accounting/README.md`
- `packages/backend-modules/src/groups/finance/modules/finance-receivables/README.md`
- `packages/backend-modules/src/groups/operations/modules/documents-approvals/README.md`
- `packages/backend-modules/src/groups/operations/modules/projects-tasks/README.md`
- `packages/backend-modules/src/groups/people/modules/hrm-payroll/README.md`
- `packages/backend-modules/src/groups/people/modules/performance/README.md`
- `packages/backend-modules/src/groups/sales/modules/b2b-sales/README.md`
- `packages/backend-modules/src/groups/sales/modules/customer-crm/README.md`
- `packages/backend-modules/src/groups/sales/modules/pos-sales/README.md`
- `packages/backend-modules/src/groups/supply/modules/advanced-warehouse/README.md`
- `packages/backend-modules/src/groups/supply/modules/catalog-inventory/README.md`
- `packages/backend-modules/src/groups/supply/modules/purchasing/README.md`
- `packages/backend-modules/src/groups/system/modules/architecture-operations/README.md`
- `packages/backend-modules/src/groups/system/modules/audit-activity/README.md`
- `packages/backend-modules/src/groups/system/modules/multi-company/README.md`
- `packages/backend-modules/src/groups/system/modules/user-accounts/README.md`

### Where they went

| Before | After |
| --- | --- |
| `packages/backend-modules/src/groups/*/modules/<module>/README.md` (18 files) | `docs/modules/<module>.md` |
| *(catalog had no README)* | `docs/modules/catalog.md` (new summary written in ARCH-21) |
| `packages/backend-modules/README.md` | `docs/modules/backend-modules.md` |
| `docs/i18n-standard.md` | `docs/standards/i18n-standard.md` |
| `docs/seo-google-standard.md` | `docs/standards/seo-google-standard.md` |
| `docs/adr/*`, `docs/runbooks/*`, `docs/security/*`, `docs/module-classification.md` | unchanged |
| `README.md` (root) | unchanged (rewritten in ARCH-23) |

### Markdown files after (36, all but one under `docs/`)

- `README.md` (repository root)
- `docs/README.md` (index)
- `docs/repo-inventory.md` (this file)
- `docs/rest-api-coverage.md`
- `docs/module-classification.md`
- `docs/modules/` — 20 files (19 modules + package overview)
- `docs/standards/` — 2 files
- `docs/adr/` — 3 files
- `docs/runbooks/` — 5 files
- `docs/security/` — 1 file

Net effect of the whole sweep on file count: +25 created under `docs/`,
−21 deleted from their old locations (290 files total after ARCH-21).
