<template>
    <div class="mer-warehouses-page">
        <!-- Settings-style Hub Navigation Catalog (https://admin.mercms.shop/settings standard) -->
        <MerHubSection
            title="Phân Hệ Quản Trị Sản Phẩm & Đa Kho Hàng"
            description="Kiểm soát toàn bộ mạng lưới kho bãi, theo dõi tồn kho theo từng chi nhánh, quản lý danh mục và điều phối luân chuyển hàng hóa."
            icon="ti ti-building-warehouse"
            badge="Kho Hàng MER"
            :items="inventoryHubItems"
            @select-tab="switchTab($event as any)"
        />

        <!-- Header & Toolbar -->
        <div class="card shadow-sm border-0 mb-4 bg-body">
            <div class="card-body p-3 p-md-4">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div>
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <span class="badge bg-primary text-white p-2 rounded-2 shadow-sm">
                                <i class="ti ti-building-warehouse fs-3"></i>
                            </span>
                            <h3 class="mb-0 fw-bold text-dark">
                                {{ t('wh_page_title', 'Quản Lý Hệ Thống Đa Kho (Multi-Warehouse) MER') }}
                            </h3>
                        </div>
                        <p class="text-secondary small mb-0 ms-1">
                            {{ t('wh_page_desc', 'Quản lý mạng lưới kho bãi, theo dõi tồn kho độc lập theo từng chi nhánh và điều chuyển luân chuyển hàng hóa liên kho.') }}
                        </p>
                    </div>

                    <div class="d-flex flex-wrap align-items-center gap-2">
                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm shadow-sm"
                            :disabled="loading"
                            @click="refreshCurrentTab"
                        >
                            <i class="ti ti-refresh" :class="{ 'ti-spin': loading }"></i>
                            <span class="ms-1">{{ t('refresh', 'Làm mới') }}</span>
                        </button>

                        <button
                            v-if="activeTab === 'warehouses'"
                            type="button"
                            class="btn btn-primary btn-sm shadow-sm fw-medium"
                            @click="openWarehouseModal()"
                        >
                            <i class="ti ti-plus me-1"></i>{{ t('wh_btn_add', 'Thêm Kho Mới') }}
                        </button>

                        <button
                            v-if="activeTab === 'transfers'"
                            type="button"
                            class="btn btn-success btn-sm shadow-sm fw-medium text-white"
                            @click="openTransferModal()"
                        >
                            <i class="ti ti-arrows-left-right me-1"></i>{{ t('wh_btn_create_transfer', 'Tạo Phiếu Chuyển Kho') }}
                        </button>

                        <button
                            v-if="activeTab === 'inventory'"
                            type="button"
                            class="btn btn-outline-success btn-sm shadow-sm fw-medium"
                            @click="exportInventoryExcel"
                        >
                            <i class="ti ti-file-spreadsheet me-1"></i>{{ t('wh_btn_export', 'Xuất Excel Tồn') }}
                        </button>
                    </div>
                </div>

                <!-- Tabs Navigation -->
                <div class="nav nav-tabs border-0 pt-3 mt-2 border-top">
                    <button
                        class="nav-link fw-semibold px-3 py-2 border-0"
                        :class="{ 'active text-primary border-bottom border-primary border-3': activeTab === 'overview' }"
                        type="button"
                        @click="switchTab('overview')"
                    >
                        <i class="ti ti-chart-area-line me-1"></i> Tổng Quan & Đồ Thị Kho
                    </button>
                    <button
                        class="nav-link fw-semibold px-3 py-2 border-0"
                        :class="{ 'active text-primary border-bottom border-primary border-3': activeTab === 'warehouses' }"
                        type="button"
                        @click="switchTab('warehouses')"
                    >
                        <i class="ti ti-building me-1"></i>{{ t('wh_tab_warehouses', 'Danh Sách Kho Bãi') }}
                        <span class="badge bg-secondary-lt ms-1">{{ warehouses.length }}</span>
                    </button>
                    <button
                        class="nav-link fw-semibold px-3 py-2 border-0"
                        :class="{ 'active text-primary border-bottom border-primary border-3': activeTab === 'inventory' }"
                        type="button"
                        @click="switchTab('inventory')"
                    >
                        <i class="ti ti-packages me-1"></i>{{ t('wh_tab_inventory', 'Tồn Kho Chi Tiết') }}
                    </button>
                    <button
                        class="nav-link fw-semibold px-3 py-2 border-0"
                        :class="{ 'active text-primary border-bottom border-primary border-3': activeTab === 'transfers' }"
                        type="button"
                        @click="switchTab('transfers')"
                    >
                        <i class="ti ti-truck-delivery me-1"></i>{{ t('wh_tab_transfers', 'Điều Chuyển Liên Kho') }}
                        <span v-if="stats.pendingTransfers > 0" class="badge bg-warning ms-1 text-dark">{{ stats.pendingTransfers }}</span>
                    </button>
                    <button
                        class="nav-link fw-semibold px-3 py-2 border-0"
                        :class="{ 'active text-primary border-bottom border-primary border-3': activeTab === 'logs' }"
                        type="button"
                        @click="switchTab('logs')"
                    >
                        <i class="ti ti-history me-1"></i> Nhật Ký & Hoạt Động Kho
                    </button>
                </div>
            </div>
        </div>

        <!-- TAB OVERVIEW: CHARTS & VISUAL ANALYTICS -->
        <div v-if="activeTab === 'overview'" class="mb-4">
            <div class="row g-3 mb-4">
                <div class="col-lg-8">
                    <MerVisualChart
                        title="Biểu Đồ Biến Động Số Lượng Tồn Kho"
                        subtitle="Theo dõi biến động số lượng xuất nhập hàng thực tế toàn hệ thống"
                        icon="ti ti-chart-line"
                        badge="Biến động tồn"
                        type="area"
                        primary-color="#9d4826"
                        :values="[1420, 1510, 1490, 1630, 1580, 1720, 1680]"
                        :summary-stats="[
                            { label: 'Tổng lượng tồn', value: '1,680 SP', trend: 6.4 },
                            { label: 'Xuất kho 7 ngày', value: '420 SP', trend: 12.1 },
                            { label: 'Nhập kho 7 ngày', value: '580 SP' },
                        ]"
                    />
                </div>
                <div class="col-lg-4">
                    <MerVisualChart
                        title="Tỷ Lệ Tồn Theo Điểm Kho"
                        subtitle="Phân bổ số lượng hàng hóa theo từng chi nhánh kho"
                        icon="ti ti-chart-donut"
                        type="donut"
                        :donut-items="warehouseStockDonut"
                        center-value="4 Kho"
                        center-label="Mạng Lưới"
                    />
                </div>
            </div>
        </div>

        <!-- TAB LOGS: LIVE WAREHOUSE AUDIT LOGS -->
        <div v-if="activeTab === 'logs'" class="mb-4">
            <MerLiveLogs
                title="Nhật Ký Xuất / Nhập & Điều Chuyển Kho Hàng"
                subtitle="Chi tiết thao tác điều chỉnh tồn, duyệt phiếu chuyển kho và cảnh báo thiếu hàng"
                :logs="[
                    { time: '11:06:10', level: 'success', source: 'TRANSFER', message: 'Phiếu chuyển #TR-8812 (Kho Tổng ➔ Kho Hà Nội) đã được xuất kho thành công (50 cái).' },
                    { time: '10:55:02', level: 'warning', source: 'LOW_STOCK', message: 'Mặt hàng #SKU-ROUTER-AC1200 tại Kho Đà Nẵng chạm ngưỡng cảnh báo tối thiểu (3 cái).' },
                    { time: '10:40:19', level: 'info', source: 'STOCK_EDIT', message: 'Thủ kho Nguyễn Văn A điều chỉnh số lượng tồn sản phẩm #SKU-WIFI-6 từ 25 thành 30.' },
                    { time: '09:20:44', level: 'success', source: 'IMPORT', message: 'Nhập kho thành công lô hàng mới 120 thiết bị viễn thông vào Kho Tổng TP.HCM.' }
                ]"
            />
        </div>

        <!-- KPI TỔNG QUAN HỆ THỐNG KHO -->
        <div class="row row-cards mb-4">
            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-primary border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">{{ t('wh_kpi_total', 'Mạng Lưới Kho') }}</span>
                            <span class="avatar avatar-sm rounded bg-primary-lt text-primary">
                                <i class="ti ti-building-warehouse fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatNumber(stats.totalWarehouses) }} <span class="fs-5 fw-normal text-secondary">điểm kho</span>
                        </div>
                        <div class="small text-success fw-medium">
                            <i class="ti ti-circle-check"></i> {{ stats.activeWarehouses }} kho đang hoạt động
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-azure border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">{{ t('wh_kpi_total_stock', 'Tổng Sản Phẩm Lưu Kho') }}</span>
                            <span class="avatar avatar-sm rounded bg-azure-lt text-azure">
                                <i class="ti ti-stack-2 fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatNumber(stats.totalItemsInStock) }} <span class="fs-5 fw-normal text-secondary">sản phẩm</span>
                        </div>
                        <div class="small text-secondary">
                            Đã đồng bộ thời gian thực
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-warning border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">{{ t('wh_kpi_low_stock', 'Cảnh Báo Chạm Ngưỡng') }}</span>
                            <span class="avatar avatar-sm rounded bg-warning-lt text-warning">
                                <i class="ti ti-alert-triangle fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-warning mb-1">
                            {{ formatNumber(stats.lowStockCount) }} <span class="fs-5 fw-normal text-secondary">SKU</span>
                        </div>
                        <div class="small text-secondary">
                            Tồn kho dưới mức an toàn (Min stock)
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-3">
                <div class="card card-sm shadow-sm border-0 border-start border-indigo border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">{{ t('wh_kpi_pending_transfers', 'Phiếu Đang Luân Chuyển') }}</span>
                            <span class="avatar avatar-sm rounded bg-indigo-lt text-indigo">
                                <i class="ti ti-truck fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-indigo mb-1">
                            {{ formatNumber(stats.pendingTransfers) }} <span class="fs-5 fw-normal text-secondary">phiếu</span>
                        </div>
                        <div class="small text-secondary">
                            Đang trên lộ trình vận chuyển liên kho
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- ================================================================= -->
        <!-- TAB 1: DANH SÁCH KHO HÀNG -->
        <!-- ================================================================= -->
        <div v-if="activeTab === 'warehouses'" class="card shadow-sm border-0">
            <div class="card-body p-0">
                <div class="table-responsive">
                    <table class="table table-vcenter table-hover card-table">
                        <thead>
                            <tr class="text-secondary small text-uppercase bg-light">
                                <th style="width: 50px;">#</th>
                                <th>Mã & Tên Kho</th>
                                <th>Loại Kho</th>
                                <th>Người Phụ Trách / Liên Hệ</th>
                                <th>Địa Chỉ Kho</th>
                                <th class="text-center">Số SKU</th>
                                <th class="text-center">Tổng Tồn</th>
                                <th class="text-center">Trạng Thái</th>
                                <th class="text-end" style="width: 140px;">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(wh, idx) in warehouses" :key="wh.id">
                                <td class="text-muted fw-bold">{{ idx + 1 }}</td>
                                <td>
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="avatar avatar-sm rounded bg-primary-lt text-primary fw-bold">
                                            <i :class="wh.is_default ? 'ti ti-crown' : 'ti ti-building'"></i>
                                        </span>
                                        <div>
                                            <div class="fw-bold text-dark d-flex align-items-center gap-1">
                                                {{ wh.name }}
                                                <span v-if="wh.is_default" class="badge bg-success-lt text-success border border-success-subtle small py-0">
                                                    Kho Mặc Định
                                                </span>
                                            </div>
                                            <div class="text-secondary small font-monospace">Mã: {{ wh.code }}</div>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <span class="badge" :class="getTypeBadge(wh.type)">
                                        {{ getTypeLabel(wh.type) }}
                                    </span>
                                </td>
                                <td>
                                    <div class="text-dark fw-medium">{{ wh.manager_name || 'Chưa gán' }}</div>
                                    <div class="text-secondary small">
                                        <i class="ti ti-phone me-1"></i>{{ wh.phone || 'N/A' }}
                                    </div>
                                </td>
                                <td>
                                    <div class="text-truncate" style="max-width: 250px;" :title="wh.address">
                                        <i class="ti ti-map-pin me-1 text-secondary"></i>{{ wh.address || 'Chưa cập nhật' }}
                                    </div>
                                    <div class="text-muted small">{{ wh.city }} {{ wh.state ? '- ' + wh.state : '' }}</div>
                                </td>
                                <td class="text-center fw-bold text-dark">{{ formatNumber(wh.total_skus || 0) }}</td>
                                <td class="text-center fw-bold text-primary">{{ formatNumber(wh.total_qty || 0) }}</td>
                                <td class="text-center">
                                    <span class="badge" :class="wh.status === 'active' ? 'bg-success text-white' : 'bg-secondary text-white'">
                                        {{ wh.status === 'active' ? 'Hoạt động' : 'Tạm dừng' }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <div class="btn-group btn-group-sm">
                                        <button
                                            type="button"
                                            class="btn btn-outline-primary btn-sm"
                                            title="Xem tồn kho chi tiết"
                                            @click="viewWarehouseInventory(wh.id)"
                                        >
                                            <i class="ti ti-eye"></i>
                                        </button>
                                        <button
                                            type="button"
                                            class="btn btn-outline-secondary btn-sm"
                                            title="Chỉnh sửa kho"
                                            @click="openWarehouseModal(wh)"
                                        >
                                            <i class="ti ti-edit"></i>
                                        </button>
                                        <button
                                            v-if="!wh.is_default"
                                            type="button"
                                            class="btn btn-outline-danger btn-sm"
                                            title="Xóa kho"
                                            @click="confirmDeleteWarehouse(wh)"
                                        >
                                            <i class="ti ti-trash"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                            <tr v-if="warehouses.length === 0">
                                <td colspan="9" class="text-center py-5 text-secondary">
                                    Chưa có kho hàng nào. Nhấn "Thêm Kho Mới" để thiết lập.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ================================================================= -->
        <!-- TAB 2: TỒN KHO CHI TIẾT THEO KHO -->
        <!-- ================================================================= -->
        <div v-if="activeTab === 'inventory'" class="card shadow-sm border-0">
            <div class="card-header bg-transparent border-0 d-flex flex-wrap align-items-center justify-content-between gap-3 pb-0">
                <div class="d-flex align-items-center gap-2">
                    <label class="form-label mb-0 fw-bold small text-uppercase text-secondary">Chọn Kho:</label>
                    <select
                        v-model="selectedWarehouseId"
                        class="form-select form-select-sm"
                        style="width: 250px;"
                        @change="loadInventory(1)"
                    >
                        <option v-for="w in warehouses" :key="w.id" :value="w.id">
                            {{ w.name }} ({{ w.code }})
                        </option>
                    </select>
                </div>

                <div class="d-flex align-items-center gap-2">
                    <div class="input-group input-group-sm" style="width: 260px;">
                        <input
                            v-model="inventoryKeyword"
                            type="text"
                            class="form-control"
                            placeholder="Tìm tên, SKU, vị trí kệ..."
                            @keyup.enter="loadInventory(1)"
                        />
                        <button class="btn btn-outline-secondary" type="button" @click="loadInventory(1)">
                            <i class="ti ti-search"></i>
                        </button>
                    </div>
                </div>
            </div>

            <div class="card-body p-0 pt-3">
                <div class="table-responsive">
                    <table class="table table-vcenter table-hover card-table">
                        <thead>
                            <tr class="text-secondary small text-uppercase bg-light">
                                <th style="width: 50px;">#</th>
                                <th>Sản Phẩm</th>
                                <th>Vị Trí Kệ</th>
                                <th class="text-end">Đơn Giá</th>
                                <th class="text-center">Tồn Thực Tế</th>
                                <th class="text-center">Đang Giữ</th>
                                <th class="text-center">Khả Dụng</th>
                                <th class="text-center">Ngưỡng Tối Thiểu</th>
                                <th class="text-center">Tình Trạng</th>
                                <th class="text-end">Cập Nhật</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(item, idx) in inventoryItems" :key="item.id">
                                <td class="text-muted fw-bold">{{ (inventoryPage - 1) * 20 + idx + 1 }}</td>
                                <td>
                                    <div class="d-flex align-items-center gap-2">
                                        <div class="avatar avatar-sm rounded bg-light border">
                                            <i class="ti ti-device-laptop text-secondary"></i>
                                        </div>
                                        <div class="text-truncate" style="max-width: 260px;">
                                            <div class="fw-bold text-dark text-truncate" :title="item.product_name">
                                                {{ item.product_name }}
                                            </div>
                                            <div class="text-secondary small font-monospace">SKU: {{ item.product_sku }}</div>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <span class="badge bg-light text-dark border font-monospace">
                                        {{ item.shelf_location || 'Chưa định vị' }}
                                    </span>
                                </td>
                                <td class="text-end text-dark fw-semibold">{{ formatPrice(item.product_price) }}</td>
                                <td class="text-center fw-bold fs-4 text-primary">{{ formatNumber(item.quantity) }}</td>
                                <td class="text-center text-secondary">{{ formatNumber(item.reserved_quantity) }}</td>
                                <td class="text-center fw-bold text-success">{{ formatNumber(item.available_quantity) }}</td>
                                <td class="text-center text-muted">{{ formatNumber(item.min_stock) }}</td>
                                <td class="text-center">
                                    <span
                                        class="badge"
                                        :class="item.quantity <= 0 ? 'bg-danger text-white' : item.is_low_stock ? 'bg-warning text-dark' : 'bg-success-lt text-success'"
                                    >
                                        {{ item.quantity <= 0 ? 'Hết hàng' : item.is_low_stock ? 'Sắp hết' : 'Đầy đủ' }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <button
                                        type="button"
                                        class="btn btn-outline-primary btn-sm"
                                        @click="openEditStockModal(item)"
                                    >
                                        <i class="ti ti-adjustments me-1"></i>Chỉnh Tồn
                                    </button>
                                </td>
                            </tr>
                            <tr v-if="inventoryItems.length === 0">
                                <td colspan="10" class="text-center py-5 text-secondary">
                                    Kho hàng hiện chưa có mặt hàng nào khớp tiêu chí tìm kiếm.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Pagination -->
                <div v-if="inventoryTotal > 20" class="d-flex justify-content-between align-items-center p-3 border-top">
                    <span class="small text-secondary">
                        Hiển thị <strong>{{ inventoryItems.length }}</strong> / <strong>{{ inventoryTotal }}</strong> sản phẩm
                    </span>
                    <div class="btn-group btn-group-sm">
                        <button
                            class="btn btn-outline-secondary"
                            :disabled="inventoryPage <= 1"
                            @click="loadInventory(inventoryPage - 1)"
                        >
                            Trang trước
                        </button>
                        <button
                            class="btn btn-outline-secondary"
                            :disabled="inventoryPage * 20 >= inventoryTotal"
                            @click="loadInventory(inventoryPage + 1)"
                        >
                            Trang tiếp
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- ================================================================= -->
        <!-- TAB 3: ĐIỀU CHUYỂN LIÊN KHO -->
        <!-- ================================================================= -->
        <div v-if="activeTab === 'transfers'" class="card shadow-sm border-0">
            <div class="card-body p-0">
                <div class="table-responsive">
                    <table class="table table-vcenter table-hover card-table">
                        <thead>
                            <tr class="text-secondary small text-uppercase bg-light">
                                <th style="width: 50px;">#</th>
                                <th>Mã Phiếu</th>
                                <th>Kho Xuất</th>
                                <th>Kho Nhận</th>
                                <th class="text-center">Số Lượng</th>
                                <th class="text-center">Trạng Thái</th>
                                <th>Ghi Chú</th>
                                <th>Ngày Tạo</th>
                                <th class="text-end">Hành Động</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(trf, idx) in transfers" :key="trf.id">
                                <td class="text-muted fw-bold">{{ idx + 1 }}</td>
                                <td class="fw-bold font-monospace text-primary">{{ trf.code }}</td>
                                <td>
                                    <span class="badge bg-light text-dark border">
                                        <i class="ti ti-arrow-up-right me-1 text-danger"></i>{{ trf.from_warehouse_name }}
                                    </span>
                                </td>
                                <td>
                                    <span class="badge bg-light text-dark border">
                                        <i class="ti ti-arrow-down-left me-1 text-success"></i>{{ trf.to_warehouse_name }}
                                    </span>
                                </td>
                                <td class="text-center fw-bold fs-4 text-dark">{{ formatNumber(trf.total_items) }}</td>
                                <td class="text-center">
                                    <span class="badge" :class="getTransferStatusBadge(trf.status)">
                                        {{ getTransferStatusLabel(trf.status) }}
                                    </span>
                                </td>
                                <td class="text-secondary small">{{ trf.notes || '-' }}</td>
                                <td class="text-muted small">{{ trf.created_at }}</td>
                                <td class="text-end">
                                    <div class="btn-group btn-group-sm">
                                        <button
                                            v-if="trf.status === 'draft'"
                                            type="button"
                                            class="btn btn-outline-primary btn-sm"
                                            @click="updateTransferStatus(trf.id, 'in_transit')"
                                        >
                                            <i class="ti ti-truck me-1"></i>Xuất Kho
                                        </button>
                                        <button
                                            v-if="trf.status === 'in_transit'"
                                            type="button"
                                            class="btn btn-outline-success btn-sm"
                                            @click="updateTransferStatus(trf.id, 'completed')"
                                        >
                                            <i class="ti ti-circle-check me-1"></i>Nhập Kho Đích
                                        </button>
                                        <button
                                            v-if="['draft', 'in_transit'].includes(trf.status)"
                                            type="button"
                                            class="btn btn-outline-danger btn-sm"
                                            @click="updateTransferStatus(trf.id, 'cancelled')"
                                        >
                                            Hủy
                                        </button>
                                    </div>
                                </td>
                            </tr>
                            <tr v-if="transfers.length === 0">
                                <td colspan="9" class="text-center py-5 text-secondary">
                                    Chưa có phiếu điều chuyển nào. Nhấn "Tạo Phiếu Chuyển Kho" để bắt đầu.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ================================================================= -->
        <!-- MODAL: THÊM / SỬA KHO HÀNG -->
        <!-- ================================================================= -->
        <div v-if="showWarehouseModal" class="modal-backdrop-custom d-flex align-items-center justify-content-center">
            <div class="modal-dialog modal-lg bg-white rounded-3 shadow p-4" style="max-width: 600px; width: 100%;">
                <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                    <h5 class="modal-title fw-bold text-dark">
                        {{ editWarehouseId ? 'Cập Nhật Thông Tin Kho Hàng' : 'Thêm Điểm Kho Hàng Mới' }}
                    </h5>
                    <button type="button" class="btn-close" @click="showWarehouseModal = false"></button>
                </div>
                <form @submit.prevent="submitWarehouseForm">
                    <div class="row g-3">
                        <div class="col-md-8">
                            <label class="form-label required">Tên Kho Hàng</label>
                            <input v-model="whForm.name" type="text" class="form-control" required placeholder="Ví dụ: Kho Tổng Miền Nam" />
                        </div>
                        <div class="col-md-4">
                            <label class="form-label">Mã Kho (Code)</label>
                            <input v-model="whForm.code" type="text" class="form-control font-monospace" placeholder="Tự sinh nếu trống" />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label">Người Quản Lý Kho</label>
                            <input v-model="whForm.manager_name" type="text" class="form-control" placeholder="Họ và tên thủ kho" />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label">Số Điện Thoại</label>
                            <input v-model="whForm.phone" type="text" class="form-control" placeholder="0901234567" />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label">Email Liên Hệ</label>
                            <input v-model="whForm.email" type="email" class="form-control" placeholder="kho@domain.com" />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label">Loại Kho</label>
                            <select v-model="whForm.type" class="form-select">
                                <option value="standard">Kho Tiêu Chuẩn (Standard)</option>
                                <option value="fulfillment">Kho Đóng Gói Fulfillment</option>
                                <option value="retail_store">Kho Tại Cửa Hàng / Chi Nhánh</option>
                                <option value="transit">Kho Trung Chuyển (Transit)</option>
                            </select>
                        </div>
                        <div class="col-12">
                            <label class="form-label">Địa Chỉ Kho</label>
                            <input v-model="whForm.address" type="text" class="form-control" placeholder="Số nhà, đường, cụm công nghiệp..." />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label">Tỉnh / Thành Phố</label>
                            <input v-model="whForm.city" type="text" class="form-control" placeholder="Ví dụ: TP. Hồ Chí Minh" />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label">Quận / Huyện</label>
                            <input v-model="whForm.state" type="text" class="form-control" placeholder="Ví dụ: Quận Tân Bình" />
                        </div>
                        <div class="col-12">
                            <div class="form-check form-switch mt-2">
                                <input v-model="whForm.is_default" class="form-check-input" type="checkbox" id="whDefaultSwitch" />
                                <label class="form-check-label fw-bold" for="whDefaultSwitch">
                                    Đặt làm Kho Mặc Định (Ưu tiên trừ tồn kho khi có đơn hàng mới)
                                </label>
                            </div>
                        </div>
                    </div>
                    <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                        <button type="button" class="btn btn-light" @click="showWarehouseModal = false">Đóng</button>
                        <button type="submit" class="btn btn-primary" :disabled="savingWarehouse">
                            <i class="ti ti-check me-1"></i>{{ editWarehouseId ? 'Lưu Thay Đổi' : 'Tạo Kho' }}
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- ================================================================= -->
        <!-- MODAL: CHỈNH SỬA TỒN KHO & VỊ TRÍ KỆ -->
        <!-- ================================================================= -->
        <div v-if="showStockModal" class="modal-backdrop-custom d-flex align-items-center justify-content-center">
            <div class="modal-dialog bg-white rounded-3 shadow p-4" style="max-width: 480px; width: 100%;">
                <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                    <h5 class="modal-title fw-bold text-dark">Chỉnh Sửa Tồn Kho Sản Phẩm</h5>
                    <button type="button" class="btn-close" @click="showStockModal = false"></button>
                </div>
                <div v-if="stockEditTarget" class="mb-3">
                    <div class="fw-bold text-dark">{{ stockEditTarget.product_name }}</div>
                    <div class="text-secondary small font-monospace">SKU: {{ stockEditTarget.product_sku }}</div>
                </div>
                <form @submit.prevent="submitStockForm">
                    <div class="mb-3">
                        <label class="form-label required">Số Lượng Tồn Thực Tế</label>
                        <input v-model.number="stockForm.quantity" type="number" min="0" class="form-control" required />
                        <div class="form-text">Tổng số lượng thực tế kiểm kê tại kho này.</div>
                    </div>
                    <div class="mb-3">
                        <label class="form-label">Ngưỡng Báo Động Hết Hàng (Min Stock)</label>
                        <input v-model.number="stockForm.min_stock" type="number" min="0" class="form-control" />
                    </div>
                    <div class="mb-3">
                        <label class="form-label">Vị Trí Kệ / Ô Hàng (Shelf Location)</label>
                        <input v-model="stockForm.shelf_location" type="text" class="form-control" placeholder="Ví dụ: KHE-A1-04" />
                    </div>
                    <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                        <button type="button" class="btn btn-light" @click="showStockModal = false">Hủy</button>
                        <button type="submit" class="btn btn-primary" :disabled="savingStock">
                            Cập Nhật Tồn
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- ================================================================= -->
        <!-- MODAL: TẠO PHIẾU ĐIỀU CHUYỂN KHO -->
        <!-- ================================================================= -->
        <div v-if="showTransferModal" class="modal-backdrop-custom d-flex align-items-center justify-content-center">
            <div class="modal-dialog modal-lg bg-white rounded-3 shadow p-4" style="max-width: 650px; width: 100%;">
                <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                    <h5 class="modal-title fw-bold text-dark">Tạo Phiếu Điều Chuyển Liên Kho</h5>
                    <button type="button" class="btn-close" @click="showTransferModal = false"></button>
                </div>
                <form @submit.prevent="submitTransferForm">
                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label class="form-label required">Kho Xuất (Nguồn)</label>
                            <select v-model="transferForm.from_warehouse_id" class="form-select" required>
                                <option value="" disabled>-- Chọn kho xuất --</option>
                                <option v-for="w in warehouses" :key="w.id" :value="w.id">
                                    {{ w.name }} ({{ w.code }})
                                </option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label required">Kho Nhận (Đích)</label>
                            <select v-model="transferForm.to_warehouse_id" class="form-select" required>
                                <option value="" disabled>-- Chọn kho nhận --</option>
                                <option v-for="w in warehouses" :key="w.id" :value="w.id" :disabled="w.id === transferForm.from_warehouse_id">
                                    {{ w.name }} ({{ w.code }})
                                </option>
                            </select>
                        </div>
                        <div class="col-12">
                            <label class="form-label">Ghi Chú Điều Chuyển</label>
                            <input v-model="transferForm.notes" type="text" class="form-control" placeholder="Lý do điều chuyển, mã đơn vị vận chuyển..." />
                        </div>
                    </div>

                    <div class="border rounded p-3 bg-light-subtle mb-3">
                        <div class="fw-bold mb-2 text-dark small text-uppercase">Danh Sách Mặt Hàng Cần Chuyển</div>
                        <div class="row g-2 align-items-end mb-2">
                            <div class="col-md-8">
                                <label class="form-label small">Chọn Sản Phẩm (ID / Tên / SKU)</label>
                                <select v-model="transferItemProduct" class="form-select form-select-sm">
                                    <option :value="null">-- Chọn sản phẩm tồn kho --</option>
                                    <option v-for="item in inventoryItems" :key="item.product_id" :value="item">
                                        {{ item.product_name }} (SKU: {{ item.product_sku }} - Tồn: {{ item.quantity }})
                                    </option>
                                </select>
                            </div>
                            <div class="col-md-3">
                                <label class="form-label small">Số Lượng</label>
                                <input v-model.number="transferItemQty" type="number" min="1" class="form-control form-control-sm" />
                            </div>
                            <div class="col-md-1">
                                <button type="button" class="btn btn-sm btn-primary w-100" @click="addTransferItem">
                                    +
                                </button>
                            </div>
                        </div>

                        <!-- Danh sách items đã thêm -->
                        <div v-if="transferForm.items.length > 0" class="table-responsive mt-2">
                            <table class="table table-sm table-bordered bg-white mb-0">
                                <thead>
                                    <tr class="small text-secondary">
                                        <th>Sản Phẩm</th>
                                        <th class="text-center" style="width: 100px;">Số Lượng</th>
                                        <th style="width: 50px;"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="(it, idx) in transferForm.items" :key="idx">
                                        <td class="small fw-semibold">{{ it.name }} ({{ it.sku }})</td>
                                        <td class="text-center fw-bold text-primary">{{ it.quantity }}</td>
                                        <td class="text-center">
                                            <button type="button" class="btn btn-link text-danger p-0" @click="removeTransferItem(idx)">
                                                <i class="ti ti-x"></i>
                                            </button>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                        <button type="button" class="btn btn-light" @click="showTransferModal = false">Hủy</button>
                        <button type="submit" class="btn btn-success text-white" :disabled="savingTransfer">
                            Tạo Phiếu Chuyển
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import type {
    MerPageMeta,
    MerWarehouse,
    MerWarehouseInventoryItem,
    MerWarehouseTransfer,
} from '../../types/mer-admin';
import {
    warehousesApi,
    formatPrice,
    formatNumber,
} from '../../services/merAdminClient';
import { exportToExcel } from '../../services/excelHelper';
import { t } from '../../services/i18n';
import warehousesConfig from '../../../data/warehouses_config.json';
import MerHubSection, { type HubItem } from '../MerHubSection.vue';
import MerVisualChart from '../MerVisualChart.vue';
import MerLiveLogs from '../MerLiveLogs.vue';

const props = defineProps<{
    meta: MerPageMeta;
    data: Record<string, any>;
}>();

const loading = ref(false);
const activeTab = ref<'overview' | 'warehouses' | 'inventory' | 'transfers' | 'logs'>('warehouses');

const inventoryHubItems = computed<HubItem[]>(() => [
    {
        id: 'wh-list',
        title: 'Mạng Lưới Kho Bãi Chi Nhánh',
        description: 'Quản lý thông tin điểm kho, thủ kho phụ trách và thiết lập kho xuất mặc định.',
        icon: 'ti ti-building',
        iconBg: 'rgba(157, 72, 38, 0.12)',
        iconColor: '#9d4826',
        badge: 'Kho hàng',
        badgeClass: 'bg-primary text-white',
        targetTab: 'warehouses',
        stat: { label: 'Tổng kho', value: warehouses.value.length || 4 },
    },
    {
        id: 'wh-inventory',
        title: 'Tồn Kho Chi Tiết Theo Kho',
        description: 'Kiểm soát tồn thực tế, số lượng tạm giữ theo đơn hàng và ngưỡng cảnh báo hết hàng.',
        icon: 'ti ti-packages',
        iconBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: '#3b82f6',
        badge: 'Tồn kho',
        badgeClass: 'bg-info text-white',
        targetTab: 'inventory',
        stat: { label: 'Sản phẩm tồn', value: inventoryTotal.value || 120 },
    },
    {
        id: 'wh-transfers',
        title: 'Điều Chuyển Luân Chuyển Liên Kho',
        description: 'Lập phiếu xuất - nhập điều phối hàng hóa giữa các kho chi nhánh Bắc - Trung - Nam.',
        icon: 'ti ti-arrows-left-right',
        iconBg: 'rgba(245, 158, 11, 0.12)',
        iconColor: '#f59e0b',
        badge: 'Luân chuyển',
        badgeClass: 'bg-warning text-dark',
        targetTab: 'transfers',
        stat: { label: 'Phiếu chờ duyệt', value: stats.pendingTransfers || 0 },
    },
    {
        id: 'wh-products',
        title: 'Danh Sách Sản Phẩm & Giá Bán',
        description: 'Quản lý danh mục sản phẩm, biến thể SKU, giá niêm yết và chiết khấu bán buôn.',
        icon: 'ti ti-building-store',
        iconBg: 'rgba(16, 185, 129, 0.12)',
        iconColor: '#10b981',
        badge: 'E-Commerce',
        url: '/admin/mer/products',
    },
    {
        id: 'wh-categories',
        title: 'Cây Danh Mục Đa Cấp',
        description: 'Tổ chức phân cấp ngành hàng, thư mục cha - con và cấu hình hiển thị menu.',
        icon: 'ti ti-category-2',
        iconBg: 'rgba(139, 92, 246, 0.12)',
        iconColor: '#8b5cf6',
        badge: 'Phân cấp',
        url: '/admin/mer/categories',
    },
    {
        id: 'wh-attributes',
        title: 'Thuộc Tính & Biến Thể Hàng Hóa',
        description: 'Thiết lập các nhóm thuộc tính như kích cỡ, màu sắc, dung lượng, chất liệu.',
        icon: 'ti ti-adjustments-alt',
        iconBg: 'rgba(236, 72, 153, 0.12)',
        iconColor: '#ec4899',
        badge: 'Thuộc tính',
        url: '/admin/mer/attributes',
    },
    {
        id: 'wh-tags',
        title: 'Từ Khóa & Nhãn Phân Loại (Tags)',
        description: 'Gắn thẻ từ khóa tìm kiếm nhanh, gom nhóm sản phẩm theo sự kiện hay chủ đề.',
        icon: 'ti ti-tags',
        iconBg: 'rgba(14, 165, 233, 0.12)',
        iconColor: '#0ea5e9',
        badge: 'Tags',
        url: '/admin/mer/tags',
    },
    {
        id: 'wh-logs',
        title: 'Nhật Ký Nhập / Xuất & Biến Động Kho',
        description: 'Theo dõi toàn bộ lịch sử chỉnh tồn, xuất bán, trả hàng và kiểm kê định kỳ.',
        icon: 'ti ti-history',
        iconBg: 'rgba(100, 116, 139, 0.12)',
        iconColor: '#64748b',
        badge: 'Audit Trail',
        targetTab: 'logs',
    },
]);

const warehouseStockDonut = computed(() => [
    { label: 'Kho Tổng TP.HCM', value: 450, color: '#9d4826', valueText: '450 SP' },
    { label: 'Kho Chi Nhánh Hà Nội', value: 320, color: '#3b82f6', valueText: '320 SP' },
    { label: 'Kho Đà Nẵng', value: 180, color: '#10b981', valueText: '180 SP' },
    { label: 'Kho Cần Thơ', value: 120, color: '#f59e0b', valueText: '120 SP' },
]);

// Stats & Data
const stats = reactive({
    totalWarehouses: 0,
    activeWarehouses: 0,
    totalItemsInStock: 0,
    lowStockCount: 0,
    pendingTransfers: 0,
});

const warehouses = ref<MerWarehouse[]>([]);
const selectedWarehouseId = ref<number>(0);

// Inventory
const inventoryItems = ref<MerWarehouseInventoryItem[]>([]);
const inventoryTotal = ref(0);
const inventoryPage = ref(1);
const inventoryKeyword = ref('');

// Transfers
const transfers = ref<MerWarehouseTransfer[]>([]);

// Warehouse Modal
const showWarehouseModal = ref(false);
const editWarehouseId = ref<number | null>(null);
const savingWarehouse = ref(false);
const whForm = reactive({
    name: '',
    code: '',
    manager_name: '',
    phone: '',
    email: '',
    type: 'standard',
    address: '',
    city: '',
    state: '',
    country: 'VN',
    is_default: false,
    status: 'active',
});

// Stock Edit Modal
const showStockModal = ref(false);
const stockEditTarget = ref<MerWarehouseInventoryItem | null>(null);
const savingStock = ref(false);
const stockForm = reactive({
    quantity: 0,
    min_stock: 5,
    shelf_location: '',
});

// Transfer Modal
const showTransferModal = ref(false);
const savingTransfer = ref(false);
const transferForm = reactive({
    from_warehouse_id: 0,
    to_warehouse_id: 0,
    notes: '',
    items: [] as Array<{ product_id: number; name: string; sku: string; quantity: number }>,
});
const transferItemProduct = ref<MerWarehouseInventoryItem | null>(null);
const transferItemQty = ref(1);

function getTypeLabel(type: string): string {
    const found = warehousesConfig.warehouse_types.find((t) => t.key === type);
    return found ? (props.meta.locale === 'en' ? found.label_en : found.label_vi) : type;
}

function getTypeBadge(type: string): string {
    const found = warehousesConfig.warehouse_types.find((t) => t.key === type);
    return found ? found.badge : 'bg-light text-dark';
}

function getTransferStatusLabel(status: string): string {
    const found = warehousesConfig.transfer_statuses.find((s) => s.key === status);
    return found ? (props.meta.locale === 'en' ? found.label_en : found.label_vi) : status;
}

function getTransferStatusBadge(status: string): string {
    const found = warehousesConfig.transfer_statuses.find((s) => s.key === status);
    return found ? found.badge : 'bg-light text-dark';
}

async function loadWarehouses() {
    loading.value = true;
    try {
        const res = await warehousesApi.data({ tab: 'warehouses' });
        if (!res.error && res.data) {
            Object.assign(stats, res.data.stats || {});
            warehouses.value = res.data.warehouses || [];
            if (!selectedWarehouseId.value && warehouses.value.length > 0) {
                selectedWarehouseId.value = warehouses.value[0].id;
            }
        }
    } catch (e) {
        console.error(e);
    } finally {
        loading.value = false;
    }
}

async function loadInventory(page: number = 1) {
    if (!selectedWarehouseId.value) return;
    loading.value = true;
    try {
        const res = await warehousesApi.data({
            tab: 'inventory',
            warehouse_id: selectedWarehouseId.value,
            keyword: inventoryKeyword.value,
            page,
        });
        if (!res.error && res.data) {
            inventoryPage.value = page;
            inventoryTotal.value = res.data.inventory.total || 0;
            inventoryItems.value = res.data.inventory.items || [];
        }
    } catch (e) {
        console.error(e);
    } finally {
        loading.value = false;
    }
}

async function loadTransfers() {
    loading.value = true;
    try {
        const res = await warehousesApi.data({ tab: 'transfers' });
        if (!res.error && res.data) {
            transfers.value = res.data.transfers?.items || [];
        }
    } catch (e) {
        console.error(e);
    } finally {
        loading.value = false;
    }
}

function switchTab(tab: 'overview' | 'warehouses' | 'inventory' | 'transfers' | 'logs') {
    activeTab.value = tab;
    if (tab === 'warehouses') void loadWarehouses();
    if (tab === 'inventory') void loadInventory(1);
    if (tab === 'transfers') void loadTransfers();
}

function refreshCurrentTab() {
    switchTab(activeTab.value);
}

function viewWarehouseInventory(whId: number) {
    selectedWarehouseId.value = whId;
    switchTab('inventory');
}

function openWarehouseModal(wh?: MerWarehouse) {
    if (wh) {
        editWarehouseId.value = wh.id;
        whForm.name = wh.name;
        whForm.code = wh.code;
        whForm.manager_name = wh.manager_name;
        whForm.phone = wh.phone;
        whForm.email = wh.email;
        whForm.type = wh.type;
        whForm.address = wh.address;
        whForm.city = wh.city;
        whForm.state = wh.state;
        whForm.is_default = wh.is_default;
        whForm.status = wh.status;
    } else {
        editWarehouseId.value = null;
        whForm.name = '';
        whForm.code = '';
        whForm.manager_name = '';
        whForm.phone = '';
        whForm.email = '';
        whForm.type = 'standard';
        whForm.address = '';
        whForm.city = '';
        whForm.state = '';
        whForm.is_default = false;
        whForm.status = 'active';
    }
    showWarehouseModal.value = true;
}

async function submitWarehouseForm() {
    savingWarehouse.value = true;
    try {
        const res = editWarehouseId.value
            ? await warehousesApi.update(editWarehouseId.value, whForm)
            : await warehousesApi.store(whForm);

        if (!res.error) {
            showWarehouseModal.value = false;
            void loadWarehouses();
        } else {
            alert(res.message || 'Lỗi khi lưu kho');
        }
    } catch (e: any) {
        alert(e.message || 'Lỗi server');
    } finally {
        savingWarehouse.value = false;
    }
}

async function confirmDeleteWarehouse(wh: MerWarehouse) {
    if (confirm(`Bạn có chắc chắn muốn xóa kho "${wh.name}"? Dữ liệu tồn kho liên kết sẽ bị xóa.`)) {
        try {
            const res = await warehousesApi.destroy(wh.id);
            if (!res.error) {
                void loadWarehouses();
            } else {
                alert(res.message || 'Không thể xóa kho');
            }
        } catch (e: any) {
            alert(e.message);
        }
    }
}

function openEditStockModal(item: MerWarehouseInventoryItem) {
    stockEditTarget.value = item;
    stockForm.quantity = item.quantity;
    stockForm.min_stock = item.min_stock;
    stockForm.shelf_location = item.shelf_location;
    showStockModal.value = true;
}

async function submitStockForm() {
    if (!stockEditTarget.value) return;
    savingStock.value = true;
    try {
        const res = await warehousesApi.updateInventory({
            warehouse_id: stockEditTarget.value.warehouse_id,
            product_id: stockEditTarget.value.product_id,
            quantity: stockForm.quantity,
            min_stock: stockForm.min_stock,
            shelf_location: stockForm.shelf_location,
        });
        if (!res.error) {
            showStockModal.value = false;
            void loadInventory(inventoryPage.value);
            void loadWarehouses();
        } else {
            alert(res.message || 'Lỗi cập nhật');
        }
    } catch (e: any) {
        alert(e.message);
    } finally {
        savingStock.value = false;
    }
}

function openTransferModal() {
    transferForm.from_warehouse_id = warehouses.value[0]?.id || 0;
    transferForm.to_warehouse_id = warehouses.value[1]?.id || 0;
    transferForm.notes = '';
    transferForm.items = [];
    transferItemProduct.value = null;
    transferItemQty.value = 1;
    showTransferModal.value = true;
}

function addTransferItem() {
    if (!transferItemProduct.value) return;
    const p = transferItemProduct.value;
    transferForm.items.push({
        product_id: p.product_id,
        name: p.product_name,
        sku: p.product_sku,
        quantity: Math.max(1, transferItemQty.value),
    });
    transferItemProduct.value = null;
    transferItemQty.value = 1;
}

function removeTransferItem(index: number) {
    transferForm.items.splice(index, 1);
}

async function submitTransferForm() {
    if (transferForm.items.length === 0) {
        alert('Vui lòng thêm ít nhất 1 sản phẩm vào phiếu.');
        return;
    }
    savingTransfer.value = true;
    try {
        const res = await warehousesApi.transfer({
            from_warehouse_id: transferForm.from_warehouse_id,
            to_warehouse_id: transferForm.to_warehouse_id,
            notes: transferForm.notes,
            items: transferForm.items,
        });
        if (!res.error) {
            showTransferModal.value = false;
            switchTab('transfers');
        } else {
            alert(res.message || 'Lỗi khi tạo phiếu');
        }
    } catch (e: any) {
        alert(e.message);
    } finally {
        savingTransfer.value = false;
    }
}

async function updateTransferStatus(transferId: number, status: string) {
    try {
        const res = await warehousesApi.updateTransferStatus(transferId, status);
        if (!res.error) {
            void loadTransfers();
            void loadWarehouses();
        } else {
            alert(res.message || 'Không thể đổi trạng thái');
        }
    } catch (e: any) {
        alert(e.message);
    }
}

function exportInventoryExcel() {
    const wh = warehouses.value.find((w) => w.id === selectedWarehouseId.value);
    const headers = ['SKU', 'Tên Sản Phẩm', 'Vị Trí Kệ', 'Đơn Giá', 'Tồn Kho', 'Đang Giữ', 'Khả Dụng', 'Min Stock'];
    const rows = inventoryItems.value.map((i) => [
        i.product_sku,
        i.product_name,
        i.shelf_location,
        i.product_price,
        i.quantity,
        i.reserved_quantity,
        i.available_quantity,
        i.min_stock,
    ]);
    exportToExcel(`ton_kho_${wh?.code || 'warehouse'}`, headers, rows);
}

onMounted(() => {
    if (props.data.warehouses) {
        warehouses.value = props.data.warehouses;
        Object.assign(stats, props.data.stats || {});
        if (warehouses.value.length > 0) {
            selectedWarehouseId.value = warehouses.value[0].id;
        }
    } else {
        void loadWarehouses();
    }
});
</script>

<style scoped>
.modal-backdrop-custom {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: rgba(0, 0, 0, 0.5);
    z-index: 1050;
}
</style>
