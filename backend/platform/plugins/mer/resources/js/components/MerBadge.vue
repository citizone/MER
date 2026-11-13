<template>
    <span class="badge" :class="[colorClass, { 'rounded-pill': pill }]">
        <span v-if="dot" class="status-dot me-1" :class="[dotColorClass, { 'status-dot-animated': animated }]"></span>
        <i v-if="icon" :class="[icon, 'me-1']"></i>
        <slot />
    </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
    defineProps<{
        variant?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'secondary' | 'purple' | 'azure' | 'teal';
        subtle?: boolean;
        pill?: boolean;
        dot?: boolean;
        animated?: boolean;
        icon?: string;
    }>(),
    {
        variant: 'primary',
        subtle: true,
        pill: false,
        dot: false,
        animated: false,
        icon: '',
    },
);

const colorClass = computed(() => {
    if (props.subtle) {
        return `bg-${props.variant}-subtle text-${props.variant} border border-${props.variant}-subtle`;
    }
    return `bg-${props.variant} text-white`;
});

const dotColorClass = computed(() => {
    const map: Record<string, string> = {
        success: 'status-green',
        danger: 'status-red',
        warning: 'status-yellow',
        info: 'status-blue',
        primary: 'status-azure',
    };
    return map[props.variant] ?? '';
});
</script>
