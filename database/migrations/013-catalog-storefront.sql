-- STOREFRONT-01: Botble-style product editor. The catalog product gains
-- a permalink slug (unique per tenant when present) and a storefront
-- presentation profile as one jsonb document (description/content rich
-- text, publish status, featured/new-until, category/collection/label/
-- tag/tax/option assignments, featured + gallery images, related /
-- up-sell / cross-sell product ids, FAQs, SEO override and the
-- variation attribute definitions). Variants gain their own image,
-- shipping weight and default-variation flag. All columns are nullable
-- or defaulted, so rows written by migrations 001-012 keep working
-- unchanged; global options, collections/labels/taxes and product
-- reviews live in the catalog store snapshot (mer_store_snapshots),
-- like the SKU generation rules.
ALTER TABLE catalog_products
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS storefront jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS catalog_products_slug_per_tenant
  ON catalog_products (tenant_id, slug) WHERE slug IS NOT NULL;
ALTER TABLE catalog_product_variants
  ADD COLUMN IF NOT EXISTS image text,
  ADD COLUMN IF NOT EXISTS weight_grams integer
    CHECK (weight_grams IS NULL OR weight_grams >= 0),
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;
