<template>
    <div class="mer-hub-section card shadow-sm border-0 mb-4 bg-body" style="border-radius: 12px; overflow: hidden;">
        <!-- Section Header -->
        <div class="card-header bg-transparent border-bottom p-3 p-md-4 d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
                <div class="d-flex align-items-center gap-2 mb-1">
                    <span v-if="icon" class="badge p-2 rounded-2" :class="iconBadgeClass">
                        <i :class="icon" class="fs-3"></i>
                    </span>
                    <h3 class="card-title mb-0 fw-bold fs-4 text-body">{{ title }}</h3>
                    <span v-if="badge" class="badge bg-primary-subtle text-primary border border-primary-subtle px-2.5 py-1 rounded-pill small">
                        {{ badge }}
                    </span>
                </div>
                <p v-if="description" class="text-secondary small mb-0">{{ description }}</p>
            </div>

            <div class="d-flex align-items-center gap-2">
                <slot name="header-actions"></slot>
            </div>
        </div>

        <!-- Section Body: Grid of Sub-modules (Settings-style items) -->
        <div class="card-body p-3 p-md-4">
            <div class="row g-3">
                <div
                    v-for="item in items"
                    :key="item.id"
                    class="col-12 col-md-6 col-lg-4 col-xl-3"
                >
                    <div
                        class="hub-item-card h-100 p-3 rounded-3 border bg-light-subtle d-flex flex-column justify-content-between transition-all"
                        :class="{ 'active-item border-primary shadow-sm': item.active }"
                        style="cursor: pointer; text-decoration: none;"
                        @click="handleItemClick(item)"
                    >
                        <div>
                            <!-- Item Header: Icon + Status Badge -->
                            <div class="d-flex align-items-start justify-content-between mb-2">
                                <div
                                    class="hub-item-icon rounded-3 d-flex align-items-center justify-content-center shadow-sm"
                                    :style="{
                                        width: '42px',
                                        height: '42px',
                                        backgroundColor: item.iconBg || 'rgba(157, 72, 38, 0.12)',
                                        color: item.iconColor || '#9d4826'
                                    }"
                                >
                                    <i :class="item.icon || 'ti ti-box'" class="fs-3"></i>
                                </div>
                                <span
                                    v-if="item.badge"
                                    class="badge rounded-pill small"
                                    :class="item.badgeClass || 'bg-secondary-subtle text-body-secondary'"
                                    style="font-size: 11px;"
                                >
                                    {{ item.badge }}
                                </span>
                            </div>

                            <!-- Title & Subtitle -->
                            <h5 class="fw-bold text-body mb-1 d-flex align-items-center gap-1.5" style="font-size: 14px;">
                                <span>{{ item.title }}</span>
                                <i v-if="item.url" class="ti ti-external-link text-secondary small" style="font-size: 11px;"></i>
                            </h5>
                            <p class="text-secondary small mb-3" style="font-size: 12px; line-height: 1.45; min-height: 34px;">
                                {{ item.description }}
                            </p>
                        </div>

                        <!-- Item Footer: Quick Stat / Action -->
                        <div class="pt-2 border-top border-light-subtle d-flex align-items-center justify-content-between">
                            <div v-if="item.stat" class="small">
                                <span class="text-secondary" style="font-size: 11px;">{{ item.stat.label }}: </span>
                                <span class="fw-bold text-body" style="font-size: 12px;">{{ item.stat.value }}</span>
                            </div>
                            <div v-else class="text-secondary small" style="font-size: 11px;">
                                {{ item.targetTab ? 'Xem phân hệ' : 'Quản lý' }}
                            </div>

                            <button
                                type="button"
                                class="btn btn-sm btn-link p-0 text-primary text-decoration-none fw-semibold d-inline-flex align-items-center"
                                style="font-size: 12px;"
                            >
                                <span>{{ item.actionLabel || 'Chi tiết' }}</span>
                                <i class="ti ti-arrow-right ms-1 fs-5"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
export interface HubItem {
    id: string;
    title: string;
    description: string;
    icon?: string;
    iconBg?: string;
    iconColor?: string;
    badge?: string;
    badgeClass?: string;
    targetTab?: string;
    url?: string;
    active?: boolean;
    stat?: {
        label: string;
        value: string | number;
    };
    actionLabel?: string;
}

const props = withDefaults(defineProps<{
    title: string;
    description?: string;
    icon?: string;
    iconBadgeClass?: string;
    badge?: string;
    items: HubItem[];
}>(), {
    iconBadgeClass: 'bg-primary text-white',
});

const emit = defineEmits<{
    (e: 'select-item', item: HubItem): void;
    (e: 'select-tab', tabKey: string): void;
}>();

function handleItemClick(item: HubItem) {
    emit('select-item', item);
    if (item.targetTab) {
        emit('select-tab', item.targetTab);
    } else if (item.url) {
        window.location.href = item.url;
    }
}
</script>

<style scoped>
.hub-item-card {
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.hub-item-card:hover {
    transform: translateY(-2px);
    border-color: var(--tblr-primary, #9d4826) !important;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06) !important;
}
.active-item {
    background: rgba(var(--tblr-primary-rgb, 157, 72, 38), 0.04) !important;
}
</style>