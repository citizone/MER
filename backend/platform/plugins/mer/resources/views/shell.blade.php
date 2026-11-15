@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('head')
    <meta name="robots" content="noindex, nofollow">
    <!-- Google Analytics (GA4 / GTM) Property ID: 548062295 -->
    <script async src="https://www.googletagmanager.com/gtm.js?id=G-SS0HEQPR5S"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
    </script>
    <link rel="stylesheet" href="{{ asset('vendor/core/plugins/mer/css/tabler-icons.min.css') }}">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css">
    <style>
        /* ══════════════════════════════════════════════════════════════════════
           1. MER BRAND PALETTE (BANNER-01.PNG) & THEME HARMONIZATION
           ══════════════════════════════════════════════════════════════════════ */
        :root {
            --mer-primary: #9d4826;
            --mer-primary-rgb: 157, 72, 38;
            --mer-primary-hover: #7f371c;
            --mer-cream: #f9eee7;
            --mer-cream-subtle: #fdf8f5;
            --mer-accent: #c25e37;
            --mer-border: #edd5c8;
            --mer-dark-bg: #151210;
            --mer-dark-surface: #201a17;
            --mer-dark-border: #382c25;
            --tblr-primary: #9d4826 !important;
            --tblr-primary-rgb: 157, 72, 38 !important;
        }

        /* Tối ưu hóa không gian hiển thị toàn màn hình (Full-Width Workspace) */
        .page-wrapper {
            max-width: 100% !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0.5rem 1.25rem !important;
        }
        .page-wrapper > [class*="container"] {
            max-width: 100% !important;
            width: 100% !important;
            padding-left: 0.5rem !important;
            padding-right: 0.5rem !important;
        }
        #mer-vue-root,
        .mer-vue-root,
        .mer-plugins-page {
            width: 100% !important;
            max-width: 100% !important;
        }

        /* Giao diện sáng (Light Mode) */
        [data-bs-theme="light"],
        body:not([data-bs-theme="dark"]) {
            --tblr-body-bg: #fdfaf7 !important;
            --tblr-card-bg: #ffffff !important;
            --tblr-border-color: #eee0d5 !important;
        }

        /* Giao diện tối (Dark Mode) - Dịu mắt, độ tương phản cao, chuẩn màu banner-01 */
        [data-bs-theme="dark"],
        .theme-dark,
        body[data-bs-theme="dark"] {
            --tblr-body-bg: #151210 !important;
            --tblr-card-bg: #201a17 !important;
            --tblr-border-color: #382c25 !important;
            --tblr-body-color: #fbf5f1 !important;
            --tblr-secondary-color: #c4b1a7 !important;
            --tblr-primary: #e07a5f !important;
            --tblr-primary-rgb: 224, 122, 95 !important;
        }

        /* Nút bấm & Tabs màu chủ đạo MER */
        .btn-primary {
            background-color: var(--mer-primary) !important;
            border-color: var(--mer-primary) !important;
            color: #ffffff !important;
        }
        .btn-primary:hover, .btn-primary:focus {
            background-color: var(--mer-primary-hover) !important;
            border-color: var(--mer-primary-hover) !important;
            color: #ffffff !important;
        }
        .bg-primary {
            background-color: var(--mer-primary) !important;
        }
        .text-primary {
            color: var(--mer-primary) !important;
        }
        .nav-pills .nav-link.active,
        .nav-tabs .nav-link.active {
            background-color: var(--mer-primary) !important;
            color: #ffffff !important;
            box-shadow: 0 2px 6px rgba(157, 72, 38, 0.25) !important;
        }
        [data-bs-theme="dark"] .btn-primary {
            background-color: #e07a5f !important;
            border-color: #e07a5f !important;
            color: #151210 !important;
            font-weight: 600 !important;
        }
        [data-bs-theme="dark"] .btn-primary:hover {
            background-color: #f28b70 !important;
            border-color: #f28b70 !important;
        }
        [data-bs-theme="dark"] .bg-primary {
            background-color: #e07a5f !important;
            color: #151210 !important;
        }
        [data-bs-theme="dark"] .text-primary {
            color: #f28b70 !important;
        }
        [data-bs-theme="dark"] .nav-pills .nav-link.active,
        [data-bs-theme="dark"] .nav-tabs .nav-link.active {
            background-color: #e07a5f !important;
            color: #151210 !important;
            font-weight: 600 !important;
        }

        @media (min-width: 992px) {
            #sidebar-menu-main.navbar-vertical,
            #sidebar-menu-main,
            .navbar-vertical.navbar-expand-lg {
                position: sticky !important;
                top: 0 !important;
                height: 100vh !important;
                max-height: 100vh !important;
                min-height: 100vh !important;
                overflow-y: auto !important;
                overflow-x: hidden !important;
                flex-shrink: 0 !important;
                align-self: flex-start !important;
                background-color: #1f2937 !important;
                z-index: 1000 !important;
            }
            .d-block.d-lg-flex {
                min-height: 100vh !important;
            }
            #sidebar-menu-main > [class*="container"] {
                display: flex !important;
                flex-direction: column !important;
                min-height: 100% !important;
                height: 100% !important;
                padding-bottom: 2.5rem !important;
            }
            #sidebar-menu {
                display: flex !important;
                flex-direction: column !important;
                flex: 1 1 auto !important;
            }
        }
    </style>
@endsection

@section('content')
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
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06) !important;
        }
        .mer-btn-action i {
            font-size: 16px !important;
            line-height: 1 !important;
            display: inline-block !important;
        }
        .mer-btn-action:hover {
            transform: translateY(-2px) !important;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.12) !important;
            text-decoration: none !important;
        }
        .mer-btn-action:active {
            transform: translateY(0) !important;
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
    <div id="mer-vue-root">
        <div class="text-center py-5">
            <div class="spinner-border text-primary mb-3" role="status"></div>
            <div class="text-secondary fw-bold">{{ __('loading_vue_engine') }}</div>
        </div>
    </div>

    <script type="application/json" id="mer-page-payload">{!! json_encode($payload, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) !!}</script>

    @if(($payload['meta']['page'] ?? '') === 'plugins')
    <script type="text/x-template" id="mer-plugins-template">
        <div class="mer-plugins-page w-100">
            <!-- HEADER & OVERVIEW STATS -->
            <div class="card shadow-sm border-0 mb-4 bg-body">
                <div class="card-body p-3 p-md-4">
                    <div class="d-flex align-items-center justify-content-between flex-wrap gap-3">
                        <div>
                            <div class="d-flex align-items-center gap-2 mb-1 flex-wrap">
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
                                    <div class="fs-4 fw-bold text-body">@{{ stats.total || 36 }}</div>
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
                                    <div class="fs-4 fw-bold text-success">@{{ stats.active || 0 }}</div>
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
                                    <div class="fs-4 fw-bold text-secondary">@{{ stats.inactive || 0 }}</div>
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
                                    <div class="fs-4 fw-bold text-primary">@{{ (stats.critical || 0) + (stats.necessary || 0) }}</div>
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
                                    <div class="fs-4 fw-bold text-warning">@{{ (stats.unnecessary || 0) + (stats.optional || 0) }}</div>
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
                                <i class="ti ti-layout-grid me-1"></i>Tất Cả (@{{ plugins.length }})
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
                                <span>@{{ g.name }}</span>
                                <span class="badge ms-1.5 bg-secondary-subtle text-body-secondary" style="font-size: 11px;">
                                    @{{ getGroupCount(g.key) }}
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

                <!-- PLUGIN LIST -->
                <div class="card-body p-3">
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
                                                    <span class="text-body">@{{ p.name }}</span>
                                                    <span class="badge badge-sm bg-secondary-subtle text-secondary font-monospace" style="font-size: 10px;">
                                                        v@{{ p.version }}
                                                    </span>
                                                </h4>
                                                <div class="text-secondary font-monospace small" style="font-size: 11px;">
                                                    plugins/@{{ p.key }}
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
                                            @{{ p.importance_label }}
                                        </span>
                                        <span class="badge bg-secondary-subtle text-body-secondary" style="font-size: 11px;">
                                            @{{ p.group_name }}
                                        </span>
                                        <span
                                            class="badge badge-sm ms-auto"
                                            :class="p.active ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'"
                                        >
                                            @{{ p.active ? 'Đang bật' : 'Đã tắt' }}
                                        </span>
                                    </div>

                                    <!-- DESCRIPTION -->
                                    <p class="card-text text-secondary small flex-grow-1 mb-2" style="font-size: 12.5px; line-height: 1.45;">
                                        @{{ p.description || p.description_original }}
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
    </script>
    <script>
        window.merCustomPages = window.merCustomPages || {};
        window.merCustomPages['plugins'] = {
            template: '#mer-plugins-template',
            props: ['meta', 'data'],
            setup(props) {
                const { ref, computed, onMounted } = Vue;

                const plugins = ref([]);
                const groups = ref([]);
                const stats = ref({
                    total: 36,
                    active: 0,
                    inactive: 0,
                    critical: 0,
                    necessary: 0,
                    optional: 0,
                    unnecessary: 0,
                });

                const loading = ref(false);
                const toggling = ref({});
                const currentTab = ref('all');
                const searchQuery = ref('');
                const filterImportance = ref('all');

                function getGroupIcon(key) {
                    switch (key) {
                        case 'core': return 'ti-shield-check';
                        case 'ecommerce': return 'ti-shopping-cart';
                        case 'payment': return 'ti-credit-card';
                        case 'content': return 'ti-news';
                        case 'technical': return 'ti-tool';
                        default: return 'ti-plug';
                    }
                }

                function getPluginIcon(key) {
                    const iconMap = {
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

                function getGroupCount(groupKey) {
                    return plugins.value.filter(p => p.group === groupKey).length;
                }

                const filteredPlugins = computed(() => {
                    return plugins.value.filter(p => {
                        if (currentTab.value !== 'all' && p.group !== currentTab.value) {
                            return false;
                        }
                        if (filterImportance.value !== 'all' && p.importance !== filterImportance.value) {
                            return false;
                        }
                        if (searchQuery.value.trim()) {
                            const q = searchQuery.value.toLowerCase().trim();
                            const matchName = (p.name || '').toLowerCase().includes(q);
                            const matchKey = (p.key || '').toLowerCase().includes(q);
                            const matchDesc = (p.description || '').toLowerCase().includes(q);
                            if (!matchName && !matchKey && !matchDesc) {
                                return false;
                            }
                        }
                        return true;
                    });
                });

                async function fetchData() {
                    loading.value = true;
                    try {
                        const url = (props.meta && props.meta.routes && props.meta.routes['mer.plugins.data']) ? props.meta.routes['mer.plugins.data'] : '/admin/mer/plugins/data';
                        const res = await axios.get(url);
                        if (res.data && !res.data.error) {
                            plugins.value = res.data.plugins || [];
                            groups.value = res.data.groups || [];
                            if (res.data.stats) {
                                stats.value = res.data.stats;
                            }
                        }
                    } catch (e) {
                        console.error('Failed to load plugin data:', e);
                    } finally {
                        loading.value = false;
                    }
                }

                async function togglePlugin(p) {
                    if (p.locked) return;

                    toggling.value[p.key] = true;
                    const targetState = !p.active;

                    try {
                        const url = (props.meta && props.meta.routes && props.meta.routes['mer.plugins.toggle']) ? props.meta.routes['mer.plugins.toggle'] : '/admin/mer/plugins/toggle';
                        const res = await axios.post(url, {
                            plugin: p.key,
                        });

                        if (res.data && !res.data.error) {
                            p.active = res.data.active;
                            stats.value.active += (p.active ? 1 : -1);
                            stats.value.inactive += (p.active ? -1 : 1);

                            const toastType = p.active ? 'alert-success' : 'alert-info';
                            const msg = res.data.message || ('Đã cập nhật trạng thái plugin ' + p.name);
                            if (window.AgonApp && typeof window.AgonApp.showAlert === 'function') {
                                window.AgonApp.showAlert(toastType, msg);
                            } else if (window.MerApp && typeof window.MerApp.showAlert === 'function') {
                                window.MerApp.showAlert(toastType, msg);
                            } else {
                                alert(msg);
                            }
                        } else {
                            p.active = !targetState;
                            alert(res.data && res.data.message ? res.data.message : 'Có lỗi khi bật/tắt plugin.');
                        }
                    } catch (e) {
                        p.active = !targetState;
                        const errMsg = (e.response && e.response.data && e.response.data.message) ? e.response.data.message : (e.message || 'Lỗi kết nối máy chủ.');
                        alert(errMsg);
                    } finally {
                        toggling.value[p.key] = false;
                    }
                }

                onMounted(() => {
                    fetchData();
                });

                return {
                    plugins,
                    groups,
                    stats,
                    loading,
                    toggling,
                    currentTab,
                    searchQuery,
                    filterImportance,
                    filteredPlugins,
                    getGroupIcon,
                    getPluginIcon,
                    getGroupCount,
                    fetchData,
                    togglePlugin,
                };
            }
        };
    </script>
    @endif
    <script>
        if (window.vueApp) {
            window.vueApp.hasBooted = true;
        }
    </script>
@endsection

