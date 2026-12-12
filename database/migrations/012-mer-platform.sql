-- MER Platform site administration (module mer-platform).
--
-- Runtime persistence follows the platform foundation every module
-- uses: the module store is registered through registerPersistentStore
-- and write-through persisted to mer_store_snapshots (migration 008)
-- under the name "mer-platform:InMemoryMerPlatformStore", hydrated on
-- API boot, so settings/items/history survive restarts in Postgres.
-- This migration (a) guarantees that snapshot table exists even on a
-- database that skipped 008, and (b) creates the normalized
-- mer_platform_* schema mirroring the module's documents, so the
-- module can graduate from snapshot to per-table repositories (like
-- catalog did) without a later schema design step. The tables are
-- intentionally not written by the current runtime; do not treat rows
-- there as a second source of truth until that graduation lands.
CREATE TABLE IF NOT EXISTS mer_store_snapshots (
    name text PRIMARY KEY,
    state jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mer_platform_settings (
    tenant_id text PRIMARY KEY,
    site_key text NOT NULL UNIQUE,
    domain text NOT NULL DEFAULT '',
    draft jsonb NOT NULL,
    published jsonb,
    published_version integer NOT NULL DEFAULT 0,
    published_at timestamptz,
    updated_by text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mer_platform_items (
    id uuid PRIMARY KEY,
    tenant_id text NOT NULL,
    kind text NOT NULL CHECK (kind IN ('page', 'article', 'project', 'pricing-plan', 'faq', 'menu-item', 'seo')),
    slug text NOT NULL,
    locale text NOT NULL CHECK (locale IN ('vi', 'en')),
    title text NOT NULL,
    summary text NOT NULL DEFAULT '',
    body text NOT NULL DEFAULT '',
    data jsonb NOT NULL DEFAULT '{}'::jsonb,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    sort_order integer NOT NULL DEFAULT 0,
    version integer NOT NULL DEFAULT 1,
    published_at timestamptz,
    created_by text,
    updated_by text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, kind, locale, slug)
);
CREATE INDEX IF NOT EXISTS mer_platform_items_tenant_kind_status_idx
    ON mer_platform_items (tenant_id, kind, status, sort_order);

CREATE TABLE IF NOT EXISTS mer_platform_history (
    id uuid PRIMARY KEY,
    tenant_id text NOT NULL,
    action text NOT NULL,
    object_type text NOT NULL CHECK (object_type IN ('settings', 'item')),
    object_id text NOT NULL,
    summary text NOT NULL DEFAULT '',
    actor_id text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mer_platform_history_tenant_created_idx
    ON mer_platform_history (tenant_id, created_at DESC);
