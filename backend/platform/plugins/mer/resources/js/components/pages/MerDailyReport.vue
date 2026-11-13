<template>
    <div class="mer-daily-report-page">
        <!-- Header & Bộ Lọc Thời Gian Chuẩn (Hôm Nay, Tuần, Tháng, Năm) -->
        <div class="card shadow-sm border-0 mb-4 bg-body">
            <div class="card-body p-3 p-md-4">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div>
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <span class="badge bg-primary text-white p-2 rounded-2 shadow-sm">
                                <i class="ti ti-calendar-stats fs-3"></i>
                            </span>
                            <h3 class="mb-0 fw-bold text-dark">
                                Báo Cáo Hàng Ngày & Vận Hành EOD Hub
                            </h3>
                        </div>
                        <p class="text-secondary small mb-0 ms-1">
                            Phân hệ quản trị tập trung: Doanh thu, duyệt đơn hàng, thông báo Email/Zalo, tồn kho và kênh quảng cáo.
                        </p>
                    </div>

                    <div class="d-flex flex-wrap align-items-center gap-2">
                        <!-- Bộ Lọc Phạm Vi Thời Gian (Mục 15) -->
                        <div class="btn-group btn-group-sm p-1 bg-light-subtle rounded-2 border shadow-sm">
                            <button
                                type="button"
                                class="btn fw-semibold"
                                :class="selectedRange === 'day' ? 'btn-primary shadow-sm' : 'btn-light text-secondary'"
                                @click="changeRange('day')"
                            >
                                <i class="ti ti-calendar me-1"></i>Hôm Nay
                            </button>
                            <button
                                type="button"
                                class="btn fw-semibold"
                                :class="selectedRange === 'week' ? 'btn-primary shadow-sm' : 'btn-light text-secondary'"
                                @click="changeRange('week')"
                            >
                                <i class="ti ti-calendar-event me-1"></i>1 Tuần
                            </button>
                            <button
                                type="button"
                                class="btn fw-semibold"
                                :class="selectedRange === 'month' ? 'btn-primary shadow-sm' : 'btn-light text-secondary'"
                                @click="changeRange('month')"
                            >
                                <i class="ti ti-calendar-month me-1"></i>1 Tháng
                            </button>
                            <button
                                type="button"
                                class="btn fw-semibold"
                                :class="selectedRange === 'year' ? 'btn-primary shadow-sm' : 'btn-light text-secondary'"
                                @click="changeRange('year')"
                            >
                                <i class="ti ti-calendar-time me-1"></i>1 Năm
                            </button>
                        </div>

                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm shadow-sm"
                            @click="fetchData"
                            :disabled="loading"
                        >
                            <i class="ti ti-refresh me-1" :class="{ 'ti-spin': loading }"></i>Làm mới
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- 4 Top Stat Cards Chuẩn MER Style -->
        <div class="row g-3 mb-4">
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-primary border-4 p-3 bg-white rounded-3 shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Doanh Thu ({{ rangeLabel }})</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-primary">{{ formatCurrency(summary.total_revenue) }} ₫</h3>
                        <span class="badge bg-primary-subtle text-primary p-2 rounded-circle">
                            <i class="ti ti-cash fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-success border-4 p-3 bg-white rounded-3 shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Tổng Đơn Hàng</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-success">{{ summary.total_orders }} Đơn</h3>
                        <span class="badge bg-success-subtle text-success p-2 rounded-circle">
                            <i class="ti ti-shopping-cart fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-warning border-4 p-3 bg-white rounded-3 shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Chờ Duyệt & Xử Lý</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-warning">{{ summary.pending_orders + summary.processing_orders }} Đơn</h3>
                        <span class="badge bg-warning-subtle text-warning p-2 rounded-circle">
                            <i class="ti ti-clock-check fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-info border-4 p-3 bg-white rounded-3 shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Giá Trị TB / Đơn (AOV)</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h4 class="mb-0 fw-bold text-info">{{ formatCurrency(summary.aov) }} ₫</h4>
                        <span class="badge bg-info-subtle text-info p-2 rounded-circle">
                            <i class="ti ti-chart-arrows-vertical fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- BỐ CỤC CHÍNH PHÂN THEO TABS CONTENT -->
        <div class="card mb-4 border-0 shadow-sm rounded-3">
            <!-- Tabs Bar -->
            <div class="card-header bg-white border-bottom p-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <ul class="nav nav-pills card-header-pills m-0 flex-wrap gap-1">
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === 'overview' }"
                            @click="activeTab = 'overview'"
                        >
                            <i class="ti ti-chart-pie me-1"></i> 1. Tổng Quan & Phân Tích
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2 position-relative"
                            :class="{ active: activeTab === 'orders' }"
                            @click="activeTab = 'orders'"
                        >
                            <i class="ti ti-truck-delivery me-1"></i> 2. Đơn Hàng & Duyệt Tự Động
                            <span v-if="summary.pending_orders > 0" class="badge rounded-pill bg-danger ms-1">
                                {{ summary.pending_orders }}
                            </span>
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === 'products' }"
                            @click="activeTab = 'products'"
                        >
                            <i class="ti ti-packages me-1"></i> 3. Sản Phẩm & Tồn Kho
                            <span v-if="lowStockProducts.length > 0" class="badge rounded-pill bg-warning text-dark ms-1">
                                {{ lowStockProducts.length }}
                            </span>
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === 'notifications' }"
                            @click="activeTab = 'notifications'"
                        >
                            <i class="ti ti-mail-forward me-1"></i> 4. Thông Báo Email & Zalo
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === 'campaigns' }"
                            @click="activeTab = 'campaigns'"
                        >
                            <i class="ti ti-speakerphone me-1"></i> 5. Quảng Cáo & Kênh Tiếp Thị
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === 'settings' }"
                            @click="activeTab = 'settings'"
                        >
                            <i class="ti ti-settings me-1"></i> 6. Cài Đặt Tự Động Hóa
                        </button>
                    </li>
                </ul>

                <span class="small text-muted font-monospace d-none d-xl-inline">
                    Kỳ: <strong>{{ rangeLabel }}</strong>
                </span>
            </div>

            <!-- ============================================================= -->
            <!-- TAB 1: TỔNG QUAN & PHÂN TÍCH (ANALYTICS & CHARTS)             -->
            <!-- ============================================================= -->
            <div v-if="activeTab === 'overview'" class="card-body p-4 bg-light-subtle">
                <div class="row g-4">
                    <!-- Biểu Đồ Doanh Thu & Đơn Hàng Theo Thời Gian -->
                    <div class="col-12 col-xl-8">
                        <div class="card shadow-sm border-0 h-100 bg-white rounded-3">
                            <div class="card-header bg-white p-3 border-bottom d-flex align-items-center justify-content-between">
                                <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                    <i class="ti ti-chart-line text-primary fs-3"></i>
                                    <span>Biến Động Doanh Thu & Lượng Đơn ({{ rangeLabel }})</span>
                                </h5>
                                <span class="badge bg-light text-secondary border font-monospace">Thời gian thực</span>
                            </div>
                            <div class="card-body p-3">
                                <div v-if="chartData.length === 0" class="text-center py-5 text-muted">
                                    Chưa có giao dịch phát sinh trong khoảng thời gian này.
                                </div>
                                <div v-else class="table-responsive">
                                    <table class="table table-sm table-vcenter mb-0">
                                        <thead class="table-light text-secondary small">
                                            <tr>
                                                <th style="width: 140px;">Mốc Thời Gian</th>
                                                <th style="width: 110px;">Số Đơn Hàng</th>
                                                <th style="width: 160px;">Doanh Thu</th>
                                                <th>Tỷ Trọng Doanh Thu</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="point in chartData" :key="point.label" class="align-middle">
                                                <td class="fw-bold font-monospace">{{ point.label }}</td>
                                                <td>
                                                    <span class="badge bg-secondary-subtle text-secondary px-2">
                                                        {{ point.orders }} đơn
                                                    </span>
                                                </td>
                                                <td class="fw-bold text-primary">{{ formatCurrency(point.revenue) }} ₫</td>
                                                <td>
                                                    <div class="d-flex align-items-center gap-2">
                                                        <div class="progress flex-grow-1" style="height: 6px;">
                                                            <div
                                                                class="progress-bar bg-primary"
                                                                :style="{ width: `${summary.total_revenue > 0 ? (point.revenue / summary.total_revenue) * 100 : 0}%` }"
                                                            ></div>
                                                        </div>
                                                        <span class="small text-muted font-monospace" style="width: 45px; text-align: right;">
                                                            {{ summary.total_revenue > 0 ? Math.round((point.revenue / summary.total_revenue) * 100) : 0 }}%
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Tóm Tắt Tỷ Lệ Chuyển Đổi & Hiệu Suất Vận Hành -->
                    <div class="col-12 col-xl-4">
                        <div class="card shadow-sm border-0 mb-3 bg-white rounded-3">
                            <div class="card-header bg-white p-3 border-bottom">
                                <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                    <i class="ti ti-activity text-success fs-3"></i>
                                    <span>Tỷ Lệ Vận Hành Đơn Hàng</span>
                                </h5>
                            </div>
                            <div class="card-body p-3">
                                <div class="mb-3">
                                    <div class="d-flex justify-content-between small mb-1">
                                        <span class="text-secondary">Đã Giao Thành Công:</span>
                                        <strong class="text-success">{{ summary.completed_orders }} / {{ summary.total_orders }} đơn</strong>
                                    </div>
                                    <div class="progress" style="height: 6px;">
                                        <div
                                            class="progress-bar bg-success"
                                            :style="{ width: `${summary.total_orders > 0 ? (summary.completed_orders / summary.total_orders) * 100 : 0}%` }"
                                        ></div>
                                    </div>
                                </div>

                                <div class="mb-3">
                                    <div class="d-flex justify-content-between small mb-1">
                                        <span class="text-secondary">Đang Giao & Đóng Gói:</span>
                                        <strong class="text-primary">{{ summary.processing_orders + summary.delivering_orders }} đơn</strong>
                                    </div>
                                    <div class="progress" style="height: 6px;">
                                        <div
                                            class="progress-bar bg-primary"
                                            :style="{ width: `${summary.total_orders > 0 ? ((summary.processing_orders + summary.delivering_orders) / summary.total_orders) * 100 : 0}%` }"
                                        ></div>
                                    </div>
                                </div>

                                <div class="mb-3">
                                    <div class="d-flex justify-content-between small mb-1">
                                        <span class="text-secondary">Đơn Hủy / Thất Bại:</span>
                                        <strong class="text-danger">{{ summary.canceled_orders }} đơn</strong>
                                    </div>
                                    <div class="progress" style="height: 6px;">
                                        <div
                                            class="progress-bar bg-danger"
                                            :style="{ width: `${summary.total_orders > 0 ? (summary.canceled_orders / summary.total_orders) * 100 : 0}%` }"
                                        ></div>
                                    </div>
                                </div>

                                <div class="p-3 bg-light rounded-2 border mt-3">
                                    <div class="d-flex justify-content-between align-items-center">
                                        <span class="small text-muted">Khách hàng mới:</span>
                                        <span class="badge bg-primary-subtle text-primary fw-bold fs-6">+{{ summary.new_customers }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- ============================================================= -->
            <!-- TAB 2: ĐƠN HÀNG & DUYỆT TỰ ĐỘNG                               -->
            <!-- ============================================================= -->
            <div v-if="activeTab === 'orders'" class="card-body p-0">
                <!-- Bộ Lọc Nhanh Trạng Thái Đơn -->
                <div class="p-3 bg-light-subtle border-bottom d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div class="btn-group btn-group-sm">
                        <button
                            type="button"
                            class="btn"
                            :class="orderFilterStatus === 'all' ? 'btn-primary shadow-sm' : 'btn-outline-secondary'"
                            @click="orderFilterStatus = 'all'"
                        >
                            Tất Cả ({{ orders.length }})
                        </button>
                        <button
                            type="button"
                            class="btn"
                            :class="orderFilterStatus === 'pending' ? 'btn-warning shadow-sm' : 'btn-outline-secondary'"
                            @click="orderFilterStatus = 'pending'"
                        >
                            Chờ Duyệt ({{ summary.pending_orders }})
                        </button>
                        <button
                            type="button"
                            class="btn"
                            :class="orderFilterStatus === 'processing' ? 'btn-info shadow-sm' : 'btn-outline-secondary'"
                            @click="orderFilterStatus = 'processing'"
                        >
                            Đang Đóng Gói ({{ summary.processing_orders }})
                        </button>
                        <button
                            type="button"
                            class="btn"
                            :class="orderFilterStatus === 'delivering' ? 'btn-primary shadow-sm' : 'btn-outline-secondary'"
                            @click="orderFilterStatus = 'delivering'"
                        >
                            Đang Giao ({{ summary.delivering_orders }})
                        </button>
                        <button
                            type="button"
                            class="btn"
                            :class="orderFilterStatus === 'completed' ? 'btn-success shadow-sm' : 'btn-outline-secondary'"
                            @click="orderFilterStatus = 'completed'"
                        >
                            Đã Hoàn Thành ({{ summary.completed_orders }})
                        </button>
                    </div>

                    <span class="text-muted small">
                        Hiển thị <strong>{{ filteredOrdersList.length }}</strong> đơn hàng
                    </span>
                </div>

                <div class="table-responsive">
                    <table class="table table-vcenter table-hover table-striped mb-0">
                        <thead class="table-light text-secondary small text-uppercase">
                            <tr>
                                <th style="width: 170px;">Mã Đơn & Giờ</th>
                                <th style="min-width: 220px;">Khách Hàng & Liên Hệ</th>
                                <th style="width: 180px;">Sản Phẩm & Tổng Tiền</th>
                                <th class="text-center" style="width: 140px;">Trạng Thái</th>
                                <th class="text-end" style="min-width: 260px;">Hành Động Admin</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="filteredOrdersList.length === 0">
                                <td colspan="5" class="text-center py-5 text-muted">
                                    Không có đơn hàng nào phù hợp với bộ lọc.
                                </td>
                            </tr>
                            <tr v-for="o in filteredOrdersList" :key="o.id" class="align-middle">
                                <td>
                                    <div class="fw-bold text-primary font-monospace fs-6">{{ o.code }}</div>
                                    <div class="small text-muted">{{ o.created_at }}</div>
                                </td>
                                <td>
                                    <div class="fw-bold text-dark">{{ o.customer_name }}</div>
                                    <div class="small text-secondary font-monospace">{{ o.customer_phone }}</div>
                                    <div class="small text-muted text-truncate" style="max-width: 240px;">{{ o.customer_address }}</div>
                                </td>
                                <td>
                                    <div class="fw-bold text-danger fs-6">{{ formatCurrency(o.amount) }} ₫</div>
                                    <div class="small text-muted">{{ o.products.length }} sản phẩm</div>
                                </td>
                                <td class="text-center">
                                    <span
                                        class="badge rounded-pill px-2 py-1"
                                        :class="getStatusBadgeClass(o.status)"
                                    >
                                        {{ getStatusLabel(o.status) }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <div class="d-flex align-items-center justify-content-end gap-1 flex-wrap">
                                        <!-- Xem chi tiết modal -->
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-secondary"
                                            title="Xem chi tiết đơn hàng"
                                            @click="viewOrderDetail(o)"
                                        >
                                            <i class="ti ti-eye"></i>
                                        </button>

                                        <!-- Admin Duyệt Đơn Nhanh -->
                                        <button
                                            v-if="o.status === 'pending'"
                                            type="button"
                                            class="btn btn-sm btn-success text-white px-2 shadow-sm"
                                            title="Duyệt đơn sang Đang Đóng Gói"
                                            @click="approveOrderAction(o.id, 'processing')"
                                        >
                                            <i class="ti ti-check me-1"></i>Duyệt đơn
                                        </button>

                                        <!-- Cập nhật tự động đã giao thành công -->
                                        <button
                                            v-if="['processing', 'delivering'].includes(o.status)"
                                            type="button"
                                            class="btn btn-sm btn-primary px-2 shadow-sm"
                                            title="Cập nhật Đã Giao Thành Công"
                                            @click="approveOrderAction(o.id, 'completed')"
                                        >
                                            <i class="ti ti-circle-check me-1"></i>Đã giao
                                        </button>

                                        <!-- Gửi Email Khách Hàng -->
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-info"
                                            title="Gửi Email Thông Báo Khách Hàng"
                                            @click="sendEmailAction(o.id, 'success')"
                                        >
                                            <i class="ti ti-mail"></i>
                                        </button>

                                        <!-- Gửi Tin Nhắn Zalo ZNS -->
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-primary"
                                            style="background: #0068ff15; border-color: #0068ff; color: #0068ff;"
                                            title="Gửi Tin Nhắn Zalo ZNS Cho Khách Hàng"
                                            @click="sendZaloAction(o.id)"
                                        >
                                            <i class="ti ti-brand-zoom"></i> Zalo
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- ============================================================= -->
            <!-- TAB 3: SẢN PHẨM & TỒN KHO                                     -->
            <!-- ============================================================= -->
            <div v-if="activeTab === 'products'" class="card-body p-4 bg-light-subtle">
                <div class="row g-4">
                    <!-- Top Sản Phẩm Bán Chạy -->
                    <div class="col-12 col-xl-6">
                        <div class="card shadow-sm border-0 h-100 bg-white rounded-3">
                            <div class="card-header bg-white p-3 border-bottom d-flex align-items-center justify-content-between">
                                <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                    <i class="ti ti-flame text-danger fs-3"></i>
                                    <span>Top Sản Phẩm Bán Chạy Trong Kỳ</span>
                                </h5>
                                <span class="badge bg-danger-subtle text-danger">{{ topProducts.length }} SP</span>
                            </div>
                            <div class="card-body p-3">
                                <div v-if="topProducts.length === 0" class="text-center py-4 text-muted small">
                                    Chưa ghi nhận sản phẩm bán chạy trong kỳ này.
                                </div>
                                <div v-for="(tp, idx) in topProducts" :key="tp.product_id" class="p-3 border rounded-2 mb-2 bg-light-subtle d-flex align-items-center justify-content-between">
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="badge bg-danger text-white rounded-circle" style="width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center;">
                                            {{ idx + 1 }}
                                        </span>
                                        <div>
                                            <div class="fw-bold text-dark">{{ tp.product_name }}</div>
                                            <div class="small text-muted">Doanh thu mang lại: <strong class="text-primary">{{ formatCurrency(tp.total_amount) }} ₫</strong></div>
                                        </div>
                                    </div>
                                    <span class="badge bg-danger-subtle text-danger fw-bold fs-6">
                                        {{ tp.total_sold }} cái
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Cảnh Báo Sản Phẩm Sắp Hết Kho -->
                    <div class="col-12 col-xl-6">
                        <div class="card shadow-sm border-0 h-100 bg-white rounded-3">
                            <div class="card-header bg-white p-3 border-bottom d-flex align-items-center justify-content-between">
                                <h5 class="fw-bold text-warning mb-0 d-flex align-items-center gap-2">
                                    <i class="ti ti-alert-triangle fs-3"></i>
                                    <span>Cảnh Báo Tồn Kho Thấp (Cần Nhập)</span>
                                </h5>
                                <span class="badge bg-warning-subtle text-warning">{{ lowStockProducts.length }} SP</span>
                            </div>
                            <div class="card-body p-3">
                                <div v-if="lowStockProducts.length === 0" class="text-success text-center py-4 small">
                                    <i class="ti ti-circle-check fs-2 d-block mb-2"></i>
                                    Tồn kho ở trạng thái an toàn, không có sản phẩm nào chạm ngưỡng thiếu hàng.
                                </div>
                                <div v-for="lsp in lowStockProducts" :key="lsp.id" class="p-3 border rounded-2 mb-2 bg-warning-subtle d-flex align-items-center justify-content-between">
                                    <div>
                                        <div class="fw-bold text-dark">{{ lsp.name }}</div>
                                        <div class="small text-muted font-monospace">SKU: {{ lsp.sku || 'N/A' }} | Giá: {{ formatCurrency(lsp.price) }} ₫</div>
                                    </div>
                                    <span class="badge bg-danger text-white fw-bold fs-6">
                                        Còn: {{ lsp.quantity }} cái
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- ============================================================= -->
            <!-- TAB 4: THÔNG BÁO KHÁCH HÀNG (EMAIL & ZALO)                     -->
            <!-- ============================================================= -->
            <div v-if="activeTab === 'notifications'" class="card-body p-4 bg-light-subtle">
                <div class="row g-4">
                    <!-- Mẫu Thông Báo -->
                    <div class="col-12 col-xl-6">
                        <div class="card shadow-sm border-0 h-100 bg-white rounded-3">
                            <div class="card-header bg-white p-3 border-bottom">
                                <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                    <i class="ti ti-mail-fast text-info fs-3"></i>
                                    <span>Kênh Thông Báo Tự Động Cho Khách</span>
                                </h5>
                            </div>
                            <div class="card-body p-3">
                                <div class="mb-3 p-3 bg-light rounded-2 border">
                                    <div class="fw-bold text-primary mb-1 d-flex align-items-center gap-1">
                                        <i class="ti ti-mail-check fs-4"></i>1. Email Xác Nhận Đặt Hàng Thành Công
                                    </div>
                                    <div class="small text-muted mb-2">
                                        Gửi email đầy đủ chi tiết mã đơn, sản phẩm và phương thức thanh toán ngay khi khách đặt đơn.
                                    </div>
                                    <span class="badge bg-success-subtle text-success">Sẵn sàng hoạt động</span>
                                </div>

                                <div class="mb-3 p-3 bg-light rounded-2 border">
                                    <div class="fw-bold text-info mb-1 d-flex align-items-center gap-1">
                                        <i class="ti ti-truck fs-4"></i>2. Email Thông Báo Đơn Hàng Đã Giao
                                    </div>
                                    <div class="small text-muted mb-2">
                                        Gửi email chúc mừng và thông tin hỗ trợ bảo hành khi đơn hàng được đánh dấu hoàn thành.
                                    </div>
                                    <span class="badge bg-success-subtle text-success">Sẵn sàng hoạt động</span>
                                </div>

                                <div class="p-3 bg-light rounded-2 border border-primary-subtle">
                                    <div class="fw-bold text-primary mb-1 d-flex align-items-center gap-1">
                                        <i class="ti ti-brand-zoom fs-4"></i>3. Tin Nhắn Zalo ZNS Tự Động
                                    </div>
                                    <div class="small text-muted mb-2">
                                        Gửi tin nhắn Zalo ZNS theo số điện thoại khách hàng qua Zalo Official Account: <strong>{{ settings.zalo_oa_id }}</strong>
                                    </div>
                                    <span class="badge bg-primary-subtle text-primary">Tích hợp Zalo Cloud ZNS</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Lịch Sử Thông Báo Gần Đây -->
                    <div class="col-12 col-xl-6">
                        <div class="card shadow-sm border-0 h-100 bg-white rounded-3">
                            <div class="card-header bg-white p-3 border-bottom d-flex align-items-center justify-content-between">
                                <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                    <i class="ti ti-history text-secondary fs-3"></i>
                                    <span>Lịch Sử Gửi Email & Zalo Gần Đây</span>
                                </h5>
                                <span class="badge bg-light text-secondary border font-monospace">{{ notificationLogs.length }} lượt</span>
                            </div>
                            <div class="card-body p-3">
                                <div v-if="notificationLogs.length === 0" class="text-center py-4 text-muted small">
                                    Chưa có tin nhắn hoặc email nào được gửi trong phiên làm việc này.
                                </div>
                                <div v-for="log in notificationLogs" :key="log.id" class="p-2 border rounded-2 mb-2 bg-light-subtle d-flex align-items-center justify-content-between">
                                    <div>
                                        <div class="d-flex align-items-center gap-2">
                                            <span
                                                class="badge"
                                                :class="log.channel === 'email' ? 'bg-info-subtle text-info' : 'bg-primary-subtle text-primary'"
                                            >
                                                {{ log.channel === 'email' ? 'EMAIL' : 'ZALO' }}
                                            </span>
                                            <span class="fw-bold small text-dark">{{ log.recipient }}</span>
                                            <span class="badge bg-light text-secondary border font-monospace small">#{{ log.ref_code }}</span>
                                        </div>
                                        <div class="small text-muted text-truncate mt-1" style="max-width: 320px;">{{ log.content }}</div>
                                    </div>
                                    <div class="text-end small text-muted font-monospace">{{ log.time }}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- ============================================================= -->
            <!-- TAB 5: QUẢNG CÁO & KÊNH TIẾP THỊ                              -->
            <!-- ============================================================= -->
            <div v-if="activeTab === 'campaigns'" class="card-body p-4 bg-light-subtle">
                <div class="card shadow-sm border-0 bg-white rounded-3">
                    <div class="card-header bg-white p-3 border-bottom d-flex align-items-center justify-content-between">
                        <div>
                            <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                <i class="ti ti-speakerphone text-primary fs-3"></i>
                                <span>Quản Lý Chiến Dịch Quảng Cáo Phân Theo Danh Mục Kênh</span>
                            </h5>
                            <div class="text-muted small">Theo dõi chi phí, số click, chuyển đổi và doanh thu từng kênh tiếp thị</div>
                        </div>
                    </div>

                    <div class="table-responsive">
                        <table class="table table-vcenter table-hover mb-0">
                            <thead class="table-light text-secondary small text-uppercase">
                                <tr>
                                    <th>Danh Mục Kênh</th>
                                    <th>Tên Chiến Dịch Quảng Cáo</th>
                                    <th>Chi Phí (Ngân Sách)</th>
                                    <th class="text-center">Số Click</th>
                                    <th class="text-center">Đơn Chuyển Đổi</th>
                                    <th>Doanh Thu Đem Lại</th>
                                    <th class="text-center">Hiệu Suất (ROAS)</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="c in adCampaigns" :key="c.id" class="align-middle">
                                    <td>
                                        <span class="badge p-2 d-inline-flex align-items-center gap-1" :class="`bg-${c.category_color}-subtle text-${c.category_color}`">
                                            <i :class="c.category_icon" class="fs-4"></i>
                                            <span class="fw-bold">{{ c.category }}</span>
                                        </span>
                                    </td>
                                    <td class="fw-semibold text-dark">{{ c.name }}</td>
                                    <td class="fw-bold text-danger">{{ formatCurrency(c.spend) }} ₫</td>
                                    <td class="text-center"><span class="badge bg-light text-dark border font-monospace">{{ c.clicks }}</span></td>
                                    <td class="text-center"><span class="badge bg-success-subtle text-success fw-bold">{{ c.conversions }} đơn</span></td>
                                    <td class="fw-bold text-primary">{{ formatCurrency(c.revenue) }} ₫</td>
                                    <td class="text-center">
                                        <span class="badge bg-indigo-subtle text-indigo fw-bold fs-6">
                                            {{ (c.revenue / c.spend).toFixed(1) }}x
                                        </span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- ============================================================= -->
            <!-- TAB 6: CÀI ĐẶT & TỰ ĐỘNG HÓA                                  -->
            <!-- ============================================================= -->
            <div v-if="activeTab === 'settings'" class="card-body p-4 bg-light-subtle">
                <div class="col-12 col-md-8 mx-auto">
                    <div class="card shadow-sm border-0 bg-white rounded-3">
                        <div class="card-header bg-white p-3 border-bottom">
                            <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                <i class="ti ti-settings-cog text-primary fs-3"></i>
                                <span>Cài Đặt Chức Năng Vận Hành Tự Động</span>
                            </h5>
                        </div>
                        <div class="card-body p-4">
                            <form @submit.prevent="saveSettingsAction">
                                <div class="form-check form-switch mb-3 p-3 bg-light rounded-2 border">
                                    <input
                                        v-model="settings.auto_approve_orders"
                                        class="form-check-input ms-0 me-2"
                                        type="checkbox"
                                        id="autoApprove"
                                    />
                                    <label class="form-check-label small fw-bold" for="autoApprove">
                                        Tự Động Duyệt Đơn Hàng Mới (Chuyển ngay sang Đang Đóng Gói)
                                    </label>
                                </div>

                                <div class="form-check form-switch mb-3 p-3 bg-light rounded-2 border">
                                    <input
                                        v-model="settings.auto_send_order_email"
                                        class="form-check-input ms-0 me-2"
                                        type="checkbox"
                                        id="autoSendEmail"
                                    />
                                    <label class="form-check-label small fw-bold" for="autoSendEmail">
                                        Tự Động Gửi Email Cho Khách Hàng Khi Đặt Hàng Thành Công
                                    </label>
                                </div>

                                <div class="form-check form-switch mb-3 p-3 bg-light rounded-2 border">
                                    <input
                                        v-model="settings.auto_send_zalo_msg"
                                        class="form-check-input ms-0 me-2"
                                        type="checkbox"
                                        id="autoSendZalo"
                                    />
                                    <label class="form-check-label small fw-bold" for="autoSendZalo">
                                        Tự Động Gửi Tin Nhắn Zalo ZNS Khi Có Đơn Hàng Mới
                                    </label>
                                </div>

                                <div class="mb-3">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Zalo Official Account (OA ID)</label>
                                    <input
                                        v-model="settings.zalo_oa_id"
                                        type="text"
                                        class="form-control font-monospace"
                                        placeholder="MER-OA-2026..."
                                    />
                                </div>

                                <div class="mb-4">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Email Nhận Báo Cáo EOD Cuối Ngày</label>
                                    <input
                                        v-model="settings.admin_notification_email"
                                        type="email"
                                        class="form-control"
                                        placeholder="admin@mercms.shop"
                                    />
                                </div>

                                <div class="d-flex justify-content-end pt-3 border-top">
                                    <button type="submit" class="btn btn-primary px-4 fw-semibold shadow-sm" :disabled="savingSettings">
                                        <i v-if="savingSettings" class="ti ti-loader ti-spin me-1"></i>Lưu Cấu Hình
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- MODAL XEM CHI TIẾT ĐƠN HÀNG -->
        <div v-if="selectedOrderModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px);">
            <div class="modal-dialog modal-dialog-centered modal-lg">
                <div class="modal-content shadow-lg border-0 rounded-3">
                    <div class="modal-header border-bottom bg-light-subtle p-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-primary text-white p-2 rounded-2">
                                <i class="ti ti-receipt fs-4"></i>
                            </span>
                            <h5 class="modal-title fw-bold text-dark mb-0">
                                Chi Tiết Đơn Hàng #{{ selectedOrderModal.code }}
                            </h5>
                        </div>
                        <button type="button" class="btn-close" @click="selectedOrderModal = null"></button>
                    </div>
                    <div class="modal-body p-4">
                        <div class="row g-3 mb-4">
                            <div class="col-md-6">
                                <div class="p-3 bg-light rounded-2 border">
                                    <h6 class="fw-bold text-secondary text-uppercase small mb-2">Thông Tin Khách Hàng</h6>
                                    <div><strong>Tên:</strong> {{ selectedOrderModal.customer_name }}</div>
                                    <div><strong>Điện thoại:</strong> {{ selectedOrderModal.customer_phone }}</div>
                                    <div><strong>Email:</strong> {{ selectedOrderModal.customer_email || 'Không có' }}</div>
                                    <div><strong>Địa chỉ:</strong> {{ selectedOrderModal.customer_address }}</div>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="p-3 bg-light rounded-2 border">
                                    <h6 class="fw-bold text-secondary text-uppercase small mb-2">Thông Tin Đơn Hàng</h6>
                                    <div><strong>Mã đơn:</strong> <span class="font-monospace text-primary">{{ selectedOrderModal.code }}</span></div>
                                    <div><strong>Thời gian:</strong> {{ selectedOrderModal.created_at }}</div>
                                    <div><strong>Trạng thái:</strong> <span class="badge" :class="getStatusBadgeClass(selectedOrderModal.status)">{{ getStatusLabel(selectedOrderModal.status) }}</span></div>
                                    <div><strong>Tổng thanh toán:</strong> <span class="fw-bold text-danger">{{ formatCurrency(selectedOrderModal.amount) }} ₫</span></div>
                                </div>
                            </div>
                        </div>

                        <h6 class="fw-bold text-dark mb-2">Danh Sách Sản Phẩm ({{ selectedOrderModal.products.length }})</h6>
                        <div class="table-responsive border rounded-2 mb-3">
                            <table class="table table-sm table-vcenter mb-0">
                                <thead class="table-light text-secondary small">
                                    <tr>
                                        <th>Tên Sản Phẩm</th>
                                        <th class="text-center">Số Lượng</th>
                                        <th class="text-end">Đơn Giá</th>
                                        <th class="text-end">Thành Tiền</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="item in selectedOrderModal.products" :key="item.name">
                                        <td class="fw-semibold">{{ item.name }}</td>
                                        <td class="text-center font-monospace">{{ item.qty }}</td>
                                        <td class="text-end">{{ formatCurrency(item.price) }} ₫</td>
                                        <td class="text-end fw-bold text-primary">{{ formatCurrency(item.price * item.qty) }} ₫</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div class="d-flex justify-content-end gap-2 pt-2 border-top">
                            <button type="button" class="btn btn-secondary btn-sm" @click="selectedOrderModal = null">Đóng</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';

const props = defineProps<{
    meta?: Record<string, unknown>;
    data?: Record<string, unknown>;
}>();

const selectedRange = ref<'day' | 'week' | 'month' | 'year'>('day');
const activeTab = ref<'overview' | 'orders' | 'products' | 'notifications' | 'campaigns' | 'settings'>('overview');
const orderFilterStatus = ref('all');
const loading = ref(false);
const savingSettings = ref(false);
const selectedOrderModal = ref<any | null>(null);

const rangeLabel = ref('Hôm Nay');
const summary = reactive({
    total_revenue: 0,
    total_orders: 0,
    pending_orders: 0,
    processing_orders: 0,
    delivering_orders: 0,
    completed_orders: 0,
    canceled_orders: 0,
    aov: 0,
    new_customers: 0,
});

const chartData = ref<Array<{ label: string; revenue: number; orders: number }>>([]);
const orders = ref<any[]>([]);
const topProducts = ref<any[]>([]);
const lowStockProducts = ref<any[]>([]);
const adCampaigns = ref<any[]>([]);
const notificationLogs = ref<any[]>([]);

const settings = reactive({
    auto_approve_orders: false,
    auto_send_order_email: true,
    auto_send_zalo_msg: true,
    zalo_oa_id: 'MER-OA-2026',
    admin_notification_email: 'admin@mercms.shop',
});

const filteredOrdersList = computed(() => {
    if (orderFilterStatus.value === 'all') return orders.value;
    return orders.value.filter((o) => o.status === orderFilterStatus.value);
});

function formatCurrency(val?: number) {
    return new Intl.NumberFormat('vi-VN').format(val || 0);
}

function getStatusLabel(status: string): string {
    switch (status) {
        case 'pending': return 'Chờ duyệt';
        case 'processing': return 'Đang đóng gói';
        case 'delivering': return 'Đang giao hàng';
        case 'completed': return 'Đã giao thành công';
        case 'canceled': return 'Đã hủy';
        default: return status;
    }
}

function getStatusBadgeClass(status: string): string {
    switch (status) {
        case 'pending': return 'bg-warning-subtle text-warning';
        case 'processing': return 'bg-info-subtle text-info';
        case 'delivering': return 'bg-primary-subtle text-primary';
        case 'completed': return 'bg-success-subtle text-success';
        case 'canceled': return 'bg-danger-subtle text-danger';
        default: return 'bg-secondary-subtle text-secondary';
    }
}

async function fetchData() {
    loading.value = true;
    try {
        const res = await fetch(`/admin/mer/daily-report/data?range=${selectedRange.value}`, {
            headers: { Accept: 'application/json' },
        });
        const json = await res.json();
        if (!json.error && json.data) {
            rangeLabel.value = json.data.range_label || 'Hôm Nay';
            Object.assign(summary, json.data.summary || {});
            chartData.value = json.data.chart || [];
            orders.value = json.data.orders || [];
            topProducts.value = json.data.top_products || [];
            lowStockProducts.value = json.data.low_stock || [];
            adCampaigns.value = json.data.ad_campaigns || [];
            notificationLogs.value = json.data.notification_logs || [];
            Object.assign(settings, json.data.settings || {});
        }
    } catch (e) {
        console.error('Lỗi tải báo cáo:', e);
    } finally {
        loading.value = false;
    }
}

function changeRange(range: 'day' | 'week' | 'month' | 'year') {
    selectedRange.value = range;
    fetchData();
}

function viewOrderDetail(order: any) {
    selectedOrderModal.value = order;
}

async function approveOrderAction(orderId: number, status: string) {
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/mer/daily-report/approve-order', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify({ order_id: orderId, status }),
        });
        const json = await res.json();
        if (!json.error) {
            alert(json.message);
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi duyệt đơn!');
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    }
}

async function sendEmailAction(orderId: number, type: string) {
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/mer/daily-report/send-customer-email', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify({ order_id: orderId, type }),
        });
        const json = await res.json();
        alert(json.message);
        if (!json.error) {
            await fetchData();
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    }
}

async function sendZaloAction(orderId: number) {
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/mer/daily-report/send-zalo-message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify({ order_id: orderId }),
        });
        const json = await res.json();
        alert(json.message);
        if (!json.error) {
            await fetchData();
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    }
}

async function saveSettingsAction() {
    savingSettings.value = true;
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/mer/daily-report/save-settings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify(settings),
        });
        const json = await res.json();
        alert(json.message);
    } catch (e) {
        alert('Lỗi: ' + String(e));
    } finally {
        savingSettings.value = false;
    }
}

onMounted(() => {
    fetchData();
});
</script>
