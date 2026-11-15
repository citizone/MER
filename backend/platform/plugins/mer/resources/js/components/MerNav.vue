<template>
    <div class="mer-header-navbar mb-4 w-100">
        <div class="card shadow-sm border-0 bg-body w-100" style="border-radius: 12px; overflow: hidden;">
            <div class="card-body p-3 p-md-3">
                <!-- TOP BAR: BRAND INFO & QUICK ACTION -->
                <div class="d-flex align-items-center justify-content-between mb-3 px-1 flex-wrap gap-2 pb-2 border-bottom border-light-subtle">
                    <div class="d-flex align-items-center gap-2 flex-wrap">
                        <span class="badge bg-primary text-white px-2.5 py-1.5 fs-6 shadow-sm d-inline-flex align-items-center">
                            <i class="ti ti-cpu me-1.5 fs-4"></i>{{ t('mer_erp_system', 'MER ERP System') }}
                        </span>
                        <span class="text-secondary small fw-medium d-none d-sm-inline">
                            {{ t('mer_erp_desc', 'Trung tâm điều phối lõi & Quản trị thương mại số toàn diện') }}
                        </span>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <a
                            :href="(routes['mer.orders.index'] || '/admin/mer/orders') + '?action=pos'"
                            class="btn btn-sm btn-success text-white fw-bold d-flex align-items-center px-3 shadow-sm"
                            style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); border: none; height: 32px;"
                            :title="t('pos_quick_sale', 'Bán nhanh tại quầy POS')"
                        >
                            <i class="ti ti-device-desktop-analytics me-1 fs-4"></i>
                            <span>{{ t('pos_button', 'Bán Nhanh POS') }}</span>
                        </a>
                    </div>
                </div>

                <!-- TABS NAVIGATION: 4 PHÂN HỆ LÕI (FULL-WIDTH TABS) -->
                <div class="mer-nav-tabs-wrapper mb-2.5">
                    <ul class="nav nav-pills gap-1.5 flex-nowrap overflow-x-auto pb-1 pb-md-0" role="tablist" style="scrollbar-width: thin;">
                        <li v-for="g in groups" :key="g.key" class="nav-item flex-fill">
                            <button
                                type="button"
                                class="nav-link w-100 py-2 px-3 fw-semibold text-nowrap d-flex align-items-center justify-content-center gap-2 transition-all"
                                :class="{ 'active shadow-sm': activeGroup === g.key, 'text-body': activeGroup !== g.key }"
                                :style="activeGroup === g.key ? '' : 'background: rgba(var(--tblr-body-color-rgb), 0.04);'"
                                @click="activeGroup = g.key"
                            >
                                <i :class="g.icon" class="fs-4"></i>
                                <span>{{ g.label }}</span>
                                <span
                                    class="badge ms-1"
                                    :class="activeGroup === g.key ? 'bg-white text-primary fw-bold' : 'bg-secondary-subtle text-body-secondary'"
                                    style="font-size: 11px;"
                                >
                                    {{ g.items.length }}
                                </span>
                            </button>
                        </li>
                    </ul>
                </div>

                <!-- TAB CONTENT: DANH SÁCH CHỨC NĂNG RỘNG TOÀN DIỆN (FULL-WIDTH PILLS) -->
                <div class="mer-tab-content-panel p-2.5 rounded-3 border bg-light-subtle">
                    <div class="d-flex align-items-center justify-content-between mb-2 px-1 flex-wrap gap-2">
                        <div class="d-flex align-items-center gap-1.5 text-secondary small fw-bold text-uppercase" style="letter-spacing: 0.5px; font-size: 11.5px;">
                            <i class="ti ti-layout-grid text-primary"></i>
                            <span>{{ currentGroup?.label }}</span>
                            <span class="badge badge-sm" :class="currentGroup?.badgeClass" style="font-size: 10px;">{{ currentGroup?.badge }}</span>
                        </div>
                        <div class="text-secondary small d-none d-md-inline" style="font-size: 11px;">
                            <i class="ti ti-info-circle me-0.5"></i>Bấm vào phân hệ để chuyển trang làm việc
                        </div>
                    </div>

                    <div class="d-flex align-items-center flex-wrap gap-1.5">
                        <a
                            v-for="item in currentGroup?.items || []"
                            :key="item.routeName"
                            :href="routes[item.routeName] || item.directUrl || '#'"
                            :target="item.target || undefined"
                            class="nav-pill-item btn btn-sm d-inline-flex align-items-center text-nowrap transition-all"
                            :class="[
                                item.active
                                    ? 'btn-primary fw-bold shadow-sm'
                                    : 'btn-outline-secondary border-0 text-body bg-body'
                            ]"
                            style="padding: 6px 12px; font-size: 12.5px; border-radius: 6px;"
                        >
                            <i :class="item.icon" class="me-1.5 fs-4" :class="item.active ? 'text-white' : 'text-primary'"></i>
                            <span>{{ item.label }}</span>
                            <span v-if="item.active" class="badge bg-white text-primary ms-1.5 p-0.5 rounded-circle" style="width: 6px; height: 6px;"></span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { t } from '../services/i18n';

const props = defineProps<{
    page: string;
    routes: Record<string, string>;
}>();

interface NavItem {
    routeName: string;
    directUrl?: string;
    icon: string;
    label: string;
    active: boolean;
    target?: string;
}

interface NavGroup {
    key: string;
    label: string;
    icon: string;
    badge: string;
    badgeClass: string;
    items: NavItem[];
}

const groups = computed<NavGroup[]>(() => [
    {
        key: 'dashboard',
        label: t('hub_dashboard', 'Bảng Điều Khiển & Giám Sát'),
        icon: 'ti ti-layout-dashboard',
        badge: 'Giám Sát',
        badgeClass: 'bg-primary text-white',
        items: [
            { routeName: 'mer.dashboard', icon: 'ti ti-layout-dashboard', label: t('dashboard', 'Dashboard Tổng Quan'), active: props.page === 'dashboard' },
            { routeName: 'mer.analytics.index', directUrl: '/admin/mer/analytics', icon: 'ti ti-chart-dots', label: 'Báo Cáo Doanh Thu', active: props.page === 'analytics' },
            { routeName: 'mer.alerts.index', directUrl: '/admin/mer/alerts', icon: 'ti ti-bell-ringing', label: 'Trung Tâm Cảnh Báo', active: props.page === 'alerts' },
            { routeName: 'mer.daily-report.index', directUrl: '/admin/mer/daily-report', icon: 'ti ti-calendar-stats', label: 'Báo Cáo Hàng Ngày (EOD)', active: props.page === 'daily-report' },
        ],
    },
    {
        key: 'commerce',
        label: t('hub_commerce', 'Thương Mại & Bán Hàng'),
        icon: 'ti ti-shopping-cart',
        badge: 'Đơn Hàng & POS',
        badgeClass: 'bg-success text-white',
        items: [
            { routeName: 'mer.orders.index', directUrl: '/admin/mer/orders', icon: 'ti ti-shopping-cart', label: t('orders', 'Đơn Hàng & POS'), active: props.page === 'orders' },
            { routeName: 'mer.promotions.index', directUrl: '/admin/mer/promotions', icon: 'ti ti-ticket-discount', label: 'Khuyến Mãi & Deals', active: props.page === 'promotions' },
            { routeName: 'mer.orders.settings', directUrl: '/admin/mer/orders/settings', icon: 'ti ti-truck', label: t('shipping', 'Cài Đặt Ship'), active: props.page === 'shipping-settings' },
        ],
    },
    {
        key: 'inventory',
        label: t('hub_inventory', 'Sản Phẩm & Đa Kho Hàng'),
        icon: 'ti ti-building-warehouse',
        badge: 'Đa Kho Chi Nhánh',
        badgeClass: 'bg-azure text-white',
        items: [
            { routeName: 'mer.warehouses.index', directUrl: '/admin/mer/warehouses', icon: 'ti ti-building-warehouse', label: 'Quản Lý Đa Kho Hàng', active: props.page === 'warehouses' },
            { routeName: 'mer.products.index', directUrl: '/admin/mer/products', icon: 'ti ti-building-store', label: 'Sản Phẩm & Tồn Kho', active: props.page === 'products' },
            { routeName: 'mer.categories.index', directUrl: '/admin/mer/categories', icon: 'ti ti-category-2', label: 'Danh Mục Đa Cấp', active: props.page === 'categories' },
            { routeName: 'mer.attributes.index', directUrl: '/admin/mer/attributes', icon: 'ti ti-adjustments-alt', label: 'Thuộc Tính Biến Thể', active: props.page === 'attributes' },
            { routeName: 'mer.tags.index', directUrl: '/admin/mer/tags', icon: 'ti ti-tags', label: 'Từ Khóa (Tags)', active: props.page === 'tags' },
        ],
    },
    {
        key: 'api',
        label: t('hub_api', 'RESTful API Engine'),
        icon: 'ti ti-api',
        badge: 'API Engine v2',
        badgeClass: 'bg-indigo text-white',
        items: [
            { routeName: 'mer.apis.index', icon: 'ti ti-api', label: t('api_endpoints', 'API Endpoints'), active: ['endpoints', 'scraper-form'].includes(props.page) },
            { routeName: 'mer.docs.v2', icon: 'ti ti-book-2', label: t('dev_docs', 'Tài Liệu RESTful API v2'), active: false, target: '_blank' },
        ],
    },
    {
        key: 'data',
        label: t('hub_data', 'Dữ Liệu & Crawler Tự Động'),
        icon: 'ti ti-database-import',
        badge: 'Crawler & Sync',
        badgeClass: 'bg-cyan text-white',
        items: [
            { routeName: 'mer.cron.index', icon: 'ti ti-clock-play', label: t('cron', 'Cron Jobs Tự Động'), active: ['cron', 'wifipro', 'scraper-index', 'scraper-logs'].includes(props.page) },
            { routeName: 'mer.import.index', icon: 'ti ti-database-import', label: t('import_sync', 'Import & Đồng Bộ Dữ Liệu'), active: props.page === 'import' },
            { routeName: 'mer.fast-import.index', icon: 'ti ti-sparkles', label: t('fast_import', 'Fast Import AI Siêu Tốc'), active: props.page === 'fast-import' },
        ],
    },
    {
        key: 'system',
        label: t('hub_settings', 'Cài Đặt & Quản Lý Plugin'),
        icon: 'ti ti-settings',
        badge: 'Plugins & Lõi',
        badgeClass: 'bg-dark text-white',
        items: [
            { routeName: 'mer.plugins.index', directUrl: '/admin/mer/plugins', icon: 'ti ti-plug', label: 'Cấu Hình 36 Plugins', active: props.page === 'plugins' },
            { routeName: 'mer.affiliate.index', icon: 'ti ti-users-group', label: t('affiliate', 'Mạng Lưới Affiliate'), active: props.page === 'affiliate' },
            { routeName: 'mer.seo-tracking.index', directUrl: '/admin/mer/seo-tracking', icon: 'ti ti-ad-2', label: 'SEO & Tracking Ads', active: props.page === 'seo-tracking' },
            { routeName: 'mer.permissions', icon: 'ti ti-shield-lock', label: t('permissions', 'Phân Quyền Nhân Sự'), active: props.page === 'permissions' },
            { routeName: 'mer.settings', icon: 'ti ti-settings', label: t('settings', 'Cấu Hình Hệ Thống'), active: props.page === 'settings' },
        ],
    },
]);

function detectActiveGroup(page: string): string {
    for (const g of groups.value) {
        if (g.items.some(i => i.active)) {
            return g.key;
        }
    }
    return 'dashboard';
}

const activeGroup = ref('dashboard');

onMounted(() => {
    activeGroup.value = detectActiveGroup(props.page);
});

watch(() => props.page, (newPage) => {
    activeGroup.value = detectActiveGroup(newPage);
});

const currentGroup = computed(() => {
    return groups.value.find(g => g.key === activeGroup.value) || groups.value[0];
});
</script>

<style scoped>
.mer-nav-tabs-wrapper .nav-link {
    border-radius: 8px;
    font-size: 13.5px;
    cursor: pointer;
    border: 1px solid transparent;
}
.mer-tab-content-panel .nav-pill-item:hover {
    transform: translateY(-1px);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08) !important;
}
</style>
