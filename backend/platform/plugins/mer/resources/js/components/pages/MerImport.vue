<template>
    <div>
        <div class="row row-cards mb-4">
            <div class="col-sm-6 col-lg-4">
                <div class="card card-sm">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto"><span class="bg-primary text-white avatar"><i class="ti ti-category"></i></span></div>
                            <div class="col">
                                <div class="font-weight-medium text-secondary">{{ t('total_categories', 'Tổng Danh Mục Sản Phẩm') }}</div>
                                <div class="text-dark fs-2 fw-bold">{{ formatNumber(stats.totalCategories) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-4">
                <div class="card card-sm">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto"><span class="bg-success text-white avatar"><i class="ti ti-packages"></i></span></div>
                            <div class="col">
                                <div class="font-weight-medium text-secondary">{{ t('total_products', 'Tổng Sản Phẩm') }}</div>
                                <div class="text-dark fs-2 fw-bold">{{ formatNumber(stats.totalProducts) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-4">
                <div class="card card-sm">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-auto"><span class="bg-info text-white avatar"><i class="ti ti-check"></i></span></div>
                            <div class="col">
                                <div class="font-weight-medium text-secondary">{{ t('in_stock_products', 'Sản Phẩm Đang Có Tồn Kho') }}</div>
                                <div class="text-dark fs-2 fw-bold">{{ formatNumber(stats.inStockProducts) }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <MerConsole ref="consoleEl" />

        <div class="row row-cards">
            <!-- Task 1 -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm">
                    <div class="card-header bg-light"><h3 class="card-title text-primary"><i class="ti ti-category me-2 fs-3"></i>{{ t('task_categories_title', '1. Import & Chuẩn Hóa Cây Danh Mục SEO') }}</h3></div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_categories_desc', 'Quét toàn bộ CSDL danh mục, tự động tạo MetaBox SEO, sinh slug chuẩn, gộp danh mục trùng lặp và dựng cây danh mục cấp 1, 2, 3 chuẩn TMĐT.') }}</p>
                        <form @submit.prevent="runTask('import_categories', t('task_categories_title', 'Import Cây Danh Mục Chuẩn SEO'), $event)">
                            <div class="mb-3">
                                <label class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" name="dump_db" value="1">
                                    <span class="form-check-label">{{ t('dump_db_opt', 'Xuất danh sách danh mục trong database (--dump-db)') }}</span>
                                </label>
                            </div>
                            <MerButton type="submit" variant="primary" icon="ti ti-player-play" custom-class="w-100">{{ t('run_categories_import', 'Chạy Import & Chuẩn Hóa Danh Mục') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Task 2 -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm">
                    <div class="card-header bg-light"><h3 class="card-title text-success"><i class="ti ti-download me-2 fs-3"></i>{{ t('task_shopcom_title', '2. Cào & Import Sản Phẩm Từ Shopcom.vn') }}</h3></div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_shopcom_desc', 'Tự động cào danh mục sản phẩm Shopcom.vn: tải Gallery ảnh về Media, gán Brand, gom Bộ sưu tập, thiết lập Tồn kho ảo.') }}</p>
                        <form @submit.prevent="runTask('scrape_shopcom', t('task_shopcom_title', 'Cào & Import Sản Phẩm Từ Shopcom'), $event)">
                            <div class="alert alert-info py-2 px-3 mb-3 fs-6"><i class="ti ti-info-circle me-1"></i>{{ t('skip_imported_hint', 'Tự động bỏ qua sản phẩm đã import trước đó.') }}</div>
                            <MerButton type="submit" variant="success" icon="ti ti-download" custom-class="w-100">{{ t('run_shopcom_import', 'Bắt Đầu Cào & Import Shopcom') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Task Wifipro -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm border-cyan">
                    <div class="card-header bg-cyan-lt">
                        <h3 class="card-title text-cyan"><i class="ti ti-wifi me-2 fs-3"></i>{{ t('task_wifipro_title', 'Cào & Đồng Bộ Toàn Diện Wifiprovn.com') }}</h3>
                        <div class="card-actions">
                            <a :href="routes['mer.cron.index']" class="btn btn-sm btn-outline-cyan"><i class="ti ti-settings me-1"></i>{{ t('cron_config', 'Cấu hình Cron') }}</a>
                        </div>
                    </div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_wifipro_desc', 'Cào toàn bộ Danh mục, SEO Meta, Sản phẩm, Gallery ảnh chuẩn SEO, Tồn kho ảo từ Wifiprovn.com.') }}</p>
                        <form @submit.prevent="runTask('scrape_wifipro', t('task_wifipro_title', 'Cào & Đồng Bộ Wifiprovn.com'), $event)">
                            <div class="row g-2 mb-2">
                                <div class="col-6"><label class="form-check form-switch mb-0"><input class="form-check-input" type="checkbox" name="sync_categories_only" value="1"><span class="form-check-label">{{ t('only_categories', 'Chỉ danh mục') }}</span></label></div>
                                <div class="col-6"><label class="form-check form-switch mb-0"><input class="form-check-input" type="checkbox" name="force" value="1"><span class="form-check-label">{{ t('overwrite_force', 'Ghi đè (--force)') }}</span></label></div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label mb-1">{{ t('limit_scrape_products', 'Giới hạn sản phẩm quét:') }}</label>
                                <input type="number" name="limit" class="form-control form-control-sm" value="50" min="1" max="1000">
                            </div>
                            <MerButton type="submit" variant="info" custom-class="text-white w-100" icon="ti ti-player-play">{{ t('run_wifipro_now', 'Bắt Đầu Cào Wifiprovn.com Ngay') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Task 3 -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm">
                    <div class="card-header bg-light"><h3 class="card-title text-warning"><i class="ti ti-photo me-2 fs-3"></i>{{ t('task_gallery_title', '3. Đồng Bộ Gallery Ảnh & Media Chuẩn SEO') }}</h3></div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_gallery_desc', 'Sửa ảnh lỗi, bổ sung Gallery từ Shopcom, tải ảnh gốc vào Media, sinh thumbnail (150x150, 300x300, 790x510), phân loại Brand / Category.') }}</p>
                        <form @submit.prevent="runTask('sync_products', t('task_gallery_title', 'Đồng Bộ Gallery Ảnh Sản Phẩm'), $event)">
                            <div class="mb-2"><label class="form-check form-switch"><input class="form-check-input" type="checkbox" name="force_image" value="1"><span class="form-check-label">{{ t('force_image_opt', 'Luôn tải lại ảnh (--force-image)') }}</span></label></div>
                            <div class="mb-3"><label class="form-check form-switch"><input class="form-check-input" type="checkbox" name="all" value="1" checked><span class="form-check-label">{{ t('process_all_opt', 'Xử lý toàn bộ sản phẩm (--all)') }}</span></label></div>
                            <MerButton type="submit" variant="warning" icon="ti ti-refresh" custom-class="w-100">{{ t('run_gallery_sync', 'Chạy Đồng Bộ Toàn Bộ Gallery & Media') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Task 4 -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm">
                    <div class="card-header bg-light"><h3 class="card-title text-danger"><i class="ti ti-packages me-2 fs-3"></i>{{ t('task_inventory_title', '4. Cập Nhật Tồn Kho & Hàng Đặt Trước') }}</h3></div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_inventory_desc', 'Thiết lập đồng loạt tồn kho ảo cho tất cả sản phẩm, bật đặt hàng khi hết kho hoặc chuyển sang Backorder.') }}</p>
                        <form @submit.prevent="runTask('update_inventory', t('task_inventory_title', 'Cập Nhật Tồn Kho Hàng Loạt'), $event, t('confirm_inventory_update', 'Bạn có chắc chắn muốn cập nhật lại tồn kho của toàn bộ sản phẩm?'))">
                            <div class="row g-2 mb-3">
                                <div class="col-md-6"><label class="form-label">{{ t('stock_qty', 'Số lượng tồn kho:') }}</label><input type="number" name="quantity" class="form-control" value="1000000" min="0" step="1"></div>
                                <div class="col-md-6">
                                    <label class="form-label">{{ t('warehouse_status', 'Trạng thái kho hàng:') }}</label>
                                    <MerSelect name="status" v-model="stockStatus" :options="stockStatusOptions" />
                                </div>
                            </div>
                            <MerButton type="submit" variant="danger" icon="ti ti-database-export" custom-class="w-100">{{ t('run_inventory_update', 'Cập Nhật Tồn Kho Tất Cả Sản Phẩm') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Fix Prices -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm border-teal">
                    <div class="card-header bg-teal-lt"><h3 class="card-title text-teal"><i class="ti ti-currency-dong me-2 fs-3"></i>{{ t('task_prices_title', 'Chuẩn Hóa & Sửa Toàn Bộ Giá Sai') }}</h3></div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_prices_desc', 'Quét và sửa sản phẩm bị sai giá: khôi phục giá bị cắt còn 1 chữ số (2đ, 3đ...), bù số 0 cho giá thiếu nghìn đồng, chuẩn hóa giá khuyến mãi.') }}</p>
                        <form @submit.prevent="runTask('fix_prices', t('task_prices_title', 'Chuẩn Hóa & Sửa Giá Sản Phẩm'), $event)">
                            <div class="alert alert-teal py-2 px-3 mb-3 fs-6"><i class="ti ti-check me-1"></i>{{ t('fix_prices_hint', 'Tự động khôi phục giá đúng cho máy trạm Dell Precision, HP Workstation và linh kiện.') }}</div>
                            <MerButton type="submit" variant="teal" icon="ti ti-wand" custom-class="text-white w-100">{{ t('run_fix_prices', 'Chạy Chuẩn Hóa & Sửa Lỗi Giá Ngay') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Task 5 -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm">
                    <div class="card-header bg-light"><h3 class="card-title text-secondary"><i class="ti ti-trash me-2 fs-3"></i>{{ t('task_clean_title', '5. Dọn Dẹp Bài Viết Rác & Sửa Thumbnail') }}</h3></div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_clean_desc', 'Dọn sạch bài viết trùng lặp, bài lỗi không ảnh, xóa danh mục scraper rác và đồng bộ thumbnail cho Blog.') }}</p>
                        <form @submit.prevent="runTask('clean_posts', t('task_clean_title', 'Dọn Dẹp Bài Viết Rác'), $event, t('confirm_clean_posts', 'Hệ thống sẽ quét và dọn sạch bài trùng lặp và ảnh lỗi. Tiếp tục?'))">
                            <div class="alert alert-secondary py-2 px-3 mb-3 fs-6"><i class="ti ti-shield-check me-1"></i>{{ t('force_clean_hint', 'Sử dụng --force để dọn dẹp an toàn và tự động.') }}</div>
                            <MerButton type="submit" variant="secondary" icon="ti ti-trash" custom-class="w-100">{{ t('run_clean_posts', 'Chạy Dọn Dẹp Bài Viết & Thumbnails') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Task 6 -->
            <div class="col-md-6">
                <div class="card h-100 shadow-sm">
                    <div class="card-header bg-light"><h3 class="card-title text-info"><i class="ti ti-bolt me-2 fs-3"></i>{{ t('task_speed_title', '6. Kích Hoạt Tăng Tốc & Nén WebP') }}</h3></div>
                    <div class="card-body">
                        <p class="text-muted">{{ t('task_speed_desc', 'Kích hoạt Page Speed Optimizer, chuyển đổi ảnh sang WebP (chất lượng 82%), giới hạn kích thước ảnh tải lên và làm sạch cache.') }}</p>
                        <form @submit.prevent="runTask('optimize_speed', t('task_speed_title', 'Tối Ưu Tốc Độ & Nén WebP'), $event)">
                            <div class="mb-3"><label class="form-check form-switch"><input class="form-check-input" type="checkbox" name="rebuild_thumbs" value="1"><span class="form-check-label">{{ t('rebuild_thumbs_opt', 'Nén và tạo lại thumbnail (--rebuild-thumbs)') }}</span></label></div>
                            <MerButton type="submit" variant="info" icon="ti ti-bolt" custom-class="w-100">{{ t('run_speed_optimize', 'Kích Hoạt Tối Ưu Tốc Độ Ngay') }}</MerButton>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { MerPageMeta } from '../../types/mer-admin';
import { importApi, type ImportStats, formatNumber } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import { t } from '../../services/i18n';
import MerConsole from '../MerConsole.vue';
import MerButton from '../MerButton.vue';
import MerSelect from '../MerSelect.vue';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta.routes;

const stats = ref<ImportStats>((props.data.stats as ImportStats) ?? { totalCategories: 0, totalProducts: 0, inStockProducts: 0 });
const consoleEl = ref<InstanceType<typeof MerConsole> | null>(null);

const stockStatus = ref('in_stock');
const stockStatusOptions = [
    { value: 'in_stock', label: t('in_stock_label', 'Còn hàng (In Stock)') },
    { value: 'on_backorder', label: t('on_backorder_label', 'Đặt hàng trước (Backorder)') },
];

async function runTask(action: string, title: string, event: Event, confirmMsg?: string): Promise<void> {
    if (confirmMsg && !window.confirm(confirmMsg)) {
        return;
    }
    const form = event.target as HTMLFormElement;
    const btn = form.querySelector<HTMLButtonElement>('button[type=submit]');
    if (btn) {
        btn.disabled = true;
    }
    consoleEl.value?.open(`${title}...`);
    consoleEl.value?.setContent(`🚀 [MER RUNNER] Starting task: ${action}...\n------------------------------------------------------------\n`);

    const res = await importApi.run(form, action);

    if (btn) {
        btn.disabled = false;
    }
    if (res.error) {
        consoleEl.value?.append(`❌ ERROR: ${res.message}`);
        consoleEl.value?.stop();
        notifyError(res.message || 'Có lỗi xảy ra!');
        return;
    }
    consoleEl.value?.append(`✅ RESULT:\n${res.data?.output || res.message || 'Success'}`);
    consoleEl.value?.stop();
    notifySuccess(res.message || 'Hoàn tất!');
}

onMounted(async () => {
    if (!stats.value.totalProducts) {
        const res = await importApi.stats();
        if (!res.error && res.data) {
            stats.value = res.data;
        }
    }
});
</script>
