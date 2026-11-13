/**
 * MER RESTful API Engine - TypeScript Type Definitions
 * Chuẩn TypeScript 5+ & Vue 3.5+
 */

export interface ApiResponse<T = any> {
    status: 'success' | 'error';
    message?: string;
    data?: T;
    pagination?: PaginationMeta;
    summary?: Record<string, any>;
    error?: string;
}

export interface PaginationMeta {
    total: number;
    per_page: number;
    current_page: number;
    last_page: number;
}

export interface DashboardSummary {
    metrics: {
        total_requests: number;
        success_requests: number;
        client_errors: number;
        server_errors: number;
        avg_response_time_ms: number;
        active_api_keys: number;
        default_api_key?: string;
    };
    sync: {
        botble_api_enabled: boolean;
        botble_api_key_set: boolean;
    };
    ecosystem: {
        total_apis: number;
        active_apis: number;
        products: number;
        orders: number;
        customers: number;
        posts: number;
    };
    top_endpoints: Array<{ path: string; count: number }>;
}

// ── 1. API Endpoints Engine ──
export interface MerApiEndpoint {
    id: number;
    name: string;
    group: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
    path: string;
    description?: string;
    permission: 'public' | 'read' | 'write' | 'admin';
    parameters?: EndpointParam[];
    response_sample?: Record<string, any>;
    is_active: boolean;
    rate_limit: number;
    created_at?: string;
    updated_at?: string;
}

export interface EndpointParam {
    name: string;
    in: 'query' | 'path' | 'body' | 'header';
    type: 'string' | 'integer' | 'boolean' | 'array' | 'object';
    required?: boolean;
    description?: string;
}

export interface MerApiKey {
    id: number;
    name: string;
    key: string;
    role: string;
    permissions?: string[];
    allowed_ips?: string[];
    rate_limit: number;
    expires_at?: string;
    last_used_at?: string;
    is_active: boolean;
}

export interface MerApiLog {
    id: number;
    method: string;
    path: string;
    status_code: number;
    ip_address: string;
    duration_ms: number;
    created_at: string;
}

// ── 2. Marketplace Multi-vendor ──
export interface Store {
    id: number;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    logo?: string;
    description?: string;
    status: 'published' | 'pending' | 'locked';
    is_verified: boolean;
    total_products?: number;
    total_orders?: number;
    customer?: {
        id: number;
        name: string;
        email: string;
        phone?: string;
    };
    created_at?: string;
}

export interface Withdrawal {
    id: number;
    customer_id: number;
    amount: number;
    fee: number;
    current_balance: number;
    currency: string;
    status: 'pending' | 'processing' | 'completed' | 'refused';
    payment_channel?: string;
    bank_info?: Record<string, any>;
    description?: string;
    customer?: {
        id: number;
        name: string;
        email: string;
    };
    created_at?: string;
}

// ── 3. MER Affiliate System ──
export interface AffiliateStats {
    is_enabled: boolean;
    total_commissions: number;
    total_commission_amount: number;
    pending_commission_amount: number;
    total_affiliates: number;
    total_orders: number;
}

export interface AffiliateCommission {
    id: number;
    affiliate_id: number;
    customer_id?: number;
    order_id?: number;
    order_amount: number;
    commission_rate: number;
    commission_amount: number;
    status: 'pending' | 'approved' | 'paid' | 'cancelled';
    rule_version?: 'V1' | 'V2';
    affiliate?: {
        id: number;
        name: string;
        email: string;
    };
    created_at?: string;
}

export interface WalletLedger {
    id: number;
    customer_id: number;
    type: 'credit' | 'debit';
    amount: number;
    balance_before: number;
    balance_after: number;
    description?: string;
    created_at?: string;
}

// ── 4. Ecommerce & Content ──
export interface Product {
    id: number;
    name: string;
    sku?: string;
    price: number;
    sale_price?: number;
    quantity?: number;
    image?: string;
    images?: string[];
    status: 'published' | 'draft' | 'pending';
    categories?: { id: number; name: string }[];
}

export interface Order {
    id: number;
    code: string;
    user_id?: number;
    amount: number;
    status: string;
    is_finished: boolean;
    created_at?: string;
}

export interface PaymentTransaction {
    id: number;
    amount: number;
    currency: string;
    payment_channel: string;
    status: 'pending' | 'completed' | 'refunded' | 'failed';
    charge_id?: string;
    created_at?: string;
}

export interface MediaFile {
    id: number;
    name: string;
    url: string;
    relative_url?: string;
    size: number;
    mime_type: string;
    created_at?: string;
}

export interface Language {
    lang_id: number;
    lang_name: string;
    lang_locale: string;
    lang_code: string;
    lang_is_default: boolean;
    lang_is_rtl: boolean;
}
