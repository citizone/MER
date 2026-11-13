<template>
    <div class="row row-cards">
        <div class="col-12">
            <div class="card mb-4 border shadow-sm">
                <div class="card-body py-3">
                    <div class="row align-items-center">
                        <div class="col-lg-6 mb-2 mb-lg-0">
                            <div class="d-flex align-items-center">
                                <span class="avatar avatar-md bg-primary text-white me-3"><i class="ti ti-wifi fs-2"></i></span>
                                <div>
                                    <h3 class="card-title mb-1">{{ t('wifipro_title', 'Hệ thống Cron Job Lấy Sản Phẩm từ Wifiprovn.com') }}</h3>
                                    <p class="text-muted small mb-0">{{ t('wifipro_desc', 'Tự động lấy Category, SEO, Meta Keywords, Gallery hình ảnh và đồng bộ vào kho Linh Kiện Anh Mập') }}</p>
                                </div>
                            </div>
                        </div>
                        <div class="col-lg-6 text-lg-end">
                            <MerButton variant="outline-info" icon="ti ti-category" custom-class="me-2 mb-1" @click="syncCategories">
                                {{ t('sync_categories_seo', 'Đồng Bộ Danh Mục & SEO') }}
                            </MerButton>
                            <MerButton variant="success" icon="ti ti-player-play" custom-class="me-2 mb-1" :disabled="launching" @click="runNow">
                                {{ t('run_scrape_now', 'Chạy Cào Sản Phẩm Ngay') }}
                            </MerButton>
                            <a :href="routes['mer.cron.index']" class="btn btn-outline-secondary mb-1">
                                <i class="ti ti-clock-play me-1"></i>{{ t('view_cron_mgr', 'Xem Quản Lý Cron') }}
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="col-sm-6 col-lg-3">
            <div class="card card-sm">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-auto"><span class="bg-blue text-white avatar"><i class="ti ti-package"></i></span></div>
                        <div class="col"><div class="font-weight-medium text-secondary">{{ t('scraped_products', 'Sản phẩm Wifipro Đã Lấy') }}</div><div class="text-dark fs-2 fw-bold">{{ formatNumber(data_.totalProducts) }}</div></div>
                    </div>
                </div>
            </div>
        </div>
        <div class="col-sm-6 col-lg-3">
            <div class="card card-sm">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-auto"><span class="bg-success text-white avatar"><i class="ti ti-check"></i></span></div>
                        <div class="col"><div class="font-weight-medium text-secondary">{{ t('cron_status', 'Trạng thái Cron Job') }}</div><div class="text-success fs-3 fw-bold">{{ data_.enabled ? t('enabled', 'Đang Bật') : t('disabled', 'Đang Tắt') }}</div></div>
                    </div>
                </div>
            </div>
        </div>
        <div class="col-sm-6 col-lg-3">
            <div class="card card-sm">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-auto"><span class="bg-warning text-white avatar"><i class="ti ti-clock"></i></span></div>
                        <div class="col"><div class="font-weight-medium text-secondary">{{ t('frequency', 'Tần Suất Quét') }}</div><div class="text-warning fs-3 fw-bold">{{ capitalize(data_.interval) }}</div></div>
                    </div>
                </div>
            </div>
        </div>
        <div class="col-sm-6 col-lg-3">
            <div class="card card-sm">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-auto"><span class="bg-info text-white avatar"><i class="ti ti-shield-check"></i></span></div>
                        <div class="col"><div class="font-weight-medium text-secondary">{{ t('brand_stock', 'Thương Hiệu & Kho') }}</div><div class="text-info fs-3 fw-bold">1.000.000</div></div>
                    </div>
                </div>
            </div>
        </div>

        <div class="col-lg-6">
            <div class="card mb-4 shadow-sm">
                <div class="card-header bg-light">
                    <h3 class="card-title text-dark m-0"><i class="ti ti-adjustments me-2 text-primary"></i>{{ t('cron_config_title', 'Cấu Hình Cron Tự Động Hóa Wifiprovn.com') }}</h3>
                </div>
                <div class="card-body">
                    <form @submit.prevent="saveConfig">
                        <div class="mb-3">
                            <label class="form-check form-switch">
                                <input class="form-check-input" type="checkbox" name="mer_scrape_wifipro_enabled" value="1" :checked="data_.enabled">
                                <span class="form-check-label fw-bold">{{ t('enable_cron_periodic', 'Kích hoạt Cron Job tự động cào định kỳ') }}</span>
                            </label>
                            <div class="form-text text-muted">{{ t('cron_wifipro_hint', 'Khi bật, hệ thống sẽ tự động quét các danh mục thiết bị mạng từ Wifiprovn.com theo lịch trình bên dưới.') }}</div>
                        </div>
                        <div class="mb-3">
                            <label class="form-label fw-bold">{{ t('cron_frequency', 'Tần suất chạy Cron Job') }}</label>
                            <MerSelect name="mer_scrape_wifipro_interval" v-model="data_.interval" :options="intervalOptions" />
                        </div>
                        <div class="mb-3">
                            <label class="form-label fw-bold">{{ t('max_scrape_limit', 'Giới hạn sản phẩm quét tối đa mỗi lần chạy') }}</label>
                            <input type="number" class="form-control" name="mer_scrape_wifipro_limit" :value="data_.limit" min="0" max="5000">
                            <div class="form-text text-muted">{{ t('limit_hint', 'Nhập 0 để cào toàn bộ sản phẩm từ Wifiprovn.com (hoặc đặt số lượng cụ thể 30 - 500).') }}</div>
                        </div>
                        <div class="mb-3">
                            <label class="form-label fw-bold">{{ t('auto_data_after_scrape', 'Tự động hóa dữ liệu sau khi cào') }}</label>
                            <div>
                                <label class="form-check"><input class="form-check-input" type="checkbox" name="mer_scrape_auto_inventory" value="1" :checked="settingBool('mer_scrape_auto_inventory')"><span class="form-check-label">{{ t('auto_stock', 'Tự động đặt tồn kho 1.000.000 & cho phép đặt hàng khi hết hàng') }}</span></label>
                                <label class="form-check"><input class="form-check-input" type="checkbox" name="mer_scrape_auto_collection" value="1" :checked="settingBool('mer_scrape_auto_collection')"><span class="form-check-label">{{ t('auto_collection', 'Tự động tạo và gán vào Bộ sưu tập theo Danh mục') }}</span></label>
                                <label class="form-check"><input class="form-check-input" type="checkbox" name="mer_scrape_auto_tags" value="1" :checked="settingBool('mer_scrape_auto_tags')"><span class="form-check-label">{{ t('auto_tags', 'Tự động tạo Thẻ (Tags) từ tên và từ khóa SEO') }}</span></label>
                                <label class="form-check"><input class="form-check-input" type="checkbox" name="mer_scrape_auto_labels" value="1" :checked="settingBool('mer_scrape_auto_labels')"><span class="form-check-label">{{ t('auto_labels', 'Tự động gắn nhãn dán "Hot" vào sản phẩm') }}</span></label>
                            </div>
                        </div>
                        <div class="text-end">
                            <MerButton type="submit" variant="primary" icon="ti ti-device-floppy">
                                {{ t('save_settings', 'Lưu Cấu Hình') }}
                            </MerButton>
                        </div>
                    </form>
                </div>
                <div class="card-footer bg-light d-flex flex-wrap gap-2">
                    <MerButton variant="success" icon="ti ti-player-play" @click="runNow">{{ t('run_scrape_now', 'Cào Sản Phẩm Ngay') }}</MerButton>
                    <MerButton variant="outline-info" icon="ti ti-category" @click="syncCategories">{{ t('sync_categories_seo', 'Đồng Bộ Danh Mục & SEO') }}</MerButton>
                </div>
            </div>
        </div>

        <div class="col-lg-6">
            <div class="card mb-4 shadow-sm">
                <div class="card-header bg-light">
                    <h3 class="card-title text-dark m-0"><i class="ti ti-terminal-2 me-2 text-info"></i>{{ t('console_cmd_title', 'Lệnh Console & Tự Động Hóa Hệ Thống') }}</h3>
                </div>
                <div class="card-body">
                    <div class="mb-3">
                        <label class="form-label text-muted">{{ t('artisan_cmd_manual', 'Lệnh Artisan chạy thủ công trong SSH / Terminal:') }}</label>
                        <div class="input-group">
                            <input type="text" class="form-control font-monospace" value="php artisan mer:scrape-wifipro --force" readonly>
                            <button class="btn btn-outline-secondary" type="button" @click="copyCmd('php artisan mer:scrape-wifipro --force')"><i class="ti ti-copy"></i></button>
                        </div>
                    </div>
                    <div class="mb-3">
                        <label class="form-label text-muted">{{ t('cmd_sync_cat_only', 'Lệnh chỉ quét Category & SEO:') }}</label>
                        <div class="input-group">
                            <input type="text" class="form-control font-monospace" value="php artisan mer:scrape-wifipro --force --sync-categories-only" readonly>
                            <button class="btn btn-outline-secondary" type="button" @click="copyCmd('php artisan mer:scrape-wifipro --force --sync-categories-only')"><i class="ti ti-copy"></i></button>
                        </div>
                    </div>
                    <div class="alert alert-info">
                        <i class="ti ti-info-circle me-2 fs-3"></i>
                        <div>
                            <strong>{{ t('auto_process_steps', 'Quy trình xử lý tự động:') }}</strong>
                            <ul class="mb-0 ps-3 mt-1 small">
                                <li>{{ t('process_step_1', 'Trích xuất toàn bộ cấu trúc Category & lưu SEO meta vào bảng meta_boxes.') }}</li>
                                <li>{{ t('process_step_2', 'Tự động gắn đuôi "tại Linh Kiện Anh Mập!" vào tên sản phẩm để tối ưu SEO On-page.') }}</li>
                                <li>{{ t('process_step_3', 'Trích xuất giá chuẩn và tải trọn bộ Gallery ảnh về Media Library.') }}</li>
                                <li>{{ t('process_step_4', 'Kiểm tra chống trùng lặp để tiết kiệm băng thông và tài nguyên máy chủ.') }}</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="col-12">
            <div class="card shadow-sm border-dark">
                <div class="card-header bg-dark text-white d-flex justify-content-between align-items-center py-2">
                    <h4 class="card-title text-white m-0 fs-5"><i class="ti ti-terminal me-2 text-warning"></i>{{ t('realtime_console_log', 'Nhật Ký Tiến Trình Cào Dữ Liệu (Realtime Console)') }}</h4>
                    <MerButton size="sm" variant="outline-light" icon="ti ti-refresh" @click="refreshLog">{{ t('refresh_log', 'Làm mới nhật ký') }}</MerButton>
                </div>
                <div class="card-body bg-black p-3">
                    <pre ref="logEl" class="text-success font-monospace mb-0" style="max-height: 280px; overflow-y: auto; font-size: 13px; line-height: 1.5; white-space: pre-wrap;">{{ logContent }}</pre>
                </div>
                <div class="card-footer bg-light py-2 small text-muted d-flex justify-content-between align-items-center">
                    <span><i class="ti ti-info-circle me-1 text-primary"></i>{{ t('bg_process_hint', 'Tiến trình chạy hoàn toàn ở chế độ nền, không làm chậm website.') }}</span>
                    <span>File log: <code>storage/logs/wifipro_scraper.log</code></span>
                </div>
            </div>
        </div>

        <div class="col-12">
            <div class="card shadow-sm">
                <div class="card-header d-flex justify-content-between align-items-center">
                    <h3 class="card-title m-0"><i class="ti ti-list-details me-2 text-primary"></i>{{ t('recent_wifipro_products', 'Sản Phẩm Wifipro Mới Nhập Gần Đây') }}</h3>
                    <a :href="`${meta.urls.base}/admin/ecommerce/products`" class="btn btn-sm btn-outline-primary" target="_blank"><i class="ti ti-external-link me-1"></i>{{ t('view_all_products', 'Xem tất cả trong Sản Phẩm') }}</a>
                </div>
                <MerTable :items="data_.latest" :cols="7" :empty-text="t('no_wifipro_products', 'Chưa có sản phẩm nào được nhập từ Wifiprovn.com. Nhấn nút \'Chạy Cào Sản Phẩm Ngay\' để bắt đầu!')" empty-icon="ti ti-package-off" container-class="">
                    <template #header>
                        <tr>
                            <th style="width: 70px;">{{ t('image', 'Ảnh') }}</th>
                            <th>{{ t('product_name', 'Tên Sản Phẩm') }}</th>
                            <th>SKU</th>
                            <th>{{ t('price', 'Giá Bán') }}</th>
                            <th>{{ t('stock', 'Tồn Kho') }}</th>
                            <th>{{ t('imported_date', 'Ngày Nhập') }}</th>
                            <th class="text-end">{{ t('actions', 'Xem') }}</th>
                        </tr>
                    </template>
                    <template #row="{ item: p }">
                        <tr>
                            <td>
                                <img v-if="p.image_url" :src="p.image_url" :alt="p.name" width="50" height="50" class="rounded object-fit-cover border">
                                <span v-else class="avatar avatar-sm bg-secondary-lt"><i class="ti ti-photo"></i></span>
                            </td>
                            <td>
                                <div class="fw-bold text-dark">{{ p.name }}</div>
                                <div class="text-muted small">{{ p.categories || t('uncategorized', 'Chưa phân loại') }}</div>
                            </td>
                            <td><code class="text-primary fw-bold">{{ p.sku }}</code></td>
                            <td><span class="text-success fw-bold">{{ formatPrice(p.price) }}</span></td>
                            <td><span class="badge bg-success-lt text-success">{{ formatNumber(p.quantity ?? 0) }}</span></td>
                            <td class="text-muted small">{{ formatDate(p.created_at) }}</td>
                            <td class="text-end">
                                <a :href="p.edit_url || '#'" class="btn btn-sm btn-outline-primary" target="_blank"><i class="ti ti-edit me-1"></i>{{ t('details', 'Chi tiết') }}</a>
                            </td>
                        </tr>
                    </template>
                </MerTable>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import type { MerPageMeta } from '../../types/mer-admin';
import { wifiproApi, cronApi, type WifiproPageData, formatNumber, formatPrice, copyToClipboard } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import { t } from '../../services/i18n';
import MerButton from '../MerButton.vue';
import MerSelect from '../MerSelect.vue';
import MerTable from '../MerTable.vue';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta.routes;

const intervalOptions = [
    { value: 'everyFifteenMinutes', label: t('interval_15m', 'Mỗi 15 phút') },
    { value: 'everyThirtyMinutes', label: t('interval_30m', 'Mỗi 30 phút') },
    { value: 'hourly', label: t('interval_hourly', 'Mỗi giờ (Mặc định)') },
    { value: 'everyTwoHours', label: t('interval_2h', 'Mỗi 2 giờ') },
    { value: 'everySixHours', label: t('interval_6h', 'Mỗi 6 giờ') },
    { value: 'daily', label: t('interval_daily', 'Mỗi ngày lúc 00:00') },
];

const data_ = ref<WifiproPageData>((props.data.wifipro as WifiproPageData) ?? { totalProducts: 0, latest: [], enabled: false, interval: 'hourly', limit: 0, settings: {} });
const logContent = ref(t('wifipro_initial_log', 'Nhấn "Chạy Cào Sản Phẩm Ngay" hoặc "Đồng Bộ Danh Mục" ở trên. Tiến trình nền sẽ bắt đầu và hiển thị nhật ký tại đây...'));
const logEl = ref<HTMLPreElement | null>(null);
const launching = ref(false);
let pollTimer: number | null = null;

function settingBool(key: string): boolean {
    const v = data_.value.settings?.[key];
    return v === undefined ? true : Boolean(Number(v));
}

function capitalize(t: string): string {
    const s = String(t || '');
    return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatDate(iso: string): string {
    return iso ? new Date(iso).toLocaleString('vi-VN') : '-';
}

function copyCmd(cmd: string): void {
    copyToClipboard(cmd);
    notifySuccess(t('command_copied', 'Đã sao chép lệnh!'));
}

function scrollLogBottom(): void {
    if (logEl.value) {
        logEl.value.scrollTop = logEl.value.scrollHeight;
    }
}

async function refreshLog(): Promise<void> {
    const res = await wifiproApi.log();
    if (!res.error && res.data) {
        logContent.value = res.data.content || logContent.value;
        scrollLogBottom();
    }
}

function startPolling(): void {
    if (pollTimer) {
        window.clearInterval(pollTimer);
    }
    let elapsed = 0;
    pollTimer = window.setInterval(() => {
        elapsed += 3;
        void refreshLog();
        if (elapsed >= 180 && pollTimer) {
            window.clearInterval(pollTimer);
            pollTimer = null;
        }
    }, 3000);
}

async function launch(url: string, startMsg: string): Promise<void> {
    launching.value = true;
    logContent.value = `${startMsg}\n`;
    const res = await cronApi.scrapeWifipro(url.endsWith('sync-categories') ? 'sync-categories' : 'run-now');
    launching.value = false;
    if (res.error) {
        notifyError(res.message || t('cannot_launch', 'Không thể khởi chạy'));
    } else {
        logContent.value += `${res.message || t('running_in_background', 'Đã chạy ngầm.')}\n`;
        notifySuccess(res.message || t('background_process_activated', 'Đã kích hoạt tiến trình nền!'));
    }
    startPolling();
}

function runNow(): void {
    if (!window.confirm(t('confirm_scrape_wifipro', 'Bắt đầu thu thập sản phẩm từ Wifiprovn.com? Tiến trình sẽ chạy ngầm.'))) {
        return;
    }
    void launch(routes['mer.scrape-wifipro.run-now'], t('launching_scrape_wifipro', 'Đang khởi động cào Wifipro (nền)...'));
}

function syncCategories(): void {
    if (!window.confirm(t('confirm_sync_wifipro_categories', 'Đồng bộ toàn bộ Danh mục và SEO Metadata từ Wifiprovn.com?'))) {
        return;
    }
    void launch(routes['mer.scrape-wifipro.sync-categories'], t('launching_sync_categories', 'Đang khởi động đồng bộ danh mục (nền)...'));
}

async function saveConfig(event: Event): Promise<void> {
    const form = event.target as HTMLFormElement;
    const res = await cronApi.saveScrapeSettings('wifipro', form);
    if (res.error) {
        notifyError(res.message || t('save_failed', 'Lưu thất bại'));
    } else {
        notifySuccess(res.message || t('save_success', 'Đã lưu cấu hình!'));
    }
}

onMounted(async () => {
    void refreshLog();
    if (!data_.value.totalProducts) {
        const res = await wifiproApi.data();
        if (!res.error && res.data) {
            data_.value = res.data;
        }
    }
});

onUnmounted(() => {
    if (pollTimer) {
        window.clearInterval(pollTimer);
    }
});
</script>
