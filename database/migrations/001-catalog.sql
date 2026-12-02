CREATE TABLE catalog_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  sku varchar(64) NOT NULL CHECK (sku ~ '^[A-Z0-9_-]{1,64}$'),
  name varchar(150) NOT NULL CHECK (length(trim(name)) > 0),
  UNIQUE (tenant_id, sku)
);
CREATE TABLE api_sessions (
  token_hash char(64) PRIMARY KEY,
  tenant_id uuid NOT NULL,
  permissions text[] NOT NULL DEFAULT '{}',
  expires_at timestamptz NOT NULL
);
