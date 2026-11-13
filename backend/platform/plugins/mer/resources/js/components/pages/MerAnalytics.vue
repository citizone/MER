<template>
    <div class="mer-analytics-page">
        <!-- Header & Bộ lọc thời gian -->
        <div class="card shadow-sm border-0 mb-4 bg-body print-no-shadow">
            <div class="card-body p-3 p-md-4">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
                    <div>
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <span class="badge bg-primary text-white p-2 rounded-2 shadow-sm">
                                <i class="ti ti-chart-dots fs-3"></i>
                            </span>
                            <h3 class="mb-0 fw-bold text-dark">
                                {{ t('analytics_page_title', 'Báo Cáo & Thống Kê Doanh Thu MER') }}
                            </h3>
                        </div>
                        <p class="text-secondary small mb-0 ms-1">
                            {{ t('analytics_page_desc', 'Theo dõi doanh thu thuần, doanh thu gộp, phân bổ phương thức thanh toán và khách hàng trọng điểm.') }}
                            <span v-if="dateRangeText" class="badge bg-blue-lt ms-2 font-monospace">{{ dateRangeText }}</span>
                        </p>
                    </div>

                    <div class="d-flex flex-wrap align-items-center gap-2 print-hidden">
                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm shadow-sm"
                            :disabled="loading"
                            title="Làm mới dữ liệu"
                            @click="refreshData"
                        >
                            <i class="ti ti-refresh" :class="{ 'ti-spin': loading }"></i>
                            <span class="d-none d-sm-inline ms-1">Tải lại</span>
                        </button>

                        <button
                            type="button"
                            class="btn btn-outline-dark btn-sm shadow-sm fw-medium"
                            title="In báo cáo"
                            @click="printReport"
                        >
                            <i class="ti ti-printer me-1"></i>In báo cáo
                        </button>

                        <button
                            type="button"
                            class="btn btn-success btn-sm shadow-sm fw-medium text-white"
                            @click="exportAnalyticsExcel"
                        >
                            <i class="ti ti-file-spreadsheet me-1"></i>Xuất Excel
                        </button>
                    </div>
                </div>

                <!-- Thanh lọc mốc thời gian nhanh & tùy biến -->
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top print-hidden">
                    <div class="btn-group btn-group-sm flex-wrap p-1 bg-light-subtle rounded-2 border shadow-sm">
                        <button
                            v-for="tf in timeframes"
                            :key="tf.key"
                            type="button"
                            class="btn fw-semibold btn-sm"
                            :class="selectedTimeframe === tf.key ? 'btn-primary shadow-sm text-white' : 'btn-light text-secondary'"
                            @click="changeTimeframe(tf.key)"
                        >
                            <i :class="tf.icon" class="me-1"></i>{{ tf.label }}
                        </button>
                    </div>

                    <!-- Custom Date Picker nếu chọn 'custom' -->
                    <div v-if="selectedTimeframe === 'custom'" class="d-flex align-items-center gap-2">
                        <div class="input-group input-group-sm">
                            <span class="input-group-text bg-light border-end-0 text-muted small">Từ</span>
                            <input
                                v-model="customStartDate"
                                type="date"
                                class="form-control form-control-sm border-start-0"
                            />
                        </div>
                        <div class="input-group input-group-sm">
                            <span class="input-group-text bg-light border-end-0 text-muted small">Đến</span>
                            <input
                                v-model="customEndDate"
                                type="date"
                                class="form-control form-control-sm border-start-0"
                            />
                        </div>
                        <button
                            type="button"
                            class="btn btn-sm btn-primary"
                            :disabled="!customStartDate || !customEndDate || loading"
                            @click="applyCustomDateRange"
                        >
                            Áp dụng
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- KPI TỔNG QUAN DOANH THU & ĐƠN HÀNG -->
        <div class="row row-cards mb-4">
            <!-- 1. Doanh thu thuần (Net Revenue) -->
            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-primary border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Doanh Thu Thuần</span>
                            <span class="avatar avatar-sm rounded bg-primary-lt text-primary">
                                <i class="ti ti-currency-dollar fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatPrice(kpi.totalRevenue) }}
                        </div>
                        <div class="d-flex align-items-center gap-1 small">
                            <span :class="kpi.revenueGrowth >= 0 ? 'text-success' : 'text-danger'" class="fw-bold">
                                <i :class="kpi.revenueGrowth >= 0 ? 'ti ti-trending-up' : 'ti ti-trending-down'"></i>
                                {{ Math.abs(kpi.revenueGrowth) }}%
                            </span>
                            <span class="text-secondary">so với kỳ trước</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 2. Doanh thu gộp (Gross Revenue) -->
            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-azure border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Doanh Thu Gộp (Hàng hóa)</span>
                            <span class="avatar avatar-sm rounded bg-azure-lt text-azure">
                                <i class="ti ti-calculator fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatPrice(kpi.grossRevenue || 0) }}
                        </div>
                        <div class="small text-secondary">
                            Trước trừ coupon & voucher
                        </div>
                    </div>
                </div>
            </div>

            <!-- 3. Chiết khấu & Khuyến mại -->
            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-warning border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Tổng Chiết Khấu / Voucher</span>
                            <span class="avatar avatar-sm rounded bg-warning-lt text-warning">
                                <i class="ti ti-ticket fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-warning mb-1">
                            -{{ formatPrice(kpi.totalDiscount || 0) }}
                        </div>
                        <div class="small text-secondary">
                            Phí ship thu: <strong>+{{ formatPrice(kpi.totalShipping || 0) }}</strong>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 4. Giá trị đơn trung bình (AOV) -->
            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-teal border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Giá Trị Đơn TB (AOV)</span>
                            <span class="avatar avatar-sm rounded bg-teal-lt text-teal">
                                <i class="ti ti-receipt-2 fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatPrice(kpi.averageOrderValue) }}
                        </div>
                        <div class="d-flex align-items-center gap-1 small">
                            <span :class="kpi.aovGrowth >= 0 ? 'text-success' : 'text-danger'" class="fw-bold">
                                <i :class="kpi.aovGrowth >= 0 ? 'ti ti-trending-up' : 'ti ti-trending-down'"></i>
                                {{ Math.abs(kpi.aovGrowth) }}%
                            </span>
                            <span class="text-secondary">hiệu quả rổ hàng</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- HÀNG PHỤ: SỐ LƯỢNG ĐƠN & ĐỈNH DOANH THU -->
        <div class="row row-cards mb-4">
            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-info border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Tổng Đơn Đặt Hàng</span>
                            <span class="avatar avatar-sm rounded bg-info-lt text-info">
                                <i class="ti ti-shopping-cart fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatNumber(kpi.totalOrders) }} <span class="fs-5 fw-normal text-secondary">đơn</span>
                        </div>
                        <div class="d-flex align-items-center gap-1 small">
                            <span :class="kpi.ordersGrowth >= 0 ? 'text-success' : 'text-danger'" class="fw-bold">
                                <i :class="kpi.ordersGrowth >= 0 ? 'ti ti-trending-up' : 'ti ti-trending-down'"></i>
                                {{ Math.abs(kpi.ordersGrowth) }}%
                            </span>
                            <span class="text-secondary">so với kỳ trước</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-success border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Đơn Hoàn Tất</span>
                            <span class="avatar avatar-sm rounded bg-success-lt text-success">
                                <i class="ti ti-circle-check fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-success mb-1">
                            {{ formatNumber(kpi.completedOrders || 0) }} <span class="fs-5 fw-normal text-secondary">đơn</span>
                        </div>
                        <div class="small text-secondary">
                            Tỷ lệ thành công: <strong class="text-dark">{{ statusSuccessPct }}%</strong>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-purple border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Ngày Đỉnh Doanh Thu</span>
                            <span class="avatar avatar-sm rounded bg-purple-lt text-purple">
                                <i class="ti ti-crown fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-purple mb-1">
                            {{ formatPrice(kpi.peakDay?.revenue || 0) }}
                        </div>
                        <div class="small text-secondary">
                            <span v-if="kpi.peakDay?.date">Mốc: <strong>{{ kpi.peakDay.date }}</strong> ({{ formatNumber(kpi.peakDay.orders) }} đơn)</span>
                            <span v-else>Chưa có dữ liệu</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-danger border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">Tỷ Lệ Hủy / Hoàn</span>
                            <span class="avatar avatar-sm rounded bg-danger-lt text-danger">
                                <i class="ti ti-arrow-back-up fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ kpi.cancelReturnRate }}%
                        </div>
                        <div class="d-flex align-items-center gap-1 small">
                            <span :class="kpi.cancelReturnRate <= 5 ? 'text-success' : 'text-danger'" class="fw-bold">
                                <i :class="kpi.cancelReturnRate <= 5 ? 'ti ti-circle-check' : 'ti ti-alert-triangle'"></i>
                                {{ kpi.cancelReturnRate <= 5 ? 'Ngưỡng an toàn' : 'Cần tối ưu đối soát' }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- BIỂU ĐỒ DOANH THU & SO SÁNH KỲ TRƯỚC -->
        <div class="row row-cards mb-4">
            <div class="col-12 col-xl-8">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header bg-transparent border-0 d-flex flex-wrap align-items-center justify-content-between pb-0 gap-2">
                        <div>
                            <h4 class="card-title fw-bold mb-1">
                                <i class="ti ti-chart-line text-primary me-2"></i>Biểu Đồ Xu Hướng Doanh Thu Qua Các Mốc
                            </h4>
                            <p class="text-secondary small mb-0">So sánh doanh thu thực tế giữa kỳ hiện tại và kỳ trước đó</p>
                        </div>
                        <div class="d-flex align-items-center gap-3">
                            <div class="d-flex align-items-center gap-1 small">
                                <span class="legend-dot bg-primary"></span>
                                <span class="text-secondary fw-semibold">Kỳ này</span>
                            </div>
                            <div class="d-flex align-items-center gap-1 small">
                                <span class="legend-dot bg-secondary-subtle border"></span>
                                <span class="text-secondary">Kỳ trước</span>
                            </div>
                        </div>
                    </div>
                    <div class="card-body pt-3">
                        <!-- Custom SVG Chart Rendering -->
                        <div v-if="chartSeries.categories.length > 0" class="analytics-chart-container position-relative">
                            <svg class="w-100" viewBox="0 0 700 240" preserveAspectRatio="none" style="height: 240px;">
                                <defs>
                                    <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stop-color="#206bc4" stop-opacity="0.32" />
                                        <stop offset="100%" stop-color="#206bc4" stop-opacity="0.0" />
                                    </linearGradient>
                                </defs>
                                <!-- Grid Lines -->
                                <line v-for="i in 4" :key="i" x1="0" :y1="i * 48" x2="700" :y2="i * 48" stroke="#f1f5f9" stroke-width="1" />

                                <!-- Previous Revenue Line (dashed) -->
                                <polyline
                                    v-if="svgPrevRevenuePoints"
                                    :points="svgPrevRevenuePoints"
                                    fill="none"
                                    stroke="#94a3b8"
                                    stroke-width="2"
                                    stroke-dasharray="4 4"
                                />

                                <!-- Current Revenue Area -->
                                <polygon :points="svgAreaPoints" fill="url(#revenueGrad)" />

                                <!-- Current Revenue Line -->
                                <polyline
                                    :points="svgRevenuePoints"
                                    fill="none"
                                    stroke="#206bc4"
                                    stroke-width="3"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                />

                                <!-- Revenue Data Points -->
                                <circle
                                    v-for="(pt, idx) in chartPoints"
                                    :key="idx"
                                    :cx="pt.x"
                                    :cy="pt.yRev"
                                    r="4.5"
                                    fill="#ffffff"
                                    stroke="#206bc4"
                                    stroke-width="2.5"
                                    class="chart-dot"
                                >
                                    <title>{{ chartSeries.categories[idx] }}: {{ formatPrice(pt.rev) }}</title>
                                </circle>
                            </svg>

                            <!-- X Axis Labels -->
                            <div class="d-flex justify-content-between mt-2 pt-1 border-top text-secondary small" style="font-size: 11px;">
                                <span v-for="(cat, idx) in chartSeries.categories" :key="idx" class="text-center text-truncate px-1" style="flex: 1;">
                                    {{ cat }}
                                </span>
                            </div>
                        </div>
                        <div v-else class="text-center py-5 text-secondary">
                            <i class="ti ti-chart-bar-off fs-1 d-block mb-2 text-muted"></i>
                            Chưa có đủ dữ liệu phát sinh trong kỳ này.
                        </div>
                    </div>
                </div>
            </div>

            <!-- PHÂN BỔ TRẠNG THÁI ĐƠN HÀNG -->
            <div class="col-12 col-xl-4">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header bg-transparent border-0 pb-0">
                        <h4 class="card-title fw-bold mb-1">
                            <i class="ti ti-pie-2 text-success me-2"></i>Trạng Thái Đơn Hàng
                        </h4>
                        <p class="text-secondary small mb-0">Tỷ trọng các trạng thái xử lý đơn</p>
                    </div>
                    <div class="card-body pt-3">
                        <div class="d-flex flex-column gap-3">
                            <div v-for="item in statusDistribution" :key="item.status" class="status-item">
                                <div class="d-flex justify-content-between align-items-center mb-1">
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="status-dot" :style="{ backgroundColor: item.color }"></span>
                                        <span class="small fw-semibold text-dark">{{ item.label }}</span>
                                    </div>
                                    <div class="small text-secondary">
                                        <strong class="text-dark">{{ formatNumber(item.count) }}</strong> đơn ({{ item.percentage }}%)
                                    </div>
                                </div>
                                <div class="progress" style="height: 6px;">
                                    <div
                                        class="progress-bar rounded"
                                        :style="{ width: item.percentage + '%', backgroundColor: item.color }"
                                    ></div>
                                </div>
                            </div>
                        </div>

                        <!-- Mini Insight Card -->
                        <div class="alert alert-info d-flex align-items-start gap-2 mt-4 mb-0 py-2 px-3 small border-0 bg-info-lt">
                            <i class="ti ti-bulb fs-3 text-info mt-1"></i>
                            <div>
                                <strong>Thông tin đối soát:</strong>
                                Tỷ lệ hoàn thành đạt {{ statusSuccessPct }}%, doanh thu thực tế được đối soát dựa trên các đơn đã thu tiền thành công.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- BẢNG BÁO CÁO DOANH THU CHI TIẾT THEO MỐC THỜI GIAN -->
        <div class="card shadow-sm border-0 mb-4">
            <div class="card-header bg-transparent border-0 d-flex flex-wrap align-items-center justify-content-between gap-2 pb-0">
                <div>
                    <h4 class="card-title fw-bold mb-1">
                        <i class="ti ti-table text-primary me-2"></i>Chi Tiết Doanh Thu Từng Mốc Thời Gian
                    </h4>
                    <p class="text-secondary small mb-0">Phân rã doanh thu gộp, chiết khấu, vận chuyển và doanh thu thuần</p>
                </div>
                <div class="text-secondary small">
                    Tổng số mốc: <strong>{{ dailyBreakdown.length }}</strong>
                </div>
            </div>
            <div class="card-body p-0 pt-2">
                <div class="table-responsive">
                    <table class="table table-vcenter table-hover card-table">
                        <thead>
                            <tr class="text-secondary small text-uppercase bg-light">
                                <th class="text-start">Mốc Thời Gian</th>
                                <th class="text-center">Số Đơn</th>
                                <th class="text-end">Doanh Thu Gộp</th>
                                <th class="text-end">Chiết Khấu / Voucher</th>
                                <th class="text-end">Phí Vận Chuyển</th>
                                <th class="text-end">Doanh Thu Thuần</th>
                                <th class="text-end">Giá Trị TB (AOV)</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="item in dailyBreakdown" :key="item.date">
                                <td class="fw-semibold text-dark">
                                    <i class="ti ti-calendar me-1 text-secondary"></i>
                                    {{ item.label }}
                                    <span class="text-muted small ms-1 font-monospace">({{ item.date }})</span>
                                </td>
                                <td class="text-center fw-bold text-dark">{{ formatNumber(item.orders) }}</td>
                                <td class="text-end text-secondary">{{ formatPrice(item.grossRevenue) }}</td>
                                <td class="text-end text-warning">
                                    {{ item.discount > 0 ? '-' + formatPrice(item.discount) : '-' }}
                                </td>
                                <td class="text-end text-secondary">
                                    {{ item.shipping > 0 ? '+' + formatPrice(item.shipping) : '-' }}
                                </td>
                                <td class="text-end fw-bold text-primary">{{ formatPrice(item.netRevenue) }}</td>
                                <td class="text-end text-muted">{{ formatPrice(item.aov) }}</td>
                            </tr>
                            <tr v-if="dailyBreakdown.length === 0">
                                <td colspan="7" class="text-center py-4 text-secondary">
                                    Không có phát sinh doanh thu trong kỳ được chọn.
                                </td>
                            </tr>
                        </tbody>
                        <tfoot v-if="dailyBreakdown.length > 0">
                            <tr class="fw-bold bg-light-subtle border-top-2">
                                <td class="text-uppercase text-dark">TỔNG CỘNG</td>
                                <td class="text-center text-dark">{{ formatNumber(breakdownSummary.orders) }}</td>
                                <td class="text-end text-dark">{{ formatPrice(breakdownSummary.grossRevenue) }}</td>
                                <td class="text-end text-warning">-{{ formatPrice(breakdownSummary.discount) }}</td>
                                <td class="text-end text-dark">+{{ formatPrice(breakdownSummary.shipping) }}</td>
                                <td class="text-end text-primary fs-4">{{ formatPrice(breakdownSummary.netRevenue) }}</td>
                                <td class="text-end text-muted">{{ formatPrice(breakdownSummary.aov) }}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>

        <!-- PHÂN BỔ PHƯƠNG THỨC THANH TOÁN & TOP KHÁCH HÀNG / TOP SẢN PHẨM -->
        <div class="row row-cards mb-4">
            <!-- 1. PHÂN BỔ PHƯƠNG THỨC THANH TOÁN -->
            <div class="col-12 col-xl-4">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header bg-transparent border-0 pb-0">
                        <h4 class="card-title fw-bold mb-1">
                            <i class="ti ti-wallet text-azure me-2"></i>Phương Thức Thanh Toán
                        </h4>
                        <p class="text-secondary small mb-0">Tỷ trọng doanh thu theo cổng thanh toán</p>
                    </div>
                    <div class="card-body pt-3">
                        <div class="d-flex flex-column gap-3">
                            <div
                                v-for="pm in paymentMethods"
                                :key="pm.code"
                                class="p-2 rounded-2 border bg-light-subtle"
                            >
                                <div class="d-flex justify-content-between align-items-center mb-1">
                                    <span class="fw-semibold text-dark">{{ pm.label }}</span>
                                    <span class="fw-bold text-primary">{{ formatPrice(pm.revenue) }}</span>
                                </div>
                                <div class="d-flex justify-content-between align-items-center small text-secondary mb-1">
                                    <span>{{ formatNumber(pm.orders) }} giao dịch</span>
                                    <span><strong>{{ pm.percentage }}%</strong></span>
                                </div>
                                <div class="progress" style="height: 5px;">
                                    <div
                                        class="progress-bar bg-primary rounded"
                                        :style="{ width: pm.percentage + '%' }"
                                    ></div>
                                </div>
                            </div>
                            <div v-if="paymentMethods.length === 0" class="text-center py-4 text-secondary small">
                                Chưa có số liệu phương thức thanh toán.
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 2. TOP KHÁCH HÀNG VIP ĐÓNG GÓP DOANH THU CAO NHẤT -->
            <div class="col-12 col-xl-4">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header bg-transparent border-0 d-flex align-items-center justify-content-between pb-0">
                        <div>
                            <h4 class="card-title fw-bold mb-1">
                                <i class="ti ti-star text-warning me-2"></i>Top Khách Hàng VIP
                            </h4>
                            <p class="text-secondary small mb-0">Khách hàng chi tiêu cao nhất trong kỳ</p>
                        </div>
                    </div>
                    <div class="card-body p-0 pt-2">
                        <div class="table-responsive">
                            <table class="table table-vcenter table-hover card-table">
                                <thead>
                                    <tr class="text-secondary small text-uppercase">
                                        <th>Khách Hàng</th>
                                        <th class="text-center">Đơn</th>
                                        <th class="text-end">Chi Tiêu</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="(cust, idx) in topCustomers" :key="cust.id || idx">
                                        <td>
                                            <div class="d-flex align-items-center gap-2">
                                                <span class="avatar avatar-xs rounded-circle bg-primary-lt text-primary fw-bold">
                                                    {{ cust.name ? cust.name.charAt(0).toUpperCase() : 'U' }}
                                                </span>
                                                <div class="text-truncate" style="max-width: 140px;">
                                                    <div class="fw-semibold text-dark text-truncate" :title="cust.name">{{ cust.name }}</div>
                                                    <div class="text-secondary small text-truncate">{{ cust.phone || cust.email || 'N/A' }}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td class="text-center fw-bold text-dark">{{ formatNumber(cust.orders_count) }}</td>
                                        <td class="text-end fw-bold text-success">{{ formatPrice(cust.total_spent) }}</td>
                                    </tr>
                                    <tr v-if="topCustomers.length === 0">
                                        <td colspan="3" class="text-center py-4 text-secondary small">
                                            Chưa có dữ liệu khách hàng.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 3. TOP SẢN PHẨM ĐÓNG GÓP DOANH THU CAO NHẤT -->
            <div class="col-12 col-xl-4">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header bg-transparent border-0 d-flex align-items-center justify-content-between pb-0">
                        <div>
                            <h4 class="card-title fw-bold mb-1">
                                <i class="ti ti-trophy text-yellow me-2"></i>Top Sản Phẩm Doanh Số
                            </h4>
                            <p class="text-secondary small mb-0">Sản phẩm sinh doanh số cao nhất</p>
                        </div>
                    </div>
                    <div class="card-body p-0 pt-2">
                        <div class="table-responsive">
                            <table class="table table-vcenter table-hover card-table">
                                <thead>
                                    <tr class="text-secondary small text-uppercase">
                                        <th>Sản Phẩm</th>
                                        <th class="text-center">Đã Bán</th>
                                        <th class="text-end">Doanh Số</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="p in topProducts.slice(0, 5)" :key="p.id">
                                        <td>
                                            <div class="text-truncate" style="max-width: 150px;">
                                                <div class="fw-semibold text-dark text-truncate" :title="p.name">{{ p.name }}</div>
                                                <div class="text-secondary small font-monospace">SKU: {{ p.sku || 'N/A' }}</div>
                                            </div>
                                        </td>
                                        <td class="text-center fw-bold text-dark">{{ formatNumber(p.sold_qty) }}</td>
                                        <td class="text-end fw-bold text-primary">{{ formatPrice(p.revenue) }}</td>
                                    </tr>
                                    <tr v-if="topProducts.length === 0">
                                        <td colspan="3" class="text-center py-4 text-secondary small">
                                            Chưa có sản phẩm phát sinh đơn.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import type {
    MerPageMeta,
    MerAnalyticsData,
    MerRevenueDailyItem,
    MerPaymentMethodStat,
    MerTopCustomerItem,
} from '../../types/mer-admin';
import { analyticsApi, formatPrice, formatNumber } from '../../services/merAdminClient';
import { exportToExcel } from '../../services/excelHelper';
import { t } from '../../services/i18n';

const props = defineProps<{
    meta: MerPageMeta;
    data: Record<string, any>;
}>();

const loading = ref(false);
const selectedTimeframe = ref('7d');
const customStartDate = ref('');
const customEndDate = ref('');

const timeframes = [
    { key: 'today', label: 'Hôm nay', icon: 'ti ti-clock' },
    { key: 'yesterday', label: 'Hôm qua', icon: 'ti ti-history' },
    { key: '7d', label: '7 Ngày', icon: 'ti ti-calendar' },
    { key: '30d', label: '30 Ngày', icon: 'ti ti-calendar-event' },
    { key: 'this_month', label: 'Tháng này', icon: 'ti ti-calendar-month' },
    { key: 'last_month', label: 'Tháng trước', icon: 'ti ti-calendar-minus' },
    { key: 'this_quarter', label: 'Quý này', icon: 'ti ti-calendar-stats' },
    { key: '1y', label: '1 Năm', icon: 'ti ti-calendar-time' },
    { key: 'custom', label: 'Tùy chọn', icon: 'ti ti-adjustments' },
];

const analyticsData = ref<MerAnalyticsData>(
    (props.data.analytics as MerAnalyticsData) || {
        timeframe: '7d',
        kpi: {
            totalRevenue: 0,
            revenueGrowth: 0,
            grossRevenue: 0,
            totalDiscount: 0,
            totalShipping: 0,
            totalOrders: 0,
            ordersGrowth: 0,
            averageOrderValue: 0,
            aovGrowth: 0,
            completedOrders: 0,
            conversionRate: 0,
            cancelReturnRate: 0,
        },
        chartSeries: { categories: [], revenue: [], previousRevenue: [], orders: [], aov: [] },
        dailyBreakdown: [],
        paymentMethods: [],
        topProducts: [],
        topCustomers: [],
        statusDistribution: [],
        channelDistribution: [],
        hourlyHeatmap: [],
        systemPerf: { total24hRequests: 0, avgResponseTime: 0, errorRate: 0, apiUptime: 99.98 },
    }
);

const kpi = computed(() => analyticsData.value.kpi);
const chartSeries = computed(() => analyticsData.value.chartSeries);
const dailyBreakdown = computed<MerRevenueDailyItem[]>(() => analyticsData.value.dailyBreakdown || []);
const paymentMethods = computed<MerPaymentMethodStat[]>(() => analyticsData.value.paymentMethods || []);
const topCustomers = computed<MerTopCustomerItem[]>(() => analyticsData.value.topCustomers || []);
const topProducts = computed(() => analyticsData.value.topProducts || []);
const statusDistribution = computed(() => analyticsData.value.statusDistribution || []);

const dateRangeText = computed(() => {
    if (analyticsData.value.dateRange?.label) {
        return analyticsData.value.dateRange.label;
    }
    if (analyticsData.value.dateRange?.start && analyticsData.value.dateRange?.end) {
        return `${analyticsData.value.dateRange.start} ~ ${analyticsData.value.dateRange.end}`;
    }
    return '';
});

const statusSuccessPct = computed(() => {
    const s = statusDistribution.value.find((item) => item.status === 'completed');
    return s ? s.percentage : 0;
});

// Tổng cộng dòng Footer cho bảng chi tiết doanh thu
const breakdownSummary = computed(() => {
    const items = dailyBreakdown.value;
    const orders = items.reduce((sum, item) => sum + (item.orders || 0), 0);
    const grossRevenue = items.reduce((sum, item) => sum + (item.grossRevenue || 0), 0);
    const discount = items.reduce((sum, item) => sum + (item.discount || 0), 0);
    const shipping = items.reduce((sum, item) => sum + (item.shipping || 0), 0);
    const netRevenue = items.reduce((sum, item) => sum + (item.netRevenue || 0), 0);
    const aov = orders > 0 ? Math.round(netRevenue / orders) : 0;
    return { orders, grossRevenue, discount, shipping, netRevenue, aov };
});

// SVG Chart Coordinates calculation
const chartPoints = computed(() => {
    const revs = chartSeries.value.revenue;
    if (!revs || revs.length === 0) return [];
    const prevRevs = chartSeries.value.previousRevenue || [];
    const maxRev = Math.max(...revs, ...prevRevs, 1000);
    const width = 700;
    const height = 200;
    const step = width / Math.max(revs.length - 1, 1);

    return revs.map((rev, idx) => {
        const x = Math.round(idx * step);
        const yRev = Math.round(height - (rev / maxRev) * 160 + 20);
        return { x, yRev, rev };
    });
});

const svgRevenuePoints = computed(() => {
    return chartPoints.value.map((p) => `${p.x},${p.yRev}`).join(' ');
});

const svgPrevRevenuePoints = computed(() => {
    const prevRevs = chartSeries.value.previousRevenue;
    if (!prevRevs || prevRevs.length === 0) return '';
    const revs = chartSeries.value.revenue;
    const maxRev = Math.max(...revs, ...prevRevs, 1000);
    const width = 700;
    const height = 200;
    const step = width / Math.max(prevRevs.length - 1, 1);

    return prevRevs
        .map((rev, idx) => {
            const x = Math.round(idx * step);
            const yRev = Math.round(height - (rev / maxRev) * 160 + 20);
            return `${x},${yRev}`;
        })
        .join(' ');
});

const svgAreaPoints = computed(() => {
    if (chartPoints.value.length === 0) return '';
    const firstX = chartPoints.value[0].x;
    const lastX = chartPoints.value[chartPoints.value.length - 1].x;
    const baseLine = 220;
    return `${firstX},${baseLine} ${svgRevenuePoints.value} ${lastX},${baseLine}`;
});

async function loadData(params: string | Record<string, any>) {
    loading.value = true;
    try {
        const res = await analyticsApi.getData(params);
        if (!res.error && res.data) {
            analyticsData.value = res.data;
        }
    } catch (e) {
        console.error('Failed to load analytics', e);
    } finally {
        loading.value = false;
    }
}

function changeTimeframe(tf: string) {
    selectedTimeframe.value = tf;
    if (tf !== 'custom') {
        void loadData(tf);
    }
}

function applyCustomDateRange() {
    if (!customStartDate.value || !customEndDate.value) return;
    void loadData({
        timeframe: 'custom',
        start_date: customStartDate.value,
        end_date: customEndDate.value,
    });
}

function refreshData() {
    if (selectedTimeframe.value === 'custom') {
        applyCustomDateRange();
    } else {
        void loadData(selectedTimeframe.value);
    }
}

function printReport() {
    window.print();
}

function exportAnalyticsExcel() {
    const headers = [
        'Mốc Thời Gian',
        'Số Đơn Hàng',
        'Doanh Thu Gộp (VNĐ)',
        'Chiết Khấu / Voucher (VNĐ)',
        'Phí Vận Chuyển (VNĐ)',
        'Doanh Thu Thuần (VNĐ)',
        'AOV (VNĐ)',
    ];

    const rows = dailyBreakdown.value.map((item) => [
        item.label,
        item.orders,
        item.grossRevenue,
        item.discount,
        item.shipping,
        item.netRevenue,
        item.aov,
    ]);

    // Append tổng cộng
    rows.push([
        'TỔNG CỘNG',
        breakdownSummary.value.orders,
        breakdownSummary.value.grossRevenue,
        breakdownSummary.value.discount,
        breakdownSummary.value.shipping,
        breakdownSummary.value.netRevenue,
        breakdownSummary.value.aov,
    ]);

    exportToExcel(`bao_cao_doanh_thu_${selectedTimeframe.value}`, headers, rows);
}

onMounted(() => {
    if (!analyticsData.value.dailyBreakdown?.length) {
        void loadData(selectedTimeframe.value);
    }
});
</script>

<style scoped>
.legend-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    display: inline-block;
}
.status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
}
.chart-dot {
    transition: r 0.2s ease, stroke-width 0.2s ease;
    cursor: pointer;
}
.chart-dot:hover {
    r: 6.5;
    stroke-width: 3.5;
}
.analytics-chart-container {
    overflow: hidden;
}

@media print {
    .print-hidden {
        display: none !important;
    }
    .print-no-shadow {
        box-shadow: none !important;
        border: 1px solid #ddd !important;
    }
    .card {
        page-break-inside: avoid;
    }
}
</style>
