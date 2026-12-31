-- 017-multivendor.sql — Multivendor marketplace (module 03).
-- Sellers (shop) with KYC, commission rules, an append-only seller
-- ledger (sale split: gross -> platform commission -> seller net)
-- and payouts. Money is integer VND. Idempotent: safe to re-run.
-- A sale is recorded exactly once per (tenant, order, seller) and a
-- payout can only move forward pending -> approved -> paid.

CREATE TABLE IF NOT EXISTS mv_sellers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    shop_name text NOT NULL,
    owner_name text NOT NULL DEFAULT '',
    phone text NOT NULL DEFAULT '',
    email text NOT NULL DEFAULT '',
    tax_code text NOT NULL DEFAULT '',
    bank_bin text NOT NULL DEFAULT '',
    bank_account_number text NOT NULL DEFAULT '',
    bank_account_name text NOT NULL DEFAULT '',
    kyc_status text NOT NULL DEFAULT 'pending'
        CHECK (kyc_status IN ('pending', 'approved', 'rejected', 'suspended')),
    kyc_note text NOT NULL DEFAULT '',
    commission_percent numeric(6, 3) NOT NULL DEFAULT 0
        CHECK (commission_percent >= 0 AND commission_percent <= 100),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS mv_commission_rules (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    category_slug text NOT NULL DEFAULT '',
    commission_percent numeric(6, 3) NOT NULL
        CHECK (commission_percent >= 0 AND commission_percent <= 100),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, category_slug)
);

CREATE TABLE IF NOT EXISTS mv_ledger (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    seller_id uuid NOT NULL REFERENCES mv_sellers (id),
    order_code text NOT NULL,
    entry_type text NOT NULL
        CHECK (entry_type IN ('sale', 'refund', 'adjustment', 'payout')),
    gross_vnd bigint NOT NULL DEFAULT 0,
    commission_vnd bigint NOT NULL DEFAULT 0,
    net_vnd bigint NOT NULL DEFAULT 0,
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS mv_ledger_sale_once
    ON mv_ledger (tenant_id, order_code, seller_id)
    WHERE entry_type = 'sale';
CREATE INDEX IF NOT EXISTS mv_ledger_seller_idx
    ON mv_ledger (tenant_id, seller_id, created_at DESC);

CREATE TABLE IF NOT EXISTS mv_payouts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    seller_id uuid NOT NULL REFERENCES mv_sellers (id),
    code text NOT NULL,
    amount_vnd bigint NOT NULL CHECK (amount_vnd > 0),
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'paid', 'rejected')),
    bank_bin text NOT NULL DEFAULT '',
    bank_account_number text NOT NULL DEFAULT '',
    bank_account_name text NOT NULL DEFAULT '',
    note text NOT NULL DEFAULT '',
    requested_at timestamptz NOT NULL DEFAULT now(),
    paid_at timestamptz,
    UNIQUE (tenant_id, code)
);
CREATE INDEX IF NOT EXISTS mv_payouts_seller_idx
    ON mv_payouts (tenant_id, seller_id, requested_at DESC);
