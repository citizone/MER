<template>
    <div class="mer-settings-page">
        <!-- TIÊU ĐỀ TRANG -->
        <div class="card mb-3 shadow-sm border-0 bg-primary-lt">
            <div class="card-body py-3">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div class="d-flex align-items-center">
                        <span class="avatar rounded-circle bg-primary text-white me-3 shadow-sm">
                            <i class="ti ti-settings fs-2"></i>
                        </span>
                        <div>
                            <h3 class="card-title mb-0 fw-bold">{{ t('mer_system_settings_title', 'Cài Đặt và Quản Trị Hệ Thống MER') }}</h3>
                            <p class="text-secondary small mb-0">
                                {{ t('mer_system_settings_desc', 'Quản lý phân quyền bật/tắt toàn diện các module, số lượng tải dữ liệu, truy vấn và bảo mật API.') }}
                            </p>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <MerButton
                            type="button"
                            variant="primary"
                            icon="ti ti-device-floppy"
                            :loading="saving"
                            custom-class="shadow-sm px-4"
                            @click="submit"
                        >
                            {{ t('save_settings', 'Lưu Toàn Bộ Cấu Hình') }}
                        </MerButton>
                        <a :href="routes['mer.dashboard']" class="btn btn-outline-secondary">
                            <i class="ti ti-arrow-left me-1"></i>{{ t('dashboard', 'Bảng điều khiển') }}
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <!-- TABS ĐIỀU HƯỚNG CÀI ĐẶT -->
        <div class="card shadow-sm border-0">
            <div class="card-header p-2 bg-body">
                <ul class="nav nav-tabs card-header-tabs gap-2" role="tablist">
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold"
                            :class="{ active: activeTab === 'modules' }"
                            @click="activeTab = 'modules'"
                        >
                            <i class="ti ti-toggle-right me-1 fs-3 text-primary"></i>
                            {{ t('tab_modules_toggle', 'Bật / Tắt Các Chức Năng (Modules)') }}
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold"
                            :class="{ active: activeTab === 'pagination' }"
                            @click="activeTab = 'pagination'"
                        >
                            <i class="ti ti-adjustments me-1 fs-3 text-cyan"></i>
                            {{ t('tab_pagination_limits', 'Phân Trang và Giới Hạn Truy Vấn') }}
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold"
                            :class="{ active: activeTab === 'api' }"
                            @click="activeTab = 'api'"
                        >
                            <i class="ti ti-shield-lock me-1 fs-3 text-warning"></i>
                            {{ t('tab_api_security', 'Bảo Mật API và Subdomain') }}
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold"
                            :class="{ active: activeTab === 'logs' }"
                            @click="activeTab = 'logs'"
                        >
                            <i class="ti ti-file-text me-1 fs-3 text-danger"></i>
                            {{ t('tab_logs_cors', 'Nhật Ký và CORS') }}
                        </button>
                    </li>
                </ul>
            </div>

            <div class="card-body p-4">
                <form @submit.prevent="submit">
                    <!-- TAB 1: BẬT / TẮT TOÀN BỘ CHỨC NĂNG -->
                    <div v-show="activeTab === 'modules'">
                        <div class="row g-4">
                            <div class="col-12">
                                <div class="alert alert-info d-flex align-items-center mb-0">
                                    <i class="ti ti-info-circle fs-2 me-2"></i>
                                    <div>
                                        {{ t('modules_alert_desc', 'Bật hoặc tắt linh hoạt từng thành phần độc lập trong Plugin MER. Khi tắt một module, hệ thống sẽ tạm dừng tiến trình cron và ẩn các endpoint tương ứng nhằm tối ưu RAM và CPU.') }}
                                    </div>
                                </div>
                            </div>

                            <!-- Nhóm 1: API & Dữ liệu -->
                            <div class="col-md-6">
                                <div class="card h-100 border bg-light-subtle">
                                    <div class="card-header py-2 bg-white">
                                        <h4 class="card-title mb-0 text-primary"><i class="ti ti-api me-2"></i>{{ t('module_group_api_data', 'Dịch Vụ API và Nhập Dữ Liệu') }}</h4>
                                    </div>
                                    <div class="card-body">
                                        <div class="mb-3 d-flex align-items-center justify-content-between p-2 rounded bg-white border">
                                            <div>
                                                <div class="fw-bold text-dark">{{ t('module_api_title', 'MER RESTful API Engine v2') }}</div>
                                                <div class="text-secondary small">{{ t('module_api_desc', 'Cung cấp API cho App Mobile, Webhooks và đối tác thứ ba.') }}</div>
                                            </div>
                                            <label class="form-check form-switch m-0">
                                                <input v-model="form.api_enabled" class="form-check-input" type="checkbox">
                                            </label>
                                        </div>

                                        <div class="mb-3 d-flex align-items-center justify-content-between p-2 rounded bg-white border">
                                            <div>
                                                <div class="fw-bold text-dark">{{ t('module_fast_import_title', 'Nhập nhanh Fast Import AI') }}</div>
                                                <div class="text-secondary small">{{ t('module_fast_import_desc', 'Tự động phân tích link bài viết và trích xuất hình ảnh, thông số kỹ thuật.') }}</div>
                                            </div>
                                            <label class="form-check form-switch m-0">
                                                <input v-model="form.fast_import_enabled" class="form-check-input" type="checkbox">
                                            </label>
                                        </div>

                                        <div class="d-flex align-items-center justify-content-between p-2 rounded bg-white border">
                                            <div>
                                                <div class="fw-bold text-dark">{{ t('module_affiliate_title', 'Hệ thống Tiếp thị liên kết (MER Affiliate)') }}</div>
                                                <div class="text-secondary small">{{ t('module_affiliate_desc', 'Tính toán hoa hồng đa cấp, xếp hạng huy hiệu và ví tích lũy.') }}</div>
                                            </div>
                                            <label class="form-check form-switch m-0">
                                                <input v-model="form.affiliate_enabled" class="form-check-input" type="checkbox">
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Nhóm 2: Crawler & Đồng bộ -->
                            <div class="col-md-6">
                                <div class="card h-100 border bg-light-subtle">
                                    <div class="card-header py-2 bg-white">
                                        <h4 class="card-title mb-0 text-cyan"><i class="ti ti-spider me-2"></i>{{ t('module_group_crawler_cron', 'Tự Động Cào Dữ Liệu và Cron') }}</h4>
                                    </div>
                                    <div class="card-body">
                                        <div class="mb-3 d-flex align-items-center justify-content-between p-2 rounded bg-white border">
                                            <div>
                                                <div class="fw-bold text-dark">{{ t('module_shopcom_title', 'Thu thập dữ liệu Shopcom (Shopcom Cron)') }}</div>
                                                <div class="text-secondary small">{{ t('module_shopcom_desc', 'Tự động cập nhật sản phẩm, tồn kho và chuẩn hóa giá tiền từ shopcom.vn.') }}</div>
                                            </div>
                                            <label class="form-check form-switch m-0">
                                                <input v-model="form.scrape_shopcom_enabled" class="form-check-input" type="checkbox">
                                            </label>
                                        </div>

                                        <div class="mb-3 d-flex align-items-center justify-content-between p-2 rounded bg-white border">
                                            <div>
                                                <div class="fw-bold text-dark">{{ t('module_wifipro_title', 'Thu thập thiết bị Wifipro (Wifipro Cron)') }}</div>
                                                <div class="text-secondary small">{{ t('module_wifipro_desc', 'Cào thiết bị mạng, SEO Meta và thư viện ảnh từ wifiprovn.com.') }}</div>
                                            </div>
                                            <label class="form-check form-switch m-0">
                                                <input v-model="form.scrape_wifipro_enabled" class="form-check-input" type="checkbox">
                                            </label>
                                        </div>

                                        <div class="d-flex align-items-center justify-content-between p-2 rounded bg-white border">
                                            <div>
                                                <div class="fw-bold text-dark">{{ t('module_scraper_title', 'Crawler Nội dung tổng hợp (Content Scraper)') }}</div>
                                                <div class="text-secondary small">{{ t('module_scraper_desc', 'Cào tin tức, công nghệ và bài viết blog tự động theo nguồn RSS/HTML.') }}</div>
                                            </div>
                                            <label class="form-check form-switch m-0">
                                                <input v-model="form.scrape_content_enabled" class="form-check-input" type="checkbox">
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Nhóm 3: Chuẩn hóa & Tối ưu SEO -->
                            <div class="col-12">
                                <div class="card border bg-light-subtle">
                                    <div class="card-header py-2 bg-white">
                                        <h4 class="card-title mb-0 text-success"><i class="ti ti-wand me-2"></i>{{ t('module_group_seo_opt', 'Tự Động Chuẩn Hóa Cấu Trúc và SEO') }}</h4>
                                    </div>
                                    <div class="card-body">
                                        <div class="row g-3">
                                            <div class="col-md-4">
                                                <div class="d-flex align-items-center justify-content-between p-2 rounded bg-white border h-100">
                                                    <div>
                                                        <div class="fw-bold text-dark">{{ t('module_organize_categories_title', 'Chuẩn hóa Cây Danh Mục') }}</div>
                                                        <div class="text-secondary small">{{ t('module_organize_categories_desc', 'Gán icon, ảnh đại diện và SEO meta danh mục.') }}</div>
                                                    </div>
                                                    <label class="form-check form-switch m-0 ms-2">
                                                        <input v-model="form.organize_categories_enabled" class="form-check-input" type="checkbox">
                                                    </label>
                                                </div>
                                            </div>
                                            <div class="col-md-4">
                                                <div class="d-flex align-items-center justify-content-between p-2 rounded bg-white border h-100">
                                                    <div>
                                                        <div class="fw-bold text-dark">{{ t('module_organize_products_title', 'Tối ưu Sản Phẩm và SEO') }}</div>
                                                        <div class="text-secondary small">{{ t('module_organize_products_desc', 'Tự động gắn thương hiệu, thẻ tag và ảnh thumbnail.') }}</div>
                                                    </div>
                                                    <label class="form-check form-switch m-0 ms-2">
                                                        <input v-model="form.organize_products_enabled" class="form-check-input" type="checkbox">
                                                    </label>
                                                </div>
                                            </div>
                                            <div class="col-md-4">
                                                <div class="d-flex align-items-center justify-content-between p-2 rounded bg-white border h-100">
                                                    <div>
                                                        <div class="fw-bold text-dark">{{ t('module_dedup_collections_title', 'Khử Trùng Bộ Sưu Tập') }}</div>
                                                        <div class="text-secondary small">{{ t('module_dedup_collections_desc', 'Hợp nhất các bộ sưu tập bị lặp tên, giữ 1 bản canonical.') }}</div>
                                                    </div>
                                                    <label class="form-check form-switch m-0 ms-2">
                                                        <input v-model="form.deduplicate_collections_enabled" class="form-check-input" type="checkbox">
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- TAB 2: PHÂN TRANG VÀ GIỚI HẠN TRUY VẤN -->
                    <div v-show="activeTab === 'pagination'">
                        <div class="row g-3">
                            <div class="col-md-6">
                                <div class="card border p-3 h-100">
                                    <label class="form-label fw-bold">
                                        <i class="ti ti-list-numbers me-1 text-primary"></i>
                                        {{ t('default_items_per_page_label', 'Số lượng item khi tải mỗi trang Admin (Default Items Per Page)') }}
                                    </label>
                                    <select v-model.number="form.default_items_per_page" class="form-select">
                                        <option :value="10">{{ t('items_per_page_10', '10 mục / trang (Tải cực nhanh)') }}</option>
                                        <option :value="15">{{ t('items_per_page_15', '15 mục / trang (Mặc định)') }}</option>
                                        <option :value="20">{{ t('items_per_page_20', '20 mục / trang') }}</option>
                                        <option :value="50">{{ t('items_per_page_50', '50 mục / trang (Nhiều dữ liệu)') }}</option>
                                        <option :value="100">{{ t('items_per_page_100', '100 mục / trang (Quản lý hàng loạt)') }}</option>
                                    </select>
                                    <div class="form-hint text-muted mt-2">
                                        {{ t('default_items_per_page_hint', 'Áp dụng làm giá trị phân trang mặc định cho các bảng quản trị: Endpoints, API Keys, Logs, Orders, Nguồn Cron và Danh sách sản phẩm.') }}
                                    </div>
                                </div>
                            </div>

                            <div class="col-md-6">
                                <div class="card border p-3 h-100">
                                    <label class="form-label fw-bold">
                                        <i class="ti ti-database-search me-1 text-cyan"></i>
                                        {{ t('max_query_limit_label', 'Giới hạn truy vấn tối đa mỗi lượt Admin (Max Query Limit)') }}
                                    </label>
                                    <select v-model.number="form.max_query_limit" class="form-select">
                                        <option :value="50">{{ t('max_limit_50', 'Tối đa 50 bản ghi') }}</option>
                                        <option :value="100">{{ t('max_limit_100', 'Tối đa 100 bản ghi') }}</option>
                                        <option :value="200">{{ t('max_limit_200', 'Tối đa 200 bản ghi (Tiêu chuẩn)') }}</option>
                                        <option :value="500">{{ t('max_limit_500', 'Tối đa 500 bản ghi') }}</option>
                                        <option :value="1000">{{ t('max_limit_1000', 'Tối đa 1.000 bản ghi (Báo cáo lớn)') }}</option>
                                    </select>
                                    <div class="form-hint text-muted mt-2">
                                        {{ t('max_query_limit_hint', 'Ngăn ngừa request quá lớn làm tràn bộ nhớ PHP RAM hoặc nghẽn cơ sở dữ liệu MySQL khi người dùng xuất Excel hoặc lọc dữ liệu.') }}
                                    </div>
                                </div>
                            </div>

                            <!-- MỤC MỚI: CẤU HÌNH API LIMIT -->
                            <div class="col-md-6">
                                <div class="card border p-3 border-primary-subtle bg-primary-lt h-100">
                                    <label class="form-label fw-bold text-primary">
                                        <i class="ti ti-api me-1"></i>
                                        {{ t('api_default_limit_label', 'Số lượng item tải mặc định cho API (Default API Limit)') }}
                                    </label>
                                    <select v-model.number="form.api_default_limit" class="form-select border-primary">
                                        <option :value="10">{{ t('limit_10_req', '10 mục / request') }}</option>
                                        <option :value="15">{{ t('limit_15_req', '15 mục / request') }}</option>
                                        <option :value="20">{{ t('limit_20_req', '20 mục / request (Khuyên dùng chuẩn REST)') }}</option>
                                        <option :value="30">{{ t('limit_30_req', '30 mục / request') }}</option>
                                        <option :value="50">{{ t('limit_50_req', '50 mục / request') }}</option>
                                        <option :value="100">{{ t('limit_100_req', '100 mục / request') }}</option>
                                    </select>
                                    <div class="form-hint text-dark mt-2">
                                        {{ t('api_default_limit_hint', 'Áp dụng khi Ứng dụng/Mobile/Đối tác gọi API (Sản phẩm, Đơn hàng, Bài viết...) mà không truyền tham số limit hoặc per_page.') }}
                                    </div>
                                </div>
                            </div>

                            <div class="col-md-6">
                                <div class="card border p-3 border-danger-subtle bg-danger-lt h-100">
                                    <label class="form-label fw-bold text-danger">
                                        <i class="ti ti-shield-lock me-1"></i>
                                        {{ t('api_max_limit_label', 'Giới hạn số item tối đa cho API (Max API Limit)') }}
                                    </label>
                                    <select v-model.number="form.api_max_limit" class="form-select border-danger">
                                        <option :value="50">{{ t('max_50_req', 'Tối đa 50 bản ghi / lượt gọi') }}</option>
                                        <option :value="100">{{ t('max_100_req', 'Tối đa 100 bản ghi / lượt gọi') }}</option>
                                        <option :value="200">{{ t('max_200_req', 'Tối đa 200 bản ghi / lượt gọi (Khuyên dùng)') }}</option>
                                        <option :value="500">{{ t('max_500_req', 'Tối đa 500 bản ghi / lượt gọi') }}</option>
                                        <option :value="1000">{{ t('max_1000_req', 'Tối đa 1.000 bản ghi / lượt gọi') }}</option>
                                    </select>
                                    <div class="form-hint text-dark mt-2">
                                        {{ t('api_max_limit_hint', 'Ngăn chặn bot hoặc client truyền limit lớn gây quá tải CPU và cạn kiệt bộ nhớ RAM server.') }}
                                    </div>
                                </div>
                            </div>

                            <div class="col-md-12">
                                <div class="card border p-3">
                                    <label class="form-label fw-bold">
                                        <i class="ti ti-shield-check me-1 text-warning"></i>
                                        {{ t('api_rate_limit_label', 'Giới hạn tần suất gọi API (Rate Limit)') }}
                                    </label>
                                    <div class="input-group">
                                        <input v-model.number="form.api_rate_limit" type="number" min="1" max="10000" class="form-control" required>
                                        <span class="input-group-text">{{ t('requests_per_minute', 'lượt / phút') }}</span>
                                    </div>
                                    <div class="form-hint text-muted mt-2">
                                        {{ t('api_rate_limit_hint', 'Giới hạn số lượt gọi API trên mỗi IP hoặc Token để chống spam, chống tấn công DDoS.') }}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- TAB 3: BẢO MẬT API & SUBDOMAIN -->
                    <div v-show="activeTab === 'api'">
                        <div class="row g-3">
                            <div class="col-md-6">
                                <div class="card border p-3">
                                    <label class="form-label fw-bold required">{{ t('ten_mien_phu_api_subdomain', 'Tên miền phụ API (Subdomain)') }}</label>
                                    <div class="input-group">
                                        <span class="input-group-text bg-light"><i class="ti ti-world"></i></span>
                                        <input v-model="form.api_subdomain" type="text" class="form-control font-monospace" placeholder="api.linhkienanhmap.shop" required>
                                    </div>
                                    <div class="form-hint text-muted mt-2">
                                        {{ t('api_subdomain_hint', 'Định tuyến nhanh cho endpoint v2:') }} <code>https://{{ form.api_subdomain || 'api.linhkienanhmap.shop' }}/api/v2</code>
                                    </div>
                                </div>
                            </div>

                            <div class="col-md-6">
                                <div class="card border p-3">
                                    <label class="form-label fw-bold required">{{ t('khoa_bi_mat_mer_api_system_secret_key', 'Khóa bí mật MER API (System Secret Key)') }}</label>
                                    <div class="input-group">
                                        <span class="input-group-text bg-light"><i class="ti ti-key"></i></span>
                                        <input v-model="form.api_secret_key" type="text" class="form-control font-monospace" required>
                                        <button type="button" class="btn btn-outline-secondary" @click="generateKey">
                                            <i class="ti ti-refresh me-1"></i>{{ t('generate_new', 'Tạo mới') }}
                                        </button>
                                    </div>
                                    <div class="form-hint text-muted mt-2">{{ t('api_secret_key_hint', 'Dùng để ký xác thực nội bộ qua header X-MER-API-KEY.') }}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- TAB 4: NHẬT KÝ & CORS -->
                    <div v-show="activeTab === 'logs'">
                        <div class="row g-3">
                            <div class="col-md-6">
                                <div class="card border p-3">
                                    <label class="form-label fw-bold">{{ t('api_logs_title', 'Ghi Nhật Ký API (API Logs)') }}</label>
                                    <div class="mb-3">
                                        <label class="form-check form-switch mb-0">
                                            <input v-model="form.log_enabled" class="form-check-input" type="checkbox">
                                            <span class="form-check-label fw-bold">{{ t('tu_dong_ghi_log_moi_request_toi_api_v2', 'Tự động ghi Log mọi Request tới API v2') }}</span>
                                        </label>
                                    </div>
                                    <label class="form-label fw-bold required">{{ t('thoi_gian_luu_tru_nhat_ky_ngay', 'Thời gian lưu trữ nhật ký (Retention Days)') }}</label>
                                    <div class="input-group">
                                        <input v-model.number="form.log_retention_days" type="number" min="1" max="365" class="form-control" required>
                                        <span class="input-group-text">{{ t('days', 'Ngày') }}</span>
                                    </div>
                                    <div class="form-hint text-muted mt-2">{{ t('log_retention_hint', 'Log cũ hơn thời gian này sẽ được Cron tự động dọn dẹp hàng tuần.') }}</div>
                                </div>
                            </div>

                            <div class="col-md-6">
                                <div class="card border p-3">
                                    <label class="form-label fw-bold">{{ t('cors_title', 'Cấu hình CORS (Cross-Origin Resource Sharing)') }}</label>
                                    <div class="mb-3">
                                        <label class="form-label small text-secondary">{{ t('ten_mien_duoc_phep_allowed_origins', 'Tên miền được phép (Allowed Origins)') }}</label>
                                        <input v-model="form.cors_allowed_origins" type="text" class="form-control font-monospace" :placeholder="t('cors_origins_placeholder', '* hoặc https://app.linhkienanhmap.shop')">
                                    </div>
                                    <div>
                                        <label class="form-label small text-secondary">{{ t('phuong_thuc_duoc_phep_allowed_methods', 'Phương thức được phép (Allowed Methods)') }}</label>
                                        <input v-model="form.cors_allowed_methods" type="text" class="form-control font-monospace" placeholder="GET, POST, PUT, DELETE, OPTIONS">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- NÚT LƯU CẤU HÌNH -->
                    <div class="d-flex align-items-center justify-content-between mt-4 pt-3 border-top">
                        <div class="text-muted small">
                            <i class="ti ti-device-floppy me-1"></i>{{ t('save_settings_hint', 'Nhấn "Lưu cấu hình" để áp dụng ngay toàn hệ thống.') }}
                        </div>
                        <div class="d-flex align-items-center gap-2">
                            <MerButton type="submit" variant="primary" :loading="saving" icon="ti ti-check" custom-class="px-4">
                                {{ t('save_settings', 'Lưu Cấu Hình') }}
                            </MerButton>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import type { MerPageMeta } from '../../types/mer-admin';
import { settingsApi } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import MerButton from '../MerButton.vue';
import { t } from '../../services/i18n';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta.routes;

const activeTab = ref<'modules' | 'pagination' | 'api' | 'logs'>('modules');

const settings = (props.data.settings ?? {}) as Record<string, unknown>;

const form = reactive({
    api_enabled: Boolean(settings.api_enabled ?? true),
    api_subdomain: String(settings.api_subdomain ?? 'api.linhkienanhmap.shop'),
    api_rate_limit: Number(settings.api_rate_limit ?? 60),
    api_secret_key: String(settings.api_secret_key ?? ''),
    default_items_per_page: Number(settings.default_items_per_page ?? 15),
    max_query_limit: Number(settings.max_query_limit ?? 200),
    api_default_limit: Number(settings.api_default_limit ?? 20),
    api_max_limit: Number(settings.api_max_limit ?? 200),
    affiliate_enabled: Boolean(settings.affiliate_enabled ?? true),
    fast_import_enabled: Boolean(settings.fast_import_enabled ?? true),
    scrape_content_enabled: Boolean(settings.scrape_content_enabled ?? true),
    scrape_shopcom_enabled: Boolean(settings.scrape_shopcom_enabled ?? true),
    scrape_wifipro_enabled: Boolean(settings.scrape_wifipro_enabled ?? true),
    organize_categories_enabled: Boolean(settings.organize_categories_enabled ?? true),
    organize_products_enabled: Boolean(settings.organize_products_enabled ?? true),
    deduplicate_collections_enabled: Boolean(settings.deduplicate_collections_enabled ?? true),
    log_enabled: Boolean(settings.log_enabled ?? true),
    log_retention_days: Number(settings.log_retention_days ?? 30),
    cors_allowed_origins: String(settings.cors_allowed_origins ?? '*'),
    cors_allowed_methods: String(settings.cors_allowed_methods ?? 'GET, POST, PUT, DELETE, OPTIONS'),
});

const saving = ref(false);

function generateKey(): void {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = 'mer_sec_';
    for (let i = 0; i < 32; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    form.api_secret_key = result;
}

async function submit(): Promise<void> {
    saving.value = true;
    const fd = new FormData();

    fd.append('api_enabled', form.api_enabled ? '1' : '0');
    fd.append('api_subdomain', form.api_subdomain);
    fd.append('api_rate_limit', String(form.api_rate_limit));
    fd.append('api_secret_key', form.api_secret_key);

    fd.append('default_items_per_page', String(form.default_items_per_page));
    fd.append('max_query_limit', String(form.max_query_limit));
    fd.append('api_default_limit', String(form.api_default_limit));
    fd.append('api_max_limit', String(form.api_max_limit));

    fd.append('affiliate_enabled', form.affiliate_enabled ? '1' : '0');
    fd.append('fast_import_enabled', form.fast_import_enabled ? '1' : '0');
    fd.append('scrape_content_enabled', form.scrape_content_enabled ? '1' : '0');
    fd.append('scrape_shopcom_enabled', form.scrape_shopcom_enabled ? '1' : '0');
    fd.append('scrape_wifipro_enabled', form.scrape_wifipro_enabled ? '1' : '0');
    fd.append('organize_categories_enabled', form.organize_categories_enabled ? '1' : '0');
    fd.append('organize_products_enabled', form.organize_products_enabled ? '1' : '0');
    fd.append('deduplicate_collections_enabled', form.deduplicate_collections_enabled ? '1' : '0');

    fd.append('log_enabled', form.log_enabled ? '1' : '0');
    fd.append('log_retention_days', String(form.log_retention_days));
    fd.append('cors_allowed_origins', form.cors_allowed_origins);
    fd.append('cors_allowed_methods', form.cors_allowed_methods);

    const fakeForm = fd as unknown as HTMLFormElement;
    const res = await settingsApi.update(fakeForm);
    saving.value = false;

    if (res.error) {
        notifyError(res.message || t('save_settings_failed', 'Lưu cấu hình thất bại!'));
    } else {
        notifySuccess(res.message || t('save_settings_success', 'Đã lưu toàn bộ cấu hình thành công!'));
    }
}
</script>
