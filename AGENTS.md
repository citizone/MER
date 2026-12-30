# AGENTS.md — MER ERP

## Knowledge graph (Graphify)

This repo is mapped with Graphify so agents can understand structure
without grepping the whole tree.

- Before answering architecture questions or tracing impact, read
  `graphify-out/GRAPH_REPORT.md` (god nodes, community hubs) if it
  exists, and query the graph instead of scanning raw files:
  `graphify explain "<symbol>"`, `graphify query "<question>"`,
  `graphify path "<A>" "<B>"`, `graphify affected "<symbol>"`,
  `graphify god-nodes`, `graphify cycles`.
- If `graphify-out/` is missing or stale (compare the report's
  "Built from commit" with `git rev-parse HEAD`), rebuild it with
  `graphify update .` — AST extraction only, no LLM/API cost.
  Install once with `uv tool install graphifyy` (or
  `pip install graphifyy`).
- `graphify-out/` is generated (graph.json is ~23 MB) and gitignored;
  never commit it. `.graphifyignore` excludes `template_admin/` and
  dependency/build trees from extraction.
- Graph edges marked INFERRED are guesses: verify against source
  before acting on them.

## Project rules

- Admin UI follows `template_admin/` (licensed Velzon template):
  reuse its views, components, CSS/JS and libraries; do not invent a
  new interface. Wire real APIs into template screens.
- Backend modules live under
  `packages/backend-modules/src/groups/<group>/modules/<module>/`
  with a REST surface inventoried in
  `tests/contract/module-groups.test.ts`; admin menus are generated
  from that inventory (`frontend/scripts/generate-module-menus.mjs`).
- Deploy/update on the VPS with `bash manage.sh update` (builds only
  changed services); avoid `--no-cache` and `docker builder prune`.
- Admin UI principles are binding: see `template_admin/docs/admin-ui-principles.md`
  (Velzon views from template_admin, per-module dashboard + list +
  detail-page CRUD + settings, auto-search, newest-first, inline
  validation, no API details shown in admin, no docs in menus,
  vi+en only, real data only).
- i18n: source code is standard English; user-facing text lives only in
  `frontend/src/components/Common/locales/en.json` + `vi.json` (exactly
  two languages, keys `mer.*`). Search/filter must normalize text
  (trim, collapse whitespace, case-fold, strip Vietnamese diacritics)
  via `normalizeSearchText`/`matchesSearch` so spacing/diacritics never
  skew results. Guard: `tests/contract/i18n-guard.test.ts`.
