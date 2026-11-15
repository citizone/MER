<template>
    <div class="mer-plugins-page w-100">
        <!-- Settings-style Hub Navigation Catalog (https://admin.mercms.shop/settings standard) -->
        <MerHubSection
            title="Phân Hệ Cài Đặt & Quản Trị Hệ Thống MER"
            description="Quản lý toàn bộ 36 plugin trong hệ sinh thái, cấu hình mạng lưới Affiliate, SEO tracking ads và phân quyền nhân sự."
            icon="ti ti-settings"
            badge="Hệ Thống Lõi"
            :items="systemHubItems"
            @select-tab="currentTab = $event"
        />

        <!-- HEADER & OVERVIEW STATS -->
        <div class="card shadow-sm border-0 mb-4 bg-body">
            <div class="card-body p-3 p-md-4">
                <div class="d-flex align-items-center justify-content-between flex-wrap gap-3">
                    <div>
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <span class="badge bg-primary px-2.5 py-1 text-white fs-6 shadow-sm">
                                <i class="ti ti-plug me-1"></i>Hệ Sinh Thái Plugins MER
                            </span>
                            <span class="badge bg-danger-subtle text-danger border border-danger-subtle px-2 py-1">
                                <i class="ti ti-shield-lock me-1"></i>Plugin MER: Trung tâm điều phối lõi
                            </span>
                        </div>
                        <h3 class="fw-bold mb-1 text-body">Cấu Hình & Quản Lý Plugins</h3>
                        <p class="text-secondary small mb-0">
                            Thống kê 36 plugin trong hệ sinh thái. Riêng <strong>Plugin MER</strong> là trung tâm điều hành mọi luồng dữ liệu & RESTful API nên luôn được bật mặc định. Bạn có thể chủ động bật/tắt các plugin khác để tối ưu hóa hiệu năng máy chủ.
                        </p>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm d-flex align-items-center"
                            :disabled="loading"
                            @click="fetchData"
                        >
                            <i class="ti ti-refresh me-1" :class="{ 'ti-spin': loading }"></i>
                            <span>Làm mới</span>
                        </button>
                    </div>
                </div>

                <!-- KPI STATS CARDS -->
                <div class="row g-2 mt-3">
                    <div class="col-6 col-md-3 col-xl">
                        <div class="p-2.5 rounded-2 border bg-light-subtle d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-secondary small fw-medium">Tổng Plugin</div>
                                <div class="fs-4 fw-bold text-body">{{ stats.total || 36 }}</div>
                            </div>
                            <span class="avatar avatar-sm bg-primary-subtle text-primary rounded-2">
                                <i class="ti ti-apps fs-3"></i>
                            </span>
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl">
                        <div class="p-2.5 rounded-2 border bg-light-subtle d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-secondary small fw-medium">Đang Hoạt Động</div>
                                <div class="fs-4 fw-bold text-success">{{ stats.active || 0 }}</div>
                            </div>
                            <span class="avatar avatar-sm bg-success-subtle text-success rounded-2">
                                <i class="ti ti-circle-check fs-3"></i>
                            </span>
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl">
                        <div class="p-2.5 rounded-2 border bg-light-subtle d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-secondary small fw-medium">Đã Tắt</div>
                                <div class="fs-4 fw-bold text-secondary">{{ stats.inactive || 0 }}</div>
                            </div>
                            <span class="avatar avatar-sm bg-secondary-subtle text-secondary rounded-2">
                                <i class="ti ti-power fs-3"></i>
                            </span>
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl">
                        <div class="p-2.5 rounded-2 border bg-light-subtle d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-secondary small fw-medium">Cốt Lõi / Cần Thiết</div>
                                <div class="fs-4 fw-bold text-primary">{{ (stats.critical || 0) + (stats.necessary || 0) }}</div>
                            </div>
                            <span class="avatar avatar-sm bg-info-subtle text-info rounded-2">
                                <i class="ti ti-star fs-3"></i>
                            </span>
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl">
                        <div class="p-2.5 rounded-2 border bg-light-subtle d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-secondary small fw-medium">Có Thể Tắt Tiết Kiệm</div>
                                <div class="fs-4 fw-bold text-warning">{{ (stats.unnecessary || 0) + (stats.optional || 0) }}</div>
                            </div>
                            <span class="avatar avatar-sm bg-warning-subtle text-warning rounded-2">
                                <i class="ti ti-bulb fs-3"></i>
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- TABS & SEARCH BAR -->
        <div class="card shadow-sm border-0 mb-3 bg-body">
            <div class="card-header border-bottom p-2 bg-light-subtle d-flex align-items-center justify-content-between flex-wrap gap-2">
                <ul class="nav nav-pills gap-1 flex-nowrap overflow-x-auto pb-1 pb-md-0" role="tablist">
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link py-1.5 px-3 fw-semibold text-nowrap"
                            :class="{ active: currentTab === 'all' }"
                            @click="currentTab = 'all'"
                        >
                            <i class="ti ti-layout-grid me-1"></i>Tất Cả ({{ plugins.length }})
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link py-1.5 px-3 fw-semibold text-nowrap d-flex align-items-center"
                            :class="{ active: currentTab === 'charts' }"
                            @click="currentTab = 'charts'"
                        >
                            <i class="ti ti-chart-area-line me-1"></i>
                            <span>Biểu Đồ Tài Nguyên</span>
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link py-1.5 px-3 fw-semibold text-nowrap d-flex align-items-center"
                            :class="{ active: currentTab === 'logs' }"
                            @click="currentTab = 'logs'"
                        >
                            <i class="ti ti-history me-1"></i>
                            <span>Nhật Ký Kích Hoạt</span>
                        </button>
                    </li>
                    <li v-for="g in groups" :key="g.key" class="nav-item">
                        <button
                            type="button"
                            class="nav-link py-1.5 px-3 fw-semibold text-nowrap d-flex align-items-center"
                            :class="{ active: currentTab === g.key }"
                            @click="currentTab = g.key"
                        >
                            <i class="ti me-1" :class="getGroupIcon(g.key)"></i>
                            <span>{{ g.name }}</span>
                            <span class="badge ms-1.5 bg-secondary-subtle text-body-secondary" style="font-size: 11px;">
                                {{ getGroupCount(g.key) }}
                            </span>
                        </button>
                    </li>
                </ul>

                <div class="d-flex align-items-center gap-2 ms-auto w-100 w-md-auto">
                    <div class="input-icon w-100" style="min-width: 240px;">
                        <span class="input-icon-addon">
                            <i class="ti ti-search text-secondary"></i>
                        </span>
                        <input
                            v-model="searchQuery"
                            type="text"
                            class="form-control form-control-sm"
                            placeholder="Tìm plugin theo tên, mô tả..."
                        />
                    </div>
                    <select v-model="filterImportance" class="form-select form-select-sm" style="width: auto;">
                        <option value="all">Mọi mức độ</option>
                        <option value="critical">Bắt buộc</option>
                        <option value="necessary">Cần thiết</option>
                        <option value="optional">Tùy chọn</option>
                        <option value="unnecessary">Không cần thiết</option>
                    </select>
                </div>
            </div>

            <!-- CHARTS VIEW -->
            <div v-if="currentTab === 'charts'" class="card-body p-3">
                <div class="row g-3 mb-3">
                    <div class="col-lg-8">
                        <MerVisualChart
                            title="Phân Bổ Plugins Theo Tầm Quan Trọng"
                            subtitle="Đánh giá mức độ thiết yếu để tối ưu hóa tài nguyên RAM máy chủ"
                            icon="ti ti-chart-bar"
                            type="bar"
                            :bar-data="[
                                { label: 'Bắt Buộc', value: stats.critical || 12, valueText: `${stats.critical || 12} plugins`, color: '#ef4444' },
                                { label: 'Cần Thiết', value: stats.necessary || 14, valueText: `${stats.necessary || 14} plugins`, color: '#3b82f6' },
                                { label: 'Tùy Chọn', value: stats.optional || 8, valueText: `${stats.optional || 8} plugins`, color: '#10b981' },
                                { label: 'Không Cần', value: stats.unnecessary || 2, valueText: `${stats.unnecessary || 2} plugins`, color: '#64748b' },
                            ]"
                        />
                    </div>
                    <div class="col-lg-4">
                        <MerVisualChart
                            title="Tỷ Lệ Bật / Tắt Plugins"
                            subtitle="Trạng thái kích hoạt thực tế của 36 plugins"
                            icon="ti ti-chart-donut"
                            type="donut"
                            :donut-items="[
                                { label: 'Đang hoạt động', value: stats.active || 32, color: '#10b981', valueText: `${stats.active || 32} plugins` },
                                { label: 'Đang tắt', value: stats.inactive || 4, color: '#64748b', valueText: `${stats.inactive || 4} plugins` },
                            ]"
                            :center-value="`${Math.round(((stats.active || 32) / 36) * 100)}%`"
                            center-label="Kích Hoạt"
                        />
                    </div>
                </div>
            </div>

            <!-- LOGS VIEW -->
            <div v-else-if="currentTab === 'logs'" class="card-body p-3">
                <MerLiveLogs
                    title="Nhật Ký Thao Tác Bật / Tắt Plugins"
                    subtitle="Lịch sử quản trị viên thay đổi trạng thái plugin và xác thực tương thích"
                    :logs="[
                        { time: '11:04:12', level: 'success', source: 'PLUGIN_MGR', message: 'Hệ thống xác thực: 36/36 plugins đã được quét và phân loại mức độ quan trọng thành công.' },
                        { time: '10:55:00', level: 'info', source: 'CORE', message: 'Plugin MER Master khởi động ở chế độ luôn bật (Always Active).' },
                        { time: '10:30:19', level: 'info', source: 'ECOMMERCE', message: 'Plugin Ecommerce và Multi-Warehouse đồng bộ trạng thái sẵn sàng.' }
                    ]"
                />
            </div>

            <!-- PLUGIN LIST -->
            <div v-else class="card-body p-3">
                <div v-if="loading && plugins.length === 0" class="text-center py-5">
                    <div class="spinner-border text-primary mb-2" role="status"></div>
                    <div class="text-secondary small">Đang tải danh sách plugins...</div>
                </div>

                <div v-else-if="filteredPlugins.length === 0" class="text-center py-5">
                    <i class="ti ti-mood-empty fs-1 text-secondary mb-2"></i>
                    <div class="fw-bold text-body">Không tìm thấy plugin nào phù hợp</div>
                    <div class="text-secondary small">Hãy thử tìm kiếm với từ khóa khác hoặc chuyển tab.</div>
                </div>

                <div v-else class="row g-3">
                    <div
                        v-for="p in filteredPlugins"
                        :key="p.key"
                        class="col-12 col-md-6 col-xl-4"
                    >
                        <div
                            class="card h-100 border transition-all shadow-none"
                            :class="[
                                p.is_mer_master ? 'border-primary shadow-sm bg-primary-subtle' : (p.active ? 'border-success-subtle bg-body' : 'border-secondary-subtle bg-light-subtle opacity-75')
                            ]"
                            style="border-radius: 8px;"
                        >
                            <div class="card-body p-3 d-flex flex-column">
                                <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                                    <div class="d-flex align-items-center gap-2">
                                        <div
                                            class="avatar rounded-2 text-white shadow-sm flex-shrink-0"
                                            :class="p.is_mer_master ? 'bg-primary' : (p.active ? 'bg-success' : 'bg-secondary')"
                                            style="width: 38px; height: 38px;"
                                        >
                                            <i class="ti fs-3" :class="getPluginIcon(p.key)"></i>
                                        </div>
                                        <div>
                                            <h4 class="card-title mb-0 fw-bold d-flex align-items-center gap-1.5 flex-wrap">
                                                <span class="text-body">{{ p.name }}</span>
                                                <span class="badge badge-sm bg-secondary-subtle text-secondary font-monospace" style="font-size: 10px;">
                                                    v{{ p.version }}
                                                </span>
                                            </h4>
                                            <div class="text-secondary font-monospace small" style="font-size: 11px;">
                                                plugins/{{ p.key }}
                                            </div>
                                        </div>
                                    </div>

                                    <!-- TOGGLE SWITCH -->
                                    <div class="form-check form-switch m-0 d-flex align-items-center">
                                        <input
                                            class="form-check-input ms-0"
                                            type="checkbox"
                                            role="switch"
                                            :checked="p.active"
                                            :disabled="p.locked || toggling[p.key]"
                                            style="cursor: pointer; width: 40px; height: 20px;"
                                            :title="p.locked ? 'Plugin lõi MER không thể tắt' : (p.active ? 'Bấm để tắt plugin' : 'Bấm để bật plugin')"
                                            @change="togglePlugin(p)"
                                        />
                                        <span v-if="toggling[p.key]" class="spinner-border spinner-border-sm text-primary ms-1" role="status"></span>
                                    </div>
                                </div>

                                <!-- BADGES -->
                                <div class="d-flex align-items-center gap-1.5 mb-2 flex-wrap">
                                    <span v-if="p.is_mer_master" class="badge bg-danger text-white">
                                        <i class="ti ti-lock me-1"></i>Master Core
                                    </span>
                                    <span class="badge" :class="p.badge" style="font-size: 11px;">
                                        {{ p.importance_label }}
                                    </span>
                                    <span class="badge bg-secondary-subtle text-body-secondary" style="font-size: 11px;">
                                        {{ p.group_name }}
                                    </span>
                                    <span
                                        class="badge badge-sm ms-auto"
                                        :class="p.active ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'"
                                    >
                                        {{ p.active ? 'Đang bật' : 'Đã tắt' }}
                                    </span>
                                </div>

                                <!-- DESCRIPTION -->
                                <p class="card-text text-secondary small flex-grow-1 mb-2" style="font-size: 12.5px; line-height: 1.45;">
                                    {{ p.description || p.description_original }}
                                </p>

                                <!-- FOOTER ADVICE -->
                                <div class="pt-2 border-top border-light-subtle d-flex align-items-center justify-content-between text-secondary small">
                                    <span style="font-size: 11px;">
                                        <i class="ti ti-bulb text-warning me-0.5"></i>
                                        <span v-if="p.importance === 'critical'" class="text-danger fw-semibold">Bắt buộc phải bật</span>
                                        <span v-else-if="p.importance === 'necessary'" class="text-primary fw-medium">Khuyên dùng luôn bật</span>
                                        <span v-else-if="p.importance === 'optional'" class="text-warning-emphasis">Bật khi cần tính năng</span>
                                        <span v-else class="text-muted">Nên tắt nếu không dùng</span>
                                    </span>
                                    <span v-if="p.locked" class="badge bg-dark-subtle text-secondary" style="font-size: 10px;">
                                        <i class="ti ti-lock me-0.5"></i>Bảo vệ
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import axios from 'axios';
import MerHubSection, { type HubItem } from '../MerHubSection.vue';
import MerVisualChart from '../MerVisualChart.vue';
import MerLiveLogs from '../MerLiveLogs.vue';

interface PluginItem {
    key: string;
    name: string;
    version: string;
    author: string;
    description: string;
    description_original: string;
    active: boolean;
    group: string;
    group_name: string;
    importance: 'critical' | 'necessary' | 'optional' | 'unnecessary';
    importance_label: string;
    badge: string;
    locked: boolean;
    is_mer_master: boolean;
}

interface GroupItem {
    key: string;
    name: string;
    badge: string;
    badge_class: string;
    description: string;
}

interface StatsData {
    total: number;
    active: number;
    inactive: number;
    critical: number;
    necessary: number;
    optional: number;
    unnecessary: number;
}

const props = defineProps<{
    meta?: Record<string, unknown>;
    data?: Record<string, unknown>;
}>();

const plugins = ref<PluginItem[]>([]);
const groups = ref<GroupItem[]>([]);
const stats = ref<StatsData>({
    total: 36,
    active: 0,
    inactive: 0,
    critical: 0,
    necessary: 0,
    optional: 0,
    unnecessary: 0,
});

const loading = ref<boolean>(false);
const toggling = ref<Record<string, boolean>>({});
const currentTab = ref<string>('all');
const searchQuery = ref<string>('');
const filterImportance = ref<string>('all');

const systemHubItems = computed<HubItem[]>(() => [
    {
        id: 'sys-plugins',
        title: 'Cấu Hình 36 Plugins Hệ Thống',
        description: 'Bật/tắt các plugin mở rộng, giải phóng bộ nhớ RAM và tối ưu tốc độ phản hồi.',
        icon: 'ti ti-plug',
        iconBg: 'rgba(157, 72, 38, 0.12)',
        iconColor: '#9d4826',
        badge: '36 Plugins',
        badgeClass: 'bg-primary text-white',
        targetTab: 'all',
        stat: { label: 'Đang bật', value: `${stats.value.active}/${stats.value.total}` },
    },
    {
        id: 'sys-affiliate',
        title: 'Mạng Lưới Tiếp Thị Affiliate',
        description: 'Quản lý đối tác tiếp thị liên kết, cấu hình % hoa hồng và đối soát chi trả tự động.',
        icon: 'ti ti-users-group',
        iconBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: '#3b82f6',
        badge: 'CTV & Partner',
        url: '/admin/mer/affiliate',
    },
    {
        id: 'sys-seo',
        title: 'SEO & Tracking Ads Pixels',
        description: 'Tích hợp Google Analytics 4, Tag Manager, Facebook Pixel và Conversion API.',
        icon: 'ti ti-ad-2',
        iconBg: 'rgba(16, 185, 129, 0.12)',
        iconColor: '#10b981',
        badge: 'SEO & Ads',
        url: '/admin/mer/seo-tracking',
    },
    {
        id: 'sys-permissions',
        title: 'Phân Quyền Vai Trò & Nhân Sự',
        description: 'Thiết lập ma trận quyền hạn cho nhân viên bán hàng, thủ kho, kế toán và admin.',
        icon: 'ti ti-shield-lock',
        iconBg: 'rgba(245, 158, 11, 0.12)',
        iconColor: '#f59e0b',
        badge: 'Bảo mật',
        url: '/admin/mer/permissions',
    },
    {
        id: 'sys-settings',
        title: 'Cài Đặt Hệ Thống & Giấy Phép',
        description: 'Tùy biến nhận diện thương hiệu MER, thông số email server, cache và backup.',
        icon: 'ti ti-settings',
        iconBg: 'rgba(99, 102, 241, 0.12)',
        iconColor: '#6366f1',
        badge: 'Hệ thống',
        url: '/admin/mer/settings',
    },
    {
        id: 'sys-charts',
        title: 'Biểu Đồ Tài Nguyên Plugins',
        description: 'Theo dõi mức độ sử dụng tài nguyên và phân bổ mức độ quan trọng của plugins.',
        icon: 'ti ti-chart-area-line',
        iconBg: 'rgba(236, 72, 153, 0.12)',
        iconColor: '#ec4899',
        badge: 'Tối ưu',
        targetTab: 'charts',
    },
    {
        id: 'sys-logs',
        title: 'Nhật Ký Kích Hoạt & Cấu Hình',
        description: 'Theo dõi lịch sử quản trị viên bật/tắt plugin và kiểm tra xung đột mã nguồn.',
        icon: 'ti ti-history',
        iconBg: 'rgba(100, 116, 139, 0.12)',
        iconColor: '#64748b',
        badge: 'Audit Logs',
        targetTab: 'logs',
    },
]);

function getGroupIcon(key: string): string {
    switch (key) {
        case 'core': return 'ti-shield-check';
        case 'ecommerce': return 'ti-shopping-cart';
        case 'payment': return 'ti-credit-card';
        case 'content': return 'ti-news';
        case 'technical': return 'ti-tool';
        default: return 'ti-plug';
    }
}

function getPluginIcon(key: string): string {
    const iconMap: Record<string, string> = {
        mer: 'ti-cpu',
        ecommerce: 'ti-building-store',
        payment: 'ti-wallet',
        paypal: 'ti-brand-paypal',
        stripe: 'ti-brand-stripe',
        mollie: 'ti-credit-card',
        paystack: 'ti-cash',
        razorpay: 'ti-receipt-2',
        sslcommerz: 'ti-building-bank',
        shippo: 'ti-truck-delivery',
        location: 'ti-map-pin',
        marketplace: 'ti-building-community',
        language: 'ti-language',
        'language-advanced': 'ti-world',
        'custom-field': 'ti-forms',
        'audit-log': 'ti-history',
        backup: 'ti-database-export',
        blog: 'ti-article',
        contact: 'ti-mail',
        newsletter: 'ti-send',
        'simple-slider': 'ti-slideshow',
        block: 'ti-layout-grid-add',
        faq: 'ti-help-circle',
        testimonial: 'ti-message-2-star',
        gallery: 'ti-photo',
        'fob-comment': 'ti-messages',
        announcement: 'ti-speakerphone',
        analytics: 'ti-chart-line',
        captcha: 'ti-shield-half',
        'social-login': 'ti-brand-google',
        'cookie-consent': 'ti-cookie',
        'ai-writer': 'ti-sparkles',
        translation: 'ti-language-katakana',
        career: 'ti-briefcase',
        'request-log': 'ti-terminal-2',
        'rss-feed': 'ti-rss',
    };
    return iconMap[key] || 'ti-plug';
}

function getGroupCount(groupKey: string): number {
    return plugins.value.filter(p => p.group === groupKey).length;
}

const filteredPlugins = computed(() => {
    return plugins.value.filter(p => {
        // Tab filter
        if (currentTab.value !== 'all' && p.group !== currentTab.value) {
            return false;
        }

        // Importance filter
        if (filterImportance.value !== 'all' && p.importance !== filterImportance.value) {
            return false;
        }

        // Search query
        if (searchQuery.value.trim()) {
            const q = searchQuery.value.toLowerCase().trim();
            const matchName = p.name.toLowerCase().includes(q);
            const matchKey = p.key.toLowerCase().includes(q);
            const matchDesc = (p.description || '').toLowerCase().includes(q);
            if (!matchName && !matchKey && !matchDesc) {
                return false;
            }
        }

        return true;
    });
});

async function fetchData(): Promise<void> {
    loading.value = true;
    try {
        const res = await axios.get('/admin/mer/plugins/data');
        if (res.data && !res.data.error) {
            plugins.value = res.data.plugins || [];
            groups.value = res.data.groups || [];
            if (res.data.stats) {
                stats.value = res.data.stats;
            }
        }
    } catch (e: unknown) {
        console.error('Failed to load plugin data:', e);
    } finally {
        loading.value = false;
    }
}

async function togglePlugin(p: PluginItem): Promise<void> {
    if (p.locked) return;

    toggling.value[p.key] = true;
    const targetState = !p.active;

    try {
        const res = await axios.post('/admin/mer/plugins/toggle', {
            plugin: p.key,
        });

        if (res.data && !res.data.error) {
            p.active = res.data.active;
            // Cập nhật stats
            stats.value.active += (p.active ? 1 : -1);
            stats.value.inactive += (p.active ? -1 : 1);

            const toastType = p.active ? 'alert-success' : 'alert-info';
            const msg = res.data.message || `Đã cập nhật trạng thái plugin ${p.name}`;
            const app = (window as any).MerApp || (window as any).AgonApp;
            if (app && typeof app.showAlert === 'function') {
                app.showAlert(toastType, msg);
            } else {
                alert(msg);
            }
        } else {
            p.active = !targetState; // Revert
            const errMsg = res.data?.message || 'Có lỗi khi bật/tắt plugin.';
            alert(errMsg);
        }
    } catch (e: any) {
        p.active = !targetState; // Revert
        const errMsg = e.response?.data?.message || e.message || 'Lỗi kết nối máy chủ.';
        alert(errMsg);
    } finally {
        toggling.value[p.key] = false;
    }
}

onMounted(() => {
    fetchData();
});
</script>

<style scoped>
.mer-plugins-page {
    width: 100% !important;
    max-width: 100% !important;
}

.transition-all {
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.card:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}
</style>
