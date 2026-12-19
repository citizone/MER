-- Worker B hardening: catalog relation integrity at the database level.
--
-- 1. A variant's product reference was a plain FK to catalog_products(id),
--    so at the SQL level a variant of tenant A could point at a product
--    of tenant B. Add a composite (tenant_id, product_id) FK. It is
--    NOT VALID so existing rows (including any historical cross-tenant
--    orphans) do not block the deploy; new/updated rows are enforced
--    immediately, and operators can VALIDATE CONSTRAINT after cleaning
--    legacy rows.
-- 2. Variant prices gain the same upper bound the API enforces
--    (1e12 VND), NOT VALID for the same legacy-data reason.
-- 3. At most one default variant per product: dedupe existing rows
--    (keep the most recently updated default, clear the rest) before
--    creating the partial unique index, so the index build cannot
--    fail on legacy duplicates.

CREATE UNIQUE INDEX IF NOT EXISTS catalog_products_tenant_id_uidx
  ON catalog_products (tenant_id, id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'catalog_product_variants_tenant_product_fk'
  ) THEN
    ALTER TABLE catalog_product_variants
      ADD CONSTRAINT catalog_product_variants_tenant_product_fk
      FOREIGN KEY (tenant_id, product_id)
      REFERENCES catalog_products (tenant_id, id)
      NOT VALID;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'catalog_product_variants_price_bound_check'
  ) THEN
    ALTER TABLE catalog_product_variants
      ADD CONSTRAINT catalog_product_variants_price_bound_check
      CHECK (price <= 1000000000000)
      NOT VALID;
  END IF;
END $$;

UPDATE catalog_product_variants v
SET is_default = false
WHERE v.is_default
  AND EXISTS (
    SELECT 1 FROM catalog_product_variants other
    WHERE other.tenant_id = v.tenant_id
      AND other.product_id = v.product_id
      AND other.is_default
      AND (other.updated_at > v.updated_at
           OR (other.updated_at = v.updated_at AND other.id > v.id))
  );

CREATE UNIQUE INDEX IF NOT EXISTS catalog_product_variants_one_default_uidx
  ON catalog_product_variants (tenant_id, product_id)
  WHERE is_default;
