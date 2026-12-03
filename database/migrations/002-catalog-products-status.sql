-- ARCH-18: catalog product lifecycle status. Deletion through the API is
-- a soft close, so existing references (orders, SEO profiles) keep
-- resolving while the product leaves the active catalog.
ALTER TABLE catalog_products ADD COLUMN status text NOT NULL DEFAULT 'active';
ALTER TABLE catalog_products ADD CONSTRAINT catalog_products_status_check CHECK (status IN ('active', 'closed'));
