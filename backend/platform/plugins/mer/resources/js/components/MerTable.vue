<template>
    <div class="mer-table-box">
        <div v-if="exportable && items && items.length > 0" class="d-flex justify-content-end mb-2">
            <button type="button" class="btn btn-sm btn-outline-success shadow-sm" @click="handleExport">
                <i class="ti ti-file-spreadsheet me-1"></i>{{ t('export_excel', 'Xuất Excel') }}
            </button>
        </div>
        <div ref="tableContainer" :class="['table-responsive', borderClass, containerClass]">
            <table
                :class="[
                    'table',
                    'table-vcenter',
                    cardTable ? 'card-table' : '',
                    hover ? 'table-hover' : '',
                    striped ? 'table-striped' : '',
                    bordered ? 'table-bordered' : '',
                    tableClass
                ]"
            >
                <thead v-if="$slots.header" :class="headClass || 'table-light'">
                    <slot name="header" />
                </thead>
                <tbody>
                    <tr v-if="loading">
                        <td :colspan="cols" class="text-center py-5">
                            <div class="spinner-border spinner-border-sm text-primary me-2" role="status"></div>
                            <span class="text-secondary fw-semibold">{{ loadingText || t('loading', 'Đang tải dữ liệu...') }}</span>
                        </td>
                    </tr>
                    <template v-else-if="items && items.length > 0">
                        <template v-if="$slots.row">
                            <slot
                                v-for="(item, index) in items"
                                :key="itemKey ? item[itemKey] : index"
                                name="row"
                                :item="item"
                                :index="index"
                            />
                        </template>
                        <slot v-else />
                    </template>
                    <tr v-else>
                        <td :colspan="cols" class="text-center py-5 text-muted">
                            <slot name="empty">
                                <div class="d-flex flex-column align-items-center justify-content-center">
                                    <i :class="[emptyIcon || 'ti ti-database-x', 'fs-1 text-secondary mb-2 opacity-50']"></i>
                                    <span class="small">{{ emptyText || t('no_data', 'Chưa có dữ liệu nào.') }}</span>
                                </div>
                            </slot>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { t } from '../services/i18n';
import { exportToExcel } from '../services/excelHelper';

const props = withDefaults(
    defineProps<{
        items?: any[];
        loading?: boolean;
        emptyText?: string;
        emptyIcon?: string;
        loadingText?: string;
        cols?: number;
        hover?: boolean;
        striped?: boolean;
        bordered?: boolean;
        cardTable?: boolean;
        headClass?: string;
        tableClass?: string;
        containerClass?: string;
        itemKey?: string;
        exportable?: boolean;
        exportFilename?: string;
    }>(),
    {
        items: () => [],
        loading: false,
        emptyText: '',
        emptyIcon: '',
        loadingText: '',
        cols: 10,
        hover: true,
        striped: false,
        bordered: false,
        cardTable: true,
        headClass: 'table-light',
        tableClass: '',
        containerClass: 'border rounded-2',
        itemKey: 'id',
        exportable: false,
        exportFilename: 'du_lieu_bang',
    }
);

const tableContainer = ref<HTMLElement | null>(null);

function handleExport(): void {
    if (!tableContainer.value) return;
    const table = tableContainer.value.querySelector('table');
    if (!table) return;

    const headers: string[] = [];
    const headerThs = table.querySelectorAll('thead th');
    headerThs.forEach(th => {
        const text = th.textContent?.trim() || '';
        // Bỏ qua cột hành động nếu không cần
        if (text && !text.toLowerCase().includes('hành động') && !text.toLowerCase().includes('thao tác')) {
            headers.push(text);
        }
    });

    const rows: string[][] = [];
    const bodyTrs = table.querySelectorAll('tbody tr');
    bodyTrs.forEach(tr => {
        const rowData: string[] = [];
        const tds = tr.querySelectorAll('td');
        if (tds.length === 0 || tds.length < headers.length) return;
        tds.forEach((td, idx) => {
            if (idx < headers.length) {
                rowData.push(td.innerText?.trim() || '');
            }
        });
        if (rowData.length > 0) {
            rows.push(rowData);
        }
    });

    exportToExcel(props.exportFilename || 'du_lieu_bang', headers, rows);
}

const borderClass = computed(() => (props.bordered ? '' : ''));
</script>
