-- PIM-01 / PIM-02 completion (Phase-2 Batch 11): the catalog master
-- record gains the fields the PIM cards ask for. `barcode` is the
-- record's copy of its scannable code (the INV-BARCODE-01 registry in
-- catalog-inventory stays the assignment authority); `base_unit` is
-- the unit stock is kept in and `unit_conversions` the product's
-- other units as a jsonb list of { unit, factor } into the base unit.
-- 'combo' joins the product_type set: a fixed bundle whose
-- definition — components with quantities, its own price, an
-- optional effective window and a version — lives in `combo_spec`.
ALTER TABLE catalog_products
  DROP CONSTRAINT IF EXISTS catalog_products_product_type_check;
ALTER TABLE catalog_products
  ADD CONSTRAINT catalog_products_product_type_check
  CHECK (product_type IS NULL OR product_type IN ('configurable-build', 'digital-service', 'combo'));
ALTER TABLE catalog_products
  ADD COLUMN barcode text,
  ADD COLUMN base_unit text,
  ADD COLUMN unit_conversions jsonb,
  ADD COLUMN combo_spec jsonb;
ALTER TABLE catalog_product_variants
  ADD COLUMN barcode text;
CREATE UNIQUE INDEX catalog_products_barcode_per_tenant
  ON catalog_products (tenant_id, barcode) WHERE barcode IS NOT NULL;
CREATE UNIQUE INDEX catalog_product_variants_barcode_per_tenant
  ON catalog_product_variants (tenant_id, barcode) WHERE barcode IS NOT NULL;
