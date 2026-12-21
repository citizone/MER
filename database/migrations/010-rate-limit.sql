-- Shared fixed-window rate-limit counters (HTTP hardening).
--
-- The public/auth rate limit previously counted in process memory,
-- so N API instances granted N times the configured allowance.
-- Buckets now live in Postgres: one row per (bucket, window), the
-- API increments with a single atomic upsert
-- (INSERT ... ON CONFLICT DO UPDATE ... RETURNING hit_count) and
-- prunes expired windows opportunistically. bucket_key is a SHA-256
-- hash of "scope:client-ip" — client IPs are not stored in
-- plaintext. Safe to re-run: table and index are IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS mer_rate_limit_buckets (
    bucket_key text NOT NULL,
    window_start timestamptz NOT NULL,
    hit_count bigint NOT NULL DEFAULT 0 CHECK (hit_count >= 0),
    reset_at timestamptz NOT NULL,
    PRIMARY KEY (bucket_key, window_start)
);
CREATE INDEX IF NOT EXISTS mer_rate_limit_buckets_reset_at_idx
    ON mer_rate_limit_buckets (reset_at);
