-- Cafe/restaurant operations as normalized Postgres tables.
-- Replaces the Google Sheets prototype flow (POS, kitchen, VietQR,
-- ingredients/recipes, shifts, cashbook, debts, dish profit) with
-- database processing: every row is tenant-scoped, money is integer
-- VND, stock movements are append-only and idempotent per order.
-- All IF NOT EXISTS: safe to re-run, no fake rows.

CREATE TABLE IF NOT EXISTS cafe_ingredients (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    unit text NOT NULL,
    stock_quantity numeric(14, 3) NOT NULL DEFAULT 0,
    min_stock numeric(14, 3) NOT NULL DEFAULT 0,
    unit_cost_vnd bigint NOT NULL DEFAULT 0 CHECK (unit_cost_vnd >= 0),
    supplier_name text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'active',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS cafe_recipes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    dish_sku text NOT NULL,
    dish_name text NOT NULL DEFAULT '',
    ingredient_id uuid NOT NULL REFERENCES cafe_ingredients (id),
    quantity_per_dish numeric(14, 3) NOT NULL CHECK (quantity_per_dish > 0),
    unit text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, dish_sku, ingredient_id)
);

CREATE TABLE IF NOT EXISTS cafe_stock_movements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    ingredient_id uuid NOT NULL REFERENCES cafe_ingredients (id),
    order_code text NOT NULL DEFAULT '',
    movement_type text NOT NULL,
    quantity_delta numeric(14, 3) NOT NULL,
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);
-- One deduction per order + ingredient: completing an order twice
-- can never deduct ingredients twice.
CREATE UNIQUE INDEX IF NOT EXISTS cafe_stock_movements_order_deduction_idx
    ON cafe_stock_movements (tenant_id, order_code, ingredient_id)
    WHERE movement_type = 'order_deduction' AND order_code <> '';
CREATE INDEX IF NOT EXISTS cafe_stock_movements_tenant_created_idx
    ON cafe_stock_movements (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cafe_shifts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    opened_by text NOT NULL DEFAULT '',
    opened_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz,
    opening_cash_vnd bigint NOT NULL DEFAULT 0 CHECK (opening_cash_vnd >= 0),
    expected_cash_vnd bigint,
    actual_cash_vnd bigint,
    cash_difference_vnd bigint,
    revenue_vnd bigint NOT NULL DEFAULT 0,
    cash_revenue_vnd bigint NOT NULL DEFAULT 0,
    transfer_revenue_vnd bigint NOT NULL DEFAULT 0,
    order_count integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'open',
    UNIQUE (tenant_id, code)
);
CREATE INDEX IF NOT EXISTS cafe_shifts_tenant_opened_idx
    ON cafe_shifts (tenant_id, opened_at DESC);

CREATE TABLE IF NOT EXISTS cafe_cashbook (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    code text NOT NULL,
    entry_type text NOT NULL CHECK (entry_type IN ('income', 'expense')),
    amount_vnd bigint NOT NULL CHECK (amount_vnd > 0),
    method text NOT NULL DEFAULT 'cash',
    order_code text NOT NULL DEFAULT '',
    payment_code text NOT NULL DEFAULT '',
    shift_id uuid REFERENCES cafe_shifts (id),
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code)
);
-- A payment lands in the cashbook exactly once.
CREATE UNIQUE INDEX IF NOT EXISTS cafe_cashbook_payment_once_idx
    ON cafe_cashbook (tenant_id, payment_code)
    WHERE payment_code <> '';
CREATE INDEX IF NOT EXISTS cafe_cashbook_tenant_created_idx
    ON cafe_cashbook (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cafe_debts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    party_type text NOT NULL CHECK (party_type IN ('customer', 'supplier')),
    party_name text NOT NULL,
    party_phone text NOT NULL DEFAULT '',
    reference_code text NOT NULL DEFAULT '',
    total_vnd bigint NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
    paid_vnd bigint NOT NULL DEFAULT 0 CHECK (paid_vnd >= 0),
    remaining_vnd bigint GENERATED ALWAYS AS (total_vnd - paid_vnd) STORED,
    status text NOT NULL DEFAULT 'open',
    due_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cafe_debts_tenant_status_idx
    ON cafe_debts (tenant_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS cafe_bank_settings (
    tenant_id uuid PRIMARY KEY,
    bank_bin text NOT NULL DEFAULT '',
    account_number text NOT NULL DEFAULT '',
    account_name text NOT NULL DEFAULT '',
    kitchen_pin_hash text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
);
