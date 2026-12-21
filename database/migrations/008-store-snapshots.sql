-- Persistence foundation: durable JSONB snapshots for every module
-- store (see packages/backend-platform/src/persistence/store-snapshots.ts).
-- One row per registered store ("<module>:<StoreClass>"); the API
-- hydrates stores from here on boot and write-throughs mutations, so
-- module data survives restarts instead of living only in process
-- memory. Catalog products/variants and api_sessions keep their
-- dedicated tables; hot modules can graduate from snapshots to
-- normalized tables later without changing this contract.
CREATE TABLE IF NOT EXISTS mer_store_snapshots (
    name text PRIMARY KEY,
    state jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
