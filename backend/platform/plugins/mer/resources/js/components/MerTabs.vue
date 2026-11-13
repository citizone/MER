<template>
    <div class="card shadow-sm border-0 mb-4 mer-tabs-card">
        <div class="card-header border-bottom p-2 bg-light-subtle d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div class="d-flex align-items-center gap-2">
                <slot name="header-prefix" />
                <ul
                    :class="[variant === 'tabs' ? 'nav nav-tabs card-header-tabs' : 'nav nav-pills card-header-pills', 'gap-1']"
                    role="tablist"
                >
                    <li v-for="tab in tabs" :key="tab.key" class="nav-item" role="presentation">
                        <button
                            type="button"
                            class="nav-link py-2 px-3 fw-semibold d-flex align-items-center"
                            :class="{ active: modelValue === tab.key }"
                            @click="selectTab(tab.key)"
                        >
                            <i v-if="tab.icon" :class="[tab.icon, 'me-2 fs-4']"></i>
                            <span>{{ tab.label }}</span>
                            <span
                                v-if="tab.badge !== undefined && tab.badge !== ''"
                                class="badge ms-2"
                                :class="tab.badgeClass || 'bg-secondary'"
                            >
                                {{ tab.badge }}
                            </span>
                        </button>
                    </li>
                </ul>
            </div>
            <div v-if="$slots['header-extra']" class="d-flex align-items-center gap-2 ms-auto">
                <slot name="header-extra" />
            </div>
        </div>

        <div :class="bodyClass || 'p-0'">
            <slot :name="modelValue" :active-tab="modelValue">
                <slot :active-tab="modelValue" />
            </slot>
        </div>
    </div>
</template>

<script setup lang="ts">
export interface MerTabItem {
    key: string;
    label: string;
    icon?: string;
    badge?: string | number;
    badgeClass?: string;
}

const props = withDefaults(
    defineProps<{
        tabs: MerTabItem[];
        modelValue: string;
        variant?: 'pills' | 'tabs';
        bodyClass?: string;
    }>(),
    {
        variant: 'pills',
        bodyClass: 'p-0',
    }
);

const emit = defineEmits<{
    (e: 'update:modelValue', value: string): void;
    (e: 'change', value: string): void;
}>();

function selectTab(key: string): void {
    if (key !== props.modelValue) {
        emit('update:modelValue', key);
        emit('change', key);
    }
}
</script>

<style scoped>
.mer-tabs-card {
    transition: all 0.2s ease-in-out;
}
</style>
