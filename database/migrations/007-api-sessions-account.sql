-- UX-07-T2: record which account a bridged API session belongs to, so
-- the session guard can expose a trusted actor identity (x-actor-id)
-- for per-user surfaces such as onboarding progress. Existing rows
-- keep NULL and simply have no actor until the user signs in again.
ALTER TABLE api_sessions ADD COLUMN IF NOT EXISTS account_id uuid;
CREATE INDEX IF NOT EXISTS api_sessions_account_idx ON api_sessions (account_id);
