# modules-user-accounts

User Accounts · *Ghi chú tiếng Việt: Tài khoản người dùng (nhân viên & khách hàng).*

Identity-facing account management for one tenant: staff invitations,
customer self-registration, credential policy, MFA, sessions/devices and
role assignment on top of the platform RBAC permission strings. Lifecycle
events are emitted into the platform audit trail (modules-audit-activity).

## Structure

- `user-accounts.module.ts` — NestJS wiring; imports
  `AuditActivityModule` so events land in the shared `AuditStore`.
- `domain/account.ts` — account model (kind, status, roles →
  permissions), public account view.
- `domain/password-policy.ts` — password strength, common-password
  blocklist, scrypt hashing, last-5 reuse prevention (USR-04).
- `domain/totp.ts` — RFC 6238 TOTP + one-time recovery codes (USR-05).
- `application/account-store.ts` — in-memory store (stable interface for
  a future PostgreSQL implementation).
- `application/user-accounts.service.ts` — lifecycle use cases.
- `presentation/http/user-accounts.controller.ts` —
  `orgs/:orgId/user-accounts` endpoints; writes require
  `user-accounts.manage`, session listing requires `user-accounts.read`.
- `domain/onboarding.ts` + `application/onboarding-progress.service.ts` +
  `presentation/http/onboarding.controller.ts` — onboarding progress
  (UX-07-T2): `GET/PUT/DELETE /orgs/:orgId/onboarding/progress[/:flowId]`
  storing only `{flowId, currentStepCode, draftRef, updatedAt}` per
  (org, user, flow); step completion is derived from the owning modules,
  never stored. Permissions `user-accounts.onboarding.read/write`
  (owner/admin/staff). The actor comes from the authenticated API
  session (`api_sessions.account_id`, migration 007) — a client-supplied
  `x-actor-id` is stripped by the session guard. The progress store is
  in-memory behind `OnboardingProgressStore`, like the account store.

## Notion mapping (USR-01..USR-08)

- **USR-01 — Account model:** `staff | customer` kinds; statuses
  `invited | active | suspended | closed`; every account carries a
  `tenantId`; cross-tenant accounts are invisible (404).
- **USR-02 — Lifecycle:** invite staff (one-time, 24h token) →
  accept sets password and activates; suspend revokes all sessions;
  close optionally anonymizes personal data; duplicate accounts merge
  into a primary (roles unioned, duplicate closed with `mergedIntoId`,
  history preserved).
- **USR-03 — Customer registration:** self-register with password
  policy enforced up front; account activates only after the email
  verification token (one-time, 24h) is confirmed.
- **USR-04 — Password policy:** min length + character classes, common
  password blocklist, no reuse of the current or last 5 passwords;
  scrypt-hashed credentials only.
- **USR-05 — MFA (TOTP):** enrolment returns the secret once; the record
  stores only its SHA-256 hash. Verification accepts TOTP codes (±1 step
  drift) or one-time recovery codes (consumed on use). Enrolment is
  voluntary for every role and never blocks sign-in; only accounts
  that enrolled face the TOTP challenge at login.
- **USR-06 — Sessions & devices:** session registry per account,
  list/revoke one/revoke all, trusted-device flag.
- **USR-07 — Role assignment:** roles resolve to platform permission
  strings via `ROLE_PERMISSIONS`; no parallel permission system.
  Assignment is audited as a sensitive `permission.change` event.
- **USR-08 — Audit events:** invite, activation, suspension, closure,
  merge, password change, role change and MFA events are appended to
  the audit trail with actor and tenant.

## Implementation checklist (NC01–NC05)

- [x] **USR-NC01 — Data & API design:** account/session model, token
  hashing, audit event contract (`user-account.*`, `permission.change`).
- [x] **USR-NC02 — Main flow:** invite → activate, register → verify,
  sessions, role assignment endpoints.
- [x] **USR-NC03 — Exceptions & recovery:** expired/used tokens, weak or
  reused passwords, MFA recovery codes, suspension revoking sessions,
  merge and anonymized closure.
- [x] **USR-NC04 — Tests & evidence:** `tests/contract/user-accounts.test.ts`
  covers lifecycle, merge, MFA, session revocation and tenant isolation.
- [ ] **USR-NC05 — Pilot release & measurement:** enable for the pilot
  tenant group, watch invite/activation completion and MFA enrolment
  rates for two weeks, then decide rollout (operational step).

## Development

```bash
pnpm test   # includes tests/contract/user-accounts.test.ts
pnpm build
```

Seed/config notes: no extra seed data. The TOTP secret vault and the
account store are in-memory until persistent implementations land behind
the same interfaces.
