-- 018-multivendor-marketplace.sql — Multivendor round 2 (module 03).
-- Seller-owned catalog listings with approval, per-seller sub-orders
-- split from one parent order, per-seller shipping, returns, disputes,
-- seller reviews, periodic settlements and an audit trail. Catalog
-- (catalog_products / catalog_product_variants) stays the single
-- source of truth for products and prices: mv_seller_products only
-- records WHICH approved seller owns a catalog product and whether
-- the marketplace approved that listing. Money is integer VND.
-- Idempotent: safe to re-run.

-- Seller storefront profile + seller-center identity + shipping policy.
ALTER TABLE mv_sellers
    ADD COLUMN IF NOT EXISTS slug text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS account_id uuid,
    ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS logo_url text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS vacation_mode boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS shipping_fee_vnd bigint NOT NULL DEFAULT 0
        CHECK (shipping_fee_vnd >= 0),
    ADD COLUMN IF NOT EXISTS free_shipping_threshold_vnd bigint
        CHECK (free_shipping_threshold_vnd IS NULL
               OR free_shipping_threshold_vnd >= 0);
CREATE UNIQUE INDEX IF NOT EXISTS mv_sellers_slug_uidx
    ON mv_sellers (tenant_id, slug) WHERE slug <> '';
CREATE UNIQUE INDEX IF NOT EXISTS mv_sellers_account_uidx
    ON mv_sellers (tenant_id, account_id) WHERE account_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS mv_sellers_tenant_id_uidx
    ON mv_sellers (tenant_id, id);

-- Ledger idempotency: a refund/payout/adjustment carrying a key is
-- recorded exactly once per tenant, however often it is retried.
ALTER TABLE mv_ledger
    ADD COLUMN IF NOT EXISTS idempotency_key text NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS mv_ledger_idempotency_uidx
    ON mv_ledger (tenant_id, idempotency_key)
    WHERE idempotency_key <> '';

-- Seller listing of a catalog product. One product has at most one
-- seller (unique tenant+product), so a seller can never hijack or
-- duplicate another seller's listing. Only 'approved' listings of
-- KYC-approved sellers may sell or appear on the public storefront.
CREATE TABLE IF NOT EXISTS mv_seller_products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    seller_id uuid NOT NULL,
    product_id uuid NOT NULL,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
    note text NOT NULL DEFAULT '',
    submitted_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, product_id),
    FOREIGN KEY (tenant_id, seller_id)
        REFERENCES mv_sellers (tenant_id, id),
    FOREIGN KEY (tenant_id, product_id)
        REFERENCES catalog_products (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS mv_seller_products_seller_idx
    ON mv_seller_products (tenant_id, seller_id, status, created_at DESC);

-- One parent (customer) order splits into one sub-order per seller.
-- Prices are snapshotted from the catalog at split time (server
-- authoritative); the client never declares a price. The split is
-- idempotent per (tenant, parent order): retrying checkout returns
-- the same sub-orders instead of creating duplicates.
CREATE TABLE IF NOT EXISTS mv_sub_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    parent_order_code text NOT NULL,
    seller_id uuid NOT NULL,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'packed', 'shipped',
                          'delivered', 'cancelled', 'returned')),
    subtotal_vnd bigint NOT NULL DEFAULT 0 CHECK (subtotal_vnd >= 0),
    shipping_fee_vnd bigint NOT NULL DEFAULT 0
        CHECK (shipping_fee_vnd >= 0),
    discount_vnd bigint NOT NULL DEFAULT 0 CHECK (discount_vnd >= 0),
    total_vnd bigint NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
    carrier text NOT NULL DEFAULT '',
    tracking_code text NOT NULL DEFAULT '',
    buyer_name text NOT NULL DEFAULT '',
    buyer_phone text NOT NULL DEFAULT '',
    shipping_address text NOT NULL DEFAULT '',
    idempotency_key text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code),
    UNIQUE (tenant_id, parent_order_code, seller_id),
    FOREIGN KEY (tenant_id, seller_id)
        REFERENCES mv_sellers (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS mv_sub_orders_seller_idx
    ON mv_sub_orders (tenant_id, seller_id, status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS mv_sub_orders_tenant_id_uidx
    ON mv_sub_orders (tenant_id, id);

CREATE TABLE IF NOT EXISTS mv_sub_order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    sub_order_id uuid NOT NULL,
    product_id uuid NOT NULL,
    sku text NOT NULL,
    product_name text NOT NULL DEFAULT '',
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price_vnd bigint NOT NULL CHECK (unit_price_vnd >= 0),
    line_total_vnd bigint NOT NULL CHECK (line_total_vnd >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, sub_order_id, sku),
    FOREIGN KEY (tenant_id, sub_order_id)
        REFERENCES mv_sub_orders (tenant_id, id)
);

-- Returns: requested -> approved -> received -> refunded (the refund
-- writes one capped, idempotent ledger entry), or rejected.
CREATE TABLE IF NOT EXISTS mv_returns (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    sub_order_id uuid NOT NULL,
    seller_id uuid NOT NULL,
    reason text NOT NULL DEFAULT '',
    amount_vnd bigint NOT NULL CHECK (amount_vnd > 0),
    status text NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'approved', 'received',
                          'refunded', 'rejected')),
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code),
    FOREIGN KEY (tenant_id, sub_order_id)
        REFERENCES mv_sub_orders (tenant_id, id),
    FOREIGN KEY (tenant_id, seller_id)
        REFERENCES mv_sellers (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS mv_returns_seller_idx
    ON mv_returns (tenant_id, seller_id, status, created_at DESC);

-- Buyer/seller disputes on a sub-order, resolved by the marketplace.
CREATE TABLE IF NOT EXISTS mv_disputes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    sub_order_id uuid NOT NULL,
    seller_id uuid NOT NULL,
    opened_by text NOT NULL DEFAULT 'buyer'
        CHECK (opened_by IN ('buyer', 'seller', 'platform')),
    reason text NOT NULL DEFAULT '',
    seller_response text NOT NULL DEFAULT '',
    amount_vnd bigint NOT NULL DEFAULT 0 CHECK (amount_vnd >= 0),
    status text NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'seller_responded', 'resolved_buyer',
                          'resolved_seller', 'closed')),
    resolution_note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code),
    FOREIGN KEY (tenant_id, sub_order_id)
        REFERENCES mv_sub_orders (tenant_id, id),
    FOREIGN KEY (tenant_id, seller_id)
        REFERENCES mv_sellers (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS mv_disputes_seller_idx
    ON mv_disputes (tenant_id, seller_id, status, created_at DESC);

-- One review per delivered sub-order.
CREATE TABLE IF NOT EXISTS mv_seller_reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    sub_order_id uuid NOT NULL,
    seller_id uuid NOT NULL,
    rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment text NOT NULL DEFAULT '',
    buyer_name text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, sub_order_id),
    FOREIGN KEY (tenant_id, sub_order_id)
        REFERENCES mv_sub_orders (tenant_id, id),
    FOREIGN KEY (tenant_id, seller_id)
        REFERENCES mv_sellers (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS mv_seller_reviews_seller_idx
    ON mv_seller_reviews (tenant_id, seller_id, created_at DESC);

-- Periodic settlement statement per seller (đối soát): ledger sums
-- for a period, generated once per (tenant, seller, period).
CREATE TABLE IF NOT EXISTS mv_settlements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    seller_id uuid NOT NULL,
    period_start date NOT NULL,
    period_end date NOT NULL,
    gross_vnd bigint NOT NULL DEFAULT 0,
    commission_vnd bigint NOT NULL DEFAULT 0,
    refund_vnd bigint NOT NULL DEFAULT 0,
    payout_vnd bigint NOT NULL DEFAULT 0,
    net_vnd bigint NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'finalized', 'paid')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code),
    UNIQUE (tenant_id, seller_id, period_start, period_end),
    CHECK (period_end >= period_start),
    FOREIGN KEY (tenant_id, seller_id)
        REFERENCES mv_sellers (tenant_id, id)
);

-- Append-only audit trail for marketplace decisions (KYC, listing
-- approval, payout, dispute resolution, settlement).
CREATE TABLE IF NOT EXISTS mv_audit_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    actor_id text NOT NULL DEFAULT '',
    action text NOT NULL,
    entity text NOT NULL,
    entity_code text NOT NULL DEFAULT '',
    detail text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mv_audit_log_idx
    ON mv_audit_log (tenant_id, created_at DESC);
