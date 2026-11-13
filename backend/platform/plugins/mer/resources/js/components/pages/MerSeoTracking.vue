<template>
    <div class="mer-seo-tracking-page">
        <!-- Top Banner Header & Primary Action -->
        <div class="card mb-4 border-0 shadow-sm bg-body">
            <div class="card-body p-3 p-md-4">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div class="d-flex align-items-center gap-3">
                        <span class="badge bg-primary text-white p-3 rounded-3 shadow-sm">
                            <i class="ti ti-ad-2 fs-1"></i>
                        </span>
                        <div>
                            <h3 class="mb-1 fw-bold text-dark">Trung Tâm Chuẩn Hóa Định Danh & SEO Ads - Tracking Pixels</h3>
                            <div class="text-secondary small">
                                Định danh an toàn (ID, UUID, Slug) • Meta Box SEO chuẩn Google Ads (50-60 & 150-160 ký tự) • Schema Rich Snippets • Đo lường GA4, GTM & FB CAPI
                            </div>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <button
                            type="button"
                            class="btn btn-primary fw-semibold d-flex align-items-center gap-2 shadow-sm"
                            :disabled="standardizing"
                            @click="triggerStandardizeAll"
                        >
                            <i v-if="standardizing" class="ti ti-loader ti-spin"></i>
                            <i v-else class="ti ti-sparkles"></i>
                            <span>{{ standardizing ? 'Đang chuẩn hóa...' : 'Tự Động Chuẩn Hóa Tất Cả' }}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- 4 KPI Stat Cards -->
        <div class="row g-3 mb-4">
            <!-- Sản Phẩm -->
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm h-100 border-start border-primary border-4">
                    <div class="card-body p-3">
                        <div class="text-secondary small text-uppercase fw-bold">Sản Phẩm MER</div>
                        <div class="d-flex align-items-baseline justify-content-between mt-2">
                            <h2 class="mb-0 fw-bold">{{ stats.products?.total || 0 }}</h2>
                            <span class="badge bg-primary-subtle text-primary">
                                <i class="ti ti-building-store me-1"></i>Ecom
                            </span>
                        </div>
                        <div class="mt-2 small text-secondary">
                            <div>UUID: <strong class="text-success">{{ stats.products?.has_uuid || 0 }}</strong> / {{ stats.products?.total || 0 }}</div>
                            <div>Slug: <strong class="text-info">{{ stats.products?.has_slug || 0 }}</strong> bản ghi</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Bài Viết Blog -->
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm h-100 border-start border-info border-4">
                    <div class="card-body p-3">
                        <div class="text-secondary small text-uppercase fw-bold">Bài Viết / Tin Tức</div>
                        <div class="d-flex align-items-baseline justify-content-between mt-2">
                            <h2 class="mb-0 fw-bold text-info">{{ stats.posts?.total || 0 }}</h2>
                            <span class="badge bg-info-subtle text-info">
                                <i class="ti ti-news me-1"></i>Blog
                            </span>
                        </div>
                        <div class="mt-2 small text-secondary">
                            <div>UUID: <strong class="text-success">{{ stats.posts?.has_uuid || 0 }}</strong> / {{ stats.posts?.total || 0 }}</div>
                            <div>Slug: <strong class="text-info">{{ stats.posts?.has_slug || 0 }}</strong> bản ghi</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Đơn Hàng Bảo Mật -->
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm h-100 border-start border-success border-4">
                    <div class="card-body p-3">
                        <div class="text-secondary small text-uppercase fw-bold">Đơn Hàng Bảo Mật</div>
                        <div class="d-flex align-items-baseline justify-content-between mt-2">
                            <h2 class="mb-0 fw-bold text-success">{{ stats.orders?.total || 0 }}</h2>
                            <span class="badge bg-success-subtle text-success">
                                <i class="ti ti-shield-lock me-1"></i>UUID v4
                            </span>
                        </div>
                        <div class="mt-2 small text-secondary">
                            <div>Đã gán UUID: <strong class="text-success">{{ stats.orders?.has_uuid || 0 }}</strong></div>
                            <div class="text-muted fst-italic">Chống lộ volume kinh doanh</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Tracking Pixels Status -->
            <div class="col-sm-6 col-xl-3">
                <div class="card border-0 shadow-sm h-100 border-start border-warning border-4">
                    <div class="card-body p-3">
                        <div class="text-secondary small text-uppercase fw-bold">Mã Đo Lường Ads</div>
                        <div class="d-flex align-items-baseline justify-content-between mt-2">
                            <h3 class="mb-0 fw-bold text-warning">
                                {{ trackingForm.enabled ? 'Đang Hoạt Động' : 'Tạm Dừng' }}
                            </h3>
                            <span class="badge" :class="trackingForm.enabled ? 'bg-success text-white' : 'bg-secondary text-white'">
                                {{ trackingForm.enabled ? 'Active' : 'Off' }}
                            </span>
                        </div>
                        <div class="mt-2 small d-flex flex-wrap gap-1">
                            <span class="badge" :class="trackingForm.ga4_id ? 'bg-blue-subtle text-blue' : 'bg-light text-muted border'">GA4</span>
                            <span class="badge" :class="trackingForm.gtm_id ? 'bg-cyan-subtle text-cyan' : 'bg-light text-muted border'">GTM</span>
                            <span class="badge" :class="trackingForm.fb_pixel_id ? 'bg-indigo-subtle text-indigo' : 'bg-light text-muted border'">FB Pixel</span>
                            <span class="badge" :class="trackingForm.fb_capi_token ? 'bg-purple-subtle text-purple' : 'bg-light text-muted border'">FB CAPI</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Notification Alert Box -->
        <div v-if="alertMessage" class="alert alert-dismissible shadow-sm fade show mb-4" :class="'alert-' + alertType" role="alert">
            <div class="d-flex align-items-center gap-2">
                <i :class="alertType === 'success' ? 'ti ti-circle-check fs-3' : 'ti ti-alert-triangle fs-3'"></i>
                <div>{{ alertMessage }}</div>
            </div>
            <button type="button" class="btn-close" @click="alertMessage = ''"></button>
        </div>

        <!-- Navigation Tabs -->
        <ul class="nav nav-pills nav-fill bg-white p-2 rounded shadow-sm border mb-4">
            <li class="nav-item">
                <button
                    class="nav-link fw-semibold py-2"
                    :class="{ active: currentTab === 'identities' }"
                    @click="currentTab = 'identities'"
                >
                    <i class="ti ti-id me-2"></i>1. Chuẩn Hóa Định Danh (ID, UUID, Slug)
                </button>
            </li>
            <li class="nav-item">
                <button
                    class="nav-link fw-semibold py-2"
                    :class="{ active: currentTab === 'inspector' }"
                    @click="currentTab = 'inspector'"
                >
                    <i class="ti ti-search me-2"></i>2. Meta Box SEO & Rich Snippets Inspector
                </button>
            </li>
            <li class="nav-item">
                <button
                    class="nav-link fw-semibold py-2"
                    :class="{ active: currentTab === 'tracking' }"
                    @click="currentTab = 'tracking'"
                >
                    <i class="ti ti-chart-arrows-vertical me-2"></i>3. Cài Đặt Tracking Pixels & FB CAPI
                </button>
            </li>
        </ul>

        <!-- ============================================================= -->
        <!-- TAB 1: CHUẨN HÓA ĐỊNH DANH (ID, UUID, SLUG) & SEO TỔNG THỂ -->
        <!-- ============================================================= -->
        <div v-if="currentTab === 'identities'" class="tab-pane active">
            <div class="card border-0 shadow-sm mb-4">
                <div class="card-header bg-white border-bottom p-3">
                    <div class="row g-2 align-items-center">
                        <div class="col-12 col-md-3">
                            <div class="input-group input-group-sm">
                                <span class="input-group-text bg-light text-secondary"><i class="ti ti-category"></i></span>
                                <select v-model="filter.type" class="form-select" @change="fetchEntities">
                                    <option value="all">Tất Cả Loại Dữ Liệu</option>
                                    <option value="product">Sản Phẩm (ec_products)</option>
                                    <option value="post">Bài Viết (posts)</option>
                                    <option value="order">Đơn Hàng (ec_orders)</option>
                                </select>
                            </div>
                        </div>

                        <div class="col-12 col-md-4">
                            <div class="input-group input-group-sm">
                                <span class="input-group-text bg-light text-secondary"><i class="ti ti-search"></i></span>
                                <input
                                    v-model="filter.keyword"
                                    type="text"
                                    class="form-control"
                                    placeholder="Tìm tên, SKU, UUID hoặc Slug..."
                                    @keyup.enter="fetchEntities"
                                />
                            </div>
                        </div>

                        <div class="col-12 col-md-3">
                            <select v-model="filter.status" class="form-select form-select-sm" @change="fetchEntities">
                                <option value="all">Tất Cả Trạng Thái</option>
                                <option value="missing_uuid">Chưa có UUID (Cần cấp phát)</option>
                                <option value="missing_slug">Chưa có Slug (Cần sinh URL)</option>
                            </select>
                        </div>

                        <div class="col-12 col-md-2 text-md-end">
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-secondary w-100"
                                :disabled="loading"
                                @click="fetchEntities"
                            >
                                <i class="ti ti-refresh me-1"></i>Làm mới
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Products Table -->
                <div v-if="['all', 'product'].includes(filter.type)" class="p-3 border-bottom bg-light-subtle">
                    <div class="d-flex align-items-center justify-content-between mb-2">
                        <h5 class="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                            <i class="ti ti-building-store text-primary"></i>
                            Danh Sách Sản Phẩm (ec_products)
                            <span class="badge bg-primary text-white">{{ productsData?.total || 0 }}</span>
                        </h5>
                    </div>

                    <div class="table-responsive bg-white rounded border">
                        <table class="table table-vcenter table-hover mb-0">
                            <thead class="table-light text-secondary small text-uppercase">
                                <tr>
                                    <th style="width: 80px;">ID Số</th>
                                    <th style="min-width: 200px;">UUID (Chuỗi Định Danh Duy Nhất)</th>
                                    <th style="min-width: 250px;">Sản Phẩm & SKU</th>
                                    <th style="min-width: 180px;">Slug Quản Lý (URL)</th>
                                    <th style="min-width: 240px;">Đánh Giá Chuẩn SEO (50-60 / 150-160 chars)</th>
                                    <th class="text-end" style="width: 120px;">Thao Tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-if="loading && !productsData">
                                    <td colspan="6" class="text-center py-4 text-secondary">
                                        <i class="ti ti-loader ti-spin me-1"></i>Đang tải dữ liệu...
                                    </td>
                                </tr>
                                <tr v-else-if="!productsData?.data || productsData.data.length === 0">
                                    <td colspan="6" class="text-center py-4 text-secondary">Không có sản phẩm nào.</td>
                                </tr>
                                <tr v-for="item in productsData?.data || []" :key="'p-' + item.id">
                                    <!-- ID số tự nhiên -->
                                    <td>
                                        <span class="badge bg-light text-secondary border font-monospace">#{{ item.id }}</span>
                                    </td>

                                    <!-- UUID v4 -->
                                    <td>
                                        <div class="d-flex align-items-center gap-1">
                                            <code class="text-dark small select-all">{{ item.uuid || 'Chưa gán' }}</code>
                                            <button
                                                v-if="item.uuid"
                                                type="button"
                                                class="btn btn-sm btn-ghost-secondary p-1 text-secondary"
                                                title="Copy UUID"
                                                @click="copyText(item.uuid)"
                                            >
                                                <i class="ti ti-copy"></i>
                                            </button>
                                        </div>
                                    </td>

                                    <!-- Tên & SKU -->
                                    <td>
                                        <div class="fw-semibold text-dark">{{ item.name }}</div>
                                        <div class="small text-secondary font-monospace">SKU: {{ item.sku || 'N/A' }}</div>
                                    </td>

                                    <!-- Slug -->
                                    <td>
                                        <span class="badge bg-cyan-subtle text-cyan font-monospace">/{{ item.slug }}</span>
                                    </td>

                                    <!-- SEO Score -->
                                    <td>
                                        <div class="small">
                                            <div class="d-flex justify-content-between mb-1">
                                                <span>Title: <strong>{{ item.seo.title_len }}</strong> ký tự</span>
                                                <span class="badge" :class="item.seo.title_status === 'optimal' ? 'bg-success' : 'bg-warning'">
                                                    {{ item.seo.title_status === 'optimal' ? 'Chuẩn 50-60' : 'Cần tối ưu' }}
                                                </span>
                                            </div>
                                            <div class="d-flex justify-content-between">
                                                <span>Desc: <strong>{{ item.seo.desc_len }}</strong> ký tự</span>
                                                <span class="badge" :class="item.seo.desc_status === 'optimal' ? 'bg-success' : 'bg-warning'">
                                                    {{ item.seo.desc_status === 'optimal' ? 'Chuẩn 150-160' : 'Cần tối ưu' }}
                                                </span>
                                            </div>
                                        </div>
                                    </td>

                                    <!-- Actions -->
                                    <td class="text-end">
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-primary"
                                            title="Soi Meta Box SEO & Rich Snippets"
                                            @click="inspectEntity('product', item.id)"
                                        >
                                            <i class="ti ti-search me-1"></i>Soi SEO
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Posts Table -->
                <div v-if="['all', 'post'].includes(filter.type)" class="p-3 border-bottom bg-light-subtle">
                    <div class="d-flex align-items-center justify-content-between mb-2">
                        <h5 class="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                            <i class="ti ti-news text-info"></i>
                            Danh Sách Bài Viết Blog (posts)
                            <span class="badge bg-info text-white">{{ postsData?.total || 0 }}</span>
                        </h5>
                    </div>

                    <div class="table-responsive bg-white rounded border">
                        <table class="table table-vcenter table-hover mb-0">
                            <thead class="table-light text-secondary small text-uppercase">
                                <tr>
                                    <th style="width: 80px;">ID Số</th>
                                    <th style="min-width: 200px;">UUID (Chuỗi Định Danh Duy Nhất)</th>
                                    <th style="min-width: 250px;">Tiêu Đề Bài Viết</th>
                                    <th style="min-width: 180px;">Slug Quản Lý (URL)</th>
                                    <th style="min-width: 240px;">Đánh Giá Chuẩn SEO (50-60 / 150-160 chars)</th>
                                    <th class="text-end" style="width: 120px;">Thao Tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-if="!postsData?.data || postsData.data.length === 0">
                                    <td colspan="6" class="text-center py-4 text-secondary">Không có bài viết nào.</td>
                                </tr>
                                <tr v-for="item in postsData?.data || []" :key="'post-' + item.id">
                                    <td>
                                        <span class="badge bg-light text-secondary border font-monospace">#{{ item.id }}</span>
                                    </td>
                                    <td>
                                        <div class="d-flex align-items-center gap-1">
                                            <code class="text-dark small select-all">{{ item.uuid || 'Chưa gán' }}</code>
                                            <button
                                                v-if="item.uuid"
                                                type="button"
                                                class="btn btn-sm btn-ghost-secondary p-1 text-secondary"
                                                @click="copyText(item.uuid)"
                                            >
                                                <i class="ti ti-copy"></i>
                                            </button>
                                        </div>
                                    </td>
                                    <td>
                                        <div class="fw-semibold text-dark">{{ item.name }}</div>
                                    </td>
                                    <td>
                                        <span class="badge bg-cyan-subtle text-cyan font-monospace">/{{ item.slug }}</span>
                                    </td>
                                    <td>
                                        <div class="small">
                                            <div class="d-flex justify-content-between mb-1">
                                                <span>Title: <strong>{{ item.seo.title_len }}</strong> ký tự</span>
                                                <span class="badge" :class="item.seo.title_status === 'optimal' ? 'bg-success' : 'bg-warning'">
                                                    {{ item.seo.title_status === 'optimal' ? 'Chuẩn 50-60' : 'Cần tối ưu' }}
                                                </span>
                                            </div>
                                            <div class="d-flex justify-content-between">
                                                <span>Desc: <strong>{{ item.seo.desc_len }}</strong> ký tự</span>
                                                <span class="badge" :class="item.seo.desc_status === 'optimal' ? 'bg-success' : 'bg-warning'">
                                                    {{ item.seo.desc_status === 'optimal' ? 'Chuẩn 150-160' : 'Cần tối ưu' }}
                                                </span>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="text-end">
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-info"
                                            title="Soi Meta Box SEO & Rich Snippets"
                                            @click="inspectEntity('post', item.id)"
                                        >
                                            <i class="ti ti-search me-1"></i>Soi SEO
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Orders Table (Bảo mật định danh UUID chống lộ số lượng đơn hàng) -->
                <div v-if="['all', 'order'].includes(filter.type)" class="p-3 bg-light-subtle">
                    <div class="d-flex align-items-center justify-content-between mb-2">
                        <h5 class="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                            <i class="ti ti-shopping-cart text-success"></i>
                            Đơn Hàng Bảo Mật Định Danh (ec_orders)
                            <span class="badge bg-success text-white">{{ ordersData?.total || 0 }}</span>
                        </h5>
                    </div>

                    <div class="table-responsive bg-white rounded border">
                        <table class="table table-vcenter table-hover mb-0">
                            <thead class="table-light text-secondary small text-uppercase">
                                <tr>
                                    <th style="width: 80px;">ID Số DB</th>
                                    <th style="min-width: 250px;">UUID / Reference ID (Bảo Mật Khách Hàng)</th>
                                    <th style="width: 150px;">Mã Hiển Thị</th>
                                    <th style="width: 150px;">Tổng Tiền</th>
                                    <th style="width: 130px;">Trạng Thái</th>
                                    <th class="text-end" style="width: 150px;">Thời Gian</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-if="!ordersData?.data || ordersData.data.length === 0">
                                    <td colspan="6" class="text-center py-4 text-secondary">Không có đơn hàng nào.</td>
                                </tr>
                                <tr v-for="item in ordersData?.data || []" :key="'order-' + item.id">
                                    <td>
                                        <span class="badge bg-light text-secondary border font-monospace">#{{ item.id }}</span>
                                    </td>
                                    <td>
                                        <div class="d-flex align-items-center gap-1">
                                            <code class="text-success fw-bold small select-all">{{ item.uuid || 'Chưa gán' }}</code>
                                            <button
                                                v-if="item.uuid"
                                                type="button"
                                                class="btn btn-sm btn-ghost-secondary p-1 text-secondary"
                                                @click="copyText(item.uuid)"
                                            >
                                                <i class="ti ti-copy"></i>
                                            </button>
                                        </div>
                                    </td>
                                    <td>
                                        <span class="badge bg-light text-dark border font-monospace">{{ item.code }}</span>
                                    </td>
                                    <td>
                                        <div class="fw-bold text-primary">{{ formatCurrency(item.amount) }} ₫</div>
                                    </td>
                                    <td>
                                        <span class="badge bg-secondary-subtle text-secondary">{{ item.status }}</span>
                                    </td>
                                    <td class="text-end small text-secondary">
                                        {{ item.created_at }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>

        <!-- ============================================================= -->
        <!-- TAB 2: META BOX SEO & RICH SNIPPETS INSPECTOR -->
        <!-- ============================================================= -->
        <div v-if="currentTab === 'inspector'" class="tab-pane active">
            <div class="card border-0 shadow-sm mb-4">
                <div class="card-header bg-white border-bottom p-3">
                    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-warning text-dark p-2 rounded-2">
                                <i class="ti ti-scan fs-3"></i>
                            </span>
                            <div>
                                <h4 class="mb-0 fw-bold text-dark">Meta Box SEO & Rich Snippets Inspector</h4>
                                <div class="text-secondary small">Xem trước SERP Google Search, OpenGraph Facebook Ads và JSON-LD Schema Google Shopping</div>
                            </div>
                        </div>

                        <!-- Selector Controls -->
                        <div class="d-flex align-items-center gap-2 flex-wrap">
                            <select v-model="inspectorTarget.type" class="form-select form-select-sm" style="width: 140px;">
                                <option value="product">Sản Phẩm</option>
                                <option value="post">Bài Viết</option>
                            </select>
                            <input
                                v-model="inspectorTarget.id"
                                type="text"
                                class="form-control form-control-sm"
                                style="width: 200px;"
                                placeholder="Nhập ID, UUID hoặc Slug..."
                                @keyup.enter="loadInspectorData"
                            />
                            <button
                                type="button"
                                class="btn btn-sm btn-primary fw-semibold"
                                :disabled="inspecting"
                                @click="loadInspectorData"
                            >
                                <i v-if="inspecting" class="ti ti-loader ti-spin me-1"></i>
                                <i v-else class="ti ti-search me-1"></i>Soi Dữ Liệu
                            </button>
                        </div>
                    </div>
                </div>

                <div class="card-body p-3 p-md-4">
                    <div v-if="!currentInspection" class="text-center py-5 text-secondary">
                        <i class="ti ti-eye-search fs-1 text-muted d-block mb-2"></i>
                        Vui lòng nhập ID/UUID hoặc nhấn nút <strong>"Soi SEO"</strong> ở Tab 1 để phân tích thực thể.
                    </div>

                    <div v-else class="row g-4">
                        <!-- Cột Trái: Trực Quan Hóa Xem Trước (Previews) -->
                        <div class="col-12 col-lg-6">
                            <!-- 1. Google Search SERP Preview -->
                            <div class="card border mb-4 shadow-none">
                                <div class="card-header bg-light py-2 px-3 fw-bold small text-uppercase text-secondary d-flex align-items-center gap-2">
                                    <i class="ti ti-brand-google text-primary"></i>
                                    Xem Trước Google Search (SERP Snippet)
                                </div>
                                <div class="card-body p-3 bg-white">
                                    <div class="serp-preview font-sans">
                                        <div class="d-flex align-items-center gap-2 text-muted small mb-1">
                                            <span class="rounded-circle bg-light border p-1" style="width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center;">
                                                <i class="ti ti-world" style="font-size: 11px;"></i>
                                            </span>
                                            <span class="text-truncate">{{ currentInspection.seo?.canonical_url || 'https://linhkienanhmap.shop' }}</span>
                                        </div>
                                        <h5 class="text-primary mb-1 fw-medium" style="color: #1a0dab !important; cursor: pointer;">
                                            {{ seoForm.seo_title || currentInspection.seo?.seo_title }}
                                        </h5>
                                        <p class="small text-secondary mb-0" style="color: #4d5156 !important; line-height: 1.4;">
                                            {{ seoForm.seo_description || currentInspection.seo?.seo_description }}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <!-- 2. Facebook / Zalo Ads OpenGraph Card Preview -->
                            <div class="card border mb-4 shadow-none">
                                <div class="card-header bg-light py-2 px-3 fw-bold small text-uppercase text-secondary d-flex align-items-center gap-2">
                                    <i class="ti ti-brand-facebook text-primary"></i>
                                    Xem Trước Thẻ OpenGraph (Facebook Ads / Zalo)
                                </div>
                                <div class="card-body p-3 bg-white">
                                    <div class="og-preview border rounded overflow-hidden shadow-sm" style="max-width: 480px; margin: 0 auto;">
                                        <div style="height: 180px; background-color: #f1f5f9; display: flex; align-items: center; justify-content: center; overflow: hidden;">
                                            <img
                                                :src="seoForm.seo_image || currentInspection.seo?.seo_image || '/vendor/core/core/base/images/placeholder.png'"
                                                alt="og:image"
                                                style="width: 100%; height: 100%; object-fit: cover;"
                                            />
                                        </div>
                                        <div class="p-3 bg-light-subtle border-top">
                                            <div class="text-uppercase text-muted" style="font-size: 11px; letter-spacing: 0.5px;">
                                                LINHKIENANHMAP.SHOP
                                            </div>
                                            <div class="fw-bold text-dark text-truncate mt-1">
                                                {{ seoForm.seo_title || currentInspection.seo?.seo_title }}
                                            </div>
                                            <div class="text-muted small text-truncate mt-1">
                                                {{ seoForm.seo_description || currentInspection.seo?.seo_description }}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- 3. Schema JSON-LD Snippet -->
                            <div class="card border shadow-none">
                                <div class="card-header bg-light py-2 px-3 fw-bold small text-uppercase text-secondary d-flex align-items-center justify-content-between">
                                    <span class="d-flex align-items-center gap-2">
                                        <i class="ti ti-code text-indigo"></i>
                                        Schema Rich Snippets (JSON-LD)
                                    </span>
                                    <span class="badge bg-indigo text-white font-monospace">
                                        {{ currentInspection.entity.type === 'product' ? 'Product (Google Shopping)' : 'NewsArticle (Google Search)' }}
                                    </span>
                                </div>
                                <div class="card-body p-2 bg-dark rounded-bottom">
                                    <pre class="text-light mb-0 p-2 font-monospace" style="font-size: 11.5px; max-height: 220px; overflow-y: auto;">{{ JSON.stringify(currentInspection.seo?.schema, null, 2) }}</pre>
                                </div>
                            </div>
                        </div>

                        <!-- Cột Phải: Biểu Mẫu Cập Nhật Meta Box SEO -->
                        <div class="col-12 col-lg-6">
                            <div class="card border shadow-none">
                                <div class="card-header bg-light py-2 px-3 fw-bold small text-uppercase text-secondary">
                                    <i class="ti ti-edit me-1"></i>Chỉnh Sửa Meta Box SEO Chuẩn Hóa
                                </div>
                                <div class="card-body p-3">
                                    <form @submit.prevent="saveSeoData">
                                        <!-- Tiêu đề SEO (50-60 chars) -->
                                        <div class="mb-3">
                                            <div class="d-flex justify-content-between align-items-center mb-1">
                                                <label class="form-label fw-bold small text-uppercase text-secondary mb-0">
                                                    Tiêu Đề SEO (seo_title)
                                                </label>
                                                <span class="badge" :class="seoTitleLength >= 50 && seoTitleLength <= 60 ? 'bg-success' : 'bg-warning'">
                                                    {{ seoTitleLength }} / 60 ký tự (Chuẩn: 50 - 60)
                                                </span>
                                            </div>
                                            <input
                                                v-model="seoForm.seo_title"
                                                type="text"
                                                class="form-control"
                                                placeholder="Nhập tiêu đề SEO chuẩn 50-60 ký tự..."
                                                maxlength="100"
                                                required
                                            />
                                            <div class="progress mt-1" style="height: 4px;">
                                                <div
                                                    class="progress-bar"
                                                    :class="seoTitleLength >= 50 && seoTitleLength <= 60 ? 'bg-success' : 'bg-warning'"
                                                    :style="{ width: Math.min(100, (seoTitleLength / 60) * 100) + '%' }"
                                                ></div>
                                            </div>
                                        </div>

                                        <!-- Mô tả SEO (150-160 chars) -->
                                        <div class="mb-3">
                                            <div class="d-flex justify-content-between align-items-center mb-1">
                                                <label class="form-label fw-bold small text-uppercase text-secondary mb-0">
                                                    Mô Tả SEO (seo_description)
                                                </label>
                                                <span class="badge" :class="seoDescLength >= 150 && seoDescLength <= 160 ? 'bg-success' : 'bg-warning'">
                                                    {{ seoDescLength }} / 160 ký tự (Chuẩn: 150 - 160)
                                                </span>
                                            </div>
                                            <textarea
                                                v-model="seoForm.seo_description"
                                                class="form-control"
                                                rows="4"
                                                placeholder="Nhập mô tả SEO chuẩn 150-160 ký tự..."
                                                maxlength="250"
                                                required
                                            ></textarea>
                                            <div class="progress mt-1" style="height: 4px;">
                                                <div
                                                    class="progress-bar"
                                                    :class="seoDescLength >= 150 && seoDescLength <= 160 ? 'bg-success' : 'bg-warning'"
                                                    :style="{ width: Math.min(100, (seoDescLength / 160) * 100) + '%' }"
                                                ></div>
                                            </div>
                                        </div>

                                        <!-- Canonical URL -->
                                        <div class="mb-3">
                                            <label class="form-label fw-bold small text-uppercase text-secondary">
                                                Thẻ Canonical URL (Chống Trùng Lặp Nội Dung)
                                            </label>
                                            <div class="input-group">
                                                <span class="input-group-text bg-light"><i class="ti ti-link"></i></span>
                                                <input
                                                    v-model="seoForm.canonical_url"
                                                    type="url"
                                                    class="form-control font-monospace small"
                                                    placeholder="https://linhkienanhmap.shop/slug-san-pham"
                                                />
                                            </div>
                                        </div>

                                        <!-- Thiết lập Robot -->
                                        <div class="mb-3">
                                            <label class="form-label fw-bold small text-uppercase text-secondary">
                                                Thiết Lập Robot (Meta Robots)
                                            </label>
                                            <select v-model="seoForm.robots" class="form-select">
                                                <option value="index, follow">index, follow (Cho phép Google lập chỉ mục & bọ cào)</option>
                                                <option value="noindex, nofollow">noindex, nofollow (Không lập chỉ mục trang này)</option>
                                            </select>
                                        </div>

                                        <!-- Ảnh đại diện SEO -->
                                        <div class="mb-4">
                                            <label class="form-label fw-bold small text-uppercase text-secondary">
                                                Ảnh Đại Diện SEO / OpenGraph (og:image)
                                            </label>
                                            <input
                                                v-model="seoForm.seo_image"
                                                type="text"
                                                class="form-control font-monospace small"
                                                placeholder="https://domain.com/path-to-image.jpg"
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            class="btn btn-primary w-100 fw-semibold d-flex align-items-center justify-content-center gap-2 shadow-sm"
                                            :disabled="savingSeo"
                                        >
                                            <i v-if="savingSeo" class="ti ti-loader ti-spin"></i>
                                            <i v-else class="ti ti-device-floppy"></i>
                                            <span>Lưu Cấu Hình Meta Box SEO</span>
                                        </button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- ============================================================= -->
        <!-- TAB 3: CÀI ĐẶT TRACKING PIXELS & TEST FACEBOOK CAPI -->
        <!-- ============================================================= -->
        <div v-if="currentTab === 'tracking'" class="tab-pane active">
            <div class="row g-4">
                <!-- Cột Trái: Cấu Hình Pixel IDs & Token -->
                <div class="col-12 col-lg-7">
                    <div class="card border-0 shadow-sm">
                        <div class="card-header bg-white border-bottom p-3">
                            <h4 class="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                <i class="ti ti-target text-primary"></i>
                                Cấu Hình Mã Đo Lường Chuyển Đổi (Tracking Pixels)
                            </h4>
                            <div class="text-secondary small">Tích hợp sẵn Google Analytics 4, GTM và Facebook Conversion API (Server-Side)</div>
                        </div>

                        <div class="card-body p-3 p-md-4">
                            <form @submit.prevent="saveTrackingSettings">
                                <!-- Switch Kích hoạt -->
                                <div class="form-check form-switch mb-4 p-3 bg-light rounded border">
                                    <input
                                        v-model="trackingForm.enabled"
                                        class="form-check-input"
                                        type="checkbox"
                                        id="trackingSwitch"
                                        style="width: 2.5em; height: 1.3em;"
                                    />
                                    <label class="form-check-label fw-bold text-dark ms-2" for="trackingSwitch">
                                        Kích hoạt toàn bộ mã đo lường trên hệ thống MER & Frontend Web App
                                    </label>
                                </div>

                                <!-- GA4 -->
                                <div class="mb-3">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">
                                        Google Analytics 4 (GA4 Measurement ID)
                                    </label>
                                    <div class="input-group">
                                        <span class="input-group-text bg-light"><i class="ti ti-brand-google-analytics text-warning"></i></span>
                                        <input
                                            v-model="trackingForm.ga4_id"
                                            type="text"
                                            class="form-control font-monospace"
                                            placeholder="G-XXXXXXXXXX"
                                        />
                                    </div>
                                    <div class="form-text small">Thu thập số liệu truy cập và sự kiện người dùng theo chuẩn Google Analytics 4.</div>
                                </div>

                                <!-- GTM -->
                                <div class="mb-3">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">
                                        Google Tag Manager (GTM Container ID)
                                    </label>
                                    <div class="input-group">
                                        <span class="input-group-text bg-light"><i class="ti ti-tag text-cyan"></i></span>
                                        <input
                                            v-model="trackingForm.gtm_id"
                                            type="text"
                                            class="form-control font-monospace"
                                            placeholder="GTM-XXXXXXX"
                                        />
                                    </div>
                                    <div class="form-text small">Quản lý toàn bộ thẻ tiếp thị tập trung không cần can thiệp mã nguồn.</div>
                                </div>

                                <!-- FB Pixel ID -->
                                <div class="mb-3">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">
                                        Facebook Pixel ID
                                    </label>
                                    <div class="input-group">
                                        <span class="input-group-text bg-light"><i class="ti ti-brand-facebook text-primary"></i></span>
                                        <input
                                            v-model="trackingForm.fb_pixel_id"
                                            type="text"
                                            class="form-control font-monospace"
                                            placeholder="Ví dụ: 123456789012345"
                                        />
                                    </div>
                                    <div class="form-text small">Phục vụ theo dõi hành vi mua hàng và tối ưu chiến dịch Facebook Ads / Zalo Ads.</div>
                                </div>

                                <!-- FB CAPI Token -->
                                <div class="mb-3">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">
                                        Facebook Conversion API (CAPI Server-Side Access Token)
                                    </label>
                                    <textarea
                                        v-model="trackingForm.fb_capi_token"
                                        class="form-control font-monospace small"
                                        rows="3"
                                        placeholder="Nhập Access Token dài từ Trình quản lý sự kiện Facebook (Meta Events Manager)..."
                                    ></textarea>
                                    <div class="form-text small">Bắn sự kiện trực tiếp từ Server MER lên Meta, bỏ qua hoàn toàn các trình chặn quảng cáo (AdBlockers).</div>
                                </div>

                                <!-- FB CAPI Test Event Code -->
                                <div class="mb-4">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">
                                        Mã Thử Nghiệm Facebook CAPI (Test Event Code)
                                    </label>
                                    <input
                                        v-model="trackingForm.fb_capi_test_code"
                                        type="text"
                                        class="form-control font-monospace"
                                        placeholder="Ví dụ: TEST12345 (để trống khi chạy thật)"
                                    />
                                    <div class="form-text small">Dùng để test nhận dữ liệu trong tab Thử nghiệm sự kiện của Meta Business Suite.</div>
                                </div>

                                <button
                                    type="submit"
                                    class="btn btn-primary fw-semibold d-flex align-items-center gap-2 shadow-sm"
                                    :disabled="savingTracking"
                                >
                                    <i v-if="savingTracking" class="ti ti-loader ti-spin"></i>
                                    <i v-else class="ti ti-device-floppy"></i>
                                    <span>Lưu Cấu Hình Tracking Pixels</span>
                                </button>
                            </form>
                        </div>
                    </div>
                </div>

                <!-- Cột Phải: Bộ Công Cụ Test Facebook CAPI Trực Tiếp -->
                <div class="col-12 col-lg-5">
                    <div class="card border-0 shadow-sm">
                        <div class="card-header bg-white border-bottom p-3">
                            <h4 class="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                <i class="ti ti-send text-indigo"></i>
                                Trình Bắn Test Event Facebook CAPI Server-Side
                            </h4>
                            <div class="text-secondary small">Kiểm tra kết nối và gửi sự kiện chuyển đổi thử nghiệm lên Facebook Graph API</div>
                        </div>

                        <div class="card-body p-3 p-md-4">
                            <form @submit.prevent="dispatchCapiTest">
                                <div class="mb-3">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Tên Sự Kiện (Event Name)</label>
                                    <select v-model="capiTest.event_name" class="form-select">
                                        <option value="PageView">PageView (Xem trang)</option>
                                        <option value="ViewContent">ViewContent (Xem sản phẩm)</option>
                                        <option value="AddToCart">AddToCart (Thêm vào giỏ hàng)</option>
                                        <option value="InitiateCheckout">InitiateCheckout (Bắt đầu thanh toán)</option>
                                        <option value="Purchase">Purchase (Mua hàng thành công)</option>
                                        <option value="Contact">Contact (Khách liên hệ)</option>
                                    </select>
                                </div>

                                <div class="mb-3">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Giá Trị Chuyển Đổi (VNĐ)</label>
                                    <input
                                        v-model.number="capiTest.value"
                                        type="number"
                                        class="form-control font-monospace"
                                        min="0"
                                        placeholder="500000"
                                    />
                                </div>

                                <div class="mb-4">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Email Khách Hàng (Test Hash SHA256)</label>
                                    <input
                                        v-model="capiTest.email"
                                        type="email"
                                        class="form-control"
                                        placeholder="test@linhkienanhmap.shop"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    class="btn btn-indigo w-100 fw-semibold d-flex align-items-center justify-content-center gap-2 shadow-sm"
                                    :disabled="sendingCapi"
                                    style="background-color: #6366f1; color: white;"
                                >
                                    <i v-if="sendingCapi" class="ti ti-loader ti-spin"></i>
                                    <i v-else class="ti ti-rocket"></i>
                                    <span>Bắn Test Sự Kiện Lên Facebook</span>
                                </button>
                            </form>

                            <!-- Kết quả phản hồi CAPI -->
                            <div v-if="capiResponse" class="mt-4 p-3 rounded border bg-light-subtle">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="fw-bold small text-uppercase text-secondary">Kết Quả Phản Hồi:</span>
                                    <span class="badge" :class="capiResponse.status === 'success' ? 'bg-success' : 'bg-danger'">
                                        {{ capiResponse.status === 'success' ? 'Thành công (200)' : 'Lỗi kết nối' }}
                                    </span>
                                </div>
                                <pre class="p-2 bg-dark text-light rounded small mb-0 font-monospace" style="max-height: 200px; overflow-y: auto;">{{ JSON.stringify(capiResponse, null, 2) }}</pre>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { routeUrl } from '../../services/merAdminClient';

interface StatsGroup {
    total: number;
    has_uuid: number;
    has_slug?: number;
}

interface PageData {
    stats?: {
        products?: StatsGroup;
        posts?: StatsGroup;
        orders?: StatsGroup;
    };
    tracking?: {
        enabled: boolean;
        ga4_id?: string;
        gtm_id?: string;
        fb_pixel_id?: string;
        fb_capi_token?: string;
        fb_capi_test_code?: string;
    };
}

const props = defineProps<{
    meta?: Record<string, unknown>;
    data?: PageData;
}>();

const currentTab = ref('identities');
const loading = ref(false);
const standardizing = ref(false);
const inspecting = ref(false);
const savingSeo = ref(false);
const savingTracking = ref(false);
const sendingCapi = ref(false);

const alertMessage = ref('');
const alertType = ref('success');

const stats = reactive(props.data?.stats || {
    products: { total: 0, has_uuid: 0, has_slug: 0 },
    posts: { total: 0, has_uuid: 0, has_slug: 0 },
    orders: { total: 0, has_uuid: 0 },
});

const filter = reactive({
    type: 'all',
    keyword: '',
    status: 'all',
    page: 1,
});

const productsData = ref<{ data: any[]; total: number; current_page: number; last_page: number } | null>(null);
const postsData = ref<{ data: any[]; total: number; current_page: number; last_page: number } | null>(null);
const ordersData = ref<{ data: any[]; total: number; current_page: number; last_page: number } | null>(null);

// Tab 2 Inspector state
const inspectorTarget = reactive({
    type: 'product',
    id: '',
});
const currentInspection = ref<any>(null);
const seoForm = reactive({
    seo_title: '',
    seo_description: '',
    canonical_url: '',
    robots: 'index, follow',
    seo_image: '',
});

const seoTitleLength = computed(() => seoForm.seo_title.length);
const seoDescLength = computed(() => seoForm.seo_description.length);

// Tab 3 Tracking state
const trackingForm = reactive({
    enabled: props.data?.tracking?.enabled ?? true,
    ga4_id: props.data?.tracking?.ga4_id ?? '',
    gtm_id: props.data?.tracking?.gtm_id ?? '',
    fb_pixel_id: props.data?.tracking?.fb_pixel_id ?? '',
    fb_capi_token: props.data?.tracking?.fb_capi_token ?? '',
    fb_capi_test_code: props.data?.tracking?.fb_capi_test_code ?? '',
});

const capiTest = reactive({
    event_name: 'ViewContent',
    value: 350000,
    email: 'khachhang@linhkienanhmap.shop',
});
const capiResponse = ref<any>(null);

function showAlert(msg: string, type: 'success' | 'danger' | 'warning' = 'success') {
    alertMessage.value = msg;
    alertType.value = type;
}

function formatCurrency(val?: number) {
    return new Intl.NumberFormat('vi-VN').format(val || 0);
}

function copyText(str: string) {
    if (!str) return;
    navigator.clipboard.writeText(str);
    showAlert(`Đã sao chép: ${str}`, 'success');
}

// Fetch all entities for Tab 1
async function fetchEntities() {
    loading.value = true;
    try {
        const query = new URLSearchParams({
            type: filter.type,
            keyword: filter.keyword,
            filter: filter.status,
            page: String(filter.page),
        });

        const res = await fetch(`${routeUrl('mer.seo-tracking.data')}?${query.toString()}`, {
            headers: { Accept: 'application/json' },
        });
        const json = await res.json();
        if (json.status === 'success' && json.data) {
            productsData.value = json.data.products;
            postsData.value = json.data.posts;
            ordersData.value = json.data.orders;
            if (json.data.stats) {
                Object.assign(stats, json.data.stats);
            }
        }
    } catch (e) {
        console.error('Lỗi tải dữ liệu định danh:', e);
    } finally {
        loading.value = false;
    }
}

// Trigger Auto-Standardize All
async function triggerStandardizeAll() {
    if (!confirm('Bạn có chắc chắn muốn quét và tự động chuẩn hóa ID, UUID, Slug và Meta Box SEO cho toàn bộ Sản phẩm, Bài viết và Đơn hàng?')) {
        return;
    }

    standardizing.value = true;
    try {
        const res = await fetch(routeUrl('mer.seo-tracking.standardize'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
            },
            body: JSON.stringify({ force: false }),
        });
        const json = await res.json();
        if (json.status === 'success') {
            showAlert('🎉 ' + json.message, 'success');
            if (json.summary) {
                Object.assign(stats, json.summary);
            }
            fetchEntities();
        } else {
            showAlert('Lỗi chuẩn hóa: ' + (json.message || 'Không xác định'), 'danger');
        }
    } catch (e) {
        showAlert('Lỗi máy chủ khi chạy chuẩn hóa: ' + String(e), 'danger');
    } finally {
        standardizing.value = false;
    }
}

// Inspect an entity
async function inspectEntity(type: string, id: string | number) {
    inspectorTarget.type = type;
    inspectorTarget.id = String(id);
    currentTab.value = 'inspector';
    await loadInspectorData();
}

async function loadInspectorData() {
    if (!inspectorTarget.id) {
        showAlert('Vui lòng nhập ID hoặc UUID cần soi!', 'warning');
        return;
    }

    inspecting.value = true;
    try {
        const query = new URLSearchParams({
            type: inspectorTarget.type,
            id: inspectorTarget.id,
        });

        const res = await fetch(`${routeUrl('mer.seo-tracking.inspect')}?${query.toString()}`, {
            headers: { Accept: 'application/json' },
        });
        const json = await res.json();
        if (json.status === 'success') {
            currentInspection.value = json;
            seoForm.seo_title = json.seo.seo_title || '';
            seoForm.seo_description = json.seo.seo_description || '';
            seoForm.canonical_url = json.seo.canonical_url || '';
            seoForm.robots = json.seo.robots || 'index, follow';
            seoForm.seo_image = json.seo.seo_image || '';
        } else {
            showAlert(json.message || 'Không tìm thấy thực thể!', 'danger');
        }
    } catch (e) {
        showAlert('Lỗi soi SEO: ' + String(e), 'danger');
    } finally {
        inspecting.value = false;
    }
}

// Save Meta Box SEO Data
async function saveSeoData() {
    if (!currentInspection.value) return;

    savingSeo.value = true;
    try {
        const res = await fetch(routeUrl('mer.seo-tracking.update'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
            },
            body: JSON.stringify({
                type: inspectorTarget.type,
                id: inspectorTarget.id,
                ...seoForm,
            }),
        });
        const json = await res.json();
        if (json.status === 'success') {
            showAlert('✅ Đã lưu Meta Box SEO và cập nhật Schema Rich Snippets thành công!', 'success');
            await loadInspectorData();
            fetchEntities();
        } else {
            showAlert('Lỗi: ' + (json.message || 'Không lưu được'), 'danger');
        }
    } catch (e) {
        showAlert('Lỗi lưu SEO: ' + String(e), 'danger');
    } finally {
        savingSeo.value = false;
    }
}

// Save Tracking Settings
async function saveTrackingSettings() {
    savingTracking.value = true;
    try {
        const res = await fetch(routeUrl('mer.seo-tracking.tracking-settings'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
            },
            body: JSON.stringify(trackingForm),
        });
        const json = await res.json();
        if (json.status === 'success') {
            showAlert('✅ ' + json.message, 'success');
        } else {
            showAlert('Lỗi cập nhật cấu hình: ' + (json.message || ''), 'danger');
        }
    } catch (e) {
        showAlert('Lỗi lưu cài đặt tracking: ' + String(e), 'danger');
    } finally {
        savingTracking.value = false;
    }
}

// Dispatch CAPI Test Event
async function dispatchCapiTest() {
    sendingCapi.value = true;
    capiResponse.value = null;
    try {
        const res = await fetch(routeUrl('mer.seo-tracking.facebook-capi'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
            },
            body: JSON.stringify({
                event_name: capiTest.event_name,
                custom_data: {
                    currency: 'VND',
                    value: capiTest.value,
                },
                user_data: {
                    em: capiTest.email,
                },
            }),
        });
        const json = await res.json();
        capiResponse.value = json;
        if (json.status === 'success') {
            showAlert('🚀 Bắn sự kiện Facebook CAPI thành công!', 'success');
        } else {
            showAlert('Cảnh báo từ Facebook CAPI: ' + (json.data?.error || json.message || 'Thất bại'), 'warning');
        }
    } catch (e) {
        capiResponse.value = { status: 'error', error: String(e) };
        showAlert('Lỗi gọi Facebook CAPI: ' + String(e), 'danger');
    } finally {
        sendingCapi.value = false;
    }
}

onMounted(() => {
    // Check URL parameters for direct deep-linking
    const urlParams = new URLSearchParams(window.location.search);
    const targetId = urlParams.get('id');
    const targetType = urlParams.get('type');

    if (targetId) {
        inspectorTarget.id = targetId;
        if (targetType) inspectorTarget.type = targetType;
        currentTab.value = 'inspector';
        loadInspectorData();
    } else {
        fetchEntities();
    }
});
</script>

<style scoped>
.font-monospace {
    font-family: SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace !important;
}
.select-all {
    user-select: all;
}
.mer-seo-tracking-page .nav-pills .nav-link {
    color: #4b5563;
    border-radius: 6px;
    transition: all 0.2s ease;
}
.mer-seo-tracking-page .nav-pills .nav-link.active {
    background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
    color: #ffffff;
    box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.2);
}
</style>
