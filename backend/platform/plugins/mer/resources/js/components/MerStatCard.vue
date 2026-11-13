<template>
    <div class="card card-sm border-0 shadow-sm" :class="customClass">
        <div class="card-body">
            <div class="row align-items-center">
                <div v-if="icon" class="col-auto">
                    <span class="avatar rounded-3" :class="[colorClass, sizeClass]">
                        <i :class="[icon, iconSizeClass]"></i>
                    </span>
                </div>
                <div class="col">
                    <div class="font-weight-medium text-secondary small text-uppercase">
                        <slot name="title">{{ title }}</slot>
                    </div>
                    <div class="text-dark fs-2 fw-bold mt-1">
                        <slot name="value">{{ value }}</slot>
                    </div>
                    <div v-if="$slots.subtext || subtext" class="text-muted small mt-1">
                        <slot name="subtext">{{ subtext }}</slot>
                    </div>
                </div>
                <div v-if="$slots.badge" class="col-auto">
                    <slot name="badge" />
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
    defineProps<{
        title?: string;
        value?: string | number;
        subtext?: string;
        icon?: string;
        color?: 'primary' | 'success' | 'warning' | 'info' | 'danger' | 'purple' | 'azure' | 'teal' | 'secondary';
        size?: 'sm' | 'md' | 'lg';
        customClass?: string;
    }>(),
    {
        title: '',
        value: 0,
        subtext: '',
        icon: '',
        color: 'primary',
        size: 'md',
        customClass: '',
    },
);

const colorClass = computed(() => {
    const map: Record<string, string> = {
        primary: 'bg-primary text-white',
        success: 'bg-success text-white',
        warning: 'bg-warning text-white',
        info: 'bg-info text-white',
        danger: 'bg-danger text-white',
        purple: 'bg-purple text-white',
        azure: 'bg-azure text-white',
        teal: 'bg-teal text-white',
        secondary: 'bg-secondary text-white',
    };
    return map[props.color] ?? 'bg-primary text-white';
});

const sizeClass = computed(() => {
    if (props.size === 'sm') return 'avatar-sm';
    if (props.size === 'lg') return 'avatar-lg';
    return '';
});

const iconSizeClass = computed(() => {
    if (props.size === 'lg') return 'fs-1';
    if (props.size === 'sm') return 'fs-3';
    return 'fs-2';
});
</script>
