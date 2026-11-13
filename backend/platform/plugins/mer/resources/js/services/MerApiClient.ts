import type {
    ApiResponse,
    DashboardSummary,
    MerApiEndpoint,
    MerApiKey,
    MerApiLog,
    Store,
    Withdrawal,
    AffiliateStats,
    AffiliateCommission,
    WalletLedger,
    Product,
    Order,
    MediaFile,
} from '../types/mer-api';

export class MerApiClient {
    private baseUrl: string;
    private apiKey: string;

    constructor(baseUrl: string = '/api/v2', apiKey: string = '') {
        this.baseUrl = baseUrl.replace(/\/$/, '');
        this.apiKey = apiKey;
    }

    public setApiKey(key: string): void {
        this.apiKey = key;
    }

    public getApiKey(): string {
        return this.apiKey;
    }

    private async request<T = any>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<ApiResponse<T>> {
        const url = `${this.baseUrl}/${endpoint.replace(/^\//, '')}`;
        const headers: Record<string, string> = {
            Accept: 'application/json',
            ...(options.headers as Record<string, string>),
        };

        if (this.apiKey) {
            headers['X-API-KEY'] = this.apiKey;
            headers['Authorization'] = `Bearer ${this.apiKey}`;
        }

        if (options.body && !(options.body instanceof FormData) && typeof options.body === 'object') {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(options.body);
        }

        try {
            const res = await fetch(url, { ...options, headers });
            const data = await res.json();
            return data as ApiResponse<T>;
        } catch (err: any) {
            return {
                status: 'error',
                message: err?.message || 'Lỗi kết nối máy chủ API',
            };
        }
    }

    // ── Dashboard & Summary ──
    public async getDashboardSummary(): Promise<ApiResponse<DashboardSummary>> {
        return this.request<DashboardSummary>('/dashboard');
    }

    public async getAdminSummary(): Promise<ApiResponse<DashboardSummary>> {
        try {
            const res = await fetch('/admin/mer/api/dashboard-summary', {
                headers: { Accept: 'application/json' },
            });
            const data = await res.json();
            return data as ApiResponse<DashboardSummary>;
        } catch (err: any) {
            return this.getDashboardSummary();
        }
    }

    // ── Endpoints & Discovery ──
    public async getEndpoints(): Promise<ApiResponse<MerApiEndpoint[]>> {
        return this.request<MerApiEndpoint[]>('/');
    }

    public async testEndpoint(payload: {
        path: string;
        method: string;
        api_key?: string;
        body?: any;
    }): Promise<ApiResponse<any>> {
        return this.request('/test', {
            method: 'POST',
            body: payload,
        });
    }

    // ── Marketplace ──
    public async getStores(params: Record<string, any> = {}): Promise<ApiResponse<Store[]>> {
        const q = new URLSearchParams(params).toString();
        return this.request<Store[]>(`/stores?${q}`);
    }

    public async getStore(id: number | string): Promise<ApiResponse<Store>> {
        return this.request<Store>(`/stores/${id}`);
    }

    public async createStore(data: Partial<Store>): Promise<ApiResponse<Store>> {
        return this.request<Store>('/stores', { method: 'POST', body: data });
    }

    public async updateStore(id: number | string, data: Partial<Store>): Promise<ApiResponse<Store>> {
        return this.request<Store>(`/stores/${id}`, { method: 'PUT', body: data });
    }

    public async getWithdrawals(params: Record<string, any> = {}): Promise<ApiResponse<Withdrawal[]>> {
        const q = new URLSearchParams(params).toString();
        return this.request<Withdrawal[]>(`/withdrawals?${q}`);
    }

    public async approveWithdrawal(id: number | string): Promise<ApiResponse<Withdrawal>> {
        return this.request<Withdrawal>(`/withdrawals/${id}/approve`, { method: 'POST' });
    }

    public async rejectWithdrawal(id: number | string, reason?: string): Promise<ApiResponse<Withdrawal>> {
        return this.request<Withdrawal>(`/withdrawals/${id}/reject`, { method: 'POST', body: { reason } });
    }

    // ── Affiliate ──
    public async getAffiliateStats(): Promise<ApiResponse<AffiliateStats>> {
        return this.request<AffiliateStats>('/affiliate/stats');
    }

    public async getCommissions(params: Record<string, any> = {}): Promise<ApiResponse<AffiliateCommission[]>> {
        const q = new URLSearchParams(params).toString();
        return this.request<AffiliateCommission[]>(`/affiliate/commissions?${q}`);
    }

    public async updateCommissionStatus(id: number | string, status: string): Promise<ApiResponse<AffiliateCommission>> {
        return this.request<AffiliateCommission>(`/affiliate/commissions/${id}/status`, {
            method: 'PUT',
            body: { status },
        });
    }

    public async getWalletLedger(params: Record<string, any> = {}): Promise<ApiResponse<WalletLedger[]>> {
        const q = new URLSearchParams(params).toString();
        return this.request<WalletLedger[]>(`/affiliate/wallet-ledger?${q}`);
    }

    // ── Products & Media ──
    public async getProducts(params: Record<string, any> = {}): Promise<ApiResponse<Product[]>> {
        const q = new URLSearchParams(params).toString();
        return this.request<Product[]>(`/products?${q}`);
    }

    public async getOrders(params: Record<string, any> = {}): Promise<ApiResponse<Order[]>> {
        const q = new URLSearchParams(params).toString();
        return this.request<Order[]>(`/orders?${q}`);
    }

    public async getMediaFiles(params: Record<string, any> = {}): Promise<ApiResponse<MediaFile[]>> {
        const q = new URLSearchParams(params).toString();
        return this.request<MediaFile[]>(`/media/files?${q}`);
    }

    public async uploadMedia(file: File, folder: string = 'uploads'): Promise<ApiResponse<MediaFile>> {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', folder);

        return this.request<MediaFile>('/media/upload', {
            method: 'POST',
            body: formData,
        });
    }
}

// Vue 3 Composable Singleton
let clientInstance: MerApiClient | null = null;

export function useMerApi(baseUrl?: string, apiKey?: string) {
    if (!clientInstance) {
        clientInstance = new MerApiClient(baseUrl, apiKey);
    } else {
        if (baseUrl) clientInstance = new MerApiClient(baseUrl, apiKey || clientInstance.getApiKey());
        if (apiKey) clientInstance.setApiKey(apiKey);
    }
    return clientInstance;
}
