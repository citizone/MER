# Module classification & catalog taxonomy (CORE-11)

> Danh sách module hiện hành, nhóm A–H và số route: xem [index.md](index.md)
> (sinh tự động từ code). File này chỉ giữ quy tắc phân loại.

Every MER module is classified in one catalog — in code at
`packages/backend-modules/src/module-catalog.ts` (`MODULE_CATALOG`) — so
product, billing and the tenant admin UI all read the same taxonomy
instead of keeping their own lists. Each entry declares `slug`, `name`,
`group` (A–H; H is MER Platform & Website), `tier`
(`core` / `extended` / `industry`), `packageTiers`, `dependencies` and
`folder`.

## Code folders (ARCH-18)

Modules live in a physical group folder,
`packages/backend-modules/src/groups/<folder>/modules/<slug>`, recorded
on every catalog entry as `folder` and mirrored by the `GROUP_FOLDERS`
map in `module-catalog.ts` (the single source of truth for the mapping).
Each module keeps the same internal layout — `domain/`, `application/`,
`presentation/http/`, `<module>.module.ts`, `public.ts`. Consumers never
import deep paths: `src/public.ts` re-exports every module through the
group barrels (`src/groups/<folder>/index.ts`).

## Tiers

- **core** — foundation modules every deployment relies on; included in
  all package tiers.
- **extended** — cross-cutting capabilities layered on top of core
  modules; available from mid package tiers up.
- **industry** — vertical packs for a specific trade; sold as add-ons
  for that industry.

Rules enforced by `validateModuleCatalog` (and by
`tests/contract/module-classification.test.ts`): slugs are unique, group
and tier are valid, every module ships in at least one package tier,
every dependency slug exists in the catalog, and every entry's `folder`
is a valid folder that matches `GROUP_FOLDERS`.

## Tenant lookup & enablement (entitlements, CORE-05)

A tenant never toggles modules by editing the catalog. At runtime the
tenant's **entitlements** decide what is on: a module is *available*
when `isModuleEnabledForPackage(slug, tier)` is true and every module in
its `dependencies` is also available; the tenant admin can switch an
available module on or off (stored as a tenant entitlement override,
never in the catalog), and the API/UI only expose enabled modules.

## Adding a module

1. Add the code folder + catalog entry (`MODULE_CATALOG` + `GROUP_FOLDERS`).
2. Add its routes to `ROUTE_INVENTORY` and its test folders.
3. Add its description to `scripts/module-docs-data.json`, then run
   `node scripts/generate-module-docs.mjs` — this creates
   `docs/modules/<slug>.md` and updates [index.md](index.md).
