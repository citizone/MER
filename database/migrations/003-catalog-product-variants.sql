-- GAP-01: catalog master-data extension. Products gain brand/category
-- references and structured attribute values (jsonb, keyed by attribute
-- set key); priced variants hang off the product in their own table.
-- All new product columns are nullable/have defaults, so rows written by
-- migrations 001-002 keep working unchanged.
ALTER TABLE catalog_products ADD COLUMN brand_id uuid;
ALTER TABLE catalog_products ADD COLUMN brand_name text;
ALTER TABLE catalog_products ADD COLUMN category_id uuid;
ALTER TABLE catalog_products ADD COLUMN attribute_values jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE catalog_product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL REFERENCES catalog_products (id),
  sku varchar(64) NOT NULL CHECK (sku ~ '^[A-Z0-9_-]{1,64}$'),
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  price bigint NOT NULL CHECK (price >= 0),
  compare_at_price bigint CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  UNIQUE (tenant_id, sku)
);
CREATE INDEX catalog_product_variants_product_idx
  ON catalog_product_variants (tenant_id, product_id);
