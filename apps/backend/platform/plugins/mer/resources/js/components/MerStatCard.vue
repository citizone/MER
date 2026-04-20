<template>
  <div class="mer-stat-card" :class="variant">
    <div class="stat-icon">
      <slot name="icon">
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      </slot>
    </div>
    <div class="stat-content">
      <div class="stat-label">{{ label }}</div>
      <div class="stat-value">{{ formattedValue }}</div>
      <div v-if="growth !== undefined" class="stat-growth" :class="growthClass">
        <svg v-if="growth > 0" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z" clip-rule="evenodd" />
        </svg>
        <svg v-else-if="growth < 0" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M14.707 10.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V5a1 1 0 012 0v7.586l2.293-2.293a1 1 0 011.414 0z" clip-rule="evenodd" />
        </svg>
        <span>{{ Math.abs(growth) }}%</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  label: string
  value: number | string
  format?: 'currency' | 'number' | 'text'
  growth?: number
  variant?: 'primary' | 'success' | 'warning' | 'danger'
}

const props = withDefaults(defineProps<Props>(), {
  format: 'number',
  variant: 'primary',
})

const formattedValue = computed(() => {
  if (typeof props.value === 'string') return props.value

  switch (props.format) {
    case 'currency':
      return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(props.value)
    case 'number':
      return new Intl.NumberFormat('vi-VN').format(props.value)
    default:
      return props.value
  }
})

const growthClass = computed(() => {
  if (props.growth === undefined) return ''
  return props.growth > 0 ? 'positive' : props.growth < 0 ? 'negative' : 'neutral'
})
</script>

<style scoped>
.mer-stat-card {
  display: flex;
  gap: 1rem;
  padding: 1.5rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: all 0.2s;
}

.mer-stat-card:hover {
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 8px;
  flex-shrink: 0;
}

.stat-icon svg {
  width: 1.5rem;
  height: 1.5rem;
}

.mer-stat-card.primary .stat-icon {
  background: #dbeafe;
  color: #3b82f6;
}

.mer-stat-card.success .stat-icon {
  background: #d1fae5;
  color: #10b981;
}

.mer-stat-card.warning .stat-icon {
  background: #fef3c7;
  color: #f59e0b;
}

.mer-stat-card.danger .stat-icon {
  background: #fee2e2;
  color: #ef4444;
}

.stat-content {
  flex: 1;
}

.stat-label {
  font-size: 0.875rem;
  color: #6b7280;
  margin-bottom: 0.25rem;
}

.stat-value {
  font-size: 1.875rem;
  font-weight: 700;
  color: #111827;
  line-height: 1.2;
}

.stat-growth {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-top: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
}

.stat-growth svg {
  width: 1rem;
  height: 1rem;
}

.stat-growth.positive {
  color: #10b981;
}

.stat-growth.negative {
  color: #ef4444;
}

.stat-growth.neutral {
  color: #6b7280;
}
</style>
