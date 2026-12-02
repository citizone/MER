# Module classification & catalog taxonomy (CORE-11)

Every MER module is classified in one catalog — in code at
`packages/backend-modules/src/module-catalog.ts` (`MODULE_CATALOG`) — so
product, billing and the tenant admin UI all read the same taxonomy
instead of keeping their own lists.

## Groups (A–G)

| Group | Scope |
| --- | --- |
| A | Operations (product scope, executive workspace, reporting, BI/budget, strategy/OKR, progress) |
| B | HR (people & payroll, performance, projects & tasks) |
| C | Finance (accounting, finance & debt, multi-company governance, documents & approvals) |
| D | Sales (POS, product/PIM, customer CRM, B2B sales, omnichannel commerce, marketing automation, warranty care) |
| E | Supply (catalog & inventory, advanced warehouse, purchasing, delivery & COD, manufacturing & quality, assets & maintenance) |
| F | Industry solutions (business/industry packs, booking services, F&B) |
| G | Platform (platform & access, UI experience, architecture & operations, integrations & invoicing, automation & API, user accounts, audit & activity) |

## Tiers

- **core** — foundation modules every deployment relies on (identity,
  audit, architecture, catalog). Included in all package tiers.
- **extended** — cross-cutting capabilities layered on top of core
  modules; available from mid package tiers up.
- **industry** — vertical packs for a specific trade (group F); sold as
  add-ons for that industry.

## Classification record

Each catalog entry declares:

```ts
{
  slug: 'user-accounts',          // stable, code-safe identifier
  group: 'G',
  tier: 'core',
  packageTiers: ['starter', 'growth', 'business', 'enterprise'],
  dependencies: ['audit-activity'],
}
```

Rules enforced by `validateModuleCatalog` (and by
`tests/contract/module-classification.test.ts`): slugs are unique, group
and tier are valid, every module ships in at least one package tier, and
every dependency slug exists in the catalog.

## Tenant lookup & enablement (entitlements, CORE-05)

A tenant never toggles modules by editing the catalog. At runtime the
tenant's **entitlements** (CORE-05) decide what is on:

1. The tenant's package tier is looked up from its subscription.
2. A module is *available* when `isModuleEnabledForPackage(slug, tier)`
   is true and every module in its `dependencies` is also available.
3. The tenant admin can switch an available module on or off; the choice
   is stored as a tenant entitlement override, never in the catalog.
4. The API checks entitlements per request (module routes are only
   registered for enabled modules), and the UI builds its navigation
   from the same enabled set, grouped by A–G.

Current catalog: `architecture-operations` (G, core), `catalog`
(E, core), `audit-activity` (G, core, depends on
architecture-operations), `user-accounts` (G, core, depends on
audit-activity).
