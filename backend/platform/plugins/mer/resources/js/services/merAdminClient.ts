import type {
    MerPageMeta,
    MerListResponse,
    MerEndpoint,
    MerApiKey,
    MerApiLog,
    MerCronJob,
    MerScrapeSource,
    MerScrapeTestResult,
    MerBlogCategory,
    MerProductRow,
    MerAffiliateRateV2,
    MerAffiliateRateV1,
    MerBadgeRule,
    MerCommission,
    MerLedger,
    MerAnalyticsData,
    MerAlertsData,
} from '../types/mer-admin';

export type MerApiResult<T> = { error: false; message?: string; data?: T } | { error: true; message: string; data?: unknown };

let meta: MerPageMeta | null = null;

export function setMerMeta(m: MerPageMeta): void {
    meta = m;
}

function base(): MerPageMeta {
    if (!meta) {
        throw new Error('[MER] meta not initialized');
    }
    return meta;
}

export function routeUrl(name: string, param?: string | number): string {
    const m = base();
    const raw = m.routes[name];
    if (!raw) {
        throw new Error(`[MER] Unknown route ${name}`);
    }
    if (param === undefined) {
        return raw;
    }
    return raw.includes('{param}')
        ? raw.replace(/\{param\}/g, String(param))
        : raw.replace(/\/{param}$/, `/${param}`);
}

export function url(name: string): string {
    const raw = base().urls[name];
    if (!raw) {
        throw new Error(`[MER] Unknown url ${name}`);
    }
    return raw;
}

export function csrf(): string {
    return base().csrf;
}

async function request<T>(urlStr: string, options: RequestInit = {}): Promise<MerApiResult<T>> {
    try {
        const headers: Record<string, string> = {
            Accept: 'application/json',
            'X-CSRF-TOKEN': csrf(),
            'X-Requested-With': 'XMLHttpRequest',
            ...(options.headers as Record<string, string> | undefined),
        };
        const res = await fetch(urlStr, { ...options, headers });
        const text = await res.text();
        let json: unknown;
        try {
            json = JSON.parse(text);
        } catch {
            return { error: true, message: `HTTP ${res.status}: phản hồi không phải JSON` };
        }
        const body = json as { error?: boolean; message?: string; data?: T };
        const hasError = body.error === true || res.status >= 400;

        if (hasError) {
            return {
                error: true,
                message: body.message || `HTTP ${res.status}: Đã có lỗi xảy ra`,
                data: body.data,
            };
        }

        return {
            error: false,
            message: body.message,
            data: body.data,
        };
    } catch (e) {
        return { error: true, message: e instanceof Error ? e.message : String(e) };
    }
}

function jsonInit(method: string, body?: unknown): RequestInit {
    return {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    };
}

function formDataInit(method: string, form: HTMLFormElement | FormData): RequestInit {
    const fd = form instanceof FormData ? form : new FormData(form);
    let httpMethod = method.toUpperCase();
    if (httpMethod === 'PUT' || httpMethod === 'PATCH' || httpMethod === 'DELETE') {
        if (!fd.has('_method')) {
            fd.append('_method', httpMethod);
        }
        httpMethod = 'POST';
    }
    return { method: httpMethod, body: fd };
}

// ── Endpoints ────────────────────────────────────────────────────────────────
export const endpointsApi = {
    list(params: Record<string, string>): Promise<MerApiResult<MerListResponse<MerEndpoint>>> {
        const qs = new URLSearchParams(params).toString();
        return request<MerListResponse<MerEndpoint>>(`${routeUrl('mer.apis.data')}?${qs}`);
    },
    store(form: HTMLFormElement | FormData): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.apis.store'), formDataInit('POST', form));
    },
    update(id: number, form: HTMLFormElement | FormData): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.apis.update', id), formDataInit('PUT', form));
    },
    toggle(id: number): Promise<MerApiResult<{ is_active: boolean }>> {
        return request(routeUrl('mer.apis.toggle', id), jsonInit('POST'));
    },
    toggleGlobal(): Promise<MerApiResult<{ enabled: boolean }>> {
        return request(routeUrl('mer.apis.toggle-global'), jsonInit('POST'));
    },
    syncDefaults(): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.apis.sync-defaults'), jsonInit('POST'));
    },
    scanSystem(): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.apis.scan-system'), jsonInit('POST'));
    },
    destroy(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.apis.destroy', id), { method: 'DELETE' });
    },
    test(path: string, method: string, apiKey: string, body: string): Promise<MerApiResult<Record<string, unknown>>> {
        return request(routeUrl('mer.apis.test'), jsonInit('POST', { path, method, api_key: apiKey, body }));
    },
    import(form: HTMLFormElement | FormData): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.apis.import'), formDataInit('POST', form));
    },
};

// ── API Keys ─────────────────────────────────────────────────────────────────
export const keysApi = {
    list(params: Record<string, string>): Promise<MerApiResult<MerListResponse<MerApiKey>>> {
        const qs = new URLSearchParams(params).toString();
        return request<MerListResponse<MerApiKey>>(`${routeUrl('mer.permissions.data')}?tab=keys&${qs}`);
    },
    store(form: HTMLFormElement | FormData): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.permissions.store'), formDataInit('POST', form));
    },
    destroy(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.permissions.destroy', id), { method: 'DELETE' });
    },
};

// ── Logs ─────────────────────────────────────────────────────────────────────
export const logsApi = {
    list(params: Record<string, string>): Promise<MerApiResult<MerListResponse<MerApiLog>>> {
        const qs = new URLSearchParams(params).toString();
        return request<MerListResponse<MerApiLog>>(`${routeUrl('mer.permissions.data')}?tab=logs&${qs}`);
    },
    destroy(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.logs.destroy', id), { method: 'DELETE' });
    },
    clearAll(): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.logs.clear'), jsonInit('POST'));
    },
};

// ── Settings ─────────────────────────────────────────────────────────────────
export const settingsApi = {
    update(form: HTMLFormElement): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.settings.update'), formDataInit('PUT', form));
    },
};

// ── Cron ─────────────────────────────────────────────────────────────────────
export interface CronConfigsPayload {
    jobs: MerCronJob[];
    intervals: Record<string, string>;
    commands: { linux: string; windows: string };
    categories: MerBlogCategory[];
    sources: MerListResponse<MerScrapeSource>;
    wifipro: { total: number; latest: MerProductRow[]; enabled: boolean; interval: string };
    shopcom: { total: number; latest: MerProductRow[] };
    settings: Record<string, unknown>;
}

export const cronApi = {
    configs(): Promise<MerApiResult<CronConfigsPayload>> {
        return request<CronConfigsPayload>(routeUrl('mer.cron.data'));
    },
    saveSettings(form: HTMLFormElement): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.cron.update'), formDataInit('PUT', form));
    },
    run(jobId: string): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.cron.run'), jsonInit('POST', { job_id: jobId }));
    },
    getLog(jobId: string): Promise<MerApiResult<{ content: string; is_running: boolean }>> {
        return request(`${routeUrl('mer.cron.log')}?job_id=${encodeURIComponent(jobId)}`);
    },
    toggleSource(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.cron.toggle-source'), jsonInit('POST', { id }));
    },
    runSource(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.cron.run-source'), jsonInit('POST', { id }));
    },
    getSourceLog(id: number): Promise<MerApiResult<{ content: string; is_running: boolean }>> {
        return request(`${routeUrl('mer.cron.source-log')}?id=${id}`);
    },
    storeSource(form: HTMLFormElement): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.cron.store-source'), formDataInit('POST', form));
    },
    deleteSource(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.cron.delete-source', id), { method: 'DELETE' });
    },
    saveScrapeSettings(scope: 'shopcom' | 'wifipro', form: HTMLFormElement): Promise<MerApiResult<void>> {
        return request(routeUrl(scope === 'shopcom' ? 'mer.scrape-shopcom.update' : 'mer.scrape-wifipro.update'), formDataInit('PUT', form));
    },
    scrapeShopcom(action: 'run-now' | 'sync-existing-products' | 'update-all-inventory' | 'fix-prices'): Promise<MerApiResult<void>> {
        return request(routeUrl(`mer.scrape-shopcom.${action}`), jsonInit('POST', action === 'update-all-inventory' ? { quantity: 1000000 } : {}));
    },
    scrapeWifipro(action: 'run-now' | 'sync-categories'): Promise<MerApiResult<void>> {
        return request(routeUrl(`mer.scrape-wifipro.${action}`), jsonInit('POST', {}));
    },
};

export interface MerAffiliatePartner {
    id: number;
    name: string;
    email: string;
    phone: string;
    parent_name: string;
    parent_id?: number | null;
    affiliate_code: string;
    affiliate_status: string;
    total_earned: number;
    total_orders: number;
    created_at: string;
}

export interface MerWithdrawal {
    id: number;
    customer_id: number;
    customer_name?: string;
    customer_phone?: string;
    customer_email?: string;
    amount: number;
    status: 'pending' | 'approved' | 'paid' | 'rejected';
    payout_method: string;
    bank_name?: string;
    bank_account_number?: string;
    bank_account_holder?: string;
    admin_note?: string;
    processed_at?: string | null;
    created_at: string;
}

export interface MerCampaign {
    id: number;
    name: string;
    slug: string;
    type: string;
    target_url: string;
    rate_override?: number | null;
    cookie_days: number;
    clicks_count: number;
    conversions_count: number;
    status: 'active' | 'paused' | 'expired';
    created_at: string;
}

export interface MerTreeNode {
    id: number;
    name: string;
    email: string;
    phone: string;
    parent_id?: number | null;
    affiliate_code: string;
    affiliate_status: string;
    balance: number;
    total_earned: number;
    total_orders: number;
    children?: MerTreeNode[];
}

export interface AffiliatePayload {
    stats: Record<string, unknown>;
    ratesV2: Record<string, MerAffiliateRateV2[]>;
    ratesV1: MerAffiliateRateV1[];
    badgeRules: MerBadgeRule[];
    commissions: MerListResponse<MerCommission>;
    affiliates?: MerListResponse<MerAffiliatePartner>;
    ledger: MerListResponse<MerLedger>;
    withdrawals?: MerListResponse<MerWithdrawal>;
    campaigns?: MerCampaign[];
    tree?: MerTreeNode[];
    settings: Record<string, unknown>;
    tenantId: number;
}

export const affiliateApi = {
    data(params?: Record<string, string | number | boolean>): Promise<MerApiResult<AffiliatePayload>> {
        const query = params
            ? Object.entries(params)
                .filter(([, v]) => v !== undefined && v !== null && v !== '')
                .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
                .join('&')
            : '';
        return request<AffiliatePayload>(query ? `${routeUrl('mer.affiliate.data')}?${query}` : routeUrl('mer.affiliate.data'));
    },
    saveSettings(form: HTMLFormElement): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.affiliate.settings.update'), formDataInit('POST', form));
    },
    toggleEnabled(enabled: boolean, tenantId: number): Promise<MerApiResult<void>> {
        const fd = new FormData();
        if (enabled) {
            fd.append('affiliate_enabled', '1');
        }
        fd.append('tenant_id', String(tenantId));
        return request(routeUrl('mer.affiliate.settings.update'), formDataInit('POST', fd));
    },
    toggleRateV2(id: number): Promise<MerApiResult<{ is_active: boolean }>> {
        return request(routeUrl('mer.affiliate.rate-v2.toggle'), jsonInit('POST', { id }));
    },
    toggleRateV1(id: number): Promise<MerApiResult<{ is_active: boolean }>> {
        return request(routeUrl('mer.affiliate.rate-v1.toggle'), jsonInit('POST', { id }));
    },
    toggleBadge(id: number): Promise<MerApiResult<{ is_active: boolean }>> {
        return request(routeUrl('mer.affiliate.badge.toggle'), jsonInit('POST', { id }));
    },
    updatePartnerStatus(id: number, status: string): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.affiliate.partner-status'), jsonInit('POST', { id, status }));
    },
    withdrawAction(id: number, action: 'approve' | 'paid' | 'reject', note?: string): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.affiliate.withdrawals.action'), jsonInit('POST', { id, action, note }));
    },
    requestWithdraw(payload: { customer_id: number; amount: number; payout_method?: string; bank_name?: string; bank_account_number?: string; bank_account_holder?: string; note?: string }): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.affiliate.withdrawals.request'), jsonInit('POST', payload));
    },
    saveCampaign(payload: Partial<MerCampaign>): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.affiliate.campaigns.save'), jsonInit('POST', payload));
    },
    deleteCampaign(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.affiliate.campaigns.delete'), jsonInit('POST', { id }));
    },
    settleCommissions(holdingDays = 14): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.affiliate.settle'), jsonInit('POST', { holding_days: holdingDays }));
    },
};

// ── Import ───────────────────────────────────────────────────────────────────
export interface ImportStats {
    totalCategories: number;
    totalProducts: number;
    inStockProducts: number;
}

export const importApi = {
    stats(): Promise<MerApiResult<ImportStats>> {
        return request<ImportStats>(routeUrl('mer.import.stats'));
    },
    run(form: HTMLFormElement, action: string): Promise<MerApiResult<{ output: string }>> {
        const fd = new FormData(form);
        fd.append('action', action);
        return request(routeUrl('mer.import.run'), formDataInit('POST', fd));
    },
};

// ── Fast Import ──────────────────────────────────────────────────────────────
export const fastImportApi = {
    preview(rawText: string): Promise<MerApiResult<Record<string, unknown>>> {
        return request(routeUrl('mer.fast-import.preview'), jsonInit('POST', { raw_text: rawText }));
    },
    process(form: HTMLFormElement | FormData): Promise<MerApiResult<Record<string, unknown>>> {
        return request(routeUrl('mer.fast-import.process'), formDataInit('POST', form));
    },
};

// ── Scraper (content sources CRUD) ───────────────────────────────────────────
export const scraperApi = {
    list(params: Record<string, string>): Promise<MerApiResult<MerListResponse<MerScrapeSource>>> {
        const qs = new URLSearchParams(params).toString();
        return request<MerListResponse<MerScrapeSource>>(`${routeUrl('mer.scraper.data')}?${qs}`);
    },
    runNow(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.scraper.run-now', id), jsonInit('POST'));
    },
    runAll(): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.scraper.run-all'), jsonInit('POST'));
    },
    cleanPosts(): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.scraper.clean-posts'), jsonInit('POST'));
    },
    destroy(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.scraper.destroy', id), { method: 'DELETE' });
    },
    test(payload: Record<string, string>): Promise<MerApiResult<MerScrapeTestResult>> {
        return request<MerScrapeTestResult>(routeUrl('mer.scraper.test'), jsonInit('POST', payload));
    },
    store(form: HTMLFormElement | FormData): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.scraper.store'), formDataInit('POST', form));
    },
    update(id: number, form: HTMLFormElement | FormData): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.scraper.update', id), formDataInit('PUT', form));
    },
    logs(id: number, params: Record<string, string>): Promise<MerApiResult<{ source: MerScrapeSource; stats: { success: number; failed: number; lastRun: string | null }; logs: MerListResponse<Record<string, unknown>> }>> {
        const qs = new URLSearchParams(params).toString();
        return request(`${routeUrl('mer.scraper.logs-data', id)}?${qs}`);
    },
};

// ── Dashboard ────────────────────────────────────────────────────────────────
export interface DashboardStats {
    totalRequests: number;
    successRequests: number;
    clientErrors: number;
    serverErrors: number;
    avgResponseTime: number;
    totalEndpoints: number;
    activeEndpoints: number;
    activeApiKeys: number;
    apiSubdomain: string;
    botbleApiEnabled: boolean;
    botbleApiKeySet: boolean;
    topEndpoints: { path: string; count: number }[];
    recentLogs: MerListResponse<MerApiLog>;
    ordersStats?: {
        total_orders: number;
        pending_orders: number;
        completed_orders: number;
        total_revenue: number;
        total_customers: number;
        daily_stats: { date: string; orders: number; revenue: number }[];
    };
    productsStats?: {
        total_products: number;
        in_stock_products: number;
        out_of_stock_products: number;
        total_categories: number;
        total_brands: number;
    };
    customersStats?: {
        total_customers: number;
        new_customers_30d: number;
        customers_with_orders: number;
    };
    affiliateStats?: {
        total_partners: number;
        new_partners_30d: number;
        total_commissions: number;
        available_commissions: number;
        pending_commissions: number;
        paid_commissions: number;
        total_clicks: number;
        pending_withdrawals: number;
        pending_withdrawals_amount: number;
    };
    ecommerceHub?: Record<string, {
        name: string;
        icon: string;
        color: string;
        url: string;
        total?: number;
        in_stock?: number;
        out_of_stock?: number;
        total_sets?: number;
        total_attributes?: number;
        pending?: number;
        avg_rating?: number;
        new_30d?: number;
        active?: number;
        paid?: number;
        total_amount?: number;
        completed?: number;
        total_rules?: number;
        store_name?: string;
        currency?: string;
        description: string;
    }>;
    trackingStats?: MerTrackingStats;
    trackingSettings?: {
        enabled: boolean;
        ga4_id: string;
        gtm_id: string;
        fb_pixel_id: string;
        capi_supported: boolean;
    };
}

// Thống kê Tracking giống Google Analytics (GA4)
export interface MerTrackingStats {
    configured: boolean;
    days?: number;
    totals: {
        sessions: number;
        total_users: number;
        pageviews: number;
        bounce_rate: number;
    };
    timeline: { date: string; visitors: number; pageviews: number; sessions?: number }[];
    countries: { label: string; value: number }[];
    top_pages: { page: string; views: number }[];
    referrers: { label: string; value: number }[];
    browsers: { label: string; value: number }[];
}

export const trackingApi = {
    overview(days = 30): Promise<MerApiResult<MerTrackingStats>> {
        return request<MerTrackingStats>(`/api/v2/analytics/overview?days=${days}`);
    },
};

export const dashboardApi = {
    stats(): Promise<MerApiResult<DashboardStats>> {
        return request<DashboardStats>(routeUrl('mer.dashboard.data'));
    },
};

// ── Wifipro standalone page ──────────────────────────────────────────────────
export interface WifiproPageData {
    totalProducts: number;
    latest: MerProductRow[];
    enabled: boolean;
    interval: string;
    limit: number;
    settings: Record<string, unknown>;
}

export const wifiproApi = {
    data(): Promise<MerApiResult<WifiproPageData>> {
        return request<WifiproPageData>(routeUrl('mer.scrape-wifipro.data'));
    },
    log(): Promise<MerApiResult<{ content: string }>> {
        return request(routeUrl('mer.scrape-wifipro.log'));
    },
};

// ── Orders & Delivery API ───────────────────────────────────────────────────
export interface MerOrderItem {
    name: string;
    qty: number;
    price: number;
}

export interface MerOrderCustomer {
    name: string;
    phone: string;
    email: string;
    address: string;
}

export interface MerOrder {
    id: number;
    code: string;
    status: 'pending' | 'processing' | 'delivering' | 'completed' | 'canceled';
    amount: number;
    shipping_amount: number;
    description: string;
    created_at: string;
    customer: MerOrderCustomer;
    products: MerOrderItem[];
}

export interface MerOrderStats {
    total: number;
    pending: number;
    processing: number;
    delivering: number;
    completed: number;
    canceled: number;
    needs_delivery: number;
    total_revenue: number;
}

export interface MerOrdersPageData {
    orders: MerOrder[];
    total: number;
    page: number;
    per_page: number;
    last_page: number;
    stats: MerOrderStats;
}

export const ordersApi = {
    list(params: Record<string, string | number | boolean>): Promise<MerApiResult<MerOrdersPageData>> {
        const query = Object.entries(params)
            .filter(([, v]) => v !== undefined && v !== null && v !== '')
            .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
            .join('&');
        return request<MerOrdersPageData>(`${routeUrl('mer.orders.data')}?${query}`);
    },
    quickCreate(payload: Record<string, unknown>): Promise<MerApiResult<{ order_id: number; code: string }>> {
        return request(routeUrl('mer.orders.quick-create'), jsonInit('POST', payload));
    },
    updateStatus(id: number, status: string): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.orders.update-status', id), jsonInit('POST', { status }));
    },
};

export const analyticsApi = {
    getData(params: string | Record<string, any> = '7d'): Promise<MerApiResult<MerAnalyticsData>> {
        let qs = '';
        if (typeof params === 'string') {
            qs = `timeframe=${encodeURIComponent(params)}`;
        } else {
            const search = new URLSearchParams();
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '') {
                    search.append(k, String(v));
                }
            });
            qs = search.toString();
        }
        return request<MerAnalyticsData>(`${routeUrl('mer.analytics.data')}?${qs}`);
    },
};

export const alertsApi = {
    getData(): Promise<MerApiResult<MerAlertsData>> {
        return request<MerAlertsData>(routeUrl('mer.alerts.data'));
    },
    resolveAlert(alertId: string | number, reason?: string): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.alerts.resolve'), jsonInit('POST', { id: alertId, reason }));
    },
};

export const warehousesApi = {
    data(params?: Record<string, any>): Promise<MerApiResult<any>> {
        const search = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '') {
                    search.append(k, String(v));
                }
            });
        }
        const qs = search.toString();
        return request<any>(`${routeUrl('mer.warehouses.data')}${qs ? '?' + qs : ''}`);
    },
    store(payload: Record<string, any>): Promise<MerApiResult<any>> {
        return request(routeUrl('mer.warehouses.store'), jsonInit('POST', payload));
    },
    update(id: number, payload: Record<string, any>): Promise<MerApiResult<any>> {
        return request(routeUrl('mer.warehouses.update', id), jsonInit('PUT', payload));
    },
    destroy(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.warehouses.delete', id), { method: 'DELETE' });
    },
    updateInventory(payload: Record<string, any>): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.warehouses.inventory.update'), jsonInit('PUT', payload));
    },
    transfer(payload: Record<string, any>): Promise<MerApiResult<any>> {
        return request(routeUrl('mer.warehouses.transfer'), jsonInit('POST', payload));
    },
    updateTransferStatus(id: number, status: string): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.warehouses.transfer.status', id), jsonInit('PUT', { status }));
    },
};

export const tagsApi = {
    data(params?: Record<string, any>): Promise<MerApiResult<any>> {
        const search = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '') {
                    search.append(k, String(v));
                }
            });
        }
        const qs = search.toString();
        return request<any>(`${routeUrl('mer.tags.data')}${qs ? '?' + qs : ''}`);
    },
    store(payload: Record<string, any>): Promise<MerApiResult<any>> {
        return request(routeUrl('mer.tags.store'), jsonInit('POST', payload));
    },
    update(id: number, payload: Record<string, any>): Promise<MerApiResult<any>> {
        return request(routeUrl('mer.tags.update', id), jsonInit('PUT', payload));
    },
    destroy(id: number): Promise<MerApiResult<void>> {
        return request(routeUrl('mer.tags.delete', id), { method: 'DELETE' });
    },
    sync(): Promise<MerApiResult<{ created: number; assigned: number }>> {
        return request(routeUrl('mer.tags.sync'), jsonInit('POST', {}));
    },
    batchAssign(productIds: number[], tagIds: number[], action: 'attach' | 'detach' = 'attach'): Promise<MerApiResult<{ affected: number }>> {
        return request(routeUrl('mer.tags.batch-assign'), jsonInit('POST', { product_ids: productIds, tag_ids: tagIds, action }));
    },
};


// ── Helpers ──────────────────────────────────────────────────────────────────
export function formatPrice(amount: number | string | null | undefined): string {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(amount) || 0);
}

export function formatNumber(value: number | string | null | undefined): string {
    return new Intl.NumberFormat('vi-VN').format(Number(value) || 0);
}

export function copyToClipboard(value: string): void {
    if (navigator.clipboard) {
        void navigator.clipboard.writeText(value);
    } else {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
    }
}
