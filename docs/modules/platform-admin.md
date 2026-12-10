# modules-platform-access — Platform Admin (CORE-01 + CORE-06)

**Group:** system (G) · **Notion:** modules-platform-access · **REST base:** `/api/v1/platform/tenants` + `GET /api/v1/orgs/:orgId/branding`
**Code:** `packages/backend-modules/src/groups/system/modules/platform-admin`

## Mission

The platform operator's surface: creating tenants, running their
lifecycle and governing their branding. It is the one module that is
deliberately **not** org-scoped — tenants are its resources, not its
caller context. It exists as a dedicated module because
`backend-platform` is a contract library (tenant context, audit,
outbox, API standard) with no HTTP surface, and `user-accounts` is
org-scoped by definition; neither could host a cross-tenant API
without breaking its own contract.

## Permission model

Platform permissions are a family of their own, distinct from every
tenant role: `platform.tenants.read`, `platform.tenants.manage`,
`platform.branding.read`. They are carried only by platform sessions
(reserved tenant scope `platform`, see `PLATFORM_TENANT_ID` in
backend-platform `tenant.ts`) and are enforced **in the service** on
every method — the platform surface has no tenant session to lean on,
so the check is not delegated to the org session guard. The session
guard additionally recognises `platform.*` permissions at the edge:
only a session of the platform scope carrying the declared permission
passes, and a tenant's own session never satisfies a platform route.
The controller receives the caller identity through the platform
session bridge headers (`x-actor-id`, `x-actor-permissions`), which
the API gateway resolves from the platform session; the service
re-checks the permission on every call regardless.

## Tenant provisioning (CORE-01)

`POST /platform/tenants` (idempotency key required — `Idempotency-Key`
header or `requestKey` in the body):

1. A replay with an already-used request key returns the original
   tenant (`replayed: true`) and never creates a second tenant or
   owner. The generated credentials are **not** returned again.
2. The slug must match `^[a-z0-9][a-z0-9-]{0,63}$` and be unique
   platform-wide (`409 TENANT_SLUG_TAKEN`).
3. The first owner is created entirely through the user-accounts
   public surface: `inviteStaff` with role `owner`, then
   `acceptInvite` with a generated 18-character password that
   satisfies the USR-04 policy. The password is returned **once**, in
   this response only (`initialCredentials`); at rest it exists
   solely as the scrypt hash user-accounts stores.
4. Default configuration is seeded: package tier (default `starter`)
   and a branding record (app name = tenant name, MER default
   colours, timezone `Asia/Ho_Chi_Minh`, locale `vi-VN`, optional
   industry template reference).
5. The tenant is registered `active` in the shared tenant status
   registry, an audit event `platform.tenant-provisioned` is written
   under the new tenant, and `platform.tenant-provisioned` is
   appended to the outbox.

`GET /platform/tenants` (filter by status, paginated) and
`GET /platform/tenants/:tenantId` serve the console.

## Lifecycle: suspend / activate (CORE-01)

`POST /platform/tenants/:tenantId/suspend` and `.../activate` flip
the tenant's entry in the shared `TenantStatusRegistry`
(backend-platform `tenant.ts`). The session guard consults that
registry for every org-scoped route: while a tenant is suspended,
all of its org traffic is refused (`403`, `TENANT_SUSPENDED` at the
tenancy layer via `assertTenantActive`). No org module knows about
suspension. Repeating the current status is a no-op. Tenants the
platform API never provisioned (deployment-seeded) have no registry
entry and are treated as active.

## Branding (CORE-06) — the contract the frontend themes with

One record per tenant:

| Field | Rules |
| --- | --- |
| `appName` | non-empty, ≤ 80 chars |
| `logoUrl` | absolute `http(s)` URL, or `null` to clear |
| `primaryColor`, `accentColor` | hex `#RGB` or `#RRGGBB`; stored normalized to uppercase `#RRGGBB` |
| `timezone` | IANA name (validated), default `Asia/Ho_Chi_Minh` |
| `locale` | `vi` / `vi-VN` shape, default `vi-VN` |
| `industryTemplateId` | optional ID reference into industry-packs |
| `version` | starts at 1, +1 on every accepted change |

- Platform side: `GET` / `PUT /platform/tenants/:tenantId/branding`.
- Tenant side: `GET /api/v1/orgs/:orgId/branding`
  (permission `platform.branding.read`) returns the same record —
  this is the response the admin frontend themes itself with on
  load. Branding is data only; it never forks code per tenant.
- A PUT validates everything before saving; an invalid colour or
  logo is `400` (`INVALID_COLOR` / `INVALID_LOGO_URL`) and nothing is
  written. A PUT that changes nothing is a no-op (no version bump).
  An accepted change is audited with the field-level diff
  (`platform.branding-updated`) and emits
  `platform.tenant-branding-changed` with `{ tenantId, version,
  changedFields }`, so frontends and caches can invalidate precisely.

## Persistence note

Like every MER module today, the registry ships with an in-memory
store behind the `PlatformTenantStore` interface; the same interface
is what a PostgreSQL implementation must honour. The tenant status
registry is process-wide platform state for the same reason the
session guard resolves sessions from shared infrastructure; a
database-backed registry is the production path and changes no API.

## Login E2E evidence (PADM-NC02)

`scripts/e2e-login.mjs` proves the sign-in chain against a running
API (health → verify-credentials → MFA challenge when enabled →
session creation → authenticated read → revocation) and prints
PASS/FAIL lines safe to attach as evidence; credentials come only
from environment variables and are never printed. Closing
PADM-NC02 still requires one run against production with a
dedicated E2E account by the operator — no production credential
is available to automation. Live smoke on 10/12/2026
(`scripts/smoke-test.sh https://mercms.shop`): storefront, API
health (`/api/v1/health`), admin login page, uploads mount and www
redirect all PASS; the TLS expiry check could not run from the
sandboxed egress-proxy environment and must be confirmed from an
operator machine.
