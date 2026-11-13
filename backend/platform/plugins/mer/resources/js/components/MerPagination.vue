<template>
    <div class="card-footer d-flex flex-column flex-md-row align-items-center justify-content-between gap-3 py-3 border-top bg-light-subtle">
        <div class="d-flex flex-wrap align-items-center gap-3 text-secondary small">
            <div class="d-flex align-items-center gap-2">
                <span>{{ t('display', 'Hiển thị') }}</span>
                <select
                    class="form-select form-select-sm"
                    style="width: 88px; display: inline-block;"
                    :value="currentPerPage"
                    @change="onPerPageChange(($event.target as HTMLSelectElement).value)"
                >
                    <option v-for="size in sizes" :key="size" :value="size">{{ size }}</option>
                    <option v-if="allowAll" value="all">{{ t('all', 'Tất cả') }}</option>
                </select>
                <span>{{ t('records', 'bản ghi') }}</span>
            </div>
            <div class="border-start ps-3 d-flex align-items-center gap-1">
                <i class="ti ti-world text-muted"></i>
                <span>{{ t('showing_from', 'Hiển thị từ') }}</span>
                <strong class="text-dark">{{ list.from ?? 0 }}</strong>
                <span>{{ t('to', 'đến') }}</span>
                <strong class="text-dark">{{ list.to ?? 0 }}</strong>
                <span>{{ t('in_total_of', 'trong tổng số') }}</span>
                <span class="badge bg-secondary text-secondary-fg fw-bold">{{ formatNumber(list.total) }}</span>
                <span>{{ t('records', 'bản ghi') }}</span>
            </div>
        </div>

        <ul v-if="list.last_page > 1" class="pagination m-0 pagination-sm">
            <li class="page-item" :class="{ disabled: list.current_page <= 1 }">
                <a class="page-link" href="#" @click.prevent="go(list.current_page - 1)"><i class="ti ti-chevron-left"></i></a>
            </li>
            <li
                v-for="p in pages"
                :key="p"
                class="page-item"
                :class="{ active: p === list.current_page, disabled: p === 0 }"
            >
                <span v-if="p === 0" class="page-link">...</span>
                <a v-else class="page-link" href="#" @click.prevent="go(p)">{{ p }}</a>
            </li>
            <li class="page-item" :class="{ disabled: list.current_page >= list.last_page }">
                <a class="page-link" href="#" @click.prevent="go(list.current_page + 1)"><i class="ti ti-chevron-right"></i></a>
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { MerListResponse } from '../types/mer-admin';
import { formatNumber } from '../services/merAdminClient';
import { t } from '../services/i18n';

const props = defineProps<{
    list: MerListResponse<unknown>;
    sizes?: number[];
    allowAll?: boolean;
}>();
const emit = defineEmits<{ (e: 'page', p: number): void; (e: 'per-page', n: number): void }>();

const sizes = computed(() => props.sizes ?? [5, 10, 15, 20, 50, 100]);
const allowAll = computed(() => props.allowAll !== false);

// Show "all" in select if per_page is very large (>= 9999)
const currentPerPage = computed(() =>
    props.list.per_page >= 9999 ? 'all' : props.list.per_page,
);

function onPerPageChange(val: string): void {
    emit('per-page', val === 'all' ? 9999 : Number(val));
}

const pages = computed<number[]>(() => {
    const cur = props.list.current_page;
    const last = props.list.last_page;
    const out: number[] = [];
    const start = Math.max(1, cur - 2);
    const end = Math.min(last, cur + 2);
    if (start > 1) {
        out.push(1);
        if (start > 2) {
            out.push(0);
        }
    }
    for (let i = start; i <= end; i++) {
        out.push(i);
    }
    if (end < last) {
        if (end < last - 1) {
            out.push(0);
        }
        out.push(last);
    }
    return out;
});

function go(p: number): void {
    if (p >= 1 && p <= props.list.last_page && p !== props.list.current_page) {
        emit('page', p);
    }
}
</script>
