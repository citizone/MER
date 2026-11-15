<template>
    <div>
        <!-- Settings-style Hub Navigation Catalog (https://admin.mercms.shop/settings standard) -->
        <MerHubSection
            title="Bảng Điều Khiển & Trung Tâm Giám Sát Lõi MER"
            description="Tổng quan chỉ số kinh doanh, phân tích hiệu suất bán hàng, cảnh báo rủi ro vận hành và nhật ký hoạt động hệ thống."
            icon="ti ti-layout-dashboard"
            badge="Điều Hành Lõi"
            :items="dashboardHubItems"
        />

        <div v-if="stats && !stats.botbleApiEnabled" class="alert alert-danger d-flex align-items-center mb-4 shadow-sm" role="alert">
            <i class="ti ti-alert-circle fs-2 me-3"></i>
            <div class="flex-fill">
                <strong>{{ t('api_disabled_alert', 'MER API hiện đang TẮT trong cấu hình Botble!') }}</strong>
                {{ t('api_disabled_desc', 'Vui lòng bật lại trong Cài đặt ➔ API để các endpoints hoạt động.') }}
            </div>
            <a href="/admin/settings/api" class="btn btn-sm btn-danger ms-3"><i class="ti ti-settings me-1"></i> {{ t('open_api_settings', 'Mở Cài đặt API') }}</a>
        </div>

        <!-- KPI TỔNG QUAN E-COMMERCE & ĐƠN HÀNG -->
        <div v-if="stats && stats.ordersStats" class="row row-cards mb-3">
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-primary border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-primary-lt text-primary"><i class="ti ti-cash fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('orders_revenue', 'Doanh Thu Đơn Hàng') }}</div>
                                <div class="fs-3 fw-bold text-dark">{{ formatCurrency(stats.ordersStats.total_revenue) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-info border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-info-lt text-info"><i class="ti ti-shopping-cart fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('total_orders', 'Tổng Số Đơn Hàng') }}</div>
                                <div class="fs-3 fw-bold text-dark">{{ formatNumber(stats.ordersStats.total_orders) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-warning border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-warning-lt text-warning"><i class="ti ti-truck-delivery fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('pending_shipping_orders', 'Cần Xử Lý / Giao Hàng') }}</div>
                                <div class="fs-3 fw-bold text-warning">{{ formatNumber(stats.ordersStats.pending_orders) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-success border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-success-lt text-success"><i class="ti ti-users fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="d-flex align-items-center justify-content-between">
                                    <div class="text-secondary small fw-medium text-uppercase">{{ t('member_customers', 'Khách Hàng Thành Viên') }}</div>
                                    <span v-if="stats.customersStats && stats.customersStats.new_customers_30d > 0" class="badge bg-info-lt badge-sm">+{{ stats.customersStats.new_customers_30d }} {{ t('new_label', 'mới') }}</span>
                                </div>
                                <div class="fs-3 fw-bold text-dark">{{ formatNumber(stats.ordersStats.total_customers) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- KPI SẢN PHẨM & KHO HÀNG -->
        <div v-if="stats && stats.productsStats" class="row row-cards mb-3">
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-azure border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-azure-lt text-azure"><i class="ti ti-package fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('total_products', 'Tổng Số Sản Phẩm') }}</div>
                                <div class="fs-3 fw-bold text-dark">{{ formatNumber(stats.productsStats.total_products) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-teal border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-teal-lt text-teal"><i class="ti ti-circle-check fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('in_stock_products', 'Sản Phẩm Còn Hàng') }}</div>
                                <div class="fs-3 fw-bold text-success">{{ formatNumber(stats.productsStats.in_stock_products) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-danger border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-danger-lt text-danger"><i class="ti ti-alert-triangle fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('out_of_stock_products', 'Sản Phẩm Hết Hàng') }}</div>
                                <div class="fs-3 fw-bold text-danger">{{ formatNumber(stats.productsStats.out_of_stock_products) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-purple border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-purple-lt text-purple"><i class="ti ti-category-2 fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('categories_brands', 'Danh Mục & Thương Hiệu') }}</div>
                                <div class="fs-3 fw-bold text-dark">{{ formatNumber(stats.productsStats.total_categories) }} <span class="text-muted fs-5 fw-normal">/ {{ formatNumber(stats.productsStats.total_brands) }} Brands</span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- KPI MER AFFILIATE & ĐỐI TÁC TIẾP THỊ -->
        <div v-if="stats && stats.affiliateStats" class="row row-cards mb-3">
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-indigo border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-indigo-lt text-indigo"><i class="ti ti-users-group fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="d-flex align-items-center justify-content-between">
                                    <div class="text-secondary small fw-medium text-uppercase">{{ t('affiliate_partners', 'Đối Tác Affiliate') }}</div>
                                    <span v-if="stats.affiliateStats.new_partners_30d > 0" class="badge bg-success-lt badge-sm">+{{ stats.affiliateStats.new_partners_30d }} {{ t('new_label', 'mới') }}</span>
                                </div>
                                <div class="fs-3 fw-bold text-dark">{{ formatNumber(stats.affiliateStats.total_partners) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-green border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-green-lt text-green"><i class="ti ti-coin fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('total_commissions', 'Tổng Hoa Hồng Phát Sinh') }}</div>
                                <div class="fs-3 fw-bold text-success">{{ formatCurrency(stats.affiliateStats.total_commissions) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-orange border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-orange-lt text-orange"><i class="ti ti-clock-pause fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="text-secondary small fw-medium text-uppercase">{{ t('pending_commissions', 'Hoa Hồng Đang Giữ Chỗ') }}</div>
                                <div class="fs-3 fw-bold text-orange">{{ formatCurrency(stats.affiliateStats.pending_commissions) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="card card-sm shadow-sm border-0 border-start border-pink border-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto">
                                <span class="avatar rounded bg-pink-lt text-pink"><i class="ti ti-wallet fs-2"></i></span>
                            </div>
                            <div class="col">
                                <div class="d-flex align-items-center justify-content-between">
                                    <div class="text-secondary small fw-medium text-uppercase">{{ t('pending_withdrawals', 'Rút Tiền Chờ Duyệt') }}</div>
                                    <span v-if="stats.affiliateStats.pending_withdrawals > 0" class="badge bg-danger text-white badge-sm">{{ stats.affiliateStats.pending_withdrawals }} {{ t('requests', 'yêu cầu') }}</span>
                                </div>
                                <div class="fs-3 fw-bold text-dark">{{ formatCurrency(stats.affiliateStats.pending_withdrawals_amount) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- KPI API REQUESTS -->
        <div v-if="stats" class="row row-cards mb-4">
            <div v-for="card in kpiCards" :key="card.label" class="col-sm-6 col-lg-3">
                <MerStatCard :title="card.label" :value="card.value" :icon="card.icon" :color="card.color" />
            </div>
        </div>

        <!-- TRACKING ANALYTICS (Giống Google Analytics) -->
        <div v-if="stats?.trackingStats" class="card shadow-sm border-0 mb-4">
            <div class="card-header bg-white border-bottom py-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div>
                    <h3 class="card-title fw-bold mb-0 text-dark">
                        <i class="ti ti-brand-google-analytics me-2 text-warning"></i>
                        Tracking & Analytics Truy Cập (Google Analytics 4)
                    </h3>
                    <div class="text-secondary small mt-1">
                        Phiên truy cập, người dùng, lượt xem trang, nguồn truy cập, quốc gia & trang xem nhiều nhất (30 ngày qua).
                    </div>
                </div>
                <span class="badge" :class="stats.trackingStats.configured ? 'bg-success text-white' : 'bg-warning text-dark'">
                    <i :class="stats.trackingStats.configured ? 'ti ti-circle-check' : 'ti ti-settings'" class="me-1"></i>
                    {{ stats.trackingStats.configured ? 'GA4 Đã Kết Nối' : 'Chưa cấu hình Property ID' }}
                </span>
            </div>
            <div class="card-body p-3">
                <template v-if="stats.trackingStats.configured">
                    <!-- KPI Tracking -->
                    <div class="row row-cards mb-3">
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 shadow-none bg-blue-lt">
                                <div class="card-body py-3">
                                    <div class="text-secondary small fw-bold text-uppercase">Phiên Truy Cập (Sessions)</div>
                                    <div class="fs-2 fw-bold text-dark">{{ formatNumber(stats.trackingStats.totals.sessions) }}</div>
                                </div>
                            </div>
                        </div>
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 shadow-none bg-green-lt">
                                <div class="card-body py-3">
                                    <div class="text-secondary small fw-bold text-uppercase">Người Dùng (Users)</div>
                                    <div class="fs-2 fw-bold text-dark">{{ formatNumber(stats.trackingStats.totals.total_users) }}</div>
                                </div>
                            </div>
                        </div>
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 shadow-none bg-azure-lt">
                                <div class="card-body py-3">
                                    <div class="text-secondary small fw-bold text-uppercase">Lượt Xem Trang</div>
                                    <div class="fs-2 fw-bold text-dark">{{ formatNumber(stats.trackingStats.totals.pageviews) }}</div>
                                </div>
                            </div>
                        </div>
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 shadow-none bg-orange-lt">
                                <div class="card-body py-3">
                                    <div class="text-secondary small fw-bold text-uppercase">Tỷ Lệ Thoát (Bounce)</div>
                                    <div class="fs-2 fw-bold text-dark">{{ stats.trackingStats.totals.bounce_rate }}%</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="row g-3">
                        <!-- Top Pages -->
                        <div class="col-12 col-lg-6">
                            <div class="border rounded p-3 h-100">
                                <h5 class="fw-bold text-dark mb-3"><i class="ti ti-article text-primary me-2"></i>Trang Xem Nhiều Nhất</h5>
                                <div v-for="(p, i) in stats.trackingStats.top_pages" :key="p.page" class="d-flex align-items-center justify-content-between py-1 border-bottom">
                                    <div class="d-flex align-items-center gap-2 text-truncate">
                                        <span class="badge bg-primary-lt text-primary">{{ i + 1 }}</span>
                                        <code class="text-dark text-truncate">{{ p.page }}</code>
                                    </div>
                                    <span class="badge bg-light text-dark border">{{ formatNumber(p.views) }} xem</span>
                                </div>
                                <div v-if="!stats.trackingStats.top_pages.length" class="text-center text-muted py-3">Chưa có dữ liệu.</div>
                            </div>
                        </div>
                        <!-- Referrers -->
                        <div class="col-12 col-lg-6">
                            <div class="border rounded p-3 h-100">
                                <h5 class="fw-bold text-dark mb-3"><i class="ti ti-link text-azure me-2"></i>Nguồn Truy Cập (Referrers)</h5>
                                <div v-for="(r, i) in stats.trackingStats.referrers" :key="r.label" class="d-flex align-items-center justify-content-between py-1 border-bottom">
                                    <div class="d-flex align-items-center gap-2 text-truncate">
                                        <span class="badge bg-azure-lt text-azure">{{ i + 1 }}</span>
                                        <span class="text-truncate">{{ r.label }}</span>
                                    </div>
                                    <span class="badge bg-light text-dark border">{{ formatNumber(r.value) }}</span>
                                </div>
                                <div v-if="!stats.trackingStats.referrers.length" class="text-center text-muted py-3">Chưa có dữ liệu.</div>
                            </div>
                        </div>
                        <!-- Countries -->
                        <div class="col-12 col-lg-6">
                            <div class="border rounded p-3 h-100">
                                <h5 class="fw-bold text-dark mb-3"><i class="ti ti-world text-green me-2"></i>Quốc Gia</h5>
                                <div v-for="(c, i) in stats.trackingStats.countries" :key="c.label" class="d-flex align-items-center justify-content-between py-1 border-bottom">
                                    <div class="d-flex align-items-center gap-2 text-truncate">
                                        <span class="badge bg-green-lt text-green">{{ i + 1 }}</span>
                                        <span class="text-truncate">{{ c.label }}</span>
                                    </div>
                                    <span class="badge bg-light text-dark border">{{ formatNumber(c.value) }}</span>
                                </div>
                                <div v-if="!stats.trackingStats.countries.length" class="text-center text-muted py-3">Chưa có dữ liệu.</div>
                            </div>
                        </div>
                        <!-- Browsers -->
                        <div class="col-12 col-lg-6">
                            <div class="border rounded p-3 h-100">
                                <h5 class="fw-bold text-dark mb-3"><i class="ti ti-browser text-indigo me-2"></i>Trình Duyệt</h5>
                                <div v-for="(b, i) in stats.trackingStats.browsers" :key="b.label" class="d-flex align-items-center justify-content-between py-1 border-bottom">
                                    <div class="d-flex align-items-center gap-2 text-truncate">
                                        <span class="badge bg-indigo-lt text-indigo">{{ i + 1 }}</span>
                                        <span class="text-truncate">{{ b.label }}</span>
                                    </div>
                                    <span class="badge bg-light text-dark border">{{ formatNumber(b.value) }}</span>
                                </div>
                                <div v-if="!stats.trackingStats.browsers.length" class="text-center text-muted py-3">Chưa có dữ liệu.</div>
                            </div>
                        </div>
                    </div>

                    <!-- Biểu đồ timeline visitors/pageviews -->
                    <div v-if="trackingChartPoints.length > 0" class="position-relative mt-4" style="height: 200px;">
                        <h5 class="fw-bold text-dark mb-2"><i class="ti ti-chart-line text-danger me-2"></i>Xu Hướng Truy Cập</h5>
                        <svg class="w-100" viewBox="0 0 700 160" preserveAspectRatio="none" style="height: 160px;">
                            <defs>
                                <linearGradient id="trackGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stop-color="#d63939" stop-opacity="0.3" />
                                    <stop offset="100%" stop-color="#d63939" stop-opacity="0" />
                                </linearGradient>
                            </defs>
                            <polygon :points="trackingAreaPoints" fill="url(#trackGrad)" />
                            <polyline :points="trackingLinePoints" fill="none" stroke="#d63939" stroke-width="2.5" stroke-linecap="round" />
                            <circle v-for="(pt, idx) in trackingChartPoints" :key="idx" :cx="pt.x" :cy="pt.y" r="3.5" fill="#fff" stroke="#d63939" stroke-width="2">
                                <title>{{ pt.date }}: {{ formatNumber(pt.val) }} lượt xem</title>
                            </circle>
                        </svg>
                    </div>
                </template>
                <div v-else class="text-center py-4">
                    <i class="ti ti-plug-connected fs-1 d-block mb-2 text-muted opacity-50"></i>
                    <div class="text-secondary mb-3">Chưa kết nối Google Analytics 4. Cấu hình Property ID trong Cài đặt ➔ Analytics.</div>
                    <a href="/admin/plugins/analytics" class="btn btn-sm btn-outline-primary">Cấu hình GA4</a>
                </div>
            </div>
        </div>

        <!-- TRUNG TÂM ĐIỀU HÀNH E-COMMERCE MER (13 PHÂN HỆ KẾT NỐI TRỰC TIẾP) -->
        <div v-if="stats && stats.ecommerceHub" class="card shadow-sm border-0 mb-4">
            <div class="card-header bg-white border-bottom py-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div>
                    <h3 class="card-title fw-bold mb-0 text-dark">
                        <i class="ti ti-layout-grid me-2 text-primary"></i>
                        {{ t('ecommerce_hub_title', 'Trung Tâm Điều Hành E-Commerce MER (13 Phân Hệ)') }}
                    </h3>
                    <div class="text-secondary small mt-1">
                        {{ t('ecommerce_hub_desc', 'Hệ sinh thái kết nối trực tiếp: Sản phẩm, Danh mục, Thuộc tính, Đánh giá, Khách hàng, Giảm giá, Hóa đơn, Hoàn trả, Thanh toán, Vận chuyển, Nhân viên, Cấu hình và Báo cáo.') }}
                    </div>
                </div>
                <div class="d-flex align-items-center gap-2">
                    <div class="input-group input-group-sm" style="width: 240px;">
                        <span class="input-group-text bg-light border-end-0"><i class="ti ti-search text-muted"></i></span>
                        <input
                            v-model="hubSearch"
                            type="text"
                            class="form-control border-start-0"
                            :placeholder="t('search_hub_placeholder', 'Lọc nhanh phân hệ...')"
                        />
                    </div>
                </div>
            </div>
            <div class="card-body p-3">
                <div class="row g-3">
                    <div
                        v-for="(mod, key) in filteredHubModules"
                        :key="key"
                        class="col-sm-6 col-md-4 col-xl-3"
                    >
                        <div class="mer-hub-card card h-100 border shadow-none p-3 d-flex flex-column justify-content-between rounded-3">
                            <div>
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="avatar rounded p-2" :class="`bg-${mod.color}-lt text-${mod.color}`">
                                            <i :class="`${mod.icon} fs-3`"></i>
                                        </span>
                                        <div>
                                            <div class="fw-bold text-dark fs-5 mb-0">{{ mod.name }}</div>
                                            <div class="text-muted small" style="font-size: 0.72rem;">#{{ key }}</div>
                                        </div>
                                    </div>
                                    <span v-if="mod.pending && mod.pending > 0" class="badge bg-danger text-white rounded-pill">
                                        {{ mod.pending }} {{ t('pending_short', 'chờ') }}
                                    </span>
                                    <span v-else-if="mod.active !== undefined" class="badge bg-success-lt text-success rounded-pill">
                                        {{ mod.active }} {{ t('active_short', 'chạy') }}
                                    </span>
                                </div>
                                <p class="text-secondary small mb-3 text-truncate-2" style="font-size: 0.82rem; min-height: 2.4rem;">
                                    {{ mod.description }}
                                </p>
                            </div>

                            <div class="pt-2 border-top d-flex align-items-center justify-content-between">
                                <div class="fw-bold fs-4" :class="`text-${mod.color}`">
                                    <template v-if="mod.total !== undefined">{{ formatNumber(mod.total) }}</template>
                                    <template v-else-if="mod.total_sets !== undefined">{{ mod.total_sets }} {{ t('sets', 'bộ') }}</template>
                                    <template v-else-if="mod.total_rules !== undefined">{{ mod.total_rules }} {{ t('rules', 'quy tắc') }}</template>
                                    <template v-else-if="mod.currency">{{ mod.currency }}</template>
                                    <template v-else><i class="ti ti-check text-success"></i></template>
                                </div>
                                <a :href="mod.url" class="btn btn-sm btn-outline-primary px-3 shadow-none">
                                    {{ t('manage', 'Quản lý') }} <i class="ti ti-arrow-right ms-1"></i>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- KHU VỰC BIỂU ĐỒ TRỰC QUAN HÓA (CHARTS) -->
        <div v-if="stats" class="row row-cards mb-4">
            <!-- BIỂU ĐỒ 1: TĂNG TRƯỞNG DOANH THU & ĐƠN HÀNG -->
            <div class="col-lg-8">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between py-3">
                        <div>
                            <h3 class="card-title fw-bold mb-0">
                                <i class="ti ti-chart-area-line me-2 text-primary"></i>
                                Biểu Đồ Tăng Trưởng Doanh Thu và Đơn Hàng (7 Ngày Qua)
                            </h3>
                            <div class="text-secondary small mt-1">{{ t('growth_chart_desc', 'Theo dõi biến động dòng tiền và số lượng đơn hàng theo ngày') }}</div>
                        </div>
                        <div class="btn-group btn-group-sm mt-2 mt-sm-0">
                            <button
                                type="button"
                                class="btn"
                                :class="chartMode === 'revenue' ? 'btn-primary' : 'btn-outline-secondary'"
                                @click="chartMode = 'revenue'"
                            >
                                <i class="ti ti-currency-dong me-1"></i>Doanh Thu
                            </button>
                            <button
                                type="button"
                                class="btn"
                                :class="chartMode === 'orders' ? 'btn-primary' : 'btn-outline-secondary'"
                                @click="chartMode = 'orders'"
                            >
                                <i class="ti ti-shopping-cart me-1"></i>Đơn Hàng
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <!-- SVG AREA CHART -->
                        <div v-if="dailyChartPoints.length > 0" class="position-relative" style="height: 240px;">
                            <svg class="w-100 h-100" viewBox="0 0 700 220" preserveAspectRatio="none">
                                <defs>
                                    <linearGradient id="merAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                                        <stop offset="0%" stop-color="#206bc4" stop-opacity="0.35" />
                                        <stop offset="100%" stop-color="#206bc4" stop-opacity="0.02" />
                                    </linearGradient>
                                </defs>
                                <!-- Grid Lines ngang -->
                                <line x1="30" y1="40" x2="680" y2="40" stroke="#e2e8f0" stroke-dasharray="3,3" />
                                <line x1="30" y1="95" x2="680" y2="95" stroke="#e2e8f0" stroke-dasharray="3,3" />
                                <line x1="30" y1="150" x2="680" y2="150" stroke="#e2e8f0" stroke-dasharray="3,3" />
                                <line x1="30" y1="195" x2="680" y2="195" stroke="#cbd5e1" />

                                <!-- Area Fill -->
                                <polygon :points="svgAreaPoints" fill="url(#merAreaGrad)" />
                                <!-- Line Stroke -->
                                <polyline :points="svgLinePoints" fill="none" stroke="#206bc4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

                                <!-- Data Circles -->
                                <g v-for="(p, idx) in dailyChartPoints" :key="idx">
                                    <circle
                                        :cx="p.x"
                                        :cy="p.y"
                                        r="5"
                                        fill="#ffffff"
                                        stroke="#206bc4"
                                        stroke-width="3"
                                        class="cursor-pointer"
                                    >
                                        <title>{{ p.date }}: {{ chartMode === 'revenue' ? formatCurrency(p.val) : `${p.val} đơn` }}</title>
                                    </circle>
                                    <!-- Date label -->
                                    <text :x="p.x" y="215" text-anchor="middle" font-size="11" fill="#64748b" font-weight="500">{{ p.date }}</text>
                                    <!-- Value label -->
                                    <text :x="p.x" :y="p.y - 10" text-anchor="middle" font-size="10.5" fill="#0f172a" font-weight="bold">
                                        {{ chartMode === 'revenue' ? formatShortCurrency(p.val) : p.val }}
                                    </text>
                                </g>
                            </svg>
                        </div>
                        <div v-else class="text-center py-5 text-muted">
                            <i class="ti ti-chart-dots fs-1 d-block mb-2 text-secondary opacity-50"></i>
                            Chưa có dữ liệu thống kê đơn hàng trong tuần qua.
                        </div>
                    </div>
                </div>
            </div>

            <!-- BIỂU ĐỒ 2: GIÁM SÁT SỨC KHỎE API & TỶ LỆ TRẠNG THÁI -->
            <div class="col-lg-4">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header py-3">
                        <h3 class="card-title fw-bold mb-0">
                            <i class="ti ti-activity-heartbeat me-2 text-success"></i>
                            Sức Khỏe và Tỷ Lệ Trạng Thái API
                        </h3>
                    </div>
                    <div class="card-body d-flex flex-column justify-content-between">
                        <div>
                            <!-- Progress Bar tỷ lệ -->
                            <div class="progress progress-lg mb-3">
                                <div class="progress-bar bg-success" :style="`width: ${statusPercent.p2xx}%`" title="2xx Thành công"></div>
                                <div class="progress-bar bg-warning" :style="`width: ${statusPercent.p4xx}%`" title="4xx Lỗi Client"></div>
                                <div class="progress-bar bg-danger" :style="`width: ${statusPercent.p5xx}%`" title="5xx Lỗi Server"></div>
                            </div>

                            <div class="list-group list-group-flush mb-3">
                                <div class="list-group-item d-flex align-items-center justify-content-between px-0 py-2">
                                    <span class="d-flex align-items-center">
                                        <span class="badge bg-success me-2 p-1"></span>
                                        <span class="fw-semibold">2xx Thành công</span>
                                    </span>
                                    <span class="badge bg-success-lt text-success fw-bold">{{ formatNumber(stats.successRequests) }} ({{ statusPercent.p2xx }}%)</span>
                                </div>
                                <div class="list-group-item d-flex align-items-center justify-content-between px-0 py-2">
                                    <span class="d-flex align-items-center">
                                        <span class="badge bg-warning me-2 p-1"></span>
                                        <span class="fw-semibold">4xx Lỗi Auth / Client</span>
                                    </span>
                                    <span class="badge bg-warning-lt text-warning fw-bold">{{ formatNumber(stats.clientErrors) }} ({{ statusPercent.p4xx }}%)</span>
                                </div>
                                <div class="list-group-item d-flex align-items-center justify-content-between px-0 py-2">
                                    <span class="d-flex align-items-center">
                                        <span class="badge bg-danger me-2 p-1"></span>
                                        <span class="fw-semibold">5xx Lỗi Server</span>
                                    </span>
                                    <span class="badge bg-danger-lt text-danger fw-bold">{{ formatNumber(stats.serverErrors) }} ({{ statusPercent.p5xx }}%)</span>
                                </div>
                            </div>
                        </div>

                        <div class="p-3 bg-light rounded-2 border">
                            <div class="row text-center">
                                <div class="col-6 border-end">
                                    <div class="text-secondary small">Độ trễ trung bình</div>
                                    <div class="fs-4 fw-bold text-dark mt-1">{{ stats.avgResponseTime }} ms</div>
                                </div>
                                <div class="col-6">
                                    <div class="text-secondary small">API Uptime</div>
                                    <div class="fs-4 fw-bold text-success mt-1">{{ statusPercent.uptime }}%</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- BẢNG NHẬT KÝ & TOP ENDPOINTS -->
        <div v-if="stats" class="row row-cards mb-4">
            <div class="col-md-6">
                <MerCard :title="t('recent_api_queries', 'Nhật Ký Truy Vấn API Gần Đây')" icon="ti ti-history" icon-bg-class="bg-secondary-subtle text-secondary" card-class="border-0 shadow-sm" body-class="p-0">
                    <div class="p-2 border-bottom d-flex justify-content-end">
                        <button type="button" class="btn btn-sm btn-outline-success" @click="exportRecentLogs">
                            <i class="ti ti-file-spreadsheet me-1"></i>Xuất Excel
                        </button>
                    </div>
                    <MerTable :items="stats.recentLogs.data" :cols="7" :empty-text="t('no_api_request_logs', 'Chưa có dữ liệu thống kê request API nào.')" container-class="">
                        <template #header>
                            <tr>
                                <th style="width: 70px;">ID</th>
                                <th style="width: 80px;">{{ t('method', 'Phương thức') }}</th>
                                <th>{{ t('api_path', 'Đường dẫn API') }}</th>
                                <th>{{ t('status_code', 'Mã phản hồi') }}</th>
                                <th>{{ t('response_time', 'Thời gian') }}</th>
                                <th>IP</th>
                                <th>{{ t('timestamp', 'Thời điểm') }}</th>
                            </tr>
                        </template>
                        <template #row="{ item: log }">
                            <tr>
                                <td class="text-muted">#{{ log.id }}</td>
                                <td><span class="badge bg-secondary text-secondary-fg fw-bold">{{ log.method }}</span></td>
                                <td><code>{{ log.path }}</code></td>
                                <td><span class="badge fw-bold" :class="statusBadge(log.status_code)">{{ log.status_code }}</span></td>
                                <td class="text-muted">{{ log.response_time }} ms</td>
                                <td class="font-monospace small">{{ log.ip_address || '-' }}</td>
                                <td class="text-muted small">{{ formatDate(log.created_at) }}</td>
                            </tr>
                        </template>
                    </MerTable>
                </MerCard>
            </div>
            <div class="col-md-6">
                <MerCard :title="t('top_5_endpoints', 'Top 5 Endpoint Được Gọi Nhiều Nhất')" icon="ti ti-flame" icon-bg-class="bg-danger-subtle text-danger" card-class="border-0 shadow-sm h-100">
                    <div v-for="(t_item, i) in stats.topEndpoints" :key="t_item.path" class="d-flex align-items-center justify-content-between py-2 border-bottom">
                        <div class="d-flex align-items-center gap-2 text-truncate">
                            <span class="badge bg-blue">{{ i + 1 }}</span>
                            <code class="text-dark text-truncate">{{ t_item.path }}</code>
                        </div>
                        <span class="badge bg-success-lt text-success">{{ formatNumber(t_item.count) }} {{ t('calls', 'calls') }}</span>
                    </div>
                    <div v-if="!stats.topEndpoints.length" class="text-center text-muted py-4">{{ t('no_data', 'Chưa có dữ liệu.') }}</div>
                </MerCard>
            </div>
        </div>

        <div v-if="stats" class="row row-cards">
            <div class="col-md-3">
                <MerStatCard :title="t('total_endpoints', 'Tổng Endpoints')" :value="formatNumber(stats.totalEndpoints)" color="primary" />
            </div>
            <div class="col-md-3">
                <MerStatCard :title="t('active_endpoints', 'Đang kích hoạt')" :value="formatNumber(stats.activeEndpoints)" color="success" />
            </div>
            <div class="col-md-3">
                <MerStatCard :title="t('active_api_keys', 'API Keys hoạt động')" :value="formatNumber(stats.activeApiKeys)" color="info" />
            </div>
            <div class="col-md-3">
                <MerStatCard :title="t('api_subdomain', 'Subdomain')" :value="stats.apiSubdomain || 'Chưa thiết lập'" color="purple" />
            </div>
        </div>

        <!-- LIVE EVENT & AUDIT LOGS INSPECTOR -->
        <div class="mb-4">
            <MerLiveLogs
                title="Nhật Ký & Hoạt Động Điều Hành Hệ Thống Lõi"
                subtitle="Theo dõi toàn bộ luồng sự kiện phát sinh từ Đơn hàng, Kho hàng, RESTful API và Cron tự động"
                :logs="[
                    { time: '11:05:40', level: 'success', source: 'ECOMMERCE', message: 'Hệ thống tiếp nhận đơn hàng mới #MER-1095 từ kênh Website.' },
                    { time: '11:04:12', level: 'info', source: 'CRON', message: 'Tác vụ cào tin tức tự động hoàn thành: 24 bài viết mới được duyệt.' },
                    { time: '10:55:00', level: 'info', source: 'REST_API', message: 'Subdomain api.mercms.shop phản hồi 1,420 lượt gọi v2 (độ trễ 42ms).' },
                    { time: '10:48:33', level: 'warning', source: 'WAREHOUSE', message: 'Kho Tổng TP.HCM ghi nhận SKU-ROUTER-AC1200 sắp chạm ngưỡng an toàn.' },
                    { time: '10:30:15', level: 'success', source: 'SYSTEM', message: '36/36 Plugins hệ sinh thái MER đang hoạt động ổn định.' }
                ]"
            />
        </div>

        <div v-if="loading" class="text-center py-5">
            <div class="spinner-border text-primary mb-3" role="status"></div>
            <div class="text-secondary fw-bold">{{ t('loading_dashboard', 'Đang tải dữ liệu Dashboard...') }}</div>
        </div>

        <div v-if="errorMsg && !stats" class="alert alert-warning d-flex align-items-center justify-content-between p-3 my-3">
            <div><i class="ti ti-alert-triangle me-2"></i>{{ errorMsg }}</div>
            <MerButton size="sm" variant="outline-primary" icon="ti ti-refresh" @click="fetchStats">{{ t('retry', 'Thử lại') }}</MerButton>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { MerPageMeta } from '../../types/mer-admin';
import { dashboardApi, formatNumber, type DashboardStats } from '../../services/merAdminClient';
import { exportToExcel } from '../../services/excelHelper';
import { t } from '../../services/i18n';
import MerStatCard from '../MerStatCard.vue';
import MerCard from '../MerCard.vue';
import MerTable from '../MerTable.vue';
import MerButton from '../MerButton.vue';
import MerHubSection, { type HubItem } from '../MerHubSection.vue';
import MerVisualChart from '../MerVisualChart.vue';
import MerLiveLogs from '../MerLiveLogs.vue';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const initialStats = (props.data.stats as DashboardStats) ?? null;
const stats = ref<DashboardStats | null>(initialStats);
const loading = ref(!initialStats);
const errorMsg = ref('');
const chartMode = ref<'revenue' | 'orders'>('revenue');
const hubSearch = ref('');

const dashboardHubItems = computed<HubItem[]>(() => [
    {
        id: 'dash-overview',
        title: 'Bảng Điều Khiển Lõi (Core Dashboard)',
        description: 'Tổng hợp toàn diện chỉ số kinh doanh, số lượng đơn hàng và hiệu năng API.',
        icon: 'ti ti-layout-dashboard',
        iconBg: 'rgba(157, 72, 38, 0.12)',
        iconColor: '#9d4826',
        badge: 'Tổng quan',
        badgeClass: 'bg-primary text-white',
        stat: { label: 'Doanh thu', value: formatCurrency(stats.value?.ordersStats?.total_revenue || 0) },
    },
    {
        id: 'dash-analytics',
        title: 'Báo Cáo Phân Tích Chuyên Sâu',
        description: 'Biểu đồ tăng trưởng doanh số, tỷ suất lợi nhuận và hành vi khách hàng mua sắm.',
        icon: 'ti ti-chart-dots',
        iconBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: '#3b82f6',
        badge: 'Analytics',
        url: '/admin/mer/analytics',
    },
    {
        id: 'dash-alerts',
        title: 'Trung Tâm Cảnh Báo & Việc Cần Xử Lý',
        description: 'Cảnh báo đơn trễ giao, sản phẩm sắp hết hàng trong kho và lỗi kết nối API.',
        icon: 'ti ti-bell-ringing',
        iconBg: 'rgba(239, 68, 68, 0.12)',
        iconColor: '#ef4444',
        badge: 'Cảnh báo',
        badgeClass: 'bg-danger text-white',
        url: '/admin/mer/alerts',
    },
    {
        id: 'dash-daily',
        title: 'Báo Cáo Hàng Ngày & Chốt Sổ EOD',
        description: 'Đối soát dòng tiền thu - chi, tổng kết ca bán hàng và xuất báo cáo PDF/Excel.',
        icon: 'ti ti-calendar-stats',
        iconBg: 'rgba(16, 185, 129, 0.12)',
        iconColor: '#10b981',
        badge: 'EOD Report',
        url: '/admin/mer/daily-report',
    },
]);

const filteredHubModules = computed(() => {
    const hub = stats.value?.ecommerceHub ?? {};
    if (!hubSearch.value.trim()) {
        return hub;
    }
    const q = hubSearch.value.toLowerCase().trim();
    const result: Record<string, any> = {};
    for (const [k, v] of Object.entries(hub)) {
        if (
            k.toLowerCase().includes(q) ||
            v.name?.toLowerCase().includes(q) ||
            v.description?.toLowerCase().includes(q)
        ) {
            result[k] = v;
        }
    }
    return result;
});

const kpiCards = computed(() => {
    if (!stats.value) {
        return [];
    }
    const s = stats.value;
    return [
        { label: t('total_api_requests', 'Tổng Request API'), value: formatNumber(s.totalRequests), icon: 'ti ti-activity', color: 'primary' as const },
        { label: t('success_2xx', 'Thành công (2xx)'), value: formatNumber(s.successRequests), icon: 'ti ti-check', color: 'success' as const },
        { label: t('client_server_errors', 'Lỗi Client (4xx) / Server (5xx)'), value: formatNumber(s.clientErrors + s.serverErrors), icon: 'ti ti-alert-triangle', color: 'warning' as const },
        { label: t('avg_latency', 'Độ trễ trung bình'), value: `${s.avgResponseTime} ms`, icon: 'ti ti-clock', color: 'info' as const },
    ];
});

// Biểu đồ Tracking GA4 (pageviews)
const trackingChartPoints = computed(() => {
    const list = stats.value?.trackingStats?.timeline ?? [];
    if (!list.length) return [];

    const values = list.map(item => item.pageviews || 0);
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const range = max - min || 1;

    return list.map((item, i) => ({
        x: list.length > 1 ? (i / (list.length - 1)) * 690 + 5 : 350,
        y: 145 - (((item.pageviews || 0) - min) / range) * 125,
        val: item.pageviews || 0,
        date: item.date,
    }));
});

const trackingLinePoints = computed(() =>
    trackingChartPoints.value.map(p => `${p.x},${p.y}`).join(' ')
);

const trackingAreaPoints = computed(() => {
    const pts = trackingChartPoints.value;
    if (!pts.length) return '';
    return `0,155 ${pts.map(p => `${p.x},${p.y}`).join(' ')} ${pts[pts.length - 1].x},155`;
});

// Tính toán SVG points cho biểu đồ 7 ngày
const dailyChartPoints = computed(() => {
    const list = stats.value?.ordersStats?.daily_stats ?? [];
    if (!list.length) return [];

    const values = list.map(item => chartMode.value === 'revenue' ? item.revenue : item.orders);
    const maxVal = Math.max(...values, chartMode.value === 'revenue' ? 1000000 : 10);
    const minVal = 0;

    const width = 640;
    const startX = 50;
    const stepX = list.length > 1 ? width / (list.length - 1) : width;

    return list.map((item, idx) => {
        const val = chartMode.value === 'revenue' ? item.revenue : item.orders;
        const normalized = maxVal === minVal ? 0.5 : (val - minVal) / (maxVal - minVal);
        const y = 180 - (normalized * 135);
        const x = startX + (idx * stepX);
        return { x, y, val, date: item.date };
    });
});

const svgLinePoints = computed(() => {
    return dailyChartPoints.value.map(p => `${p.x},${p.y}`).join(' ');
});

const svgAreaPoints = computed(() => {
    const pts = dailyChartPoints.value;
    if (!pts.length) return '';
    const first = pts[0];
    const last = pts[pts.length - 1];
    return `${first.x},195 ` + pts.map(p => `${p.x},${p.y}`).join(' ') + ` ${last.x},195`;
});

// Tính tỷ lệ trạng thái HTTP %
const statusPercent = computed(() => {
    const total = stats.value?.totalRequests || 0;
    if (!total) {
        return { p2xx: 100, p4xx: 0, p5xx: 0, uptime: '100' };
    }
    const p2xx = Math.round(((stats.value?.successRequests || 0) / total) * 100);
    const p4xx = Math.round(((stats.value?.clientErrors || 0) / total) * 100);
    const p5xx = Math.max(0, 100 - p2xx - p4xx);
    const uptime = (100 - (((stats.value?.serverErrors || 0) / total) * 100)).toFixed(1);
    return { p2xx, p4xx, p5xx, uptime };
});

function formatCurrency(val: number): string {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
}

function formatShortCurrency(val: number): string {
    if (val >= 1000000) {
        return `${(val / 1000000).toFixed(1)}Tr`;
    }
    if (val >= 1000) {
        return `${(val / 1000).toFixed(0)}k`;
    }
    return String(val);
}

function statusBadge(code: number): string {
    if (code >= 200 && code < 300) {
        return 'bg-success-lt text-success';
    }
    if (code >= 400 && code < 500) {
        return 'bg-warning-lt text-warning';
    }
    return 'bg-danger text-white';
}

function formatDate(iso: string): string {
    return new Date(iso).toLocaleString('vi-VN');
}

function exportRecentLogs(): void {
    const logs = stats.value?.recentLogs?.data || [];
    if (!logs.length) return;
    const headers = ['ID', 'Phương thức', 'Đường dẫn', 'Mã trạng thái', 'Độ trễ (ms)', 'Địa chỉ IP', 'Thời gian'];
    const rows = logs.map(l => [
        l.id,
        l.method,
        l.path,
        l.status_code,
        l.response_time,
        l.ip_address || '-',
        formatDate(l.created_at)
    ]);
    exportToExcel('nhat_ky_api_dashboard', headers, rows);
}

async function fetchStats(): Promise<void> {
    loading.value = true;
    errorMsg.value = '';
    const res = await dashboardApi.stats();
    if (!res.error && res.data) {
        stats.value = res.data;
    } else {
        errorMsg.value = res.message || t('cannot_load_stats', 'Không thể tải dữ liệu thống kê');
    }
    loading.value = false;
}

onMounted(() => {
    if (!stats.value) {
        void fetchStats();
    }
});
</script>

<style scoped>
.mer-hub-card {
    transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
    background-color: #ffffff;
}
.mer-hub-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06) !important;
    border-color: #206bc4 !important;
}
.text-truncate-2 {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
</style>
