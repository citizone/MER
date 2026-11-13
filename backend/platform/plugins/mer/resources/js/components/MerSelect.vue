<template>
    <select
        :class="[
            'form-select',
            size ? `form-select-${size}` : '',
            customClass
        ]"
        :value="modelValue"
        :disabled="disabled"
        :required="required"
        @change="handleChange"
    >
        <option v-if="placeholder" value="" :disabled="required">
            {{ placeholder }}
        </option>
        <option
            v-for="(opt, idx) in normalizedOptions"
            :key="idx"
            :value="opt.value"
            :disabled="opt.disabled"
        >
            {{ opt.label }}
        </option>
    </select>
</template>

<script setup lang="ts">
import { computed } from 'vue';

export interface MerSelectOption {
    value: string | number | boolean;
    label: string;
    disabled?: boolean;
}

const props = withDefaults(
    defineProps<{
        modelValue: string | number | boolean;
        options: Array<MerSelectOption | string>;
        placeholder?: string;
        size?: 'sm' | 'lg' | '';
        disabled?: boolean;
        required?: boolean;
        customClass?: string;
    }>(),
    {
        placeholder: '',
        size: '',
        disabled: false,
        required: false,
        customClass: '',
    }
);

const emit = defineEmits<{
    (e: 'update:modelValue', value: string | number | boolean): void;
    (e: 'change', value: string | number | boolean): void;
}>();

const normalizedOptions = computed<MerSelectOption[]>(() => {
    return (props.options || []).map((opt) => {
        if (typeof opt === 'string') {
            return { value: opt, label: opt };
        }
        return opt;
    });
});

function handleChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    emit('update:modelValue', target.value);
    emit('change', target.value);
}
</script>
