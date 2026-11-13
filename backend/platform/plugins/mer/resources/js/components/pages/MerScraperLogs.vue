<template>
    <div class="container-xl">
        <div class="page-header mb-4">
            <div class="row align-items-center">
                <div class="col">
                    <h2 class="page-title"><i class="ti ti-history me-2 text-primary"></i>{{ t('scrape_logs', 'Scrape Logs') }}: {{ source?.name }}</h2>
                </div>
                <div class="col-auto">
                    <a :href="routes['mer.scraper.index']" class="btn btn-secondary"><i class="ti ti-arrow-left me-1"></i>{{ t('back', 'Quay lại') }}</a>
                </div>
            </div>
        </div>

        <div class="row g-3 mb-4">
            <div class="col-sm-4">
                <div class="card text-center shadow-sm p-3">
                    <div class="text-muted small mb-1">{{ t('total_posts_scraped', 'Tổng bài đã scrape') }}</div>
                    <div class="display-6 fw-bold text-success">{{ formatNumber(stats.success) }}</div>
                </div>
            </div>
            <div class="col-sm-4">
                <div class="card text-center shadow-sm p-3">
                    <div class="text-muted small mb-1">{{ t('error', 'Lỗi') }}</div>
                    <div class="display-6 fw-bold text-danger">{{ formatNumber(stats.failed) }}</div>
                </div>
            </div>
            <div class="col-sm-4">
                <div class="card text-center shadow-sm p-3">
                    <div class="text-muted small mb-1">{{ t('last_scraped_at', 'Lần cuối scrape') }}</div>
                    <div class="fw-bold mt-1">{{ source?.last_scraped_at ? timeAgo(source.last_scraped_at) : t('not_yet', 'Chưa') }}</div>
                </div>
            </div>
        </div>

        <div class="card shadow-sm border-0 mb-4">
            <MerTable :items="logs" :cols="6" :empty-text="t('no_logs_found', 'Chưa có log nào')" container-class="">
                <template #header>
                    <tr>
                        <th>#</th>
                        <th>{{ t('scraped_url', 'URL đã scrape') }}</th>
                        <th class="text-center">{{ t('status', 'Trạng thái') }}</th>
                        <th>{{ t('article', 'Bài viết') }}</th>
                        <th>{{ t('time', 'Thời gian') }}</th>
                        <th>{{ t('note', 'Ghi chú') }}</th>
                    </tr>
                </template>
                <template #row="{ item: log }">
                    <tr>
                        <td class="text-muted">{{ log.id }}</td>
                        <td>
                            <a :href="String(log.url_scraped)" target="_blank" class="text-decoration-none small">
                                <i class="ti ti-external-link me-1"></i>{{ truncate(String(log.url_scraped ?? ''), 60) }}
                            </a>
                        </td>
                        <td class="text-center">
                            <span v-if="log.status === 'success'" class="badge bg-success-lt text-success"><i class="ti ti-check me-1"></i>OK</span>
                            <span v-else-if="log.status === 'failed'" class="badge bg-danger-lt text-danger"><i class="ti ti-x me-1"></i>{{ t('failed', 'Lỗi') }}</span>
                            <span v-else class="badge bg-secondary-lt">{{ t('skipped', 'Bỏ qua') }}</span>
                        </td>
                        <td>
                            <a v-if="log.post_id" :href="`${routes['posts.edit']}/${log.post_id}`" class="btn btn-sm btn-outline-primary" target="_blank">
                                <i class="ti ti-article me-1"></i>#{{ log.post_id }}
                            </a>
                            <span v-else class="text-muted">—</span>
                        </td>
                        <td class="text-muted small">{{ formatDateTime(String(log.scraped_at ?? '')) }}</td>
                        <td class="text-muted small">{{ log.message }}</td>
                    </tr>
                </template>
            </MerTable>
            <MerPagination v-if="logList" :list="logList" @page="p => load(p)" @per-page="n => load(1, n)" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { MerPageMeta, MerScrapeSource, MerListResponse } from '../../types/mer-admin';
import { scraperApi, formatNumber } from '../../services/merAdminClient';
import MerPagination from '../MerPagination.vue';
import MerTable from '../MerTable.vue';
import { t } from '../../services/i18n';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta.routes;

const source = ref<MerScrapeSource | null>((props.data.source as MerScrapeSource) ?? null);
const stats = ref((props.data.stats as { success: number; failed: number; lastRun: string | null }) ?? { success: 0, failed: 0, lastRun: null });
const logs = ref<Record<string, unknown>[]>((props.data.logs as Record<string, unknown>[]) ?? []);
const logList = ref<MerListResponse<Record<string, unknown>> | null>((props.data.logsList as MerListResponse<Record<string, unknown>>) ?? null);
const sourceId = Number(props.data.sourceId ?? 0);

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

function formatDateTime(iso: string): string {
    return iso ? new Date(iso).toLocaleString('vi-VN') : '-';
}

async function load(page = 1, perPage = 30): Promise<void> {
    const res = await scraperApi.logs(sourceId, { page: String(page), per_page: String(perPage) });
    if (!res.error && res.data) {
        source.value = res.data.source;
        stats.value = res.data.stats;
        logs.value = res.data.logs.data as unknown as Record<string, unknown>[];
        logList.value = res.data.logs;
    }
}

onMounted(() => {
    if (!logs.value.length && sourceId) {
        void load(1);
    }
});
</script>
