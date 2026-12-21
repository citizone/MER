# MER Admin — frontend/

The dedicated admin console for MER ERP. Next.js 16 + React 19 +
Bootstrap 5 (Velzon), TypeScript, Redux Toolkit.

This directory was scaffolded from `template_admin/` — the Velzon
template that is this project's UI/UX standard. Layout, components,
theme and responsive behaviour are the template's own; do not hand-roll
replacement layout/CSS here. What MER adds on top of the foundation
(FE-01..04: MER theme, ARCH-03 API client, auth wired to user-accounts):

- **Menu-per-module navigation.** Every backend module is one top-level
  sidebar menu; its submenus (Chức năng chính / Cài đặt / Cấu hình /
  Logs & Tracking) are generated from the backend's ROUTE_INVENTORY —
  see `src/config/module-menus.ts` and
  `scripts/generate-module-menus.mjs`. Full notes:
  `docs/frontend-architecture.md` in the repo root docs.
- **Reference module.** `catalog-inventory` (Tồn kho) is implemented
  end-to-end under `src/components/mer/inventory/` +
  `src/lib/mer/inventory.ts`; other modules show their real endpoint
  map until their screen wave lands.

## Scope: MER screens only

`frontend/` contains only MER product screens. The Velzon demo surface
(demo dashboards, the ecommerce/chat/mail/calendar demo features and
their Redux slices, mock data and demo-only components) was pruned on
2026-12-08; `template_admin/` stays in the repo purely as the UI/UX
reference library and is not part of any Docker build. When a new
screen is needed, extract its view/CSS/components from
`template_admin/` and wire the backend REST APIs — do not copy demo
areas wholesale, and do not hand-write a replacement interface.

## First-time setup on a fresh clone

```bash
bash frontend/scripts/sync-template-assets.sh   # binary assets from template_admin/
cd frontend && npm ci --legacy-peer-deps && npm run dev
```

Binary assets (fonts, raster images, favicon) are not duplicated into
this directory in git; the sync script mirrors them from
`template_admin/`, which remains their single source of truth.

## Configuration

Copy `.env.example` to `.env.local`. The values that matter:

- `NEXT_PUBLIC_MER_API_URL` — ARCH-03 API base (default
  `http://localhost:3001/api/v1`).
- `NEXT_PUBLIC_MER_ORG_ID` — default organisation (tenant) id.
- No mock mode: the console always calls the real API. Demo data is
  seeded into Postgres with `pnpm db:seed` (see
  `docs/runbooks/database-seed.md`).
- `NEXT_PUBLIC_BASE_PATH` — empty: the console serves at the root of
  its host in production and local dev alike (no basePath).

## Production

Built by this directory's `Dockerfile` and run as the `frontend`
service in `compose.prod.yaml` (nginx serves it at the root of the
admin subdomain, https://admin.mercms.shop).
Deployment + SSL: `docs/runbooks/deployment-docker-ssl.md`.
Data safety (uploads/database survive every rebuild): `docs/data-safety.md`.
