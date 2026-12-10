-- Catalog records carry creation/update timestamps so admin lists can
-- sort newest first (MER admin principles) and screens can show them.
ALTER TABLE catalog_products ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE catalog_products ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE catalog_product_variants ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE catalog_product_variants ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX catalog_products_tenant_created_idx
  ON catalog_products (tenant_id, created_at DESC);
