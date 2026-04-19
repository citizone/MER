import { computed, createApp, onMounted, proxyRefs, reactive, ref, watch } from 'vue'
import {
    applySmartSearch,
    sortRowsBy,
    useSmartTable,
    type SmartTableColumn,
    type SortDirection,
} from './mer-smart-table'
import { useApiResource as useApiResourceComposable } from './composables/use-api-resource'
import {
    slugifyAscii as slugifyAsciiComposable,
    useSlugSync as useSlugSyncComposable,
} from './composables/use-slug-sync'
import { EntityEditorShell, StandardListPage, WorkspaceShell } from './components/mer-shared-shells'

type JsonObject = Record<string, any>

interface ApiEnvelope<T = any> {
    success?: boolean
    message?: string
    data?: T
    [key: string]: any
}

interface MerAdminProfile {
    id: number
    email: string
    first_name?: string
    last_name?: string
    full_name?: string
    role?: string
    status?: string
    last_login_at?: string | null
}

interface BlogPostItem {
    id: string
    numeric_id: number
    public_numeric_id: number
    slug: string
    title: string
    excerpt: string
    category: string
    categories: Array<{ id: number; name: string; slug: string }>
    tags: Array<{ id: number; name: string; slug: string }>
    featured: boolean
    status: string
    publishedAt?: string | null
    createdAt?: string | null
    updatedAt?: string | null
    views?: number
}

interface CustomerItem {
    id: number
    email: string
    first_name: string
    last_name: string
    full_name: string
    phone_number: string
    city: string
    address?: string
    country?: string
    zip_code?: string
    avatar_path?: string | null
    avatar_url?: string | null
    status: string
    role: string
    affiliate_status: string
    affiliate_status_label?: string
    affiliate_note?: string
    referral_code: string
    referral_url?: string | null
    parent_id?: number | null
    path?: string
    orders_count: number
    total_spent: number
    commission_pending_balance?: number
    commission_balance?: number
    lifetime_commission_earned?: number
    total_payout_amount?: number
    created_at?: string | null
    updated_at?: string | null
}

interface AdminHubUserItem {
    id: number
    first_name?: string
    last_name?: string
    name?: string
    username?: string
    email?: string
    phone?: string
    status?: string
    super_user?: boolean
    role_id?: number | null
    role_name?: string
    edit_url?: string
    created_at?: string | null
    last_login?: string | null
}

interface PaginatedPayload<T = any> {
    items: T[]
    page: number
    per_page: number
    total: number
    last_page: number
}

const TOKEN_STORAGE_KEY = 'mer.admin.access_token'
const ADMIN_STORAGE_KEY = 'mer.admin.profile'

class MerApiClient {
    constructor(
        private readonly baseUrl: string,
        private readonly tokenStorageKey: string,
        private readonly adminStorageKey: string
    ) {}

    public getToken(): string {
        return String(window.localStorage.getItem(this.tokenStorageKey) || '').trim()
    }

    public setToken(token: string | null): void {
        if (!token) {
            window.localStorage.removeItem(this.tokenStorageKey)

            return
        }

        window.localStorage.setItem(this.tokenStorageKey, token)
    }

    public getStoredAdmin(): MerAdminProfile | null {
        const raw = window.localStorage.getItem(this.adminStorageKey)

        if (!raw) {
            return null
        }

        try {
            const parsed = JSON.parse(raw) as MerAdminProfile

            if (!parsed || typeof parsed !== 'object') {
                return null
            }

            return parsed
        } catch (_error) {
            return null
        }
    }

    public setStoredAdmin(admin: MerAdminProfile | null): void {
        if (!admin) {
            window.localStorage.removeItem(this.adminStorageKey)

            return
        }

        window.localStorage.setItem(this.adminStorageKey, JSON.stringify(admin))
    }

    public clearSession(): void {
        this.setToken(null)
        this.setStoredAdmin(null)
    }

    public getBaseUrl(): string {
        return this.baseUrl
    }

    public async get<T = any>(path: string, requireAuth = false): Promise<ApiEnvelope<T>> {
        return this.request<T>(path, { method: 'GET' }, requireAuth)
    }

    public async post<T = any>(path: string, payload: JsonObject, requireAuth = false): Promise<ApiEnvelope<T>> {
        return this.request<T>(
            path,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            },
            requireAuth
        )
    }

    public async put<T = any>(path: string, payload: JsonObject, requireAuth = false): Promise<ApiEnvelope<T>> {
        return this.request<T>(
            path,
            {
                method: 'PUT',
                body: JSON.stringify(payload),
            },
            requireAuth
        )
    }

    public async delete<T = any>(path: string, requireAuth = false): Promise<ApiEnvelope<T>> {
        return this.request<T>(path, { method: 'DELETE' }, requireAuth)
    }

    private async request<T = any>(path: string, init: RequestInit, requireAuth: boolean): Promise<ApiEnvelope<T>> {
        const token = this.getToken()

        if (requireAuth && token === '') {
            throw new Error('Chưa có token MER Admin. Vui lòng đăng nhập bằng MER Admin API.')
        }

        const headers: Record<string, string> = {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        }

        if (requireAuth && token !== '') {
            headers.Authorization = `Bearer ${token}`
        }

        const url = `${this.baseUrl}${path}`
        const response = await fetch(url, {
            ...init,
            headers,
        })

        const payload = await this.parseResponse(response)

        if (!response.ok || payload.success === false) {
            const message =
                String(payload.message || payload.errorMessage || payload.error || '').trim() ||
                `Yêu cầu thất bại (${response.status})`

            throw new Error(message)
        }

        return payload
    }

    private async parseResponse(response: Response): Promise<ApiEnvelope> {
        const text = await response.text()

        if (text.trim() === '') {
            return {}
        }

        try {
            const parsed = JSON.parse(text)

            if (parsed && typeof parsed === 'object') {
                return parsed as ApiEnvelope
            }

            return {}
        } catch (_error) {
            return {
                success: false,
                message: text,
            }
        }
    }
}

function resolveConfig(element: HTMLElement): JsonObject {
    const configId = String(element.dataset.merVueConfigId || '').trim()

    if (configId !== '') {
        const scriptElement = document.getElementById(configId)

        if (scriptElement) {
            const raw = scriptElement.textContent || ''

            if (raw.trim() !== '') {
                try {
                    const parsed = JSON.parse(raw)

                    if (parsed && typeof parsed === 'object') {
                        return parsed as JsonObject
                    }
                } catch (_error) {
                    return {}
                }
            }
        }
    }

    return {}
}

function buildApiClient(config: JsonObject): MerApiClient {
    const baseUrl = String(config.apiBaseUrl || '/api/v1/mer').replace(/\/$/, '')

    return new MerApiClient(baseUrl, TOKEN_STORAGE_KEY, ADMIN_STORAGE_KEY)
}

function unwrapSingletonPayload<T = JsonObject>(payload: any): T {
    if (payload && Array.isArray(payload.items) && payload.items.length > 0) {
        return payload.items[0] as T
    }

    return (payload || {}) as T
}

function toPaginatedPayload<T = any>(payload: any): PaginatedPayload<T> {
    if (Array.isArray(payload)) {
        return {
            items: payload as T[],
            page: 1,
            per_page: payload.length,
            total: payload.length,
            last_page: 1,
        }
    }

    const envelope = payload && typeof payload === 'object' ? (payload as JsonObject) : {}
    const nestedData = envelope.data
    const data =
        nestedData && typeof nestedData === 'object' && !Array.isArray(nestedData)
            ? (nestedData as JsonObject)
            : envelope
    const envelopeMeta =
        envelope.meta && typeof envelope.meta === 'object' ? (envelope.meta as JsonObject) : ({} as JsonObject)
    const dataMeta = data.meta && typeof data.meta === 'object' ? (data.meta as JsonObject) : ({} as JsonObject)
    const dataPagination =
        dataMeta.pagination && typeof dataMeta.pagination === 'object'
            ? (dataMeta.pagination as JsonObject)
            : dataMeta
    const envelopePagination =
        envelopeMeta.pagination && typeof envelopeMeta.pagination === 'object'
            ? (envelopeMeta.pagination as JsonObject)
            : envelopeMeta
    const paginationMeta = Object.keys(dataPagination).length > 0 ? dataPagination : envelopePagination

    const rawItems = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.data)
          ? data.data
          : Array.isArray(envelope.items)
            ? envelope.items
            : Array.isArray(envelope.data)
              ? envelope.data
              : []

    const items = Array.isArray(rawItems) ? (rawItems as T[]) : []

    const page = toNumber(data.page ?? envelope.page ?? paginationMeta.current_page ?? paginationMeta.page, 1)
    const perPage = toNumber(data.per_page ?? envelope.per_page ?? paginationMeta.per_page, items.length || 20)
    const total = toNumber(data.total ?? envelope.total ?? paginationMeta.total, items.length)
    const lastPage = toNumber(data.last_page ?? envelope.last_page ?? paginationMeta.last_page, Math.max(1, Math.ceil(total / Math.max(perPage, 1))))

    return {
        items,
        page: Math.max(1, page),
        per_page: Math.max(1, perPage),
        total: Math.max(total, 0),
        last_page: Math.max(1, lastPage),
    }
}

function useApiResource(client: MerApiClient) {
    return useApiResourceComposable(client)
}

function toNumber(value: any, fallback = 0): number {
    const numeric = Number(value)

    return Number.isFinite(numeric) ? numeric : fallback
}

function toDate(value: any): Date | null {
    if (!value) {
        return null
    }

    const date = new Date(String(value))

    if (Number.isNaN(date.getTime())) {
        return null
    }

    return date
}

function formatInteger(value: any): string {
    return new Intl.NumberFormat('vi-VN').format(toNumber(value, 0))
}

function formatCurrencyVnd(value: any): string {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(toNumber(value, 0))
}

function formatDateTime(value: any): string {
    const date = toDate(value)

    if (!date) {
        return '-'
    }

    return new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(date)
}

function formatDateOnly(value: any): string {
    const date = toDate(value)

    if (!date) {
        return '-'
    }

    return new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
    }).format(date)
}

function limitText(value: any, maxLength: number): string {
    const text = String(value || '').trim()

    if (text.length <= maxLength) {
        return text
    }

    return `${text.slice(0, maxLength - 3)}...`
}

function buildQuery(params: Record<string, any>): string {
    const query = new URLSearchParams()

    Object.entries(params).forEach(([key, value]) => {
        if (value === null || value === undefined) {
            return
        }

        const normalized = String(value).trim()

        if (normalized === '') {
            return
        }

        query.set(key, normalized)
    })

    const serialized = query.toString()

    return serialized === '' ? '' : `?${serialized}`
}

function normalizeErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message
    }

    return String(error || 'Có lỗi không xác định')
}

interface BreadcrumbItem {
    label: string
    url?: string
}

let merVueWorkspaceStyleInjected = false

function ensureMerVueWorkspaceStyles(): void {
    if (merVueWorkspaceStyleInjected) {
        return
    }

    const styleId = 'mer-vue-workspace-style'

    if (document.getElementById(styleId)) {
        merVueWorkspaceStyleInjected = true

        return
    }

    const style = document.createElement('style')
    style.id = styleId
    style.textContent = `
        .mer-vue-shell {
            --mer-shell-border: #d7e3fb;
            --mer-shell-accent: #1d4ed8;
            --mer-shell-text-soft: #64748b;
            --mer-shell-bg-soft: linear-gradient(140deg, #f8fbff 0%, #eef4ff 100%);
        }
        .mer-vue-shell .mer-vue-breadcrumb {
            border: 1px solid var(--mer-shell-border);
            border-radius: .82rem;
            background: #fff;
            padding: .7rem .9rem;
            margin-bottom: .9rem;
        }
        .mer-vue-shell .mer-vue-breadcrumb .breadcrumb-item,
        .mer-vue-shell .mer-vue-breadcrumb .breadcrumb-item a {
            font-size: .82rem;
            color: var(--mer-shell-text-soft);
            text-decoration: none;
        }
        .mer-vue-shell .mer-vue-breadcrumb .breadcrumb-item.active {
            color: #111827;
            font-weight: 700;
        }
        .mer-vue-shell .mer-vue-hero {
            border: 1px solid var(--mer-shell-border);
            border-radius: .9rem;
            background: radial-gradient(circle at top right, rgba(29, 78, 216, .18), rgba(255, 255, 255, .96) 52%);
            padding: 1rem 1.05rem;
            margin-bottom: .9rem;
        }
        .mer-vue-shell .mer-vue-kicker {
            display: inline-flex;
            align-items: center;
            gap: .35rem;
            color: var(--mer-shell-accent);
            font-size: .72rem;
            letter-spacing: .08em;
            text-transform: uppercase;
            font-weight: 700;
            margin-bottom: .4rem;
        }
        .mer-vue-shell .mer-vue-title {
            margin: 0;
            font-size: 1.35rem;
            font-weight: 800;
            letter-spacing: -.01em;
        }
        .mer-vue-shell .mer-vue-subtitle {
            margin: .35rem 0 0;
            color: var(--mer-shell-text-soft);
            max-width: 920px;
            font-size: .92rem;
        }
        .mer-vue-shell .mer-vue-note {
            margin-top: .6rem;
            display: inline-flex;
            align-items: center;
            gap: .35rem;
            border: 1px solid #cdddfa;
            background: #f8fbff;
            border-radius: 999px;
            padding: .25rem .55rem;
            font-size: .74rem;
            color: #1e3a8a;
            font-weight: 600;
        }
        .mer-vue-shell .mer-vue-stat {
            border: 1px solid var(--mer-shell-border);
            border-radius: .74rem;
            background: #fff;
            min-height: 102px;
            padding: .72rem .8rem;
            box-shadow: 0 12px 26px -24px rgba(15, 23, 42, .5);
        }
        .mer-vue-shell .mer-vue-stat-label {
            color: var(--mer-shell-text-soft);
            font-size: .78rem;
            margin-bottom: .2rem;
            display: flex;
            align-items: center;
            gap: .3rem;
        }
        .mer-vue-shell .mer-vue-stat-value {
            color: #0f172a;
            font-size: 1.22rem;
            font-weight: 800;
            line-height: 1.3;
        }
        .mer-vue-shell .mer-vue-stat-note {
            margin-top: .2rem;
            color: var(--mer-shell-text-soft);
            font-size: .75rem;
        }
        .mer-vue-shell .mer-vue-stat.is-primary { background: linear-gradient(150deg, rgba(219, 234, 254, .7), #fff); }
        .mer-vue-shell .mer-vue-stat.is-success { background: linear-gradient(150deg, rgba(220, 252, 231, .72), #fff); }
        .mer-vue-shell .mer-vue-stat.is-warning { background: linear-gradient(150deg, rgba(254, 240, 138, .34), #fff); }
        .mer-vue-shell .mer-vue-stat.is-info { background: linear-gradient(150deg, rgba(224, 242, 254, .75), #fff); }
        .mer-vue-shell .mer-vue-tabs {
            border: 1px solid var(--mer-shell-border);
            border-radius: .85rem;
            background: #fff;
            padding: .48rem;
            display: inline-flex;
            flex-wrap: wrap;
            gap: .35rem;
            margin-bottom: .9rem;
        }
        .mer-vue-shell .mer-vue-tab-btn {
            border: 1px solid #cdddfa;
            border-radius: .65rem;
            background: #f8fbff;
            color: #334155;
            font-size: .82rem;
            font-weight: 700;
            padding: .4rem .64rem;
            line-height: 1.15;
        }
        .mer-vue-shell .mer-vue-tab-btn.active {
            border-color: var(--mer-shell-accent);
            background: var(--mer-shell-accent);
            color: #fff;
        }
        .mer-vue-shell .mer-vue-filter-block {
            border: 1px solid var(--mer-shell-border);
            border-radius: .82rem;
            background: var(--mer-shell-bg-soft);
            padding: .76rem .82rem;
        }
        .mer-vue-shell .mer-vue-filter-title {
            font-size: .92rem;
            font-weight: 700;
            margin: 0 0 .5rem;
        }
        .mer-vue-shell .mer-vue-table-card {
            border: 1px solid var(--mer-shell-border);
            border-radius: .9rem;
            overflow: hidden;
            box-shadow: 0 14px 28px -24px rgba(15, 23, 42, .5);
        }
        .mer-vue-shell .mer-vue-table-card .card-header,
        .mer-vue-shell .mer-vue-table-card .card-footer {
            border-color: #dbe6fb;
            background: #fbfdff;
        }
        .mer-vue-shell .mer-vue-column-manager {
            border: 1px solid #d9e5fb;
            border-radius: .76rem;
            background: #fff;
            padding: .7rem;
        }
        .mer-vue-shell .mer-vue-column-item {
            border: 1px solid #e2e8f0;
            border-radius: .66rem;
            padding: .42rem .52rem;
            background: #f8fafc;
        }
        .mer-vue-shell .mer-vue-table td,
        .mer-vue-shell .mer-vue-table th {
            vertical-align: middle;
        }
        .mer-vue-shell .mer-vue-table .text-wrap {
            white-space: normal;
        }
        .mer-vue-shell .mer-vue-empty {
            color: #64748b;
            text-align: center;
            padding: 1.1rem .8rem;
        }
        .mer-vue-shell .mer-status-badge {
            border-radius: 999px;
            padding: .2rem .5rem;
            font-size: .72rem;
            font-weight: 700;
            display: inline-flex;
            line-height: 1.1;
        }
        .mer-vue-shell .mer-status-badge.is-success { background: #dcfce7; color: #14532d; }
        .mer-vue-shell .mer-status-badge.is-danger { background: #fee2e2; color: #7f1d1d; }
        .mer-vue-shell .mer-status-badge.is-warning { background: #fef3c7; color: #78350f; }
        .mer-vue-shell .mer-status-badge.is-info { background: #dbeafe; color: #1e3a8a; }
        .mer-vue-shell .mer-status-badge.is-muted { background: #e2e8f0; color: #334155; }
        .mer-vue-shell .mer-vue-action-list {
            display: inline-flex;
            flex-wrap: wrap;
            gap: .32rem;
        }
        @media (max-width: 991px) {
            .mer-vue-shell .mer-vue-title {
                font-size: 1.14rem;
            }
            .mer-vue-shell .mer-vue-tabs {
                width: 100%;
                justify-content: flex-start;
                overflow-x: auto;
                flex-wrap: nowrap;
            }
            .mer-vue-shell .mer-vue-tab-btn {
                white-space: nowrap;
            }
            .mer-vue-shell .mer-vue-filter-block .row > div {
                margin-bottom: .52rem;
            }
        }
    `
    document.head.appendChild(style)
    merVueWorkspaceStyleInjected = true
}

function parseBreadcrumbs(value: unknown, fallback: BreadcrumbItem[]): BreadcrumbItem[] {
    if (!Array.isArray(value)) {
        return fallback
    }

    const breadcrumbs = value
        .map((item) => {
            if (typeof item === 'string') {
                return { label: item }
            }

            if (item && typeof item === 'object') {
                return {
                    label: String((item as JsonObject).label || '').trim(),
                    url: String((item as JsonObject).url || '').trim() || undefined,
                }
            }

            return null
        })
        .filter((item) => Boolean(item && item.label !== '')) as BreadcrumbItem[]

    return breadcrumbs.length > 0 ? breadcrumbs : fallback
}

function statusBadgeClass(status: unknown): string {
    const normalized = String(status || '').trim().toLowerCase()

    if (['active', 'approved', 'published', 'completed', 'success'].includes(normalized)) {
        return 'mer-status-badge is-success'
    }

    if (['inactive', 'disabled', 'rejected', 'failed', 'cancelled', 'canceled'].includes(normalized)) {
        return 'mer-status-badge is-danger'
    }

    if (['pending', 'processing', 'warning'].includes(normalized)) {
        return 'mer-status-badge is-warning'
    }

    if (['draft', 'info'].includes(normalized)) {
        return 'mer-status-badge is-info'
    }

    return 'mer-status-badge is-muted'
}

function timelineTypeBadgeClass(type: unknown): string {
    const normalized = String(type || '').trim().toLowerCase()

    if (['order', 'orders'].includes(normalized)) {
        return 'mer-status-badge is-warning'
    }

    if (['payment', 'payments', 'transaction'].includes(normalized)) {
        return 'mer-status-badge is-info'
    }

    if (['affiliate', 'commission'].includes(normalized)) {
        return 'mer-status-badge is-success'
    }

    return 'mer-status-badge is-muted'
}

function timelineActionBadgeClass(action: unknown): string {
    const normalized = String(action || '').trim().toLowerCase()

    if (normalized === '') {
        return 'mer-status-badge is-muted'
    }

    if (/(confirm|complete|synced|success|approve)/.test(normalized)) {
        return 'mer-status-badge is-success'
    }

    if (/(fail|error|reject|cancel|refund)/.test(normalized)) {
        return 'mer-status-badge is-danger'
    }

    if (/(pending|processing|queue|waiting)/.test(normalized)) {
        return 'mer-status-badge is-warning'
    }

    if (/(create|created|update|updated|log)/.test(normalized)) {
        return 'mer-status-badge is-info'
    }

    return 'mer-status-badge is-muted'
}

function useMerAdminSession(api: MerApiClient) {
    const token = ref(api.getToken())
    const admin = ref<MerAdminProfile | null>(api.getStoredAdmin())
    const authLoading = ref(false)
    const authError = ref('')
    const loginForm = reactive({
        email: '',
        password: '',
    })

    const isAuthenticated = computed(() => token.value !== '')

    const adminLabel = computed(() => {
        if (!admin.value) {
            return 'Chưa xác định admin'
        }

        const fullName = String(admin.value.full_name || '').trim()

        if (fullName !== '') {
            return fullName
        }

        const fallbackName = `${String(admin.value.first_name || '').trim()} ${String(admin.value.last_name || '').trim()}`.trim()

        if (fallbackName !== '') {
            return fallbackName
        }

        return String(admin.value.email || `#${admin.value.id || ''}`).trim() || 'MER Admin'
    })

    const syncState = (): void => {
        token.value = api.getToken()
        admin.value = api.getStoredAdmin()
    }

    const clearSession = (): void => {
        api.clearSession()
        syncState()
    }

    const login = async (): Promise<void> => {
        authLoading.value = true
        authError.value = ''

        try {
            const response = await api.post<{ token?: string; admin?: MerAdminProfile }>('/admin/auth/login', {
                email: loginForm.email,
                password: loginForm.password,
            })

            const responseData = response.data || {}
            const receivedToken = String(responseData.token || '').trim()

            if (receivedToken === '') {
                throw new Error('API đăng nhập không trả về token hợp lệ.')
            }

            api.setToken(receivedToken)

            if (responseData.admin && typeof responseData.admin === 'object') {
                api.setStoredAdmin(responseData.admin)
            }

            loginForm.password = ''
            syncState()
            await refreshMe()
        } catch (error) {
            clearSession()
            authError.value = normalizeErrorMessage(error)
        } finally {
            authLoading.value = false
        }
    }

    const refreshMe = async (): Promise<void> => {
        if (api.getToken() === '') {
            return
        }

        try {
            const response = await api.get<MerAdminProfile>('/admin/auth/me', true)

            if (response.data && typeof response.data === 'object') {
                api.setStoredAdmin(response.data)
                syncState()
            }
        } catch (error) {
            clearSession()
            authError.value = normalizeErrorMessage(error)
        }
    }

    const logout = async (): Promise<void> => {
        authError.value = ''

        if (api.getToken() !== '') {
            try {
                await api.post('/admin/auth/logout', {}, true)
            } catch (_error) {
                // Chủ động clear local session kể cả khi API logout trả lỗi.
            }
        }

        clearSession()
    }

    return {
        token,
        admin,
        isAuthenticated,
        authLoading,
        authError,
        loginForm,
        adminLabel,
        login,
        refreshMe,
        logout,
        clearSession,
    }
}

function mountDashboardPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const pageError = ref('')
            const dashboardData = ref<JsonObject>({})

            const stats = computed(() => dashboardData.value.stats || {})
            const quickLinks = computed(() =>
                (Array.isArray(dashboardData.value.quick_links) ? dashboardData.value.quick_links : [])
                    .map((entry, index) => {
                        const item = entry && typeof entry === 'object' ? (entry as JsonObject) : {}
                        const label = String(item.label || '').trim() || `Link ${index + 1}`
                        const url = String(item.url || '').trim()
                        const key = String(item.key || '').trim() || `${label}-${index}`

                        return {
                            key,
                            label,
                            url,
                        }
                    })
                    .filter((item) => item.url !== '')
            )
            const timeline = computed(() =>
                Array.isArray(dashboardData.value.recent_timeline) ? dashboardData.value.recent_timeline : []
            )
            const timelineRows = computed(() =>
                timeline.value.map((entry, index) => {
                    const item = entry && typeof entry === 'object' ? (entry as JsonObject) : {}
                    const rawType = String(item.type || '').trim()
                    const rawAction = String(item.action || '').trim()
                    const rawOrderCode = String(item.order_code ?? item.orderCode ?? item.order ?? '').trim()
                    const rawCreatedAt = String(item.created_at ?? item.createdAt ?? item.timestamp ?? '').trim()
                    const rawStatus = String(item.status || '').trim()
                    const rawMessage = String(item.message || '').trim()
                    const rawId = String(item.id ?? '').trim()
                    const typeLooksActionCode = rawType.includes('_') || rawType.includes('-')
                    const actionLooksOrderCode = /^(ORD|AFF)[-_]/i.test(rawAction)

                    let type = rawType !== '' ? rawType : 'system'
                    let action = rawAction !== '' ? rawAction : '-'
                    let orderCode = rawOrderCode !== '' ? rawOrderCode : '-'

                    if (actionLooksOrderCode && typeLooksActionCode && rawOrderCode === '') {
                        type = 'order'
                        action = rawType
                        orderCode = rawAction
                    } else if (rawAction === '' && typeLooksActionCode) {
                        type = 'system'
                        action = rawType
                    }

                    return {
                        key: `${type}-${rawId || index}-${rawCreatedAt || index}`,
                        type,
                        action,
                        orderCode,
                        createdAt: rawCreatedAt,
                        status: rawStatus,
                        message: rawMessage,
                    }
                })
            )

            const apiContract = computed(() => dashboardData.value.api_contract || {})

            const statCards = computed(() => [
                {
                    key: 'orders_total',
                    label: 'Đơn hàng',
                    value: formatInteger(stats.value.orders_total),
                    note: `Pending ${formatInteger(stats.value.orders_pending)} | Processing ${formatInteger(
                        stats.value.orders_processing
                    )}`,
                },
                {
                    key: 'customers_total',
                    label: 'Khách hàng',
                    value: formatInteger(stats.value.customers_total),
                    note: `Active ${formatInteger(stats.value.customers_active)}`,
                },
                {
                    key: 'payments_total',
                    label: 'Thanh toán',
                    value: formatInteger(stats.value.payments_total),
                    note: `Pending ${formatInteger(stats.value.payments_pending)}`,
                },
                {
                    key: 'revenue_completed',
                    label: 'Doanh thu hoàn tất',
                    value: formatCurrencyVnd(stats.value.revenue_completed),
                    note: `Blogs ${formatInteger(stats.value.blogs_total)} | Products ${formatInteger(stats.value.products_total)}`,
                },
            ])

            const fetchDashboard = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''

                try {
                    const response = await api.get<JsonObject>('/admin/dashboard', true)
                    dashboardData.value = response.data || {}
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchDashboard()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        dashboardData.value = {}

                        return
                    }

                    await fetchDashboard()
                }
            )

            return {
                ...session,
                loading,
                pageError,
                statCards,
                quickLinks,
                timelineRows,
                apiContract,
                fetchDashboard,
                formatDateTime,
                timelineTypeBadgeClass,
                timelineActionBadgeClass,
            }
        },
        template: `
            <div class="row g-3 mer-vue-shell">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session (Independent)</h4>
                                    <p class="text-muted mb-0">Dashboard dùng token MER Admin riêng, không dùng Customer/Auth của module khác.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5">
                                    <input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" />
                                </div>
                                <div class="col-md-4">
                                    <input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" />
                                </div>
                                <div class="col-md-3">
                                    <button class="btn btn-primary w-100" :disabled="authLoading" @click="login">
                                        {{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}
                                    </button>
                                </div>
                            </div>

                            <div v-else class="small text-muted mt-2">
                                Đã đăng nhập: <strong>{{ adminLabel }}</strong>
                            </div>

                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <div class="card">
                            <div class="card-body d-flex justify-content-between align-items-center gap-2 flex-wrap">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin Dashboard (Vue + TypeScript)</h4>
                                    <p class="text-muted mb-0">Nguồn dữ liệu: <code>/api/v1/mer/admin/dashboard</code></p>
                                </div>
                                <button class="btn btn-outline-primary" :disabled="loading" @click="fetchDashboard">
                                    {{ loading ? 'Đang tải...' : 'Refresh' }}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div v-if="pageError" class="col-12">
                        <div class="alert alert-danger mb-0">{{ pageError }}</div>
                    </div>

                    <div class="col-12 col-xl-3" v-for="card in statCards" :key="card.key">
                        <div class="card h-100">
                            <div class="card-body">
                                <div class="text-muted small">{{ card.label }}</div>
                                <div class="h3 mb-1">{{ card.value }}</div>
                                <div class="text-muted small">{{ card.note }}</div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-8">
                        <div class="card h-100 mer-vue-table-card">
                            <div class="card-header d-flex justify-content-between align-items-center">
                                <h5 class="mb-0">Quick Links</h5>
                                <span class="text-muted small">API</span>
                            </div>
                            <div class="card-body">
                                <div class="d-flex flex-wrap gap-2 mb-3">
                                    <a
                                        v-for="link in quickLinks"
                                        :key="link.key"
                                        :href="link.url"
                                        class="btn btn-outline-secondary btn-sm"
                                    >
                                        {{ link.label }}
                                    </a>
                                </div>

                                <h6 class="mb-2">Recent Timeline</h6>
                                <div class="table-responsive">
                                    <table class="table table-sm table-hover align-middle mb-0 mer-vue-table">
                                        <thead>
                                            <tr>
                                                <th>Type</th>
                                                <th>Action</th>
                                                <th>Order</th>
                                                <th>Time</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="item in timelineRows" :key="item.key">
                                                <td>
                                                    <span :class="timelineTypeBadgeClass(item.type)">{{ item.type }}</span>
                                                </td>
                                                <td>
                                                    <div class="d-flex flex-column gap-1">
                                                        <span :class="timelineActionBadgeClass(item.action)">{{ item.action }}</span>
                                                        <small v-if="item.message !== '' && item.message !== item.action" class="text-muted text-wrap">
                                                            {{ item.message }}
                                                        </small>
                                                        <small v-else-if="item.status !== ''" class="text-muted">Status: {{ item.status }}</small>
                                                    </div>
                                                </td>
                                                <td><code>{{ item.orderCode }}</code></td>
                                                <td>{{ formatDateTime(item.createdAt) }}</td>
                                            </tr>
                                            <tr v-if="timelineRows.length === 0">
                                                <td colspan="4" class="text-center text-muted py-3">Chưa có log gần đây.</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-4">
                        <div class="card h-100 mer-vue-table-card">
                            <div class="card-header">
                                <h5 class="mb-0">API Contract</h5>
                            </div>
                            <div class="card-body">
                                <pre class="mb-0" style="max-height: 320px; overflow: auto;">{{ JSON.stringify(apiContract, null, 2) }}</pre>
                            </div>
                        </div>
                    </div>
                </template>
            </div>
        `,
    }).mount(root)
}

function mountBlogsSettingsPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const saving = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')

            const settings = reactive({
                eventCategorySlug: 'event',
                healthCategorySlug: 'health',
                defaultPerPage: 9,
                maxPerPage: 50,
                recentPerPage: 5,
                defaultAuthor: 'MER Team',
                cacheTtl: 300,
                notes: '',
            })

            const publicBlogsApi = computed(() => {
                const configured = String(config.blogsPublicApi || '').trim()

                if (configured !== '') {
                    return configured
                }

                return `${api.getBaseUrl()}/blogs`
            })

            const applySettings = (input: JsonObject): void => {
                settings.eventCategorySlug = String(input.eventCategorySlug ?? input.event_category_slug ?? 'event')
                settings.healthCategorySlug = String(input.healthCategorySlug ?? input.health_category_slug ?? 'health')
                settings.defaultPerPage = toNumber(input.defaultPerPage ?? input.default_per_page, 9)
                settings.maxPerPage = toNumber(input.maxPerPage ?? input.max_per_page, 50)
                settings.recentPerPage = toNumber(input.recentPerPage ?? input.recent_per_page, 5)
                settings.defaultAuthor = String(input.defaultAuthor ?? input.default_author ?? 'MER Team')
                settings.cacheTtl = toNumber(input.cacheTtl ?? input.cache_ttl, 300)
                settings.notes = String(input.notes ?? '')
            }

            const fetchSettings = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    const response = await api.get('/blogs/settings', true)
                    const payload = unwrapSingletonPayload<JsonObject>(response.data)
                    applySettings(payload)
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const saveSettings = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                saving.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    const response = await api.put(
                        '/blogs',
                        {
                            event_category_slug: settings.eventCategorySlug,
                            health_category_slug: settings.healthCategorySlug,
                            default_per_page: settings.defaultPerPage,
                            max_per_page: settings.maxPerPage,
                            recent_per_page: settings.recentPerPage,
                            default_author: settings.defaultAuthor,
                            cache_ttl: settings.cacheTtl,
                            notes: settings.notes,
                        },
                        true
                    )

                    pageMessage.value = String(response.message || 'Đã lưu settings thành công.')
                    await fetchSettings()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    saving.value = false
                }
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchSettings()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        return
                    }

                    await fetchSettings()
                }
            )

            return {
                ...session,
                loading,
                saving,
                pageError,
                pageMessage,
                settings,
                publicBlogsApi,
                fetchSettings,
                saveSettings,
                reportsUrl: String(config.reportsUrl || '#'),
                seedUrl: String(config.seedUrl || '#'),
                docsUrl: String(config.docsUrl || '/docs'),
                docsSectionUrl: String(config.docsSectionUrl || '/docs'),
            }
        },
        template: `
            <div class="row g-3">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session (Independent)</h4>
                                    <p class="text-muted mb-0">Trang Blogs dùng đăng nhập MER Admin API riêng và gọi API <code>/api/v1/mer/*</code>.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5">
                                    <input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" />
                                </div>
                                <div class="col-md-4">
                                    <input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" />
                                </div>
                                <div class="col-md-3">
                                    <button class="btn btn-primary w-100" :disabled="authLoading" @click="login">
                                        {{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}
                                    </button>
                                </div>
                            </div>

                            <div v-else class="small text-muted mt-2">
                                Đã đăng nhập: <strong>{{ adminLabel }}</strong>
                            </div>

                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12 col-xl-8">
                        <div class="card">
                            <div class="card-header d-flex justify-content-between align-items-center">
                                <h5 class="mb-0">Blogs API Settings (Vue + TS)</h5>
                                <button class="btn btn-outline-primary btn-sm" :disabled="loading" @click="fetchSettings">
                                    {{ loading ? 'Đang tải...' : 'Reload' }}
                                </button>
                            </div>
                            <div class="card-body">
                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <label class="form-label">Event Category Slug</label>
                                        <input v-model="settings.eventCategorySlug" class="form-control" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Health Category Slug</label>
                                        <input v-model="settings.healthCategorySlug" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Default per_page</label>
                                        <input v-model.number="settings.defaultPerPage" class="form-control" type="number" min="1" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Max per_page</label>
                                        <input v-model.number="settings.maxPerPage" class="form-control" type="number" min="1" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Recent per_page</label>
                                        <input v-model.number="settings.recentPerPage" class="form-control" type="number" min="1" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Default Author</label>
                                        <input v-model="settings.defaultAuthor" class="form-control" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Cache TTL (seconds)</label>
                                        <input v-model.number="settings.cacheTtl" class="form-control" type="number" min="30" />
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">Notes</label>
                                        <textarea v-model="settings.notes" class="form-control" rows="2"></textarea>
                                    </div>
                                </div>

                                <div class="d-flex flex-wrap gap-2 mt-3">
                                    <button class="btn btn-primary" :disabled="saving" @click="saveSettings">
                                        {{ saving ? 'Đang lưu...' : 'Lưu settings' }}
                                    </button>
                                    <a class="btn btn-outline-secondary" :href="reportsUrl">Mở Reports</a>
                                    <a class="btn btn-outline-warning" :href="seedUrl">Seed demo posts</a>
                                    <a class="btn btn-outline-info" :href="docsUrl" target="_blank">API Docs</a>
                                    <a class="btn btn-outline-info" :href="docsSectionUrl" target="_blank">Blogs API Section</a>
                                </div>

                                <div v-if="pageMessage" class="alert alert-success py-2 mt-3 mb-0">{{ pageMessage }}</div>
                                <div v-if="pageError" class="alert alert-danger py-2 mt-3 mb-0">{{ pageError }}</div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-4">
                        <div class="card">
                            <div class="card-header">
                                <h5 class="mb-0">Public API Quick Test</h5>
                            </div>
                            <div class="card-body">
                                <div class="text-muted small mb-2">Endpoint: <code>{{ publicBlogsApi }}</code></div>
                                <div class="d-grid gap-2">
                                    <a :href="publicBlogsApi + '?category=event&page=1&per_page=9'" target="_blank" class="btn btn-outline-secondary btn-sm">GET event list</a>
                                    <a :href="publicBlogsApi + '?category=health&page=1&per_page=9'" target="_blank" class="btn btn-outline-secondary btn-sm">GET health list</a>
                                    <a :href="publicBlogsApi + '?category=event&related_to=blog_201&per_page=3'" target="_blank" class="btn btn-outline-secondary btn-sm">GET related event</a>
                                    <a :href="publicBlogsApi + '?category=health&recent=true&per_page=5'" target="_blank" class="btn btn-outline-secondary btn-sm">GET recent health</a>
                                </div>
                            </div>
                        </div>
                    </div>
                </template>
            </div>
        `,
    }).mount(root)
}

function resolvePostDeleteId(post: BlogPostItem): number {
    if (Number.isFinite(post.numeric_id) && post.numeric_id > 0) {
        return post.numeric_id
    }

    if (Number.isFinite(post.public_numeric_id) && post.public_numeric_id > 0) {
        return post.public_numeric_id
    }

    const rawId = String(post.id || '').replace('blog_', '')

    return toNumber(rawId, 0)
}

function toDateTimeLocalInput(value: any): string {
    const date = toDate(value)

    if (!date) {
        return ''
    }

    const pad = (number: number): string => String(number).padStart(2, '0')

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
        date.getMinutes()
    )}`
}

function splitCommaValues(value: string): string[] {
    return String(value || '')
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item !== '')
}

function slugifyAscii(value: string): string {
    return slugifyAsciiComposable(value)
}

function useSlugSync(options: {
    source: () => string
    slug: () => string
    setSlug: (value: string) => void
}) {
    return useSlugSyncComposable(options)
}

function buildTaxonomyParentOptions(
    rows: JsonObject[],
    ignoreId = 0
): Array<{
    value: string
    label: string
}> {
    const normalizedRows = rows
        .map((row) => ({
            id: toNumber(row.id, 0),
            name: String(row.name || '').trim(),
            parentId: toNumber(row.parent_id, 0),
        }))
        .filter((row) => row.id > 0 && row.name !== '')

    const grouped = new Map<number, Array<{ id: number; name: string; parentId: number }>>()

    normalizedRows.forEach((row) => {
        const groupId = row.parentId > 0 ? row.parentId : 0
        const bucket = grouped.get(groupId) || []
        bucket.push(row)
        grouped.set(groupId, bucket)
    })

    grouped.forEach((bucket) => {
        bucket.sort((left, right) => left.name.localeCompare(right.name, 'vi', { sensitivity: 'base' }))
    })

    const options: Array<{ value: string; label: string }> = [{ value: '', label: '-- Không có --' }]
    const visited = new Set<number>()

    const walk = (parentId: number, prefix: string): void => {
        const children = grouped.get(parentId) || []

        children.forEach((child) => {
            if (child.id === ignoreId || visited.has(child.id)) {
                return
            }

            visited.add(child.id)
            options.push({
                value: String(child.id),
                label: `${prefix}${child.name}`,
            })
            walk(child.id, `${prefix}— `)
        })
    }

    walk(0, '')

    return options
}

function buildLinkedTaxonomyOptions(
    rows: JsonObject[]
): Array<{
    id: number
    name: string
    slug: string
    parent_id: number
    label: string
}> {
    const normalizedRows = rows
        .map((row) => ({
            id: toNumber(row.id, 0),
            name: String(row.name || '').trim(),
            slug: String(row.slug || '').trim(),
            parent_id: toNumber(row.parent_id, 0),
        }))
        .filter((row) => row.id > 0 && row.name !== '')

    const optionLabels = new Map<number, string>()
    buildTaxonomyParentOptions(rows, 0).forEach((option) => {
        const id = toNumber(option.value, 0)

        if (id > 0) {
            optionLabels.set(id, option.label)
        }
    })

    return normalizedRows
        .map((row) => ({
            ...row,
            label: optionLabels.get(row.id) || row.name,
        }))
        .sort((left, right) => left.label.localeCompare(right.label, 'vi', { sensitivity: 'base' }))
}

function mountCustomerEditorPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const saving = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')

            const mode = ref(String(config.mode || 'create').trim() === 'edit' ? 'edit' : 'create')
            const customerId = ref(toNumber(config.customerId, 0))
            const indexUrl = String(config.indexUrl || '#')

            const form = reactive({
                email: '',
                password: '',
                first_name: '',
                last_name: '',
                phone_number: '',
                city: '',
                address: '',
                country: '',
                zip_code: '',
                avatar_url: '',
                bank_name: '',
                bank_account_number: '',
                bank_account_holder: '',
                status: 'active',
                role: 'customer',
                referral_code: '',
                affiliate_status: 'inactive',
                affiliate_note: '',
                ref: '',
            })

            const pageTitle = computed(() =>
                String(config.title || (mode.value === 'edit' ? 'Edit Customer' : 'Create Customer')).trim()
            )
            const pageSubtitle = computed(
                () =>
                    String(config.subtitle || '').trim() ||
                    'Vue + TypeScript customer editor, dữ liệu đi qua MER Admin API.'
            )

            const resetForm = (): void => {
                form.email = ''
                form.password = ''
                form.first_name = ''
                form.last_name = ''
                form.phone_number = ''
                form.city = ''
                form.address = ''
                form.country = ''
                form.zip_code = ''
                form.avatar_url = ''
                form.bank_name = ''
                form.bank_account_number = ''
                form.bank_account_holder = ''
                form.status = 'active'
                form.role = 'customer'
                form.referral_code = ''
                form.affiliate_status = 'inactive'
                form.affiliate_note = ''
                form.ref = ''
            }

            const applyCustomer = (payload: JsonObject): void => {
                form.email = String(payload.email || '')
                form.first_name = String(payload.first_name || '')
                form.last_name = String(payload.last_name || '')
                form.phone_number = String(payload.phone_number || '')
                form.city = String(payload.city || '')
                form.address = String(payload.address || '')
                form.country = String(payload.country || '')
                form.zip_code = String(payload.zip_code || '')
                form.avatar_url = String(payload.avatar_path || payload.avatar_url || '')
                form.bank_name = String(payload.bank_name || '')
                form.bank_account_number = String(payload.bank_account_number || '')
                form.bank_account_holder = String(payload.bank_account_holder || '')
                form.status = String(payload.status || 'active')
                form.role = String(payload.role || 'customer')
                form.referral_code = String(payload.referral_code || '')
                form.affiliate_status = String(payload.affiliate_status || 'inactive')
                form.affiliate_note = String(payload.affiliate_note || '')
                form.ref = String(payload.ref || '')
                form.password = ''
            }

            const fetchCustomer = async (): Promise<void> => {
                if (mode.value !== 'edit' || customerId.value <= 0 || !session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''

                try {
                    const response = await api.get<JsonObject>(`/admin/customers/${customerId.value}`, true)
                    applyCustomer(response.data || {})
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const submit = async (goBack = false): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                pageError.value = ''
                pageMessage.value = ''

                const payload: JsonObject = {
                    email: form.email.trim(),
                    first_name: form.first_name.trim(),
                    last_name: form.last_name.trim(),
                    phone_number: form.phone_number.trim(),
                    city: form.city.trim(),
                    address: form.address.trim(),
                    country: form.country.trim(),
                    zip_code: form.zip_code.trim(),
                    avatar_url: form.avatar_url.trim(),
                    bank_name: form.bank_name.trim(),
                    bank_account_number: form.bank_account_number.trim(),
                    bank_account_holder: form.bank_account_holder.trim(),
                    status: form.status,
                    role: form.role,
                    referral_code: form.referral_code.trim(),
                    affiliate_status: form.affiliate_status,
                    affiliate_note: form.affiliate_note.trim(),
                    ref: form.ref.trim(),
                }

                if (form.password.trim() !== '') {
                    payload.password = form.password
                }

                if (mode.value === 'create' && String(payload.password || '').trim() === '') {
                    pageError.value = 'Mật khẩu là bắt buộc khi tạo khách hàng.'

                    return
                }

                saving.value = true

                try {
                    let response: ApiEnvelope<JsonObject>

                    if (mode.value === 'edit' && customerId.value > 0) {
                        response = await api.put<JsonObject>(`/admin/customers/${customerId.value}`, payload, true)
                    } else {
                        response = await api.post<JsonObject>('/admin/customers', payload, true)
                    }

                    const saved = response.data || {}
                    const savedId = toNumber(saved.id, 0)

                    if (savedId > 0) {
                        customerId.value = savedId
                    }

                    pageMessage.value = String(response.message || 'Đã lưu customer thành công.')
                    form.password = ''

                    if (goBack && indexUrl !== '#') {
                        window.location.href = indexUrl
                    }
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    saving.value = false
                }
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    if (mode.value === 'create') {
                        resetForm()
                    } else {
                        await fetchCustomer()
                    }
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        return
                    }

                    if (mode.value === 'edit') {
                        await fetchCustomer()
                    }
                }
            )

            return {
                ...session,
                mode,
                loading,
                saving,
                pageError,
                pageMessage,
                pageTitle,
                pageSubtitle,
                form,
                indexUrl,
                submit,
            }
        },
        template: `
            <div class="row g-3 mer-vue-shell">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session</h4>
                                    <p class="text-muted mb-0">Customer editor chạy API-first qua <code>/api/v1/mer/admin/customers</code>.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5"><input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" /></div>
                                <div class="col-md-4"><input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" /></div>
                                <div class="col-md-3"><button class="btn btn-primary w-100" :disabled="authLoading" @click="login">{{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}</button></div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <div class="mer-vue-hero">
                            <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                                <div>
                                    <div class="mer-vue-kicker"><i class="ti ti-user-cog"></i> MER Customer</div>
                                    <h2 class="mer-vue-title">{{ pageTitle }}</h2>
                                    <p class="mer-vue-subtitle">{{ pageSubtitle }}</p>
                                </div>
                                <a class="btn btn-outline-secondary btn-sm" :href="indexUrl">Back to list</a>
                            </div>
                        </div>
                    </div>

                    <div class="col-12">
                        <div class="card mer-vue-table-card">
                            <div class="card-body">
                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <label class="form-label">Email *</label>
                                        <input v-model="form.email" class="form-control" type="email" placeholder="customer@example.com" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">{{ mode === 'edit' ? 'Password (optional)' : 'Password *' }}</label>
                                        <input v-model="form.password" class="form-control" type="password" placeholder="******" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">First name</label>
                                        <input v-model="form.first_name" class="form-control" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Last name</label>
                                        <input v-model="form.last_name" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Phone</label>
                                        <input v-model="form.phone_number" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Status</label>
                                        <select v-model="form.status" class="form-select">
                                            <option value="active">active</option>
                                            <option value="inactive">inactive</option>
                                        </select>
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Role</label>
                                        <select v-model="form.role" class="form-select">
                                            <option value="customer">customer</option>
                                            <option value="affiliate">affiliate</option>
                                            <option value="admin">admin</option>
                                        </select>
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Affiliate status</label>
                                        <select v-model="form.affiliate_status" class="form-select">
                                            <option value="inactive">inactive</option>
                                            <option value="pending">pending</option>
                                            <option value="active">active</option>
                                            <option value="rejected">rejected</option>
                                        </select>
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Referral code</label>
                                        <input v-model="form.referral_code" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Parent referral</label>
                                        <input v-model="form.ref" class="form-control" placeholder="REFCODE" />
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">Affiliate note</label>
                                        <textarea v-model="form.affiliate_note" class="form-control" rows="2"></textarea>
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">City</label>
                                        <input v-model="form.city" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Country</label>
                                        <input v-model="form.country" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Zip code</label>
                                        <input v-model="form.zip_code" class="form-control" />
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">Address</label>
                                        <textarea v-model="form.address" class="form-control" rows="2"></textarea>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">Avatar URL / path</label>
                                        <input v-model="form.avatar_url" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Bank</label>
                                        <input v-model="form.bank_name" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Account number</label>
                                        <input v-model="form.bank_account_number" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Account holder</label>
                                        <input v-model="form.bank_account_holder" class="form-control" />
                                    </div>
                                </div>
                            </div>
                            <div class="card-footer d-flex gap-2 flex-wrap">
                                <button class="btn btn-primary" :disabled="saving || loading" @click="submit(false)">
                                    {{ saving ? 'Đang lưu...' : 'Save' }}
                                </button>
                                <button class="btn btn-success" :disabled="saving || loading" @click="submit(true)">
                                    Save & Back
                                </button>
                                <a class="btn btn-outline-secondary" :href="indexUrl">Back</a>
                            </div>
                        </div>
                    </div>

                    <div v-if="pageMessage" class="col-12"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>
                    <div v-if="pageError" class="col-12"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
                </template>
            </div>
        `,
    }).mount(root)
}

function mountBlogPostEditorPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const resourceApi = useApiResource(api)
            const loading = ref(false)
            const saving = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')

            const mode = ref(String(config.mode || 'create').trim() === 'edit' ? 'edit' : 'create')
            const postId = ref(toNumber(config.postId, 0))
            const indexUrl = String(config.indexUrl || '#')
            const reportsUrl = String(config.reportsUrl || '#')
            const seedUrl = String(config.seedUrl || '#')

            const categoryOptions = ref<Array<{ id: number; name: string; slug: string; parent_id: number; label: string }>>([])
            const tagOptions = ref<Array<{ id: number; name: string; slug: string; parent_id: number; label: string }>>([])
            const linkedCategoryMode = ref<'single' | 'multiple'>('multiple')
            const linkedTagMode = ref<'single' | 'multiple'>('multiple')
            const linkedCategorySingleId = ref('')
            const linkedTagSingleId = ref('')

            const form = reactive({
                category: 'event',
                title: '',
                slug: '',
                excerpt: '',
                content: '',
                thumbnail: '',
                featured: false,
                status: 'published',
                published_at: '',
                author: '',
                category_ids: [] as number[],
                tag_ids: [] as number[],
                tags_manual: '',
            })
            const slugSync = useSlugSync({
                source: () => form.title,
                slug: () => form.slug,
                setSlug: (value) => {
                    form.slug = value
                },
            })

            const pageTitle = computed(() =>
                String(config.title || (mode.value === 'edit' ? 'Edit Blog Post' : 'Create Blog Post')).trim()
            )
            const pageSubtitle = computed(
                () =>
                    String(config.subtitle || '').trim() ||
                    'Vue + TypeScript blog editor, API-first cho MER blogs.'
            )

            const fetchTaxonomies = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                try {
                    const [categoriesResponse, tagsResponse] = await Promise.all([
                        api.get<JsonObject>('/admin-hub/resources/blog-categories?per_page=200', true),
                        api.get<JsonObject>('/admin-hub/resources/blog-tags?per_page=200', true),
                    ])

                    const categoryPayload = toPaginatedPayload<JsonObject>(categoriesResponse.data)
                    const tagPayload = toPaginatedPayload<JsonObject>(tagsResponse.data)

                    categoryOptions.value = buildLinkedTaxonomyOptions(categoryPayload.items)
                    tagOptions.value = buildLinkedTaxonomyOptions(tagPayload.items)
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                }
            }

            const applyPost = (payload: JsonObject): void => {
                form.category = String(payload.category || 'event')
                form.title = String(payload.title || '')
                form.slug = String(payload.slug || slugifyAscii(form.title))
                form.excerpt = String(payload.excerpt || '')
                form.content = String(payload.content || '')
                form.thumbnail = String(payload.thumbnail || '')
                form.featured = Boolean(payload.featured)
                form.status = String(payload.status || 'published')
                form.published_at = toDateTimeLocalInput(payload.publishedAt || payload.createdAt || '')
                form.author = String(payload.author || '')
                const linkedCategoryIds = Array.isArray(payload.categories)
                    ? payload.categories.map((item: JsonObject) => toNumber(item.id, 0)).filter((id: number) => id > 0)
                    : []
                const linkedTagIds = Array.isArray(payload.tags)
                    ? payload.tags.map((item: JsonObject) => toNumber(item.id, 0)).filter((id: number) => id > 0)
                    : []
                form.category_ids = linkedCategoryIds
                form.tag_ids = linkedTagIds
                form.tags_manual = ''
                linkedCategoryMode.value = linkedCategoryIds.length <= 1 ? 'single' : 'multiple'
                linkedTagMode.value = linkedTagIds.length <= 1 ? 'single' : 'multiple'
                linkedCategorySingleId.value = linkedCategoryIds.length > 0 ? String(linkedCategoryIds[0]) : ''
                linkedTagSingleId.value = linkedTagIds.length > 0 ? String(linkedTagIds[0]) : ''
            }

            const fetchPost = async (): Promise<void> => {
                if (mode.value !== 'edit' || postId.value <= 0 || !session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                const response = await resourceApi.run<JsonObject>(() => api.get<JsonObject>(`/blogs/id/${postId.value}`, true))
                loading.value = false
                pageError.value = resourceApi.error.value
                if (!response) {
                    return
                }

                const payload = unwrapSingletonPayload<JsonObject>(response.data)
                applyPost(payload)
            }

            const submit = async (goBack = false): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                if (form.title.trim() === '') {
                    pageError.value = 'Title là bắt buộc.'

                    return
                }

                pageError.value = ''
                pageMessage.value = ''
                saving.value = true

                const payload: JsonObject = {
                    category: form.category,
                    title: form.title.trim(),
                    slug: (() => {
                        const normalizedSlug = slugifyAscii(form.slug.trim())

                        return normalizedSlug === '' ? null : normalizedSlug
                    })(),
                    excerpt: form.excerpt.trim(),
                    content: form.content,
                    thumbnail: form.thumbnail.trim(),
                    featured: form.featured,
                    status: form.status,
                    published_at: form.published_at || null,
                    author: form.author.trim(),
                    category_ids:
                        linkedCategoryMode.value === 'single'
                            ? [toNumber(linkedCategorySingleId.value, 0)].filter((id) => id > 0)
                            : form.category_ids.map((id) => toNumber(id, 0)).filter((id) => id > 0),
                    tag_ids:
                        linkedTagMode.value === 'single'
                            ? [toNumber(linkedTagSingleId.value, 0)].filter((id) => id > 0)
                            : form.tag_ids.map((id) => toNumber(id, 0)).filter((id) => id > 0),
                    tags: splitCommaValues(form.tags_manual),
                }

                try {
                    let response: ApiEnvelope<JsonObject>

                    if (mode.value === 'edit' && postId.value > 0) {
                        response = await api.put<JsonObject>(`/blogs/post/${postId.value}`, payload, true)
                    } else {
                        response = await api.post<JsonObject>('/blogs/post', payload, true)
                    }

                    const saved = unwrapSingletonPayload<JsonObject>(response.data || {})
                    const savedId = toNumber(saved.numeric_id || saved.id, 0)
                    if (savedId > 0) {
                        postId.value = savedId
                    }

                    pageMessage.value = String(response.message || 'Đã lưu bài viết thành công.')

                    if (goBack && indexUrl !== '#') {
                        window.location.href = indexUrl
                    }
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    saving.value = false
                }
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchTaxonomies()
                    await fetchPost()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        return
                    }

                    await fetchTaxonomies()
                    await fetchPost()
                }
            )

            watch(
                () => linkedCategoryMode.value,
                (mode) => {
                    if (mode === 'single') {
                        const firstId = toNumber(form.category_ids[0], 0)

                        linkedCategorySingleId.value = firstId > 0 ? String(firstId) : ''
                        form.category_ids = firstId > 0 ? [firstId] : []

                        return
                    }

                    const singleId = toNumber(linkedCategorySingleId.value, 0)

                    if (singleId > 0 && !form.category_ids.includes(singleId)) {
                        form.category_ids = [singleId, ...form.category_ids]
                    }
                }
            )

            watch(
                () => linkedTagMode.value,
                (mode) => {
                    if (mode === 'single') {
                        const firstId = toNumber(form.tag_ids[0], 0)

                        linkedTagSingleId.value = firstId > 0 ? String(firstId) : ''
                        form.tag_ids = firstId > 0 ? [firstId] : []

                        return
                    }

                    const singleId = toNumber(linkedTagSingleId.value, 0)

                    if (singleId > 0 && !form.tag_ids.includes(singleId)) {
                        form.tag_ids = [singleId, ...form.tag_ids]
                    }
                }
            )

            watch(
                () => linkedCategorySingleId.value,
                (value) => {
                    if (linkedCategoryMode.value !== 'single') {
                        return
                    }

                    const id = toNumber(value, 0)
                    form.category_ids = id > 0 ? [id] : []
                }
            )

            watch(
                () => linkedTagSingleId.value,
                (value) => {
                    if (linkedTagMode.value !== 'single') {
                        return
                    }

                    const id = toNumber(value, 0)
                    form.tag_ids = id > 0 ? [id] : []
                }
            )

            return {
                ...session,
                mode,
                loading,
                saving,
                pageError,
                pageMessage,
                pageTitle,
                pageSubtitle,
                form,
                categoryOptions,
                tagOptions,
                linkedCategoryMode,
                linkedTagMode,
                linkedCategorySingleId,
                linkedTagSingleId,
                slugSync,
                indexUrl,
                reportsUrl,
                seedUrl,
                submit,
            }
        },
        template: `
            <div class="row g-3 mer-vue-shell">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session</h4>
                                    <p class="text-muted mb-0">Blog editor dùng API <code>/api/v1/mer/blogs/post</code> + taxonomy admin-hub.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5"><input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" /></div>
                                <div class="col-md-4"><input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" /></div>
                                <div class="col-md-3"><button class="btn btn-primary w-100" :disabled="authLoading" @click="login">{{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}</button></div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <div class="mer-vue-hero">
                            <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                                <div>
                                    <div class="mer-vue-kicker"><i class="ti ti-article"></i> MER Blogs</div>
                                    <h2 class="mer-vue-title">{{ pageTitle }}</h2>
                                    <p class="mer-vue-subtitle">{{ pageSubtitle }}</p>
                                </div>
                                <div class="d-flex gap-2 flex-wrap">
                                    <a class="btn btn-outline-secondary btn-sm" :href="reportsUrl">Reports</a>
                                    <a class="btn btn-outline-warning btn-sm" :href="seedUrl">Seed demo</a>
                                    <a class="btn btn-outline-secondary btn-sm" :href="indexUrl">Back to list</a>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12">
                        <div class="card mer-vue-table-card">
                            <div class="card-body">
                                <div class="row g-3">
                                    <div class="col-md-8">
                                        <label class="form-label">Title *</label>
                                        <input v-model="form.title" class="form-control" />
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label">Frontend category</label>
                                        <select v-model="form.category" class="form-select">
                                            <option value="event">event</option>
                                            <option value="health">health</option>
                                        </select>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Slug</label>
                                        <input v-model="form.slug" class="form-control" placeholder="auto-from-title" />
                                        <div class="form-text d-flex justify-content-between align-items-center gap-2">
                                            <span>Slug auto theo title cho tới khi bạn sửa thủ công.</span>
                                            <button
                                                v-if="slugSync.manualOverride"
                                                class="btn btn-link btn-sm p-0 text-decoration-none"
                                                type="button"
                                                @click="slugSync.resetAutoMode"
                                            >
                                                Reset auto
                                            </button>
                                        </div>
                                    </div>
                                    <div class="col-md-3">
                                        <label class="form-label">Status</label>
                                        <select v-model="form.status" class="form-select">
                                            <option value="published">published</option>
                                            <option value="draft">draft</option>
                                            <option value="pending">pending</option>
                                        </select>
                                    </div>
                                    <div class="col-md-3">
                                        <label class="form-label">Published at</label>
                                        <input v-model="form.published_at" class="form-control" type="datetime-local" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Author</label>
                                        <input v-model="form.author" class="form-control" placeholder="MER Team" />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Thumbnail</label>
                                        <input v-model="form.thumbnail" class="form-control" />
                                    </div>
                                    <div class="col-12">
                                        <label class="form-check">
                                            <input v-model="form.featured" class="form-check-input" type="checkbox" />
                                            <span class="form-check-label">Featured post</span>
                                        </label>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">Excerpt</label>
                                        <textarea v-model="form.excerpt" class="form-control" rows="3"></textarea>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">Content</label>
                                        <textarea v-model="form.content" class="form-control" rows="8"></textarea>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Linked categories</label>
                                        <div class="d-flex gap-2 mb-2">
                                            <select v-model="linkedCategoryMode" class="form-select form-select-sm" style="max-width: 180px;">
                                                <option value="single">Chọn 1</option>
                                                <option value="multiple">Chọn nhiều</option>
                                            </select>
                                            <small class="text-muted align-self-center">Không bắt buộc chọn.</small>
                                        </div>
                                        <select v-if="linkedCategoryMode === 'single'" v-model="linkedCategorySingleId" class="form-select">
                                            <option value="">-- Không chọn --</option>
                                            <option v-for="item in categoryOptions" :key="'category-single-' + item.id" :value="String(item.id)">
                                                {{ item.label }} ({{ item.slug }})
                                            </option>
                                        </select>
                                        <select v-else v-model="form.category_ids" class="form-select" multiple size="8">
                                            <option v-for="item in categoryOptions" :key="'category-' + item.id" :value="item.id">
                                                {{ item.label }} ({{ item.slug }})
                                            </option>
                                        </select>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Linked tags</label>
                                        <div class="d-flex gap-2 mb-2">
                                            <select v-model="linkedTagMode" class="form-select form-select-sm" style="max-width: 180px;">
                                                <option value="single">Chọn 1</option>
                                                <option value="multiple">Chọn nhiều</option>
                                            </select>
                                            <small class="text-muted align-self-center">Không bắt buộc chọn.</small>
                                        </div>
                                        <select v-if="linkedTagMode === 'single'" v-model="linkedTagSingleId" class="form-select">
                                            <option value="">-- Không chọn --</option>
                                            <option v-for="item in tagOptions" :key="'tag-single-' + item.id" :value="String(item.id)">
                                                {{ item.label }} ({{ item.slug }})
                                            </option>
                                        </select>
                                        <select v-else v-model="form.tag_ids" class="form-select" multiple size="8">
                                            <option v-for="item in tagOptions" :key="'tag-' + item.id" :value="item.id">
                                                {{ item.label }} ({{ item.slug }})
                                            </option>
                                        </select>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">New tags (comma separated)</label>
                                        <input v-model="form.tags_manual" class="form-control" placeholder="thao-duoc, suc-khoe, event" />
                                    </div>
                                </div>
                            </div>
                            <div class="card-footer d-flex gap-2 flex-wrap">
                                <button class="btn btn-primary" :disabled="saving || loading" @click="submit(false)">
                                    {{ saving ? 'Đang lưu...' : 'Save' }}
                                </button>
                                <button class="btn btn-success" :disabled="saving || loading" @click="submit(true)">
                                    Save & Back
                                </button>
                                <a class="btn btn-outline-secondary" :href="indexUrl">Back</a>
                            </div>
                        </div>
                    </div>

                    <div v-if="pageMessage" class="col-12"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>
                    <div v-if="pageError" class="col-12"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
                </template>
            </div>
        `,
    }).mount(root)
}

function mountTaxonomyEditorPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        components: {
            WorkspaceShell,
            EntityEditorShell,
        },
        setup() {
            const session = useMerAdminSession(api)
            const resourceApi = useApiResource(api)
            const loading = ref(false)
            const saving = ref(false)
            const deleting = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')

            const resourceKey = String(config.resource || '').trim()
            const resourceLabel = String(config.resourceLabel || config.entityLabel || 'Taxonomy').trim() || 'Taxonomy'
            const mode = ref(String(config.mode || 'create').trim() === 'edit' ? 'edit' : 'create')
            const itemId = ref(toNumber(config.itemId ?? config.categoryId ?? config.tagId, 0))
            const indexUrl = String(config.indexUrl || '#')
            const reportsUrl = String(config.reportsUrl || '#')
            const editUrlTemplate = String(config.editUrlTemplate || '').trim()
            const defaultStatuses = ['published', 'draft', 'pending']

            const statusOptions = ref<string[]>([...defaultStatuses])
            const parentOptions = ref<Array<{ value: string; label: string }>>([{ value: '', label: '-- Không có --' }])
            const availableRows = ref<JsonObject[]>([])

            const metadata = reactive({
                created_at: '',
                updated_at: '',
            })

            const form = reactive({
                name: '',
                slug: '',
                description: '',
                parent_id: '',
                status: 'published',
            })
            const slugSync = useSlugSync({
                source: () => form.name,
                slug: () => form.slug,
                setSlug: (value) => {
                    form.slug = value
                },
            })

            const pageTitle = computed(() =>
                String(config.title || (mode.value === 'edit' ? `Edit ${resourceLabel}` : `Create ${resourceLabel}`)).trim()
            )
            const pageSubtitle = computed(
                () =>
                    String(config.subtitle || '').trim() ||
                    `Vue + TypeScript ${resourceLabel.toLowerCase()} editor, API-first qua admin-hub resources.`
            )
            const canDeleteCurrent = computed(() => mode.value === 'edit' && itemId.value > 0)

            const normalizeStatusOptions = (value: unknown): string[] => {
                if (!Array.isArray(value)) {
                    return [...defaultStatuses]
                }

                const normalized = value
                    .map((item) => String(item || '').trim())
                    .filter((item) => item !== '')

                return normalized.length > 0 ? normalized : [...defaultStatuses]
            }

            const resetForm = (): void => {
                form.name = ''
                form.slug = ''
                form.description = ''
                form.parent_id = ''
                form.status = statusOptions.value[0] || 'published'
                metadata.created_at = ''
                metadata.updated_at = ''
            }

            const refreshParentOptions = (): void => {
                parentOptions.value = buildTaxonomyParentOptions(availableRows.value, itemId.value)

                if (
                    form.parent_id !== '' &&
                    !parentOptions.value.some((option) => option.value === form.parent_id)
                ) {
                    form.parent_id = ''
                }
            }

            const applyRow = (payload: JsonObject): void => {
                form.name = String(payload.name || '')
                form.slug = String(payload.slug || slugifyAscii(form.name))
                form.description = String(payload.description || '')

                const parentId = toNumber(payload.parent_id, 0)
                form.parent_id = parentId > 0 ? String(parentId) : ''
                form.status = String(payload.status || statusOptions.value[0] || 'published')

                metadata.created_at = String(payload.created_at || payload.createdAt || '')
                metadata.updated_at = String(payload.updated_at || payload.updatedAt || '')
            }

            const fetchReferenceData = async (): Promise<void> => {
                if (!session.isAuthenticated.value || resourceKey === '') {
                    return
                }

                pageError.value = ''

                const [listResponse, allRows] = await Promise.all([
                    resourceApi.list<JsonObject>(resourceKey, { per_page: 200 }, true),
                    fetchAllResources<JsonObject>(api, resourceKey),
                ])

                if (!listResponse) {
                    pageError.value = resourceApi.error.value

                    return
                }

                try {
                    statusOptions.value = normalizeStatusOptions(listResponse.filters.statuses)
                    availableRows.value = allRows
                    refreshParentOptions()

                    if (!statusOptions.value.includes(form.status)) {
                        form.status = statusOptions.value[0] || 'published'
                    }
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                }
            }

            const fetchItem = async (): Promise<void> => {
                if (mode.value !== 'edit' || itemId.value <= 0 || !session.isAuthenticated.value || resourceKey === '') {
                    return
                }

                loading.value = true
                pageError.value = ''

                const response = await resourceApi.show<JsonObject>(resourceKey, itemId.value, true)
                loading.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                const payload = response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                applyRow(payload)
            }

            const submit = async (goBack = false): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                if (resourceKey === '') {
                    pageError.value = 'Thiếu cấu hình resource cho taxonomy editor.'

                    return
                }

                if (form.name.trim() === '') {
                    pageError.value = 'Name là bắt buộc.'

                    return
                }

                pageError.value = ''
                pageMessage.value = ''
                saving.value = true

                const payload: JsonObject = {
                    name: form.name.trim(),
                    slug: (() => {
                        const normalizedSlug = slugifyAscii(form.slug.trim())

                        return normalizedSlug === '' ? null : normalizedSlug
                    })(),
                    description: form.description.trim() === '' ? null : form.description.trim(),
                    parent_id: form.parent_id === '' ? null : toNumber(form.parent_id, 0),
                    status: form.status || statusOptions.value[0] || 'published',
                }

                if (toNumber(payload.parent_id, 0) <= 0) {
                    payload.parent_id = null
                }

                let response: ApiEnvelope<JsonObject> | null = null

                if (mode.value === 'edit' && itemId.value > 0) {
                    response = await resourceApi.update<JsonObject>(resourceKey, itemId.value, payload, true)
                } else {
                    response = await resourceApi.store<JsonObject>(resourceKey, payload, true)
                }

                saving.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                const saved =
                    response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                const savedId = toNumber(saved.id, 0)

                if (savedId > 0) {
                    itemId.value = savedId
                }

                pageMessage.value = String(response.message || 'Đã lưu taxonomy thành công.')

                if (goBack && indexUrl !== '#') {
                    window.location.href = indexUrl

                    return
                }

                if (mode.value === 'create' && savedId > 0) {
                    if (editUrlTemplate !== '') {
                        window.location.href = editUrlTemplate.replace('__ID__', String(savedId))

                        return
                    }

                    mode.value = 'edit'
                }

                await fetchReferenceData()

                if (mode.value === 'edit' && itemId.value > 0) {
                    await fetchItem()
                }
            }

            const deleteCurrent = async (): Promise<void> => {
                if (!canDeleteCurrent.value || resourceKey === '') {
                    return
                }

                const confirmed = window.confirm(`Xóa ${resourceLabel} #${itemId.value}?`)

                if (!confirmed) {
                    return
                }

                deleting.value = true
                pageError.value = ''
                pageMessage.value = ''

                const response = await resourceApi.destroy(resourceKey, itemId.value, true)
                deleting.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                pageMessage.value = String(response.message || `Đã xóa ${resourceLabel} #${itemId.value}.`)

                if (indexUrl !== '#') {
                    window.location.href = indexUrl

                    return
                }

                resetForm()
                mode.value = 'create'
                itemId.value = 0
                await fetchReferenceData()
            }

            onMounted(async () => {
                await session.refreshMe()

                if (!session.isAuthenticated.value) {
                    return
                }

                resetForm()
                await fetchReferenceData()
                await fetchItem()
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        return
                    }

                    if (resourceKey === '') {
                        pageError.value = 'Thiếu cấu hình resource cho taxonomy editor.'

                        return
                    }

                    await fetchReferenceData()
                    await fetchItem()
                }
            )

            return {
                ...session,
                mode,
                loading,
                saving,
                deleting,
                pageError,
                pageMessage,
                pageTitle,
                pageSubtitle,
                form,
                statusOptions,
                parentOptions,
                metadata,
                indexUrl,
                reportsUrl,
                slugSync,
                canDeleteCurrent,
                deleteCurrent,
                submit,
                formatDateTime,
            }
        },
        template: `
            <WorkspaceShell
                :is-authenticated="isAuthenticated"
                :auth-loading="authLoading"
                :auth-error="authError"
                :admin-label="adminLabel"
                :login-form="loginForm"
                session-title="MER Admin API Session"
                session-subtitle="Taxonomy editor dùng endpoint /api/v1/mer/admin-hub/resources/*."
                @login="login"
                @logout="logout"
            >
                <EntityEditorShell
                    :title="pageTitle"
                    :subtitle="pageSubtitle"
                    kicker="MER Taxonomy"
                    kicker-icon="ti ti-layout-hierarchy"
                    :reports-url="reportsUrl"
                    :back-url="indexUrl"
                    :can-delete="canDeleteCurrent"
                    :loading="loading"
                    :saving="saving"
                    :deleting="deleting"
                    :page-error="pageError"
                    :page-message="pageMessage"
                    @save="submit(false)"
                    @save-back="submit(true)"
                    @delete="deleteCurrent"
                >
                    <template #form>
                        <div class="row g-3">
                            <div class="col-md-7">
                                <label class="form-label">Name *</label>
                                <input v-model="form.name" class="form-control" placeholder="Name" />
                            </div>
                            <div class="col-md-5">
                                <label class="form-label">Slug</label>
                                <input v-model="form.slug" class="form-control" placeholder="auto-from-name" />
                                <div class="form-text d-flex justify-content-between align-items-center gap-2">
                                    <span>Slug auto theo name cho tới khi bạn sửa thủ công.</span>
                                    <button
                                        v-if="slugSync.manualOverride"
                                        class="btn btn-link btn-sm p-0 text-decoration-none"
                                        type="button"
                                        @click="slugSync.resetAutoMode"
                                    >
                                        Reset auto
                                    </button>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label">Parent</label>
                                <select v-model="form.parent_id" class="form-select">
                                    <option v-for="option in parentOptions" :key="'parent-opt-' + option.value" :value="option.value">{{ option.label }}</option>
                                </select>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label">Status</label>
                                <select v-model="form.status" class="form-select">
                                    <option v-for="status in statusOptions" :key="'status-opt-' + status" :value="status">{{ status }}</option>
                                </select>
                            </div>
                            <div class="col-12">
                                <label class="form-label">Description</label>
                                <textarea v-model="form.description" class="form-control" rows="8" placeholder="Description..."></textarea>
                            </div>
                        </div>
                    </template>

                    <template #meta>
                        <div class="card mer-vue-table-card mt-3">
                            <div class="card-header"><h6 class="mb-0">Meta</h6></div>
                            <div class="card-body">
                                <div class="small text-muted mb-1">Created</div>
                                <div class="mb-2">{{ metadata.created_at ? formatDateTime(metadata.created_at) : '-' }}</div>
                                <div class="small text-muted mb-1">Updated</div>
                                <div>{{ metadata.updated_at ? formatDateTime(metadata.updated_at) : '-' }}</div>
                            </div>
                        </div>
                    </template>
                </EntityEditorShell>
            </WorkspaceShell>
        `,
    }).mount(root)
}

function mountCategoryEditorPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        components: {
            WorkspaceShell,
            EntityEditorShell,
        },
        setup() {
            const session = useMerAdminSession(api)
            const resourceApi = useApiResource(api)
            const loading = ref(false)
            const saving = ref(false)
            const deleting = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')

            const resourceKey = String(config.resource || 'categories').trim() || 'categories'
            const mode = ref(String(config.mode || 'create').trim().toLowerCase() === 'edit' ? 'edit' : 'create')
            const itemId = ref(toNumber(config.itemId ?? config.categoryId, 0))
            const indexUrl = String(config.indexUrl || '#')
            const reportsUrl = String(config.reportsUrl || '#')
            const mediaUrl = String(config.mediaUrl || '#')
            const editUrlTemplate = String(config.editUrlTemplate || '').trim()
            const statusOptions = ref<string[]>(['active', 'inactive'])
            const imagePreviewBroken = ref(false)

            const metadata = reactive({
                created_at: '',
                updated_at: '',
            })

            const form = reactive({
                name: '',
                slug: '',
                image_url: '',
                content: '',
                note: '',
                status: 'active',
                order: 0,
            })
            const slugSync = useSlugSync({
                source: () => form.name,
                slug: () => form.slug,
                setSlug: (value) => {
                    form.slug = value
                },
            })

            const pageTitle = computed(() =>
                String(config.title || (mode.value === 'edit' ? 'Edit Category' : 'Create Category')).trim()
            )
            const pageSubtitle = computed(
                () =>
                    String(config.subtitle || '').trim() ||
                    'Category editor chạy 100% Vue + TypeScript + API qua admin-hub resources.'
            )
            const canDeleteCurrent = computed(() => mode.value === 'edit' && itemId.value > 0)

            const previewImageUrl = computed(() => {
                const raw = String(form.image_url || '').trim()

                if (raw === '') {
                    return ''
                }

                if (/^https?:\/\//i.test(raw)) {
                    return raw
                }

                if (raw.startsWith('/')) {
                    return raw
                }

                return `/storage/${raw.replace(/^storage\//i, '').replace(/^\/+/, '')}`
            })

            const resetForm = (): void => {
                form.name = ''
                form.slug = ''
                form.image_url = ''
                form.content = ''
                form.note = ''
                form.status = statusOptions.value[0] || 'active'
                form.order = 0
                metadata.created_at = ''
                metadata.updated_at = ''
                imagePreviewBroken.value = false
            }

            const normalizeStatusOptions = (value: unknown): string[] => {
                if (!Array.isArray(value)) {
                    return ['active', 'inactive']
                }

                const normalized = value
                    .map((item) => String(item || '').trim())
                    .filter((item) => item !== '')

                return normalized.length > 0 ? normalized : ['active', 'inactive']
            }

            const applyRow = (payload: JsonObject): void => {
                form.name = String(payload.name || '')
                form.slug = String(payload.slug || slugifyAscii(form.name))
                form.image_url = String(payload.image_url || '')
                form.content = String(payload.content || '')
                form.note = String(payload.note || '')
                form.status = String(payload.status || statusOptions.value[0] || 'active')
                form.order = Math.max(0, toNumber(payload.order, 0))

                metadata.created_at = String(payload.created_at || payload.createdAt || '')
                metadata.updated_at = String(payload.updated_at || payload.updatedAt || '')
                imagePreviewBroken.value = false
            }

            const fetchReferenceData = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                pageError.value = ''

                const response = await resourceApi.list<JsonObject>(resourceKey, { per_page: 1 }, true)

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                statusOptions.value = normalizeStatusOptions(response.filters.statuses)

                if (!statusOptions.value.includes(form.status)) {
                    form.status = statusOptions.value[0] || 'active'
                }
            }

            const fetchItem = async (): Promise<void> => {
                if (mode.value !== 'edit' || itemId.value <= 0 || !session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''

                const response = await resourceApi.show<JsonObject>(resourceKey, itemId.value, true)
                loading.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                const payload =
                    response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}

                applyRow(payload)
            }

            const submit = async (goBack = false): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                if (form.name.trim() === '') {
                    pageError.value = 'Name là bắt buộc.'

                    return
                }

                pageError.value = ''
                pageMessage.value = ''
                saving.value = true
                const normalizedSlug = slugifyAscii(form.slug.trim())

                const payload: JsonObject = {
                    name: form.name.trim(),
                    slug: normalizedSlug === '' ? null : normalizedSlug,
                    image_url: form.image_url.trim() === '' ? null : form.image_url.trim(),
                    content: form.content.trim() === '' ? null : form.content.trim(),
                    note: form.note.trim() === '' ? null : form.note.trim(),
                    status: form.status || statusOptions.value[0] || 'active',
                    order: Math.max(0, toNumber(form.order, 0)),
                }

                let response: ApiEnvelope<JsonObject> | null = null

                if (mode.value === 'edit' && itemId.value > 0) {
                    response = await resourceApi.update<JsonObject>(resourceKey, itemId.value, payload, true)
                } else {
                    response = await resourceApi.store<JsonObject>(resourceKey, payload, true)
                }

                saving.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                const saved =
                    response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                const savedId = toNumber(saved.id, 0)

                if (savedId > 0) {
                    itemId.value = savedId
                }

                pageMessage.value = String(response.message || 'Đã lưu category thành công.')

                if (goBack && indexUrl !== '#') {
                    window.location.href = indexUrl

                    return
                }

                if (mode.value === 'create' && savedId > 0) {
                    if (editUrlTemplate !== '') {
                        window.location.href = editUrlTemplate.replace('__ID__', String(savedId))

                        return
                    }

                    mode.value = 'edit'
                }

                await fetchReferenceData()

                if (mode.value === 'edit' && itemId.value > 0) {
                    await fetchItem()
                }
            }

            const deleteCurrent = async (): Promise<void> => {
                if (!canDeleteCurrent.value) {
                    return
                }

                const confirmed = window.confirm(`Xóa category #${itemId.value}?`)

                if (!confirmed) {
                    return
                }

                deleting.value = true
                pageError.value = ''
                pageMessage.value = ''

                const response = await resourceApi.destroy(resourceKey, itemId.value, true)
                deleting.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                pageMessage.value = String(response.message || `Đã xóa category #${itemId.value}.`)

                if (indexUrl !== '#') {
                    window.location.href = indexUrl

                    return
                }

                resetForm()
                mode.value = 'create'
                itemId.value = 0
                await fetchReferenceData()
            }

            const onImageError = (): void => {
                imagePreviewBroken.value = true
            }

            watch(
                () => form.image_url,
                () => {
                    imagePreviewBroken.value = false
                }
            )

            onMounted(async () => {
                await session.refreshMe()

                if (!session.isAuthenticated.value) {
                    return
                }

                resetForm()
                await fetchReferenceData()
                await fetchItem()
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        return
                    }

                    await fetchReferenceData()
                    await fetchItem()
                }
            )

            return {
                ...session,
                mode,
                loading,
                saving,
                deleting,
                pageError,
                pageMessage,
                pageTitle,
                pageSubtitle,
                indexUrl,
                reportsUrl,
                mediaUrl,
                form,
                slugSync,
                metadata,
                statusOptions,
                canDeleteCurrent,
                previewImageUrl,
                imagePreviewBroken,
                submit,
                deleteCurrent,
                onImageError,
                formatDateTime,
            }
        },
        template: `
            <WorkspaceShell
                :is-authenticated="isAuthenticated"
                :auth-loading="authLoading"
                :auth-error="authError"
                :admin-label="adminLabel"
                :login-form="loginForm"
                session-title="MER Admin API Session"
                session-subtitle="Category editor dùng endpoint /api/v1/mer/admin-hub/resources/categories."
                @login="login"
                @logout="logout"
            >
                <EntityEditorShell
                    :title="pageTitle"
                    :subtitle="pageSubtitle"
                    kicker="MER Catalog"
                    kicker-icon="ti ti-category"
                    :reports-url="reportsUrl"
                    :back-url="indexUrl"
                    :can-delete="canDeleteCurrent"
                    :loading="loading"
                    :saving="saving"
                    :deleting="deleting"
                    :page-error="pageError"
                    :page-message="pageMessage"
                    @save="submit(false)"
                    @save-back="submit(true)"
                    @delete="deleteCurrent"
                >
                    <template #form>
                        <div class="row g-3">
                            <div class="col-md-7">
                                <label class="form-label">Name *</label>
                                <input v-model="form.name" class="form-control" placeholder="Category name" />
                            </div>
                            <div class="col-md-5">
                                <label class="form-label">Slug</label>
                                <input v-model="form.slug" class="form-control" placeholder="auto-from-name" />
                                <div class="form-text d-flex justify-content-between align-items-center gap-2">
                                    <span>Slug auto theo name cho tới khi bạn sửa thủ công.</span>
                                    <button
                                        v-if="slugSync.manualOverride"
                                        class="btn btn-link btn-sm p-0 text-decoration-none"
                                        type="button"
                                        @click="slugSync.resetAutoMode"
                                    >
                                        Reset auto
                                    </button>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label">Status</label>
                                <select v-model="form.status" class="form-select">
                                    <option v-for="status in statusOptions" :key="'status-opt-' + status" :value="status">{{ status }}</option>
                                </select>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label">Display Order</label>
                                <input v-model.number="form.order" class="form-control" type="number" min="0" />
                            </div>
                            <div class="col-12">
                                <label class="form-label">Image URL / Path</label>
                                <div class="input-group">
                                    <input
                                        v-model="form.image_url"
                                        class="form-control"
                                        type="text"
                                        placeholder="mer-media/general-uploads/example.jpg"
                                    />
                                    <a class="btn btn-outline-secondary" :href="mediaUrl">Open Media</a>
                                </div>
                                <div class="form-text">Dán path ảnh từ MER Media hoặc URL ảnh đầy đủ nếu cần.</div>
                            </div>
                            <div class="col-12" v-if="previewImageUrl !== ''">
                                <div class="small text-muted mb-1">Current Image</div>
                                <img
                                    v-if="!imagePreviewBroken"
                                    :src="previewImageUrl"
                                    alt="Category image"
                                    style="max-width: 220px; border-radius: 10px; border: 1px solid #e5e7eb;"
                                    @error="onImageError"
                                />
                                <div v-else class="text-danger small">Không tải được ảnh preview từ path hiện tại.</div>
                                <div class="mt-1"><code>{{ form.image_url }}</code></div>
                            </div>
                            <div class="col-12">
                                <label class="form-label">Content</label>
                                <textarea v-model="form.content" class="form-control" rows="8" placeholder="Category description..."></textarea>
                            </div>
                            <div class="col-12">
                                <label class="form-label">Internal Note</label>
                                <textarea v-model="form.note" class="form-control" rows="4" placeholder="Internal note..."></textarea>
                            </div>
                        </div>
                    </template>

                    <template #meta>
                        <div class="card mer-vue-table-card mt-3">
                            <div class="card-header"><h6 class="mb-0">Meta</h6></div>
                            <div class="card-body">
                                <div class="small text-muted mb-1">Created</div>
                                <div class="mb-2">{{ metadata.created_at ? formatDateTime(metadata.created_at) : '-' }}</div>
                                <div class="small text-muted mb-1">Updated</div>
                                <div>{{ metadata.updated_at ? formatDateTime(metadata.updated_at) : '-' }}</div>
                            </div>
                        </div>
                    </template>
                </EntityEditorShell>
            </WorkspaceShell>
        `,
    }).mount(root)
}

function mountSuperAdminHubPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const userBulkLoading = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')

            const availableTabs = ['overview', 'users', 'customers', 'roles', 'permissions', 'logs', 'discounts']
            const initialTab = String(config.initialTab || 'overview').trim().toLowerCase()
            const currentTab = ref(availableTabs.includes(initialTab) ? initialTab : 'overview')

            const filters = reactive({
                search: '',
                page: 1,
                per_page: 20,
            })

            const userFilters = reactive({
                status: '',
                role_id: '',
            })

            const userRoleOptions = ref<Array<{ value: number; label: string }>>([])
            const selectedUserIds = ref<number[]>([])
            const userBulkAction = ref('')
            const userBulkValue = ref('')
            const listSmartQuery = ref('')
            const listSortBy = ref('')
            const listSortDirection = ref<SortDirection>('desc')
            const listShowAdvancedFilters = ref(false)
            const listShowColumnManager = ref(false)
            const listColumnOrder = ref<string[]>([])
            const listHiddenColumns = ref<string[]>([])

            const quickLinks = computed(() => {
                const links = config.quickLinks

                if (!links || typeof links !== 'object') {
                    return []
                }

                return Object.entries(links as JsonObject)
                    .filter(([, url]) => String(url || '').trim() !== '')
                    .map(([label, url]) => ({
                        label: String(label).replace(/_/g, ' ').toUpperCase(),
                        url: String(url || ''),
                    }))
            })

            const overviewStats = ref<JsonObject>({})
            const overviewReports = ref<JsonObject>({})
            const recentActivity = ref<any[]>([])

            const listRows = ref<JsonObject[]>([])
            const pagination = reactive({
                page: 1,
                per_page: 20,
                total: 0,
                last_page: 1,
            })

            const users = computed<AdminHubUserItem[]>(() => {
                return listRows.value
                    .map((row) => {
                        const roleId = toNumber(row.role_id, 0)

                        return {
                            id: toNumber(row.id, 0),
                            first_name: String(row.first_name || '').trim(),
                            last_name: String(row.last_name || '').trim(),
                            name: String(row.name || '').trim(),
                            username: String(row.username || '').trim(),
                            email: String(row.email || '').trim(),
                            phone: String(row.phone || '').trim(),
                            status: String(row.status || '').trim().toLowerCase(),
                            super_user: Boolean(row.super_user),
                            role_id: roleId > 0 ? roleId : null,
                            role_name: String(row.role_name || '').trim(),
                            edit_url: String(row.edit_url || '').trim(),
                            created_at: row.created_at || null,
                            last_login: row.last_login || null,
                        } as AdminHubUserItem
                    })
                    .filter((user) => user.id > 0)
            })

            const listTitleMap: Record<string, string> = {
                users: 'Admin users',
                customers: 'MER customers',
                roles: 'ACL roles',
                permissions: 'ACL permissions',
                logs: 'Audit logs',
                discounts: 'Discounts',
            }

            const crudLinks = computed(() => {
                const links = config.crudLinks && typeof config.crudLinks === 'object' ? (config.crudLinks as JsonObject) : {}

                return {
                    users_create: String(config.coreUsersCreateUrl || '').trim(),
                    customers_create: String(links.customers_create || '').trim(),
                    roles_create: String(links.roles_create || '').trim(),
                    discounts_create: String(links.discounts_create || '').trim(),
                }
            })

            const currentTabCreateUrl = computed(() => {
                if (currentTab.value === 'users') {
                    return crudLinks.value.users_create
                }

                if (currentTab.value === 'customers') {
                    return crudLinks.value.customers_create
                }

                if (currentTab.value === 'roles') {
                    return crudLinks.value.roles_create
                }

                if (currentTab.value === 'discounts') {
                    return crudLinks.value.discounts_create
                }

                return ''
            })

            const currentTabCreateLabel = computed(() => {
                if (currentTab.value === 'users') {
                    return 'Add User'
                }

                if (currentTab.value === 'customers') {
                    return 'Add Customer'
                }

                if (currentTab.value === 'roles') {
                    return 'Add Role'
                }

                if (currentTab.value === 'discounts') {
                    return 'Add Discount'
                }

                return 'Add'
            })

            const statsCards = computed(() => {
                return [
                    {
                        label: 'Users total',
                        value: formatInteger(overviewStats.value.users_total),
                        note: `Active: ${formatInteger(overviewStats.value.users_active)}`,
                        tone: 'primary',
                    },
                    {
                        label: 'Customers total',
                        value: formatInteger(overviewStats.value.customers_total),
                        note: `Active: ${formatInteger(overviewStats.value.customers_active)}`,
                        tone: 'success',
                    },
                    {
                        label: 'Orders total',
                        value: formatInteger(overviewStats.value.orders_total),
                        note: `Completed: ${formatInteger(overviewReports.value.orders_completed)}`,
                        tone: 'info',
                    },
                    {
                        label: 'Payments total',
                        value: formatInteger(overviewStats.value.payments_total),
                        note: `Pending: ${formatInteger(overviewReports.value.payments_pending)}`,
                        tone: 'warning',
                    },
                ]
            })

            const userRoleOptionsFromRows = computed(() => {
                const roleMap = new Map<number, string>()

                users.value.forEach((user) => {
                    const roleId = toNumber(user.role_id, 0)

                    if (roleId <= 0) {
                        return
                    }

                    const roleLabel = String(user.role_name || '').trim() || `Role #${roleId}`
                    roleMap.set(roleId, roleLabel)
                })

                return [...roleMap.entries()].map(([value, label]) => ({ value, label }))
            })

            const resolvedUserRoleOptions = computed(() => {
                if (userRoleOptions.value.length > 0) {
                    return userRoleOptions.value
                }

                return userRoleOptionsFromRows.value
            })

            const normalizeUserStatus = (status: unknown): 'activated' | 'deactivated' => {
                const normalized = String(status || '').trim().toLowerCase()

                if (normalized === 'activated' || normalized === 'active') {
                    return 'activated'
                }

                return 'deactivated'
            }

            const userActiveCount = computed(() => {
                return users.value.filter((user) => normalizeUserStatus(user.status) === 'activated').length
            })

            const userSuperCount = computed(() => {
                return users.value.filter((user) => Boolean(user.super_user)).length
            })

            const allUsersSelected = computed(() => {
                if (users.value.length === 0) {
                    return false
                }

                const selectedMap = new Set(selectedUserIds.value)

                return users.value.every((user) => selectedMap.has(user.id))
            })

            const selectedUsersCount = computed(() => selectedUserIds.value.length)

            const preferredListColumnsByTab: Record<string, string[]> = {
                customers: ['id', 'full_name', 'email', 'phone_number', 'status', 'role', 'affiliate_status', 'created_at'],
                roles: ['id', 'name', 'slug', 'is_default', 'users_count', 'permissions_count', 'created_at', 'updated_at'],
                permissions: ['flag', 'name', 'module', 'parent_flag', 'roles_count'],
                logs: ['created_at', 'source', 'entity', 'action', 'status', 'reference', 'message'],
                discounts: [
                    'id',
                    'title',
                    'code',
                    'type',
                    'target',
                    'value',
                    'quantity',
                    'total_used',
                    'display_at_checkout',
                    'apply_via_url',
                    'start_date',
                    'end_date',
                    'updated_at',
                ],
            }

            const resolvedListColumns = computed(() => {
                if (listRows.value.length === 0) {
                    return []
                }

                const first = listRows.value[0]
                const keys = Object.keys(first)
                const preferred =
                    preferredListColumnsByTab[currentTab.value] || ['id', 'name', 'email', 'slug', 'status', 'created_at', 'updated_at']
                const head = preferred.filter((key) => keys.includes(key))
                const tail = keys.filter((key) => !head.includes(key))

                return [...head, ...tail].slice(0, 12)
            })

            const buildListColumnLabel = (column: string): string => {
                return String(column || '')
                    .replace(/[_-]+/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim()
                    .replace(/\b\w/g, (char) => char.toUpperCase())
            }

            const defaultHiddenListColumns = new Set(['context', 'permissions', 'meta', 'settings'])

            const listColumnDefinitions = computed<SmartTableColumn[]>(() => {
                return resolvedListColumns.value.map((column) => ({
                    key: column,
                    label: buildListColumnLabel(column),
                    sortable: true,
                    visibleByDefault: !defaultHiddenListColumns.has(column),
                }))
            })

            const syncListColumnState = (): void => {
                const keys = listColumnDefinitions.value.map((column) => column.key)
                const keySet = new Set(keys)
                const ordered = listColumnOrder.value.filter((key) => keySet.has(key))
                const missing = keys.filter((key) => !ordered.includes(key))
                listColumnOrder.value = [...ordered, ...missing]

                listHiddenColumns.value = listHiddenColumns.value.filter((key) => keySet.has(key))

                const normalizedSortBy = String(listSortBy.value || '').trim()
                if (normalizedSortBy === '' || !keySet.has(normalizedSortBy)) {
                    listSortBy.value = keys[0] || ''
                }
            }

            watch(
                () => listColumnDefinitions.value.map((column) => column.key).join('|'),
                () => {
                    syncListColumnState()
                },
                { immediate: true }
            )

            const visibleListColumns = computed<SmartTableColumn[]>(() => {
                const columnMap = new Map(listColumnDefinitions.value.map((column) => [column.key, column]))
                const hiddenSet = new Set(listHiddenColumns.value)
                const visible = listColumnOrder.value
                    .map((key) => columnMap.get(key))
                    .filter((column): column is SmartTableColumn => Boolean(column))
                    .filter((column) => !hiddenSet.has(column.key))

                if (visible.length > 0) {
                    return visible
                }

                const fallback = listColumnOrder.value
                    .map((key) => columnMap.get(key))
                    .find((column): column is SmartTableColumn => Boolean(column))

                return fallback ? [fallback] : []
            })

            const isDateListColumn = (column: string): boolean => {
                const key = String(column || '').trim().toLowerCase()

                if (key === '') {
                    return false
                }

                return key.endsWith('_at') || key.includes('date') || key.includes('time') || key.includes('timestamp')
            }

            const currencyListColumns = new Set([
                'amount',
                'value',
                'total',
                'sub_total',
                'shipping_fee',
                'discount',
                'min_order_price',
                'price',
                'sale_price',
                'commission_amount',
                'base_amount',
            ])

            const numericListColumns = new Set([
                'id',
                'quantity',
                'total_used',
                'product_quantity',
                'views',
                'users_count',
                'permissions_count',
                'roles_count',
                'clicks',
                'conversions',
                'order',
            ])

            const normalizeListBooleanValue = (value: unknown): boolean => {
                if (typeof value === 'boolean') {
                    return value
                }

                if (typeof value === 'number') {
                    return value > 0
                }

                const normalized = String(value || '').trim().toLowerCase()

                return ['1', 'true', 'yes', 'on', 'active', 'enabled'].includes(normalized)
            }

            const isListStatusColumn = (column: string): boolean => {
                const key = String(column || '').trim().toLowerCase()

                if (key === '') {
                    return false
                }

                if (key === 'status' || key.endsWith('_status')) {
                    return true
                }

                return ['affiliate_status', 'payment_status', 'commission_status'].includes(key)
            }

            const isListBooleanColumn = (row: JsonObject, column: string): boolean => {
                const key = String(column || '').trim().toLowerCase()

                if (key === '') {
                    return false
                }

                if (typeof row[column] === 'boolean') {
                    return true
                }

                if (
                    key.startsWith('is_')
                    || key.startsWith('has_')
                    || key.startsWith('can_')
                    || ['display_at_checkout', 'apply_via_url', 'is_default', 'is_enabled', 'super_user'].includes(key)
                ) {
                    return true
                }

                return false
            }

            const isListCurrencyColumn = (column: string): boolean => {
                const key = String(column || '').trim().toLowerCase()

                return currencyListColumns.has(key)
            }

            const isListNumericColumn = (column: string): boolean => {
                const key = String(column || '').trim().toLowerCase()

                if (numericListColumns.has(key)) {
                    return true
                }

                return key.endsWith('_count') || key.endsWith('_total')
            }

            const resolveListSortValue = (row: JsonObject, column: string): unknown => {
                const rawValue = row[column]

                if (rawValue === null || rawValue === undefined || rawValue === '') {
                    return ''
                }

                if (typeof rawValue === 'number') {
                    return Number.isFinite(rawValue) ? rawValue : 0
                }

                if (typeof rawValue === 'boolean') {
                    return rawValue ? 1 : 0
                }

                if (isDateListColumn(column)) {
                    return toDate(rawValue)?.getTime() || 0
                }

                if (Array.isArray(rawValue) || typeof rawValue === 'object') {
                    return formatListCellValue(row, column).toLowerCase()
                }

                const rawText = String(rawValue || '').trim()

                if (/^-?\d+(\.\d+)?$/.test(rawText)) {
                    return Number(rawText)
                }

                const parsedDate = toDate(rawText)
                if (parsedDate) {
                    return parsedDate.getTime()
                }

                return rawText.toLowerCase()
            }

            const searchedListRows = computed(() => {
                const fields = resolvedListColumns.value
                if (fields.length === 0) {
                    return listRows.value
                }

                return applySmartSearch(
                    listRows.value as Record<string, unknown>[],
                    listSmartQuery.value,
                    fields
                ) as JsonObject[]
            })

            const filteredListRows = computed(() => {
                const sortBy = String(listSortBy.value || '').trim()
                if (sortBy === '') {
                    return searchedListRows.value
                }

                return sortRowsBy(
                    searchedListRows.value as Record<string, unknown>[],
                    sortBy,
                    listSortDirection.value,
                    (item, key) => resolveListSortValue(item as JsonObject, key)
                ) as JsonObject[]
            })

            const listSortIndicator = (column: string): string => {
                const key = String(column || '').trim()
                if (key === '') {
                    return ''
                }

                if (listSortBy.value !== key) {
                    return '↕'
                }

                return listSortDirection.value === 'asc' ? '↑' : '↓'
            }

            const onSortListColumn = (column: string): void => {
                const key = String(column || '').trim()
                if (key === '') {
                    return
                }

                if (listSortBy.value === key) {
                    listSortDirection.value = listSortDirection.value === 'asc' ? 'desc' : 'asc'

                    return
                }

                listSortBy.value = key
                listSortDirection.value = 'asc'
            }

            const toggleListColumn = (column: string): void => {
                const key = String(column || '').trim()

                if (key === '') {
                    return
                }

                if (listHiddenColumns.value.includes(key)) {
                    listHiddenColumns.value = listHiddenColumns.value.filter((item) => item !== key)

                    return
                }

                if (visibleListColumns.value.length <= 1 && !listHiddenColumns.value.includes(key)) {
                    return
                }

                listHiddenColumns.value = [...listHiddenColumns.value, key]
            }

            const moveListColumn = (column: string, direction: 'up' | 'down'): void => {
                const key = String(column || '').trim()
                const currentOrder = [...listColumnOrder.value]
                const index = currentOrder.indexOf(key)

                if (index < 0) {
                    return
                }

                const targetIndex = direction === 'up' ? index - 1 : index + 1

                if (targetIndex < 0 || targetIndex >= currentOrder.length) {
                    return
                }

                const [moved] = currentOrder.splice(index, 1)
                currentOrder.splice(targetIndex, 0, moved)
                listColumnOrder.value = currentOrder
            }

            const resetListColumns = (): void => {
                listColumnOrder.value = listColumnDefinitions.value.map((column) => column.key)
                listHiddenColumns.value = listColumnDefinitions.value
                    .filter((column) => column.visibleByDefault === false)
                    .map((column) => column.key)
                listSortBy.value = listColumnOrder.value[0] || ''
            }

            const resolveListRowKey = (row: JsonObject, index: number): string => {
                const numericId = toNumber(row.id, 0)
                if (numericId > 0) {
                    return `id:${numericId}`
                }

                const permissionFlag = String(row.flag || row.id || '').trim()
                if (permissionFlag !== '') {
                    return `flag:${permissionFlag}`
                }

                const fallback = String(row.id || row.uuid || row.code || row.slug || row.reference || '').trim()
                if (fallback !== '') {
                    return `key:${fallback}`
                }

                return `idx:${index}`
            }

            const rowDetailLoading = ref(false)
            const rowDetailTitle = ref('')
            const rowDetailPayload = ref<JsonObject | null>(null)
            const rowDetailError = ref('')

            const resolveRowId = (row: JsonObject): number => {
                return toNumber(row.id, 0)
            }

            const resolvePermissionFlag = (row: JsonObject): string => {
                return String(row.flag || row.id || '').trim()
            }

            const resolveRowLabel = (row: JsonObject): string => {
                const title = String(row.title || row.name || row.label || row.code || '').trim()

                if (title !== '') {
                    return title
                }

                if (currentTab.value === 'permissions') {
                    const flag = resolvePermissionFlag(row)

                    if (flag !== '') {
                        return flag
                    }
                }

                const id = resolveRowId(row)

                return id > 0 ? `#${id}` : 'record'
            }

            const resolveRowEditUrl = (row: JsonObject): string => {
                return String(row.edit_url || '').trim()
            }

            const resolveLogResourceTarget = (row: JsonObject): { resource: string; id: number } | null => {
                const entity = String(row.entity || '').trim().toLowerCase()
                const context = row.context && typeof row.context === 'object' ? (row.context as JsonObject) : {}
                const readContextId = (...keys: string[]): number => {
                    for (const key of keys) {
                        const value = toNumber(context[key], 0)

                        if (value > 0) {
                            return value
                        }
                    }

                    return 0
                }

                if (entity === 'order_log') {
                    const id = readContextId('log_id', 'id')

                    return id > 0 ? { resource: 'order-logs', id } : null
                }

                if (entity === 'payment_log') {
                    const id = readContextId('log_id', 'id')

                    return id > 0 ? { resource: 'payment-logs', id } : null
                }

                if (entity === 'customer_activity') {
                    const id = readContextId('log_id', 'id')

                    return id > 0 ? { resource: 'customer-activity-logs', id } : null
                }

                if (entity === 'product_activity') {
                    const id = readContextId('log_id', 'id')

                    return id > 0 ? { resource: 'product-activity-logs', id } : null
                }

                if (entity === 'category_activity') {
                    const id = readContextId('log_id', 'id')

                    return id > 0 ? { resource: 'category-activity-logs', id } : null
                }

                if (entity === 'product_category_activity') {
                    const id = readContextId('log_id', 'id')

                    return id > 0 ? { resource: 'product-category-activity-logs', id } : null
                }

                if (entity === 'commission') {
                    const id = readContextId('commission_id', 'id')

                    return id > 0 ? { resource: 'affiliate-commissions', id } : null
                }

                if (entity === 'payout') {
                    const id = readContextId('payout_id', 'id')

                    return id > 0 ? { resource: 'affiliate-payouts', id } : null
                }

                if (entity === 'link') {
                    const id = readContextId('link_id', 'id')

                    return id > 0 ? { resource: 'affiliate-links', id } : null
                }

                return null
            }

            const resolveViewEndpoint = (row: JsonObject, tab: string = currentTab.value): string => {
                if (tab === 'customers') {
                    const id = resolveRowId(row)

                    return id > 0 ? `/admin-hub/customers/${id}` : ''
                }

                if (tab === 'roles') {
                    const id = resolveRowId(row)

                    return id > 0 ? `/admin-hub/roles/${id}` : ''
                }

                if (tab === 'permissions') {
                    const flag = resolvePermissionFlag(row)

                    return flag !== '' ? `/admin-hub/permissions/${encodeURIComponent(flag)}` : ''
                }

                if (tab === 'discounts') {
                    const id = resolveRowId(row)

                    return id > 0 ? `/admin-hub/resources/discounts/${id}` : ''
                }

                if (tab === 'logs') {
                    const target = resolveLogResourceTarget(row)

                    return target ? `/admin-hub/resources/${target.resource}/${target.id}` : ''
                }

                return ''
            }

            const resolveDeleteEndpoint = (row: JsonObject, tab: string = currentTab.value): string => {
                if (tab === 'customers') {
                    const id = resolveRowId(row)

                    return id > 0 ? `/admin-hub/customers/${id}` : ''
                }

                if (tab === 'roles') {
                    const id = resolveRowId(row)

                    return id > 0 ? `/admin-hub/roles/${id}` : ''
                }

                if (tab === 'permissions') {
                    const flag = resolvePermissionFlag(row)

                    return flag !== '' ? `/admin-hub/permissions/${encodeURIComponent(flag)}` : ''
                }

                if (tab === 'discounts') {
                    const id = resolveRowId(row)

                    return id > 0 ? `/admin-hub/resources/discounts/${id}` : ''
                }

                if (tab === 'logs') {
                    const target = resolveLogResourceTarget(row)

                    return target ? `/admin-hub/resources/${target.resource}/${target.id}` : ''
                }

                return ''
            }

            const canViewListRow = (row: JsonObject, tab: string = currentTab.value): boolean => {
                if (resolveRowEditUrl(row) !== '') {
                    return true
                }

                return resolveViewEndpoint(row, tab) !== ''
            }

            const canEditListRow = (row: JsonObject, tab: string = currentTab.value): boolean => {
                if (tab === 'permissions') {
                    return resolvePermissionFlag(row) !== ''
                }

                if (tab === 'logs') {
                    return resolveViewEndpoint(row, tab) !== ''
                }

                if (resolveRowEditUrl(row) !== '') {
                    return true
                }

                return resolveViewEndpoint(row, tab) !== ''
            }

            const canDeleteListRow = (row: JsonObject, tab: string = currentTab.value): boolean => {
                return resolveDeleteEndpoint(row, tab) !== ''
            }

            const formatListCellValue = (row: JsonObject, column: string): string => {
                const value = row[column]

                if (value === null || value === undefined || value === '') {
                    return '-'
                }

                if (typeof value === 'boolean') {
                    return value ? 'true' : 'false'
                }

                if (Array.isArray(value)) {
                    try {
                        return JSON.stringify(value)
                    } catch (_error) {
                        return String(value)
                    }
                }

                if (typeof value === 'object') {
                    try {
                        return JSON.stringify(value)
                    } catch (_error) {
                        return String(value)
                    }
                }

                return String(value)
            }

            const viewListRow = async (row: JsonObject, tab: string = currentTab.value): Promise<void> => {
                rowDetailError.value = ''
                rowDetailPayload.value = null

                const endpoint = resolveViewEndpoint(row, tab)
                const editUrl = resolveRowEditUrl(row)

                if (endpoint === '' && editUrl !== '') {
                    window.location.href = editUrl

                    return
                }

                if (endpoint === '') {
                    pageError.value = `Không có endpoint View cho ${listTitleMap[tab] || tab}.`

                    return
                }

                rowDetailLoading.value = true
                rowDetailTitle.value = `View ${listTitleMap[tab] || tab}: ${resolveRowLabel(row)}`
                pageError.value = ''

                try {
                    const response = await api.get<JsonObject>(endpoint, true)
                    rowDetailPayload.value = response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                } catch (error) {
                    const message = normalizeErrorMessage(error)
                    rowDetailError.value = message
                    pageError.value = message
                } finally {
                    rowDetailLoading.value = false
                }
            }

            const editListRow = async (row: JsonObject, tab: string = currentTab.value): Promise<void> => {
                const editUrl = resolveRowEditUrl(row)

                if (editUrl !== '') {
                    window.location.href = editUrl

                    return
                }

                if (tab === 'permissions') {
                    const flag = resolvePermissionFlag(row)

                    if (flag === '') {
                        pageError.value = 'Không xác định được permission flag để cập nhật.'

                        return
                    }

                    const currentRoles = Array.isArray(row.role_ids)
                        ? (row.role_ids as unknown[])
                              .map((value) => toNumber(value, 0))
                              .filter((value) => value > 0)
                        : []
                    const defaultValue = currentRoles.join(',')
                    const input = window.prompt(
                        `Nhập role IDs (cách nhau bằng dấu phẩy) cho permission "${flag}". Để trống để revoke khỏi tất cả roles.`,
                        defaultValue
                    )

                    if (input === null) {
                        return
                    }

                    const roleIds = String(input)
                        .split(',')
                        .map((value) => toNumber(value.trim(), 0))
                        .filter((value, index, array) => value > 0 && array.indexOf(value) === index)

                    loading.value = true
                    pageError.value = ''
                    pageMessage.value = ''

                    try {
                        await api.put(`/admin-hub/permissions/${encodeURIComponent(flag)}`, { role_ids: roleIds }, true)
                        pageMessage.value = `Đã cập nhật permission "${flag}".`
                        await fetchCurrentTab()
                    } catch (error) {
                        pageError.value = normalizeErrorMessage(error)
                    } finally {
                        loading.value = false
                    }

                    return
                }

                if (tab === 'logs') {
                    await viewListRow(row, tab)
                    pageMessage.value = 'Logs là dữ liệu audit, chế độ Edit chuyển sang View chi tiết.'

                    return
                }

                const endpoint = resolveViewEndpoint(row, tab)

                if (endpoint !== '') {
                    await viewListRow(row, tab)
                    pageMessage.value = 'Không có form edit riêng, đã mở View chi tiết.'

                    return
                }

                pageError.value = `Không có action Edit cho ${listTitleMap[tab] || tab}.`
            }

            const deleteListRow = async (row: JsonObject, tab: string = currentTab.value): Promise<void> => {
                const endpoint = resolveDeleteEndpoint(row, tab)

                if (endpoint === '') {
                    pageError.value = `Không có action Delete cho ${listTitleMap[tab] || tab}.`

                    return
                }

                const label = resolveRowLabel(row)
                const confirmed = window.confirm(`Xóa ${listTitleMap[tab] || tab} ${label}?`)

                if (!confirmed) {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.delete(endpoint, true)
                    pageMessage.value = `Đã xóa ${listTitleMap[tab] || tab} ${label}.`
                    await fetchCurrentTab()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const loadOverview = async (): Promise<void> => {
                const [overviewResponse, recentResponse] = await Promise.all([
                    api.get<JsonObject>('/admin-hub/overview', true),
                    api.get<JsonObject>('/admin-hub/recent-activity?limit=20&page=1', true),
                ])

                const overview = overviewResponse.data || {}
                overviewStats.value = (overview.stats || {}) as JsonObject
                overviewReports.value = (overview.reports || {}) as JsonObject

                const recentPayload = toPaginatedPayload<JsonObject>(recentResponse.data || {})
                recentActivity.value = recentPayload.items
            }

            const applyUserFilterOptions = (payload: unknown): void => {
                const data = payload && typeof payload === 'object' ? (payload as JsonObject) : {}
                const rawRoles = Array.isArray(data.roles) ? (data.roles as unknown[]) : []

                userRoleOptions.value = rawRoles
                    .map((item) => {
                        const row = item && typeof item === 'object' ? (item as JsonObject) : {}
                        const value = toNumber(row.value, 0)

                        if (value <= 0) {
                            return null
                        }

                        const label = String(row.label || '').trim() || `Role #${value}`

                        return { value, label }
                    })
                    .filter((item): item is { value: number; label: string } => Boolean(item))

                if (
                    String(userFilters.role_id || '').trim() !== '' &&
                    !userRoleOptions.value.some((option) => String(option.value) === String(userFilters.role_id))
                ) {
                    userFilters.role_id = ''
                }
            }

            const resolveListEndpoint = (): string => {
                if (currentTab.value === 'users') {
                    const query = buildQuery({
                        search: filters.search,
                        status: userFilters.status,
                        role_id: userFilters.role_id,
                        page: filters.page,
                        per_page: filters.per_page,
                    })

                    return `/admin-hub/users${query}`
                }

                const query = buildQuery({
                    search: filters.search,
                    page: filters.page,
                    per_page: filters.per_page,
                })

                if (currentTab.value === 'customers') {
                    return `/admin-hub/customers${query}`
                }

                if (currentTab.value === 'roles') {
                    return `/admin-hub/roles${query}`
                }

                if (currentTab.value === 'permissions') {
                    return `/admin-hub/permissions${query}`
                }

                if (currentTab.value === 'discounts') {
                    return `/admin-hub/resources/discounts${query}`
                }

                return `/admin-hub/logs${query}`
            }

            const loadListTab = async (): Promise<void> => {
                const endpoint = resolveListEndpoint()
                const response = await api.get<JsonObject>(endpoint, true)
                const responseData = response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                const payload = toPaginatedPayload<JsonObject>(responseData)

                listRows.value = payload.items
                pagination.page = payload.page
                pagination.per_page = payload.per_page
                pagination.total = payload.total
                pagination.last_page = payload.last_page

                if (currentTab.value === 'users') {
                    applyUserFilterOptions(responseData.filters)

                    const rowIds = new Set(
                        payload.items
                            .map((item) => toNumber((item as JsonObject).id, 0))
                            .filter((id) => id > 0)
                    )

                    selectedUserIds.value = selectedUserIds.value.filter((id) => rowIds.has(id))

                    if (userBulkAction.value !== 'assign_role' && userBulkAction.value !== 'toggle_super') {
                        userBulkValue.value = ''
                    }
                }
            }

            const fetchCurrentTab = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    if (currentTab.value === 'overview') {
                        await loadOverview()
                        listRows.value = []
                        pagination.page = 1
                        pagination.per_page = filters.per_page
                        pagination.total = 0
                        pagination.last_page = 1
                    } else {
                        await loadListTab()
                    }
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const switchTab = async (tab: string): Promise<void> => {
                if (!availableTabs.includes(tab)) {
                    return
                }

                currentTab.value = tab
                filters.page = 1
                rowDetailPayload.value = null
                rowDetailError.value = ''
                rowDetailTitle.value = ''
                listShowAdvancedFilters.value = false
                listShowColumnManager.value = false

                if (tab === 'overview') {
                    listSmartQuery.value = ''
                }

                if (tab !== 'users') {
                    selectedUserIds.value = []
                    userBulkAction.value = ''
                    userBulkValue.value = ''
                }

                await fetchCurrentTab()
            }

            const applyFilters = async (): Promise<void> => {
                filters.page = 1
                await fetchCurrentTab()
            }

            const resetFilters = async (): Promise<void> => {
                filters.search = ''
                filters.page = 1
                filters.per_page = 20
                listSmartQuery.value = ''
                listSortDirection.value = 'desc'
                userFilters.status = ''
                userFilters.role_id = ''
                selectedUserIds.value = []
                userBulkAction.value = ''
                userBulkValue.value = ''
                resetListColumns()
                await fetchCurrentTab()
            }

            const goPage = async (page: number): Promise<void> => {
                const nextPage = Math.max(1, Math.min(page, pagination.last_page || 1))
                if (nextPage === filters.page) {
                    return
                }

                filters.page = nextPage
                await fetchCurrentTab()
            }

            const userStatusBadgeClass = (status: unknown): string => {
                if (normalizeUserStatus(status) === 'activated') {
                    return 'mer-status-badge is-success'
                }

                return 'mer-status-badge is-danger'
            }

            const userStatusLabel = (status: unknown): string => {
                return normalizeUserStatus(status) === 'activated' ? 'Activated' : 'Deactivated'
            }

            const userDisplayName = (user: AdminHubUserItem): string => {
                const name = String(user.name || '').trim()

                if (name !== '') {
                    return name
                }

                const fallback = `${String(user.first_name || '').trim()} ${String(user.last_name || '').trim()}`.trim()

                if (fallback !== '') {
                    return fallback
                }

                return String(user.username || user.email || `#${user.id}`).trim()
            }

            const userRoleLabel = (user: AdminHubUserItem): string => {
                const label = String(user.role_name || '').trim()

                if (label !== '') {
                    return label
                }

                const roleId = toNumber(user.role_id, 0)

                return roleId > 0 ? `Role #${roleId}` : 'No role'
            }

            const userStatusToggleLabel = (user: AdminHubUserItem): string => {
                return normalizeUserStatus(user.status) === 'activated' ? 'Deactivate' : 'Activate'
            }

            const clearUserSelection = (): void => {
                selectedUserIds.value = []
                userBulkAction.value = ''
                userBulkValue.value = ''
            }

            const isUserSelected = (id: number): boolean => {
                return selectedUserIds.value.includes(id)
            }

            const toggleAllUsersSelection = (event: Event): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)

                if (!checked) {
                    selectedUserIds.value = []

                    return
                }

                selectedUserIds.value = users.value.map((user) => user.id)
            }

            const toggleUserSelection = (id: number, event: Event): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                const nextIds = new Set(selectedUserIds.value)

                if (checked) {
                    nextIds.add(id)
                } else {
                    nextIds.delete(id)
                }

                selectedUserIds.value = [...nextIds]
            }

            const canViewUser = (user: AdminHubUserItem): boolean => {
                return toNumber(user.id, 0) > 0
            }

            const canEditUser = (user: AdminHubUserItem): boolean => {
                return String(user.edit_url || '').trim() !== '' || toNumber(user.id, 0) > 0
            }

            const canDeleteUser = (user: AdminHubUserItem): boolean => {
                return toNumber(user.id, 0) > 0
            }

            const viewUser = async (user: AdminHubUserItem): Promise<void> => {
                const userId = toNumber(user.id, 0)

                if (userId <= 0) {
                    pageError.value = 'Không xác định được user id để xem chi tiết.'

                    return
                }

                rowDetailLoading.value = true
                rowDetailError.value = ''
                rowDetailPayload.value = null
                rowDetailTitle.value = `View Admin user: ${userDisplayName(user)}`
                pageError.value = ''

                try {
                    const response = await api.get<JsonObject>(`/admin-hub/users/${userId}`, true)
                    rowDetailPayload.value = response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                } catch (error) {
                    const message = normalizeErrorMessage(error)
                    rowDetailError.value = message
                    pageError.value = message
                } finally {
                    rowDetailLoading.value = false
                }
            }

            const editUser = async (user: AdminHubUserItem): Promise<void> => {
                const editUrl = String(user.edit_url || '').trim()

                if (editUrl !== '') {
                    window.location.href = editUrl

                    return
                }

                await viewUser(user)
                pageMessage.value = 'Không tìm thấy form edit riêng, đã mở thông tin chi tiết user.'
            }

            const toggleUserStatus = async (user: AdminHubUserItem): Promise<void> => {
                const userId = toNumber(user.id, 0)

                if (userId <= 0) {
                    pageError.value = 'Không xác định được user id.'

                    return
                }

                const nextStatus = normalizeUserStatus(user.status) === 'activated' ? 'deactivated' : 'activated'

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.put(`/admin-hub/users/${userId}`, { status: nextStatus }, true)
                    pageMessage.value = `Đã cập nhật trạng thái user #${userId} -> ${nextStatus}.`
                    await fetchCurrentTab()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const deleteUser = async (user: AdminHubUserItem): Promise<void> => {
                const userId = toNumber(user.id, 0)

                if (userId <= 0) {
                    pageError.value = 'Không xác định được user id.'

                    return
                }

                const confirmed = window.confirm(`Xóa admin user #${userId} (${userDisplayName(user)})?`)

                if (!confirmed) {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.delete(`/admin-hub/users/${userId}`, true)
                    pageMessage.value = `Đã xóa admin user #${userId}.`
                    await fetchCurrentTab()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const executeUserBulkAction = async (): Promise<void> => {
                const action = String(userBulkAction.value || '').trim()
                const ids = selectedUserIds.value.filter((id) => id > 0)

                if (action === '') {
                    pageError.value = 'Vui lòng chọn bulk action.'

                    return
                }

                if (ids.length === 0) {
                    pageError.value = 'Vui lòng chọn ít nhất một user.'

                    return
                }

                const payload: JsonObject = {
                    ids,
                    action,
                }

                if (action === 'assign_role') {
                    const roleId = toNumber(userBulkValue.value, 0)

                    if (roleId <= 0) {
                        pageError.value = 'Vui lòng chọn role để gán.'

                        return
                    }

                    payload.role_id = roleId
                }

                if (action === 'toggle_super') {
                    const normalized = String(userBulkValue.value || '').trim()

                    if (normalized !== '1' && normalized !== '0') {
                        pageError.value = 'Vui lòng chọn trạng thái Super user.'

                        return
                    }

                    payload.super_user = normalized === '1'
                }

                const confirmed = window.confirm(`Thực thi ${action} cho ${ids.length} user đã chọn?`)

                if (!confirmed) {
                    return
                }

                userBulkLoading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.post('/admin-hub/users/bulk', payload, true)
                    pageMessage.value = `Đã hoàn tất ${action} cho ${ids.length} user.`
                    clearUserSelection()
                    await fetchCurrentTab()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    userBulkLoading.value = false
                }
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchCurrentTab()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        return
                    }

                    await fetchCurrentTab()
                }
            )

            return {
                ...session,
                loading,
                userBulkLoading,
                pageError,
                pageMessage,
                currentTab,
                availableTabs,
                filters,
                userFilters,
                listSmartQuery,
                listSortBy,
                listSortDirection,
                listShowAdvancedFilters,
                listShowColumnManager,
                quickLinks,
                overviewStats,
                overviewReports,
                recentActivity,
                listRows,
                users,
                filteredListRows,
                listColumnDefinitions,
                visibleListColumns,
                listColumnOrder,
                listHiddenColumns,
                selectedUserIds,
                userBulkAction,
                userBulkValue,
                userRoleOptions,
                resolvedUserRoleOptions,
                allUsersSelected,
                selectedUsersCount,
                userActiveCount,
                userSuperCount,
                pagination,
                statsCards,
                resolvedListColumns,
                listTitleMap,
                currentTabCreateUrl,
                currentTabCreateLabel,
                rowDetailLoading,
                rowDetailTitle,
                rowDetailPayload,
                rowDetailError,
                fetchCurrentTab,
                switchTab,
                applyFilters,
                resetFilters,
                goPage,
                userStatusBadgeClass,
                userStatusLabel,
                userDisplayName,
                userRoleLabel,
                userStatusToggleLabel,
                clearUserSelection,
                isUserSelected,
                toggleAllUsersSelection,
                toggleUserSelection,
                canViewUser,
                canEditUser,
                canDeleteUser,
                viewUser,
                editUser,
                toggleUserStatus,
                deleteUser,
                executeUserBulkAction,
                canViewListRow,
                canEditListRow,
                canDeleteListRow,
                formatListCellValue,
                isDateListColumn,
                isListStatusColumn,
                isListBooleanColumn,
                isListCurrencyColumn,
                isListNumericColumn,
                normalizeListBooleanValue,
                listSortIndicator,
                onSortListColumn,
                toggleListColumn,
                moveListColumn,
                resetListColumns,
                resolveListRowKey,
                viewListRow,
                editListRow,
                deleteListRow,
                formatDateOnly,
                formatDateTime,
                formatInteger,
                formatCurrencyVnd,
                statusBadgeClass,
                limitText,
                timelineTypeBadgeClass,
                timelineActionBadgeClass,
                coreUsersIndexUrl: String(config.coreUsersIndexUrl || '').trim(),
                coreUsersCreateUrl: String(config.coreUsersCreateUrl || '').trim(),
            }
        },
        template: `
            <div class="row g-3 mer-vue-shell">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Super Admin Workspace</h4>
                                    <p class="text-muted mb-0">Toàn bộ màn này chạy Vue + TypeScript và gọi API <code>/api/v1/mer/admin-hub/*</code>.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5"><input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại super admin" /></div>
                                <div class="col-md-4"><input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" /></div>
                                <div class="col-md-3"><button class="btn btn-primary w-100" :disabled="authLoading" @click="login">{{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Super Admin API' }}</button></div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <div class="mer-vue-hero">
                            <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                                <div>
                                    <div class="mer-vue-kicker"><i class="ti ti-shield-lock"></i> Super Admin Hub</div>
                                    <h2 class="mer-vue-title">MER Access & Security Hub</h2>
                                    <p class="mer-vue-subtitle">Dashboard hợp nhất cho users, roles, permissions, customers và audit logs.</p>
                                </div>
                                <div class="d-flex gap-2 flex-wrap">
                                    <a v-for="item in quickLinks" :key="'quick-link-' + item.label" class="btn btn-outline-secondary btn-sm" :href="item.url">{{ item.label }}</a>
                                    <button class="btn btn-outline-primary btn-sm" :disabled="loading || userBulkLoading" @click="fetchCurrentTab">{{ loading ? 'Đang tải...' : 'Refresh' }}</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12">
                        <div class="mer-vue-tabs">
                            <button class="mer-vue-tab-btn" :class="{ active: currentTab === 'overview' }" @click="switchTab('overview')">Overview</button>
                            <button class="mer-vue-tab-btn" :class="{ active: currentTab === 'users' }" @click="switchTab('users')">Users</button>
                            <button class="mer-vue-tab-btn" :class="{ active: currentTab === 'customers' }" @click="switchTab('customers')">Customers</button>
                            <button class="mer-vue-tab-btn" :class="{ active: currentTab === 'roles' }" @click="switchTab('roles')">Roles</button>
                            <button class="mer-vue-tab-btn" :class="{ active: currentTab === 'permissions' }" @click="switchTab('permissions')">Permissions</button>
                            <button class="mer-vue-tab-btn" :class="{ active: currentTab === 'logs' }" @click="switchTab('logs')">Logs</button>
                            <button class="mer-vue-tab-btn" :class="{ active: currentTab === 'discounts' }" @click="switchTab('discounts')">Discounts</button>
                        </div>
                    </div>

                    <template v-if="currentTab === 'overview'">
                        <div class="col-12 col-md-6 col-xl-3" v-for="card in statsCards" :key="card.label">
                            <div class="mer-vue-stat" :class="'is-' + card.tone">
                                <div class="mer-vue-stat-label">{{ card.label }}</div>
                                <div class="mer-vue-stat-value">{{ card.value }}</div>
                                <div class="mer-vue-stat-note">{{ card.note }}</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Recent Activity</h6></div>
                                <div class="card-body p-0">
                                    <div class="table-responsive">
                                        <table class="table table-sm table-hover align-middle mb-0 mer-vue-table">
                                            <thead>
                                                <tr>
                                                    <th>Type</th>
                                                    <th>Action</th>
                                                    <th>Order</th>
                                                    <th>Time</th>
                                                    <th class="text-end">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr v-for="(row, index) in recentActivity" :key="'activity-' + index">
                                                    <td>
                                                        <span :class="timelineTypeBadgeClass(row.source || row.type)">
                                                            {{ row.source || row.type || '-' }}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <div class="fw-semibold">
                                                            <span :class="timelineActionBadgeClass(row.action || row.type)">
                                                                {{ row.action || row.title || '-' }}
                                                            </span>
                                                        </div>
                                                        <div class="small text-muted text-wrap">{{ row.message || '-' }}</div>
                                                    </td>
                                                    <td>{{ row.reference || row.order_code || row.order_id || '-' }}</td>
                                                    <td>{{ formatDateTime(row.created_at || row.timestamp || row.createdAt) }}</td>
                                                    <td class="text-end">
                                                        <div class="mer-vue-action-list justify-content-end">
                                                            <button class="btn btn-outline-secondary btn-sm" :disabled="loading || !canViewListRow(row, 'logs')" @click="viewListRow(row, 'logs')">View</button>
                                                            <button class="btn btn-outline-primary btn-sm" :disabled="loading || !canEditListRow(row, 'logs')" @click="editListRow(row, 'logs')">Edit</button>
                                                            <button class="btn btn-outline-danger btn-sm" :disabled="loading || !canDeleteListRow(row, 'logs')" @click="deleteListRow(row, 'logs')">Delete</button>
                                                        </div>
                                                    </td>
                                                </tr>
                                                <tr v-if="recentActivity.length === 0"><td colspan="5" class="mer-vue-empty">No data to display</td></tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template v-else>
                        <template v-if="currentTab === 'users'">
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="mer-vue-stat is-primary">
                                    <div class="mer-vue-stat-label">Users total</div>
                                    <div class="mer-vue-stat-value">{{ formatInteger(pagination.total) }}</div>
                                    <div class="mer-vue-stat-note">Current page: {{ formatInteger(users.length) }}</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="mer-vue-stat is-success">
                                    <div class="mer-vue-stat-label">Activated</div>
                                    <div class="mer-vue-stat-value">{{ formatInteger(userActiveCount) }}</div>
                                    <div class="mer-vue-stat-note">On current page</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="mer-vue-stat is-info">
                                    <div class="mer-vue-stat-label">Super users</div>
                                    <div class="mer-vue-stat-value">{{ formatInteger(userSuperCount) }}</div>
                                    <div class="mer-vue-stat-note">On current page</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="mer-vue-stat is-warning">
                                    <div class="mer-vue-stat-label">Selected rows</div>
                                    <div class="mer-vue-stat-value">{{ formatInteger(selectedUsersCount) }}</div>
                                    <div class="mer-vue-stat-note">Ready for bulk actions</div>
                                </div>
                            </div>

                            <div class="col-12">
                                <div class="mer-vue-filter-block">
                                    <h6 class="mer-vue-filter-title mb-2">User filters</h6>
                                    <div class="row g-2 align-items-end">
                                        <div class="col-lg-4">
                                            <label class="form-label mb-1">Search</label>
                                            <input v-model="filters.search" class="form-control" placeholder="Email, username, name, phone..." />
                                        </div>
                                        <div class="col-lg-2">
                                            <label class="form-label mb-1">Status</label>
                                            <select v-model="userFilters.status" class="form-select">
                                                <option value="">All status</option>
                                                <option value="activated">Activated</option>
                                                <option value="deactivated">Deactivated</option>
                                            </select>
                                        </div>
                                        <div class="col-lg-2">
                                            <label class="form-label mb-1">Role</label>
                                            <select v-model="userFilters.role_id" class="form-select">
                                                <option value="">All role</option>
                                                <option
                                                    v-for="role in resolvedUserRoleOptions"
                                                    :key="'role-filter-' + role.value"
                                                    :value="String(role.value)"
                                                >
                                                    {{ role.label }}
                                                </option>
                                            </select>
                                        </div>
                                        <div class="col-lg-2">
                                            <label class="form-label mb-1">Per page</label>
                                            <select v-model.number="filters.per_page" class="form-select">
                                                <option :value="10">10</option>
                                                <option :value="20">20</option>
                                                <option :value="30">30</option>
                                                <option :value="50">50</option>
                                                <option :value="100">100</option>
                                            </select>
                                        </div>
                                        <div class="col-lg-2 d-flex gap-2">
                                            <button class="btn btn-primary w-100" :disabled="loading || userBulkLoading" @click="applyFilters">Apply</button>
                                            <button class="btn btn-outline-secondary w-100" :disabled="loading || userBulkLoading" @click="resetFilters">Reset</button>
                                        </div>
                                    </div>

                                    <div class="d-flex gap-2 flex-wrap mt-2">
                                        <a v-if="coreUsersIndexUrl !== ''" class="btn btn-outline-secondary btn-sm" :href="coreUsersIndexUrl">Open Core Users</a>
                                        <a v-if="coreUsersCreateUrl !== ''" class="btn btn-outline-primary btn-sm" :href="coreUsersCreateUrl">Create User</a>
                                    </div>
                                </div>
                            </div>

                            <div class="col-12">
                                <div class="mer-vue-filter-block">
                                    <h6 class="mer-vue-filter-title mb-2">Bulk actions</h6>
                                    <div class="row g-2 align-items-end">
                                        <div class="col-lg-3">
                                            <label class="form-label mb-1">Action</label>
                                            <select v-model="userBulkAction" class="form-select">
                                                <option value="">Choose action</option>
                                                <option value="activate">Activate</option>
                                                <option value="deactivate">Deactivate</option>
                                                <option value="delete">Delete</option>
                                                <option value="assign_role">Assign role</option>
                                                <option value="toggle_super">Set super user</option>
                                            </select>
                                        </div>
                                        <div class="col-lg-3" v-if="userBulkAction === 'assign_role'">
                                            <label class="form-label mb-1">Role</label>
                                            <select v-model="userBulkValue" class="form-select">
                                                <option value="">Choose role</option>
                                                <option
                                                    v-for="role in resolvedUserRoleOptions"
                                                    :key="'bulk-role-' + role.value"
                                                    :value="String(role.value)"
                                                >
                                                    {{ role.label }}
                                                </option>
                                            </select>
                                        </div>
                                        <div class="col-lg-3" v-if="userBulkAction === 'toggle_super'">
                                            <label class="form-label mb-1">Super user</label>
                                            <select v-model="userBulkValue" class="form-select">
                                                <option value="">Choose status</option>
                                                <option value="1">Yes</option>
                                                <option value="0">No</option>
                                            </select>
                                        </div>
                                        <div class="col-lg-3 d-flex gap-2">
                                            <button
                                                class="btn btn-primary w-100"
                                                :disabled="loading || userBulkLoading || selectedUsersCount === 0 || userBulkAction === ''"
                                                @click="executeUserBulkAction"
                                            >
                                                {{ userBulkLoading ? 'Processing...' : 'Run bulk' }}
                                            </button>
                                            <button class="btn btn-outline-secondary w-100" :disabled="loading || userBulkLoading || selectedUsersCount === 0" @click="clearUserSelection">
                                                Clear
                                            </button>
                                        </div>
                                        <div class="col-lg-3">
                                            <div class="small text-muted text-lg-end">Selected: {{ formatInteger(selectedUsersCount) }} / {{ formatInteger(users.length) }}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="col-12">
                                <div class="card mer-vue-table-card">
                                    <div class="card-header d-flex justify-content-between align-items-center">
                                        <h6 class="mb-0">Admin users</h6>
                                        <small class="text-muted">Total: {{ formatInteger(pagination.total) }}</small>
                                    </div>
                                    <div class="card-body p-0">
                                        <div class="table-responsive">
                                            <table class="table table-sm mb-0 mer-vue-table">
                                                <thead>
                                                    <tr>
                                                        <th style="width: 40px;">
                                                            <input
                                                                type="checkbox"
                                                                class="form-check-input"
                                                                :checked="allUsersSelected"
                                                                :disabled="users.length === 0"
                                                                @change="toggleAllUsersSelection"
                                                            />
                                                        </th>
                                                        <th>User</th>
                                                        <th>Phone</th>
                                                        <th>Role</th>
                                                        <th>Created</th>
                                                        <th>Last login</th>
                                                        <th>Status</th>
                                                        <th>Super</th>
                                                        <th style="min-width: 210px;">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr v-for="user in users" :key="'admin-user-' + user.id">
                                                        <td>
                                                            <input
                                                                type="checkbox"
                                                                class="form-check-input"
                                                                :checked="isUserSelected(user.id)"
                                                                @change="toggleUserSelection(user.id, $event)"
                                                            />
                                                        </td>
                                                        <td>
                                                            <div class="fw-semibold">{{ userDisplayName(user) }}</div>
                                                            <div class="small text-muted">{{ user.email || '-' }}</div>
                                                            <div class="small text-muted" v-if="user.username">Username: {{ user.username }}</div>
                                                        </td>
                                                        <td>{{ user.phone || '-' }}</td>
                                                        <td><span class="mer-status-badge is-info">{{ userRoleLabel(user) }}</span></td>
                                                        <td>{{ formatDateOnly(user.created_at) }}</td>
                                                        <td>{{ formatDateTime(user.last_login) }}</td>
                                                        <td><span :class="userStatusBadgeClass(user.status)">{{ userStatusLabel(user.status) }}</span></td>
                                                        <td>
                                                            <span :class="user.super_user ? 'mer-status-badge is-warning' : 'mer-status-badge is-muted'">
                                                                {{ user.super_user ? 'Yes' : 'No' }}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <div class="mer-vue-action-list">
                                                                <button class="btn btn-outline-secondary btn-sm" :disabled="loading || userBulkLoading || !canViewUser(user)" @click="viewUser(user)">
                                                                    View
                                                                </button>
                                                                <button class="btn btn-outline-primary btn-sm" :disabled="loading || userBulkLoading || !canEditUser(user)" @click="editUser(user)">
                                                                    Edit
                                                                </button>
                                                                <button class="btn btn-outline-primary btn-sm" :disabled="loading || userBulkLoading" @click="toggleUserStatus(user)">
                                                                    {{ userStatusToggleLabel(user) }}
                                                                </button>
                                                                <button class="btn btn-outline-danger btn-sm" :disabled="loading || userBulkLoading || !canDeleteUser(user)" @click="deleteUser(user)">
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                    <tr v-if="users.length === 0"><td colspan="9" class="mer-vue-empty">No users to display</td></tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                    <div class="card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
                                        <small class="text-muted">Page {{ pagination.page }}/{{ Math.max(1, pagination.last_page) }}</small>
                                        <div class="d-flex gap-2">
                                            <button class="btn btn-outline-secondary btn-sm" :disabled="loading || userBulkLoading || pagination.page <= 1" @click="goPage(pagination.page - 1)">Prev</button>
                                            <button class="btn btn-outline-secondary btn-sm" :disabled="loading || userBulkLoading || pagination.page >= pagination.last_page" @click="goPage(pagination.page + 1)">Next</button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="col-12" v-if="rowDetailLoading || rowDetailPayload !== null || rowDetailError !== ''">
                                <div class="card mer-vue-table-card">
                                    <div class="card-header d-flex justify-content-between align-items-center">
                                        <h6 class="mb-0">{{ rowDetailTitle || 'Detail' }}</h6>
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="rowDetailLoading" @click="rowDetailPayload = null; rowDetailError = ''; rowDetailTitle = ''">
                                            Close
                                        </button>
                                    </div>
                                    <div class="card-body">
                                        <div v-if="rowDetailLoading" class="text-muted small">Đang tải chi tiết...</div>
                                        <div v-else-if="rowDetailError !== ''" class="alert alert-danger mb-0">{{ rowDetailError }}</div>
                                        <pre v-else-if="rowDetailPayload !== null" class="mb-0" style="max-height: 360px; overflow: auto;">{{ JSON.stringify(rowDetailPayload, null, 2) }}</pre>
                                    </div>
                                </div>
                            </div>
                        </template>

                        <template v-else>
                            <div class="col-12">
                                <div class="mer-vue-filter-block">
                                    <h6 class="mer-vue-filter-title mb-2">Filters</h6>
                                    <div class="row g-2">
                                        <div class="col-xl-5 col-md-6">
                                            <input v-model="filters.search" class="form-control" placeholder="Search keyword..." />
                                        </div>
                                        <div class="col-xl-2 col-md-3">
                                            <select v-model.number="filters.per_page" class="form-select">
                                                <option :value="10">10</option>
                                                <option :value="20">20</option>
                                                <option :value="50">50</option>
                                                <option :value="100">100</option>
                                            </select>
                                        </div>
                                        <div class="col-xl-3 col-md-6 d-flex gap-2">
                                            <button class="btn btn-primary w-100" :disabled="loading" @click="applyFilters">{{ loading ? 'Loading...' : 'Apply' }}</button>
                                            <button class="btn btn-outline-secondary w-100" :disabled="loading" @click="resetFilters">Reset</button>
                                        </div>
                                        <div class="col-xl-2 col-md-3 d-flex gap-2">
                                            <button class="btn btn-outline-primary w-100" @click="listShowAdvancedFilters = !listShowAdvancedFilters">
                                                {{ listShowAdvancedFilters ? 'Hide' : 'Advanced' }}
                                            </button>
                                            <button class="btn btn-outline-secondary w-100" @click="listShowColumnManager = !listShowColumnManager">
                                                {{ listShowColumnManager ? 'Hide' : 'Columns' }}
                                            </button>
                                        </div>
                                    </div>

                                    <div class="row g-2 mt-1" v-if="listShowAdvancedFilters">
                                        <div class="col-lg-6">
                                            <input v-model="listSmartQuery" class="form-control" type="text" placeholder="Smart search on current page..." />
                                        </div>
                                        <div class="col-lg-3">
                                            <select v-model="listSortBy" class="form-select">
                                                <option v-for="column in listColumnDefinitions" :key="'list-sort-' + column.key" :value="column.key">
                                                    sort_by: {{ column.key }}
                                                </option>
                                            </select>
                                        </div>
                                        <div class="col-lg-3">
                                            <select v-model="listSortDirection" class="form-select">
                                                <option value="asc">asc</option>
                                                <option value="desc">desc</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="col-12" v-if="listShowColumnManager">
                                <div class="mer-vue-column-manager">
                                    <div class="d-flex justify-content-between align-items-center mb-2">
                                        <h6 class="mb-0">Column manager</h6>
                                        <button class="btn btn-outline-secondary btn-sm" @click="resetListColumns">Reset columns</button>
                                    </div>
                                    <div class="row g-2">
                                        <div class="col-lg-4 col-md-6" v-for="column in listColumnDefinitions" :key="'list-column-manager-' + column.key">
                                            <div class="mer-vue-column-item">
                                                <div class="form-check mb-2">
                                                    <input
                                                        class="form-check-input"
                                                        type="checkbox"
                                                        :id="'list-column-toggle-' + column.key"
                                                        :checked="!listHiddenColumns.includes(column.key)"
                                                        @change="toggleListColumn(column.key)"
                                                    />
                                                    <label class="form-check-label" :for="'list-column-toggle-' + column.key">
                                                        {{ column.label }}
                                                    </label>
                                                </div>
                                                <div class="d-flex gap-2">
                                                    <button class="btn btn-outline-secondary btn-sm w-100" @click="moveListColumn(column.key, 'up')">Move up</button>
                                                    <button class="btn btn-outline-secondary btn-sm w-100" @click="moveListColumn(column.key, 'down')">Move down</button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="col-12">
                                <div class="card mer-vue-table-card">
                                    <div class="card-header d-flex justify-content-between align-items-center">
                                        <h6 class="mb-0">{{ listTitleMap[currentTab] || currentTab }}</h6>
                                        <div class="d-flex align-items-center gap-2">
                                            <a v-if="currentTabCreateUrl !== ''" class="btn btn-primary btn-sm" :href="currentTabCreateUrl">{{ currentTabCreateLabel }}</a>
                                            <small class="text-muted">Total: {{ formatInteger(pagination.total) }} | View: {{ formatInteger(filteredListRows.length) }}</small>
                                        </div>
                                    </div>
                                    <div class="card-body p-0">
                                        <div class="table-responsive">
                                            <table class="table table-sm table-hover align-middle mb-0 mer-vue-table">
                                                <thead>
                                                    <tr>
                                                        <th v-for="column in visibleListColumns" :key="'column-' + column.key">
                                                            <button class="btn btn-link btn-sm p-0 text-decoration-none fw-semibold" type="button" @click="onSortListColumn(column.key)">
                                                                {{ column.label }} <span>{{ listSortIndicator(column.key) }}</span>
                                                            </button>
                                                        </th>
                                                        <th class="text-end" style="min-width: 220px;">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr v-for="(row, index) in filteredListRows" :key="'row-' + resolveListRowKey(row, index)">
                                                        <td v-for="column in visibleListColumns" :key="'cell-' + column.key + '-' + index">
                                                            <template v-if="column.key === 'id'">
                                                                <code>{{ formatListCellValue(row, column.key) }}</code>
                                                            </template>
                                                            <template v-else-if="isListStatusColumn(column.key)">
                                                                <span :class="statusBadgeClass(formatListCellValue(row, column.key))">
                                                                    {{ formatListCellValue(row, column.key) }}
                                                                </span>
                                                            </template>
                                                            <template v-else-if="isListBooleanColumn(row, column.key)">
                                                                <span :class="statusBadgeClass(normalizeListBooleanValue(row[column.key]) ? 'active' : 'inactive')">
                                                                    {{ normalizeListBooleanValue(row[column.key]) ? 'Yes' : 'No' }}
                                                                </span>
                                                            </template>
                                                            <template v-else-if="isListCurrencyColumn(column.key)">
                                                                {{ formatCurrencyVnd(row[column.key]) }}
                                                            </template>
                                                            <template v-else-if="isListNumericColumn(column.key)">
                                                                {{ formatInteger(row[column.key]) }}
                                                            </template>
                                                            <template v-else-if="isDateListColumn(column.key)">
                                                                {{ formatDateTime(row[column.key]) }}
                                                            </template>
                                                            <template v-else>
                                                                <div class="text-wrap">{{ limitText(formatListCellValue(row, column.key), 140) }}</div>
                                                            </template>
                                                        </td>
                                                        <td class="text-end">
                                                            <div class="mer-vue-action-list justify-content-end">
                                                                <button class="btn btn-outline-secondary btn-sm" :disabled="loading || !canViewListRow(row)" @click="viewListRow(row)">View</button>
                                                                <button class="btn btn-outline-primary btn-sm" :disabled="loading || !canEditListRow(row)" @click="editListRow(row)">Edit</button>
                                                                <button class="btn btn-outline-danger btn-sm" :disabled="loading || !canDeleteListRow(row)" @click="deleteListRow(row)">Delete</button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                    <tr v-if="filteredListRows.length === 0">
                                                        <td :colspan="Math.max(visibleListColumns.length + 1, 1)" class="mer-vue-empty">No data to display</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                    <div class="card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
                                        <small class="text-muted">Page {{ pagination.page }}/{{ Math.max(1, pagination.last_page) }}</small>
                                        <div class="d-flex gap-2">
                                            <button class="btn btn-outline-secondary btn-sm" :disabled="loading || pagination.page <= 1" @click="goPage(pagination.page - 1)">Prev</button>
                                            <button class="btn btn-outline-secondary btn-sm" :disabled="loading || pagination.page >= pagination.last_page" @click="goPage(pagination.page + 1)">Next</button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="col-12" v-if="rowDetailLoading || rowDetailPayload !== null || rowDetailError !== ''">
                                <div class="card mer-vue-table-card">
                                    <div class="card-header d-flex justify-content-between align-items-center">
                                        <h6 class="mb-0">{{ rowDetailTitle || 'Detail' }}</h6>
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="rowDetailLoading" @click="rowDetailPayload = null; rowDetailError = ''; rowDetailTitle = ''">
                                            Close
                                        </button>
                                    </div>
                                    <div class="card-body">
                                        <div v-if="rowDetailLoading" class="text-muted small">Đang tải chi tiết...</div>
                                        <div v-else-if="rowDetailError !== ''" class="alert alert-danger mb-0">{{ rowDetailError }}</div>
                                        <pre v-else-if="rowDetailPayload !== null" class="mb-0" style="max-height: 360px; overflow: auto;">{{ JSON.stringify(rowDetailPayload, null, 2) }}</pre>
                                    </div>
                                </div>
                            </div>
                        </template>
                    </template>

                    <div v-if="pageMessage" class="col-12"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>
                    <div v-if="pageError" class="col-12"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
                </template>
            </div>
        `,
    }).mount(root)
}
function mountBlogPostsPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const bulkLoading = ref(false)
            const deletingId = ref<number | null>(null)
            const pageError = ref('')
            const pageMessage = ref('')
            const workspaceTab = ref<'table' | 'overview' | 'selection'>('table')

            const pageTitle = String(config.title || 'Blog Posts').trim() || 'Blog Posts'
            const pageSubtitle =
                String(config.subtitle || '').trim() ||
                'Bảng blog chuyên nghiệp: lọc nâng cao, tìm kiếm thông minh, bulk action, và quản lý cột theo workflow.'
            const pageNote = String(config.note || '').trim() || 'API-first Vue Table'
            const breadcrumbs = parseBreadcrumbs(config.breadcrumbs, [
                { label: 'MER', url: String(config.dashboardUrl || '#') || '#' },
                { label: 'Blog Content' },
                { label: 'Posts' },
            ])

            const filters = reactive({
                search: '',
                category: '',
                status: '',
                featured: '',
                date_from: '',
                date_to: '',
                page: 1,
                per_page: 20,
            })

            const pagination = reactive({
                total: 0,
                page: 1,
                per_page: 20,
                last_page: 1,
            })

            const posts = ref<BlogPostItem[]>([])
            const tableColumns: SmartTableColumn[] = [
                { key: 'id', label: 'ID', sortable: true, width: '90px' },
                { key: 'title', label: 'Title', sortable: true, visibleByDefault: true },
                { key: 'slug', label: 'Slug', sortable: true, visibleByDefault: false },
                { key: 'category', label: 'Category', sortable: true, width: '160px' },
                { key: 'tags', label: 'Tags', sortable: false, visibleByDefault: false },
                { key: 'status', label: 'Status', sortable: true, width: '120px' },
                { key: 'featured', label: 'Featured', sortable: true, width: '120px' },
                { key: 'views', label: 'Views', sortable: true, align: 'end', width: '120px' },
                { key: 'published_at', label: 'Published', sortable: true, width: '150px' },
                { key: 'updated_at', label: 'Updated', sortable: true, width: '150px' },
            ]

            const table = useSmartTable<BlogPostItem>({
                columns: tableColumns,
                rows: posts,
                rowId: (post) => resolvePostDeleteId(post),
                initialSortBy: 'published_at',
                initialSortDirection: 'desc',
                storageKey: 'mer.table.blog-posts',
            })
            const tableView = proxyRefs(table)

            const columnAlignClass = (column: SmartTableColumn): string => {
                if (column.align === 'end') {
                    return 'text-end'
                }

                if (column.align === 'center') {
                    return 'text-center'
                }

                return 'text-start'
            }

            const postSortValue = (post: BlogPostItem, key: string): unknown => {
                if (key === 'id') {
                    return resolvePostDeleteId(post)
                }

                if (key === 'published_at') {
                    return post.publishedAt || post.createdAt || ''
                }

                if (key === 'updated_at') {
                    return post.updatedAt || post.createdAt || ''
                }

                if (key === 'views') {
                    return toNumber(post.views, 0)
                }

                if (key === 'featured') {
                    return post.featured ? 1 : 0
                }

                if (key === 'tags') {
                    return formatPostTags(post)
                }

                return (post as JsonObject)[key]
            }

            const filteredPosts = computed(() => {
                const searched = applySmartSearch(
                    posts.value as unknown as Record<string, unknown>[],
                    table.smartQuery.value,
                    ['id', 'slug', 'title', 'excerpt', 'category', 'status']
                ) as unknown as BlogPostItem[]

                const fromDate = filters.date_from !== '' ? toDate(`${filters.date_from}T00:00:00`) : null
                const toDateValue = filters.date_to !== '' ? toDate(`${filters.date_to}T23:59:59`) : null

                const dateFiltered = searched.filter((post) => {
                    if (!fromDate && !toDateValue) {
                        return true
                    }

                    const postDate = toDate(post.publishedAt || post.createdAt || post.updatedAt)

                    if (!postDate) {
                        return false
                    }

                    if (fromDate && postDate.getTime() < fromDate.getTime()) {
                        return false
                    }

                    if (toDateValue && postDate.getTime() > toDateValue.getTime()) {
                        return false
                    }

                    return true
                })

                return sortRowsBy(
                    dateFiltered as unknown as Record<string, unknown>[],
                    table.sortBy.value,
                    table.sortDirection.value,
                    (row, key) => postSortValue(row as unknown as BlogPostItem, key)
                ) as unknown as BlogPostItem[]
            })

            const selectedPostMap = computed(() => {
                const map = new Map<number, BlogPostItem>()
                posts.value.forEach((post) => {
                    map.set(resolvePostDeleteId(post), post)
                })

                return map
            })

            const selectedPosts = computed(() => {
                return table.selectedIds.value
                    .map((id) => selectedPostMap.value.get(id))
                    .filter((post): post is BlogPostItem => Boolean(post))
            })

            const stats = computed(() => {
                const items = posts.value

                return [
                    {
                        label: 'Total',
                        value: formatInteger(pagination.total),
                        note: `Page ${pagination.page}/${Math.max(1, pagination.last_page)}`,
                        tone: 'primary',
                        icon: 'ti ti-list-details',
                    },
                    {
                        label: 'Published',
                        value: formatInteger(items.filter((post) => post.status === 'published').length),
                        note: `Draft ${formatInteger(items.filter((post) => post.status === 'draft').length)}`,
                        tone: 'success',
                        icon: 'ti ti-badge-check',
                    },
                    {
                        label: 'Featured',
                        value: formatInteger(items.filter((post) => Boolean(post.featured)).length),
                        note: `Filtered ${formatInteger(filteredPosts.value.length)}`,
                        tone: 'info',
                        icon: 'ti ti-sparkles',
                    },
                    {
                        label: 'Selected',
                        value: formatInteger(table.selectedIds.value.length),
                        note: 'Bulk actions ready',
                        tone: 'warning',
                        icon: 'ti ti-checkup-list',
                    },
                ]
            })

            const categoryRows = computed(() => {
                const map = new Map<string, number>()

                filteredPosts.value.forEach((post) => {
                    const key = String(post.category || 'unknown').trim() || 'unknown'
                    map.set(key, (map.get(key) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
            })

            const fetchPosts = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    const query = buildQuery({
                        search: filters.search,
                        category: filters.category,
                        status: filters.status,
                        featured: filters.featured,
                        page: filters.page,
                        per_page: filters.per_page,
                    })

                    const response = await api.get(`/blogs/all${query}`, true)
                    const payload = toPaginatedPayload<BlogPostItem>(response.data)

                    posts.value = payload.items
                    pagination.total = payload.total
                    pagination.page = payload.page
                    pagination.per_page = payload.per_page
                    pagination.last_page = payload.last_page
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const applyFilters = async (): Promise<void> => {
                filters.page = 1
                await fetchPosts()
            }

            const resetFilters = async (): Promise<void> => {
                filters.search = ''
                filters.category = ''
                filters.status = ''
                filters.featured = ''
                filters.date_from = ''
                filters.date_to = ''
                filters.page = 1
                filters.per_page = 20
                table.smartQuery.value = ''
                table.clearSelection()
                table.resetBulkState()

                await fetchPosts()
            }

            const goToPage = async (page: number): Promise<void> => {
                const normalized = Math.max(1, Math.min(page, pagination.last_page || 1))

                if (normalized === pagination.page) {
                    return
                }

                filters.page = normalized
                await fetchPosts()
            }

            const changePerPage = async (): Promise<void> => {
                filters.page = 1
                await fetchPosts()
            }

            const deletePost = async (post: BlogPostItem): Promise<void> => {
                const deleteId = resolvePostDeleteId(post)

                if (!deleteId) {
                    pageError.value = 'Không xác định được ID bài viết để xóa.'

                    return
                }

                const confirmed = window.confirm(`Xóa bài viết ${post.title}?`)

                if (!confirmed) {
                    return
                }

                deletingId.value = deleteId
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.delete(`/blogs/post/${deleteId}`, true)
                    pageMessage.value = `Đã xóa bài viết #${deleteId}.`
                    await fetchPosts()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    deletingId.value = null
                }
            }

            const updatePostStatus = async (post: BlogPostItem, status: string): Promise<void> => {
                const id = resolvePostDeleteId(post)

                if (!id) {
                    pageError.value = 'Không xác định được ID bài viết để cập nhật trạng thái.'

                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.put(`/blogs/post/${id}`, { status }, true)
                    pageMessage.value = `Đã cập nhật trạng thái bài viết #${id} -> ${status}.`
                    await fetchPosts()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const executeBulkAction = async (): Promise<void> => {
                const action = String(table.bulkAction.value || '').trim()
                const ids = [...table.selectedIds.value]

                if (action === '') {
                    pageError.value = 'Vui lòng chọn bulk action.'

                    return
                }

                if (ids.length === 0) {
                    pageError.value = 'Vui lòng chọn ít nhất một dòng.'

                    return
                }

                if (action === 'set_status' && String(table.bulkValue.value || '').trim() === '') {
                    pageError.value = 'Vui lòng chọn trạng thái mới.'

                    return
                }

                const confirmed = window.confirm(`Thực thi ${action} cho ${ids.length} bài viết đã chọn?`)

                if (!confirmed) {
                    return
                }

                bulkLoading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    if (action === 'delete') {
                        for (const id of ids) {
                            await api.delete(`/blogs/post/${id}`, true)
                        }
                    }

                    if (action === 'set_status') {
                        const status = String(table.bulkValue.value || '').trim()

                        for (const id of ids) {
                            await api.put(`/blogs/post/${id}`, { status }, true)
                        }
                    }

                    pageMessage.value = `Đã hoàn tất ${action} cho ${ids.length} bài viết.`
                    table.clearSelection()
                    table.resetBulkState()
                    await fetchPosts()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    bulkLoading.value = false
                }
            }

            const editUrl = (post: BlogPostItem): string => {
                const template = String(config.editUrlTemplate || '').trim()

                if (template !== '') {
                    return template.replace('__ID__', String(post.numeric_id || resolvePostDeleteId(post)))
                }

                return '#'
            }

            const formatPostCategories = (post: BlogPostItem): string => {
                if (!Array.isArray(post.categories) || post.categories.length === 0) {
                    return '-'
                }

                return post.categories.map((item) => item.name).join(', ')
            }

            const formatPostTags = (post: BlogPostItem): string => {
                if (!Array.isArray(post.tags) || post.tags.length === 0) {
                    return '-'
                }

                return post.tags.map((item) => item.name).join(', ')
            }

            const onToggleAllRows = (event: Event): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setAllRowsSelection(checked)
            }

            const onToggleRow = (event: Event, post: BlogPostItem): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setRowSelection(resolvePostDeleteId(post), checked)
            }

            const removeSelected = (id: number): void => {
                table.setRowSelection(id, false)
            }

            const sortIndicator = (column: SmartTableColumn): string => {
                if (!column.sortable) {
                    return ''
                }

                if (table.sortBy.value !== column.key) {
                    return '↕'
                }

                return table.sortDirection.value === 'asc' ? '↑' : '↓'
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchPosts()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        posts.value = []
                        pagination.total = 0

                        return
                    }

                    await fetchPosts()
                }
            )

            return {
                ...session,
                loading,
                bulkLoading,
                deletingId,
                pageError,
                pageMessage,
                workspaceTab,
                pageTitle,
                pageSubtitle,
                pageNote,
                breadcrumbs,
                stats,
                categoryRows,
                filters,
                pagination,
                posts,
                filteredPosts,
                selectedPosts,
                fetchPosts,
                applyFilters,
                resetFilters,
                goToPage,
                changePerPage,
                deletePost,
                updatePostStatus,
                executeBulkAction,
                editUrl,
                formatPostCategories,
                formatPostTags,
                table: tableView,
                tableColumns,
                columnAlignClass,
                onToggleAllRows,
                onToggleRow,
                removeSelected,
                sortIndicator,
                statusBadgeClass,
                createUrl: String(config.createUrl || '#'),
                reportsUrl: String(config.reportsUrl || '#'),
                seedUrl: String(config.seedUrl || '#'),
                formatDateTime,
                formatDateOnly,
                formatInteger,
                limitText,
                resolvePostDeleteId,
            }
        },
        template: `
            <div class="row g-3 mer-vue-shell">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session (Independent)</h4>
                                    <p class="text-muted mb-0">Blog Posts được render bằng Vue + TypeScript và truy vấn API <code>/api/v1/mer/blogs/all</code>.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5">
                                    <input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" />
                                </div>
                                <div class="col-md-4">
                                    <input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" />
                                </div>
                                <div class="col-md-3">
                                    <button class="btn btn-primary w-100" :disabled="authLoading" @click="login">
                                        {{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}
                                    </button>
                                </div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <nav aria-label="breadcrumb" class="mer-vue-breadcrumb" v-if="breadcrumbs.length > 0">
                            <ol class="breadcrumb mb-0">
                                <li
                                    v-for="(crumb, index) in breadcrumbs"
                                    :key="crumb.label + '-' + index"
                                    class="breadcrumb-item"
                                    :class="{ active: index === breadcrumbs.length - 1 }"
                                >
                                    <a v-if="crumb.url && index !== breadcrumbs.length - 1" :href="crumb.url">{{ crumb.label }}</a>
                                    <span v-else>{{ crumb.label }}</span>
                                </li>
                            </ol>
                        </nav>

                        <div class="mer-vue-hero">
                            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                                <div>
                                    <div class="mer-vue-kicker">
                                        <i class="ti ti-layout-dashboard"></i>
                                        MER Admin Workspace
                                    </div>
                                    <h2 class="mer-vue-title">{{ pageTitle }}</h2>
                                    <p class="mer-vue-subtitle">{{ pageSubtitle }}</p>
                                    <div class="mer-vue-note">
                                        <i class="ti ti-sparkles"></i>
                                        {{ pageNote }}
                                    </div>
                                </div>
                                <div class="d-flex flex-wrap gap-2">
                                    <a class="btn btn-outline-secondary btn-sm" :href="reportsUrl">Reports</a>
                                    <a class="btn btn-outline-warning btn-sm" :href="seedUrl">Seed demo</a>
                                    <a class="btn btn-primary btn-sm" :href="createUrl">Create</a>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-md-6 col-xl-3" v-for="card in stats" :key="card.label">
                        <div class="mer-vue-stat" :class="'is-' + card.tone">
                            <div class="mer-vue-stat-label">
                                <i :class="card.icon"></i>
                                <span>{{ card.label }}</span>
                            </div>
                            <div class="mer-vue-stat-value">{{ card.value }}</div>
                            <div class="mer-vue-stat-note">{{ card.note }}</div>
                        </div>
                    </div>

                    <div class="col-12">
                        <div class="mer-vue-tabs">
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'table' }" @click="workspaceTab = 'table'">Table</button>
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'overview' }" @click="workspaceTab = 'overview'">Overview</button>
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'selection' }" @click="workspaceTab = 'selection'">
                                Selected ({{ table.selectedIds.length }})
                            </button>
                        </div>
                    </div>

                    <div class="col-12" v-if="pageError"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
                    <div class="col-12" v-if="pageMessage"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>

                    <template v-if="workspaceTab === 'table'">
                        <div class="col-12">
                            <div class="mer-vue-filter-block">
                                <h5 class="mer-vue-filter-title">Blog filters</h5>
                                <div class="row g-2">
                                    <div class="col-xl-4 col-md-6">
                                        <input
                                            v-model="filters.search"
                                            class="form-control"
                                            type="text"
                                            placeholder="Search title / slug / excerpt"
                                        />
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model="filters.category" class="form-select">
                                            <option value="">All category</option>
                                            <option value="event">event</option>
                                            <option value="health">health</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model="filters.status" class="form-select">
                                            <option value="">All status</option>
                                            <option value="published">published</option>
                                            <option value="draft">draft</option>
                                            <option value="pending">pending</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model.number="filters.per_page" class="form-select" @change="changePerPage">
                                            <option :value="10">10</option>
                                            <option :value="20">20</option>
                                            <option :value="50">50</option>
                                            <option :value="100">100</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-9 d-flex gap-2">
                                        <button class="btn btn-primary w-100" :disabled="loading" @click="applyFilters">
                                            {{ loading ? 'Loading...' : 'Filter' }}
                                        </button>
                                        <button class="btn btn-outline-secondary w-100" :disabled="loading" @click="resetFilters">Reset</button>
                                    </div>
                                </div>

                                <div class="row g-2 mt-1" v-if="table.showAdvancedFilters">
                                    <div class="col-xl-2 col-md-4">
                                        <select v-model="filters.featured" class="form-select">
                                            <option value="">Featured: all</option>
                                            <option value="1">Featured only</option>
                                            <option value="0">Non-featured</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-4">
                                        <input v-model="filters.date_from" class="form-control" type="date" />
                                    </div>
                                    <div class="col-xl-2 col-md-4">
                                        <input v-model="filters.date_to" class="form-control" type="date" />
                                    </div>
                                    <div class="col-xl-6 col-md-12">
                                        <input
                                            v-model="table.smartQuery"
                                            class="form-control"
                                            type="text"
                                            placeholder="Smart search trên dữ liệu đang tải (không gọi API)"
                                        />
                                    </div>
                                </div>

                                <div class="d-flex flex-wrap gap-2 mt-2">
                                    <button class="btn btn-outline-primary btn-sm" @click="table.showAdvancedFilters = !table.showAdvancedFilters">
                                        {{ table.showAdvancedFilters ? 'Hide advanced' : 'Advanced filters' }}
                                    </button>
                                    <button class="btn btn-outline-secondary btn-sm" :disabled="loading" @click="fetchPosts">Reload</button>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.showColumnManager = !table.showColumnManager">
                                        Column manager
                                    </button>
                                    <span class="text-muted small align-self-center">Table title: Blog posts list</span>
                                </div>
                            </div>
                        </div>

                        <div class="col-12" v-if="table.showColumnManager">
                            <div class="mer-vue-column-manager">
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <strong>Column order & visibility</strong>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.resetColumns()">Reset columns</button>
                                </div>
                                <div class="row g-2">
                                    <div class="col-lg-4 col-md-6" v-for="column in tableColumns" :key="'column-manager-' + column.key">
                                        <div class="mer-vue-column-item">
                                            <div class="form-check mb-2">
                                                <input
                                                    class="form-check-input"
                                                    type="checkbox"
                                                    :id="'col-' + column.key"
                                                    :checked="!table.hiddenColumns.includes(column.key)"
                                                    @change="table.toggleColumn(column.key)"
                                                />
                                                <label class="form-check-label" :for="'col-' + column.key">{{ column.label }}</label>
                                            </div>
                                            <div class="d-flex gap-1">
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'up')">Move up</button>
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'down')">Move down</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                                    <div>
                                        <h5 class="mb-0">Table: Blog posts</h5>
                                        <small class="text-muted">Selected {{ table.selectedIds.length }} / {{ posts.length }}</small>
                                    </div>
                                    <div class="d-flex flex-wrap gap-2">
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.selectVisibleRows()">Select page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.invertVisibleRows()">Invert page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear</button>
                                        <select v-model="table.bulkAction" class="form-select form-select-sm" style="min-width: 190px;">
                                            <option value="">Bulk actions</option>
                                            <option value="set_status">Set status</option>
                                            <option value="delete">Delete</option>
                                        </select>
                                        <select
                                            v-if="table.bulkAction === 'set_status'"
                                            v-model="table.bulkValue"
                                            class="form-select form-select-sm"
                                            style="min-width: 170px;"
                                        >
                                            <option value="">Select status</option>
                                            <option value="published">published</option>
                                            <option value="draft">draft</option>
                                            <option value="pending">pending</option>
                                        </select>
                                        <button class="btn btn-outline-danger btn-sm" :disabled="bulkLoading" @click="executeBulkAction">
                                            {{ bulkLoading ? 'Running...' : 'Apply bulk' }}
                                        </button>
                                    </div>
                                </div>
                                <div class="table-responsive">
                                    <table class="table table-hover mer-vue-table mb-0">
                                        <thead>
                                            <tr>
                                                <th style="width: 40px;">
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.allRowsSelected"
                                                        :indeterminate.prop="table.partiallySelected"
                                                        @change="onToggleAllRows"
                                                    />
                                                </th>
                                                <th
                                                    v-for="column in table.visibleColumns"
                                                    :key="'head-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                    :style="column.width ? { width: column.width } : null"
                                                >
                                                    <button
                                                        v-if="column.sortable"
                                                        class="btn btn-link btn-sm p-0 text-decoration-none"
                                                        @click="table.setSort(column.key)"
                                                    >
                                                        {{ column.label }} <span class="text-muted">{{ sortIndicator(column) }}</span>
                                                    </button>
                                                    <span v-else>{{ column.label }}</span>
                                                </th>
                                                <th class="text-end" style="width: 240px;">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="post in filteredPosts" :key="post.id">
                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.selectedIds.includes(Number(resolvePostDeleteId(post)))"
                                                        @change="onToggleRow($event, post)"
                                                    />
                                                </td>
                                                <td
                                                    v-for="column in table.visibleColumns"
                                                    :key="'cell-' + post.id + '-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                >
                                                    <template v-if="column.key === 'id'">
                                                        <code>{{ post.id }}</code>
                                                    </template>
                                                    <template v-else-if="column.key === 'title'">
                                                        <div class="fw-semibold text-wrap">{{ post.title }}</div>
                                                        <small class="text-muted">{{ limitText(post.excerpt, 90) }}</small>
                                                    </template>
                                                    <template v-else-if="column.key === 'slug'">
                                                        <code>{{ post.slug }}</code>
                                                    </template>
                                                    <template v-else-if="column.key === 'category'">
                                                        <div><span class="mer-status-badge is-info">{{ post.category || '-' }}</span></div>
                                                        <small class="text-muted">{{ formatPostCategories(post) }}</small>
                                                    </template>
                                                    <template v-else-if="column.key === 'tags'">
                                                        <small>{{ formatPostTags(post) }}</small>
                                                    </template>
                                                    <template v-else-if="column.key === 'status'">
                                                        <span :class="statusBadgeClass(post.status)">{{ post.status || '-' }}</span>
                                                    </template>
                                                    <template v-else-if="column.key === 'featured'">
                                                        <span :class="statusBadgeClass(post.featured ? 'active' : 'inactive')">
                                                            {{ post.featured ? 'Yes' : 'No' }}
                                                        </span>
                                                    </template>
                                                    <template v-else-if="column.key === 'views'">
                                                        {{ formatInteger(post.views || 0) }}
                                                    </template>
                                                    <template v-else-if="column.key === 'published_at'">
                                                        {{ formatDateOnly(post.publishedAt || post.createdAt) }}
                                                    </template>
                                                    <template v-else-if="column.key === 'updated_at'">
                                                        {{ formatDateOnly(post.updatedAt || post.createdAt) }}
                                                    </template>
                                                </td>
                                                <td class="text-end">
                                                    <div class="mer-vue-action-list">
                                                        <a class="btn btn-outline-secondary btn-sm" :href="editUrl(post)">View</a>
                                                        <a class="btn btn-outline-primary btn-sm" :href="editUrl(post)">Edit</a>
                                                        <button class="btn btn-outline-success btn-sm" @click="updatePostStatus(post, 'published')">Active</button>
                                                        <button class="btn btn-outline-warning btn-sm" @click="updatePostStatus(post, 'draft')">Draft</button>
                                                        <button
                                                            class="btn btn-outline-danger btn-sm"
                                                            :disabled="deletingId === Number(resolvePostDeleteId(post))"
                                                            @click="deletePost(post)"
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            <tr v-if="filteredPosts.length === 0">
                                                <td :colspan="table.visibleColumns.length + 2" class="mer-vue-empty">No data to display</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <div class="card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
                                    <small class="text-muted">Showing {{ filteredPosts.length }} / {{ pagination.total }} rows</small>
                                    <div class="btn-group">
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page <= 1 || loading" @click="goToPage(pagination.page - 1)">Prev</button>
                                        <button class="btn btn-outline-secondary btn-sm" disabled>Page {{ pagination.page }} / {{ pagination.last_page }}</button>
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page >= pagination.last_page || loading" @click="goToPage(pagination.page + 1)">Next</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template v-if="workspaceTab === 'overview'">
                        <div class="col-12 col-xl-6">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Category breakdown (current page)</h6></div>
                                <div class="card-body table-responsive">
                                    <table class="table table-sm mb-0">
                                        <thead><tr><th>Category</th><th class="text-end">Posts</th></tr></thead>
                                        <tbody>
                                            <tr v-for="row in categoryRows" :key="'cat-row-' + row.name">
                                                <td>{{ row.name }}</td>
                                                <td class="text-end">{{ formatInteger(row.total) }}</td>
                                            </tr>
                                            <tr v-if="categoryRows.length === 0"><td colspan="2" class="mer-vue-empty">No data to display</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-6">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Current table notes</h6></div>
                                <div class="card-body">
                                    <ul class="mb-0">
                                        <li>Smart search lọc nhanh trên dữ liệu đang tải.</li>
                                        <li>Advanced filters cho featured + khoảng ngày.</li>
                                        <li>Column manager cho phép ẩn/hiện và đổi thứ tự cột.</li>
                                        <li>Bulk hỗ trợ đổi status hoặc xóa nhiều dòng.</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template v-if="workspaceTab === 'selection'">
                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex justify-content-between align-items-center">
                                    <h6 class="mb-0">Selected posts</h6>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear selection</button>
                                </div>
                                <div class="card-body p-0">
                                    <div class="table-responsive">
                                        <table class="table table-sm mb-0">
                                            <thead><tr><th>ID</th><th>Title</th><th>Status</th><th class="text-end">Published</th><th class="text-end">Action</th></tr></thead>
                                            <tbody>
                                                <tr v-for="post in selectedPosts" :key="'selected-' + post.id">
                                                    <td><code>{{ post.id }}</code></td>
                                                    <td>{{ post.title }}</td>
                                                    <td><span :class="statusBadgeClass(post.status)">{{ post.status }}</span></td>
                                                    <td class="text-end">{{ formatDateOnly(post.publishedAt || post.createdAt) }}</td>
                                                    <td class="text-end">
                                                        <button class="btn btn-outline-danger btn-sm" @click="removeSelected(Number(resolvePostDeleteId(post)))">Remove</button>
                                                    </td>
                                                </tr>
                                                <tr v-if="selectedPosts.length === 0"><td colspan="5" class="mer-vue-empty">No data to display</td></tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>
                </template>
            </div>
        `,
    }).mount(root)
}

async function fetchAllBlogPosts(api: MerApiClient): Promise<BlogPostItem[]> {
    const allItems: BlogPostItem[] = []
    let page = 1
    let lastPage = 1

    do {
        const query = buildQuery({
            page,
            per_page: 100,
        })

        const response = await api.get(`/blogs/all${query}`, true)
        const payload = toPaginatedPayload<BlogPostItem>(response.data)

        allItems.push(...payload.items)
        lastPage = Math.max(1, payload.last_page)
        page += 1
    } while (page <= lastPage)

    return allItems
}

function mountBlogPostsReportsPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const pageError = ref('')
            const period = ref(30)
            const allPosts = ref<BlogPostItem[]>([])

            const periodOptions = [7, 30, 90, 365]

            const startDate = computed(() => {
                const now = new Date()
                const result = new Date(now.getTime())
                result.setDate(result.getDate() - Number(period.value || 30))
                result.setHours(0, 0, 0, 0)

                return result
            })

            const sortedPostsByCreated = computed(() => {
                return [...allPosts.value].sort((left, right) => {
                    const leftDate = toDate(left.createdAt || left.publishedAt)?.getTime() || 0
                    const rightDate = toDate(right.createdAt || right.publishedAt)?.getTime() || 0

                    return rightDate - leftDate
                })
            })

            const stats = computed(() => {
                const posts = allPosts.value

                const totalViews = posts.reduce((accumulator, item) => accumulator + toNumber(item.views, 0), 0)
                const categories = new Set<string>()
                const tags = new Set<string>()

                posts.forEach((item) => {
                    ;(item.categories || []).forEach((category) => {
                        const key = String(category.slug || category.name || '').trim()

                        if (key !== '') {
                            categories.add(key)
                        }
                    })

                    ;(item.tags || []).forEach((tag) => {
                        const key = String(tag.slug || tag.name || '').trim()

                        if (key !== '') {
                            tags.add(key)
                        }
                    })
                })

                const newInPeriod = posts.filter((item) => {
                    const createdDate = toDate(item.createdAt || item.publishedAt)

                    if (!createdDate) {
                        return false
                    }

                    return createdDate.getTime() >= startDate.value.getTime()
                }).length

                return {
                    total_posts: posts.length,
                    published: posts.filter((item) => item.status === 'published').length,
                    draft: posts.filter((item) => item.status === 'draft').length,
                    pending: posts.filter((item) => item.status === 'pending').length,
                    featured: posts.filter((item) => Boolean(item.featured)).length,
                    total_views: totalViews,
                    categories: categories.size,
                    tags: tags.size,
                    new_in_period: newInPeriod,
                }
            })

            const postTrend = computed(() => {
                const map = new Map<string, number>()

                allPosts.value.forEach((item) => {
                    const date = toDate(item.publishedAt || item.createdAt)

                    if (!date) {
                        return
                    }

                    if (date.getTime() < startDate.value.getTime()) {
                        return
                    }

                    const key = date.toISOString().slice(0, 10)
                    map.set(key, (map.get(key) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([date, total]) => ({ date, total }))
                    .sort((left, right) => left.date.localeCompare(right.date))
            })

            const topCategories = computed(() => {
                const map = new Map<string, number>()

                allPosts.value.forEach((item) => {
                    ;(item.categories || []).forEach((category) => {
                        const key = String(category.name || category.slug || '').trim()

                        if (key === '') {
                            return
                        }

                        map.set(key, (map.get(key) || 0) + 1)
                    })
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
                    .slice(0, 10)
            })

            const topTags = computed(() => {
                const map = new Map<string, number>()

                allPosts.value.forEach((item) => {
                    ;(item.tags || []).forEach((tag) => {
                        const key = String(tag.name || tag.slug || '').trim()

                        if (key === '') {
                            return
                        }

                        map.set(key, (map.get(key) || 0) + 1)
                    })
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
                    .slice(0, 10)
            })

            const mostViewedPosts = computed(() => {
                return [...allPosts.value]
                    .sort((left, right) => toNumber(right.views, 0) - toNumber(left.views, 0))
                    .slice(0, 8)
            })

            const recentPosts = computed(() => sortedPostsByCreated.value.slice(0, 8))

            const editUrl = (post: BlogPostItem): string => {
                const template = String(config.editUrlTemplate || '').trim()

                if (template !== '') {
                    return template.replace('__ID__', String(post.numeric_id || resolvePostDeleteId(post)))
                }

                return '#'
            }

            const fetchReportData = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''

                try {
                    allPosts.value = await fetchAllBlogPosts(api)
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchReportData()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        allPosts.value = []

                        return
                    }

                    await fetchReportData()
                }
            )

            return {
                ...session,
                loading,
                pageError,
                period,
                periodOptions,
                stats,
                postTrend,
                topCategories,
                topTags,
                mostViewedPosts,
                recentPosts,
                fetchReportData,
                editUrl,
                formatInteger,
                formatDateOnly,
                formatDateTime,
            }
        },
        template: `
            <div class="row g-3">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session (Independent)</h4>
                                    <p class="text-muted mb-0">Blog Reports chạy hoàn toàn từ API <code>/api/v1/mer/blogs/all</code>.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5">
                                    <input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" />
                                </div>
                                <div class="col-md-4">
                                    <input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" />
                                </div>
                                <div class="col-md-3">
                                    <button class="btn btn-primary w-100" :disabled="authLoading" @click="login">
                                        {{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}
                                    </button>
                                </div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <div class="card">
                            <div class="card-body d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h5 class="mb-1">Blog Reports (Vue + TS)</h5>
                                    <p class="text-muted mb-0">Tổng hợp từ API, không phụ thuộc truy vấn blade.</p>
                                </div>
                                <div class="d-flex gap-2">
                                    <select v-model.number="period" class="form-select form-select-sm" style="width: 180px;">
                                        <option v-for="option in periodOptions" :key="option" :value="option">Last {{ option }} days</option>
                                    </select>
                                    <button class="btn btn-outline-primary btn-sm" :disabled="loading" @click="fetchReportData">
                                        {{ loading ? 'Đang tải...' : 'Refresh' }}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div v-if="pageError" class="col-12">
                        <div class="alert alert-danger mb-0">{{ pageError }}</div>
                    </div>

                    <div class="col-12 col-md-6 col-xl-3">
                        <div class="card h-100"><div class="card-body"><div class="text-muted small">Total Posts</div><div class="h3 mb-0">{{ formatInteger(stats.total_posts) }}</div></div></div>
                    </div>
                    <div class="col-12 col-md-6 col-xl-3">
                        <div class="card h-100"><div class="card-body"><div class="text-muted small">Published</div><div class="h3 mb-0">{{ formatInteger(stats.published) }}</div></div></div>
                    </div>
                    <div class="col-12 col-md-6 col-xl-3">
                        <div class="card h-100"><div class="card-body"><div class="text-muted small">Draft / Pending</div><div class="h3 mb-0">{{ formatInteger(stats.draft) }} / {{ formatInteger(stats.pending) }}</div></div></div>
                    </div>
                    <div class="col-12 col-md-6 col-xl-3">
                        <div class="card h-100"><div class="card-body"><div class="text-muted small">Total Views</div><div class="h3 mb-0">{{ formatInteger(stats.total_views) }}</div></div></div>
                    </div>

                    <div class="col-12 col-xl-6">
                        <div class="card h-100">
                            <div class="card-header"><h6 class="mb-0">Publishing Trend</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0">
                                    <thead><tr><th>Date</th><th class="text-end">Posts</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in postTrend" :key="item.date">
                                            <td>{{ item.date }}</td>
                                            <td class="text-end">{{ formatInteger(item.total) }}</td>
                                        </tr>
                                        <tr v-if="postTrend.length === 0"><td colspan="2" class="text-center text-muted py-2">Không có dữ liệu trong kỳ.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-6">
                        <div class="card h-100">
                            <div class="card-header"><h6 class="mb-0">Top Categories</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0">
                                    <thead><tr><th>Category</th><th class="text-end">Posts</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in topCategories" :key="item.name"><td>{{ item.name }}</td><td class="text-end">{{ formatInteger(item.total) }}</td></tr>
                                        <tr v-if="topCategories.length === 0"><td colspan="2" class="text-center text-muted py-2">Chưa có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-5">
                        <div class="card h-100">
                            <div class="card-header"><h6 class="mb-0">Top Tags</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0">
                                    <thead><tr><th>Tag</th><th class="text-end">Posts</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in topTags" :key="item.name"><td>{{ item.name }}</td><td class="text-end">{{ formatInteger(item.total) }}</td></tr>
                                        <tr v-if="topTags.length === 0"><td colspan="2" class="text-center text-muted py-2">Chưa có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-7">
                        <div class="card h-100">
                            <div class="card-header"><h6 class="mb-0">Most Viewed Posts</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm align-middle mb-0">
                                    <thead><tr><th>Title</th><th>Status</th><th class="text-end">Views</th><th class="text-end">Published</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in mostViewedPosts" :key="item.id">
                                            <td><a :href="editUrl(item)" class="text-decoration-none fw-semibold">{{ item.title }}</a></td>
                                            <td>{{ item.status }}</td>
                                            <td class="text-end">{{ formatInteger(item.views || 0) }}</td>
                                            <td class="text-end">{{ formatDateOnly(item.publishedAt || item.createdAt) }}</td>
                                        </tr>
                                        <tr v-if="mostViewedPosts.length === 0"><td colspan="4" class="text-center text-muted py-2">Chưa có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12">
                        <div class="card">
                            <div class="card-header"><h6 class="mb-0">Recent Posts</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm align-middle mb-0">
                                    <thead><tr><th>Title</th><th>Category</th><th>Status</th><th class="text-end">Views</th><th class="text-end">Updated</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in recentPosts" :key="item.id + '-recent'">
                                            <td><a :href="editUrl(item)" class="text-decoration-none fw-semibold">{{ item.title }}</a></td>
                                            <td>{{ item.category || '-' }}</td>
                                            <td>{{ item.status }}</td>
                                            <td class="text-end">{{ formatInteger(item.views || 0) }}</td>
                                            <td class="text-end">{{ formatDateTime(item.updatedAt || item.createdAt) }}</td>
                                        </tr>
                                        <tr v-if="recentPosts.length === 0"><td colspan="5" class="text-center text-muted py-2">Chưa có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </template>
            </div>
        `,
    }).mount(root)
}

async function fetchAllResources<T = JsonObject>(api: MerApiClient, resource: string): Promise<T[]> {
    const allItems: T[] = []
    let page = 1
    let lastPage = 1

    do {
        const query = buildQuery({
            page,
            per_page: 500,
        })

        const response = await api.get(`/admin-hub/resources/${resource}${query}`, true)
        const payload = toPaginatedPayload<T>(response.data)

        allItems.push(...payload.items)
        lastPage = Math.max(1, payload.last_page)
        page += 1
    } while (page <= lastPage)

    return allItems
}

interface ResourceTableColumnConfig extends SmartTableColumn {
    type?: string
}

function mountResourceTablePage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        components: {
            WorkspaceShell,
            StandardListPage,
        },
        setup() {
            const session = useMerAdminSession(api)
            const resourceApi = useApiResource(api)
            const resourceKey = String(config.resource || '').trim()

            const loading = ref(false)
            const bulkLoading = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')
            const deletingId = ref<number | null>(null)
            const workspaceTab = ref<'table' | 'overview' | 'selection'>('table')

            const inferredTitle = String(resourceKey || '')
                .replace(/[-_]+/g, ' ')
                .replace(/\b\w/g, (char) => char.toUpperCase())
                .trim()
            const pageTitle = String(config.title || inferredTitle || 'Resource Table').trim() || 'Resource Table'
            const pageSubtitle =
                String(config.subtitle || '').trim() ||
                'Table Vue + TypeScript dùng lại cho nhiều menu: filter, smart search, bulk action, column manager và pagination.'
            const pageNote = String(config.note || '').trim() || 'Reusable Resource Table'
            const breadcrumbs = parseBreadcrumbs(config.breadcrumbs, [
                { label: 'MER', url: String(config.dashboardUrl || '#') || '#' },
                { label: 'Resource' },
                { label: pageTitle },
            ])

            const statusField = String(config.statusField || 'status').trim() || 'status'
            const statusQueryParam = String(config.statusQueryParam || statusField).trim() || statusField
            const dateField = String(config.dateField || 'created_at').trim() || 'created_at'

            const configuredColumnsRaw = Array.isArray(config.columns) ? (config.columns as JsonObject[]) : []
            const configuredColumns: ResourceTableColumnConfig[] = configuredColumnsRaw
                .map((column) => {
                    const alignRaw = String(column.align || '')
                        .trim()
                        .toLowerCase()
                    const align: SmartTableColumn['align'] =
                        alignRaw === 'end' || alignRaw === 'center' || alignRaw === 'start' ? alignRaw : undefined

                    return {
                        key: String(column.key || '').trim(),
                        label: String(column.label || column.key || '').trim(),
                        sortable: column.sortable !== false,
                        width: String(column.width || '').trim() || undefined,
                        align,
                        visibleByDefault: column.visibleByDefault === false ? false : true,
                        type: String(column.type || '').trim().toLowerCase() || undefined,
                    }
                })
                .filter((column) => column.key !== '' && column.label !== '')

            const fallbackColumns: ResourceTableColumnConfig[] = [
                { key: 'id', label: 'ID', sortable: true, width: '90px', type: 'number' },
                { key: 'name', label: 'Name', sortable: true, type: 'text' },
                { key: statusField, label: 'Status', sortable: true, width: '140px', type: 'status' },
                { key: 'created_at', label: 'Created', sortable: true, width: '150px', type: 'datetime' },
                { key: 'updated_at', label: 'Updated', sortable: true, width: '150px', type: 'datetime', visibleByDefault: false },
            ]

            const tableColumnsWithType = configuredColumns.length > 0 ? configuredColumns : fallbackColumns
            const tableColumns: SmartTableColumn[] = tableColumnsWithType.map((column) => ({
                key: column.key,
                label: column.label,
                sortable: column.sortable !== false,
                width: column.width,
                align: column.align,
                visibleByDefault: column.visibleByDefault,
            }))

            const columnTypeMap: Record<string, string> = {}
            tableColumnsWithType.forEach((column) => {
                if (column.type) {
                    columnTypeMap[column.key] = column.type
                }
            })

            const sortableColumns = computed(() => tableColumns.filter((column) => column.sortable !== false))
            const defaultSortBy =
                String(config.defaultSortBy || sortableColumns.value[0]?.key || 'id').trim() ||
                (sortableColumns.value[0]?.key || 'id')
            const defaultSortDirection: SortDirection =
                String(config.defaultSortDirection || 'desc').trim().toLowerCase() === 'asc' ? 'asc' : 'desc'

            const defaultPerPageOptions = [10, 20, 50, 100]
            const normalizedPerPageOptions = (Array.isArray(config.perPageOptions)
                ? (config.perPageOptions as Array<number | string>)
                : defaultPerPageOptions
            )
                .map((value) => toNumber(value, 0))
                .filter((value) => Number.isFinite(value) && value > 0)
            const perPageOptions = ref<number[]>(normalizedPerPageOptions.length > 0 ? normalizedPerPageOptions : defaultPerPageOptions)

            const filters = reactive({
                search: '',
                status: '',
                date_from: '',
                date_to: '',
                sort_by: defaultSortBy,
                sort_direction: defaultSortDirection as SortDirection,
                page: 1,
                per_page: perPageOptions.value[0] || 20,
            })

            const pagination = reactive({
                total: 0,
                page: 1,
                per_page: filters.per_page,
                last_page: 1,
            })

            const rows = ref<JsonObject[]>([])
            const statusOptions = ref<string[]>([])
            const capabilities = reactive({
                create: true,
                update: true,
                delete: true,
                bulk: true,
            })

            const table = useSmartTable<JsonObject>({
                columns: tableColumns,
                rows,
                rowId: (item) => toNumber(item.id, 0),
                initialSortBy: defaultSortBy,
                initialSortDirection: defaultSortDirection,
                storageKey: `mer.table.resource.${resourceKey || 'default'}`,
            })
            const tableView = proxyRefs(table)

            const resolvedCreateUrl = computed(() => {
                const configured = String(config.createUrl || '').trim()

                if (configured !== '') {
                    return configured
                }

                const fromRows = rows.value
                    .map((item) => String(item.create_url || '').trim())
                    .find((url) => url !== '')

                return fromRows || ''
            })

            const resolvedReportsUrl = computed(() => String(config.reportsUrl || '').trim())

            const activeStatus = computed(() => {
                if (statusOptions.value.includes('active')) {
                    return 'active'
                }

                if (statusOptions.value.includes('published')) {
                    return 'published'
                }

                if (statusOptions.value.includes('enabled')) {
                    return 'enabled'
                }

                return statusOptions.value[0] || ''
            })

            const columnAlignClass = (column: SmartTableColumn): string => {
                if (column.align === 'end') {
                    return 'text-end'
                }

                if (column.align === 'center') {
                    return 'text-center'
                }

                return 'text-start'
            }

            const normalizeBoolean = (value: unknown): boolean => {
                if (typeof value === 'boolean') {
                    return value
                }

                if (typeof value === 'number') {
                    return value !== 0
                }

                const text = String(value || '')
                    .trim()
                    .toLowerCase()

                return ['1', 'true', 'yes', 'enabled', 'active'].includes(text)
            }

            const stringifyCellValue = (value: unknown): string => {
                if (value === null || value === undefined) {
                    return ''
                }

                if (Array.isArray(value)) {
                    return value
                        .map((item) => stringifyCellValue(item))
                        .filter((item) => item !== '')
                        .join(', ')
                }

                if (typeof value === 'object') {
                    const objectValue = value as JsonObject
                    const preferredKeys = ['name', 'title', 'label', 'order_code', 'code', 'slug', 'email', 'id']

                    for (const key of preferredKeys) {
                        const candidate = String(objectValue[key] || '').trim()

                        if (candidate !== '') {
                            return candidate
                        }
                    }

                    try {
                        return JSON.stringify(objectValue)
                    } catch (_error) {
                        return ''
                    }
                }

                return String(value).trim()
            }

            const cellRaw = (item: JsonObject, key: string): unknown => {
                return item[key]
            }

            const cellText = (item: JsonObject, key: string): string => {
                return stringifyCellValue(cellRaw(item, key))
            }

            const resolveColumnType = (column: SmartTableColumn): string => {
                const configured = String(columnTypeMap[column.key] || '').trim()

                if (configured !== '') {
                    return configured
                }

                if (column.key === statusField || column.key.endsWith('_status')) {
                    return 'status'
                }

                if (column.key.startsWith('is_')) {
                    return 'boolean'
                }

                if (column.key.endsWith('_at') || column.key.includes('date')) {
                    return 'datetime'
                }

                return 'text'
            }

            const isStatusColumn = (column: SmartTableColumn): boolean => resolveColumnType(column) === 'status'
            const isBooleanColumn = (column: SmartTableColumn): boolean => resolveColumnType(column) === 'boolean'
            const isDateColumn = (column: SmartTableColumn): boolean =>
                ['date', 'datetime'].includes(resolveColumnType(column))
            const isCurrencyColumn = (column: SmartTableColumn): boolean => resolveColumnType(column) === 'currency'
            const isNumericColumn = (column: SmartTableColumn): boolean => resolveColumnType(column) === 'number'

            const fetchRows = async (): Promise<void> => {
                if (!session.isAuthenticated.value || resourceKey === '') {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                const queryParams: Record<string, any> = {
                    search: filters.search,
                    sort_by: filters.sort_by,
                    sort_direction: filters.sort_direction,
                    page: filters.page,
                    per_page: filters.per_page,
                }

                queryParams[statusQueryParam] = filters.status

                if (config.query && typeof config.query === 'object') {
                    Object.entries(config.query as JsonObject).forEach(([key, value]) => {
                        queryParams[key] = value
                    })
                }

                const result = await resourceApi.list<JsonObject>(resourceKey, queryParams, true)
                loading.value = false

                if (!result) {
                    pageError.value = resourceApi.error.value

                    return
                }

                rows.value = result.payload.items
                pagination.total = result.payload.total
                pagination.page = result.payload.page
                pagination.per_page = result.payload.per_page
                pagination.last_page = result.payload.last_page

                const statuses = result.filters.statuses
                if (Array.isArray(statuses)) {
                    statusOptions.value = statuses
                        .map((value) => String(value || '').trim())
                        .filter((value) => value !== '')
                }

                const resourceCapabilities = result.resource.capabilities
                if (resourceCapabilities && typeof resourceCapabilities === 'object') {
                    capabilities.create = Boolean((resourceCapabilities as JsonObject).create)
                    capabilities.update = Boolean((resourceCapabilities as JsonObject).update)
                    capabilities.delete = Boolean((resourceCapabilities as JsonObject).delete)
                    capabilities.bulk = Boolean((resourceCapabilities as JsonObject).bulk)
                }
            }

            const applyFilters = async (): Promise<void> => {
                filters.page = 1
                await fetchRows()
            }

            const resetFilters = async (): Promise<void> => {
                filters.search = ''
                filters.status = ''
                filters.date_from = ''
                filters.date_to = ''
                filters.sort_by = defaultSortBy
                filters.sort_direction = defaultSortDirection
                filters.page = 1
                filters.per_page = perPageOptions.value[0] || 20
                table.smartQuery.value = ''
                table.clearSelection()
                table.resetBulkState()

                await fetchRows()
            }

            const goToPage = async (page: number): Promise<void> => {
                const normalized = Math.max(1, Math.min(page, pagination.last_page || 1))

                if (normalized === pagination.page) {
                    return
                }

                filters.page = normalized
                await fetchRows()
            }

            const changePerPage = async (): Promise<void> => {
                filters.page = 1
                await fetchRows()
            }

            const searchFields = computed(() => {
                const configured = Array.isArray(config.searchFields)
                    ? (config.searchFields as Array<string | number>)
                          .map((field) => String(field || '').trim())
                          .filter((field) => field !== '')
                    : []

                if (configured.length > 0) {
                    return configured
                }

                return tableColumns.map((column) => column.key)
            })

            const resolveSortValue = (item: JsonObject, key: string): unknown => {
                if (key === 'id') {
                    return toNumber(item.id, 0)
                }

                const raw = item[key]

                if (raw === null || raw === undefined) {
                    return ''
                }

                const type = String(columnTypeMap[key] || '').trim()

                if (type === 'number' || type === 'currency') {
                    return toNumber(raw, 0)
                }

                if (type === 'boolean') {
                    return normalizeBoolean(raw) ? 1 : 0
                }

                if (type === 'date' || type === 'datetime' || key.endsWith('_at') || key.includes('date')) {
                    return toDate(raw)?.getTime() || 0
                }

                if (typeof raw === 'object') {
                    return stringifyCellValue(raw)
                }

                return raw
            }

            const filteredRows = computed(() => {
                const searched = applySmartSearch(rows.value as Record<string, unknown>[], table.smartQuery.value, searchFields.value) as JsonObject[]

                const fromDate = filters.date_from !== '' ? toDate(`${filters.date_from}T00:00:00`) : null
                const toDateValue = filters.date_to !== '' ? toDate(`${filters.date_to}T23:59:59`) : null

                const dateFiltered = searched.filter((item) => {
                    if (!fromDate && !toDateValue) {
                        return true
                    }

                    const rowDate = toDate(item[dateField])

                    if (!rowDate) {
                        return false
                    }

                    if (fromDate && rowDate.getTime() < fromDate.getTime()) {
                        return false
                    }

                    if (toDateValue && rowDate.getTime() > toDateValue.getTime()) {
                        return false
                    }

                    return true
                })

                return sortRowsBy(
                    dateFiltered as Record<string, unknown>[],
                    table.sortBy.value,
                    table.sortDirection.value,
                    (row, key) => resolveSortValue(row as JsonObject, key)
                ) as JsonObject[]
            })

            const dataState = computed<'loading' | 'error' | 'empty' | 'ready'>(() => {
                if (loading.value || resourceApi.state.value === 'loading') {
                    return 'loading'
                }

                if (pageError.value !== '' || resourceApi.state.value === 'error') {
                    return 'error'
                }

                if (filteredRows.value.length === 0) {
                    return 'empty'
                }

                return 'ready'
            })

            const selectedRowMap = computed(() => {
                const map = new Map<number, JsonObject>()
                rows.value.forEach((item) => {
                    const id = toNumber(item.id, 0)

                    if (id > 0) {
                        map.set(id, item)
                    }
                })

                return map
            })

            const selectedRows = computed(() => {
                return table.selectedIds.value
                    .map((id) => selectedRowMap.value.get(id))
                    .filter((item): item is JsonObject => Boolean(item))
            })

            const statusRows = computed(() => {
                const map = new Map<string, number>()

                filteredRows.value.forEach((item) => {
                    const rawStatus = String(item[statusField] || '').trim()
                    const status = rawStatus !== '' ? rawStatus : 'unknown'
                    map.set(status, (map.get(status) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
            })

            const stats = computed(() => {
                return [
                    {
                        label: 'Total',
                        value: formatInteger(pagination.total),
                        note: `Page ${pagination.page}/${Math.max(1, pagination.last_page)}`,
                        tone: 'primary',
                        icon: 'ti ti-database',
                    },
                    {
                        label: 'Current page',
                        value: formatInteger(rows.value.length),
                        note: `Filtered ${formatInteger(filteredRows.value.length)}`,
                        tone: 'info',
                        icon: 'ti ti-list-details',
                    },
                    {
                        label: 'Statuses',
                        value: formatInteger(statusRows.value.length),
                        note: statusRows.value.length > 0 ? statusRows.value[0].name : 'No status',
                        tone: 'success',
                        icon: 'ti ti-chart-donut',
                    },
                    {
                        label: 'Selected',
                        value: formatInteger(table.selectedIds.value.length),
                        note: 'Bulk actions ready',
                        tone: 'warning',
                        icon: 'ti ti-checkup-list',
                    },
                ]
            })

            const resolveRowLabel = (item: JsonObject): string => {
                const candidates = ['name', 'title', 'subject', 'order_code', 'code', 'slug', 'email']

                for (const key of candidates) {
                    const value = String(item[key] || '').trim()

                    if (value !== '') {
                        return value
                    }
                }

                const id = toNumber(item.id, 0)

                return id > 0 ? `#${id}` : 'record'
            }

            const deleteRow = async (item: JsonObject): Promise<void> => {
                const id = toNumber(item.id, 0)

                if (!id) {
                    pageError.value = 'Không xác định được ID để xóa.'

                    return
                }

                const confirmed = window.confirm(`Xóa ${resolveRowLabel(item)}?`)

                if (!confirmed) {
                    return
                }

                deletingId.value = id
                pageError.value = ''
                pageMessage.value = ''

                const response = await resourceApi.destroy(resourceKey, id, true)
                deletingId.value = null

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                pageMessage.value = String(response.message || `Đã xóa bản ghi #${id}.`)
                await fetchRows()
            }

            const getEditUrl = (item: JsonObject): string => {
                const direct = String(item.edit_url || item.view_url || '').trim()

                if (direct !== '') {
                    return direct
                }

                const template = String(config.editUrlTemplate || '').trim()

                if (template !== '') {
                    return template.replace('__ID__', String(toNumber(item.id, 0)))
                }

                return '#'
            }

            const hasEditUrl = (item: JsonObject): boolean => getEditUrl(item) !== '#'

            const setRowStatus = async (item: JsonObject, status: string): Promise<void> => {
                const id = toNumber(item.id, 0)

                if (!id) {
                    pageError.value = 'Không xác định được ID để cập nhật trạng thái.'

                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                const response = await resourceApi.update(resourceKey, id, { status }, true)
                loading.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                pageMessage.value = String(response.message || `Đã cập nhật trạng thái #${id} -> ${status}.`)
                await fetchRows()
            }

            const executeBulkAction = async (): Promise<void> => {
                if (!capabilities.bulk) {
                    pageError.value = 'Resource này không hỗ trợ bulk action.'

                    return
                }

                const action = String(table.bulkAction.value || '').trim()
                const ids = [...table.selectedIds.value]

                if (action === '') {
                    pageError.value = 'Vui lòng chọn bulk action.'

                    return
                }

                if (ids.length === 0) {
                    pageError.value = 'Vui lòng chọn ít nhất một dòng.'

                    return
                }

                const payload: JsonObject = {
                    ids,
                    action,
                }

                if (action === 'set_status') {
                    const status = String(table.bulkValue.value || '').trim()

                    if (status === '') {
                        pageError.value = 'Vui lòng chọn trạng thái mới.'

                        return
                    }

                    payload.status = status
                }

                const confirmed = window.confirm(`Thực thi ${action} cho ${ids.length} bản ghi đã chọn?`)

                if (!confirmed) {
                    return
                }

                bulkLoading.value = true
                pageError.value = ''
                pageMessage.value = ''

                const response = await resourceApi.bulk(resourceKey, payload, true)
                bulkLoading.value = false

                if (!response) {
                    pageError.value = resourceApi.error.value

                    return
                }

                pageMessage.value = String(response.message || `Đã thực thi ${action} cho ${ids.length} bản ghi.`)
                table.clearSelection()
                table.resetBulkState()
                await fetchRows()
            }

            const onSortColumn = async (columnKey: string): Promise<void> => {
                table.setSort(columnKey)
                filters.sort_by = table.sortBy.value || defaultSortBy
                filters.sort_direction = table.sortDirection.value
                filters.page = 1
                await fetchRows()
            }

            const onToggleAllRows = (event: Event): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setAllRowsSelection(checked)
            }

            const onToggleRow = (event: Event, item: JsonObject): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setRowSelection(toNumber(item.id, 0), checked)
            }

            const removeSelected = (id: number): void => {
                table.setRowSelection(id, false)
            }

            const sortIndicator = (column: SmartTableColumn): string => {
                if (!column.sortable) {
                    return ''
                }

                if (table.sortBy.value !== column.key) {
                    return '↕'
                }

                return table.sortDirection.value === 'asc' ? '↑' : '↓'
            }

            const changeSortByFilter = async (): Promise<void> => {
                const exists = sortableColumns.value.some((column) => column.key === filters.sort_by)

                if (!exists) {
                    filters.sort_by = defaultSortBy
                }

                table.sortBy.value = filters.sort_by
                table.sortDirection.value = filters.sort_direction
                filters.page = 1
                await fetchRows()
            }

            onMounted(async () => {
                if (resourceKey === '') {
                    pageError.value = 'Thiếu cấu hình resource cho bảng.'

                    return
                }

                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchRows()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        rows.value = []
                        pagination.total = 0

                        return
                    }

                    if (resourceKey !== '') {
                        await fetchRows()
                    }
                }
            )

            return {
                ...session,
                resourceKey,
                loading,
                bulkLoading,
                pageError,
                pageMessage,
                dataState,
                deletingId,
                workspaceTab,
                pageTitle,
                pageSubtitle,
                pageNote,
                breadcrumbs,
                statusOptions,
                activeStatus,
                capabilities,
                stats,
                filters,
                pagination,
                rows,
                filteredRows,
                selectedRows,
                statusRows,
                fetchRows,
                applyFilters,
                resetFilters,
                goToPage,
                changePerPage,
                deleteRow,
                setRowStatus,
                executeBulkAction,
                getEditUrl,
                hasEditUrl,
                table: tableView,
                tableColumns,
                sortableColumns,
                perPageOptions,
                columnAlignClass,
                onSortColumn,
                onToggleAllRows,
                onToggleRow,
                removeSelected,
                sortIndicator,
                statusBadgeClass,
                resolvedCreateUrl,
                resolvedReportsUrl,
                formatDateTime,
                formatDateOnly,
                formatCurrencyVnd,
                formatInteger,
                cellRaw,
                cellText,
                resolveColumnType,
                isStatusColumn,
                isBooleanColumn,
                isDateColumn,
                isCurrencyColumn,
                isNumericColumn,
                normalizeBoolean,
                changeSortByFilter,
                limitText,
                toNumber,
                statusField,
            }
        },
        template: `
            <WorkspaceShell
                :is-authenticated="isAuthenticated"
                :auth-loading="authLoading"
                :auth-error="authError"
                :admin-label="adminLabel"
                :login-form="loginForm"
                session-title="MER Admin API Session (Independent)"
                session-subtitle="Màn hình này chạy hoàn toàn bằng Vue + TypeScript và gọi API /api/v1/mer/admin-hub/resources/*."
                @login="login"
                @logout="logout"
            >
                <StandardListPage
                    :breadcrumbs="breadcrumbs"
                    :title="pageTitle"
                    :subtitle="pageSubtitle"
                    :note="pageNote"
                    :stats="stats"
                    :workspace-tab="workspaceTab"
                    :selected-count="table.selectedIds.length"
                    :page-error="pageError"
                    :page-message="pageMessage"
                    :reports-url="resolvedReportsUrl"
                    :create-url="resolvedCreateUrl"
                    :can-create="capabilities.create"
                    @update:workspace-tab="workspaceTab = $event"
                >
                    <template #table>
                        <div class="col-12" v-if="dataState === 'loading'">
                            <div class="alert alert-info mb-0">Loading data...</div>
                        </div>
                        <div class="col-12">
                            <div class="mer-vue-filter-block">
                                <h5 class="mer-vue-filter-title">Resource filters</h5>
                                <div class="row g-2">
                                    <div class="col-xl-5 col-md-6">
                                        <input
                                            v-model="filters.search"
                                            class="form-control"
                                            type="text"
                                            placeholder="Search resource..."
                                        />
                                    </div>
                                    <div class="col-xl-2 col-md-3" v-if="statusOptions.length > 0">
                                        <select v-model="filters.status" class="form-select">
                                            <option value="">Status: all</option>
                                            <option v-for="status in statusOptions" :key="'status-' + status" :value="status">{{ status }}</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model.number="filters.per_page" class="form-select" @change="changePerPage">
                                            <option v-for="size in perPageOptions" :key="'size-' + size" :value="size">{{ size }}</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-3 col-md-6 d-flex gap-2">
                                        <button class="btn btn-primary w-100" :disabled="loading" @click="applyFilters">
                                            {{ loading ? 'Loading...' : 'Filter' }}
                                        </button>
                                        <button class="btn btn-outline-secondary w-100" :disabled="loading" @click="resetFilters">Reset</button>
                                    </div>
                                </div>

                                <div class="row g-2 mt-1" v-if="table.showAdvancedFilters">
                                    <div class="col-xl-2 col-md-3">
                                        <input v-model="filters.date_from" class="form-control" type="date" />
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <input v-model="filters.date_to" class="form-control" type="date" />
                                    </div>
                                    <div class="col-xl-4 col-md-6">
                                        <input
                                            v-model="table.smartQuery"
                                            class="form-control"
                                            type="text"
                                            placeholder="Smart search trên dữ liệu đang tải"
                                        />
                                    </div>
                                    <div class="col-xl-2 col-md-6">
                                        <select v-model="filters.sort_by" class="form-select">
                                            <option v-for="column in sortableColumns" :key="'sort-column-' + column.key" :value="column.key">
                                                sort_by: {{ column.key }}
                                            </option>
                                        </select>
                                    </div>
                                    <div class="col-xl-1 col-md-3">
                                        <select v-model="filters.sort_direction" class="form-select">
                                            <option value="asc">asc</option>
                                            <option value="desc">desc</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-1 col-md-3">
                                        <button class="btn btn-outline-primary w-100" :disabled="loading" @click="changeSortByFilter">Sort</button>
                                    </div>
                                </div>

                                <div class="d-flex flex-wrap gap-2 mt-2">
                                    <button class="btn btn-outline-primary btn-sm" @click="table.showAdvancedFilters = !table.showAdvancedFilters">
                                        {{ table.showAdvancedFilters ? 'Hide advanced' : 'Advanced filters' }}
                                    </button>
                                    <button class="btn btn-outline-secondary btn-sm" :disabled="loading" @click="fetchRows">Reload</button>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.showColumnManager = !table.showColumnManager">
                                        Column manager
                                    </button>
                                    <span class="text-muted small align-self-center">Table title: {{ pageTitle }}</span>
                                </div>
                            </div>
                        </div>

                        <div class="col-12" v-if="table.showColumnManager">
                            <div class="mer-vue-column-manager">
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <strong>Column order & visibility</strong>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.resetColumns()">Reset columns</button>
                                </div>
                                <div class="row g-2">
                                    <div class="col-lg-4 col-md-6" v-for="column in tableColumns" :key="'resource-column-' + column.key">
                                        <div class="mer-vue-column-item">
                                            <div class="form-check mb-2">
                                                <input
                                                    class="form-check-input"
                                                    type="checkbox"
                                                    :id="'resource-col-' + column.key"
                                                    :checked="!table.hiddenColumns.includes(column.key)"
                                                    @change="table.toggleColumn(column.key)"
                                                />
                                                <label class="form-check-label" :for="'resource-col-' + column.key">{{ column.label }}</label>
                                            </div>
                                            <div class="d-flex gap-1">
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'up')">Move up</button>
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'down')">Move down</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                                    <div>
                                        <h5 class="mb-0">Table: {{ pageTitle }}</h5>
                                        <small class="text-muted">Selected {{ table.selectedIds.length }} / {{ rows.length }}</small>
                                    </div>
                                    <div class="d-flex flex-wrap gap-2">
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.selectVisibleRows()">Select page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.invertVisibleRows()">Invert page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear</button>
                                        <select v-model="table.bulkAction" class="form-select form-select-sm" style="min-width: 190px;">
                                            <option value="">Bulk actions</option>
                                            <option v-if="capabilities.bulk && statusOptions.length > 0" value="set_status">Set status</option>
                                            <option v-if="capabilities.bulk" value="delete">Delete</option>
                                        </select>
                                        <select
                                            v-if="table.bulkAction === 'set_status'"
                                            v-model="table.bulkValue"
                                            class="form-select form-select-sm"
                                            style="min-width: 170px;"
                                        >
                                            <option value="">Select status</option>
                                            <option v-for="status in statusOptions" :key="'bulk-status-' + status" :value="status">{{ status }}</option>
                                        </select>
                                        <button class="btn btn-outline-danger btn-sm" :disabled="bulkLoading" @click="executeBulkAction">
                                            {{ bulkLoading ? 'Running...' : 'Apply bulk' }}
                                        </button>
                                    </div>
                                </div>
                                <div class="table-responsive">
                                    <table class="table table-hover mer-vue-table mb-0">
                                        <thead>
                                            <tr>
                                                <th style="width: 40px;">
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.allRowsSelected"
                                                        :indeterminate.prop="table.partiallySelected"
                                                        @change="onToggleAllRows"
                                                    />
                                                </th>
                                                <th
                                                    v-for="column in table.visibleColumns"
                                                    :key="'head-resource-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                    :style="column.width ? { width: column.width } : null"
                                                >
                                                    <button
                                                        v-if="column.sortable"
                                                        class="btn btn-link btn-sm p-0 text-decoration-none"
                                                        @click="onSortColumn(column.key)"
                                                    >
                                                        {{ column.label }} <span class="text-muted">{{ sortIndicator(column) }}</span>
                                                    </button>
                                                    <span v-else>{{ column.label }}</span>
                                                </th>
                                                <th class="text-end" style="width: 250px;">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="item in filteredRows" :key="'resource-row-' + item.id">
                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.selectedIds.includes(Number(item.id))"
                                                        @change="onToggleRow($event, item)"
                                                    />
                                                </td>
                                                <td
                                                    v-for="column in table.visibleColumns"
                                                    :key="'resource-cell-' + item.id + '-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                >
                                                    <template v-if="column.key === 'id'">
                                                        <code>{{ item.id }}</code>
                                                    </template>
                                                    <template v-else-if="isStatusColumn(column)">
                                                        <span :class="statusBadgeClass(cellText(item, column.key))">{{ cellText(item, column.key) || '-' }}</span>
                                                    </template>
                                                    <template v-else-if="isBooleanColumn(column)">
                                                        <span :class="statusBadgeClass(normalizeBoolean(cellRaw(item, column.key)) ? 'active' : 'inactive')">
                                                            {{ normalizeBoolean(cellRaw(item, column.key)) ? 'Yes' : 'No' }}
                                                        </span>
                                                    </template>
                                                    <template v-else-if="isCurrencyColumn(column)">
                                                        {{ formatCurrencyVnd(cellRaw(item, column.key)) }}
                                                    </template>
                                                    <template v-else-if="isNumericColumn(column)">
                                                        {{ formatInteger(cellRaw(item, column.key)) }}
                                                    </template>
                                                    <template v-else-if="isDateColumn(column)">
                                                        {{ formatDateTime(cellRaw(item, column.key)) }}
                                                    </template>
                                                    <template v-else>
                                                        <div class="text-wrap">{{ limitText(cellText(item, column.key), 140) || '-' }}</div>
                                                    </template>
                                                </td>
                                                <td class="text-end">
                                                    <div class="mer-vue-action-list">
                                                        <a v-if="hasEditUrl(item)" class="btn btn-outline-secondary btn-sm" :href="getEditUrl(item)">View</a>
                                                        <a v-if="capabilities.update && hasEditUrl(item)" class="btn btn-outline-primary btn-sm" :href="getEditUrl(item)">Edit</a>
                                                        <button
                                                            v-if="statusOptions.length > 0 && activeStatus !== '' && String(item[statusField] || '') !== activeStatus"
                                                            class="btn btn-outline-success btn-sm"
                                                            @click="setRowStatus(item, activeStatus)"
                                                        >
                                                            Active
                                                        </button>
                                                        <button
                                                            v-if="capabilities.delete"
                                                            class="btn btn-outline-danger btn-sm"
                                                            :disabled="deletingId === Number(item.id)"
                                                            @click="deleteRow(item)"
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            <tr v-if="filteredRows.length === 0">
                                                <td :colspan="table.visibleColumns.length + 2" class="mer-vue-empty">No data to display</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <div class="card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
                                    <small class="text-muted">Showing {{ filteredRows.length }} / {{ pagination.total }} rows</small>
                                    <div class="btn-group">
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page <= 1 || loading" @click="goToPage(pagination.page - 1)">Prev</button>
                                        <button class="btn btn-outline-secondary btn-sm" disabled>Page {{ pagination.page }} / {{ pagination.last_page }}</button>
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page >= pagination.last_page || loading" @click="goToPage(pagination.page + 1)">Next</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template #overview>
                        <div class="col-12 col-xl-6">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Status breakdown (current page)</h6></div>
                                <div class="card-body table-responsive">
                                    <table class="table table-sm mb-0">
                                        <thead><tr><th>Status</th><th class="text-end">Rows</th></tr></thead>
                                        <tbody>
                                            <tr v-for="row in statusRows" :key="'status-row-' + row.name">
                                                <td>{{ row.name }}</td>
                                                <td class="text-end">{{ formatInteger(row.total) }}</td>
                                            </tr>
                                            <tr v-if="statusRows.length === 0"><td colspan="2" class="mer-vue-empty">No data to display</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-6">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Table notes</h6></div>
                                <div class="card-body">
                                    <ul class="mb-0">
                                        <li>Server-side filter/sort + local smart search.</li>
                                        <li>Selection hỗ trợ chọn 1, chọn nhiều, chọn theo trang và đảo chọn.</li>
                                        <li>Column manager cho phép ẩn/hiện và đổi thứ tự cột theo workflow.</li>
                                        <li>No data message chuẩn hoá: <strong>No data to display</strong>.</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template #selection>
                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex justify-content-between align-items-center">
                                    <h6 class="mb-0">Selected rows</h6>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear selection</button>
                                </div>
                                <div class="card-body p-0">
                                    <div class="table-responsive">
                                        <table class="table table-sm mb-0">
                                            <thead><tr><th>ID</th><th>Label</th><th>Status</th><th class="text-end">Action</th></tr></thead>
                                            <tbody>
                                                <tr v-for="item in selectedRows" :key="'selected-row-' + item.id">
                                                    <td><code>{{ item.id }}</code></td>
                                                    <td>{{ cellText(item, 'name') || cellText(item, 'title') || cellText(item, 'subject') || '-' }}</td>
                                                    <td><span :class="statusBadgeClass(cellText(item, statusField))">{{ cellText(item, statusField) || '-' }}</span></td>
                                                    <td class="text-end">
                                                        <button class="btn btn-outline-danger btn-sm" @click="removeSelected(Number(item.id))">Remove</button>
                                                    </td>
                                                </tr>
                                                <tr v-if="selectedRows.length === 0"><td colspan="4" class="mer-vue-empty">No data to display</td></tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>
                </StandardListPage>
            </WorkspaceShell>
        `,
    }).mount(root)
}

function mountTaxonomyIndexPage(root: HTMLElement, config: JsonObject, options: { resource: string; title: string }): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const bulkLoading = ref(false)
            const pageError = ref('')
            const pageMessage = ref('')
            const deletingId = ref<number | null>(null)
            const workspaceTab = ref<'table' | 'overview' | 'selection'>('table')
            const resourceKey = options.resource

            const pageTitle = String(config.title || `${options.title} Manager`).trim() || `${options.title} Manager`
            const pageSubtitle =
                String(config.subtitle || '').trim() ||
                'Reusable Vue table: chọn nhiều, lọc nâng cao, sắp xếp, column manager và bulk actions qua API.'
            const pageNote = String(config.note || '').trim() || 'Reusable Table Vue + TypeScript'
            const breadcrumbs = parseBreadcrumbs(config.breadcrumbs, [
                { label: 'MER', url: String(config.dashboardUrl || '#') || '#' },
                { label: 'Blog Content' },
                { label: options.title },
            ])

            const filters = reactive({
                search: '',
                status: '',
                parent_scope: '',
                sort_by: 'id',
                sort_direction: 'desc' as SortDirection,
                page: 1,
                per_page: 20,
            })

            const pagination = reactive({
                total: 0,
                page: 1,
                per_page: 20,
                last_page: 1,
            })

            const rows = ref<JsonObject[]>([])
            const parentLookup = ref<Record<number, string>>({})
            const statusOptions = ref<string[]>([])
            const capabilities = reactive({
                create: true,
                update: true,
                delete: true,
                bulk: true,
            })

            const tableColumns: SmartTableColumn[] = [
                { key: 'id', label: 'ID', sortable: true, width: '90px' },
                { key: 'name', label: 'Name', sortable: true },
                { key: 'slug', label: 'Slug', sortable: true, visibleByDefault: false },
                { key: 'parent', label: 'Parent', sortable: false, visibleByDefault: false },
                { key: 'status', label: 'Status', sortable: true, width: '130px' },
                { key: 'created_at', label: 'Created', sortable: true, width: '140px' },
                { key: 'updated_at', label: 'Updated', sortable: true, width: '140px' },
            ]

            const table = useSmartTable<JsonObject>({
                columns: tableColumns,
                rows,
                rowId: (item) => toNumber(item.id, 0),
                initialSortBy: 'id',
                initialSortDirection: 'desc',
                storageKey: `mer.table.${options.resource}`,
            })
            const tableView = proxyRefs(table)

            const activeStatus = computed(() => {
                if (statusOptions.value.includes('active')) {
                    return 'active'
                }

                if (statusOptions.value.includes('published')) {
                    return 'published'
                }

                return statusOptions.value[0] || ''
            })

            const columnAlignClass = (column: SmartTableColumn): string => {
                if (column.align === 'end') {
                    return 'text-end'
                }

                if (column.align === 'center') {
                    return 'text-center'
                }

                return 'text-start'
            }

            const fetchParentLookup = async (): Promise<void> => {
                const list = await fetchAllResources<JsonObject>(api, options.resource)
                const lookup: Record<number, string> = {}

                list.forEach((item) => {
                    const id = toNumber(item.id, 0)
                    const name = String(item.name || '').trim()

                    if (id > 0 && name !== '') {
                        lookup[id] = name
                    }
                })

                parentLookup.value = lookup
            }

            const fetchRows = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    const query = buildQuery({
                        search: filters.search,
                        status: filters.status,
                        sort_by: filters.sort_by,
                        sort_direction: filters.sort_direction,
                        page: filters.page,
                        per_page: filters.per_page,
                    })

                    const response = await api.get(`/admin-hub/resources/${options.resource}${query}`, true)
                    const responseData = response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                    const payload = toPaginatedPayload<JsonObject>(responseData)

                    rows.value = payload.items
                    pagination.total = payload.total
                    pagination.page = payload.page
                    pagination.per_page = payload.per_page
                    pagination.last_page = payload.last_page

                    const statuses = responseData.filters?.statuses
                    if (Array.isArray(statuses)) {
                        statusOptions.value = statuses.map((value) => String(value || '').trim()).filter((value) => value !== '')
                    }

                    const resourceCapabilities = responseData.resource?.capabilities
                    if (resourceCapabilities && typeof resourceCapabilities === 'object') {
                        capabilities.create = Boolean((resourceCapabilities as JsonObject).create)
                        capabilities.update = Boolean((resourceCapabilities as JsonObject).update)
                        capabilities.delete = Boolean((resourceCapabilities as JsonObject).delete)
                        capabilities.bulk = Boolean((resourceCapabilities as JsonObject).bulk)
                    }

                    if (Object.keys(parentLookup.value).length === 0) {
                        await fetchParentLookup()
                    }
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const applyFilters = async (): Promise<void> => {
                filters.page = 1
                await fetchRows()
            }

            const resetFilters = async (): Promise<void> => {
                filters.search = ''
                filters.status = ''
                filters.parent_scope = ''
                filters.sort_by = 'id'
                filters.sort_direction = 'desc'
                filters.page = 1
                filters.per_page = 20
                table.smartQuery.value = ''
                table.clearSelection()
                table.resetBulkState()

                await fetchRows()
            }

            const goToPage = async (page: number): Promise<void> => {
                const normalized = Math.max(1, Math.min(page, pagination.last_page || 1))

                if (normalized === pagination.page) {
                    return
                }

                filters.page = normalized
                await fetchRows()
            }

            const changePerPage = async (): Promise<void> => {
                filters.page = 1
                await fetchRows()
            }

            const parentName = (item: JsonObject): string => {
                const parentId = toNumber(item.parent_id, 0)

                if (parentId <= 0) {
                    return '-'
                }

                return parentLookup.value[parentId] || `#${parentId}`
            }

            const filteredRows = computed(() => {
                const searched = applySmartSearch(rows.value as Record<string, unknown>[], table.smartQuery.value, [
                    'id',
                    'name',
                    'slug',
                    'status',
                ]) as JsonObject[]

                return searched.filter((item) => {
                    if (filters.parent_scope === 'root') {
                        return toNumber(item.parent_id, 0) <= 0
                    }

                    if (filters.parent_scope === 'child') {
                        return toNumber(item.parent_id, 0) > 0
                    }

                    return true
                })
            })

            const selectedRowMap = computed(() => {
                const map = new Map<number, JsonObject>()
                rows.value.forEach((item) => {
                    const id = toNumber(item.id, 0)

                    if (id > 0) {
                        map.set(id, item)
                    }
                })

                return map
            })

            const selectedRows = computed(() => {
                return table.selectedIds.value
                    .map((id) => selectedRowMap.value.get(id))
                    .filter((item): item is JsonObject => Boolean(item))
            })

            const statusRows = computed(() => {
                const map = new Map<string, number>()

                filteredRows.value.forEach((item) => {
                    const status = String(item.status || 'unknown').trim() || 'unknown'
                    map.set(status, (map.get(status) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
            })

            const stats = computed(() => {
                const currentRows = rows.value

                return [
                    {
                        label: 'Total',
                        value: formatInteger(pagination.total),
                        note: `Page ${pagination.page}/${Math.max(1, pagination.last_page)}`,
                        tone: 'primary',
                        icon: 'ti ti-database',
                    },
                    {
                        label: 'Filtered',
                        value: formatInteger(filteredRows.value.length),
                        note: `Current page ${formatInteger(currentRows.length)}`,
                        tone: 'info',
                        icon: 'ti ti-filter',
                    },
                    {
                        label: 'Root rows',
                        value: formatInteger(currentRows.filter((item) => toNumber(item.parent_id, 0) <= 0).length),
                        note: 'Parent scope tracking',
                        tone: 'success',
                        icon: 'ti ti-layout-hierarchy',
                    },
                    {
                        label: 'Selected',
                        value: formatInteger(table.selectedIds.value.length),
                        note: 'Bulk actions ready',
                        tone: 'warning',
                        icon: 'ti ti-checkup-list',
                    },
                ]
            })

            const deleteRow = async (item: JsonObject): Promise<void> => {
                const id = toNumber(item.id, 0)

                if (!id) {
                    pageError.value = 'Không xác định được ID để xóa.'

                    return
                }

                const confirmed = window.confirm(`Xóa bản ghi ${String(item.name || '#' + id)}?`)

                if (!confirmed) {
                    return
                }

                deletingId.value = id
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.delete(`/admin-hub/resources/${options.resource}/${id}`, true)
                    pageMessage.value = `Đã xóa bản ghi #${id}.`
                    await fetchRows()
                    await fetchParentLookup()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    deletingId.value = null
                }
            }

            const getEditUrl = (item: JsonObject): string => {
                const direct = String(item.edit_url || '').trim()

                if (direct !== '') {
                    return direct
                }

                const template = String(config.editUrlTemplate || '').trim()

                if (template !== '') {
                    return template.replace('__ID__', String(toNumber(item.id, 0)))
                }

                return '#'
            }

            const setRowStatus = async (item: JsonObject, status: string): Promise<void> => {
                const id = toNumber(item.id, 0)

                if (!id) {
                    pageError.value = 'Không xác định được ID để cập nhật trạng thái.'

                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.put(`/admin-hub/resources/${options.resource}/${id}`, { status }, true)
                    pageMessage.value = `Đã cập nhật trạng thái #${id} -> ${status}.`
                    await fetchRows()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const executeBulkAction = async (): Promise<void> => {
                if (!capabilities.bulk) {
                    pageError.value = 'Resource này không hỗ trợ bulk action.'

                    return
                }

                const action = String(table.bulkAction.value || '').trim()
                const ids = [...table.selectedIds.value]

                if (action === '') {
                    pageError.value = 'Vui lòng chọn bulk action.'

                    return
                }

                if (ids.length === 0) {
                    pageError.value = 'Vui lòng chọn ít nhất một dòng.'

                    return
                }

                const payload: JsonObject = {
                    ids,
                    action,
                }

                if (action === 'set_status') {
                    const status = String(table.bulkValue.value || '').trim()

                    if (status === '') {
                        pageError.value = 'Vui lòng chọn trạng thái mới.'

                        return
                    }

                    payload.status = status
                }

                const confirmed = window.confirm(`Thực thi ${action} cho ${ids.length} bản ghi đã chọn?`)

                if (!confirmed) {
                    return
                }

                bulkLoading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.post(`/admin-hub/resources/${options.resource}/bulk`, payload, true)
                    pageMessage.value = `Đã thực thi ${action} cho ${ids.length} bản ghi.`
                    table.clearSelection()
                    table.resetBulkState()
                    await fetchRows()
                    await fetchParentLookup()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    bulkLoading.value = false
                }
            }

            const onSortColumn = async (columnKey: string): Promise<void> => {
                table.setSort(columnKey)
                filters.sort_by = table.sortBy.value || 'id'
                filters.sort_direction = table.sortDirection.value
                filters.page = 1
                await fetchRows()
            }

            const onToggleAllRows = (event: Event): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setAllRowsSelection(checked)
            }

            const onToggleRow = (event: Event, item: JsonObject): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setRowSelection(toNumber(item.id, 0), checked)
            }

            const removeSelected = (id: number): void => {
                table.setRowSelection(id, false)
            }

            const sortIndicator = (column: SmartTableColumn): string => {
                if (!column.sortable) {
                    return ''
                }

                if (table.sortBy.value !== column.key) {
                    return '↕'
                }

                return table.sortDirection.value === 'asc' ? '↑' : '↓'
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchRows()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        rows.value = []
                        pagination.total = 0

                        return
                    }

                    await fetchRows()
                }
            )

            return {
                ...session,
                loading,
                bulkLoading,
                pageError,
                pageMessage,
                deletingId,
                workspaceTab,
                resourceKey,
                pageTitle,
                pageSubtitle,
                pageNote,
                breadcrumbs,
                statusOptions,
                activeStatus,
                capabilities,
                stats,
                filters,
                pagination,
                rows,
                filteredRows,
                selectedRows,
                statusRows,
                fetchRows,
                applyFilters,
                resetFilters,
                goToPage,
                changePerPage,
                parentName,
                deleteRow,
                setRowStatus,
                executeBulkAction,
                getEditUrl,
                table: tableView,
                tableColumns,
                columnAlignClass,
                onSortColumn,
                onToggleAllRows,
                onToggleRow,
                removeSelected,
                sortIndicator,
                statusBadgeClass,
                title: options.title,
                createUrl: String(config.createUrl || '#'),
                reportsUrl: String(config.reportsUrl || '#'),
                formatDateTime,
                formatDateOnly,
                formatInteger,
                toNumber,
            }
        },
        template: `
            <div class="row g-3 mer-vue-shell">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session (Independent)</h4>
                                    <p class="text-muted mb-0">Trang taxonomy dùng API <code>/api/v1/mer/admin-hub/resources/*</code>.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5"><input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" /></div>
                                <div class="col-md-4"><input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" /></div>
                                <div class="col-md-3">
                                    <button class="btn btn-primary w-100" :disabled="authLoading" @click="login">{{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}</button>
                                </div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <nav aria-label="breadcrumb" class="mer-vue-breadcrumb" v-if="breadcrumbs.length > 0">
                            <ol class="breadcrumb mb-0">
                                <li
                                    v-for="(crumb, index) in breadcrumbs"
                                    :key="crumb.label + '-' + index"
                                    class="breadcrumb-item"
                                    :class="{ active: index === breadcrumbs.length - 1 }"
                                >
                                    <a v-if="crumb.url && index !== breadcrumbs.length - 1" :href="crumb.url">{{ crumb.label }}</a>
                                    <span v-else>{{ crumb.label }}</span>
                                </li>
                            </ol>
                        </nav>

                        <div class="mer-vue-hero">
                            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                                <div>
                                    <div class="mer-vue-kicker">
                                        <i class="ti ti-layout-dashboard"></i>
                                        MER Admin Workspace
                                    </div>
                                    <h2 class="mer-vue-title">{{ pageTitle }}</h2>
                                    <p class="mer-vue-subtitle">{{ pageSubtitle }}</p>
                                    <div class="mer-vue-note">
                                        <i class="ti ti-sparkles"></i>
                                        {{ pageNote }}
                                    </div>
                                </div>
                                <div class="d-flex flex-wrap gap-2">
                                    <a class="btn btn-outline-secondary btn-sm" :href="reportsUrl">Reports</a>
                                    <a v-if="capabilities.create" class="btn btn-primary btn-sm" :href="createUrl">Create</a>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-md-6 col-xl-3" v-for="card in stats" :key="card.label">
                        <div class="mer-vue-stat" :class="'is-' + card.tone">
                            <div class="mer-vue-stat-label">
                                <i :class="card.icon"></i>
                                <span>{{ card.label }}</span>
                            </div>
                            <div class="mer-vue-stat-value">{{ card.value }}</div>
                            <div class="mer-vue-stat-note">{{ card.note }}</div>
                        </div>
                    </div>

                    <div class="col-12">
                        <div class="mer-vue-tabs">
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'table' }" @click="workspaceTab = 'table'">Table</button>
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'overview' }" @click="workspaceTab = 'overview'">Overview</button>
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'selection' }" @click="workspaceTab = 'selection'">
                                Selected ({{ table.selectedIds.length }})
                            </button>
                        </div>
                    </div>

                    <div class="col-12" v-if="pageError"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
                    <div class="col-12" v-if="pageMessage"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>

                    <template v-if="workspaceTab === 'table'">
                        <div class="col-12">
                            <div class="mer-vue-filter-block">
                                <h5 class="mer-vue-filter-title">{{ title }} filters</h5>
                                <div class="row g-2">
                                    <div class="col-xl-4 col-md-6">
                                        <input v-model="filters.search" class="form-control" type="text" placeholder="Search name / slug / description" />
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model="filters.status" class="form-select">
                                            <option value="">Status: all</option>
                                            <option v-for="status in statusOptions" :key="'status-filter-' + status" :value="status">{{ status }}</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model="filters.parent_scope" class="form-select">
                                            <option value="">Parent: all</option>
                                            <option value="root">Root only</option>
                                            <option value="child">Child only</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model.number="filters.per_page" class="form-select" @change="changePerPage">
                                            <option :value="10">10</option>
                                            <option :value="20">20</option>
                                            <option :value="50">50</option>
                                            <option :value="100">100</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-9 d-flex gap-2">
                                        <button class="btn btn-primary w-100" :disabled="loading" @click="applyFilters">
                                            {{ loading ? 'Loading...' : 'Filter' }}
                                        </button>
                                        <button class="btn btn-outline-secondary w-100" :disabled="loading" @click="resetFilters">Reset</button>
                                    </div>
                                </div>

                                <div class="row g-2 mt-1" v-if="table.showAdvancedFilters">
                                    <div class="col-xl-4 col-md-6">
                                        <input
                                            v-model="table.smartQuery"
                                            class="form-control"
                                            type="text"
                                            placeholder="Smart search trên dữ liệu đang tải (không gọi API)"
                                        />
                                    </div>
                                    <div class="col-xl-4 col-md-6">
                                        <select v-model="filters.sort_by" class="form-select">
                                            <option value="id">sort_by: id</option>
                                            <option value="name">sort_by: name</option>
                                            <option value="slug">sort_by: slug</option>
                                            <option value="status">sort_by: status</option>
                                            <option value="created_at">sort_by: created_at</option>
                                            <option value="updated_at">sort_by: updated_at</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-6">
                                        <select v-model="filters.sort_direction" class="form-select">
                                            <option value="asc">asc</option>
                                            <option value="desc">desc</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-6">
                                        <button class="btn btn-outline-primary w-100" :disabled="loading" @click="applyFilters">Apply sort</button>
                                    </div>
                                </div>

                                <div class="d-flex flex-wrap gap-2 mt-2">
                                    <button class="btn btn-outline-primary btn-sm" @click="table.showAdvancedFilters = !table.showAdvancedFilters">
                                        {{ table.showAdvancedFilters ? 'Hide advanced' : 'Advanced filters' }}
                                    </button>
                                    <button class="btn btn-outline-secondary btn-sm" :disabled="loading" @click="fetchRows">Reload</button>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.showColumnManager = !table.showColumnManager">
                                        Column manager
                                    </button>
                                    <span class="text-muted small align-self-center">Table title: {{ title }} list</span>
                                </div>
                            </div>
                        </div>

                        <div class="col-12" v-if="table.showColumnManager">
                            <div class="mer-vue-column-manager">
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <strong>Column order & visibility</strong>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.resetColumns()">Reset columns</button>
                                </div>
                                <div class="row g-2">
                                    <div class="col-lg-4 col-md-6" v-for="column in tableColumns" :key="'column-manager-' + column.key">
                                        <div class="mer-vue-column-item">
                                            <div class="form-check mb-2">
                                                <input
                                                    class="form-check-input"
                                                    type="checkbox"
                                                    :id="'col-' + column.key + '-' + title"
                                                    :checked="!table.hiddenColumns.includes(column.key)"
                                                    @change="table.toggleColumn(column.key)"
                                                />
                                                <label class="form-check-label" :for="'col-' + column.key + '-' + title">{{ column.label }}</label>
                                            </div>
                                            <div class="d-flex gap-1">
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'up')">Move up</button>
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'down')">Move down</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                                    <div>
                                        <h5 class="mb-0">Table: {{ title }}</h5>
                                        <small class="text-muted">Selected {{ table.selectedIds.length }} / {{ rows.length }}</small>
                                    </div>
                                    <div class="d-flex flex-wrap gap-2">
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.selectVisibleRows()">Select page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.invertVisibleRows()">Invert page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear</button>
                                        <select v-model="table.bulkAction" class="form-select form-select-sm" style="min-width: 190px;">
                                            <option value="">Bulk actions</option>
                                            <option v-if="capabilities.bulk && statusOptions.length > 0" value="set_status">Set status</option>
                                            <option v-if="capabilities.bulk" value="delete">Delete</option>
                                        </select>
                                        <select
                                            v-if="table.bulkAction === 'set_status'"
                                            v-model="table.bulkValue"
                                            class="form-select form-select-sm"
                                            style="min-width: 170px;"
                                        >
                                            <option value="">Select status</option>
                                            <option v-for="status in statusOptions" :key="'bulk-status-' + status" :value="status">{{ status }}</option>
                                        </select>
                                        <button class="btn btn-outline-danger btn-sm" :disabled="bulkLoading" @click="executeBulkAction">
                                            {{ bulkLoading ? 'Running...' : 'Apply bulk' }}
                                        </button>
                                    </div>
                                </div>
                                <div class="table-responsive">
                                    <table class="table table-hover mer-vue-table mb-0">
                                        <thead>
                                            <tr>
                                                <th style="width: 40px;">
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.allRowsSelected"
                                                        :indeterminate.prop="table.partiallySelected"
                                                        @change="onToggleAllRows"
                                                    />
                                                </th>
                                                <th
                                                    v-for="column in table.visibleColumns"
                                                    :key="'head-' + title + '-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                    :style="column.width ? { width: column.width } : null"
                                                >
                                                    <button
                                                        v-if="column.sortable"
                                                        class="btn btn-link btn-sm p-0 text-decoration-none"
                                                        @click="onSortColumn(column.key)"
                                                    >
                                                        {{ column.label }} <span class="text-muted">{{ sortIndicator(column) }}</span>
                                                    </button>
                                                    <span v-else>{{ column.label }}</span>
                                                </th>
                                                <th class="text-end" style="width: 240px;">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="item in filteredRows" :key="title + '-row-' + item.id">
                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.selectedIds.includes(Number(item.id))"
                                                        @change="onToggleRow($event, item)"
                                                    />
                                                </td>
                                                <td
                                                    v-for="column in table.visibleColumns"
                                                    :key="'cell-' + title + '-' + item.id + '-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                >
                                                    <template v-if="column.key === 'id'">
                                                        <code>{{ item.id }}</code>
                                                    </template>
                                                    <template v-else-if="column.key === 'name'">
                                                        <div class="fw-semibold text-wrap">{{ item.name || '-' }}</div>
                                                        <small class="text-muted" v-if="item.description">{{ item.description }}</small>
                                                    </template>
                                                    <template v-else-if="column.key === 'slug'">
                                                        <code>{{ item.slug || '-' }}</code>
                                                    </template>
                                                    <template v-else-if="column.key === 'parent'">
                                                        {{ parentName(item) }}
                                                    </template>
                                                    <template v-else-if="column.key === 'status'">
                                                        <span :class="statusBadgeClass(item.status)">{{ item.status || '-' }}</span>
                                                    </template>
                                                    <template v-else-if="column.key === 'created_at'">
                                                        {{ formatDateOnly(item.created_at) }}
                                                    </template>
                                                    <template v-else-if="column.key === 'updated_at'">
                                                        {{ formatDateOnly(item.updated_at || item.created_at) }}
                                                    </template>
                                                </td>
                                                <td class="text-end">
                                                    <div class="mer-vue-action-list">
                                                        <a class="btn btn-outline-secondary btn-sm" :href="getEditUrl(item)">View</a>
                                                        <a v-if="capabilities.update" class="btn btn-outline-primary btn-sm" :href="getEditUrl(item)">Edit</a>
                                                        <button
                                                            v-if="statusOptions.length > 0 && activeStatus !== '' && item.status !== activeStatus"
                                                            class="btn btn-outline-success btn-sm"
                                                            @click="setRowStatus(item, activeStatus)"
                                                        >
                                                            Active
                                                        </button>
                                                        <button
                                                            v-if="capabilities.delete"
                                                            class="btn btn-outline-danger btn-sm"
                                                            :disabled="deletingId === Number(item.id)"
                                                            @click="deleteRow(item)"
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            <tr v-if="filteredRows.length === 0">
                                                <td :colspan="table.visibleColumns.length + 2" class="mer-vue-empty">No data to display</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <div class="card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
                                    <small class="text-muted">Showing {{ filteredRows.length }} / {{ pagination.total }} rows</small>
                                    <div class="btn-group">
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page <= 1 || loading" @click="goToPage(pagination.page - 1)">Prev</button>
                                        <button class="btn btn-outline-secondary btn-sm" disabled>Page {{ pagination.page }} / {{ pagination.last_page }}</button>
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page >= pagination.last_page || loading" @click="goToPage(pagination.page + 1)">Next</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template v-if="workspaceTab === 'overview'">
                        <div class="col-12 col-xl-6">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Status breakdown (current page)</h6></div>
                                <div class="card-body table-responsive">
                                    <table class="table table-sm mb-0">
                                        <thead><tr><th>Status</th><th class="text-end">Rows</th></tr></thead>
                                        <tbody>
                                            <tr v-for="row in statusRows" :key="'status-row-' + row.name">
                                                <td>{{ row.name }}</td>
                                                <td class="text-end">{{ formatInteger(row.total) }}</td>
                                            </tr>
                                            <tr v-if="statusRows.length === 0"><td colspan="2" class="mer-vue-empty">No data to display</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-6">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Table notes</h6></div>
                                <div class="card-body">
                                    <ul class="mb-0">
                                        <li>Server-side filter/sort + local smart search.</li>
                                        <li>Column manager áp dụng cho toàn bộ taxonomy pages.</li>
                                        <li>Bulk dùng endpoint chuẩn: <code>/admin-hub/resources/{{ resourceKey }}/bulk</code>.</li>
                                        <li>No data message chuẩn hoá: <strong>No data to display</strong>.</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template v-if="workspaceTab === 'selection'">
                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex justify-content-between align-items-center">
                                    <h6 class="mb-0">Selected rows</h6>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear selection</button>
                                </div>
                                <div class="card-body p-0">
                                    <div class="table-responsive">
                                        <table class="table table-sm mb-0">
                                            <thead><tr><th>ID</th><th>Name</th><th>Status</th><th class="text-end">Created</th><th class="text-end">Action</th></tr></thead>
                                            <tbody>
                                                <tr v-for="item in selectedRows" :key="'selected-' + title + '-' + item.id">
                                                    <td><code>{{ item.id }}</code></td>
                                                    <td>{{ item.name || '-' }}</td>
                                                    <td><span :class="statusBadgeClass(item.status)">{{ item.status || '-' }}</span></td>
                                                    <td class="text-end">{{ formatDateOnly(item.created_at) }}</td>
                                                    <td class="text-end">
                                                        <button class="btn btn-outline-danger btn-sm" @click="removeSelected(Number(item.id))">Remove</button>
                                                    </td>
                                                </tr>
                                                <tr v-if="selectedRows.length === 0"><td colspan="5" class="mer-vue-empty">No data to display</td></tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>
                </template>
            </div>
        `,
    }).mount(root)
}

function mountTaxonomyReportsPage(
    root: HTMLElement,
    config: JsonObject,
    options: {
        resource: string
        linkResource: string
        idField: string
        title: string
    }
): void {
    const api = buildApiClient(config)

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const pageError = ref('')
            const period = ref(30)
            const resources = ref<JsonObject[]>([])
            const links = ref<JsonObject[]>([])

            const periodOptions = [7, 30, 90, 365]

            const startDate = computed(() => {
                const date = new Date()
                date.setDate(date.getDate() - Number(period.value || 30))
                date.setHours(0, 0, 0, 0)

                return date
            })

            const resourceById = computed(() => {
                const map = new Map<number, JsonObject>()
                resources.value.forEach((item) => {
                    const id = toNumber(item.id, 0)

                    if (id > 0) {
                        map.set(id, item)
                    }
                })

                return map
            })

            const childCountById = computed(() => {
                const map = new Map<number, number>()

                resources.value.forEach((item) => {
                    const parentId = toNumber(item.parent_id, 0)

                    if (parentId > 0) {
                        map.set(parentId, (map.get(parentId) || 0) + 1)
                    }
                })

                return map
            })

            const postCountById = computed(() => {
                const map = new Map<number, number>()

                links.value.forEach((item) => {
                    const id = toNumber(item[options.idField], 0)

                    if (id > 0) {
                        map.set(id, (map.get(id) || 0) + 1)
                    }
                })

                return map
            })

            const stats = computed(() => {
                const total = resources.value.length
                const published = resources.value.filter((item) => String(item.status || '') === 'published').length
                const draft = resources.value.filter((item) => String(item.status || '') === 'draft').length
                const pending = resources.value.filter((item) => String(item.status || '') === 'pending').length

                const withPosts = resources.value.filter((item) => postCountById.value.get(toNumber(item.id, 0)) || 0).length
                const root = resources.value.filter((item) => toNumber(item.parent_id, 0) <= 0).length
                const withChildren = resources.value.filter((item) => (childCountById.value.get(toNumber(item.id, 0)) || 0) > 0).length

                const newInPeriod = resources.value.filter((item) => {
                    const date = toDate(item.created_at)

                    return Boolean(date && date.getTime() >= startDate.value.getTime())
                }).length

                return {
                    total,
                    published,
                    draft,
                    pending,
                    with_posts: withPosts,
                    without_posts: Math.max(total - withPosts, 0),
                    root,
                    with_children: withChildren,
                    new_in_period: newInPeriod,
                    post_links_total: links.value.length,
                }
            })

            const trendRows = computed(() => {
                const map = new Map<string, number>()

                resources.value.forEach((item) => {
                    const date = toDate(item.created_at)

                    if (!date || date.getTime() < startDate.value.getTime()) {
                        return
                    }

                    const key = date.toISOString().slice(0, 10)
                    map.set(key, (map.get(key) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([date, total]) => ({ date, total }))
                    .sort((left, right) => left.date.localeCompare(right.date))
            })

            const statusRows = computed(() => {
                const map = new Map<string, number>()

                resources.value.forEach((item) => {
                    const status = String(item.status || 'unknown').trim() || 'unknown'
                    map.set(status, (map.get(status) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([status, total]) => ({ status, total }))
                    .sort((left, right) => right.total - left.total)
            })

            const topResources = computed(() => {
                return [...resources.value]
                    .map((item) => ({
                        ...item,
                        post_count: postCountById.value.get(toNumber(item.id, 0)) || 0,
                    }))
                    .sort((left, right) => toNumber(right.post_count, 0) - toNumber(left.post_count, 0))
                    .slice(0, 10)
            })

            const topParents = computed(() => {
                return [...resources.value]
                    .map((item) => ({
                        ...item,
                        children_count: childCountById.value.get(toNumber(item.id, 0)) || 0,
                    }))
                    .sort((left, right) => toNumber(right.children_count, 0) - toNumber(left.children_count, 0))
                    .slice(0, 8)
            })

            const recentResources = computed(() => {
                return [...resources.value]
                    .map((item) => ({
                        ...item,
                        post_count: postCountById.value.get(toNumber(item.id, 0)) || 0,
                    }))
                    .sort((left, right) => {
                        const leftDate = toDate((left as JsonObject).created_at)?.getTime() || 0
                        const rightDate = toDate((right as JsonObject).created_at)?.getTime() || 0

                        return rightDate - leftDate
                    })
                    .slice(0, 10)
            })

            const orphanRoots = computed(() => {
                return resources.value
                    .filter((item) => toNumber(item.parent_id, 0) <= 0)
                    .filter((item) => (postCountById.value.get(toNumber(item.id, 0)) || 0) === 0)
                    .sort((left, right) => {
                        const leftDate = toDate((left as JsonObject).created_at)?.getTime() || 0
                        const rightDate = toDate((right as JsonObject).created_at)?.getTime() || 0

                        return rightDate - leftDate
                    })
                    .slice(0, 8)
            })

            const parentName = (item: JsonObject): string => {
                const parentId = toNumber(item.parent_id, 0)

                if (parentId <= 0) {
                    return '-'
                }

                const parent = resourceById.value.get(parentId)

                return parent ? String(parent.name || `#${parentId}`) : `#${parentId}`
            }

            const editUrl = (item: JsonObject): string => {
                const direct = String(item.edit_url || '').trim()

                if (direct !== '') {
                    return direct
                }

                const template = String(config.editUrlTemplate || '').trim()

                if (template !== '') {
                    return template.replace('__ID__', String(toNumber(item.id, 0)))
                }

                return '#'
            }

            const loadReport = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''

                try {
                    const [resourceItems, linkItems] = await Promise.all([
                        fetchAllResources<JsonObject>(api, options.resource),
                        fetchAllResources<JsonObject>(api, options.linkResource),
                    ])

                    resources.value = resourceItems
                    links.value = linkItems
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await loadReport()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        resources.value = []
                        links.value = []

                        return
                    }

                    await loadReport()
                }
            )

            return {
                ...session,
                loading,
                pageError,
                period,
                periodOptions,
                stats,
                trendRows,
                statusRows,
                topResources,
                topParents,
                recentResources,
                orphanRoots,
                loadReport,
                parentName,
                editUrl,
                title: options.title,
                formatInteger,
                formatDateOnly,
            }
        },
        template: `
            <div class="row g-3">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session (Independent)</h4>
                                    <p class="text-muted mb-0">Reports chạy từ API namespace MER, không đọc dữ liệu blade server-side.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5"><input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" /></div>
                                <div class="col-md-4"><input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" /></div>
                                <div class="col-md-3">
                                    <button class="btn btn-primary w-100" :disabled="authLoading" @click="login">{{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}</button>
                                </div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <div class="card">
                            <div class="card-body d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h5 class="mb-1">{{ title }} Reports (Vue + TS)</h5>
                                    <p class="text-muted mb-0">Nguồn API: <code>/api/v1/mer/admin-hub/resources/*</code></p>
                                </div>
                                <div class="d-flex gap-2">
                                    <select v-model.number="period" class="form-select form-select-sm" style="width: 180px;">
                                        <option v-for="value in periodOptions" :key="value" :value="value">Last {{ value }} days</option>
                                    </select>
                                    <button class="btn btn-outline-primary btn-sm" :disabled="loading" @click="loadReport">{{ loading ? 'Đang tải...' : 'Refresh' }}</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div v-if="pageError" class="col-12"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>

                    <div class="col-12 col-md-6 col-xl-3"><div class="card h-100"><div class="card-body"><div class="text-muted small">Total</div><div class="h3 mb-0">{{ formatInteger(stats.total) }}</div></div></div></div>
                    <div class="col-12 col-md-6 col-xl-3"><div class="card h-100"><div class="card-body"><div class="text-muted small">Published</div><div class="h3 mb-0">{{ formatInteger(stats.published) }}</div></div></div></div>
                    <div class="col-12 col-md-6 col-xl-3"><div class="card h-100"><div class="card-body"><div class="text-muted small">With Posts</div><div class="h3 mb-0">{{ formatInteger(stats.with_posts) }}</div></div></div></div>
                    <div class="col-12 col-md-6 col-xl-3"><div class="card h-100"><div class="card-body"><div class="text-muted small">Post Links</div><div class="h3 mb-0">{{ formatInteger(stats.post_links_total) }}</div></div></div></div>

                    <div class="col-12 col-xl-6">
                        <div class="card h-100"><div class="card-header"><h6 class="mb-0">Creation Trend</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0"><thead><tr><th>Date</th><th class="text-end">Total</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in trendRows" :key="item.date"><td>{{ item.date }}</td><td class="text-end">{{ formatInteger(item.total) }}</td></tr>
                                        <tr v-if="trendRows.length === 0"><td colspan="2" class="text-center text-muted py-2">Không có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-6">
                        <div class="card h-100"><div class="card-header"><h6 class="mb-0">Status Breakdown</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0"><thead><tr><th>Status</th><th class="text-end">Total</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in statusRows" :key="item.status"><td>{{ item.status }}</td><td class="text-end">{{ formatInteger(item.total) }}</td></tr>
                                        <tr v-if="statusRows.length === 0"><td colspan="2" class="text-center text-muted py-2">Không có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-6">
                        <div class="card h-100"><div class="card-header"><h6 class="mb-0">Top by Post Usage</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0"><thead><tr><th>Name</th><th>Status</th><th class="text-end">Posts</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in topResources" :key="'top-' + item.id">
                                            <td><a :href="editUrl(item)" class="text-decoration-none fw-semibold">{{ item.name || '-' }}</a></td>
                                            <td>{{ item.status || '-' }}</td>
                                            <td class="text-end">{{ formatInteger(item.post_count || 0) }}</td>
                                        </tr>
                                        <tr v-if="topResources.length === 0"><td colspan="3" class="text-center text-muted py-2">Không có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-6">
                        <div class="card h-100"><div class="card-header"><h6 class="mb-0">Parent Nodes by Children</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0"><thead><tr><th>Name</th><th class="text-end">Children</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in topParents" :key="'parent-' + item.id">
                                            <td><a :href="editUrl(item)" class="text-decoration-none fw-semibold">{{ item.name || '-' }}</a></td>
                                            <td class="text-end">{{ formatInteger(item.children_count || 0) }}</td>
                                        </tr>
                                        <tr v-if="topParents.length === 0"><td colspan="2" class="text-center text-muted py-2">Không có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-7">
                        <div class="card h-100"><div class="card-header"><h6 class="mb-0">Recent Items</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0"><thead><tr><th>Name</th><th>Parent</th><th>Status</th><th class="text-end">Posts</th><th class="text-end">Created</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in recentResources" :key="'recent-' + item.id">
                                            <td><a :href="editUrl(item)" class="text-decoration-none fw-semibold">{{ item.name || '-' }}</a></td>
                                            <td>{{ parentName(item) }}</td>
                                            <td>{{ item.status || '-' }}</td>
                                            <td class="text-end">{{ formatInteger(item.post_count || 0) }}</td>
                                            <td class="text-end">{{ formatDateOnly(item.created_at) }}</td>
                                        </tr>
                                        <tr v-if="recentResources.length === 0"><td colspan="5" class="text-center text-muted py-2">Không có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-xl-5">
                        <div class="card h-100"><div class="card-header"><h6 class="mb-0">Unused Root Items</h6></div>
                            <div class="card-body table-responsive">
                                <table class="table table-sm mb-0"><thead><tr><th>Name</th><th>Status</th><th class="text-end">Created</th></tr></thead>
                                    <tbody>
                                        <tr v-for="item in orphanRoots" :key="'orphan-' + item.id">
                                            <td><a :href="editUrl(item)" class="text-decoration-none fw-semibold">{{ item.name || '-' }}</a></td>
                                            <td>{{ item.status || '-' }}</td>
                                            <td class="text-end">{{ formatDateOnly(item.created_at) }}</td>
                                        </tr>
                                        <tr v-if="orphanRoots.length === 0"><td colspan="3" class="text-center text-muted py-2">Không có dữ liệu.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </template>
            </div>
        `,
    }).mount(root)
}

function mountCustomersPage(root: HTMLElement, config: JsonObject): void {
    const api = buildApiClient(config)
    ensureMerVueWorkspaceStyles()

    createApp({
        setup() {
            const session = useMerAdminSession(api)
            const loading = ref(false)
            const bulkLoading = ref(false)
            const deletingId = ref<number | null>(null)
            const pageError = ref('')
            const pageMessage = ref('')
            const workspaceTab = ref<'table' | 'overview' | 'selection'>('table')
            const bulkAffiliateNote = ref('')

            const pageTitle = String(config.title || 'Customers').trim() || 'Customers'
            const pageSubtitle =
                String(config.subtitle || '').trim() ||
                'Workspace quản lý khách hàng chuyên nghiệp với filter thông minh, bảng dữ liệu rõ ràng và bulk actions.'
            const pageNote = String(config.note || '').trim() || 'Customer filters + Smart Table + API-first'
            const breadcrumbs = parseBreadcrumbs(config.breadcrumbs, [
                { label: 'MER', url: String(config.dashboardUrl || '#') || '#' },
                { label: 'Customers & Contact' },
                { label: 'Customers' },
            ])

            const defaultStatuses = ['active', 'inactive']
            const defaultRoles = ['customer', 'affiliate', 'admin']
            const defaultAffiliateStatuses = ['inactive', 'pending', 'active', 'rejected']
            const defaultSorts = [
                'id',
                'email',
                'first_name',
                'last_name',
                'status',
                'role',
                'affiliate_status',
                'orders_count',
                'total_spent',
                'created_at',
                'updated_at',
            ]
            const defaultSortDirections: SortDirection[] = ['asc', 'desc']

            const filters = reactive({
                search: '',
                status: '',
                role: '',
                affiliate_status: '',
                city: '',
                created_from: '',
                created_to: '',
                sort_by: 'id',
                sort_direction: 'desc' as SortDirection,
                page: 1,
                per_page: 20,
            })

            const pagination = reactive({
                total: 0,
                page: 1,
                per_page: 20,
                last_page: 1,
            })

            const customers = ref<CustomerItem[]>([])
            const summary = reactive({
                total: 0,
                active: 0,
                inactive: 0,
                affiliate_active: 0,
                affiliate_pending: 0,
                new_today: 0,
                new_7_days: 0,
            })

            const statusOptions = ref<string[]>([...defaultStatuses])
            const roleOptions = ref<string[]>([...defaultRoles])
            const affiliateStatusOptions = ref<string[]>([...defaultAffiliateStatuses])
            const sortOptions = ref<string[]>([...defaultSorts])
            const sortDirectionOptions = ref<SortDirection[]>([...defaultSortDirections])

            const tableColumns: SmartTableColumn[] = [
                { key: 'id', label: 'ID', sortable: true, width: '90px' },
                { key: 'full_name', label: 'Customer', sortable: true, width: '220px' },
                { key: 'email', label: 'Email', sortable: true, width: '220px' },
                { key: 'phone_number', label: 'Phone', sortable: false, visibleByDefault: false, width: '140px' },
                { key: 'city', label: 'City', sortable: false, width: '140px' },
                { key: 'status', label: 'Status', sortable: true, width: '120px' },
                { key: 'role', label: 'Role', sortable: true, width: '120px' },
                { key: 'affiliate_status', label: 'Affiliate', sortable: true, width: '130px' },
                { key: 'orders_count', label: 'Orders', sortable: true, align: 'end', width: '110px' },
                { key: 'total_spent', label: 'Total Spent', sortable: true, align: 'end', width: '140px' },
                { key: 'created_at', label: 'Created', sortable: true, width: '140px' },
                { key: 'updated_at', label: 'Updated', sortable: true, visibleByDefault: false, width: '140px' },
            ]

            const table = useSmartTable<CustomerItem>({
                columns: tableColumns,
                rows: customers,
                rowId: (item) => toNumber(item.id, 0),
                initialSortBy: 'id',
                initialSortDirection: 'desc',
                storageKey: 'mer.table.customers',
            })
            const tableView = proxyRefs(table)

            const customerName = (customer: CustomerItem): string => {
                const fullName = String(customer.full_name || '').trim()

                if (fullName !== '') {
                    return fullName
                }

                const fallback = `${String(customer.first_name || '').trim()} ${String(customer.last_name || '').trim()}`.trim()

                if (fallback !== '') {
                    return fallback
                }

                return String(customer.email || `#${customer.id}`).trim()
            }

            const columnAlignClass = (column: SmartTableColumn): string => {
                if (column.align === 'end') {
                    return 'text-end'
                }

                if (column.align === 'center') {
                    return 'text-center'
                }

                return 'text-start'
            }

            const normalizeStringArray = (value: unknown, fallback: string[]): string[] => {
                if (!Array.isArray(value)) {
                    return [...fallback]
                }

                const normalized = value
                    .map((item) => String(item || '').trim())
                    .filter((item) => item !== '')

                return normalized.length > 0 ? normalized : [...fallback]
            }

            const columnToSortField = (columnKey: string): string => {
                if (columnKey === 'full_name') {
                    return 'first_name'
                }

                if (sortOptions.value.includes(columnKey)) {
                    return columnKey
                }

                return ''
            }

            const sortFieldToColumn = (sortField: string): string => {
                if (sortField === 'first_name' || sortField === 'last_name') {
                    return 'full_name'
                }

                if (tableColumns.some((column) => column.key === sortField)) {
                    return sortField
                }

                return 'id'
            }

            const syncTableSortFromFilters = (): void => {
                table.sortBy.value = sortFieldToColumn(String(filters.sort_by || 'id'))
                table.sortDirection.value = filters.sort_direction === 'asc' ? 'asc' : 'desc'
            }

            const customerSortValue = (customer: CustomerItem, key: string): unknown => {
                if (key === 'id') {
                    return toNumber(customer.id, 0)
                }

                if (key === 'full_name') {
                    return customerName(customer)
                }

                if (key === 'orders_count') {
                    return toNumber(customer.orders_count, 0)
                }

                if (key === 'total_spent') {
                    return toNumber(customer.total_spent, 0)
                }

                if (key === 'created_at') {
                    return customer.created_at || ''
                }

                if (key === 'updated_at') {
                    return customer.updated_at || customer.created_at || ''
                }

                return (customer as JsonObject)[key]
            }

            const filteredCustomers = computed(() => {
                const searched = applySmartSearch(
                    customers.value as unknown as Record<string, unknown>[],
                    table.smartQuery.value,
                    [
                        'id',
                        'email',
                        'first_name',
                        'last_name',
                        'full_name',
                        'phone_number',
                        'city',
                        'status',
                        'role',
                        'affiliate_status',
                        'referral_code',
                    ]
                ) as unknown as CustomerItem[]

                const cityQuery = String(filters.city || '').trim().toLowerCase()
                const fromDate = filters.created_from !== '' ? toDate(`${filters.created_from}T00:00:00`) : null
                const toDateValue = filters.created_to !== '' ? toDate(`${filters.created_to}T23:59:59`) : null

                const scoped = searched.filter((customer) => {
                    if (cityQuery !== '') {
                        const city = String(customer.city || '').trim().toLowerCase()

                        if (!city.includes(cityQuery)) {
                            return false
                        }
                    }

                    if (!fromDate && !toDateValue) {
                        return true
                    }

                    const createdDate = toDate(customer.created_at)

                    if (!createdDate) {
                        return false
                    }

                    if (fromDate && createdDate.getTime() < fromDate.getTime()) {
                        return false
                    }

                    if (toDateValue && createdDate.getTime() > toDateValue.getTime()) {
                        return false
                    }

                    return true
                })

                return sortRowsBy(
                    scoped as unknown as Record<string, unknown>[],
                    table.sortBy.value,
                    table.sortDirection.value,
                    (row, key) => customerSortValue(row as unknown as CustomerItem, key)
                ) as unknown as CustomerItem[]
            })

            const selectedCustomerMap = computed(() => {
                const map = new Map<number, CustomerItem>()
                customers.value.forEach((customer) => {
                    const id = toNumber(customer.id, 0)

                    if (id > 0) {
                        map.set(id, customer)
                    }
                })

                return map
            })

            const selectedCustomers = computed(() => {
                return table.selectedIds.value
                    .map((id) => selectedCustomerMap.value.get(id))
                    .filter((customer): customer is CustomerItem => Boolean(customer))
            })

            const statusRows = computed(() => {
                const map = new Map<string, number>()

                filteredCustomers.value.forEach((customer) => {
                    const key = String(customer.status || 'unknown').trim() || 'unknown'
                    map.set(key, (map.get(key) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
            })

            const roleRows = computed(() => {
                const map = new Map<string, number>()

                filteredCustomers.value.forEach((customer) => {
                    const key = String(customer.role || 'unknown').trim() || 'unknown'
                    map.set(key, (map.get(key) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
            })

            const topCities = computed(() => {
                const map = new Map<string, number>()

                filteredCustomers.value.forEach((customer) => {
                    const city = String(customer.city || '').trim()

                    if (city === '') {
                        return
                    }

                    map.set(city, (map.get(city) || 0) + 1)
                })

                return [...map.entries()]
                    .map(([name, total]) => ({ name, total }))
                    .sort((left, right) => right.total - left.total)
                    .slice(0, 10)
            })

            const stats = computed(() => {
                return [
                    {
                        label: 'Total customers',
                        value: formatInteger(summary.total || pagination.total),
                        note: `Active ${formatInteger(summary.active)} | Inactive ${formatInteger(summary.inactive)}`,
                        tone: 'primary',
                        icon: 'ti ti-users',
                    },
                    {
                        label: 'Affiliate active',
                        value: formatInteger(summary.affiliate_active),
                        note: `Pending ${formatInteger(summary.affiliate_pending)}`,
                        tone: 'success',
                        icon: 'ti ti-rosette-discount-check',
                    },
                    {
                        label: 'New customers',
                        value: formatInteger(summary.new_7_days),
                        note: `Today ${formatInteger(summary.new_today)}`,
                        tone: 'info',
                        icon: 'ti ti-calendar-event',
                    },
                    {
                        label: 'Selected rows',
                        value: formatInteger(table.selectedIds.value.length),
                        note: `Filtered ${formatInteger(filteredCustomers.value.length)}`,
                        tone: 'warning',
                        icon: 'ti ti-checkup-list',
                    },
                ]
            })

            const applySummary = (payload: unknown): void => {
                const data = payload && typeof payload === 'object' ? (payload as JsonObject) : {}

                summary.total = toNumber(data.total, pagination.total)
                summary.active = toNumber(data.active, 0)
                summary.inactive = toNumber(data.inactive, 0)
                summary.affiliate_active = toNumber(data.affiliate_active, 0)
                summary.affiliate_pending = toNumber(data.affiliate_pending, 0)
                summary.new_today = toNumber(data.new_today, 0)
                summary.new_7_days = toNumber(data.new_7_days, 0)
            }

            const applyFilterOptions = (payload: unknown): void => {
                const data = payload && typeof payload === 'object' ? (payload as JsonObject) : {}

                statusOptions.value = normalizeStringArray(data.statuses, defaultStatuses)
                roleOptions.value = normalizeStringArray(data.roles, defaultRoles)
                affiliateStatusOptions.value = normalizeStringArray(data.affiliate_statuses, defaultAffiliateStatuses)
                sortOptions.value = normalizeStringArray(data.sorts, defaultSorts)

                const normalizedDirections = normalizeStringArray(data.sort_directions, defaultSortDirections)
                const supportedDirections = normalizedDirections.filter(
                    (direction): direction is SortDirection => direction === 'asc' || direction === 'desc'
                )

                sortDirectionOptions.value = supportedDirections.length > 0 ? supportedDirections : [...defaultSortDirections]

                if (!sortOptions.value.includes(filters.sort_by)) {
                    filters.sort_by = 'id'
                }

                if (!sortDirectionOptions.value.includes(filters.sort_direction)) {
                    filters.sort_direction = 'desc'
                }
            }

            const fetchCustomers = async (): Promise<void> => {
                if (!session.isAuthenticated.value) {
                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    const query = buildQuery({
                        search: filters.search,
                        status: filters.status,
                        role: filters.role,
                        affiliate_status: filters.affiliate_status,
                        sort_by: filters.sort_by,
                        sort_direction: filters.sort_direction,
                        page: filters.page,
                        per_page: filters.per_page,
                    })

                    const response = await api.get(`/admin/customers${query}`, true)
                    const responseData = response.data && typeof response.data === 'object' ? (response.data as JsonObject) : {}
                    const payload = toPaginatedPayload<CustomerItem>(responseData)

                    customers.value = payload.items
                    pagination.total = payload.total
                    pagination.page = payload.page
                    pagination.per_page = payload.per_page
                    pagination.last_page = payload.last_page

                    applySummary(responseData.summary)
                    applyFilterOptions(responseData.filters)
                    syncTableSortFromFilters()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const applyFilters = async (): Promise<void> => {
                filters.page = 1
                await fetchCustomers()
            }

            const resetFilters = async (): Promise<void> => {
                filters.search = ''
                filters.status = ''
                filters.role = ''
                filters.affiliate_status = ''
                filters.city = ''
                filters.created_from = ''
                filters.created_to = ''
                filters.sort_by = 'id'
                filters.sort_direction = 'desc'
                filters.page = 1
                filters.per_page = 20
                table.smartQuery.value = ''
                table.clearSelection()
                table.resetBulkState()
                bulkAffiliateNote.value = ''
                syncTableSortFromFilters()

                await fetchCustomers()
            }

            const goToPage = async (page: number): Promise<void> => {
                const normalized = Math.max(1, Math.min(page, pagination.last_page || 1))

                if (normalized === pagination.page) {
                    return
                }

                filters.page = normalized
                await fetchCustomers()
            }

            const changePerPage = async (): Promise<void> => {
                filters.page = 1
                await fetchCustomers()
            }

            const changeSortByFilter = async (): Promise<void> => {
                filters.page = 1
                syncTableSortFromFilters()
                await fetchCustomers()
            }

            const onSortColumn = async (columnKey: string): Promise<void> => {
                const targetColumn = tableColumns.find((column) => column.key === columnKey)

                if (!targetColumn || !targetColumn.sortable) {
                    return
                }

                table.setSort(columnKey)

                const sortField = columnToSortField(columnKey)
                if (sortField === '') {
                    return
                }

                filters.sort_by = sortField
                filters.sort_direction = table.sortDirection.value
                filters.page = 1
                await fetchCustomers()
            }

            const updateCustomerStatus = async (customer: CustomerItem, status: string): Promise<void> => {
                const id = toNumber(customer.id, 0)

                if (!id) {
                    pageError.value = 'Không xác định được ID khách hàng.'

                    return
                }

                loading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.put(`/admin/customers/${id}`, { status }, true)
                    pageMessage.value = `Đã cập nhật trạng thái khách hàng #${id} -> ${status}.`
                    await fetchCustomers()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    loading.value = false
                }
            }

            const deleteCustomer = async (customer: CustomerItem): Promise<void> => {
                const id = toNumber(customer.id, 0)

                if (!id) {
                    pageError.value = 'Không xác định được ID khách hàng để xóa.'

                    return
                }

                const confirmed = window.confirm(`Xóa khách hàng ${customerName(customer)}?`)

                if (!confirmed) {
                    return
                }

                deletingId.value = id
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.delete(`/admin/customers/${id}`, true)
                    pageMessage.value = `Đã xóa khách hàng #${id}.`
                    await fetchCustomers()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    deletingId.value = null
                }
            }

            const executeBulkAction = async (): Promise<void> => {
                const action = String(table.bulkAction.value || '').trim()
                const ids = [...table.selectedIds.value]

                if (action === '') {
                    pageError.value = 'Vui lòng chọn bulk action.'

                    return
                }

                if (ids.length === 0) {
                    pageError.value = 'Vui lòng chọn ít nhất một dòng.'

                    return
                }

                const payload: JsonObject = {
                    ids,
                    action,
                }

                if (action === 'set_role') {
                    const role = String(table.bulkValue.value || '').trim()

                    if (role === '') {
                        pageError.value = 'Vui lòng chọn role.'

                        return
                    }

                    payload.role = role
                }

                if (action === 'set_affiliate_status') {
                    const affiliateStatus = String(table.bulkValue.value || '').trim()

                    if (affiliateStatus === '') {
                        pageError.value = 'Vui lòng chọn affiliate status.'

                        return
                    }

                    payload.affiliate_status = affiliateStatus

                    const note = String(bulkAffiliateNote.value || '').trim()
                    if (note !== '') {
                        payload.affiliate_note = note
                    }
                }

                const confirmed = window.confirm(`Thực thi ${action} cho ${ids.length} khách hàng đã chọn?`)

                if (!confirmed) {
                    return
                }

                bulkLoading.value = true
                pageError.value = ''
                pageMessage.value = ''

                try {
                    await api.post('/admin/customers/bulk', payload, true)
                    pageMessage.value = `Đã hoàn tất ${action} cho ${ids.length} khách hàng.`
                    table.clearSelection()
                    table.resetBulkState()
                    bulkAffiliateNote.value = ''
                    await fetchCustomers()
                } catch (error) {
                    pageError.value = normalizeErrorMessage(error)
                } finally {
                    bulkLoading.value = false
                }
            }

            const onToggleAllRows = (event: Event): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setAllRowsSelection(checked)
            }

            const onToggleRow = (event: Event, customer: CustomerItem): void => {
                const checked = Boolean((event.target as HTMLInputElement | null)?.checked)
                table.setRowSelection(toNumber(customer.id, 0), checked)
            }

            const removeSelected = (id: number): void => {
                table.setRowSelection(id, false)
            }

            const getEditUrl = (customer: CustomerItem): string => {
                const template = String(config.editUrlTemplate || '').trim()

                if (template !== '') {
                    return template.replace('__ID__', String(customer.id))
                }

                return '#'
            }

            const sortIndicator = (column: SmartTableColumn): string => {
                if (!column.sortable) {
                    return ''
                }

                if (table.sortBy.value !== column.key) {
                    return '↕'
                }

                return table.sortDirection.value === 'asc' ? '↑' : '↓'
            }

            const bulkValueLabel = computed(() => {
                if (table.bulkAction.value === 'set_role') {
                    return 'Role'
                }

                if (table.bulkAction.value === 'set_affiliate_status') {
                    return 'Affiliate status'
                }

                return ''
            })

            onMounted(async () => {
                await session.refreshMe()

                if (session.isAuthenticated.value) {
                    await fetchCustomers()
                }
            })

            watch(
                () => session.isAuthenticated.value,
                async (isAuthenticated) => {
                    if (!isAuthenticated) {
                        customers.value = []
                        pagination.total = 0

                        return
                    }

                    await fetchCustomers()
                }
            )

            return {
                ...session,
                loading,
                bulkLoading,
                deletingId,
                pageError,
                pageMessage,
                workspaceTab,
                pageTitle,
                pageSubtitle,
                pageNote,
                breadcrumbs,
                filters,
                pagination,
                customers,
                filteredCustomers,
                selectedCustomers,
                statusRows,
                roleRows,
                topCities,
                stats,
                summary,
                statusOptions,
                roleOptions,
                affiliateStatusOptions,
                sortOptions,
                sortDirectionOptions,
                table: tableView,
                tableColumns,
                bulkAffiliateNote,
                bulkValueLabel,
                fetchCustomers,
                applyFilters,
                resetFilters,
                goToPage,
                changePerPage,
                changeSortByFilter,
                onSortColumn,
                updateCustomerStatus,
                deleteCustomer,
                executeBulkAction,
                onToggleAllRows,
                onToggleRow,
                removeSelected,
                getEditUrl,
                sortIndicator,
                customerName,
                columnAlignClass,
                statusBadgeClass,
                formatInteger,
                formatDateOnly,
                formatDateTime,
                formatCurrencyVnd,
                toNumber,
                createUrl: String(config.createUrl || '#'),
                reportsUrl: String(config.reportsUrl || '#'),
            }
        },
        template: `
            <div class="row g-3 mer-vue-shell">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div>
                                    <h4 class="card-title mb-1">MER Admin API Session (Independent)</h4>
                                    <p class="text-muted mb-0">Customers dùng API <code>/api/v1/mer/admin/customers</code> để truy vấn và thao tác dữ liệu.</p>
                                </div>
                                <button v-if="isAuthenticated" class="btn btn-outline-danger btn-sm" @click="logout">Đăng xuất MER API</button>
                            </div>

                            <div v-if="!isAuthenticated" class="row g-2 mt-2">
                                <div class="col-md-5">
                                    <input v-model="loginForm.email" class="form-control" type="text" placeholder="Email hoặc số điện thoại admin" />
                                </div>
                                <div class="col-md-4">
                                    <input v-model="loginForm.password" class="form-control" type="password" placeholder="Mật khẩu" />
                                </div>
                                <div class="col-md-3">
                                    <button class="btn btn-primary w-100" :disabled="authLoading" @click="login">
                                        {{ authLoading ? 'Đang đăng nhập...' : 'Đăng nhập MER Admin API' }}
                                    </button>
                                </div>
                            </div>

                            <div v-else class="small text-muted mt-2">Đã đăng nhập: <strong>{{ adminLabel }}</strong></div>
                            <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                        </div>
                    </div>
                </div>

                <template v-if="isAuthenticated">
                    <div class="col-12">
                        <nav aria-label="breadcrumb" class="mer-vue-breadcrumb" v-if="breadcrumbs.length > 0">
                            <ol class="breadcrumb mb-0">
                                <li
                                    v-for="(crumb, index) in breadcrumbs"
                                    :key="crumb.label + '-' + index"
                                    class="breadcrumb-item"
                                    :class="{ active: index === breadcrumbs.length - 1 }"
                                >
                                    <a v-if="crumb.url && index !== breadcrumbs.length - 1" :href="crumb.url">{{ crumb.label }}</a>
                                    <span v-else>{{ crumb.label }}</span>
                                </li>
                            </ol>
                        </nav>

                        <div class="mer-vue-hero">
                            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                                <div>
                                    <div class="mer-vue-kicker">
                                        <i class="ti ti-layout-dashboard"></i>
                                        MER Admin Workspace
                                    </div>
                                    <h2 class="mer-vue-title">{{ pageTitle }}</h2>
                                    <p class="mer-vue-subtitle">{{ pageSubtitle }}</p>
                                    <div class="mer-vue-note">
                                        <i class="ti ti-sparkles"></i>
                                        {{ pageNote }}
                                    </div>
                                </div>
                                <div class="d-flex flex-wrap gap-2">
                                    <a class="btn btn-outline-secondary btn-sm" :href="reportsUrl">Reports</a>
                                    <a class="btn btn-primary btn-sm" :href="createUrl">Create</a>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-md-6 col-xl-3" v-for="card in stats" :key="card.label">
                        <div class="mer-vue-stat" :class="'is-' + card.tone">
                            <div class="mer-vue-stat-label">
                                <i :class="card.icon"></i>
                                <span>{{ card.label }}</span>
                            </div>
                            <div class="mer-vue-stat-value">{{ card.value }}</div>
                            <div class="mer-vue-stat-note">{{ card.note }}</div>
                        </div>
                    </div>

                    <div class="col-12">
                        <div class="mer-vue-tabs">
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'table' }" @click="workspaceTab = 'table'">Table</button>
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'overview' }" @click="workspaceTab = 'overview'">Overview</button>
                            <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'selection' }" @click="workspaceTab = 'selection'">
                                Selected ({{ table.selectedIds.length }})
                            </button>
                        </div>
                    </div>

                    <div class="col-12" v-if="pageError"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
                    <div class="col-12" v-if="pageMessage"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>

                    <template v-if="workspaceTab === 'table'">
                        <div class="col-12">
                            <div class="mer-vue-filter-block">
                                <h5 class="mer-vue-filter-title">Customer filters</h5>
                                <div class="row g-2">
                                    <div class="col-xl-3 col-md-6">
                                        <input
                                            v-model="filters.search"
                                            class="form-control"
                                            type="text"
                                            placeholder="Search email / name / phone / city / referral"
                                        />
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model="filters.status" class="form-select">
                                            <option value="">Status: all</option>
                                            <option v-for="status in statusOptions" :key="'status-' + status" :value="status">{{ status }}</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model="filters.role" class="form-select">
                                            <option value="">Role: all</option>
                                            <option v-for="role in roleOptions" :key="'role-' + role" :value="role">{{ role }}</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-4">
                                        <select v-model="filters.affiliate_status" class="form-select">
                                            <option value="">Affiliate: all</option>
                                            <option v-for="status in affiliateStatusOptions" :key="'affiliate-' + status" :value="status">{{ status }}</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-1 col-md-4">
                                        <select v-model.number="filters.per_page" class="form-select" @change="changePerPage">
                                            <option :value="10">10</option>
                                            <option :value="20">20</option>
                                            <option :value="50">50</option>
                                            <option :value="100">100</option>
                                        </select>
                                    </div>
                                    <div class="col-xl-2 col-md-4 d-flex gap-2">
                                        <button class="btn btn-primary w-100" :disabled="loading" @click="applyFilters">
                                            {{ loading ? 'Loading...' : 'Filter' }}
                                        </button>
                                        <button class="btn btn-outline-secondary w-100" :disabled="loading" @click="resetFilters">Reset</button>
                                    </div>
                                </div>

                                <div class="row g-2 mt-1" v-if="table.showAdvancedFilters">
                                    <div class="col-xl-2 col-md-3">
                                        <input v-model="filters.city" class="form-control" type="text" placeholder="City contains..." />
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <input v-model="filters.created_from" class="form-control" type="date" />
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <input v-model="filters.created_to" class="form-control" type="date" />
                                    </div>
                                    <div class="col-xl-3 col-md-6">
                                        <input
                                            v-model="table.smartQuery"
                                            class="form-control"
                                            type="text"
                                            placeholder="Smart search trên dữ liệu đang tải"
                                        />
                                    </div>
                                    <div class="col-xl-2 col-md-3">
                                        <select v-model="filters.sort_by" class="form-select" @change="changeSortByFilter">
                                            <option v-for="sortBy in sortOptions" :key="'sort-by-' + sortBy" :value="sortBy">
                                                sort_by: {{ sortBy }}
                                            </option>
                                        </select>
                                    </div>
                                    <div class="col-xl-1 col-md-3">
                                        <select v-model="filters.sort_direction" class="form-select" @change="changeSortByFilter">
                                            <option v-for="direction in sortDirectionOptions" :key="'sort-direction-' + direction" :value="direction">
                                                {{ direction }}
                                            </option>
                                        </select>
                                    </div>
                                </div>

                                <div class="d-flex flex-wrap gap-2 mt-2">
                                    <button class="btn btn-outline-primary btn-sm" @click="table.showAdvancedFilters = !table.showAdvancedFilters">
                                        {{ table.showAdvancedFilters ? 'Hide advanced' : 'Advanced filters' }}
                                    </button>
                                    <button class="btn btn-outline-secondary btn-sm" :disabled="loading" @click="fetchCustomers">Reload</button>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.showColumnManager = !table.showColumnManager">
                                        Column manager
                                    </button>
                                    <span class="text-muted small align-self-center">Table title: Customers list</span>
                                </div>
                            </div>
                        </div>

                        <div class="col-12" v-if="table.showColumnManager">
                            <div class="mer-vue-column-manager">
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <strong>Column order & visibility</strong>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.resetColumns()">Reset columns</button>
                                </div>
                                <div class="row g-2">
                                    <div class="col-lg-4 col-md-6" v-for="column in tableColumns" :key="'customer-column-' + column.key">
                                        <div class="mer-vue-column-item">
                                            <div class="form-check mb-2">
                                                <input
                                                    class="form-check-input"
                                                    type="checkbox"
                                                    :id="'customer-col-' + column.key"
                                                    :checked="!table.hiddenColumns.includes(column.key)"
                                                    @change="table.toggleColumn(column.key)"
                                                />
                                                <label class="form-check-label" :for="'customer-col-' + column.key">{{ column.label }}</label>
                                            </div>
                                            <div class="d-flex gap-1">
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'up')">Move up</button>
                                                <button class="btn btn-outline-secondary btn-sm w-100" @click="table.moveColumn(column.key, 'down')">Move down</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                                    <div>
                                        <h5 class="mb-0">Table: Customers</h5>
                                        <small class="text-muted">Selected {{ table.selectedIds.length }} / {{ customers.length }}</small>
                                    </div>
                                    <div class="d-flex flex-wrap gap-2">
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.selectVisibleRows()">Select page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.invertVisibleRows()">Invert page</button>
                                        <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear</button>
                                        <select v-model="table.bulkAction" class="form-select form-select-sm" style="min-width: 200px;">
                                            <option value="">Bulk actions</option>
                                            <option value="activate">Activate</option>
                                            <option value="deactivate">Deactivate</option>
                                            <option value="set_role">Set role</option>
                                            <option value="set_affiliate_status">Set affiliate status</option>
                                            <option value="delete">Delete</option>
                                        </select>
                                        <select
                                            v-if="table.bulkAction === 'set_role' || table.bulkAction === 'set_affiliate_status'"
                                            v-model="table.bulkValue"
                                            class="form-select form-select-sm"
                                            style="min-width: 170px;"
                                        >
                                            <option value="">Select {{ bulkValueLabel }}</option>
                                            <option
                                                v-for="value in (table.bulkAction === 'set_role' ? roleOptions : affiliateStatusOptions)"
                                                :key="'bulk-value-' + value"
                                                :value="value"
                                            >
                                                {{ value }}
                                            </option>
                                        </select>
                                        <input
                                            v-if="table.bulkAction === 'set_affiliate_status'"
                                            v-model="bulkAffiliateNote"
                                            class="form-control form-control-sm"
                                            type="text"
                                            style="min-width: 170px;"
                                            placeholder="Affiliate note (optional)"
                                        />
                                        <button class="btn btn-outline-danger btn-sm" :disabled="bulkLoading" @click="executeBulkAction">
                                            {{ bulkLoading ? 'Running...' : 'Apply bulk' }}
                                        </button>
                                    </div>
                                </div>
                                <div class="table-responsive">
                                    <table class="table table-hover mer-vue-table mb-0">
                                        <thead>
                                            <tr>
                                                <th style="width: 40px;">
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.allRowsSelected"
                                                        :indeterminate.prop="table.partiallySelected"
                                                        @change="onToggleAllRows"
                                                    />
                                                </th>
                                                <th
                                                    v-for="column in table.visibleColumns"
                                                    :key="'head-customer-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                    :style="column.width ? { width: column.width } : null"
                                                >
                                                    <button
                                                        v-if="column.sortable"
                                                        class="btn btn-link btn-sm p-0 text-decoration-none"
                                                        @click="onSortColumn(column.key)"
                                                    >
                                                        {{ column.label }} <span class="text-muted">{{ sortIndicator(column) }}</span>
                                                    </button>
                                                    <span v-else>{{ column.label }}</span>
                                                </th>
                                                <th class="text-end" style="width: 250px;">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="customer in filteredCustomers" :key="'customer-row-' + customer.id">
                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        :checked="table.selectedIds.includes(Number(customer.id))"
                                                        @change="onToggleRow($event, customer)"
                                                    />
                                                </td>
                                                <td
                                                    v-for="column in table.visibleColumns"
                                                    :key="'customer-cell-' + customer.id + '-' + column.key"
                                                    :class="columnAlignClass(column)"
                                                >
                                                    <template v-if="column.key === 'id'">
                                                        <code>{{ customer.id }}</code>
                                                    </template>
                                                    <template v-else-if="column.key === 'full_name'">
                                                        <div class="fw-semibold text-wrap">{{ customerName(customer) }}</div>
                                                        <small class="text-muted">#{{ customer.id }}</small>
                                                    </template>
                                                    <template v-else-if="column.key === 'email'">
                                                        <div class="text-wrap">{{ customer.email || '-' }}</div>
                                                        <small class="text-muted" v-if="customer.referral_code">REF: {{ customer.referral_code }}</small>
                                                    </template>
                                                    <template v-else-if="column.key === 'phone_number'">
                                                        {{ customer.phone_number || '-' }}
                                                    </template>
                                                    <template v-else-if="column.key === 'city'">
                                                        <div>{{ customer.city || '-' }}</div>
                                                        <small class="text-muted" v-if="customer.country">{{ customer.country }}</small>
                                                    </template>
                                                    <template v-else-if="column.key === 'status'">
                                                        <span :class="statusBadgeClass(customer.status)">{{ customer.status || '-' }}</span>
                                                    </template>
                                                    <template v-else-if="column.key === 'role'">
                                                        <span :class="statusBadgeClass(customer.role === 'admin' ? 'active' : 'draft')">{{ customer.role || '-' }}</span>
                                                    </template>
                                                    <template v-else-if="column.key === 'affiliate_status'">
                                                        <span :class="statusBadgeClass(customer.affiliate_status)">{{ customer.affiliate_status || '-' }}</span>
                                                    </template>
                                                    <template v-else-if="column.key === 'orders_count'">
                                                        {{ formatInteger(customer.orders_count || 0) }}
                                                    </template>
                                                    <template v-else-if="column.key === 'total_spent'">
                                                        {{ formatCurrencyVnd(customer.total_spent || 0) }}
                                                    </template>
                                                    <template v-else-if="column.key === 'created_at'">
                                                        {{ formatDateOnly(customer.created_at) }}
                                                    </template>
                                                    <template v-else-if="column.key === 'updated_at'">
                                                        {{ formatDateOnly(customer.updated_at || customer.created_at) }}
                                                    </template>
                                                </td>
                                                <td class="text-end">
                                                    <div class="mer-vue-action-list">
                                                        <a class="btn btn-outline-secondary btn-sm" :href="getEditUrl(customer)">View</a>
                                                        <a class="btn btn-outline-primary btn-sm" :href="getEditUrl(customer)">Edit</a>
                                                        <button
                                                            v-if="customer.status !== 'active'"
                                                            class="btn btn-outline-success btn-sm"
                                                            :disabled="loading"
                                                            @click="updateCustomerStatus(customer, 'active')"
                                                        >
                                                            Active
                                                        </button>
                                                        <button
                                                            v-else
                                                            class="btn btn-outline-warning btn-sm"
                                                            :disabled="loading"
                                                            @click="updateCustomerStatus(customer, 'inactive')"
                                                        >
                                                            Inactive
                                                        </button>
                                                        <button
                                                            class="btn btn-outline-danger btn-sm"
                                                            :disabled="deletingId === Number(customer.id)"
                                                            @click="deleteCustomer(customer)"
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            <tr v-if="filteredCustomers.length === 0">
                                                <td :colspan="table.visibleColumns.length + 2" class="mer-vue-empty">No data to display</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <div class="card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
                                    <small class="text-muted">Showing {{ filteredCustomers.length }} / {{ pagination.total }} rows</small>
                                    <div class="btn-group">
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page <= 1 || loading" @click="goToPage(pagination.page - 1)">Prev</button>
                                        <button class="btn btn-outline-secondary btn-sm" disabled>Page {{ pagination.page }} / {{ pagination.last_page }}</button>
                                        <button class="btn btn-outline-secondary btn-sm" :disabled="pagination.page >= pagination.last_page || loading" @click="goToPage(pagination.page + 1)">Next</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template v-if="workspaceTab === 'overview'">
                        <div class="col-12 col-xl-4">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Status breakdown</h6></div>
                                <div class="card-body table-responsive">
                                    <table class="table table-sm mb-0">
                                        <thead><tr><th>Status</th><th class="text-end">Customers</th></tr></thead>
                                        <tbody>
                                            <tr v-for="row in statusRows" :key="'status-row-' + row.name">
                                                <td>{{ row.name }}</td>
                                                <td class="text-end">{{ formatInteger(row.total) }}</td>
                                            </tr>
                                            <tr v-if="statusRows.length === 0"><td colspan="2" class="mer-vue-empty">No data to display</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <div class="col-12 col-xl-4">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Role breakdown</h6></div>
                                <div class="card-body table-responsive">
                                    <table class="table table-sm mb-0">
                                        <thead><tr><th>Role</th><th class="text-end">Customers</th></tr></thead>
                                        <tbody>
                                            <tr v-for="row in roleRows" :key="'role-row-' + row.name">
                                                <td>{{ row.name }}</td>
                                                <td class="text-end">{{ formatInteger(row.total) }}</td>
                                            </tr>
                                            <tr v-if="roleRows.length === 0"><td colspan="2" class="mer-vue-empty">No data to display</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <div class="col-12 col-xl-4">
                            <div class="card h-100 mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Top cities (current page)</h6></div>
                                <div class="card-body table-responsive">
                                    <table class="table table-sm mb-0">
                                        <thead><tr><th>City</th><th class="text-end">Customers</th></tr></thead>
                                        <tbody>
                                            <tr v-for="row in topCities" :key="'city-row-' + row.name">
                                                <td>{{ row.name }}</td>
                                                <td class="text-end">{{ formatInteger(row.total) }}</td>
                                            </tr>
                                            <tr v-if="topCities.length === 0"><td colspan="2" class="mer-vue-empty">No data to display</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header"><h6 class="mb-0">Workspace notes</h6></div>
                                <div class="card-body">
                                    <ul class="mb-0">
                                        <li>Kết hợp server-side filters/sort với smart-search local theo dữ liệu đang tải.</li>
                                        <li>Bulk actions hỗ trợ activate/deactivate, set role, set affiliate status, delete.</li>
                                        <li>Column manager cho phép ẩn/hiện và đổi thứ tự cột theo workflow cá nhân.</li>
                                        <li>Chuẩn thông báo rỗng: <strong>No data to display</strong>.</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </template>

                    <template v-if="workspaceTab === 'selection'">
                        <div class="col-12">
                            <div class="card mer-vue-table-card">
                                <div class="card-header d-flex justify-content-between align-items-center">
                                    <h6 class="mb-0">Selected customers</h6>
                                    <button class="btn btn-outline-secondary btn-sm" @click="table.clearSelection()">Clear selection</button>
                                </div>
                                <div class="card-body p-0">
                                    <div class="table-responsive">
                                        <table class="table table-sm mb-0">
                                            <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Status</th><th class="text-end">Spent</th><th class="text-end">Action</th></tr></thead>
                                            <tbody>
                                                <tr v-for="customer in selectedCustomers" :key="'selected-customer-' + customer.id">
                                                    <td><code>{{ customer.id }}</code></td>
                                                    <td>{{ customerName(customer) }}</td>
                                                    <td>{{ customer.email || '-' }}</td>
                                                    <td><span :class="statusBadgeClass(customer.status)">{{ customer.status || '-' }}</span></td>
                                                    <td class="text-end">{{ formatCurrencyVnd(customer.total_spent || 0) }}</td>
                                                    <td class="text-end">
                                                        <button class="btn btn-outline-danger btn-sm" @click="removeSelected(Number(customer.id))">Remove</button>
                                                    </td>
                                                </tr>
                                                <tr v-if="selectedCustomers.length === 0"><td colspan="6" class="mer-vue-empty">No data to display</td></tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>
                </template>
            </div>
        `,
    }).mount(root)
}

function bootMerAdminVue(): void {
    const roots = Array.from(document.querySelectorAll<HTMLElement>('[data-mer-vue-page]'))

    roots.forEach((root) => {
        if (root.dataset.merVueMounted === '1') {
            return
        }

        const page = String(root.dataset.merVuePage || '').trim()

        if (page === '') {
            return
        }

        const config = resolveConfig(root)
        let mounted = false

        if (page === 'dashboard') {
            mountDashboardPage(root, config)
            mounted = true

        } else if (page === 'customers') {
            mountCustomersPage(root, config)
            mounted = true
        } else if (page === 'customer-editor') {
            mountCustomerEditorPage(root, config)
            mounted = true
        } else if (page === 'blogs-settings') {
            mountBlogsSettingsPage(root, config)
            mounted = true
        } else if (page === 'super-admin-hub') {
            mountSuperAdminHubPage(root, config)
            mounted = true
        } else if (page === 'blog-posts') {
            mountBlogPostsPage(root, config)
            mounted = true
        } else if (page === 'blog-post-editor') {
            mountBlogPostEditorPage(root, config)
            mounted = true
        } else if (page === 'taxonomy-editor') {
            mountTaxonomyEditorPage(root, config)
            mounted = true
        } else if (page === 'category-editor') {
            mountCategoryEditorPage(root, config)
            mounted = true
        } else if (page === 'resource-table') {
            mountResourceTablePage(root, config)
            mounted = true
        } else if (page === 'blog-posts-reports') {
            mountBlogPostsReportsPage(root, config)
            mounted = true
        } else if (page === 'blog-categories') {
            mountTaxonomyIndexPage(root, config, {
                resource: 'blog-categories',
                title: 'Blog Categories',
            })
            mounted = true
        } else if (page === 'blog-tags') {
            mountTaxonomyIndexPage(root, config, {
                resource: 'blog-tags',
                title: 'Blog Tags',
            })
            mounted = true
        } else if (page === 'blog-categories-reports') {
            mountTaxonomyReportsPage(root, config, {
                resource: 'blog-categories',
                linkResource: 'blog-post-categories',
                idField: 'category_id',
                title: 'Blog Category',
            })
            mounted = true
        } else if (page === 'blog-tags-reports') {
            mountTaxonomyReportsPage(root, config, {
                resource: 'blog-tags',
                linkResource: 'blog-post-tags',
                idField: 'tag_id',
                title: 'Blog Tag',
            })
            mounted = true
        }

        if (!mounted) {
            console.warn(`[MER Vue] Unknown page type: ${page}`)
            return
        }

        root.dataset.merVueMounted = '1'
    })
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        bootMerAdminVue()
    })
} else {
    bootMerAdminVue()
}
