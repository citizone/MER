<template>
    <div class="card" :class="[cardClass, { 'card-loading': loading }]">
        <div v-if="loading" class="card-loader bg-white bg-opacity-75 position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center z-1">
            <div class="spinner-border text-primary" role="status"></div>
        </div>

        <div v-if="$slots.header || title || icon" class="card-header" :class="headerClass">
            <slot name="header">
                <div class="d-flex align-items-center">
                    <span v-if="icon" class="avatar avatar-sm me-2 rounded-2" :class="iconBgClass">
                        <i :class="icon"></i>
                    </span>
                    <div>
                        <h3 class="card-title m-0" :class="titleClass">{{ title }}</h3>
                        <p v-if="subtitle" class="text-secondary small mb-0 mt-1">{{ subtitle }}</p>
                    </div>
                </div>
            </slot>
            <div v-if="$slots.actions" class="card-actions ms-auto">
                <slot name="actions" />
            </div>
        </div>

        <div v-if="$slots.default" class="card-body" :class="bodyClass">
            <slot />
        </div>

        <div v-if="$slots.footer" class="card-footer" :class="footerClass">
            <slot name="footer" />
        </div>
    </div>
</template>

<script setup lang="ts">
withDefaults(
    defineProps<{
        title?: string;
        subtitle?: string;
        icon?: string;
        iconBgClass?: string;
        cardClass?: string;
        headerClass?: string;
        bodyClass?: string;
        footerClass?: string;
        titleClass?: string;
        loading?: boolean;
    }>(),
    {
        title: '',
        subtitle: '',
        icon: '',
        iconBgClass: 'bg-primary-subtle text-primary',
        cardClass: 'border-0 shadow-sm mb-4',
        headerClass: 'py-3',
        bodyClass: '',
        footerClass: 'bg-light-subtle py-2',
        titleClass: 'fw-bold',
        loading: false,
    },
);
</script>
