<template>
  <div class="mer-products-reports">
    <div class="card">
      <div class="card-header">
        <h4 class="card-title mb-0">{{ config.title || 'Products Reports' }}</h4>
        <p class="text-muted mb-0">{{ config.subtitle }}</p>
      </div>
      <div class="card-body">
        <div class="alert alert-info">
          <strong>Coming Soon!</strong> Products reports and analytics will be available here.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineProps } from 'vue'

const props = defineProps<{
  config: Record<string, any>
}>()
</script>

<style scoped>
.mer-products-reports {
  padding: 1rem;
}
</style>
