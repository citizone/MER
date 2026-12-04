-- GAP-13: used goods as their own business line. Products and variants
-- gain a condition ('new' | 'used', default 'new' so every existing row
-- keeps its meaning), an optional used-goods grading on the A-D scale
-- trade-in valuations use, and an optional per-record warranty length
-- in months (used goods usually carry a shorter warranty).
ALTER TABLE catalog_products
  ADD COLUMN condition text NOT NULL DEFAULT 'new'
    CHECK (condition IN ('new', 'used'));
ALTER TABLE catalog_products
  ADD COLUMN grading text
    CHECK (grading IS NULL OR grading IN ('A', 'B', 'C', 'D'));
ALTER TABLE catalog_products
  ADD COLUMN warranty_months integer
    CHECK (warranty_months IS NULL OR warranty_months >= 0);

ALTER TABLE catalog_product_variants
  ADD COLUMN condition text NOT NULL DEFAULT 'new'
    CHECK (condition IN ('new', 'used'));
ALTER TABLE catalog_product_variants
  ADD COLUMN grading text
    CHECK (grading IS NULL OR grading IN ('A', 'B', 'C', 'D'));
ALTER TABLE catalog_product_variants
  ADD COLUMN warranty_months integer
    CHECK (warranty_months IS NULL OR warranty_months >= 0);
