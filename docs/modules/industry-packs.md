# modules-industry-packs (ENT)

**Group:** system · **Notion:** modules-industry-packs · **REST base:** `/api/v1/orgs/:orgId/industry-packs`

## Mission

Turn the generic ERP into a trade-specific starting point in one
step: an industry pack is a data template — the modules a business of
that trade typically enables, the default operating settings observed
in that trade, and the seed datasets that bootstrap its master data.

## Scope

- **Templates** ship as constants: `retail-electronics` (built from
  the three benchmarked Vietnamese chains — 30-day exchange window,
  5.000.000₫ free-shipping threshold, membership tiers at 3/15/50
  triệu, and seed datasets pointing straight at the repo's
  `seed-data/` folder), `fnb`, `services` and `manufacturing`.
  `getPack` validates every recommended module against the module
  catalog and fails loudly (`PACK_TEMPLATE_INVALID`) if a template
  ever names a module that does not exist.
- **Applying a pack** is a registry act, not a mutation spree: the
  application record freezes the recommended-module list and the
  settings snapshot, and other modules read their defaults from that
  record. Nothing here reaches into another module's store.
  Re-applying the same pack returns the live application; applying
  it again after another pack intervened supersedes the tenant's
  previous application of that pack, and packs of different trades
  may layer.
- **Compare** answers the onboarding question — module diff
  (only-in-A / only-in-B / common) plus per-key setting diffs between
  two packs. **Configuration** merges a tenant's live applications in
  application order into its effective settings and enabled-module
  union.

## Notion scope mapping

- Core scope (ENT cards): pack templates, apply/supersede registry,
  pack comparison, tenant configuration — 6 REST routes.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/industry-packs.test.ts` and
  `tests/contract/batch4b-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Validates against | module catalog (CORE-11) | every recommended slug must exist in `MODULE_CATALOG` |
| References | `seed-data/` | pack seed datasets are the seed files built by ARCH-25/27 |
| Read by | all modules | tenants' applied settings (exchange window, free-ship threshold, tiers) are defaults other modules consult |
| Audits to | modules-audit-activity | pack application actions |

## Remaining work

- Persistent (PostgreSQL) IndustryPacksStore behind the existing interface.
- Tenant-editable overrides on top of an applied snapshot, with drift reporting against the template.
- More trades (fashion retail, pharmacy, education) once their seed data exists.
