<script setup lang="ts">
defineProps<{
  title: string
  description: string
  modelValue: string
}>()

defineEmits<{
  (event: 'update:modelValue', value: string): void
}>()
</script>

<template>
  <section class="card">
    <h3>{{ title }}</h3>
    <p class="muted">{{ description }}</p>
    <textarea :value="modelValue" @input="$emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)" />
  </section>
</template>
