<template>
    <div class="mer-vue-root">
        <MerNav v-if="meta.page !== 'docs'" :page="page" :routes="meta.routes" />

        <component :is="pageComponent" v-bind="componentProps" />
    </div>
</template>

<script setup lang="ts">
import { computed, reactive, defineAsyncComponent } from 'vue';
import type { MerPagePayload, MerPageMeta, MerDocsPageData } from '../types/mer-admin';
import { setMerMeta } from '../services/merAdminClient';
import { setTranslations } from '../services/i18n';
import MerNav from './MerNav.vue';

const MerDashboard = defineAsyncComponent(() => import('./pages/MerDashboard.vue'));
const MerSettings = defineAsyncComponent(() => import('./pages/MerSettings.vue'));
const MerPermissions = defineAsyncComponent(() => import('./pages/MerPermissions.vue'));
const MerEndpoints = defineAsyncComponent(() => import('./pages/MerEndpoints.vue'));
const MerCron = defineAsyncComponent(() => import('./pages/MerCron.vue'));
const MerAffiliate = defineAsyncComponent(() => import('./pages/MerAffiliate.vue'));
const MerImport = defineAsyncComponent(() => import('./pages/MerImport.vue'));
const MerFastImport = defineAsyncComponent(() => import('./pages/MerFastImport.vue'));
const MerScraperIndex = defineAsyncComponent(() => import('./pages/MerScraperIndex.vue'));
const MerScraperForm = defineAsyncComponent(() => import('./pages/MerScraperForm.vue'));
const MerScraperLogs = defineAsyncComponent(() => import('./pages/MerScraperLogs.vue'));
const MerWifipro = defineAsyncComponent(() => import('./pages/MerWifipro.vue'));
const MerOrders = defineAsyncComponent(() => import('./pages/MerOrders.vue'));
const MerDocs = defineAsyncComponent(() => import('./pages/MerDocs.vue'));
const MerComingSoon = defineAsyncComponent(() => import('./pages/MerComingSoon.vue'));
const MerShippingSettings = defineAsyncComponent(() => import('./pages/MerShippingSettings.vue'));
const MerCategories = defineAsyncComponent(() => import('./pages/MerCategories.vue'));
const MerAttributes = defineAsyncComponent(() => import('./pages/MerAttributes.vue'));
const MerPromotions = defineAsyncComponent(() => import('./pages/MerPromotions.vue'));
const MerProducts = defineAsyncComponent(() => import('./pages/MerProducts.vue'));
const MerDailyReport = defineAsyncComponent(() => import('./pages/MerDailyReport.vue'));
const MerAnalytics = defineAsyncComponent(() => import('./pages/MerAnalytics.vue'));
const MerAlerts = defineAsyncComponent(() => import('./pages/MerAlerts.vue'));
const MerSeoTracking = defineAsyncComponent(() => import('./pages/MerSeoTracking.vue'));
const MerWarehouses = defineAsyncComponent(() => import('./pages/MerWarehouses.vue'));
const MerTags = defineAsyncComponent(() => import('./pages/MerTags.vue'));
const MerPlugins = defineAsyncComponent(() => import('./pages/MerPlugins.vue'));

const props = defineProps<{ payload: MerPagePayload }>();

const meta: MerPageMeta = reactive(props.payload.meta);
const pageData = reactive(props.payload.data);

setMerMeta(meta);
if (meta.trans) {
    setTranslations(meta.trans, meta.locale || 'vi');
}

const page = computed(() => meta.page);

const pageMap: Record<string, unknown> = {
    dashboard: MerDashboard,
    analytics: MerAnalytics,
    alerts: MerAlerts,
    'seo-tracking': MerSeoTracking,
    warehouses: MerWarehouses,
    tags: MerTags,
    orders: MerOrders,
    'daily-report': MerDailyReport,
    categories: MerCategories,
    attributes: MerAttributes,
    promotions: MerPromotions,
    products: MerProducts,
    plugins: MerPlugins,
    settings: MerSettings,
    permissions: MerPermissions,
    endpoints: MerEndpoints,
    cron: MerCron,
    affiliate: MerAffiliate,
    import: MerImport,
    'fast-import': MerFastImport,
    'scraper-index': MerScraperIndex,
    'scraper-form': MerScraperForm,
    'scraper-logs': MerScraperLogs,
    wifipro: MerWifipro,
    docs: MerDocs,
    'coming-soon': MerComingSoon,
    'shipping-settings': MerShippingSettings,
};

const pageComponent = computed(() => pageMap[page.value] ?? MerDashboard);

const componentProps = computed(() =>
    page.value === 'docs'
        ? { data: pageData as unknown as MerDocsPageData }
        : { meta, data: pageData },
);
</script>

<style>
.mer-actions-wrapper {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
    gap: 6px !important;
    white-space: nowrap !important;
}

.mer-btn-action {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 32px !important;
    height: 32px !important;
    min-width: 32px !important;
    min-height: 32px !important;
    padding: 0 !important;
    margin: 0 !important;
    border-radius: 6px !important;
    border: 1px solid transparent !important;
    font-size: 15px !important;
    line-height: 1 !important;
    cursor: pointer !important;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
    text-decoration: none !important;
    background-color: #f1f5f9;
    color: #475569;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06) !important;
}

.mer-btn-action:hover {
    transform: translateY(-2px) !important;
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.12) !important;
    text-decoration: none !important;
}

.mer-btn-action:active {
    transform: translateY(0) !important;
}

.mer-btn-action i,
.mer-btn-action svg {
    font-size: 16px !important;
    line-height: 1 !important;
    pointer-events: none !important;
    display: inline-block !important;
}

.mer-btn-action.mer-btn-view,
.mer-btn-action.mer-btn-play {
    background-color: #e8f3ff !important;
    color: #1d68c9 !important;
    border-color: #bad9ff !important;
}
.mer-btn-action.mer-btn-view:hover,
.mer-btn-action.mer-btn-play:hover {
    background-color: #206bc4 !important;
    color: #ffffff !important;
    border-color: #206bc4 !important;
}

.mer-btn-action.mer-btn-edit {
    background-color: #fff8e6 !important;
    color: #e08b00 !important;
    border-color: #ffe399 !important;
}
.mer-btn-action.mer-btn-edit:hover {
    background-color: #f59f00 !important;
    color: #ffffff !important;
    border-color: #f59f00 !important;
}

.mer-btn-action.mer-btn-delete {
    background-color: #fde8e8 !important;
    color: #d63939 !important;
    border-color: #f8b4b4 !important;
}
.mer-btn-action.mer-btn-delete:hover {
    background-color: #d63939 !important;
    color: #ffffff !important;
    border-color: #d63939 !important;
}

.mer-btn-action.mer-btn-run {
    background-color: #e6f9ed !important;
    color: #2fb344 !important;
    border-color: #b3efc5 !important;
}
.mer-btn-action.mer-btn-run:hover {
    background-color: #2fb344 !important;
    color: #ffffff !important;
    border-color: #2fb344 !important;
}
</style>
