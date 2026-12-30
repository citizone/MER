# Frontend architecture (admin console)

*Ghi chú tiếng Việt: Kiến trúc frontend admin — mỗi module backend là một
menu lớn; cấu trúc menu sinh từ chính API của backend.*

## Layout of the land

- `frontend/` is the dedicated admin console. It was scaffolded from the
  Velzon template in `template_admin/` — the project's UI/UX standard.
  Layout, components, theme (SCSS) and responsive behaviour are the
  template's, copied faithfully; MER does not hand-roll layout CSS.
- `template_admin/` stays in the repo as the reference standard and the
  source of binary assets (fonts/images), mirrored into `frontend/` by
  `frontend/scripts/sync-template-assets.sh` on a fresh clone.
- The app is a Next.js (App Router) + React + Bootstrap 5 application,
  served in production by nginx under `/admin/` (basePath), built by
  `frontend/Dockerfile`, run as the `frontend` compose service.

## Navigation = the backend's route inventory

One backend module = one top-level sidebar menu. Under it, submenus are
the module's resource groups, classified as:

- **functions** — main business resources (lists, CRUD, actions);
- **settings** — tunable parameters (thresholds, policies, fee tables…);
- **configuration** — connections and automation config (channels,
  providers, API keys, rules…);
- **logs** — history / tracking / audit surfaces (movements, traces,
  deliveries…).

The map is data, not hand-written JSX: `frontend/src/config/module-menus.ts`
is **generated** from `ROUTE_INVENTORY` in
`tests/contract/module-groups.test.ts` by
`frontend/scripts/generate-module-menus.mjs`. Every submenu records the
exact ARCH-03 endpoints (method, path, permission) its screen consumes.
When a backend batch adds routes, regenerate:

```bash
node frontend/scripts/generate-module-menus.mjs
```

Current map: 41 modules, 657 routes, 201 submenus. The sidebar
(`src/layouts/Layouts/LayoutMenuData.tsx`) and the dashboard hub render
from this config, so navigation cannot drift from the real API.

## Routing

- `/modules/<slug>` — module landing page: its submenu map grouped by kind.
- `/modules/<slug>/<section>` — one submenu screen.
- Modules with dedicated screens render them from the dynamic route;
  the rest render an honest placeholder that shows the endpoint map (no
  fabricated data) until their wave lands.
- `/mer/<section>` — the FE-02 legacy placeholder routes, kept for
  backward compatibility.

## The reference module: catalog-inventory

`src/lib/mer/inventory.ts` + `src/components/mer/inventory/InventorySection.tsx`
implement **all nine** submenus of Tồn kho end-to-end (warehouses,
balances + by-condition, movement ledger, receipts/issues/adjustments/
transfers/reservations, thresholds) against the ARCH-03 client
(`src/lib/mer/api.ts`). There is no mock mode: demo data is seeded
into Postgres with `pnpm db:seed` (docs/runbooks/database-seed.md).

## Adding a screen for another module (the wave pattern)

1. Add `src/lib/mer/<module>.ts`: typed wrappers over `merGet/merPost/
   merPut/merPatch/merDelete`, types mirroring the backend domain model,
   No mock fixtures — seed demo data via `pnpm db:seed`.
2. Add `src/components/mer/<module>/<Module>Section.tsx`: one component
   per submenu, Velzon primitives only (Card, Table, Form, BreadCrumb).
3. Dispatch from `src/app/(with-layout)/modules/[module]/[section]/page.tsx`
   for that slug (one `if` per implemented module).
4. Nothing else changes: the menu, the module landing page and the
   dashboard hub already link there via the generated config.

## Data safety

The frontend image contains no user data. Uploads and the database live
outside containers and outside the repo — see `docs/data-safety.md`.

## Known follow-up: API docs (Swagger)

The API currently exposes **no OpenAPI document** (no `@nestjs/swagger`
in `apps/api`; `docs/rest-api-coverage.md` is a maintained markdown
audit, not a machine-readable spec). A Swagger UI service is therefore
deliberately **not** wired yet — pointing it at a non-existent spec would
fake the capability. When the backend adds an OpenAPI endpoint (e.g.
`/api/docs-json`), add a `swagger-ui` service (profile `docs`) and an
nginx `location /swagger/` proxying to it, mirroring the `/admin/` route.
