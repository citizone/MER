export interface MerPageMeta {
    page: string;
    title: string;
    routes: Record<string, string>;
    urls: Record<string, string>;
    csrf: string;
    authId?: number;
    locale?: string;
    locales?: Array<{ code: string; name: string; dir?: 'ltr' | 'rtl' }>;
    trans?: Record<string, string>;
}

export interface MerPagePayload {
    meta: MerPageMeta;
    data: Record<string, unknown>;
}

export interface MerListResponse<T> {
    data: T[];
    total: number;
    per_page: number;
    current_page: number;
    last_page: number;
    from: number;
    to: number;
}

export interface MerEndpoint {
    id: number;
    name: string;
    group: string;
    method: string;
    path: string;
    description: string | null;
    permission: string;
    auth_required: boolean;
    is_active: boolean;
    rate_limit: number;
    parameters: unknown;
    response_sample: unknown;
}

export interface MerApiKey {
    id: number;
    name: string;
    key: string;
    secret: string;
    permissions: string[] | null;
    status: string;
    last_used_at: string | null;
    created_at: string;
}

export interface MerRole {
    name: string;
    slug: string;
    description: string;
    scopes: string[];
}

export interface MerApiLog {
    id: number;
    method: string;
    path: string;
    status_code: number;
    response_time: number;
    ip_address: string | null;
    user_agent: string | null;
    request_headers: string | null;
    request_body: string | null;
    response_body: string | null;
    created_at: string;
}

export interface MerCronJob {
    id: string;
    name: string;
    description: string;
    command: string;
    icon: string;
    enabled_key: string;
    interval_key: string;
    default_interval: string;
    enabled: boolean;
    interval: string;
}

export interface MerScrapeSource {
    id: number;
    name: string;
    url: string;
    selector_list: string | null;
    selector_title: string | null;
    selector_content: string | null;
    selector_image: string | null;
    selector_description: string | null;
    category_id: number | null;
    scrape_interval_minutes: number;
    max_posts_per_run: number;
    is_active: boolean;
    last_scraped_at: string | null;
    total_scraped?: number;
}

export interface MerScrapeTestResult {
    status?: string;
    links_found?: number;
    first_link?: string | null;
    title?: string | null;
    description?: string | null;
    images_found?: number;
    images?: string[];
    content_length?: number;
}

export interface MerBlogCategory {
    id: number;
    name: string;
}

export interface MerProductRow {
    id: number;
    name: string;
    sku: string;
    price: number;
    image?: string | null;
    image_url?: string | null;
    quantity?: number;
    url?: string | null;
    edit_url?: string | null;
    created_at: string;
    categories?: string;
}

export interface MerAffiliateRateV2 {
    id: number;
    commission_type: string;
    level: number | null;
    unlock: number | null;
    maintain: number | null;
    threshold: number | null;
    pct: number;
    is_active: boolean;
    description: string | null;
}

export interface MerAffiliateRateV1 {
    id: number;
    level: number;
    percentage: number;
    is_active: boolean;
    description: string | null;
}

export interface MerBadgeRule {
    id: number;
    code: string;
    title: string;
    description: string | null;
    metric: string;
    threshold: number;
    priority: number;
    is_active: boolean;
    badge_color: string;
    badge_icon: string;
}

export interface MerCommission {
    id: number;
    order_id: number | null;
    beneficiary_id: number | null;
    commission_type: string;
    percentage: number;
    commission_amount: number;
    status: string;
    created_at: string;
}

export interface MerLedger {
    id: number;
    customer_id: number | null;
    order_id: number | null;
    entry_type: string;
    direction: string;
    amount: number;
    balance_before: number;
    balance_after: number;
    note: string | null;
    created_at: string;
}

export interface MerDocEndpoint {
    id: number;
    name: string;
    group: string;
    method: string;
    path: string;
    description: string | null;
    permission: string;
    parameters: Record<string, unknown>[];
    response_sample: unknown;
}

export interface MerDocsPageData {
    grouped: Record<string, MerDocEndpoint[]>;
    endpoints: MerDocEndpoint[];
    baseUrl: string;
}

export interface MerRevenueDailyItem {
    date: string;
    label: string;
    orders: number;
    grossRevenue: number;
    discount: number;
    shipping: number;
    netRevenue: number;
    aov: number;
}

export interface MerPaymentMethodStat {
    code: string;
    label: string;
    orders: number;
    revenue: number;
    percentage: number;
}

export interface MerTopCustomerItem {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    orders_count: number;
    total_spent: number;
}

export interface MerAnalyticsData {
    timeframe: string;
    dateRange?: {
        start: string;
        end: string;
        label: string;
    };
    kpi: {
        totalRevenue: number;
        revenueGrowth: number;
        grossRevenue?: number;
        totalDiscount?: number;
        totalShipping?: number;
        totalOrders: number;
        ordersGrowth: number;
        averageOrderValue: number;
        aovGrowth: number;
        completedOrders?: number;
        conversionRate: number;
        cancelReturnRate: number;
        peakDay?: {
            date: string;
            revenue: number;
            orders: number;
        };
    };
    chartSeries: {
        categories: string[];
        revenue: number[];
        previousRevenue?: number[];
        orders: number[];
        aov: number[];
    };
    dailyBreakdown?: MerRevenueDailyItem[];
    paymentMethods?: MerPaymentMethodStat[];
    topProducts: Array<{
        id: number;
        name: string;
        sku: string;
        image?: string | null;
        sold_qty: number;
        revenue: number;
        stock: number;
    }>;
    topCustomers?: MerTopCustomerItem[];
    statusDistribution: Array<{
        status: string;
        label: string;
        count: number;
        percentage: number;
        color: string;
    }>;
    channelDistribution: Array<{
        channel: string;
        label: string;
        orders: number;
        revenue: number;
        percentage: number;
    }>;
    hourlyHeatmap: Array<{
        hour: number;
        label: string;
        orderCount: number;
        intensity: number;
    }>;
    systemPerf: {
        total24hRequests: number;
        avgResponseTime: number;
        errorRate: number;
        apiUptime: number;
    };
}

export interface MerAlertItem {
    id: string | number;
    category: 'order' | 'inventory' | 'finance' | 'system';
    severity: 'critical' | 'warning' | 'info';
    title: string;
    description: string;
    timeAgo: string;
    createdAt: string;
    actionUrl?: string;
    actionLabel?: string;
    resolved: boolean;
    metadata?: Record<string, any>;
}

export interface MerAlertsData {
    stats: {
        total: number;
        critical: number;
        warning: number;
        info: number;
        resolvedToday: number;
    };
    alerts: MerAlertItem[];
}

export interface MerWarehouse {
    id: number;
    name: string;
    code: string;
    phone: string;
    email: string;
    manager_name: string;
    address: string;
    city: string;
    state: string;
    country: string;
    type: 'standard' | 'fulfillment' | 'retail_store' | 'transit' | string;
    is_default: boolean;
    status: 'active' | 'inactive' | string;
    notes: string;
    total_skus?: number;
    total_qty?: number;
    created_at: string;
}

export interface MerWarehouseInventoryItem {
    id: number;
    warehouse_id: number;
    product_id: number;
    product_name: string;
    product_sku: string;
    product_image?: string | null;
    product_price: number;
    quantity: number;
    reserved_quantity: number;
    available_quantity: number;
    min_stock: number;
    max_stock?: number | null;
    shelf_location: string;
    is_low_stock: boolean;
}

export interface MerWarehouseTransfer {
    id: number;
    code: string;
    from_warehouse_id: number;
    from_warehouse_name: string;
    to_warehouse_id: number;
    to_warehouse_name: string;
    status: 'draft' | 'in_transit' | 'completed' | 'cancelled' | string;
    total_items: number;
    notes: string;
    shipped_at?: string | null;
    received_at?: string | null;
    created_at: string;
}

export interface MerProductTag {
    id: number;
    name: string;
    description: string;
    status: string;
    products_count: number;
    created_at: string;
}


