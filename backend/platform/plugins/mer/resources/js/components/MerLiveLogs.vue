<template>
    <div class="mer-live-logs card shadow-sm border-0" style="border-radius: 12px; overflow: hidden;">
        <!-- Header -->
        <div class="card-header bg-transparent border-bottom p-3 d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div class="d-flex align-items-center gap-2">
                <span class="badge bg-dark text-white p-1.5 rounded-2">
                    <i class="ti ti-terminal-2 fs-4"></i>
                </span>
                <div>
                    <h4 class="card-title mb-0 fw-bold fs-5 text-body">{{ title }}</h4>
                    <p class="text-secondary small mb-0">{{ subtitle }}</p>
                </div>
            </div>

            <!-- Toolbar Controls -->
            <div class="d-flex align-items-center gap-2 flex-wrap">
                <!-- Search Box -->
                <div class="input-group input-group-sm" style="max-width: 220px;">
                    <span class="input-group-text bg-light border-end-0"><i class="ti ti-search text-secondary"></i></span>
                    <input
                        v-model="searchQuery"
                        type="text"
                        class="form-control border-start-0"
                        placeholder="Tìm kiếm log..."
                    />
                </div>

                <!-- Level Filters -->
                <div class="btn-group btn-group-sm" role="group">
                    <button
                        v-for="lvl in levels"
                        :key="lvl.value"
                        type="button"
                        class="btn btn-outline-secondary btn-sm"
                        :class="{ 'active fw-bold btn-primary text-white': activeLevel === lvl.value }"
                        @click="activeLevel = lvl.value"
                    >
                        {{ lvl.label }}
                    </button>
                </div>

                <!-- Refresh / Clear Buttons -->
                <button
                    type="button"
                    class="btn btn-outline-secondary btn-sm"
                    :disabled="loading"
                    title="Làm mới log"
                    @click="emit('refresh')"
                >
                    <i class="ti ti-refresh" :class="{ 'ti-spin': loading }"></i>
                </button>
                <button
                    type="button"
                    class="btn btn-outline-secondary btn-sm"
                    title="Xóa màn hình log tạm"
                    @click="clearLogs"
                >
                    <i class="ti ti-trash"></i>
                </button>
            </div>
        </div>

        <!-- Log Stream Body -->
        <div class="card-body p-0">
            <div
                class="log-stream-container font-monospace p-3 bg-dark text-light"
                style="max-height: 380px; min-height: 200px; overflow-y: auto; font-size: 12px; line-height: 1.6;"
            >
                <div v-if="filteredLogs.length === 0" class="text-secondary text-center py-4">
                    <i class="ti ti-file-text fs-2 mb-2 d-block opacity-50"></i>
                    <span>Không có bản ghi log nào phù hợp với bộ lọc hiện tại.</span>
                </div>

                <div
                    v-for="(log, idx) in filteredLogs"
                    :key="log.id || idx"
                    class="log-entry d-flex align-items-start gap-2 py-1.5 border-bottom border-secondary border-opacity-25"
                >
                    <!-- Timestamp -->
                    <span class="text-secondary small text-nowrap" style="font-size: 11px;">
                        [{{ log.time || defaultTime }}]
                    </span>

                    <!-- Level Badge -->
                    <span
                        class="badge text-uppercase"
                        :class="levelBadgeClass(log.level)"
                        style="font-size: 10px; padding: 2px 6px;"
                    >
                        {{ log.level }}
                    </span>

                    <!-- Source Tag -->
                    <span v-if="log.source" class="badge bg-secondary bg-opacity-25 text-info-emphasis" style="font-size: 10px;">
                        {{ log.source }}
                    </span>

                    <!-- Log Message -->
                    <div class="flex-fill text-light">
                        <span :class="logTextColor(log.level)">{{ log.message }}</span>
                        <!-- Expandable Details / Context -->
                        <div v-if="log.context && Object.keys(log.context).length" class="mt-1">
                            <button
                                type="button"
                                class="btn btn-sm btn-link text-info p-0 text-decoration-none small"
                                style="font-size: 11px;"
                                @click="toggleContext(log)"
                            >
                                <i :class="expandedLogs.includes(log.id || idx) ? 'ti ti-chevron-up' : 'ti ti-chevron-down'" class="me-0.5"></i>
                                {{ expandedLogs.includes(log.id || idx) ? 'Thu gọn chi tiết' : 'Xem payload chi tiết' }}
                            </button>
                            <pre
                                v-if="expandedLogs.includes(log.id || idx)"
                                class="mt-1 p-2 rounded bg-black text-success small mb-0"
                                style="max-height: 140px; overflow: auto; font-size: 11px;"
                            >{{ JSON.stringify(log.context, null, 2) }}</pre>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Footer -->
        <div class="card-footer bg-transparent border-top py-2 px-3 d-flex align-items-center justify-content-between text-secondary small" style="font-size: 11.5px;">
            <div>
                <span class="badge bg-success-subtle text-success me-1 p-1 rounded-circle"></span>
                <span>Luồng ghi log hoạt động trực tiếp (Audit Stream Active)</span>
            </div>
            <div>
                <span>Hiển thị <strong>{{ filteredLogs.length }}</strong> / {{ localLogs.length }} bản ghi</span>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';

export interface LogItem {
    id?: string | number;
    time?: string;
    level: 'info' | 'success' | 'warning' | 'error';
    source?: string;
    message: string;
    context?: Record<string, unknown>;
}

const props = withDefaults(defineProps<{
    title?: string;
    subtitle?: string;
    logs?: LogItem[];
    loading?: boolean;
}>(), {
    title: 'Nhật Ký & Hoạt Động Hệ Thống (Audit & Event Logs)',
    subtitle: 'Theo dõi sự kiện thời gian thực, lịch sử thao tác và cảnh báo phát sinh',
    logs: () => [
        { time: '11:04:12', level: 'success', source: 'CRON', message: 'mer:scrape đã hoàn thành cập nhật 24 bài viết mới thành công.' },
        { time: '11:03:50', level: 'info', source: 'API', message: 'RESTful API v2 tiếp nhận 142 requests từ Controller hạ tầng.' },
        { time: '11:02:18', level: 'info', source: 'ORDER', message: 'Đơn hàng #MER-1092 đã chuyển sang trạng thái Đang giao hàng.' },
        { time: '10:59:04', level: 'warning', source: 'WAREHOUSE', message: 'Kho Tổng TP.HCM: Mã SKU-WIFI-09 có tồn dưới ngưỡng an toàn (5 cái).' },
        { time: '10:55:12', level: 'success', source: 'PLUGIN', message: '36/36 Plugins lõi và vệ tinh hoạt động ở trạng thái tối ưu.' },
    ],
    loading: false,
});

const emit = defineEmits<{
    (e: 'refresh'): void;
    (e: 'clear'): void;
}>();

const levels = [
    { label: 'Tất cả', value: 'all' },
    { label: 'Info', value: 'info' },
    { label: 'Success', value: 'success' },
    { label: 'Warning', value: 'warning' },
    { label: 'Error', value: 'error' },
];

const activeLevel = ref('all');
const searchQuery = ref('');
const localLogs = ref<LogItem[]>([...props.logs]);
const expandedLogs = ref<Array<string | number>>([]);

const defaultTime = computed(() => {
    const now = new Date();
    return now.toTimeString().split(' ')[0];
});

const filteredLogs = computed(() => {
    return localLogs.value.filter(item => {
        if (activeLevel.value !== 'all' && item.level !== activeLevel.value) {
            return false;
        }
        if (searchQuery.value) {
            const q = searchQuery.value.toLowerCase();
            const msgMatch = item.message.toLowerCase().includes(q);
            const srcMatch = item.source ? item.source.toLowerCase().includes(q) : false;
            return msgMatch || srcMatch;
        }
        return true;
    });
});

function levelBadgeClass(lvl: string): string {
    switch (lvl) {
        case 'success': return 'bg-success text-white';
        case 'warning': return 'bg-warning text-dark';
        case 'error': return 'bg-danger text-white';
        default: return 'bg-primary text-white';
    }
}

function logTextColor(lvl: string): string {
    switch (lvl) {
        case 'success': return 'text-success-emphasis';
        case 'warning': return 'text-warning';
        case 'error': return 'text-danger';
        default: return 'text-light';
    }
}

function toggleContext(log: LogItem) {
    const id = log.id || localLogs.value.indexOf(log);
    const pos = expandedLogs.value.indexOf(id);
    if (pos >= 0) {
        expandedLogs.value.splice(pos, 1);
    } else {
        expandedLogs.value.push(id);
    }
}

function clearLogs() {
    localLogs.value = [];
    emit('clear');
}
</script>