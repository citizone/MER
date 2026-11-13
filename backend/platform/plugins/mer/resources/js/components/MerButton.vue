<template>
    <button
        :type="type"
        :class="[
            'btn',
            variantClass,
            size ? `btn-${size}` : '',
            { disabled: disabled || loading },
            customClass
        ]"
        :disabled="disabled || loading"
        @click="handleClick"
    >
        <span
            v-if="loading"
            class="spinner-border spinner-border-sm me-1"
            role="status"
            aria-hidden="true"
        ></span>
        <i
            v-else-if="icon"
            :class="[icon, $slots.default ? 'me-1' : '']"
            aria-hidden="true"
        ></i>
        <slot />
    </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
    defineProps<{
        type?: 'button' | 'submit' | 'reset';
        variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'dark' | 'light' | 'outline-primary' | 'outline-secondary' | 'outline-success' | 'outline-danger' | 'outline-warning' | 'outline-info' | 'outline-light' | 'link';
        size?: 'sm' | 'lg' | '';
        icon?: string;
        loading?: boolean;
        disabled?: boolean;
        customClass?: string;
    }>(),
    {
        type: 'button',
        variant: 'primary',
        size: '',
        icon: '',
        loading: false,
        disabled: false,
        customClass: '',
    }
);

const emit = defineEmits<{
    (e: 'click', event: MouseEvent): void;
}>();

const variantClass = computed(() => props.variant ? `btn-${props.variant}` : 'btn-primary');

function handleClick(event: MouseEvent): void {
    if (!props.disabled && !props.loading) {
        emit('click', event);
    }
}
</script>
