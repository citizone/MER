# @mer/backend-modules

All MER backend feature modules, organised in **group folders**
(ARCH-18) under `src/groups/<group>/modules/<module>`. Each module keeps
the same internal layout — `domain/`, `application/`,
`presentation/http/`, `<module>.module.ts`, `public.ts`, `README.md` —
only its containing folder changed.

Consumers never import deep paths: `src/public.ts` re-exports every
module through the group barrels (`src/groups/system/index.ts`,
`src/groups/ecommerce/index.ts`), so `@mer/backend-modules` exposes the
same names as before the restructure (e.g. `CatalogModule`,
`UserAccountsModule`, `ProductSeoModule`, `PublicSeoController`, the
permission key constants and the CORE-11 catalog helpers).

## Group taxonomy

| Code folder | Notion group(s) | Modules today | Scope |
| --- | --- | --- | --- |
| `system` | G — Platform | `architecture-operations`, `user-accounts`, `audit-activity` | Platform foundation: architecture/ops, identity & accounts, audit trail |
| `ecommerce` | D — Sales / E — Supply | `catalog`, `product-seo` | Public commerce surface: product catalog (system of record) and the storefront SEO pipeline |
| `operations` | A — Operations | — (roadmap) | Product scope, executive workspace, reporting, BI/budget, strategy/OKR, release progress |
| `people` | B — HR | — (roadmap) | People & payroll, performance, projects & tasks |
| `finance` | C — Finance | — (roadmap) | Accounting, finance & debt, multi-company governance, documents & approvals |
| `sales` | D — Sales | — (roadmap) | POS, CRM, B2B sales, omnichannel, marketing automation, warranty care |
| `supply` | E — Supply | — (roadmap) | Inventory/warehouse, purchasing, delivery & COD, manufacturing & quality, assets |
| `industry` | F — Industry | — (roadmap) | Industry packs, booking services, F&B |

`ecommerce` is a cross-cutting folder: its modules are classified in the
catalog under their Notion groups (catalog = E, product-seo = E) but
physically grouped because they serve the storefront surface together.
The single source of truth for slug → folder is `GROUP_FOLDERS` in
`src/module-catalog.ts`; `validateModuleCatalog` fails when a catalog
entry disagrees with it.

## Adding a module

1. Pick the folder by the table above (Notion group first; storefront
   commerce goes to `ecommerce`, platform capabilities to `system`).
2. Create `src/groups/<folder>/modules/<slug>/` with the standard layout.
3. Register the module in its group barrel (`src/groups/<folder>/index.ts`)
   and add a classification entry (slug, group, tier, package tiers,
   dependencies, `folder`) plus the `GROUP_FOLDERS` mapping in
   `src/module-catalog.ts`.
4. Wire the Nest module in `apps/api/src/app.module.ts` via the package
   root import — never via a deep path.
5. Follow the REST standard below and add contract tests under
   `tests/contract/`.

## REST standard (ARCH-03, completed in ARCH-18)

- Base path `/api/v1/orgs/:orgId/<resource-plural>`; public storefront
  reads live under `/api/v1/public/:storefront/...` and stay tenant-bound
  through the storefront.
- Lists are paginated with `parsePageQuery`/`paginate` from
  `@mer/backend-platform` (`page`, `pageSize`, default 50, max 200) and
  return the shared envelope shapes; errors go through `ApiError` and
  the standard error envelope (`code`/`message`/`requestId`).
- Verbs: `GET` list/detail, `POST` create and `POST /:id/<action>` for
  lifecycle actions, `PATCH` partial update, `DELETE` for removal —
  a soft close when the domain keeps history (catalog products,
  user accounts), never a hard delete of auditable data.
- Every handler declares its permission with
  `SetMetadata('mer:required-permission', '<module>.<read|manage>')`;
  the session guard enforces it. Read endpoints use `.read`, mutations
  `.manage`.
- The full per-module route inventory is asserted in
  `tests/contract/module-groups.test.ts` (`ROUTE_INVENTORY`).
