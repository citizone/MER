-- CATALOG-FIX-2012: catalog taxonomy registry + public catalog speed.
--
-- Categories/brands/tags/attributes/collections/labels/taxes now live
-- in ONE registry (the catalog store snapshot, like global options and
-- reviews), with canonical slugs on the product row. This migration
-- only adds the indexes the new repository filters need so the public
-- catalog and admin lists filter/paginate in SQL instead of scanning
-- the tenant (the N+1/full-scan that timed the storefront out):
--   * tenant + status + newest (admin/public list order)
--   * tenant + category slug / brand slug (structured filters)
--   * storefront jsonb GIN (categoryIds/tagIds/collectionIds/labelIds
--     containment + publishStatus/featured lookups)
--   * variants tenant + product (batch variant load) and tenant + sku
-- All IF NOT EXISTS: safe to re-run, no data change, no fake rows.
CREATE INDEX IF NOT EXISTS catalog_products_tenant_status_created_idx
  ON catalog_products (tenant_id, status, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS catalog_products_tenant_category_idx
  ON catalog_products (tenant_id, category_id);
CREATE INDEX IF NOT EXISTS catalog_products_tenant_brand_idx
  ON catalog_products (tenant_id, brand_id);
CREATE INDEX IF NOT EXISTS catalog_products_storefront_gin_idx
  ON catalog_products USING gin (storefront jsonb_path_ops);
CREATE INDEX IF NOT EXISTS catalog_product_variants_tenant_product_idx
  ON catalog_product_variants (tenant_id, product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS catalog_product_variants_tenant_sku_idx
  ON catalog_product_variants (tenant_id, sku);
