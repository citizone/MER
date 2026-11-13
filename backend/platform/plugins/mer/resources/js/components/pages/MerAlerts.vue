<template>
    <div class="mer-alerts-page">
        <!-- Header & Bộ lọc trạng thái -->
        <div class="card shadow-sm border-0 mb-4 bg-body">
            <div class="card-body p-3 p-md-4">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div>
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <span class="badge bg-danger text-white p-2 rounded-2 shadow-sm">
                                <i class="ti ti-bell-ringing fs-3"></i>
                            </span>
                            <h3 class="mb-0 fw-bold text-dark">
                                Trung Tâm Cảnh Báo & Việc Cần Xử Lý
                            </h3>
                        </div>
                        <p class="text-secondary small mb-0 ms-1">
                            Tự động giám sát đơn hàng tồn đọng, rủi ro tồn kho dưới định mức, biến động công nợ và sự cố kỹ thuật.
                        </p>
                    </div>

                    <div class="d-flex flex-wrap align-items-center gap-2">
                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm shadow-sm"
                            :disabled="loading"
                            title="Làm mới cảnh báo"
                            @click="refreshData"
                        >
                            <i class="ti ti-refresh" :class="{ 'ti-spin': loading }"></i> Làm mới
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- THỐNG KÊ NHANH CẢNH BÁO -->
        <div class="row row-cards mb-4">
            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-danger border-3 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Khẩn Cấp Cần Xử Lý</span>
                            <span class="avatar avatar-sm rounded bg-danger-lt text-danger">
                                <i class="ti ti-flame fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-danger mb-0">
                            {{ stats.critical }} <span class="fs-5 fw-normal text-secondary">việc</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-warning border-3 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Cảnh Báo Chú Ý</span>
                            <span class="avatar avatar-sm rounded bg-warning-lt text-warning">
                                <i class="ti ti-alert-triangle fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-warning mb-0">
                            {{ stats.warning }} <span class="fs-5 fw-normal text-secondary">mục</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-info border-3 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Thông Tin Vận Hành</span>
                            <span class="avatar avatar-sm rounded bg-info-lt text-info">
                                <i class="ti ti-info-circle fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-info mb-0">
                            {{ stats.info }} <span class="fs-5 fw-normal text-secondary">tin</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-success border-3 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Đã Giải Quyết Hôm Nay</span>
                            <span class="avatar avatar-sm rounded bg-success-lt text-success">
                                <i class="ti ti-circle-check fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-success mb-0">
                            {{ stats.resolvedToday }} <span class="fs-5 fw-normal text-secondary">xong</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- BỘ LỌC CHI TIẾT & DANH SÁCH CẢNH BÁO -->
        <div class="card shadow-sm border-0">
            <div class="card-header bg-transparent border-0 d-flex flex-wrap align-items-center justify-content-between gap-3 pb-3">
                <!-- Phân nhóm chuyên mục -->
                <div class="nav nav-pills gap-1">
                    <button
                        v-for="cat in categories"
                        :key="cat.key"
                        type="button"
                        class="nav-link py-1 px-3 small fw-semibold"
                        :class="selectedCategory === cat.key ? 'active shadow-sm' : 'bg-light text-secondary'"
                        @click="selectedCategory = cat.key"
                    >
                        <i :class="cat.icon" class="me-1"></i>{{ cat.label }}
                    </button>
                </div>

                <!-- Tìm kiếm & Lọc mức độ -->
                <div class="d-flex align-items-center gap-2">
                    <select v-model="selectedSeverity" class="form-select form-select-sm" style="width: 140px;">
                        <option value="all">Mọi mức độ</option>
                        <option value="critical">Khẩn cấp</option>
                        <option value="warning">Cảnh báo</option>
                        <option value="info">Thông tin</option>
                    </select>

                    <div class="input-icon" style="width: 220px;">
                        <span class="input-icon-addon"><i class="ti ti-search text-muted"></i></span>
                        <input
                            v-model="searchQuery"
                            type="text"
                            class="form-control form-control-sm"
                            placeholder="Tìm cảnh báo..."
                        />
                    </div>
                </div>
            </div>

            <div class="card-body p-0">
                <div class="list-group list-group-flush">
                    <div
                        v-for="alert in filteredAlerts"
                        :key="alert.id"
                        class="list-group-item p-3 list-group-item-action transition-all"
                        :class="{ 'bg-light-subtle opacity-75': alert.resolved }"
                    >
                        <div class="d-flex align-items-start gap-3">
                            <!-- Severity Icon -->
                            <div class="flex-shrink-0 mt-1">
                                <span class="avatar rounded-2 shadow-sm" :class="severityClass(alert.severity)">
                                    <i :class="severityIcon(alert.severity)" class="fs-2"></i>
                                </span>
                            </div>

                            <!-- Alert Content -->
                            <div class="flex-grow-1">
                                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                                    <div class="d-flex align-items-center gap-2">
                                        <h5 class="mb-0 fw-bold text-dark" :class="{ 'text-decoration-line-through text-muted': alert.resolved }">
                                            {{ alert.title }}
                                        </h5>
                                        <span class="badge badge-sm" :class="categoryBadge(alert.category)">
                                            {{ categoryLabel(alert.category) }}
                                        </span>
                                        <span v-if="alert.resolved" class="badge bg-success-lt text-success badge-sm">
                                            <i class="ti ti-check me-1"></i>Đã xử lý
                                        </span>
                                    </div>
                                    <span class="text-secondary small font-monospace">
                                        <i class="ti ti-clock me-1"></i>{{ alert.timeAgo }}
                                    </span>
                                </div>

                                <p class="text-secondary small mb-2" style="max-width: 800px;">
                                    {{ alert.description }}
                                </p>

                                <!-- Action Buttons -->
                                <div class="d-flex align-items-center gap-2">
                                    <a
                                        v-if="alert.actionUrl && !alert.resolved"
                                        :href="alert.actionUrl"
                                        class="btn btn-sm btn-primary shadow-sm px-3"
                                    >
                                        <i class="ti ti-external-link me-1"></i>{{ alert.actionLabel || 'Xử lý ngay' }}
                                    </a>

                                    <button
                                        v-if="!alert.resolved"
                                        type="button"
                                        class="btn btn-sm btn-outline-success px-3"
                                        @click="resolveAlert(alert)"
                                    >
                                        <i class="ti ti-check me-1"></i>Đánh dấu hoàn thành
                                    </button>

                                    <button
                                        v-else
                                        type="button"
                                        class="btn btn-sm btn-light text-muted px-2"
                                        disabled
                                    >
                                        <i class="ti ti-circle-check text-success me-1"></i>Đã giải quyết
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div v-if="filteredAlerts.length === 0" class="text-center py-5 text-secondary">
                        <i class="ti ti-bell-off fs-1 d-block mb-2 text-muted"></i>
                        Không có cảnh báo nào thỏa mãn điều kiện lọc. Hệ thống đang hoạt động an toàn!
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import type { MerPageMeta, MerAlertsData, MerAlertItem } from '../../types/mer-admin';
import { alertsApi } from '../../services/merAdminClient';

const props = defineProps<{
    meta: MerPageMeta;
    data: Record<string, any>;
}>();

const loading = ref(false);
const selectedCategory = ref('all');
const selectedSeverity = ref('all');
const searchQuery = ref('');

const categories = [
    { key: 'all', label: 'Tất cả', icon: 'ti ti-list' },
    { key: 'order', label: 'Đơn hàng', icon: 'ti ti-shopping-cart' },
    { key: 'inventory', label: 'Tồn kho', icon: 'ti ti-package' },
    { key: 'finance', label: 'Tài chính & Hoa hồng', icon: 'ti ti-wallet' },
    { key: 'system', label: 'Hệ thống & Kỹ thuật', icon: 'ti ti-server' },
];

const alertsData = ref<MerAlertsData>(
    (props.data.alerts as MerAlertsData) || {
        stats: { total: 0, critical: 0, warning: 0, info: 0, resolvedToday: 0 },
        alerts: [],
    }
);

const stats = computed(() => alertsData.value.stats);

const filteredAlerts = computed(() => {
    return alertsData.value.alerts.filter((a) => {
        if (selectedCategory.value !== 'all' && a.category !== selectedCategory.value) {
            return false;
        }
        if (selectedSeverity.value !== 'all' && a.severity !== selectedSeverity.value) {
            return false;
        }
        if (searchQuery.value.trim()) {
            const q = searchQuery.value.toLowerCase();
            return a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q);
        }
        return true;
    });
});

function severityClass(sev: string): string {
    switch (sev) {
        case 'critical':
            return 'bg-danger text-white';
        case 'warning':
            return 'bg-warning text-white';
        default:
            return 'bg-info text-white';
    }
}

function severityIcon(sev: string): string {
    switch (sev) {
        case 'critical':
            return 'ti ti-flame';
        case 'warning':
            return 'ti ti-alert-triangle';
        default:
            return 'ti ti-info-circle';
    }
}

function categoryBadge(cat: string): string {
    switch (cat) {
        case 'order':
            return 'bg-primary-lt text-primary';
        case 'inventory':
            return 'bg-teal-lt text-teal';
        case 'finance':
            return 'bg-purple-lt text-purple';
        case 'system':
            return 'bg-azure-lt text-azure';
        default:
            return 'bg-secondary-lt text-secondary';
    }
}

function categoryLabel(cat: string): string {
    switch (cat) {
        case 'order':
            return 'Đơn hàng';
        case 'inventory':
            return 'Tồn kho';
        case 'finance':
            return 'Tài chính';
        case 'system':
            return 'Hệ thống';
        default:
            return 'Khác';
    }
}

async function loadData() {
    loading.value = true;
    try {
        const res = await alertsApi.getData();
        if (!res.error && res.data) {
            alertsData.value = res.data;
        }
    } catch (e) {
        console.error('Failed to load alerts', e);
    } finally {
        loading.value = false;
    }
}

function refreshData() {
    void loadData();
}

async function resolveAlert(alert: MerAlertItem) {
    try {
        alert.resolved = true;
        stats.value.resolvedToday++;
        if (alert.severity === 'critical') stats.value.critical = Math.max(0, stats.value.critical - 1);
        if (alert.severity === 'warning') stats.value.warning = Math.max(0, stats.value.warning - 1);
        await alertsApi.resolveAlert(alert.id);
    } catch (e) {
        console.error('Failed to resolve alert', e);
    }
}

onMounted(() => {
    if (!alertsData.value.alerts.length) {
        void loadData();
    }
});
</script>

<style scoped>
.transition-all {
    transition: all 0.2s ease-in-out;
}
.list-group-item:hover {
    background-color: #f8fafc;
}
</style>
