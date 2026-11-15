<template>
    <div class="mer-header-navbar mb-4">
        <div class="card shadow-sm border-0 bg-body">
            <div class="card-body p-2 p-md-3">
                <div class="d-flex align-items-center justify-content-between mb-3 px-1 flex-wrap gap-2">
                    <div class="d-flex align-items-center gap-2">
                        <span class="badge bg-primary text-white px-2 py-1 fs-6">
                            <i class="ti ti-cpu me-1"></i>{{ t('mer_erp_system') }}
                        </span>
                        <span class="text-secondary small d-none d-sm-inline">{{ t('mer_erp_desc') }}</span>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <a
                            :href="(routes['mer.orders.index'] || '/admin/mer/orders') + '?action=pos'"
                            class="btn btn-sm btn-success text-white fw-bold d-flex align-items-center px-3 shadow-sm"
                            style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); border: none; height: 32px;"
                            :title="t('pos_quick_sale')"
                        >
                            <i class="ti ti-device-desktop-analytics me-1 fs-4"></i>
                            <span>{{ t('pos_button') }}</span>
                        </a>
                    </div>
                </div>

                <div class="row g-2 align-items-center">
                    <div v-for="g in groups" :key="g.key" class="col-12 col-md-6 col-xl-3">
                        <div class="p-2 rounded-2 bg-light-subtle border h-100">
                            <div class="d-flex align-items-center justify-content-between mb-2 px-1">
                                <span class="fw-bold small text-uppercase text-secondary tracking-wider" style="font-size: 11px; letter-spacing: 0.5px;">
                                    {{ g.label }}
                                </span>
                                <span class="badge badge-sm text-white" :class="g.badgeClass" style="font-size: 10px;">{{ g.badge }}</span>
                            </div>
                            <div class="nav nav-pills nav-fill gap-1 flex-nowrap overflow-x-auto pb-1 pb-xl-0" style="scrollbar-width: thin;">
                                <a
                                    v-for="item in g.items"
                                    :key="item.routeName"
                                    :href="routes[item.routeName] || (item.directUrl || '#')"
                                    :target="item.target ? item.target : undefined"
                                    class="nav-link py-1 px-2 text-nowrap d-flex align-items-center justify-content-center text-truncate"
                                    :class="{ 'active shadow-sm fw-semibold': item.active, 'text-body': !item.active }"
                                    :style="item.active ? '' : 'background: rgba(var(--tblr-body-bg-rgb), 0.7); font-size: 12.5px; border-radius: 6px;'"
                                >
                                    <i :class="item.icon" class="me-1 fs-4"></i>
                                    <span>{{ item.label }}</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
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
    badge: string;
    badgeClass: string;
    items: NavItem[];
}

const groups = computed<NavGroup[]>(() => [
    {
        key: 'api',
        label: t('nav_api_engine', 'API Engine'),
        badge: 'API v2',
        badgeClass: 'bg-blue',
        items: [
            { routeName: 'mer.dashboard', icon: 'ti ti-layout-dashboard', label: t('dashboard', 'Dashboard'), active: props.page === 'dashboard' },
            { routeName: 'mer.analytics.index', directUrl: '/admin/mer/analytics', icon: 'ti ti-chart-dots', label: 'Báo Cáo Doanh Thu', active: props.page === 'analytics' },
            { routeName: 'mer.alerts.index', directUrl: '/admin/mer/alerts', icon: 'ti ti-bell-ringing', label: 'Cảnh Báo', active: props.page === 'alerts' },
            { routeName: 'mer.daily-report.index', directUrl: '/admin/mer/daily-report', icon: 'ti ti-calendar-stats', label: 'Báo Cáo Hàng Ngày', active: props.page === 'daily-report' },
            { routeName: 'mer.apis.index', icon: 'ti ti-api', label: t('api_endpoints', 'API Endpoints'), active: ['endpoints', 'scraper-form'].includes(props.page) },
            { routeName: 'mer.docs.v2', icon: 'ti ti-book-2', label: t('dev_docs', 'Tài liệu Dev'), active: false, target: '_blank' },
        ],
    },
    {
        key: 'commerce',
        label: t('nav_commerce', 'Hàng Hóa & Đơn Hàng MER'),
        badge: 'MER Ecom',
        badgeClass: 'bg-green',
        items: [
            { routeName: 'mer.products.index', directUrl: '/admin/mer/products', icon: 'ti ti-building-store', label: 'Sản Phẩm', active: props.page === 'products' },
            { routeName: 'mer.categories.index', directUrl: '/admin/mer/categories', icon: 'ti ti-category-2', label: 'Danh Mục Đa Cấp', active: props.page === 'categories' },
            { routeName: 'mer.attributes.index', directUrl: '/admin/mer/attributes', icon: 'ti ti-adjustments-alt', label: 'Thuộc Tính & Biến Thể', active: props.page === 'attributes' },
            { routeName: 'mer.tags.index', directUrl: '/admin/mer/tags', icon: 'ti ti-tags', label: 'Từ Khóa (Tags)', active: props.page === 'tags' },
            { routeName: 'mer.warehouses.index', directUrl: '/admin/mer/warehouses', icon: 'ti ti-building-warehouse', label: 'Quản Lý Đa Kho', active: props.page === 'warehouses' },
            { routeName: 'mer.promotions.index', directUrl: '/admin/mer/promotions', icon: 'ti ti-ticket-discount', label: 'Khuyến Mãi & Deal', active: props.page === 'promotions' },
            { routeName: 'mer.orders.index', directUrl: '/admin/mer/orders', icon: 'ti ti-shopping-cart', label: t('orders', 'Đơn Hàng'), active: props.page === 'orders' },
            { routeName: 'mer.orders.settings', directUrl: '/admin/mer/orders/settings', icon: 'ti ti-truck', label: t('shipping', 'Cài đặt Ship'), active: props.page === 'shipping-settings' },
        ],
    },
    {
        key: 'data',
        label: t('nav_data_crawler', 'Dữ liệu & Crawler'),
        badge: 'Crawler & Data',
        badgeClass: 'bg-cyan',
        items: [
            { routeName: 'mer.cron.index', icon: 'ti ti-clock-play', label: t('cron', 'Cron Jobs'), active: ['cron', 'wifipro', 'scraper-index', 'scraper-logs'].includes(props.page) },
            { routeName: 'mer.import.index', icon: 'ti ti-database-import', label: t('import_sync', 'Import và Đồng bộ'), active: props.page === 'import' },
            { routeName: 'mer.fast-import.index', icon: 'ti ti-sparkles', label: t('fast_import', 'Fast Import AI'), active: props.page === 'fast-import' },
        ],
    },
    {
        key: 'system',
        label: t('nav_system_growth', 'Hệ thống & Tăng trưởng'),
        badge: 'System & Growth',
        badgeClass: 'bg-indigo',
        items: [
            { routeName: 'mer.affiliate.index', icon: 'ti ti-users-group', label: t('affiliate', 'Affiliate'), active: props.page === 'affiliate' },
            { routeName: 'mer.seo-tracking.index', directUrl: '/admin/mer/seo-tracking', icon: 'ti ti-ad-2', label: 'SEO & Tracking Ads', active: props.page === 'seo-tracking' },
            { routeName: 'mer.permissions', icon: 'ti ti-shield-lock', label: t('permissions', 'Phân quyền'), active: props.page === 'permissions' },
            { routeName: 'mer.plugins.index', directUrl: '/admin/mer/plugins', icon: 'ti ti-plug', label: 'Cấu hình Plugins', active: props.page === 'plugins' },
            { routeName: 'mer.settings', icon: 'ti ti-settings', label: t('settings', 'Cấu hình'), active: props.page === 'settings' },
        ],
    },
]);
</script>
