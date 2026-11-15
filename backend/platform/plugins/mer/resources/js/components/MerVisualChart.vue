<template>
    <div class="mer-visual-chart card border-0 shadow-sm" style="border-radius: 12px; overflow: hidden;">
        <div class="card-header bg-transparent border-0 pt-3 px-3 pb-1 d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
                <div class="d-flex align-items-center gap-2">
                    <span v-if="icon" class="badge p-1.5 rounded-2" :class="iconBadgeClass">
                        <i :class="icon" class="fs-4"></i>
                    </span>
                    <h4 class="card-title mb-0 fw-bold fs-5 text-body">{{ title }}</h4>
                    <span v-if="badge" class="badge bg-primary-subtle text-primary rounded-pill px-2.5 py-1 font-monospace small">
                        {{ badge }}
                    </span>
                </div>
                <p v-if="subtitle" class="text-secondary small mb-0 mt-1">{{ subtitle }}</p>
            </div>

            <!-- Chart Period Filter / Controls -->
            <div class="d-flex align-items-center gap-1.5">
                <div v-if="periods && periods.length" class="btn-group btn-group-sm" role="group">
                    <button
                        v-for="p in periods"
                        :key="p.value"
                        type="button"
                        class="btn btn-outline-secondary btn-sm"
                        :class="{ 'active fw-bold btn-primary text-white': selectedPeriod === p.value }"
                        @click="changePeriod(p.value)"
                    >
                        {{ p.label }}
                    </button>
                </div>
                <slot name="extra-actions"></slot>
            </div>
        </div>

        <div class="card-body p-3">
            <!-- AREA TREND CHART -->
            <div v-if="type === 'area'" class="chart-area-container">
                <!-- Top Summary Stats -->
                <div v-if="summaryStats && summaryStats.length" class="row g-2 mb-3">
                    <div v-for="(stat, idx) in summaryStats" :key="idx" class="col">
                        <div class="p-2.5 rounded-3 bg-light-subtle border border-light-subtle">
                            <div class="text-secondary small text-uppercase fw-semibold" style="font-size: 11px;">{{ stat.label }}</div>
                            <div class="d-flex align-items-baseline gap-2 mt-0.5">
                                <span class="fs-4 fw-bold text-body">{{ stat.value }}</span>
                                <span v-if="stat.trend" class="small fw-semibold d-inline-flex align-items-center" :class="stat.trend >= 0 ? 'text-success' : 'text-danger'">
                                    <i :class="stat.trend >= 0 ? 'ti ti-arrow-up-right' : 'ti ti-arrow-down-right'" class="me-0.5"></i>
                                    {{ Math.abs(stat.trend) }}%
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- SVG Area Graph -->
                <div class="svg-chart-wrapper position-relative" style="height: 180px; width: 100%;">
                    <svg viewBox="0 0 600 180" class="w-100 h-100" preserveAspectRatio="none">
                        <defs>
                            <linearGradient :id="`chartGrad-${chartId}`" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" :stop-color="primaryColor" stop-opacity="0.38" />
                                <stop offset="100%" :stop-color="primaryColor" stop-opacity="0.02" />
                            </linearGradient>
                            <linearGradient :id="`secondaryGrad-${chartId}`" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" :stop-color="secondaryColor" stop-opacity="0.25" />
                                <stop offset="100%" :stop-color="secondaryColor" stop-opacity="0.01" />
                            </linearGradient>
                        </defs>

                        <!-- Horizontal Grid Lines -->
                        <line x1="0" y1="30" x2="600" y2="30" stroke="currentColor" stroke-opacity="0.08" stroke-dasharray="4,4" />
                        <line x1="0" y1="75" x2="600" y2="75" stroke="currentColor" stroke-opacity="0.08" stroke-dasharray="4,4" />
                        <line x1="0" y1="120" x2="600" y2="120" stroke="currentColor" stroke-opacity="0.08" stroke-dasharray="4,4" />
                        <line x1="0" y1="165" x2="600" y2="165" stroke="currentColor" stroke-opacity="0.12" />

                        <!-- Secondary Series Area & Line (if provided) -->
                        <path v-if="secondaryPath" :d="secondaryAreaPath" :fill="`url(#secondaryGrad-${chartId})`" />
                        <path v-if="secondaryPath" :d="secondaryPath" fill="none" :stroke="secondaryColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />

                        <!-- Primary Area Fill -->
                        <path :d="primaryAreaPath" :fill="`url(#chartGrad-${chartId})`" />

                        <!-- Primary Line Stroke -->
                        <path :d="primaryPath" fill="none" :stroke="primaryColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />

                        <!-- Data Points -->
                        <g v-for="(pt, i) in normalizedPoints" :key="i">
                            <circle
                                :cx="pt.x"
                                :cy="pt.y"
                                r="4"
                                :fill="primaryColor"
                                stroke="#ffffff"
                                stroke-width="2"
                                class="chart-point transition-all"
                            />
                        </g>
                    </svg>

                    <!-- Bottom Labels -->
                    <div class="d-flex justify-content-between text-secondary small px-1 mt-1" style="font-size: 11px;">
                        <span v-for="(lbl, idx) in labels" :key="idx">{{ lbl }}</span>
                    </div>
                </div>
            </div>

            <!-- MULTI-BAR COMPARISON CHART -->
            <div v-else-if="type === 'bar'" class="chart-bar-container">
                <div class="d-flex align-items-end justify-content-between gap-2 pt-3" style="height: 180px;">
                    <div v-for="(item, idx) in barData" :key="idx" class="d-flex flex-column align-items-center flex-fill h-100 justify-content-end">
                        <div class="small fw-bold text-body mb-1" style="font-size: 11px;">{{ item.valueText || item.value }}</div>
                        <div class="w-100 rounded-top transition-all" :style="{
                            height: `${Math.max(8, (item.value / maxBarValue) * 125)}px`,
                            backgroundColor: item.color || primaryColor,
                            maxWidth: '38px',
                            opacity: 0.9
                        }"></div>
                        <div class="text-secondary small text-truncate text-center w-100 mt-2" style="font-size: 11px;" :title="item.label">
                            {{ item.label }}
                        </div>
                    </div>
                </div>
            </div>

            <!-- DONUT / DISTRIBUTION GAUGE -->
            <div v-else-if="type === 'donut'" class="chart-donut-container">
                <div class="row align-items-center g-3">
                    <div class="col-auto text-center position-relative">
                        <svg viewBox="0 0 120 120" style="width: 120px; height: 120px; transform: rotate(-90deg);">
                            <circle cx="60" cy="60" r="48" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="14" />
                            <circle
                                v-for="(seg, idx) in donutSegments"
                                :key="idx"
                                cx="60"
                                cy="60"
                                r="48"
                                fill="none"
                                :stroke="seg.color"
                                stroke-width="14"
                                :stroke-dasharray="`${seg.length} ${301.59 - seg.length}`"
                                :stroke-dashoffset="seg.offset"
                                stroke-linecap="round"
                            />
                        </svg>
                        <div class="position-absolute top-50 start-50 translate-middle text-center" style="transform: translate(-50%, -50%);">
                            <div class="fs-4 fw-bold text-body lh-1">{{ centerValue || '100%' }}</div>
                            <div class="text-secondary small" style="font-size: 10px;">{{ centerLabel || 'Tỷ Lệ' }}</div>
                        </div>
                    </div>
                    <div class="col">
                        <div class="d-flex flex-column gap-2">
                            <div v-for="(item, idx) in donutItems" :key="idx" class="d-flex align-items-center justify-content-between p-1.5 rounded-2 bg-light-subtle">
                                <div class="d-flex align-items-center gap-2">
                                    <span class="rounded-circle d-inline-block" :style="{ width: '10px', height: '10px', backgroundColor: item.color }"></span>
                                    <span class="text-secondary small fw-medium">{{ item.label }}</span>
                                </div>
                                <span class="fw-bold small text-body">{{ item.valueText || item.value }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

export interface ChartStat {
    label: string;
    value: string | number;
    trend?: number;
}

export interface BarItem {
    label: string;
    value: number;
    valueText?: string;
    color?: string;
}

export interface DonutItem {
    label: string;
    value: number;
    valueText?: string;
    color: string;
}

const props = withDefaults(defineProps<{
    title: string;
    subtitle?: string;
    icon?: string;
    iconBadgeClass?: string;
    badge?: string;
    type?: 'area' | 'bar' | 'donut';
    primaryColor?: string;
    secondaryColor?: string;
    labels?: string[];
    values?: number[];
    secondaryValues?: number[];
    summaryStats?: ChartStat[];
    barData?: BarItem[];
    donutItems?: DonutItem[];
    centerValue?: string;
    centerLabel?: string;
    periods?: Array<{ label: string; value: string }>;
}>(), {
    type: 'area',
    primaryColor: '#9d4826',
    secondaryColor: '#3b82f6',
    iconBadgeClass: 'bg-primary text-white',
    labels: () => ['Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7', 'CN'],
    values: () => [35, 52, 48, 65, 80, 72, 95],
    secondaryValues: undefined,
    barData: () => [],
    donutItems: () => [],
    periods: () => [
        { label: '7 Ngày', value: '7d' },
        { label: '30 Ngày', value: '30d' },
    ],
});

const emit = defineEmits<{
    (e: 'period-change', value: string): void;
}>();

const chartId = Math.random().toString(36).substring(2, 9);
const selectedPeriod = ref(props.periods?.[0]?.value || '7d');

function changePeriod(val: string) {
    selectedPeriod.value = val;
    emit('period-change', val);
}

// Coordinate calculation for Area Chart
const normalizedPoints = computed(() => {
    const raw = props.values && props.values.length ? props.values : [0];
    const min = Math.min(...raw);
    const max = Math.max(...raw) || 1;
    const range = (max - min) || 1;
    const width = 600;
    const height = 150;
    const topPadding = 20;

    return raw.map((val, idx) => {
        const x = raw.length > 1 ? (idx / (raw.length - 1)) * (width - 40) + 20 : width / 2;
        const normalizedY = (val - min) / range;
        const y = height - (normalizedY * (height - topPadding)) + 10;
        return { x, y, val };
    });
});

const primaryPath = computed(() => {
    const pts = normalizedPoints.value;
    if (!pts.length) return '';
    return pts.reduce((acc, pt, i) => {
        if (i === 0) return `M ${pt.x} ${pt.y}`;
        // Simple cubic bezier smoothing
        const prev = pts[i - 1];
        const cpX1 = prev.x + (pt.x - prev.x) / 2;
        const cpY1 = prev.y;
        const cpX2 = prev.x + (pt.x - prev.x) / 2;
        const cpY2 = pt.y;
        return `${acc} C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${pt.x} ${pt.y}`;
    }, '');
});

const primaryAreaPath = computed(() => {
    const line = primaryPath.value;
    if (!line) return '';
    const pts = normalizedPoints.value;
    const last = pts[pts.length - 1];
    const first = pts[0];
    return `${line} L ${last.x} 175 L ${first.x} 175 Z`;
});

const secondaryPoints = computed(() => {
    if (!props.secondaryValues || !props.secondaryValues.length) return [];
    const raw = props.secondaryValues;
    const min = Math.min(...raw);
    const max = Math.max(...raw) || 1;
    const range = (max - min) || 1;
    const width = 600;
    const height = 150;
    const topPadding = 20;

    return raw.map((val, idx) => {
        const x = raw.length > 1 ? (idx / (raw.length - 1)) * (width - 40) + 20 : width / 2;
        const normalizedY = (val - min) / range;
        const y = height - (normalizedY * (height - topPadding)) + 10;
        return { x, y, val };
    });
});

const secondaryPath = computed(() => {
    const pts = secondaryPoints.value;
    if (!pts.length) return '';
    return pts.reduce((acc, pt, i) => {
        if (i === 0) return `M ${pt.x} ${pt.y}`;
        const prev = pts[i - 1];
        const cpX1 = prev.x + (pt.x - prev.x) / 2;
        const cpY1 = prev.y;
        const cpX2 = prev.x + (pt.x - prev.x) / 2;
        const cpY2 = pt.y;
        return `${acc} C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${pt.x} ${pt.y}`;
    }, '');
});

const secondaryAreaPath = computed(() => {
    const line = secondaryPath.value;
    if (!line) return '';
    const pts = secondaryPoints.value;
    const last = pts[pts.length - 1];
    const first = pts[0];
    return `${line} L ${last.x} 175 L ${first.x} 175 Z`;
});

// Bar Chart Max value
const maxBarValue = computed(() => {
    if (!props.barData || !props.barData.length) return 1;
    return Math.max(...props.barData.map(b => b.value)) || 1;
});

// Donut calculation (circumference = 2 * PI * 48 ~= 301.59)
const donutSegments = computed(() => {
    const total = props.donutItems?.reduce((acc, item) => acc + item.value, 0) || 1;
    let accumulated = 0;
    const circumference = 301.59;

    return props.donutItems?.map(item => {
        const length = (item.value / total) * circumference;
        const offset = -accumulated;
        accumulated += length;
        return {
            color: item.color,
            length,
            offset
        };
    }) || [];
});
</script>

<style scoped>
.chart-point:hover {
    r: 6px;
    cursor: pointer;
}
</style>