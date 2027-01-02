-- 020-settings.sql — Normalized settings store (Muse 009, hardcode -> Setting -> DB).
--
-- Every operator/org-changeable value that used to be a hard-coded
-- constant in service code is declared once in the settings registry
-- (platform-core domain/settings-registry.ts: key, scope, type,
-- default = the former hard-coded value, validation bounds) and its
-- effective value lives here. Resolution order: branch override >
-- org override > global override > registry default (code). A row
-- exists only when someone actually changed the value; deleting the
-- row resets to the registry default.
--
-- Runtime today: the platform-core snapshot store is the read source
-- (hydrated at boot, write-through to mer_store_snapshots) and every
-- change is mirrored into these tables by the settings sink, exactly
-- like audit_events (019). The tables are the normalized graduation
-- target and the queryable history; do not write them directly.
--
-- Secrets never belong here: the registry refuses to declare keys
-- matching secret/token/password/credential, and the CHECK below
-- refuses such keys at the database layer too.

CREATE TABLE IF NOT EXISTS mer_settings (
    scope_type text NOT NULL CHECK (scope_type IN ('global', 'org', 'branch')),
    scope_id text NOT NULL DEFAULT '',
    module text NOT NULL,
    key text NOT NULL,
    value jsonb NOT NULL,
    value_type text NOT NULL CHECK (
        value_type IN ('number', 'string', 'boolean', 'select', 'json')
    ),
    version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
    updated_by text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (scope_type, scope_id, key),
    CHECK (key !~* '(secret|token|password|passwd|credential|api[-_]?key|private[-_]?key)'),
    CHECK (
        (scope_type = 'global' AND scope_id = '')
        OR (scope_type IN ('org', 'branch') AND scope_id <> '')
    )
);

CREATE INDEX IF NOT EXISTS mer_settings_module_idx
    ON mer_settings (module, key);
CREATE INDEX IF NOT EXISTS mer_settings_scope_idx
    ON mer_settings (scope_type, scope_id);

-- Append-only change history: one row per set/reset, before/after.
CREATE TABLE IF NOT EXISTS mer_settings_history (
    id text PRIMARY KEY,
    scope_type text NOT NULL CHECK (scope_type IN ('global', 'org', 'branch')),
    scope_id text NOT NULL DEFAULT '',
    module text NOT NULL,
    key text NOT NULL,
    action text NOT NULL CHECK (action IN ('set', 'reset')),
    before jsonb,
    after jsonb,
    actor_id text,
    source text CHECK (
        source IS NULL
        OR source IN ('admin', 'api', 'pos', 'storefront', 'system', 'seed', 'job')
    ),
    version integer NOT NULL CHECK (version >= 1),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mer_settings_history_key_idx
    ON mer_settings_history (key, created_at DESC);
CREATE INDEX IF NOT EXISTS mer_settings_history_scope_idx
    ON mer_settings_history (scope_type, scope_id, created_at DESC);

CREATE OR REPLACE FUNCTION mer_settings_history_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'mer_settings_history is append-only: % is forbidden', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS mer_settings_history_append_only_trigger
    ON mer_settings_history;
CREATE TRIGGER mer_settings_history_append_only_trigger
    BEFORE UPDATE OR DELETE ON mer_settings_history
    FOR EACH ROW
    EXECUTE FUNCTION mer_settings_history_append_only();
