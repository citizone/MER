<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import type { MerPageMeta } from '../../types/mer-admin';
import {
    affiliateApi,
    type AffiliatePayload,
    type MerAffiliatePartner,
    formatNumber,
    formatPrice,
    copyToClipboard,
} from '../../services/merAdminClient';
import { exportToExcel } from '../../services/excelHelper';
import { notifySuccess, notifyError } from '../../services/notify';
import MerButton from '../MerButton.vue';
import MerSelect from '../MerSelect.vue';
import MerTable from '../MerTable.vue';
import { t } from '../../services/i18n';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();

const defaultAffiliatePayload: AffiliatePayload = {
    stats: {
        is_enabled: false,
        method: '2',
        completed_statuses: '',
        budget_cap: 45,
        total_commissions: 0,
        total_commission_amount: 0,
        total_affiliates: 0,
        total_pending_payout: 0,
        total_pending_withdrawals: 0,
        total_clicks: 0,
    },
    ratesV2: {},
    ratesV1: [],
    badgeRules: [],
    commissions: { data: [], total: 0, per_page: 15, current_page: 1, last_page: 1 },
    affiliates: { data: [], total: 0, per_page: 15, current_page: 1, last_page: 1 },
    ledger: { data: [], total: 0, per_page: 15, current_page: 1, last_page: 1 },
    withdrawals: { data: [], total: 0, per_page: 15, current_page: 1, last_page: 1 },
    campaigns: [],
    tree: [],
    settings: {},
    tenantId: 1,
};

const payload = ref<AffiliatePayload>((props.data.affiliate as AffiliatePayload) ?? defaultAffiliatePayload);

// Tab states
type MainTab = 'overview' | 'affiliates' | 'withdrawals' | 'campaigns' | 'tree' | 'rates' | 'badges' | 'ledger' | 'settings';
const activeTab = ref<MainTab>((String(props.data.activeTab ?? 'overview') as MainTab) || 'overview');

// Sub-tab for rates to avoid vertical bloat
type RateSubTab = 'personal' | 'director' | 'group_pool' | 'excellence' | 'v1';
const rateSubTab = ref<RateSubTab>('personal');

const searchQuery = ref('');
const loading = ref(false);
const saving = ref(false);
const copiedCode = ref<string | null>(null);

const s = payload.value.settings ?? {};
const settingsForm = reactive({
    affiliate_enabled: Boolean(payload.value.stats?.is_enabled),
    affiliate_calculation_method: String(s.affiliate_calculation_method ?? '2'),
    affiliate_completed_statuses: String(s.affiliate_completed_statuses ?? 'completed'),
    affiliate_v2_total_budget_percentage: String(s.affiliate_v2_total_budget_percentage ?? '45'),
    affiliate_default_v1_percentage: String(s.affiliate_default_v1_percentage ?? '5'),
    affiliate_mobile_warehouse_min_discount: String(s.affiliate_mobile_warehouse_min_discount ?? '3'),
    affiliate_timezone: String(s.affiliate_timezone ?? 'Asia/Ho_Chi_Minh'),
});

const tabs = computed(() => [
    { key: 'overview', label: t('tabs_overview', 'Tổng Quan'), icon: 'ti ti-layout-dashboard' },
    { key: 'affiliates', label: t('tabs_affiliates', 'Cộng Tác Viên'), icon: 'ti ti-users-group' },
    { key: 'withdrawals', label: t('tabs_withdrawals', 'Rút Tiền & Chi Trả'), icon: 'ti ti-cash' },
    { key: 'campaigns', label: t('tabs_campaigns', 'Chiến Dịch & Link / QR'), icon: 'ti ti-speakerphone' },
    { key: 'tree', label: t('tabs_tree', 'Cây Phả Hệ MLM'), icon: 'ti ti-binary-tree' },
    { key: 'rates', label: t('tabs_rates', 'Tỷ Lệ Hoa Hồng'), icon: 'ti ti-percentage' },
    { key: 'badges', label: t('tabs_badges', 'Danh Hiệu & Kho'), icon: 'ti ti-medal' },
    { key: 'ledger', label: t('tabs_ledger', 'Sổ Cái Ví'), icon: 'ti ti-wallet' },
    { key: 'settings', label: t('tabs_settings', 'Cấu Hình Vận Hành'), icon: 'ti ti-settings' },
]);

async function loadData(pageParam: { commissions_page?: number; affiliates_page?: number; ledger_page?: number; withdrawals_page?: number } = {}) {
    loading.value = true;
    try {
        const res = await affiliateApi.data({
            search: searchQuery.value,
            tenant_id: payload.value.tenantId ?? 1,
            ...pageParam,
        });
        if (res.data) {
            payload.value = res.data;
        }
    } catch (e) {
        console.error(e);
    } finally {
        loading.value = false;
    }
}

async function toggleEnabled() {
    const enable = !payload.value.stats.is_enabled;
    const res = await affiliateApi.toggleEnabled(enable, payload.value.tenantId ?? 1);
    if (res.error) {
        notifyError(res.message || t('error_toggle_system_status', 'Lỗi khi đổi trạng thái hệ thống.'));
    } else {
        payload.value.stats.is_enabled = enable;
        settingsForm.affiliate_enabled = enable;
        notifySuccess(enable ? t('affiliate_enabled_success', 'Đã kích hoạt hệ thống Affiliate!') : t('affiliate_paused_success', 'Đã tạm dừng hệ thống Affiliate!'));
    }
}

async function toggleV2(id: number) {
    const res = await affiliateApi.toggleRateV2(id);
    if (res.error) {
        notifyError(res.message || t('error_update_rate_v2', 'Lỗi khi cập nhật tỷ lệ V2'));
    } else {
        notifySuccess(res.message || t('update_success', 'Cập nhật thành công!'));
        void loadData();
    }
}

async function toggleV1(id: number) {
    const res = await affiliateApi.toggleRateV1(id);
    if (res.error) {
        notifyError(res.message || t('error_update_rate_v1', 'Lỗi khi cập nhật tỷ lệ V1'));
    } else {
        notifySuccess(res.message || 'Cập nhật thành công!');
        void loadData();
    }
}

async function toggleBadge(id: number) {
    const res = await affiliateApi.toggleBadge(id);
    if (res.error) {
        notifyError(res.message || t('error_update_badge', 'Lỗi khi cập nhật danh hiệu'));
    } else {
        notifySuccess(res.message || 'Cập nhật thành công!');
        void loadData();
    }
}

async function togglePartnerStatus(partner: MerAffiliatePartner) {
    const nextStatus = partner.affiliate_status === 'active' ? 'blocked' : 'active';
    const res = await affiliateApi.updatePartnerStatus(partner.id, nextStatus);
    if (!res.error) {
        partner.affiliate_status = nextStatus;
        notifySuccess(t('partner_status_changed', 'Đã chuyển trạng thái :name thành :status', { name: partner.name, status: nextStatus.toUpperCase() }));
    } else {
        notifyError(res.message || t('cannot_change_status', 'Không thể đổi trạng thái'));
    }
}

async function saveSettings(e: Event) {
    saving.value = true;
    try {
        const form = e.target as HTMLFormElement;
        const res = await affiliateApi.saveSettings(form);
        if (res.error) {
            notifyError(res.message || t('cannot_save_settings', 'Không thể lưu cài đặt.'));
        } else {
            notifySuccess(t('affiliate_settings_saved', 'Cấu hình Affiliate đã được lưu!'));
            void loadData();
        }
    } catch {
        notifyError(t('connection_error_save_settings', 'Lỗi kết nối khi lưu cài đặt.'));
    } finally {
        saving.value = false;
    }
}

function copyRef(code: string) {
    const url = `${window.location.origin}/?ref=${code}`;
    copyToClipboard(url);
    copiedCode.value = code;
    notifySuccess(t('copied_ref_link', 'Đã copy link giới thiệu: ') + url);
    setTimeout(() => {
        copiedCode.value = null;
    }, 2000);
}

// Universal Excel Exports for all data tables
function exportCommissionsExcel() {
    const headers = ['ID', t('order_code', 'Mã Đơn'), t('beneficiary', 'Người Hưởng'), t('commission_type', 'Loại Hoa Hồng'), t('commission_rate_percent', 'Tỷ Lệ (%)'), t('amount_vnd', 'Số Tiền (VNĐ)'), t('status', 'Trạng Thái'), t('time', 'Thời Gian')];
    const rows = (payload.value.commissions.data || []).map((c: any) => [
        `#${c.id}`,
        c.order_code || (c.order_id ? `#${c.order_id}` : '-'),
        c.beneficiary_name || `ID: ${c.beneficiary_id}`,
        c.commission_type,
        c.percentage,
        c.commission_amount,
        c.status,
        formatDateTime(c.created_at),
    ]);
    exportToExcel(headers, rows, 'mer-affiliate-commissions');
}

function exportAffiliatesExcel() {
    const headers = ['ID', t('affiliate_name', 'Tên CTV'), 'Email', t('phone_number', 'SĐT'), t('ref_code', 'Mã Ref'), t('direct_parent', 'Cấp Trực Tiếp'), t('total_order_revenue', 'Tổng Doanh Số Đơn'), t('commission_earned', 'Hoa Hồng Đã Nhận'), t('status', 'Trạng Thái'), t('join_date', 'Ngày Gia Nhập')];
    const rows = (payload.value.affiliates?.data || []).map((a: MerAffiliatePartner) => [
        `#${a.id}`,
        a.name,
        a.email,
        a.phone,
        a.affiliate_code,
        a.parent_name,
        a.total_orders,
        a.total_earned,
        a.affiliate_status,
        formatDateTime(a.created_at),
    ]);
    exportToExcel(headers, rows, 'mer-affiliate-partners');
}

function exportLedgerExcel() {
    const headers = ['ID', t('customer', 'Khách Hàng'), t('order', 'Đơn Hàng'), t('change_type', 'Loại Biến Động'), t('amount_vnd', 'Số Tiền (VNĐ)'), t('balance_before', 'Số Dư Trước'), t('balance_after', 'Số Dư Sau'), t('note', 'Ghi Chú'), t('time', 'Thời Gian')];
    const rows = (payload.value.ledger.data || []).map((l: any) => [
        `#${l.id}`,
        l.customer_name || `ID: ${l.customer_id}`,
        l.order_id ? `#${l.order_id}` : '-',
        `${l.direction === 'credit' ? '+' : '-'} ${l.entry_type}`,
        l.amount,
        l.balance_before,
        l.balance_after,
        l.note || '',
        formatDateTime(l.created_at),
    ]);
    exportToExcel(headers, rows, 'mer-affiliate-wallet-ledger');
}

function formatDateTime(iso: string | null): string {
    return iso ? new Date(iso).toLocaleString('vi-VN') : '-';
}

function commissionBadge(status: string): string {
    if (status === 'approved' || status === 'completed') return 'bg-success text-white';
    if (status === 'cancelled' || status === 'rejected') return 'bg-danger text-white';
    return 'bg-warning text-dark';
}

function exportWithdrawalsExcel() {
    const headers = ['ID', t('partner_name', 'Tên Đối Tác'), 'Email', t('phone_number', 'SĐT'), t('withdrawal_amount_vnd', 'Số Tiền Rút (VNĐ)'), t('payout_method', 'Phương Thức'), t('bank_name', 'Ngân Hàng'), t('account_number', 'Số Tài Khoản'), t('account_holder', 'Chủ Tài Khoản'), t('status', 'Trạng Thái'), t('note', 'Ghi Chú'), t('request_date', 'Ngày Yêu Cầu'), t('process_date', 'Ngày Xử Lý')];
    const rows = (payload.value.withdrawals?.data || []).map((w: any) => [
        `#${w.id}`,
        w.customer_name || `ID: ${w.customer_id}`,
        w.customer_email || '',
        w.customer_phone || '',
        w.amount,
        w.payout_method,
        w.bank_name || '',
        w.bank_account_number || '',
        w.bank_account_holder || '',
        w.status,
        w.admin_note || '',
        formatDateTime(w.created_at),
        formatDateTime(w.processed_at),
    ]);
    exportToExcel(headers, rows, 'mer-affiliate-withdrawals');
}

// Settle holding
const settling = ref(false);
async function runSettle() {
    settling.value = true;
    try {
        const res = await affiliateApi.settleCommissions(14);
        if (res.error) {
            notifyError(res.message || t('error_settle_commissions', 'Lỗi khi quyết toán hoa hồng.'));
        } else {
            notifySuccess(res.message || t('settle_commissions_success', 'Quyết toán hoa hồng thành công!'));
            void loadData();
        }
    } catch {
        notifyError(t('connection_error_settle', 'Lỗi kết nối khi quyết toán.'));
    } finally {
        settling.value = false;
    }
}

// Withdrawals
const withdrawing = ref(false);
async function handleWithdrawAction(id: number, action: 'approve' | 'paid' | 'reject') {
    let note: string | undefined = undefined;
    if (action === 'reject') {
        const promptNote = window.prompt(t('reject_withdraw_prompt', 'Nhập lý do từ chối yêu cầu rút tiền (hoàn lại số dư vào ví CTV):'));
        if (promptNote === null) return;
        note = promptNote;
    }

    withdrawing.value = true;
    try {
        const res = await affiliateApi.withdrawAction(id, action, note);
        if (res.error) {
            notifyError(res.message || t('error_process_withdraw', 'Lỗi khi xử lý yêu cầu rút.'));
        } else {
            notifySuccess(res.message || t('withdraw_processed_success', 'Xử lý yêu cầu rút tiền thành công!'));
            void loadData();
        }
    } catch {
        notifyError(t('connection_error_withdraw', 'Lỗi kết nối khi xử lý rút tiền.'));
    } finally {
        withdrawing.value = false;
    }
}

const showCreateWithdrawModal = ref(false);
const newWithdraw = reactive({
    customer_id: 0,
    amount: 50000,
    payout_method: 'bank',
    bank_name: '',
    bank_account_number: '',
    bank_account_holder: '',
    note: '',
});

async function submitCreateWithdraw() {
    if (!newWithdraw.customer_id || newWithdraw.amount <= 0) {
        notifyError(t('valid_partner_amount_required', 'Vui lòng chọn đối tác và nhập số tiền hợp lệ.'));
        return;
    }
    withdrawing.value = true;
    try {
        const res = await affiliateApi.requestWithdraw(newWithdraw);
        if (res.error) {
            notifyError(res.message || t('error_create_withdraw_request', 'Lỗi tạo yêu cầu rút.'));
        } else {
            notifySuccess(res.message || t('withdraw_request_created_success', 'Đã tạo yêu cầu rút tiền thành công!'));
            showCreateWithdrawModal.value = false;
            void loadData();
        }
    } catch {
        notifyError(t('connection_error_create_withdraw', 'Lỗi kết nối khi tạo yêu cầu rút.'));
    } finally {
        withdrawing.value = false;
    }
}

// Campaigns & Link / QR Generator
const showCampaignModal = ref(false);
const campaignForm = reactive({
    id: 0,
    name: '',
    slug: '',
    type: 'product',
    target_url: '/',
    rate_override: null as number | null,
    cookie_days: 30,
    status: 'active',
});

function openCreateCampaign() {
    campaignForm.id = 0;
    campaignForm.name = '';
    campaignForm.slug = '';
    campaignForm.type = 'product';
    campaignForm.target_url = '/';
    campaignForm.rate_override = null;
    campaignForm.cookie_days = 30;
    campaignForm.status = 'active';
    showCampaignModal.value = true;
}

function openEditCampaign(camp: any) {
    campaignForm.id = camp.id;
    campaignForm.name = camp.name;
    campaignForm.slug = camp.slug;
    campaignForm.type = camp.type;
    campaignForm.target_url = camp.target_url;
    campaignForm.rate_override = camp.rate_override;
    campaignForm.cookie_days = camp.cookie_days;
    campaignForm.status = camp.status;
    showCampaignModal.value = true;
}

async function submitSaveCampaign() {
    if (!campaignForm.name) {
        notifyError('Vui lòng nhập tên chiến dịch.');
        return;
    }
    saving.value = true;
    try {
        const res = await affiliateApi.saveCampaign(campaignForm);
        if (res.error) {
            notifyError(res.message || 'Không thể lưu chiến dịch.');
        } else {
            notifySuccess(res.message || 'Lưu chiến dịch thành công!');
            showCampaignModal.value = false;
            void loadData();
        }
    } catch {
        notifyError('Lỗi kết nối khi lưu chiến dịch.');
    } finally {
        saving.value = false;
    }
}

async function handleDeleteCampaign(id: number) {
    if (!confirm('Bạn có chắc chắn muốn xóa chiến dịch này không?')) return;
    try {
        const res = await affiliateApi.deleteCampaign(id);
        if (res.error) {
            notifyError(res.message || 'Lỗi khi xóa chiến dịch.');
        } else {
            notifySuccess(res.message || 'Đã xóa chiến dịch!');
            void loadData();
        }
    } catch {
        notifyError('Lỗi kết nối khi xóa chiến dịch.');
    }
}

// Link Generator Interactive State
const selectedPartnerCode = ref('');
const selectedCampaignSlug = ref('');
const customPath = ref('');

const generatedLink = computed(() => {
    const origin = window.location.origin;
    const code = selectedPartnerCode.value || (payload.value.affiliates?.data?.[0]?.affiliate_code ?? 'CTV00001');
    const camp = selectedCampaignSlug.value;
    if (camp && camp !== 'default') {
        return `${origin}/ref/${code}/${camp}`;
    }
    if (customPath.value) {
        const cleanPath = customPath.value.startsWith('/') ? customPath.value : `/${customPath.value}`;
        const hasQuery = cleanPath.includes('?');
        return `${origin}${cleanPath}${hasQuery ? '&' : '?'}ref=${code}`;
    }
    return `${origin}/ref/${code}`;
});

const qrCodeUrl = computed(() => {
    return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(generatedLink.value)}`;
});

function copyGeneratedTrackingLink() {
    copyToClipboard(generatedLink.value);
    notifySuccess(`Đã sao chép link tiếp thị: ${generatedLink.value}`);
}

// Interactive MLM Tree State
const treeSearch = ref('');
const expandedNodeIds = ref<Set<number>>(new Set());

function toggleNode(id: number) {
    if (expandedNodeIds.value.has(id)) {
        expandedNodeIds.value.delete(id);
    } else {
        expandedNodeIds.value.add(id);
    }
}

function expandAllNodes() {
    function recurse(nodes: any[]) {
        for (const n of nodes) {
            expandedNodeIds.value.add(n.id);
            if (n.children && n.children.length) {
                recurse(n.children);
            }
        }
    }
    if (payload.value.tree) {
        recurse(payload.value.tree);
    }
}

function collapseAllNodes() {
    expandedNodeIds.value.clear();
}

onMounted(() => {
    if (!payload.value.commissions.data?.length) {
        void loadData();
    }
});
</script>

<template>
    <div class="mer-affiliate-root">
        <!-- Compact Sticky Header Bar -->
        <div class="card mb-3 shadow-sm border-0 bg-white">
            <div class="card-body p-3">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div class="d-flex align-items-center gap-3">
                        <div class="p-2 rounded-3 text-white" :class="payload.stats.is_enabled ? 'bg-success' : 'bg-danger'">
                            <i class="ti ti-share fs-2"></i>
                        </div>
                        <div>
                            <div class="d-flex align-items-center gap-2">
                                <h4 class="mb-0 fw-bold text-dark">Hệ Thống MER Affiliate và Hoa Hồng</h4>
                                <span class="badge" :class="payload.stats.is_enabled ? 'bg-success-subtle text-success border border-success' : 'bg-danger-subtle text-danger border border-danger'">
                                    <i :class="payload.stats.is_enabled ? 'ti ti-circle-check' : 'ti ti-circle-x'" class="me-1"></i>
                                    {{ payload.stats.is_enabled ? 'ĐANG KÍCH HOẠT' : 'TẠM DỪNG' }}
                                </span>
                                <span class="badge bg-primary-subtle text-primary border border-primary">
                                    {{ payload.stats.method === '2' ? 'V2: 5 Khoản Nâng Cao' : 'V1: Đa Cấp Phả Hệ' }}
                                </span>
                            </div>
                            <div class="text-muted small mt-1">Cơ chế quản lý phân quyền, chiết khấu, sổ cái ví và cấp bậc tự động theo thời gian thực</div>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <MerButton
                            variant="warning"
                            size="sm"
                            icon="ti ti-clock-check"
                            :loading="settling"
                            @click="runSettle"
                        >
                            Quyết Toán Giữ Chỗ (14 Ngày)
                        </MerButton>
                        <MerButton
                            :variant="payload.stats.is_enabled ? 'outline-danger' : 'success'"
                            size="sm"
                            :icon="payload.stats.is_enabled ? 'ti ti-power' : 'ti ti-bolt'"
                            @click="toggleEnabled"
                        >
                            {{ payload.stats.is_enabled ? 'Tạm Dừng Hệ Thống' : 'Kích Hoạt Hệ Thống' }}
                        </MerButton>
                        <MerButton variant="secondary" size="sm" icon="ti ti-refresh" :loading="loading" @click="loadData">
                            Làm Mới
                        </MerButton>
                    </div>
                </div>
            </div>
        </div>

        <!-- 4 KPI Metrics Compact Grid -->
        <div class="row g-3 mb-3">
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm p-3 border-start border-primary border-4 bg-white h-100">
                    <div class="text-muted small fw-bold text-uppercase">Hoa Hồng Đã Tạo</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-dark">{{ formatNumber(Number(payload.stats.total_commissions)) }}</h3>
                        <span class="badge bg-primary-subtle text-primary p-2 rounded-circle"><i class="ti ti-receipt fs-4"></i></span>
                    </div>
                    <div class="text-muted small mt-1">Tổng tiền: <strong class="text-primary">{{ formatPrice(Number(payload.stats.total_commission_amount)) }}</strong></div>
                </div>
            </div>
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm p-3 border-start border-warning border-4 bg-white h-100">
                    <div class="text-muted small fw-bold text-uppercase">Yêu Cầu Rút Chờ Duyệt</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-warning">{{ formatNumber(Number(payload.stats.total_pending_withdrawals || 0)) }}</h3>
                        <span class="badge bg-warning-subtle text-warning p-2 rounded-circle"><i class="ti ti-clock fs-4"></i></span>
                    </div>
                    <div class="text-muted small mt-1">Cần chi: <strong class="text-danger">{{ formatPrice(Number(payload.stats.total_pending_payout || 0)) }}</strong></div>
                </div>
            </div>
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm p-3 border-start border-info border-4 bg-white h-100">
                    <div class="text-muted small fw-bold text-uppercase">Cộng Tác Viên Active</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-info">{{ formatNumber(Number(payload.stats.total_affiliates)) }}</h3>
                        <span class="badge bg-info-subtle text-info p-2 rounded-circle"><i class="ti ti-users fs-4"></i></span>
                    </div>
                    <div class="text-muted small mt-1">Đối tác đang phân phối</div>
                </div>
            </div>
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm p-3 border-start border-success border-4 bg-white h-100">
                    <div class="text-muted small fw-bold text-uppercase">Lượt Click Tiếp Thị</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-success">{{ formatNumber(Number(payload.stats.total_clicks || 0)) }}</h3>
                        <span class="badge bg-success-subtle text-success p-2 rounded-circle"><i class="ti ti-pointer fs-4"></i></span>
                    </div>
                    <div class="text-muted small mt-1">Trần ngân sách V2: {{ payload.stats.budget_cap }}%</div>
                </div>
            </div>
        </div>

        <!-- Main Tab Content Area (Compact Layout) -->
        <div class="card border-0 shadow-sm">
            <div class="card-header bg-white border-bottom p-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <!-- Nav Pills -->
                <ul class="nav nav-pills card-header-pills m-0">
                    <li v-for="tab in tabs" :key="tab.key" class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === tab.key }"
                            @click="activeTab = tab.key as MainTab"
                        >
                            <i :class="tab.icon" class="me-1"></i> {{ tab.label }}
                        </button>
                    </li>
                </ul>
            </div>

            <!-- TAB 1: OVERVIEW & COMMISSIONS -->
            <div v-if="activeTab === 'overview'" class="card-body p-3">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div class="d-flex align-items-center gap-2" style="min-width: 280px;">
                        <input
                            v-model="searchQuery"
                            type="text"
                            class="form-control form-control-sm"
                            placeholder="Tìm kiếm theo mã đơn, tên, SĐT..."
                            @keyup.enter="loadData({ commissions_page: 1 })"
                        />
                        <button type="button" class="btn btn-sm btn-light border" @click="loadData({ commissions_page: 1 })">
                            <i class="ti ti-search"></i>
                        </button>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <button type="button" class="btn btn-sm btn-outline-success" @click="exportCommissionsExcel">
                            <i class="ti ti-file-spreadsheet me-1"></i> Xuất Excel Hoa Hồng
                        </button>
                    </div>
                </div>

                <div class="table-responsive border rounded">
                    <table class="table table-hover table-striped align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th style="width: 80px;">ID</th>
                                <th>Đơn Hàng</th>
                                <th>Người Hưởng Hoa Hồng</th>
                                <th>Khoản Thưởng</th>
                                <th style="width: 100px;">Tỷ Lệ</th>
                                <th style="width: 140px;">Tiền Hoa Hồng</th>
                                <th style="width: 120px;">Trạng Thái</th>
                                <th style="width: 160px;">Thời Điểm</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="c in payload.commissions.data" :key="c.id">
                                <td class="fw-bold text-muted">#{{ c.id }}</td>
                                <td>
                                    <span class="font-monospace fw-bold text-primary">{{ c.order_code || (c.order_id ? `#${c.order_id}` : '-') }}</span>
                                </td>
                                <td>
                                    <div class="fw-semibold text-dark">{{ c.beneficiary_name || ('ID: ' + c.beneficiary_id) }}</div>
                                    <div v-if="c.beneficiary_phone" class="text-muted small"><i class="ti ti-phone me-1"></i>{{ c.beneficiary_phone }}</div>
                                </td>
                                <td>
                                    <span class="badge bg-secondary-subtle text-dark border">{{ c.commission_type }}</span>
                                </td>
                                <td class="fw-semibold">{{ c.percentage }}%</td>
                                <td class="fw-bold text-success">{{ formatPrice(c.commission_amount) }}</td>
                                <td>
                                    <span class="badge" :class="commissionBadge(c.status)">{{ c.status }}</span>
                                </td>
                                <td class="text-muted small">{{ formatDateTime(c.created_at) }}</td>
                            </tr>
                            <tr v-if="!payload.commissions.data?.length">
                                <td colspan="8" class="text-center py-4 text-muted">Không có giao dịch hoa hồng nào.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Pagination -->
                <div v-if="payload.commissions.total > payload.commissions.per_page" class="d-flex justify-content-between align-items-center mt-3">
                    <span class="text-muted small">
                        Hiển thị {{ payload.commissions.data?.length }} / {{ payload.commissions.total }} mục
                    </span>
                    <ul class="pagination pagination-sm m-0">
                        <li class="page-item" :class="{ disabled: payload.commissions.current_page <= 1 }">
                            <button class="page-link" @click="loadData({ commissions_page: payload.commissions.current_page - 1 })">Trước</button>
                        </li>
                        <li class="page-item active">
                            <span class="page-link">{{ payload.commissions.current_page }}</span>
                        </li>
                        <li class="page-item" :class="{ disabled: payload.commissions.current_page >= payload.commissions.last_page }">
                            <button class="page-link" @click="loadData({ commissions_page: payload.commissions.current_page + 1 })">Sau</button>
                        </li>
                    </ul>
                </div>
            </div>

            <!-- TAB 2: AFFILIATES PARTNERS -->
            <div v-if="activeTab === 'affiliates'" class="card-body p-3">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div class="d-flex align-items-center gap-2" style="min-width: 280px;">
                        <input
                            v-model="searchQuery"
                            type="text"
                            class="form-control form-control-sm"
                            placeholder="Tìm kiếm đối tác..."
                            @keyup.enter="loadData({ affiliates_page: 1 })"
                        />
                        <button type="button" class="btn btn-sm btn-light border" @click="loadData({ affiliates_page: 1 })">
                            <i class="ti ti-search"></i>
                        </button>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <button type="button" class="btn btn-sm btn-outline-success" @click="exportAffiliatesExcel">
                            <i class="ti ti-file-spreadsheet me-1"></i> Xuất Excel Đối Tác
                        </button>
                    </div>
                </div>

                <div class="table-responsive border rounded">
                    <table class="table table-hover table-striped align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th style="width: 70px;">ID</th>
                                <th>Họ Tên / Liên Hệ</th>
                                <th>Mã Ref và Link Chia Sẻ</th>
                                <th>Người Bảo Trợ</th>
                                <th style="width: 120px;">Đơn Đã Bán</th>
                                <th style="width: 140px;">Hoa Hồng Tích Lũy</th>
                                <th style="width: 110px;">Trạng Thái</th>
                                <th style="width: 100px;" class="text-end">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="a in payload.affiliates?.data" :key="a.id">
                                <td class="fw-bold text-muted">#{{ a.id }}</td>
                                <td>
                                    <div class="fw-bold text-dark">{{ a.name }}</div>
                                    <div class="text-muted small">{{ a.email }}</div>
                                    <div v-if="a.phone" class="text-muted small"><i class="ti ti-phone me-1"></i>{{ a.phone }}</div>
                                </td>
                                <td>
                                    <div class="d-flex align-items-center gap-1">
                                        <code class="fw-bold text-primary">{{ a.affiliate_code }}</code>
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-secondary p-1 py-0"
                                            title="Copy link giới thiệu"
                                            @click="copyRef(a.affiliate_code)"
                                        >
                                            <i class="ti" :class="copiedCode === a.affiliate_code ? 'ti-check text-success' : 'ti-copy'"></i>
                                        </button>
                                    </div>
                                    <div class="text-muted small mt-1 font-monospace text-truncate" style="max-width: 220px;">
                                        ?ref={{ a.affiliate_code }}
                                    </div>
                                </td>
                                <td>
                                    <span class="badge bg-light text-dark border">{{ a.parent_name }}</span>
                                </td>
                                <td class="fw-bold text-center">{{ a.total_orders }}</td>
                                <td class="fw-bold text-success">{{ formatPrice(a.total_earned) }}</td>
                                <td>
                                    <span class="badge" :class="a.affiliate_status === 'active' ? 'bg-success text-white' : 'bg-danger text-white'">
                                        {{ a.affiliate_status === 'active' ? 'Hoạt Động' : 'Tạm Khóa' }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <button
                                        type="button"
                                        class="btn btn-sm"
                                        :class="a.affiliate_status === 'active' ? 'btn-outline-danger' : 'btn-outline-success'"
                                        :title="a.affiliate_status === 'active' ? 'Khóa CTV này' : 'Mở khóa CTV này'"
                                        @click="togglePartnerStatus(a)"
                                    >
                                        <i class="ti" :class="a.affiliate_status === 'active' ? 'ti-lock' : 'ti-lock-open'"></i>
                                    </button>
                                </td>
                            </tr>
                            <tr v-if="!payload.affiliates?.data?.length">
                                <td colspan="8" class="text-center py-4 text-muted">Không tìm thấy đối tác Affiliate nào.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Pagination -->
                <div v-if="(payload.affiliates?.total || 0) > (payload.affiliates?.per_page || 15)" class="d-flex justify-content-between align-items-center mt-3">
                    <span class="text-muted small">
                        Hiển thị {{ payload.affiliates?.data?.length }} / {{ payload.affiliates?.total }} đối tác
                    </span>
                    <ul class="pagination pagination-sm m-0">
                        <li class="page-item" :class="{ disabled: (payload.affiliates?.current_page || 1) <= 1 }">
                            <button class="page-link" @click="loadData({ affiliates_page: (payload.affiliates?.current_page || 1) - 1 })">Trước</button>
                        </li>
                        <li class="page-item active">
                            <span class="page-link">{{ payload.affiliates?.current_page }}</span>
                        </li>
                        <li class="page-item" :class="{ disabled: (payload.affiliates?.current_page || 1) >= (payload.affiliates?.last_page || 1) }">
                            <button class="page-link" @click="loadData({ affiliates_page: (payload.affiliates?.current_page || 1) + 1 })">Sau</button>
                        </li>
                    </ul>
                </div>
            </div>

            <!-- TAB 3: RÚT TIỀN & CHI TRẢ (WITHDRAWALS) -->
            <div v-if="activeTab === 'withdrawals'" class="card-body p-3">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div class="d-flex align-items-center gap-2" style="min-width: 280px;">
                        <input
                            v-model="searchQuery"
                            type="text"
                            class="form-control form-control-sm"
                            placeholder="Tìm theo tên CTV, số TK ngân hàng..."
                            @keyup.enter="loadData()"
                        />
                        <MerButton variant="secondary" size="sm" icon="ti ti-search" @click="loadData()">Tìm</MerButton>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <MerButton variant="outline-success" size="sm" icon="ti ti-plus" @click="showCreateWithdrawModal = true">
                            Tạo Lệnh Rút Tiền Mới
                        </MerButton>
                        <MerButton variant="outline-primary" size="sm" icon="ti ti-file-spreadsheet" @click="exportWithdrawalsExcel">
                            Xuất Excel Ngân Hàng
                        </MerButton>
                    </div>
                </div>

                <div class="table-responsive border rounded">
                    <table class="table table-hover table-striped align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th style="width: 70px;">ID</th>
                                <th>Cộng Tác Viên</th>
                                <th>Số Tiền Yêu Cầu</th>
                                <th>Phương Thức và Tài Khoản Ngân Hàng</th>
                                <th class="text-center">Trạng Thái</th>
                                <th>Ghi Chú Admin</th>
                                <th>Thời Gian</th>
                                <th class="text-end" style="width: 190px;">Hành Động</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="w in payload.withdrawals?.data" :key="w.id">
                                <td class="fw-bold font-monospace">#{{ w.id }}</td>
                                <td>
                                    <div class="fw-bold text-dark">{{ w.customer_name || 'N/A' }}</div>
                                    <div class="small text-muted">{{ w.customer_phone || w.customer_email || `ID: ${w.customer_id}` }}</div>
                                </td>
                                <td>
                                    <span class="fs-6 fw-bold text-danger">{{ formatPrice(w.amount) }}</span>
                                </td>
                                <td>
                                    <div class="fw-semibold text-primary">
                                        <i class="ti ti-building-bank me-1"></i>{{ w.bank_name || w.payout_method }}
                                    </div>
                                    <div class="small font-monospace" v-if="w.bank_account_number">
                                        STK: <strong>{{ w.bank_account_number }}</strong>
                                        <span v-if="w.bank_account_holder">({{ w.bank_account_holder }})</span>
                                    </div>
                                </td>
                                <td class="text-center">
                                    <span
                                        class="badge text-uppercase"
                                        :class="{
                                            'bg-warning text-dark': w.status === 'pending',
                                            'bg-info text-white': w.status === 'approved',
                                            'bg-success text-white': w.status === 'paid',
                                            'bg-danger text-white': w.status === 'rejected',
                                        }"
                                    >
                                        {{
                                            w.status === 'pending' ? 'Chờ Duyệt' :
                                            w.status === 'approved' ? 'Đã Duyệt (Chờ Chuyển)' :
                                            w.status === 'paid' ? 'Đã Thanh Toán' : 'Bị Từ Chối'
                                        }}
                                    </span>
                                </td>
                                <td class="text-muted small">{{ w.admin_note || '-' }}</td>
                                <td class="text-muted small">
                                    <div>{{ formatDateTime(w.created_at) }}</div>
                                    <div v-if="w.processed_at" class="text-success small">Xong: {{ formatDateTime(w.processed_at) }}</div>
                                </td>
                                <td class="text-end">
                                    <div class="btn-group btn-group-sm" role="group">
                                        <!-- Actions when Pending -->
                                        <template v-if="w.status === 'pending'">
                                            <button
                                                type="button"
                                                class="btn btn-outline-success"
                                                title="Duyệt yêu cầu rút tiền"
                                                :disabled="withdrawing"
                                                @click="handleWithdrawAction(w.id, 'approve')"
                                            >
                                                <i class="ti ti-check me-1"></i>Duyệt
                                            </button>
                                            <button
                                                type="button"
                                                class="btn btn-outline-danger"
                                                title="Từ chối và hoàn tiền vào ví"
                                                :disabled="withdrawing"
                                                @click="handleWithdrawAction(w.id, 'reject')"
                                            >
                                                <i class="ti ti-x"></i>
                                            </button>
                                        </template>

                                        <!-- Actions when Approved -->
                                        <template v-else-if="w.status === 'approved'">
                                            <button
                                                type="button"
                                                class="btn btn-success"
                                                title="Xác nhận đã chuyển tiền thành công"
                                                :disabled="withdrawing"
                                                @click="handleWithdrawAction(w.id, 'paid')"
                                            >
                                                <i class="ti ti-send me-1"></i>Đã Chi Tiền
                                            </button>
                                            <button
                                                type="button"
                                                class="btn btn-outline-danger"
                                                title="Hủy duyệt và hoàn tiền vào ví"
                                                :disabled="withdrawing"
                                                @click="handleWithdrawAction(w.id, 'reject')"
                                            >
                                                <i class="ti ti-x"></i>
                                            </button>
                                        </template>

                                        <span v-else class="text-muted small">Đã hoàn tất</span>
                                    </div>
                                </td>
                            </tr>
                            <tr v-if="!payload.withdrawals?.data?.length">
                                <td colspan="8" class="text-center py-4 text-muted">Chưa có yêu cầu rút tiền nào.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Pagination -->
                <div v-if="(payload.withdrawals?.total || 0) > (payload.withdrawals?.per_page || 15)" class="d-flex justify-content-between align-items-center mt-3">
                    <span class="text-muted small">
                        Hiển thị {{ payload.withdrawals?.data?.length }} / {{ payload.withdrawals?.total }} yêu cầu
                    </span>
                    <ul class="pagination pagination-sm m-0">
                        <li class="page-item" :class="{ disabled: (payload.withdrawals?.current_page || 1) <= 1 }">
                            <button class="page-link" @click="loadData({ withdrawals_page: (payload.withdrawals?.current_page || 1) - 1 })">Trước</button>
                        </li>
                        <li class="page-item active">
                            <span class="page-link">{{ payload.withdrawals?.current_page }}</span>
                        </li>
                        <li class="page-item" :class="{ disabled: (payload.withdrawals?.current_page || 1) >= (payload.withdrawals?.last_page || 1) }">
                            <button class="page-link" @click="loadData({ withdrawals_page: (payload.withdrawals?.current_page || 1) + 1 })">Sau</button>
                        </li>
                    </ul>
                </div>
            </div>

            <!-- TAB 4: CHIẾN DỊCH & LINK GENERATOR / QR -->
            <div v-if="activeTab === 'campaigns'" class="card-body p-3">
                <div class="row g-3">
                    <!-- Left: Interactive Link Generator & QR Code Preview -->
                    <div class="col-lg-5">
                        <div class="card border shadow-sm p-3 h-100 bg-white">
                            <h6 class="fw-bold text-primary mb-2">
                                <i class="ti ti-link me-1"></i>Bộ Tạo Link Tiếp Thị và Mã QR
                            </h6>
                            <p class="text-muted small mb-3">Tự động sinh URL tiếp thị có cookie 30 ngày và mã QR quét trực tiếp cho đối tác</p>

                            <div class="mb-3">
                                <label class="form-label small fw-bold">1. Chọn Cộng Tác Viên (CTV)</label>
                                <select v-model="selectedPartnerCode" class="form-select form-select-sm">
                                    <option value="">-- Mặc định CTV đầu tiên --</option>
                                    <option v-for="a in payload.affiliates?.data" :key="a.id" :value="a.affiliate_code">
                                        {{ a.name }} (Mã: {{ a.affiliate_code }})
                                    </option>
                                </select>
                            </div>

                            <div class="mb-3">
                                <label class="form-label small fw-bold">2. Chọn Chiến Dịch Mục Tiêu</label>
                                <select v-model="selectedCampaignSlug" class="form-select form-select-sm">
                                    <option value="">Trang chủ mặc định</option>
                                    <option v-for="c in payload.campaigns" :key="c.id" :value="c.slug">
                                        {{ c.name }} (Slug: {{ c.slug }})
                                    </option>
                                </select>
                            </div>

                            <div class="mb-3">
                                <label class="form-label small fw-bold">Hoặc Đường Dẫn Sản Phẩm Tùy Chỉnh</label>
                                <input
                                    v-model="customPath"
                                    type="text"
                                    class="form-control form-control-sm"
                                    placeholder="VD: /san-pham/linh-kien-a (nếu muốn dẫn vào sản phẩm cụ thể)"
                                />
                            </div>

                            <!-- Generated Link Box -->
                            <div class="p-3 bg-light rounded border mb-3">
                                <label class="form-label small fw-bold text-success mb-1">
                                    <i class="ti ti-circle-check me-1"></i>Link Tiếp Thị Sinh Ra:
                                </label>
                                <div class="input-group input-group-sm">
                                    <input type="text" class="form-control font-monospace" :value="generatedLink" readonly />
                                    <button class="btn btn-primary" type="button" @click="copyGeneratedTrackingLink">
                                        <i class="ti ti-copy me-1"></i>Copy
                                    </button>
                                </div>
                            </div>

                            <!-- QR Code Preview Box -->
                            <div class="text-center p-3 border rounded bg-white">
                                <div class="small fw-bold text-muted mb-2"><i class="ti ti-qrcode me-1"></i>Mã QR Quét Nhanh Bằng Camera / Zalo</div>
                                <img
                                    :src="qrCodeUrl"
                                    alt="Affiliate QR Code"
                                    class="img-fluid rounded border p-1 shadow-sm"
                                    style="width: 160px; height: 160px;"
                                />
                                <div class="mt-2">
                                    <a :href="qrCodeUrl" target="_blank" download="affiliate-qr.png" class="btn btn-outline-secondary btn-sm">
                                        <i class="ti ti-download me-1"></i>Tải Ảnh QR
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Right: Campaigns Table Manager -->
                    <div class="col-lg-7">
                        <div class="card border shadow-sm p-3 h-100 bg-white">
                            <div class="d-flex align-items-center justify-content-between mb-3 border-bottom pb-2">
                                <div>
                                    <h6 class="fw-bold text-dark mb-0"><i class="ti ti-speakerphone me-1"></i>Danh Sách Chiến Dịch Marketing</h6>
                                    <span class="text-muted small">Các chiến dịch quảng bá có tỷ lệ hoa hồng hoặc link đích riêng</span>
                                </div>
                                <MerButton variant="primary" size="sm" icon="ti ti-plus" @click="openCreateCampaign">
                                    Thêm Chiến Dịch Mới
                                </MerButton>
                            </div>

                            <div class="table-responsive border rounded">
                                <table class="table table-hover table-striped align-middle mb-0">
                                    <thead class="table-light">
                                        <tr>
                                            <th>Tên Chiến Dịch</th>
                                            <th>Slug Tiếp Thị</th>
                                            <th>URL Đích</th>
                                            <th class="text-center">Clicks</th>
                                            <th class="text-center">Đơn Hàng</th>
                                            <th class="text-center">Trạng Thái</th>
                                            <th class="text-end">Thao Tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="c in payload.campaigns" :key="c.id">
                                            <td>
                                                <div class="fw-bold text-dark">{{ c.name }}</div>
                                                <span class="badge bg-secondary-subtle text-secondary small">{{ c.type }}</span>
                                            </td>
                                            <td class="font-monospace fw-semibold text-primary">/ref/{code}/{{ c.slug }}</td>
                                            <td class="small text-muted text-truncate" style="max-width: 140px;" :title="c.target_url">{{ c.target_url }}</td>
                                            <td class="text-center fw-bold">{{ c.clicks_count }}</td>
                                            <td class="text-center fw-bold text-success">{{ c.conversions_count }}</td>
                                            <td class="text-center">
                                                <span class="badge" :class="c.status === 'active' ? 'bg-success' : 'bg-secondary'">
                                                    {{ c.status === 'active' ? 'Hoạt động' : 'Tạm dừng' }}
                                                </span>
                                            </td>
                                            <td class="text-end">
                                                <div class="btn-group btn-group-sm">
                                                    <button class="btn btn-outline-primary" @click="openEditCampaign(c)">
                                                        <i class="ti ti-edit"></i>
                                                    </button>
                                                    <button class="btn btn-outline-danger" @click="handleDeleteCampaign(c.id)">
                                                        <i class="ti ti-trash"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        <tr v-if="!payload.campaigns?.length">
                                            <td colspan="7" class="text-center py-4 text-muted">Chưa có chiến dịch nào. Hãy tạo chiến dịch đầu tiên!</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- TAB 5: MLM HIERARCHY TREE (INTERACTIVE RECURSIVE / LEVEL DISPLAY) -->
            <div v-if="activeTab === 'tree'" class="card-body p-4">
                <div class="d-flex flex-wrap align-items-center justify-content-between mb-3 border-bottom pb-2 gap-2">
                    <div>
                        <h5 class="fw-bold mb-0 text-primary"><i class="ti ti-binary-tree me-1"></i>Sơ Đồ Phả Hệ Mạng Lưới MLM</h5>
                        <p class="text-muted small mb-0">Cây phân cấp cộng tác viên nhiều tầng với chỉ số doanh số và tuyến dưới</p>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <input
                            v-model="treeSearch"
                            type="text"
                            class="form-control form-control-sm"
                            placeholder="Lọc tên đối tác hoặc mã CTV..."
                            style="width: 240px;"
                        />
                        <button type="button" class="btn btn-outline-secondary btn-sm" @click="expandAllNodes">
                            <i class="ti ti-arrows-maximize me-1"></i>Mở Tất Cả
                        </button>
                        <button type="button" class="btn btn-outline-secondary btn-sm" @click="collapseAllNodes">
                            <i class="ti ti-arrows-minimize me-1"></i>Thu Gọn
                        </button>
                    </div>
                </div>

                <div class="p-3 border rounded bg-light">
                    <!-- Root Header -->
                    <div class="d-flex align-items-center justify-content-between mb-3 p-2 bg-white rounded border">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-primary px-3 py-2 fs-6">
                                <i class="ti ti-building me-1"></i>Công Ty / Hệ Thống Gốc (Root Level 0)
                            </span>
                            <span class="text-muted small">Tổng số đối tác trong phả hệ: <strong>{{ payload.tree?.length || payload.affiliates?.total || 0 }}</strong></span>
                        </div>
                        <div class="small text-muted">
                            <i class="ti ti-info-circle me-1"></i>Bấm vào thẻ để mở rộng hoặc thu gọn tuyến dưới
                        </div>
                    </div>

                    <!-- Tree Nodes List -->
                    <div class="tree-container">
                        <div
                            v-for="rootNode in payload.tree"
                            :key="rootNode.id"
                            class="mb-3"
                            v-show="!treeSearch || rootNode.name.toLowerCase().includes(treeSearch.toLowerCase()) || rootNode.affiliate_code.toLowerCase().includes(treeSearch.toLowerCase())"
                        >
                            <!-- Level 1 (F1) Node Card -->
                            <div
                                class="card p-3 border shadow-sm cursor-pointer transition-all"
                                :class="expandedNodeIds.has(rootNode.id) ? 'border-primary bg-white' : 'bg-white'"
                                @click="toggleNode(rootNode.id)"
                            >
                                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                                    <div class="d-flex align-items-center gap-3">
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-light border p-1 rounded-circle"
                                            v-if="rootNode.children && rootNode.children.length"
                                        >
                                            <i :class="expandedNodeIds.has(rootNode.id) ? 'ti ti-chevron-down' : 'ti ti-chevron-right'"></i>
                                        </button>
                                        <div class="avatar bg-primary text-white rounded-circle p-2 d-flex align-items-center justify-content-center" style="width: 38px; height: 38px;">
                                            <i class="ti ti-user fs-5"></i>
                                        </div>
                                        <div>
                                            <div class="d-flex align-items-center gap-2">
                                                <span class="fw-bold text-dark fs-6">{{ rootNode.name }}</span>
                                                <span class="badge bg-primary text-white font-monospace">{{ rootNode.affiliate_code }}</span>
                                                <span class="badge bg-success-subtle text-success border border-success small">Tuyến Trực Tiếp (F1)</span>
                                            </div>
                                            <div class="text-muted small">
                                                <i class="ti ti-phone me-1"></i>{{ rootNode.phone || 'Chưa cập nhật' }} &bull;
                                                <i class="ti ti-mail ms-1 me-1"></i>{{ rootNode.email }}
                                            </div>
                                        </div>
                                    </div>

                                    <div class="d-flex align-items-center gap-3">
                                        <div class="text-end">
                                            <div class="small text-muted">Hoa hồng kiếm được:</div>
                                            <div class="fw-bold text-success fs-6">{{ formatPrice(rootNode.total_earned) }}</div>
                                        </div>
                                        <div class="text-end">
                                            <div class="small text-muted">Đơn hàng:</div>
                                            <span class="badge bg-info-subtle text-info fw-bold">{{ rootNode.total_orders }} đơn</span>
                                        </div>
                                        <span class="badge bg-secondary-subtle text-secondary" v-if="rootNode.children && rootNode.children.length">
                                            <i class="ti ti-users me-1"></i>{{ rootNode.children.length }} tuyến dưới
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <!-- Level 2 (F2) Sub-branch -->
                            <div
                                v-if="expandedNodeIds.has(rootNode.id) && rootNode.children && rootNode.children.length"
                                class="ms-4 mt-2 ps-3 border-start border-3 border-primary"
                            >
                                <div
                                    v-for="f2Node in rootNode.children"
                                    :key="f2Node.id"
                                    class="mb-2"
                                >
                                    <div
                                        class="card p-2 border shadow-sm bg-white cursor-pointer"
                                        @click.stop="toggleNode(f2Node.id)"
                                    >
                                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                                            <div class="d-flex align-items-center gap-2">
                                                <button
                                                    type="button"
                                                    class="btn btn-sm btn-light p-1 rounded-circle border"
                                                    v-if="f2Node.children && f2Node.children.length"
                                                >
                                                    <i :class="expandedNodeIds.has(f2Node.id) ? 'ti ti-chevron-down' : 'ti ti-chevron-right'"></i>
                                                </button>
                                                <span class="badge bg-warning-subtle text-warning border border-warning small">Cấp F2</span>
                                                <span class="fw-bold text-dark">{{ f2Node.name }}</span>
                                                <span class="badge bg-light text-muted font-monospace">{{ f2Node.affiliate_code }}</span>
                                            </div>
                                            <div class="d-flex align-items-center gap-3">
                                                <span class="small text-muted">Đã nhận: <strong class="text-success">{{ formatPrice(f2Node.total_earned) }}</strong></span>
                                                <span class="badge bg-secondary-subtle text-secondary small">{{ f2Node.total_orders }} đơn</span>
                                                <span class="badge bg-light text-muted small" v-if="f2Node.children && f2Node.children.length">
                                                    {{ f2Node.children.length }} F3
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Level 3 (F3) Sub-branch -->
                                    <div
                                        v-if="expandedNodeIds.has(f2Node.id) && f2Node.children && f2Node.children.length"
                                        class="ms-4 mt-2 ps-3 border-start border-2 border-warning"
                                    >
                                        <div
                                            v-for="f3Node in f2Node.children"
                                            :key="f3Node.id"
                                            class="card p-2 border bg-white mb-1 shadow-sm"
                                        >
                                            <div class="d-flex align-items-center justify-content-between">
                                                <div class="d-flex align-items-center gap-2">
                                                    <span class="badge bg-info-subtle text-info border border-info small">Cấp F3</span>
                                                    <span class="fw-semibold text-dark">{{ f3Node.name }}</span>
                                                    <span class="badge bg-light text-muted font-monospace">{{ f3Node.affiliate_code }}</span>
                                                </div>
                                                <div class="d-flex align-items-center gap-3">
                                                    <span class="small text-muted">Hoa hồng: <strong class="text-success">{{ formatPrice(f3Node.total_earned) }}</strong></span>
                                                    <span class="badge bg-light text-dark small">{{ f3Node.total_orders }} đơn</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div v-if="!payload.tree?.length" class="text-center py-4 text-muted bg-white rounded border">
                            Chưa có dữ liệu mạng lưới CTV. Đối tác sẽ tự động phân cấp khi có người đăng ký qua liên kết giới thiệu!
                        </div>
                    </div>
                </div>
            </div>

            <!-- TAB 4: COMMISSION RATES (WITH NESTED PILL TABS TO AVOID LONG PAGE BLOAT) -->
            <div v-if="activeTab === 'rates'" class="card-body p-3">
                <!-- Sub-tab Selector -->
                <div class="d-flex flex-wrap gap-2 mb-3 pb-2 border-bottom">
                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="rateSubTab === 'personal' ? 'btn-primary' : 'btn-outline-secondary'"
                        @click="rateSubTab = 'personal'"
                    >
                        <i class="ti ti-user-check me-1"></i>[V2] 1. Doanh Số Cá Nhân (5 Cấp)
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="rateSubTab === 'director' ? 'btn-primary' : 'btn-outline-secondary'"
                        @click="rateSubTab = 'director'"
                    >
                        <i class="ti ti-award me-1"></i>[V2] 2. Thưởng Giám Đốc Giới Thiệu
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="rateSubTab === 'group_pool' ? 'btn-primary' : 'btn-outline-secondary'"
                        @click="rateSubTab = 'group_pool'"
                    >
                        <i class="ti ti-world me-1"></i>[V2] 3 và 4. Nhóm và Quỹ Toàn Cầu
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="rateSubTab === 'excellence' ? 'btn-primary' : 'btn-outline-secondary'"
                        @click="rateSubTab = 'excellence'"
                    >
                        <i class="ti ti-sparkles me-1"></i>[V2] 5. Thưởng Xuất Sắc Tháng
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="rateSubTab === 'v1' ? 'btn-primary' : 'btn-outline-secondary'"
                        @click="rateSubTab = 'v1'"
                    >
                        <i class="ti ti-hierarchy-2 me-1"></i>[V1] Bảng Đa Cấp Phả Hệ Flat
                    </button>
                </div>

                <!-- Sub-tab 1: Personal Sales -->
                <div v-if="rateSubTab === 'personal'">
                    <h6 class="fw-bold text-primary mb-2">Bảng Tỷ Lệ Hoa Hồng Cá Nhân (Cấp 1 đến Cấp 5)</h6>
                    <div class="table-responsive border rounded">
                        <table class="table table-hover table-striped align-middle mb-0">
                            <thead class="table-light">
                                <tr>
                                    <th>Cấp Bậc</th>
                                    <th>Ngưỡng Mở Khóa (Trọn Đời)</th>
                                    <th>Ngưỡng Duy Trì (Tháng)</th>
                                    <th>Tỷ Lệ Hoa Hồng</th>
                                    <th class="text-center">Trạng Thái</th>
                                    <th>Mô Tả</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="r in payload.ratesV2.personal_sales" :key="r.id">
                                    <td><span class="badge bg-primary text-white">Cấp {{ r.level }}</span></td>
                                    <td class="font-monospace fw-bold">{{ formatPrice(r.unlock ?? 0) }}</td>
                                    <td class="font-monospace">{{ formatPrice(r.maintain ?? 0) }}</td>
                                    <td><span class="badge bg-success-subtle text-success fs-6 fw-bold">{{ r.pct }}%</span></td>
                                    <td class="text-center">
                                        <button type="button" class="btn btn-sm" :class="r.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleV2(r.id)">
                                            {{ r.is_active ? 'BẬT' : 'TẮT' }}
                                        </button>
                                    </td>
                                    <td class="text-muted small">{{ r.description }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Sub-tab 2: Director Referral -->
                <div v-if="rateSubTab === 'director'">
                    <h6 class="fw-bold text-primary mb-2">Thưởng Giám Đốc Giới Thiệu Trực Tiếp (Dành Cho Cấp 3 - 5)</h6>
                    <div class="table-responsive border rounded">
                        <table class="table table-hover table-striped align-middle mb-0">
                            <thead class="table-light">
                                <tr>
                                    <th>Cấp Bậc Giám Đốc</th>
                                    <th>Tỷ Lệ Thưởng Thêm</th>
                                    <th class="text-center">Trạng Thái</th>
                                    <th>Mô Tả</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="r in payload.ratesV2.referral_director" :key="r.id">
                                    <td><span class="badge bg-primary text-white">Cấp {{ r.level }}</span></td>
                                    <td><span class="badge bg-success-subtle text-success fs-6 fw-bold">{{ r.pct }}%</span></td>
                                    <td class="text-center">
                                        <button type="button" class="btn btn-sm" :class="r.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleV2(r.id)">
                                            {{ r.is_active ? 'BẬT' : 'TẮT' }}
                                        </button>
                                    </td>
                                    <td class="text-muted small">{{ r.description }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Sub-tab 3: Group & Global Pool -->
                <div v-if="rateSubTab === 'group_pool'">
                    <h6 class="fw-bold text-primary mb-2">Doanh Số Nhóm và Quỹ Đồng Chia Toàn Cầu</h6>
                    <div class="table-responsive border rounded">
                        <table class="table table-hover table-striped align-middle mb-0">
                            <thead class="table-light">
                                <tr>
                                    <th>Khoản Thưởng</th>
                                    <th>Điều Kiện / Ngưỡng</th>
                                    <th>Tỷ Lệ Chi Trả</th>
                                    <th class="text-center">Trạng Thái</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="r in payload.ratesV2.group_sales" :key="`g-${r.id}`">
                                    <td class="fw-bold">Hoa hồng doanh số nhóm</td>
                                    <td>Doanh số &gt;= {{ formatPrice(r.threshold ?? 0) }}</td>
                                    <td><span class="badge bg-success-subtle text-success fs-6 fw-bold">{{ r.pct }}%</span></td>
                                    <td class="text-center">
                                        <button type="button" class="btn btn-sm" :class="r.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleV2(r.id)">
                                            {{ r.is_active ? 'BẬT' : 'TẮT' }}
                                        </button>
                                    </td>
                                </tr>
                                <tr v-for="r in payload.ratesV2.global_pool" :key="`p-${r.id}`">
                                    <td class="fw-bold">Quỹ chia toàn cầu</td>
                                    <td>Thủ lĩnh Cấp 5 toàn quốc</td>
                                    <td><span class="badge bg-success-subtle text-success fs-6 fw-bold">{{ r.pct }}%</span></td>
                                    <td class="text-center">
                                        <button type="button" class="btn btn-sm" :class="r.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleV2(r.id)">
                                            {{ r.is_active ? 'BẬT' : 'TẮT' }}
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Sub-tab 4: Excellence Bonus -->
                <div v-if="rateSubTab === 'excellence'">
                    <h6 class="fw-bold text-primary mb-2">Thưởng Doanh Số Xuất Sắc Hàng Tháng (Excellence Bonus)</h6>
                    <div class="table-responsive border rounded">
                        <table class="table table-hover table-striped align-middle mb-0">
                            <thead class="table-light">
                                <tr>
                                    <th>Cấp Bậc</th>
                                    <th>Ngưỡng Doanh Số Tháng</th>
                                    <th>Thưởng Thêm (%)</th>
                                    <th class="text-center">Trạng Thái</th>
                                    <th>Mô Tả</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="r in payload.ratesV2.excellence_bonus" :key="r.id">
                                    <td><span class="badge bg-primary text-white">Cấp {{ r.level }}</span></td>
                                    <td class="font-monospace fw-bold">{{ formatPrice(r.threshold ?? 0) }}</td>
                                    <td><span class="badge bg-warning-subtle text-warning fs-6 fw-bold">+{{ r.pct }}%</span></td>
                                    <td class="text-center">
                                        <button type="button" class="btn btn-sm" :class="r.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleV2(r.id)">
                                            {{ r.is_active ? 'BẬT' : 'TẮT' }}
                                        </button>
                                    </td>
                                    <td class="text-muted small">{{ r.description }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Sub-tab 5: V1 Flat Rates -->
                <div v-if="rateSubTab === 'v1'">
                    <h6 class="fw-bold text-primary mb-2">Bảng Tỷ Lệ Hoa Hồng Đa Cấp Flat (V1 Phả Hệ Cha - Con)</h6>
                    <div class="table-responsive border rounded">
                        <table class="table table-hover table-striped align-middle mb-0">
                            <thead class="table-light">
                                <tr>
                                    <th>Cấp Bậc Phả Hệ</th>
                                    <th>Tỷ Lệ Hoa Hồng (%)</th>
                                    <th class="text-center">Trạng Thái</th>
                                    <th>Mô Tả</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="r in payload.ratesV1" :key="r.id">
                                    <td><span class="badge bg-secondary text-white">Cấp {{ r.level }}</span></td>
                                    <td><span class="badge bg-success-subtle text-success fs-6 fw-bold">{{ r.percentage }}%</span></td>
                                    <td class="text-center">
                                        <button type="button" class="btn btn-sm" :class="r.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleV1(r.id)">
                                            {{ r.is_active ? 'BẬT' : 'TẮT' }}
                                        </button>
                                    </td>
                                    <td class="text-muted small">{{ r.description }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- TAB 5: BADGES & MOBILE WAREHOUSE -->
            <div v-if="activeTab === 'badges'" class="card-body p-3">
                <h6 class="fw-bold text-primary mb-2">Quy Định Danh Hiệu và Chiết Khấu Kho Di Động</h6>
                <div class="table-responsive border rounded">
                    <table class="table table-hover table-striped align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th>Mã Huy Hiệu</th>
                                <th>Tên Danh Hiệu</th>
                                <th>Tiêu Chí Xét Đạt</th>
                                <th>Ngưỡng Doanh Số</th>
                                <th>Độ Ưu Tiên</th>
                                <th class="text-center">Trạng Thái</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="b in payload.badgeRules" :key="b.id">
                                <td><code>{{ b.code }}</code></td>
                                <td>
                                    <span class="badge fw-bold" :style="{ backgroundColor: b.badge_color || '#0d6efd', color: '#fff' }">
                                        <i :class="b.badge_icon || 'ti ti-medal'" class="me-1"></i>{{ b.title }}
                                    </span>
                                </td>
                                <td><span class="badge bg-light text-dark border">{{ b.metric }}</span></td>
                                <td class="font-monospace fw-bold">{{ formatPrice(b.threshold) }}</td>
                                <td>{{ b.priority }}</td>
                                <td class="text-center">
                                    <button type="button" class="btn btn-sm" :class="b.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleBadge(b.id)">
                                        {{ b.is_active ? 'BẬT' : 'TẮT' }}
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- TAB 6: WALLET LEDGER -->
            <div v-if="activeTab === 'ledger'" class="card-body p-3">
                <div class="d-flex align-items-center justify-content-between mb-3">
                    <h6 class="fw-bold text-primary mb-0">Sổ Cái Biến Động Số Dư (Wallet Ledger Audit Trail)</h6>
                    <button type="button" class="btn btn-sm btn-outline-success" @click="exportLedgerExcel">
                        <i class="ti ti-file-spreadsheet me-1"></i> Xuất Excel Sổ Cái
                    </button>
                </div>

                <div class="table-responsive border rounded">
                    <table class="table table-hover table-striped align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th style="width: 80px;">ID</th>
                                <th>Khách Hàng / Đối Tác</th>
                                <th>Đơn Hàng</th>
                                <th>Loại Biến Động</th>
                                <th style="width: 130px;">Số Tiền</th>
                                <th style="width: 120px;">Số Dư Trước</th>
                                <th style="width: 120px;">Số Dư Sau</th>
                                <th>Ghi Chú</th>
                                <th style="width: 160px;">Thời Gian</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="l in payload.ledger.data" :key="l.id">
                                <td class="fw-bold text-muted">#{{ l.id }}</td>
                                <td>
                                    <span class="fw-semibold text-dark">{{ l.customer_name || ('ID: ' + l.customer_id) }}</span>
                                </td>
                                <td>
                                    <span class="font-monospace text-primary">{{ l.order_id ? `#${l.order_id}` : '-' }}</span>
                                </td>
                                <td>
                                    <span class="badge" :class="l.direction === 'credit' ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'">
                                        {{ l.direction === 'credit' ? '+ CỘNG' : '- TRỪ' }} ({{ l.entry_type }})
                                    </span>
                                </td>
                                <td class="fw-bold" :class="l.direction === 'credit' ? 'text-success' : 'text-danger'">
                                    {{ formatPrice(l.amount) }}
                                </td>
                                <td class="font-monospace small">{{ formatPrice(l.balance_before) }}</td>
                                <td class="font-monospace small fw-bold">{{ formatPrice(l.balance_after) }}</td>
                                <td class="text-muted small">{{ l.note }}</td>
                                <td class="text-muted small">{{ formatDateTime(l.created_at) }}</td>
                            </tr>
                            <tr v-if="!payload.ledger.data?.length">
                                <td colspan="9" class="text-center py-4 text-muted">Chưa có bản ghi biến động sổ cái nào.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Pagination -->
                <div v-if="payload.ledger.total > payload.ledger.per_page" class="d-flex justify-content-between align-items-center mt-3">
                    <span class="text-muted small">
                        Hiển thị {{ payload.ledger.data?.length }} / {{ payload.ledger.total }} mục
                    </span>
                    <ul class="pagination pagination-sm m-0">
                        <li class="page-item" :class="{ disabled: payload.ledger.current_page <= 1 }">
                            <button class="page-link" @click="loadData({ ledger_page: payload.ledger.current_page - 1 })">Trước</button>
                        </li>
                        <li class="page-item active">
                            <span class="page-link">{{ payload.ledger.current_page }}</span>
                        </li>
                        <li class="page-item" :class="{ disabled: payload.ledger.current_page >= payload.ledger.last_page }">
                            <button class="page-link" @click="loadData({ ledger_page: payload.ledger.current_page + 1 })">Sau</button>
                        </li>
                    </ul>
                </div>
            </div>

            <!-- TAB 7: SETTINGS -->
            <div v-if="activeTab === 'settings'" class="card-body p-4">
                <form @submit.prevent="saveSettings">
                    <div class="row g-3">
                        <div class="col-md-6">
                            <label class="form-check form-switch mb-2">
                                <input v-model="settingsForm.affiliate_enabled" name="affiliate_enabled" class="form-check-input" type="checkbox">
                                <span class="form-check-label fw-bold">Kích Hoạt Module Affiliate và Hoa Hồng</span>
                            </label>
                            <p class="text-muted small">Khi tắt, hệ thống sẽ bỏ qua mọi tính toán hoa hồng trên các đơn hàng mới.</p>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-bold">Phương Thức Tính Toán Mặc Định</label>
                            <select v-model="settingsForm.affiliate_calculation_method" name="affiliate_calculation_method" class="form-select">
                                <option value="2">Phương thức V2: 5 Khoản Nâng Cao (Cá nhân, Giám đốc, Nhóm, Quỹ toàn cầu, Xuất sắc)</option>
                                <option value="1">Phương thức V1: Đa Cấp Phả Hệ Flat (Duyệt theo cây phả hệ cha con)</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-bold">Trạng Thái Đơn Hàng Tính Doanh Số</label>
                            <input v-model="settingsForm.affiliate_completed_statuses" name="affiliate_completed_statuses" type="text" class="form-control">
                            <p class="text-muted small mt-1">Phân cách bằng dấu phẩy. Mặc định: completed, processing</p>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-bold">Hạn Mức Ngân Sách Tối Đa Cho V2 (%)</label>
                            <input v-model="settingsForm.affiliate_v2_total_budget_percentage" name="affiliate_v2_total_budget_percentage" type="number" step="0.1" class="form-control">
                            <p class="text-muted small mt-1">Tổng chi hoa hồng tối đa trên 1 đơn hàng (chống thâm hụt ngân sách).</p>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label fw-bold">Tỷ Lệ Mặc Định V1 (%)</label>
                            <input v-model="settingsForm.affiliate_default_v1_percentage" name="affiliate_default_v1_percentage" type="number" step="0.1" class="form-control">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label fw-bold">Chiết Khấu Tối Thiểu Kho Di Động (%)</label>
                            <input v-model="settingsForm.affiliate_mobile_warehouse_min_discount" name="affiliate_mobile_warehouse_min_discount" type="number" step="0.1" class="form-control">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label fw-bold">Múi Giờ Chu Kỳ Tháng</label>
                            <input v-model="settingsForm.affiliate_timezone" name="affiliate_timezone" type="text" class="form-control">
                        </div>
                        <div class="col-12 text-end mt-4">
                            <MerButton type="submit" variant="primary" :loading="saving" icon="ti ti-device-floppy">
                                Lưu Cấu Hình Vận Hành
                            </MerButton>
                        </div>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal: Tạo Lệnh Rút Tiền Mới -->
        <div v-if="showCreateWithdrawModal" class="modal-backdrop-custom d-flex align-items-center justify-content-center">
            <div class="card shadow-lg border-0" style="width: 520px; max-width: 95vw; z-index: 1055;">
                <div class="card-header bg-white d-flex align-items-center justify-content-between p-3 border-bottom">
                    <h5 class="mb-0 fw-bold text-primary"><i class="ti ti-cash me-1"></i>Tạo Yêu Cầu Rút Tiền Hộ Đối Tác</h5>
                    <button type="button" class="btn-close" @click="showCreateWithdrawModal = false"></button>
                </div>
                <div class="card-body p-3">
                    <div class="mb-3">
                        <label class="form-label small fw-bold">Chọn Đối Tác / CTV <span class="text-danger">*</span></label>
                        <select v-model="newWithdraw.customer_id" class="form-select form-select-sm">
                            <option :value="0">-- Chọn đối tác CTV --</option>
                            <option v-for="a in payload.affiliates?.data" :key="a.id" :value="a.id">
                                {{ a.name }} (Số dư ví: {{ formatPrice(a.total_earned) }})
                            </option>
                        </select>
                    </div>
                    <div class="row g-2 mb-3">
                        <div class="col-6">
                            <label class="form-label small fw-bold">Số Tiền Rút (VNĐ) <span class="text-danger">*</span></label>
                            <input v-model="newWithdraw.amount" type="number" step="10000" class="form-control form-control-sm" />
                        </div>
                        <div class="col-6">
                            <label class="form-label small fw-bold">Phương Thức</label>
                            <select v-model="newWithdraw.payout_method" class="form-select form-select-sm">
                                <option value="bank">Chuyển Khoản Ngân Hàng</option>
                                <option value="momo">Ví MoMo</option>
                                <option value="zalopay">ZaloPay</option>
                                <option value="cash">Tiền Mặt</option>
                            </select>
                        </div>
                    </div>
                    <div class="mb-2">
                        <label class="form-label small fw-bold">Tên Ngân Hàng</label>
                        <input v-model="newWithdraw.bank_name" type="text" class="form-control form-control-sm" placeholder="VD: Vietcombank, MB Bank, Techcombank..." />
                    </div>
                    <div class="row g-2 mb-3">
                        <div class="col-6">
                            <label class="form-label small fw-bold">Số Tài Khoản</label>
                            <input v-model="newWithdraw.bank_account_number" type="text" class="form-control form-control-sm" placeholder="VD: 1903..." />
                        </div>
                        <div class="col-6">
                            <label class="form-label small fw-bold">Tên Chủ Tài Khoản</label>
                            <input v-model="newWithdraw.bank_account_holder" type="text" class="form-control form-control-sm" placeholder="NGUYEN VAN A" />
                        </div>
                    </div>
                    <div class="mb-3">
                        <label class="form-label small fw-bold">Ghi Chú</label>
                        <textarea v-model="newWithdraw.note" rows="2" class="form-control form-control-sm" placeholder="Ghi chú chi trả..."></textarea>
                    </div>
                    <div class="d-flex justify-content-end gap-2">
                        <button type="button" class="btn btn-secondary btn-sm" @click="showCreateWithdrawModal = false">Đóng</button>
                        <button type="button" class="btn btn-success btn-sm" :disabled="withdrawing" @click="submitCreateWithdraw">
                            <i class="ti ti-check me-1"></i>Xác Nhận Tạo Lệnh Rút
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Modal: Thêm / Sửa Chiến Dịch Marketing -->
        <div v-if="showCampaignModal" class="modal-backdrop-custom d-flex align-items-center justify-content-center">
            <div class="card shadow-lg border-0" style="width: 520px; max-width: 95vw; z-index: 1055;">
                <div class="card-header bg-white d-flex align-items-center justify-content-between p-3 border-bottom">
                    <h5 class="mb-0 fw-bold text-primary">
                        <i class="ti ti-speakerphone me-1"></i>{{ campaignForm.id ? 'Sửa Chiến Dịch' : 'Thêm Chiến Dịch Mới' }}
                    </h5>
                    <button type="button" class="btn-close" @click="showCampaignModal = false"></button>
                </div>
                <div class="card-body p-3">
                    <div class="mb-3">
                        <label class="form-label small fw-bold">Tên Chiến Dịch <span class="text-danger">*</span></label>
                        <input v-model="campaignForm.name" type="text" class="form-control form-control-sm" placeholder="VD: Khuyến Mãi Mùa Hè 2026" />
                    </div>
                    <div class="row g-2 mb-3">
                        <div class="col-6">
                            <label class="form-label small fw-bold">Slug Tiếp Thị (URL code)</label>
                            <input v-model="campaignForm.slug" type="text" class="form-control form-control-sm" placeholder="VD: khuyen-mai-he" />
                        </div>
                        <div class="col-6">
                            <label class="form-label small fw-bold">Loại Chiến Dịch</label>
                            <select v-model="campaignForm.type" class="form-select form-select-sm">
                                <option value="product">Sản Phẩm</option>
                                <option value="category">Danh Mục</option>
                                <option value="general">Toàn Shop</option>
                                <option value="seasonal">Sự Kiện Mùa</option>
                            </select>
                        </div>
                    </div>
                    <div class="mb-3">
                        <label class="form-label small fw-bold">URL Đích Đến (Target URL)</label>
                        <input v-model="campaignForm.target_url" type="text" class="form-control form-control-sm" placeholder="VD: /products hoặc https://..." />
                    </div>
                    <div class="row g-2 mb-3">
                        <div class="col-4">
                            <label class="form-label small fw-bold">% Hoa Hồng Riêng</label>
                            <input v-model="campaignForm.rate_override" type="number" step="0.5" class="form-control form-control-sm" placeholder="Để trống nếu mặc định" />
                        </div>
                        <div class="col-4">
                            <label class="form-label small fw-bold">Lưu Cookie (Ngày)</label>
                            <input v-model="campaignForm.cookie_days" type="number" class="form-control form-control-sm" />
                        </div>
                        <div class="col-4">
                            <label class="form-label small fw-bold">Trạng Thái</label>
                            <select v-model="campaignForm.status" class="form-select form-select-sm">
                                <option value="active">Hoạt Động</option>
                                <option value="paused">Tạm Dừng</option>
                            </select>
                        </div>
                    </div>
                    <div class="d-flex justify-content-end gap-2 mt-3">
                        <button type="button" class="btn btn-secondary btn-sm" @click="showCampaignModal = false">Hủy</button>
                        <button type="button" class="btn btn-primary btn-sm" :disabled="saving" @click="submitSaveCampaign">
                            <i class="ti ti-device-floppy me-1"></i>Lưu Chiến Dịch
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.font-monospace {
    font-family: monospace;
}
.nav-pills .nav-link {
    color: #495057;
    border-radius: 6px;
    transition: all 0.15s ease-in-out;
}
.nav-pills .nav-link.active {
    background-color: #0d6efd;
    color: #fff;
    box-shadow: 0 2px 6px rgba(13, 110, 253, 0.25);
}
.modal-backdrop-custom {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.5);
    z-index: 1050;
}
.cursor-pointer {
    cursor: pointer;
}
.transition-all {
    transition: all 0.2s ease-in-out;
}
</style>
