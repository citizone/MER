# MFA recovery (operator reset) & TOTP secret storage

MFA enrolment is voluntary; accounts that enabled it face a TOTP
challenge at sign-in. The TOTP secret is persisted on the account
record **AES-256-GCM encrypted** (`secretCiphertext`, key from
`MER_MFA_SECRET_KEY`), so enrolment survives API restarts.

## Required production key

Set in the VPS `.env` before anyone enrols MFA in production:

```bash
openssl rand -base64 32   # paste as MER_MFA_SECRET_KEY=... in .env
```

- 32 bytes, base64 or hex. Passed to api/worker/migrate containers
  via compose. Back it up with the rest of `.env`: losing or
  rotating it makes stored secrets undecryptable (affected users
  fall back to recovery codes or the operator reset below).
- Production without the key **refuses new enrolments** instead of
  storing an unrecoverable secret. Local/test use a fixed dev key
  automatically (protects nothing; never use with real data).

## Locked out? Operator reset

Accounts enrolled before `secretCiphertext` existed (or with a lost
authenticator and no recovery code) cannot pass the TOTP challenge.
Disable MFA for the account server-side:

```bash
cd /www/wwwroot/MER
bash manage.sh update
docker compose -f compose.yaml -f compose.prod.yaml run --rm \
  -e MER_MFA_RESET_EMAIL=owner@example.com \
  -e MER_MFA_RESET_CONFIRM=reset-mfa \
  migrate pnpm mfa:reset
bash manage.sh restart api
```

Then sign in with email + password only, and re-enrol MFA from the
admin if wanted (with `MER_MFA_SECRET_KEY` set first).

Rules:

- Refuses without both `MER_MFA_RESET_EMAIL` and
  `MER_MFA_RESET_CONFIRM=reset-mfa`. Never prints secrets/passwords.
- Idempotent: already-off MFA reports `changed=false`.
- Same email in several tenants: add
  `-e MER_MFA_RESET_ORG_ID=<org-uuid>` to choose one.
- Audited as `user-account.mfa_reset` by actor `operator:mfa-reset`.
- The API restart is required: the reset flushes store snapshots to
  Postgres, and the running API hydrates them on boot.
