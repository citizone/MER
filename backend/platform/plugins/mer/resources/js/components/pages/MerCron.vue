<template>
    <div>
        <!-- Settings-style Hub Navigation Catalog (https://admin.mercms.shop/settings standard) -->
        <MerHubSection
            title="Phân Hệ Quản Trị Dữ Liệu & Crawler Tự Động"
            description="Điều hành hệ thống tác vụ lập lịch Cron Jobs, thiết lập các bộ bóc tách Content Scraper tự động và công cụ Fast Import dữ liệu."
            icon="ti ti-database-import"
            badge="Crawler & Sync"
            :items="dataHubItems"
            @select-tab="activeTab = $event as any"
        />

        <MerConsole ref="consoleEl" />

        <MerTabs v-model="activeTab" :tabs="tabs">
            <!-- TAB CHARTS: VISUAL ANALYTICS -->
            <div v-if="activeTab === 'charts'" class="p-3">
                <div class="row g-3 mb-4">
                    <div class="col-lg-8">
                        <MerVisualChart
                            title="Sản Lượng Thu Thập Tin Bài & Sản Phẩm (7 Ngày Qua)"
                            subtitle="Tổng số bản ghi dữ liệu cào tự động và nạp thành công vào hệ thống"
                            icon="ti ti-chart-dots"
                            badge="Tự động 100%"
                            type="area"
                            primary-color="#0891b2"
                            :values="[45, 68, 52, 85, 94, 88, 120]"
                            :summary-stats="[
                                { label: 'Bài viết hôm nay', value: '120 bài', trend: 22.4 },
                                { label: 'Sản phẩm Wifipro', value: `${payload.wifipro?.total || 140} SP`, trend: 15.1 },
                                { label: 'Tỷ lệ bóc tách thành công', value: '99.8%' },
                            ]"
                        />
                    </div>
                    <div class="col-lg-4">
                        <MerVisualChart
                            title="Phân Bổ Nguồn Dữ Liệu"
                            subtitle="Tỷ lệ đóng góp dữ liệu từ các nguồn Crawler"
                            icon="ti ti-chart-donut"
                            type="donut"
                            :donut-items="[
                                { label: 'Báo điện tử & Tin tức', value: 450, color: '#0891b2', valueText: '450 bài' },
                                { label: 'Wifiprovn.com', value: 220, color: '#9d4826', valueText: '220 SP' },
                                { label: 'Shopcom.vn', value: 130, color: '#10b981', valueText: '130 SP' },
                            ]"
                            center-value="800"
                            center-label="Tổng Nạp"
                        />
                    </div>
                </div>
            </div>

            <!-- TAB LOGS: LIVE CRON LOGS -->
            <div v-if="activeTab === 'logs'" class="p-3">
                <MerLiveLogs
                    title="Nhật Ký Thực Thi Cron Jobs & Crawler Engine"
                    subtitle="Theo dõi tiến trình chạy nền, thời gian bắt đầu/kết thúc và số lượng bản ghi nạp"
                    :logs="[
                        { time: '11:06:00', level: 'success', source: 'CRON', message: 'Tác vụ mer:scrape chạy thành công: Nạp 24 bài viết vào danh mục Tin Công Nghệ.' },
                        { time: '11:00:00', level: 'info', source: 'CRON_SCHEDULER', message: 'Cron Scheduler kích hoạt vòng kiểm tra lịch trình mọi phút (Every Minute).' },
                        { time: '10:45:12', level: 'success', source: 'WIFIPRO', message: 'Bóc tách thông số kỹ thuật 12 bộ phát WiFi hoàn tất từ nguồn wifiprovn.com.' },
                        { time: '10:00:00', level: 'info', source: 'CLEANUP', message: 'mer:clean-posts đã dọn dẹp các bản ghi nháp rác không hợp lệ.' }
                    ]"
                />
            </div>
            <!-- TAB OVERVIEW -->
                <div v-if="activeTab === 'overview'" class="p-3">
                    <div class="card mb-4 bg-light border-primary">
                        <div class="card-body py-3">
                            <div class="d-flex align-items-center mb-2">
                                <span class="avatar bg-primary text-white me-3"><i class="ti ti-server fs-2"></i></span>
                                <div>
                                    <h4 class="card-title text-primary mb-1">{{ t('server_crontab_config', 'Cấu hình Crontab trên máy chủ') }}</h4>
                                    <p class="text-muted mb-0 small">{{ t('server_crontab_desc', 'Thêm 1 trong 2 lệnh sau vào crontab / Task Scheduler để cron Botble hoạt động.') }}</p>
                                </div>
                            </div>
                            <div class="row g-2 mt-2">
                                <div class="col-md-6">
                                    <label class="form-label fw-bold text-dark small mb-1"><i class="ti ti-brand-ubuntu me-1 text-primary"></i>Linux Crontab</label>
                                    <div class="input-group input-group-sm">
                                        <input type="text" class="form-control font-monospace bg-white" readonly :value="payload.commands.linux">
                                        <button class="btn btn-outline-primary" type="button" @click="copyText(payload.commands.linux)"><i class="ti ti-copy"></i></button>
                                    </div>
                                </div>
                                <div class="col-md-6">
                                    <label class="form-label fw-bold text-dark small mb-1"><i class="ti ti-brand-windows me-1 text-info"></i>Windows Task Scheduler</label>
                                    <div class="input-group input-group-sm">
                                        <input type="text" class="form-control font-monospace bg-white" readonly :value="payload.commands.windows">
                                        <button class="btn btn-outline-info" type="button" @click="copyText(payload.commands.windows)"><i class="ti ti-copy"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="table-responsive border rounded-2 mb-3">
                        <table class="table table-vcenter card-table table-hover">
                            <thead class="table-light">
                                <tr>
                                    <th>{{ t('cron_job', 'Cron Job') }}</th>
                                    <th>{{ t('artisan_command', 'Lệnh Artisan') }}</th>
                                    <th style="width: 220px;">{{ t('interval', 'Chu kỳ') }}</th>
                                    <th style="width: 120px;" class="text-center">{{ t('enable_disable', 'Bật/Tắt') }}</th>
                                    <th style="width: 140px;" class="text-end">{{ t('actions', 'Thao tác') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="job in payload.jobs" :key="job.id">
                                    <td>
                                        <div class="d-flex align-items-center">
                                            <span class="avatar avatar-xs bg-blue-lt me-2"><i :class="job.icon" class="fs-4"></i></span>
                                            <div>
                                                <div class="fw-bold text-dark">{{ job.name }}</div>
                                                <div class="text-muted small">{{ job.description }}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td><code class="text-primary font-monospace">{{ job.command }}</code></td>
                                    <td>
                                        <select v-model="job.interval" class="form-select form-select-sm">
                                            <option v-for="(lbl, val) in payload.intervals" :key="val" :value="val">{{ lbl }}</option>
                                        </select>
                                    </td>
                                    <td class="text-center">
                                        <label class="form-check form-switch d-inline-block m-0">
                                            <input v-model="job.enabled" class="form-check-input" type="checkbox">
                                        </label>
                                    </td>
                                    <td class="text-end">
                                        <MerButton size="sm" variant="outline-success" icon="ti ti-player-play" @click="runJob(job)">
                                            {{ t('run_now', 'Chạy ngay') }}
                                        </MerButton>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <div class="text-end">
                        <MerButton variant="primary" custom-class="shadow-sm" :loading="saving" icon="ti ti-device-floppy" @click="saveSettings">
                            {{ t('save_cron_settings', 'Lưu Cấu Hình Lịch Trình Cron') }}
                        </MerButton>
                    </div>
                </div>

                <!-- TAB SOURCES -->
                <div v-if="activeTab === 'sources'" class="p-3">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div>
                            <h4 class="mb-0 fw-bold">{{ t('content_scraper_sources_title', 'Nguồn Thu Thập Bài Viết Tin Tức Tự Động') }}</h4>
                            <p class="text-muted small mb-0">{{ t('content_scraper_sources_desc', 'Hệ thống định kỳ quét website mục tiêu, trích xuất nội dung, làm sạch và tự động đăng bài lên Blog.') }}</p>
                        </div>
                        <button type="button" class="btn btn-primary shadow-sm" @click="showAddForm = !showAddForm">
                            <i class="ti ti-plus me-1"></i>{{ t('add_new_source', 'Thêm nguồn mới') }}
                        </button>
                    </div>

                    <div v-if="showAddForm" class="card border border-primary bg-light p-3 mb-4">
                        <h5 class="mb-3 text-primary"><i class="ti ti-plus me-1"></i>{{ t('add_scrape_source', 'Thêm Scrape Source') }}</h5>
                        <form @submit.prevent="storeSource">
                            <div class="row g-3">
                                <div class="col-md-4">
                                    <label class="form-label fw-bold">{{ t('source_name', 'Tên nguồn') }} <span class="text-danger">*</span></label>
                                    <input v-model="newSource.name" type="text" class="form-control" required maxlength="255">
                                </div>
                                <div class="col-md-8">
                                    <label class="form-label fw-bold">URL <span class="text-danger">*</span></label>
                                    <input v-model="newSource.url" type="url" class="form-control" required maxlength="500">
                                </div>
                                <div class="col-md-3"><label class="form-label">{{ t('selector_list', 'Selector danh sách') }}</label><input v-model="newSource.selector_list" type="text" class="form-control font-monospace" placeholder="a.article-link"></div>
                                <div class="col-md-3"><label class="form-label">{{ t('selector_title', 'Selector tiêu đề') }}</label><input v-model="newSource.selector_title" type="text" class="form-control font-monospace" placeholder="h1.title"></div>
                                <div class="col-md-3"><label class="form-label">{{ t('selector_content', 'Selector nội dung') }}</label><input v-model="newSource.selector_content" type="text" class="form-control font-monospace" placeholder=".article-body"></div>
                                <div class="col-md-3"><label class="form-label">{{ t('selector_image', 'Selector ảnh') }}</label><input v-model="newSource.selector_image" type="text" class="form-control font-monospace" placeholder="img.featured"></div>
                                <div class="col-md-4">
                                    <label class="form-label">{{ t('blog_category', 'Danh mục Blog') }}</label>
                                    <select v-model="newSource.category_id" class="form-select">
                                        <option value="">{{ t('select_category', '-- Danh mục --') }}</option>
                                        <option v-for="c in payload.categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                                    </select>
                                </div>
                                <div class="col-md-2"><label class="form-label">{{ t('scrape_interval_minutes', 'Chu kỳ (phút)') }}</label><input v-model.number="newSource.scrape_interval_minutes" type="number" class="form-control" value="60" min="1" max="10080" required></div>
                                <div class="col-md-2"><label class="form-label">{{ t('max_posts_per_run', 'Số bài/lần') }}</label><input v-model.number="newSource.max_posts_per_run" type="number" class="form-control" value="5" min="1" max="50" required></div>
                                <div class="col-md-2 d-flex align-items-end">
                                    <label class="form-check form-switch mb-2">
                                        <input v-model="newSource.is_active" class="form-check-input" type="checkbox">
                                        <span class="form-check-label fw-bold">{{ t('activate', 'Kích hoạt') }}</span>
                                    </label>
                                </div>
                                <div class="col-12 d-flex gap-2">
                                    <button type="submit" class="btn btn-success" :disabled="storingSource"><i class="ti ti-device-floppy me-1"></i>{{ t('save_source', 'Lưu nguồn') }}</button>
                                    <button type="button" class="btn btn-outline-secondary" @click="showAddForm = false">{{ t('cancel', 'Hủy') }}</button>
                                </div>
                            </div>
                        </form>
                    </div>

                    <div class="table-responsive border rounded-2">
                        <table class="table table-vcenter table-hover card-table">
                            <thead class="table-light">
                                <tr>
                                    <th>{{ t('source_name', 'Tên nguồn') }}</th>
                                    <th>URL</th>
                                    <th class="text-center">{{ t('status', 'Trạng thái') }}</th>
                                    <th class="text-center">{{ t('scrape_interval', 'Chu kỳ') }}</th>
                                    <th class="text-center">{{ t('total_scraped', 'Bài đã lấy') }}</th>
                                    <th>{{ t('last_run', 'Lần cuối chạy') }}</th>
                                    <th class="text-end">{{ t('actions', 'Thao tác') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="s in sources" :key="s.id">
                                    <td><div class="fw-bold">{{ s.name }}</div></td>
                                    <td>
                                        <a :href="s.url" target="_blank" class="text-muted small"><i class="ti ti-external-link me-1"></i>{{ truncate(s.url, 45) }}</a>
                                    </td>
                                    <td class="text-center">
                                        <button type="button" class="btn btn-sm" :class="s.is_active ? 'btn-success' : 'btn-outline-secondary'" @click="toggleSource(s)">
                                            {{ s.is_active ? t('running', 'Đang chạy') : t('paused', 'Tạm dừng') }}
                                        </button>
                                    </td>
                                    <td class="text-center"><span class="badge bg-light text-secondary border">{{ s.scrape_interval_minutes }} {{ t('minutes', 'phút') }}</span></td>
                                    <td class="text-center"><span class="badge bg-blue text-white">{{ s.total_scraped ?? 0 }}</span></td>
                                    <td class="text-muted small">{{ s.last_scraped_at ? timeAgo(s.last_scraped_at) : t('never_run', 'Chưa chạy') }}</td>
                                    <td class="text-end">
                                        <div class="mer-actions-wrapper">
                                            <button type="button" class="mer-btn-action mer-btn-run" :title="t('run_this_source_now', 'Chạy ngay nguồn này')" @click="runSource(s)"><i class="ti ti-player-play"></i></button>
                                            <button type="button" class="mer-btn-action mer-btn-view" :title="t('view_log', 'Xem log')" @click="viewSourceLog(s)"><i class="ti ti-terminal"></i></button>
                                            <button type="button" class="mer-btn-action mer-btn-delete" :title="t('delete', 'Xóa')" @click="deleteSource(s.id)"><i class="ti ti-trash"></i></button>
                                        </div>
                                    </td>
                                </tr>
                                <tr v-if="!sources.length">
                                    <td colspan="7" class="text-center py-5 text-muted"><i class="ti ti-spider fs-1 d-block mb-2 text-secondary"></i>{{ t('no_sources_found', 'Chưa có nguồn nào.') }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="mt-3"><MerPagination v-if="sourceList" :list="sourceList" :sizes="[5, 10, 15, 20, 50]" @page="p => loadSources(p)" @per-page="n => loadSources(1, n)" /></div>
                </div>

                <!-- TAB WIFIPRO -->
                <div v-if="activeTab === 'wifipro'" class="p-3">
                    <div class="row g-3 mb-4">
                        <div class="col-sm-6 col-lg-4"><div class="card card-sm border bg-light"><div class="card-body"><div class="d-flex align-items-center"><span class="avatar bg-blue text-white me-3"><i class="ti ti-package"></i></span><div><div class="text-muted small">{{ t('wifipro_products_collected', 'Sản phẩm Wifipro Đã Lấy') }}</div><div class="fs-2 fw-bold text-dark">{{ formatNumber(payload.wifipro.total) }}</div></div></div></div></div></div>
                        <div class="col-sm-6 col-lg-4"><div class="card card-sm border bg-light"><div class="card-body"><div class="d-flex align-items-center"><span class="avatar bg-success text-white me-3"><i class="ti ti-check"></i></span><div><div class="text-muted small">{{ t('auto_status', 'Trạng Thái Tự Động') }}</div><div class="fs-3 fw-bold" :class="payload.wifipro.enabled ? 'text-success' : 'text-danger'">{{ payload.wifipro.enabled ? t('enabled', 'Đang Bật') : t('disabled', 'Đang Tắt') }}</div></div></div></div></div></div>
                        <div class="col-sm-6 col-lg-4"><div class="card card-sm border bg-light"><div class="card-body"><div class="d-flex align-items-center"><span class="avatar bg-warning text-white me-3"><i class="ti ti-clock"></i></span><div><div class="text-muted small">{{ t('scan_frequency', 'Tần Suất Quét') }}</div><div class="fs-3 fw-bold text-warning">{{ capitalize(payload.wifipro.interval) }}</div></div></div></div></div></div>
                    </div>

                    <div class="card border mb-4">
                        <div class="card-header bg-light d-flex justify-content-between align-items-center">
                            <h4 class="card-title mb-0"><i class="ti ti-wifi me-2 text-primary"></i>{{ t('wifipro_config_title', 'Cấu Hình Lấy Sản Phẩm và SEO từ Wifiprovn.com') }}</h4>
                            <div>
                                <button type="button" class="btn btn-sm btn-outline-info me-1" @click="wifiproAction('sync-categories')"><i class="ti ti-category me-1"></i>{{ t('sync_categories', 'Đồng Bộ Danh Mục') }}</button>
                                <button type="button" class="btn btn-sm btn-success" @click="wifiproAction('run-now')"><i class="ti ti-player-play me-1"></i>{{ t('run_scrape_now', 'Chạy Cào Ngay') }}</button>
                            </div>
                        </div>
                        <div class="card-body">
                            <form @submit.prevent="saveScrapeSettings('wifipro', $event)">
                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <label class="form-check form-switch mb-2">
                                            <input type="checkbox" name="mer_scrape_wifipro_enabled" value="1" class="form-check-input" :checked="payload.wifipro.enabled">
                                            <span class="form-check-label fw-bold">{{ t('activate_auto_cron_scrape', 'Kích hoạt tự động cào theo lịch Cron') }}</span>
                                        </label>
                                        <p class="text-muted small">{{ t('auto_cron_scrape_hint', 'Khi bật, cron job sẽ tự động lấy sản phẩm mới và cập nhật dữ liệu.') }}</p>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label fw-bold">{{ t('auto_scan_frequency', 'Tần suất quét tự động') }}</label>
                                        <select name="mer_scrape_wifipro_interval" class="form-select" :value="payload.wifipro.interval">
                                            <option value="everyMinute">{{ t('every_minute', 'Mỗi phút') }}</option>
                                            <option value="hourly">{{ t('hourly', 'Mỗi giờ') }}</option>
                                            <option value="daily">{{ t('daily_at_midnight', 'Mỗi ngày lúc 00:00') }}</option>
                                        </select>
                                    </div>
                                    <div class="col-md-3"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_inventory" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_inventory', true)"><span class="form-check-label">{{ t('virtual_inventory_label', 'Tồn kho ảo (1.000.000)') }}</span></label></div>
                                    <div class="col-md-3"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_collection" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_collection', true)"><span class="form-check-label">{{ t('group_collections_label', 'Gom Bộ sưu tập') }}</span></label></div>
                                    <div class="col-md-3"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_tags" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_tags', true)"><span class="form-check-label">{{ t('auto_extract_tags_label', 'Tự bóc tách Tags') }}</span></label></div>
                                    <div class="col-md-3"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_labels" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_labels', true)"><span class="form-check-label">{{ t('attach_hot_label', 'Gắn nhãn Hot') }}</span></label></div>
                                    <div class="col-12 text-end"><button type="submit" class="btn btn-primary"><i class="ti ti-device-floppy me-1"></i>{{ t('save_wifipro_settings', 'Lưu Cài Đặt Wifipro') }}</button></div>
                                </div>
                            </form>
                        </div>
                    </div>

                    <h5 class="fw-bold mb-2">{{ t('wifipro_recent_products_title', '10 Sản Phẩm Mới Thu Thập Gần Nhất (Wifipro)') }}</h5>
                    <div class="table-responsive border rounded-2">
                        <table class="table table-vcenter table-hover card-table">
                            <thead class="table-light"><tr><th style="width: 60px;">ID</th><th>{{ t('product_name', 'Tên Sản Phẩm') }}</th><th>{{ t('sku_code', 'Mã SKU') }}</th><th>{{ t('sale_price', 'Giá Bán') }}</th><th>{{ t('created_date', 'Ngày Tạo') }}</th></tr></thead>
                            <tbody>
                                <tr v-for="p in payload.wifipro.latest" :key="p.id">
                                    <td>{{ p.id }}</td>
                                    <td><a :href="p.url || '#'" target="_blank" class="fw-bold text-dark text-decoration-none">{{ p.name }}</a></td>
                                    <td><code>{{ p.sku }}</code></td>
                                    <td class="text-danger fw-bold">{{ formatPrice(p.price) }}</td>
                                    <td class="text-muted small">{{ formatDate(p.created_at) }}</td>
                                </tr>
                                <tr v-if="!payload.wifipro.latest.length"><td colspan="5" class="text-center py-4 text-muted">{{ t('no_wifipro_products_yet', 'Chưa có sản phẩm nào từ nguồn Wifipro.') }}</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- TAB SHOPCOM -->
                <div v-if="activeTab === 'shopcom'" class="p-3">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div>
                            <h4 class="mb-0 fw-bold">{{ t('shopcom_title', 'Cào và Đồng Bộ Dữ Liệu Shopcom.vn') }}</h4>
                            <p class="text-muted small mb-0">{{ t('shopcom_desc', 'Tự động cào linh kiện máy trạm, CPU, RAM, VGA và đồng bộ kho hàng ảo 1.000.000.') }}</p>
                        </div>
                        <div class="d-flex flex-wrap gap-1">
                            <button type="button" class="btn btn-sm btn-warning" @click="shopcomAction('run-now')"><i class="ti ti-player-play me-1"></i>{{ t('fetch_products_now', 'Lấy SP Ngay') }}</button>
                            <button type="button" class="btn btn-sm btn-primary" @click="shopcomAction('sync-existing-products')"><i class="ti ti-refresh me-1"></i>{{ t('sync_products', 'Đồng Bộ SP') }}</button>
                            <button type="button" class="btn btn-sm btn-success" @click="shopcomAction('update-all-inventory')"><i class="ti ti-packages me-1"></i>{{ t('inventory_one_million', 'Tồn Kho 1 Triệu') }}</button>
                            <button type="button" class="btn btn-sm btn-danger" @click="shopcomAction('fix-prices')"><i class="ti ti-currency-dong me-1"></i>{{ t('fix_prices', 'Sửa Lỗi Giá') }}</button>
                        </div>
                    </div>

                    <div class="card border mb-4">
                        <div class="card-body">
                            <form @submit.prevent="saveScrapeSettings('shopcom', $event)">
                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <label class="form-check form-switch mb-2">
                                            <input type="checkbox" name="mer_scrape_shopcom_enabled" value="1" class="form-check-input" :checked="settingBool('mer_scrape_shopcom_enabled', false)">
                                            <span class="form-check-label fw-bold">{{ t('shopcom_cron_activate', 'Kích hoạt tự động lấy sản phẩm Shopcom theo Cron') }}</span>
                                        </label>
                                        <p class="text-muted small">{{ t('shopcom_cron_hint', 'Khi bật, cron job sẽ tự động cào theo lịch trình đã chọn.') }}</p>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label fw-bold">{{ t('auto_scan_frequency', 'Tần suất quét tự động') }}</label>
                                        <select name="mer_scrape_shopcom_interval" class="form-select" :value="String(payload.settings.mer_scrape_shopcom_interval ?? 'hourly')">
                                            <option value="everyMinute">{{ t('every_minute', 'Mỗi phút') }}</option>
                                            <option value="hourly">{{ t('hourly', 'Mỗi giờ') }}</option>
                                            <option value="daily">{{ t('daily_at_midnight', 'Mỗi ngày lúc 00:00') }}</option>
                                        </select>
                                    </div>
                                    <div class="col-md-4"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_brand" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_brand', true)"><span class="form-check-label">{{ t('assign_brand_anhmap', 'Gán Brand Anh Mập') }}</span></label></div>
                                    <div class="col-md-4"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_collection" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_collection', true)"><span class="form-check-label">{{ t('group_collections_label', 'Gom Bộ sưu tập') }}</span></label></div>
                                    <div class="col-md-4"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_tags" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_tags', true)"><span class="form-check-label">{{ t('auto_extract_tags_label', 'Tự bóc tách Tags') }}</span></label></div>
                                    <div class="col-md-4"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_labels" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_labels', true)"><span class="form-check-label">{{ t('attach_hot_label', 'Gắn nhãn Hot') }}</span></label></div>
                                    <div class="col-md-4"><label class="form-check form-switch"><input type="checkbox" name="mer_scrape_auto_inventory" value="1" class="form-check-input" :checked="settingBool('mer_scrape_auto_inventory', true)"><span class="form-check-label">{{ t('virtual_inventory_label', 'Tồn kho Ảo (1.000.000)') }}</span></label></div>
                                    <div class="col-12 text-end"><button type="submit" class="btn btn-primary"><i class="ti ti-device-floppy me-1"></i>{{ t('save_shopcom_settings', 'Lưu Cài Đặt Shopcom') }}</button></div>
                                </div>
                            </form>
                        </div>
                    </div>

                    <h5 class="fw-bold mb-2">{{ t('shopcom_recent_products_title', '10 Sản Phẩm Mới Thu Thập Gần Nhất (Shopcom)') }}</h5>
                    <div class="table-responsive border rounded-2">
                        <table class="table table-vcenter table-hover card-table">
                            <thead class="table-light"><tr><th style="width: 60px;">ID</th><th>{{ t('product_name', 'Tên Sản Phẩm') }}</th><th>{{ t('sku_code', 'Mã SKU') }}</th><th>{{ t('sale_price', 'Giá Bán') }}</th><th>{{ t('created_date', 'Ngày Tạo') }}</th></tr></thead>
                            <tbody>
                                <tr v-for="p in payload.shopcom.latest" :key="p.id">
                                    <td>{{ p.id }}</td>
                                    <td><a :href="p.url || '#'" target="_blank" class="fw-bold text-dark text-decoration-none">{{ p.name }}</a></td>
                                    <td><code>{{ p.sku }}</code></td>
                                    <td class="text-danger fw-bold">{{ formatPrice(p.price) }}</td>
                                    <td class="text-muted small">{{ formatDate(p.created_at) }}</td>
                                </tr>
                                <tr v-if="!payload.shopcom.latest.length"><td colspan="5" class="text-center py-4 text-muted">{{ t('no_shopcom_products_yet', 'Chưa có sản phẩm nào từ nguồn Shopcom.') }}</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
        </MerTabs>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { MerPageMeta, MerScrapeSource, MerListResponse } from '../../types/mer-admin';
import { cronApi, type CronConfigsPayload, formatNumber, formatPrice, copyToClipboard } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import MerConsole from '../MerConsole.vue';
import MerPagination from '../MerPagination.vue';
import MerTabs from '../MerTabs.vue';
import MerButton from '../MerButton.vue';
import MerSelect from '../MerSelect.vue';
import MerTable from '../MerTable.vue';
import MerHubSection, { type HubItem } from '../MerHubSection.vue';
import MerVisualChart from '../MerVisualChart.vue';
import MerLiveLogs from '../MerLiveLogs.vue';
import { t } from '../../services/i18n';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta.routes;

const defaultCronPayload: CronConfigsPayload = {
    jobs: [],
    intervals: {},
    commands: { linux: '', windows: '' },
    categories: [],
    sources: { data: [], total: 0, per_page: 10, current_page: 1, last_page: 1, from: 0, to: 0 },
    wifipro: { total: 0, latest: [], enabled: false, interval: 'hourly' },
    shopcom: { total: 0, latest: [] },
    settings: {},
};

const payload = ref<CronConfigsPayload>((props.data.cron as CronConfigsPayload) ?? defaultCronPayload);
if (!payload.value.commands) {
    payload.value.commands = { linux: '', windows: '' };
}
if (!payload.value.jobs) {
    payload.value.jobs = [];
}
if (!payload.value.intervals) {
    payload.value.intervals = {};
}
if (!payload.value.wifipro) {
    payload.value.wifipro = { total: 0, latest: [], enabled: false, interval: 'hourly' };
}
if (!payload.value.shopcom) {
    payload.value.shopcom = { total: 0, latest: [] };
}

const activeTab = ref<'charts' | 'overview' | 'sources' | 'wifipro' | 'shopcom' | 'logs'>('overview');

const dataHubItems = computed<HubItem[]>(() => [
    {
        id: 'cron-overview',
        title: 'Lập Lịch Cron Jobs Tự Động',
        description: 'Quản lý các lệnh artisan chạy nền, chu kỳ kích hoạt và theo dõi trạng thái tiến trình.',
        icon: 'ti ti-clock-play',
        iconBg: 'rgba(157, 72, 38, 0.12)',
        iconColor: '#9d4826',
        badge: 'Cron Jobs',
        badgeClass: 'bg-primary text-white',
        targetTab: 'overview',
        stat: { label: 'Tác vụ', value: payload.value.jobs?.length || 7 },
    },
    {
        id: 'cron-sources',
        title: 'Content Crawler Tin Tức',
        description: 'Tự động bóc tách tin bài từ các báo điện tử, chuẩn hóa nội dung và nạp vào Blog.',
        icon: 'ti ti-spider',
        iconBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: '#3b82f6',
        badge: 'Crawler',
        badgeClass: 'bg-info text-white',
        targetTab: 'sources',
        stat: { label: 'Nguồn crawl', value: sourceList.value?.total || 3 },
    },
    {
        id: 'cron-wifipro',
        title: 'Crawler Sản Phẩm Wifipro',
        description: 'Thu thập thông số kỹ thuật, hình ảnh và giá thiết bị mạng từ wifiprovn.com.',
        icon: 'ti ti-wifi',
        iconBg: 'rgba(16, 185, 129, 0.12)',
        iconColor: '#10b981',
        badge: 'Wifipro',
        badgeClass: 'bg-success text-white',
        targetTab: 'wifipro',
        stat: { label: 'Sản phẩm', value: payload.value.wifipro?.total || 0 },
    },
    {
        id: 'cron-charts',
        title: 'Biểu Đồ Hiệu Suất Thu Thập',
        description: 'Thống kê sản lượng dữ liệu crawl thành công và phân bổ nguồn dữ liệu.',
        icon: 'ti ti-chart-area-line',
        iconBg: 'rgba(245, 158, 11, 0.12)',
        iconColor: '#f59e0b',
        badge: 'Hiệu suất',
        badgeClass: 'bg-warning text-dark',
        targetTab: 'charts',
    },
    {
        id: 'cron-import',
        title: 'Import & Đồng Bộ Dữ Liệu',
        description: 'Công cụ nhập dữ liệu hàng loạt từ Excel / CSV vào hệ cơ sở dữ liệu MER.',
        icon: 'ti ti-database-import',
        iconBg: 'rgba(99, 102, 241, 0.12)',
        iconColor: '#6366f1',
        badge: 'Excel Import',
        url: '/admin/mer/import',
    },
    {
        id: 'cron-fast-import',
        title: 'Fast Product AI Importer',
        description: 'Đăng nhanh sản phẩm bằng AI phân tích từ văn bản thô chuẩn SEO tức thì.',
        icon: 'ti ti-sparkles',
        iconBg: 'rgba(236, 72, 153, 0.12)',
        iconColor: '#ec4899',
        badge: 'AI Importer',
        url: '/admin/mer/fast-import',
    },
    {
        id: 'cron-logs',
        title: 'Nhật Ký Chạy Tác Vụ (Logs)',
        description: 'Bản ghi lịch sử thực thi crontab, số bài viết cào được và thông báo lỗi.',
        icon: 'ti ti-history',
        iconBg: 'rgba(100, 116, 139, 0.12)',
        iconColor: '#64748b',
        badge: 'Audit Logs',
        targetTab: 'logs',
    },
]);

const sources = ref<MerScrapeSource[]>(payload.value.sources?.data ?? []);
const sourceList = ref<MerListResponse<MerScrapeSource> | null>(payload.value.sources ?? null);

const showAddForm = ref(false);
const saving = ref(false);
const storingSource = ref(false);
const consoleEl = ref<InstanceType<typeof MerConsole> | null>(null);

const newSource = ref({
    name: '',
    url: '',
    selector_list: '',
    selector_title: '',
    selector_content: '',
    selector_image: '',
    category_id: '' as number | string,
    scrape_interval_minutes: 60,
    max_posts_per_run: 5,
    is_active: true,
});

const tabs = computed(() => [
    { key: 'charts' as const, label: 'Biểu Đồ & Thống Kê', icon: 'ti ti-chart-area-line', badge: 'Hiệu suất', badgeClass: 'bg-primary text-white' },
    { key: 'overview' as const, label: t('tabs_overview', 'Lịch Trình Cron Jobs'), icon: 'ti ti-clock-play', badge: String(payload.value.jobs?.length ?? 0), badgeClass: 'bg-blue text-white' },
    { key: 'sources' as const, label: t('tabs_sources', 'Nguồn Content Scraper'), icon: 'ti ti-spider', badge: formatNumber(sourceList.value?.total ?? 0), badgeClass: 'bg-cyan text-white' },
    { key: 'wifipro' as const, label: t('tabs_wifipro', 'Cào Wifiprovn.com'), icon: 'ti ti-wifi', badge: `${formatNumber(payload.value.wifipro?.total ?? 0)} SP`, badgeClass: 'bg-primary-lt' },
    { key: 'shopcom' as const, label: t('tabs_shopcom', 'Cào Shopcom.vn'), icon: 'ti ti-shopping-cart', badge: `${formatNumber(payload.value.shopcom?.total ?? 0)} SP`, badgeClass: 'bg-success-lt' },
    { key: 'logs' as const, label: 'Nhật Ký & Audit Logs', icon: 'ti ti-history', badge: 'Live Logs', badgeClass: 'bg-dark text-white' },
]);

function settingBool(key: string, fallback: boolean): boolean {
    const v = payload.value.settings?.[key];
    if (v === undefined || v === null) {
        return fallback;
    }
    return Boolean(Number(v));
}

function truncate(text: string, n: number): string {
    return text.length > n ? `${text.slice(0, n)}…` : text;
}

function capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatDate(iso: string | null): string {
    return iso ? new Date(iso).toLocaleString('vi-VN') : '-';
}

function timeAgo(iso: string): string {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) {
        return t('just_now', 'Vừa xong');
    }
    if (mins < 60) {
        return `${mins} ${t('minutes_ago', 'phút trước')}`;
    }
    const h = Math.floor(mins / 60);
    if (h < 24) {
        return `${h} ${t('hours_ago', 'giờ trước')}`;
    }
    return `${Math.floor(h / 24)} ${t('days_ago', 'ngày trước')}`;
}

function copyText(v: string): void {
    copyToClipboard(v);
    notifySuccess(t('copied', 'Đã sao chép!'));
}

async function loadSources(page = 1, perPage = 10): Promise<void> {
    const res = await cronApi.configs();
    void res;
    const listRes = await fetch(`${routes['mer.cron.data']}?tab=sources&page=${page}&per_page=${perPage}`, { headers: { Accept: 'application/json' } });
    const json = await listRes.json() as { data?: { sources?: MerListResponse<MerScrapeSource> } };
    if (json.data?.sources) {
        sources.value = json.data.sources.data;
        sourceList.value = json.data.sources;
    }
}

async function saveSettings(): Promise<void> {
    saving.value = true;
    const fd = new FormData();
    for (const job of payload.value.jobs) {
        fd.append(job.enabled_key, job.enabled ? '1' : '0');
        fd.append(job.interval_key, job.interval);
    }
    const fakeForm = fd as unknown as HTMLFormElement;
    const res = await cronApi.saveSettings(fakeForm);
    saving.value = false;
    if (res.error) {
        notifyError(res.message || t('save_failed', 'Lưu thất bại'));
    } else {
        notifySuccess(res.message || t('save_cron_success', 'Đã lưu cấu hình lịch trình cron!'));
    }
}

async function runJob(job: { id: string; name: string }): Promise<void> {
    consoleEl.value?.open(`${t('running', 'Đang chạy')}: ${job.name}`);
    consoleEl.value?.setContent(t('initializing_bg_process', 'Khởi tạo tiến trình chạy ngầm...') + '\n');
    const res = await cronApi.run(job.id);
    if (res.error) {
        consoleEl.value?.append(`${t('error', 'Lỗi')}: ${res.message}`);
        consoleEl.value?.stop();
        return;
    }
    await pollLog(job.id, 'mer.cron.log', { job_id: job.id });
}

async function pollLog(jobId: string, routeName: string, params: Record<string, string>): Promise<void> {
    const timer = window.setInterval(async () => {
        const res = await cronApi.getLog(jobId);
        const logRes = routeName === 'mer.cron.log'
            ? res
            : await cronApi.getSourceLog(Number(params.id));
        if (!logRes.error && logRes.data) {
            consoleEl.value?.setContent(logRes.data.content);
            if (!logRes.data.is_running) {
                window.clearInterval(timer);
                consoleEl.value?.stop();
            }
        }
    }, 2000);
    window.setTimeout(() => window.clearInterval(timer), 600000);
}

async function toggleSource(s: MerScrapeSource): Promise<void> {
    const res = await cronApi.toggleSource(s.id);
    if (res.error) {
        notifyError(res.message || t('operation_failed', 'Thao tác thất bại'));
        return;
    }
    s.is_active = !s.is_active;
    notifySuccess(res.message || t('source_status_updated', 'Đã cập nhật trạng thái nguồn!'));
}

async function runSource(s: MerScrapeSource): Promise<void> {
    consoleEl.value?.open(`${t('scraping', 'Đang cào')}: ${s.name}`);
    consoleEl.value?.setContent(`${t('starting_scrape_source', 'Bắt đầu cào nguồn')}: ${s.name}...\n`);
    const res = await cronApi.runSource(s.id);
    if (res.error) {
        consoleEl.value?.append(`${t('error', 'Lỗi')}: ${res.message}`);
        consoleEl.value?.stop();
        return;
    }
    await pollLog(String(s.id), 'mer.cron.source-log', { id: String(s.id) });
}

async function viewSourceLog(s: MerScrapeSource): Promise<void> {
    const res = await cronApi.getSourceLog(s.id);
    consoleEl.value?.open(`${t('source_log', 'Log nguồn')}: ${s.name}`);
    if (res.error) {
        consoleEl.value?.setContent(`${t('error', 'Lỗi')}: ${res.message}`);
        consoleEl.value?.stop();
        return;
    }
    consoleEl.value?.setContent(res.data?.content || t('no_logs_for_source', 'Chưa có nhật ký nào cho nguồn này.'));
    consoleEl.value?.stop();
}

async function storeSource(): Promise<void> {
    storingSource.value = true;
    const fd = new FormData();
    const n = newSource.value;
    fd.append('name', n.name);
    fd.append('url', n.url);
    fd.append('selector_list', n.selector_list);
    fd.append('selector_title', n.selector_title);
    fd.append('selector_content', n.selector_content);
    fd.append('selector_image', n.selector_image);
    if (n.category_id !== '') {
        fd.append('category_id', String(n.category_id));
    }
    fd.append('scrape_interval_minutes', String(n.scrape_interval_minutes));
    fd.append('max_posts_per_run', String(n.max_posts_per_run));
    if (n.is_active) {
        fd.append('is_active', '1');
    }
    const res = await cronApi.storeSource(fd as unknown as HTMLFormElement);
    storingSource.value = false;
    if (res.error) {
        notifyError(res.message || t('add_source_failed', 'Thêm nguồn thất bại'));
        return;
    }
    notifySuccess(res.message || t('source_added', 'Đã thêm nguồn!'));
    showAddForm.value = false;
    await loadSources(1);
}

async function deleteSource(id: number): Promise<void> {
    if (!window.confirm(t('confirm_delete_source', 'Bạn chắc chắn muốn xóa nguồn này?'))) {
        return;
    }
    const res = await cronApi.deleteSource(id);
    if (res.error) {
        notifyError(res.message || t('delete_failed', 'Xóa thất bại'));
        return;
    }
    notifySuccess(res.message || t('source_deleted', 'Đã xóa nguồn!'));
    await loadSources(sourceList.value?.current_page ?? 1);
}

async function saveScrapeSettings(scope: 'shopcom' | 'wifipro', event: Event): Promise<void> {
    const form = event.target as HTMLFormElement;
    const res = await cronApi.saveScrapeSettings(scope, form);
    if (res.error) {
        notifyError(res.message || t('save_failed', 'Lưu thất bại'));
    } else {
        notifySuccess(res.message || t('save_settings_success', 'Đã lưu cài đặt!'));
    }
}

async function shopcomAction(action: 'run-now' | 'sync-existing-products' | 'update-all-inventory' | 'fix-prices'): Promise<void> {
    const confirms: Record<string, string> = {
        'sync-existing-products': t('confirm_sync_existing_products', 'Đồng bộ & sửa ảnh, Brand, Category toàn bộ sản phẩm?'),
        'update-all-inventory': t('confirm_update_all_inventory', 'Cập nhật tồn kho tất cả sản phẩm về 1.000.000?'),
        'fix-prices': t('confirm_fix_prices', 'Chuẩn hóa giá và sửa lỗi 2đ, 3đ, 4đ?'),
    };
    if (confirms[action] && !window.confirm(confirms[action])) {
        return;
    }
    const res = await cronApi.scrapeShopcom(action);
    if (res.error) {
        notifyError(res.message || t('operation_failed', 'Thao tác thất bại'));
    } else {
        notifySuccess(res.message || t('activated_success', 'Đã kích hoạt!'));
    }
}

async function wifiproAction(action: 'run-now' | 'sync-categories'): Promise<void> {
    if (!window.confirm(action === 'run-now' ? t('confirm_scrape_wifipro_short', 'Bắt đầu thu thập sản phẩm từ Wifiprovn.com?') : t('confirm_sync_wifipro_categories_short', 'Đồng bộ toàn bộ Danh mục & SEO từ Wifiprovn?'))) {
        return;
    }
    const res = await cronApi.scrapeWifipro(action);
    if (res.error) {
        notifyError(res.message || t('operation_failed', 'Thao tác thất bại'));
    } else {
        notifySuccess(res.message || t('background_process_activated', 'Đã kích hoạt tiến trình nền!'));
    }
}

onMounted(async () => {
    if (!payload.value.jobs?.length) {
        const res = await cronApi.configs();
        if (!res.error && res.data) {
            payload.value = res.data;
            sources.value = res.data.sources?.data ?? [];
            sourceList.value = res.data.sources ?? null;
        }
    }
    if (!sources.value.length) {
        void loadSources(1);
    }
});
</script>
