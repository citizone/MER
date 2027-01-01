-- 019-audit-logs.sql — Audit trail mirror table (AUD system core).
-- AuditStore (snapshot JSONB) remains the read source today; this
-- table is a write-only mirror fed by the optional onAppend sink for
-- future query offload. Append-only: a trigger blocks DELETE and any
-- UPDATE except a pure tier change (hot -> cold retention marking).
-- tenant_id / actor_id are text: tenant is a UUID for orgs but the
-- reserved "platform" scope and actor ids like "unknown"/"system"
-- are not UUIDs. Idempotent and safe on an old production database:
-- creates only new objects, touches nothing existing.

CREATE TABLE IF NOT EXISTS audit_events (
    id text PRIMARY KEY,
    tenant_id text NOT NULL,
    actor_id text NOT NULL,
    actor_name text,
    actor_roles jsonb,
    actor_permissions jsonb,
    branch_id text,
    action text NOT NULL,
    module text,
    object_type text NOT NULL,
    object_id text NOT NULL,
    object_name text,
    granted_by_id text,
    source text CHECK (
        source IS NULL
        OR source IN ('admin','api','pos','storefront','system','seed','job')
    ),
    result text CHECK (
        result IS NULL OR result IN ('allowed','denied')
    ),
    ip text,
    user_agent text,
    request_id text,
    correlation_id text,
    before jsonb,
    after jsonb,
    changes jsonb NOT NULL DEFAULT '[]'::jsonb,
    metadata jsonb,
    prev_hash text NOT NULL,
    hash text NOT NULL,
    tier text NOT NULL DEFAULT 'hot' CHECK (tier IN ('hot','cold')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_events_tenant_created_idx
    ON audit_events (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_tenant_module_created_idx
    ON audit_events (tenant_id, module, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_tenant_object_created_idx
    ON audit_events (tenant_id, object_type, object_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_tenant_actor_created_idx
    ON audit_events (tenant_id, actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_tenant_action_created_idx
    ON audit_events (tenant_id, action, created_at DESC);

-- Append-only guard: history can never be rewritten or erased.
-- The single permitted mutation is changing `tier` alone
-- (retention hot -> cold), mirroring AuditStore.applyRetention.
CREATE OR REPLACE FUNCTION audit_events_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'audit_events is append-only: DELETE is forbidden';
    END IF;
    IF NEW.id IS DISTINCT FROM OLD.id
        OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
        OR NEW.actor_id IS DISTINCT FROM OLD.actor_id
        OR NEW.actor_name IS DISTINCT FROM OLD.actor_name
        OR NEW.actor_roles IS DISTINCT FROM OLD.actor_roles
        OR NEW.actor_permissions IS DISTINCT FROM OLD.actor_permissions
        OR NEW.branch_id IS DISTINCT FROM OLD.branch_id
        OR NEW.action IS DISTINCT FROM OLD.action
        OR NEW.module IS DISTINCT FROM OLD.module
        OR NEW.object_type IS DISTINCT FROM OLD.object_type
        OR NEW.object_id IS DISTINCT FROM OLD.object_id
        OR NEW.object_name IS DISTINCT FROM OLD.object_name
        OR NEW.granted_by_id IS DISTINCT FROM OLD.granted_by_id
        OR NEW.source IS DISTINCT FROM OLD.source
        OR NEW.result IS DISTINCT FROM OLD.result
        OR NEW.ip IS DISTINCT FROM OLD.ip
        OR NEW.user_agent IS DISTINCT FROM OLD.user_agent
        OR NEW.request_id IS DISTINCT FROM OLD.request_id
        OR NEW.correlation_id IS DISTINCT FROM OLD.correlation_id
        OR NEW.before IS DISTINCT FROM OLD.before
        OR NEW.after IS DISTINCT FROM OLD.after
        OR NEW.changes IS DISTINCT FROM OLD.changes
        OR NEW.metadata IS DISTINCT FROM OLD.metadata
        OR NEW.prev_hash IS DISTINCT FROM OLD.prev_hash
        OR NEW.hash IS DISTINCT FROM OLD.hash
        OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
        RAISE EXCEPTION 'audit_events is append-only: only tier may change';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS audit_events_append_only_trigger ON audit_events;
CREATE TRIGGER audit_events_append_only_trigger
    BEFORE UPDATE OR DELETE ON audit_events
    FOR EACH ROW
    EXECUTE FUNCTION audit_events_append_only();
