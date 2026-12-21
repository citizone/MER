-- GAP-16 / GAP-18 (Phase-2 Batch 9): product kinds beyond the standard
-- stocked good. `product_type` is NULL for standard products (every
-- existing row keeps its meaning); 'configurable-build' marks a
-- build-to-order product (e.g. a customer-composed PC) whose build
-- definition — component slots, data-driven compatibility rules and
-- the assembly fee — lives in the `build_spec` jsonb document;
-- 'digital-service' marks a non-physical service good (sim / scratch
-- card / top-up) that carries no warehouse stock movement at the till.
ALTER TABLE catalog_products
  ADD COLUMN product_type text
    CHECK (product_type IS NULL OR product_type IN ('configurable-build', 'digital-service'));
ALTER TABLE catalog_products
  ADD COLUMN build_spec jsonb;
