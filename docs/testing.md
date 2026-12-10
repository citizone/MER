# MER test process

Three layers, all run with Node's test runner via tsx. No skipped tests.

## Layers

1. `tests/contract/` — legacy contract suite (kept, must stay green).
2. `tests/backend/modules/<module>/` — one folder per backend module
   (55 modules). Each suite boots the full API composition
   (`tests/support/api-harness.ts`, all modules, in-memory `api_sessions`
   DB stub, real SessionGuard/filters/hardening) and covers:
   - the systematic route matrix (`tests/support/route-matrix.ts`):
     every route of the module — unauthenticated 401, cross-tenant 403,
     staff-without-permission 403, owner never Forbidden/5xx/route-404;
   - bespoke lifecycle tests: happy-path CRUD/state transitions,
     validation boundaries, duplicates/conflicts/idempotency,
     pagination/search/filter/sort newest→oldest, tenant isolation,
     actor spoofing, injection-shaped inputs, error envelope.
3. `tests/frontend-api/modules/<module>/` — same module folders, driving
   the real frontend client functions (`frontend/src/lib/mer/*`) against
   the booted test API (`tests/support/frontend-harness.ts` wires
   `NEXT_PUBLIC_MER_API_URL` + stored session before import). Proves the
   exact method/path/payload/response mapping the admin uses.

## Coverage manifest gate

`tests/backend/coverage-manifest.test.ts` inventories backend modules,
controller routes, and frontend API call sites from source
(`tests/support/inventory.ts`) and fails when:

- a module lacks a test folder/tests in either layer, or skips tests;
- a route maps to an unknown module;
- a frontend call cannot be statically resolved or has no matching
  backend route (missing API — implement it, do not weaken the gate).

## Commands

```bash
pnpm test                    # legacy contract suite
pnpm test:backend:modules    # manifest + backend module suites
pnpm test:frontend-api       # frontend-API integration suites
pnpm test:all                # everything
```

## Adding a module

Create both folders with real tests, wire frontend calls through
`merGet/merPost/...` with resolvable path templates, and run
`pnpm test:all`. The manifest gate enumerates anything missing.
