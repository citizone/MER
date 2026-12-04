# MER-ERP documentation

All project documentation lives in this `docs/` folder (consolidated in
ARCH-21, 2026-12-03). Module READMEs, standards and inventories that used to
be scattered through the source tree now live here; the only Markdown file
left at the repository root is the top-level `README.md`.

## Start here

- [Repository inventory](repo-inventory.md) — what is in the repo, file by
  file, and where the documentation moved from/to.
- [REST API coverage](rest-api-coverage.md) — every backend module, its
  route count and coverage status (393 routes after batch-4b).
- [Module classification](module-classification.md) — the code modules,
  their groups A–G, tiers and dependencies.

## Modules

One document per backend module, plus the package overview:

- [Backend modules overview](modules/backend-modules.md) — group taxonomy
  and the standard module layout.
- System: [architecture-operations](modules/architecture-operations.md),
  [user-accounts](modules/user-accounts.md),
  [audit-activity](modules/audit-activity.md),
  [multi-company](modules/multi-company.md),
  [industry-packs](modules/industry-packs.md),
  [automation-api](modules/automation-api.md)
- Ecommerce: [catalog](modules/catalog.md),
  [product-seo](modules/product-seo.md),
  [omnichannel](modules/omnichannel.md),
  [product-pim](modules/product-pim.md)
- Finance: [accounting](modules/accounting.md),
  [finance-receivables](modules/finance-receivables.md),
  [integrations-invoicing](modules/integrations-invoicing.md)
- Sales: [customer-crm](modules/customer-crm.md),
  [pos-sales](modules/pos-sales.md), [b2b-sales](modules/b2b-sales.md),
  [marketing-automation](modules/marketing-automation.md),
  [trade-in](modules/trade-in.md)
- Supply: [catalog-inventory](modules/catalog-inventory.md),
  [purchasing](modules/purchasing.md),
  [advanced-warehouse](modules/advanced-warehouse.md)
- People: [hrm-payroll](modules/hrm-payroll.md),
  [performance](modules/performance.md)
- Operations: [projects-tasks](modules/projects-tasks.md),
  [documents-approvals](modules/documents-approvals.md),
  [support-warranty](modules/support-warranty.md)
- Industry: [services-booking](modules/services-booking.md),
  [fnb-kitchen](modules/fnb-kitchen.md),
  [manufacturing-quality](modules/manufacturing-quality.md),
  [assets-maintenance](modules/assets-maintenance.md),
  [delivery-cod](modules/delivery-cod.md)

## Standards

- [i18n standard](standards/i18n-standard.md)
- [Google SEO standard](standards/seo-google-standard.md)

## Architecture decisions (ADR)

- [ADR-0001 — Foundation](adr/0001-foundation.md)
- [ADR-0002 — Architecture & operations](adr/0002-architecture-operations.md)
- [ADR-0003 — Infrastructure: Docker, Nginx, SSL](adr/0003-infrastructure-docker-nginx-ssl.md)

## Runbooks

- [Development](runbooks/development.md)
- [Deployment: Docker & SSL](runbooks/deployment-docker-ssl.md)
- [CI/CD & release](runbooks/ci-cd-release.md)
- [Backup & restore](runbooks/backup-restore.md)
- [Incident response](runbooks/incident-response.md)

## Security

- [Threat model](security/threat-model.md)
