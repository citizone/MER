<template>
    <div>
        <div class="page-header mb-4">
            <div class="row align-items-center">
                <div class="col">
                    <h2 class="page-title"><i class="ti ti-spider me-2 text-primary"></i>Content Scraper</h2>
                    <div class="text-muted mt-1">{{ t('scraper_subtitle', 'Tự động thu thập bài viết từ các website và đưa vào Blog') }}</div>
                </div>
                <div class="col-auto">
                    <MerButton variant="outline-danger" icon="ti ti-trash" custom-class="me-2" :disabled="busy" @click="cleanPosts">
                        {{ t('clean_posts', 'Dọn dẹp bài không ảnh / ảnh lỗi') }}
                    </MerButton>
                    <MerButton variant="success" icon="ti ti-bolt" custom-class="me-2" :disabled="busy" @click="runAll">
                        {{ t('run_all_sources', 'Chạy cào tất cả nguồn ngay') }}
                    </MerButton>
                    <a :href="routes['mer.scraper.create']" class="btn btn-primary"><i class="ti ti-plus me-1"></i>{{ t('add_source', 'Thêm Source') }}</a>
                </div>
            </div>
        </div>

        <div class="card shadow-sm border-0 mb-4">
            <div class="card-header border-bottom">
                <h3 class="card-title">{{ t('scrape_sources_list', 'Danh sách Scrape Sources') }}</h3>
                <div class="card-options"><span class="badge bg-blue-lt">{{ formatNumber(list?.total ?? 0) }} sources</span></div>
            </div>
            <MerTable :items="sources" :cols="7" :empty-text="t('no_sources_found', 'Chưa có source nào. Thêm source đầu tiên!')" empty-icon="ti ti-spider" container-class="">
                <template #header>
                    <tr>
                        <th>{{ t('name', 'Tên') }}</th>
                        <th>URL</th>
                        <th class="text-center">{{ t('status', 'Trạng thái') }}</th>
                        <th class="text-center">{{ t('scrape_interval', 'Chu kỳ quét') }}</th>
                        <th class="text-center">{{ t('total_scraped', 'Bài đã lấy') }}</th>
                        <th>{{ t('last_scraped', 'Lần cuối scrape') }}</th>
                        <th class="text-end" style="width: 170px; min-width: 160px;">{{ t('actions', 'Hành động') }}</th>
                    </tr>
                </template>
                <template #row="{ item: s }">
                    <tr>
                        <td><div class="fw-bold">{{ s.name }}</div></td>
                        <td>
                            <a :href="s.url" target="_blank" class="text-muted small"><i class="ti ti-external-link me-1"></i>{{ truncate(s.url, 50) }}</a>
                        </td>
                        <td class="text-center">
                            <span v-if="s.is_active" class="badge bg-success-lt text-success"><i class="ti ti-circle-filled me-1" style="font-size: 8px;"></i>{{ t('running', 'Đang chạy') }}</span>
                            <span v-else class="badge bg-secondary-lt text-secondary"><i class="ti ti-circle me-1" style="font-size: 8px;"></i>{{ t('paused', 'Tạm dừng') }}</span>
                        </td>
                        <td class="text-center">
                            <span v-if="s.scrape_interval_minutes < 60" class="badge bg-purple-lt fw-bold">{{ s.scrape_interval_minutes }} {{ t('minutes', 'phút') }}</span>
                            <span v-else class="badge bg-azure-lt">{{ Math.round(s.scrape_interval_minutes / 60) }} {{ t('hours', 'giờ') }}</span>
                        </td>
                        <td class="text-center">
                            <a :href="`${routes['mer.scraper.logs-data']}/${s.id}`" class="text-decoration-none">
                                <span class="badge bg-blue-lt">{{ s.total_scraped ?? 0 }}</span>
                            </a>
                        </td>
                        <td class="text-muted small">{{ s.last_scraped_at ? timeAgo(s.last_scraped_at) : t('never_scraped', 'Chưa scrape') }}</td>
                        <td class="text-end text-nowrap">
                            <div class="mer-actions-wrapper">
                                <button type="button" class="mer-btn-action mer-btn-run" :title="t('run_this_source_now', 'Chạy ngay nguồn này')" :disabled="runningId === s.id" @click="runNow(s)">
                                    <i class="ti" :class="runningId === s.id ? 'ti-loader ti-spin' : 'ti-player-play'"></i>
                                </button>
                                <a :href="`${routes['mer.scraper.logs-data']}/${s.id}`" class="mer-btn-action mer-btn-view" :title="t('view_posts_logs', 'Xem bài viết / Logs')"><i class="ti ti-eye"></i></a>
                                <a :href="`${routes['mer.scraper.update']}/${s.id}`" class="mer-btn-action mer-btn-edit" :title="t('edit_config', 'Sửa cấu hình')"><i class="ti ti-edit"></i></a>
                                <button type="button" class="mer-btn-action mer-btn-delete" :title="t('delete_source', 'Xóa nguồn này')" @click="destroy(s.id)"><i class="ti ti-trash"></i></button>
                            </div>
                        </td>
                    </tr>
                </template>
            </MerTable>
            <MerPagination v-if="list" :list="list" @page="p => load(p)" @per-page="n => load(1, n)" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { MerPageMeta, MerScrapeSource, MerListResponse } from '../../types/mer-admin';
import { scraperApi, formatNumber } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import { t } from '../../services/i18n';
import MerPagination from '../MerPagination.vue';
import MerButton from '../MerButton.vue';
import MerTable from '../MerTable.vue';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta.routes;

const sources = ref<MerScrapeSource[]>((props.data.sources as MerScrapeSource[]) ?? []);
const list = ref<MerListResponse<MerScrapeSource> | null>((props.data.sourcesList as MerListResponse<MerScrapeSource>) ?? null);
const busy = ref(false);
const runningId = ref<number | null>(null);

function truncate(text: string, n: number): string {
    return text.length > n ? `${text.slice(0, n)}…` : text;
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

async function load(page = 1, perPage = 20): Promise<void> {
    const res = await scraperApi.list({ page: String(page), per_page: String(perPage) });
    if (!res.error && res.data) {
        sources.value = res.data.data;
        list.value = res.data;
    }
}

async function runNow(s: MerScrapeSource): Promise<void> {
    runningId.value = s.id;
    const res = await scraperApi.runNow(s.id);
    runningId.value = null;
    if (res.error) {
        notifyError(res.message || t('scraper_run_error', 'Lỗi khi chạy scraper'));
        return;
    }
    notifySuccess(res.message || t('completed', 'Hoàn tất!'));
    await load(list.value?.current_page ?? 1);
}

async function runAll(): Promise<void> {
    if (!window.confirm(t('confirm_run_all_sources', 'Bắt đầu cào tất cả các nguồn đang kích hoạt? Hệ thống sẽ tự động bỏ qua các bài đã có.'))) {
        return;
    }
    busy.value = true;
    const res = await scraperApi.runAll();
    busy.value = false;
    if (res.error) {
        notifyError(res.message || t('scraper_run_error', 'Lỗi khi chạy scraper'));
        return;
    }
    notifySuccess(res.message || t('scan_completed', 'Quét hoàn tất!'));
    await load(1);
}

async function cleanPosts(): Promise<void> {
    if (!window.confirm(t('confirm_clean_posts', 'Bạn có chắc chắn muốn quét và xóa vĩnh viễn tất cả bài viết không có ảnh hoặc ảnh bị lỗi?'))) {
        return;
    }
    busy.value = true;
    const res = await scraperApi.cleanPosts();
    busy.value = false;
    if (res.error) {
        notifyError(res.message || t('clean_error', 'Lỗi khi dọn dẹp'));
        return;
    }
    notifySuccess(res.message || t('clean_completed', 'Dọn dẹp hoàn tất!'));
}

async function destroy(id: number): Promise<void> {
    if (!window.confirm(t('confirm_delete_source', 'Bạn chắc chắn muốn xóa source này?'))) {
        return;
    }
    const res = await scraperApi.destroy(id);
    if (res.error) {
        notifyError(res.message || t('delete_failed', 'Xóa thất bại'));
        return;
    }
    notifySuccess(res.message || t('source_deleted', 'Đã xóa source!'));
    await load(list.value?.current_page ?? 1);
}

onMounted(() => {
    if (!sources.value.length) {
        void load(1);
    }
});
</script>
