-- Brand/category references are slug strings everywhere above the
-- database: the domain record (brandId/categoryId?: string), the REST
-- API, the admin and seed-data/products.json all use slugs such as
-- 'apple' and 'dien-thoai-iphone'. Migration 003 declared these
-- columns uuid, so the first real db:seed run (and any API product
-- create carrying a slug brand/category) failed in production with
-- "invalid input syntax for type uuid". Convert both columns to text;
-- existing uuid values (if any) survive as their text form.
ALTER TABLE catalog_products
  ALTER COLUMN brand_id TYPE text USING brand_id::text;
ALTER TABLE catalog_products
  ALTER COLUMN category_id TYPE text USING category_id::text;
