<template>
  <div class="mer-data-table">
    <div class="table-header">
      <div class="search-box">
        <input
          v-model="searchQuery"
          type="text"
          :placeholder="searchPlaceholder"
          class="search-input"
          @input="handleSearch"
        />
        <svg class="search-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      <div class="filters">
        <slot name="filters"></slot>
      </div>

      <div class="actions">
        <slot name="actions"></slot>
      </div>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th v-for="column in columns" :key="column.key" @click="handleSort(column.key)">
              <div class="th-content">
                {{ column.label }}
                <span v-if="column.sortable" class="sort-icon">
                  <svg v-if="sortBy === column.key && sortOrder === 'asc'" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M5 10l5-5 5 5H5z" />
                  </svg>
                  <svg v-else-if="sortBy === column.key && sortOrder === 'desc'" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M15 10l-5 5-5-5h10z" />
                  </svg>
                  <svg v-else fill="currentColor" viewBox="0 0 20 20" opacity="0.3">
                    <path d="M5 8l5-5 5 5H5zM5 12l5 5 5-5H5z" />
                  </svg>
                </span>
              </div>
            </th>
            <th v-if="$slots.rowActions" class="actions-column">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td :colspan="columns.length + ($slots.rowActions ? 1 : 0)" class="loading-cell">
              <div class="loading-spinner"></div>
              <span>Đang tải dữ liệu...</span>
            </td>
          </tr>
          <tr v-else-if="data.length === 0">
            <td :colspan="columns.length + ($slots.rowActions ? 1 : 0)" class="empty-cell">
              Không có dữ liệu
            </td>
          </tr>
          <tr v-else v-for="(row, index) in data" :key="row.id || index" class="data-row">
            <td v-for="column in columns" :key="column.key">
              <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">
                {{ formatValue(row[column.key], column.format) }}
              </slot>
            </td>
            <td v-if="$slots.rowActions" class="actions-cell">
              <slot name="rowActions" :row="row"></slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="pagination && data.length > 0" class="table-footer">
      <div class="pagination-info">
        Hiển thị {{ pagination.from }} - {{ pagination.to }} trong tổng số {{ pagination.total }} bản ghi
      </div>
      <div class="pagination-controls">
        <button
          class="pagination-btn"
          :disabled="pagination.current_page === 1"
          @click="$emit('page-change', pagination.current_page - 1)"
        >
          Trước
        </button>
        <button
          v-for="page in visiblePages"
          :key="page"
          class="pagination-btn"
          :class="{ active: page === pagination.current_page }"
          @click="$emit('page-change', page)"
        >
          {{ page }}
        </button>
        <button
          class="pagination-btn"
          :disabled="pagination.current_page === pagination.last_page"
          @click="$emit('page-change', pagination.current_page + 1)"
        >
          Sau
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import type { PaginationMeta } from '../types'

interface Column {
  key: string
  label: string
  sortable?: boolean
  format?: 'date' | 'currency' | 'number' | 'status'
}

interface Props {
  columns: Column[]
  data: any[]
  loading?: boolean
  pagination?: PaginationMeta
  searchPlaceholder?: string
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  searchPlaceholder: 'Tìm kiếm...',
})

const emit = defineEmits<{
  'search': [query: string]
  'sort': [key: string, order: 'asc' | 'desc']
  'page-change': [page: number]
}>()

const searchQuery = ref('')
const sortBy = ref('')
const sortOrder = ref<'asc' | 'desc'>('asc')

const visiblePages = computed(() => {
  if (!props.pagination) return []
  const { current_page, last_page } = props.pagination
  const pages: number[] = []
  const maxVisible = 5

  let start = Math.max(1, current_page - Math.floor(maxVisible / 2))
  let end = Math.min(last_page, start + maxVisible - 1)

  if (end - start < maxVisible - 1) {
    start = Math.max(1, end - maxVisible + 1)
  }

  for (let i = start; i <= end; i++) {
    pages.push(i)
  }

  return pages
})

const handleSearch = () => {
  emit('search', searchQuery.value)
}

const handleSort = (key: string) => {
  const column = props.columns.find(c => c.key === key)
  if (!column?.sortable) return

  if (sortBy.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortBy.value = key
    sortOrder.value = 'asc'
  }

  emit('sort', sortBy.value, sortOrder.value)
}

const formatValue = (value: any, format?: string) => {
  if (value === null || value === undefined) return '-'

  switch (format) {
    case 'date':
      return new Date(value).toLocaleDateString('vi-VN')
    case 'currency':
      return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
    case 'number':
      return new Intl.NumberFormat('vi-VN').format(value)
    case 'status':
      return value
    default:
      return value
  }
}
</script>

<style scoped>
.mer-data-table {
  background: white;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.table-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.search-box {
  position: relative;
  flex: 1;
  max-width: 400px;
}

.search-input {
  width: 100%;
  padding: 0.625rem 2.5rem 0.625rem 1rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.875rem;
  transition: all 0.2s;
}

.search-input:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.search-icon {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  width: 1.25rem;
  height: 1.25rem;
  color: #9ca3af;
}

.filters {
  display: flex;
  gap: 0.5rem;
}

.actions {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
}

.table-container {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table thead {
  background: #f9fafb;
}

.data-table th {
  padding: 0.75rem 1rem;
  text-align: left;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #6b7280;
  cursor: pointer;
  user-select: none;
}

.th-content {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.sort-icon {
  display: flex;
  align-items: center;
}

.sort-icon svg {
  width: 1rem;
  height: 1rem;
}

.data-table td {
  padding: 1rem;
  border-top: 1px solid #e5e7eb;
  font-size: 0.875rem;
  color: #374151;
}

.data-row:hover {
  background: #f9fafb;
}

.loading-cell,
.empty-cell {
  text-align: center;
  padding: 3rem 1rem;
  color: #6b7280;
}

.loading-spinner {
  display: inline-block;
  width: 2rem;
  height: 2rem;
  border: 3px solid #e5e7eb;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 0.5rem;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.actions-column,
.actions-cell {
  width: 120px;
  text-align: center;
}

.table-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.5rem;
  border-top: 1px solid #e5e7eb;
  font-size: 0.875rem;
}

.pagination-info {
  color: #6b7280;
}

.pagination-controls {
  display: flex;
  gap: 0.25rem;
}

.pagination-btn {
  padding: 0.5rem 0.75rem;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 4px;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;
}

.pagination-btn:hover:not(:disabled) {
  background: #f9fafb;
  border-color: #9ca3af;
}

.pagination-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.pagination-btn.active {
  background: #3b82f6;
  color: white;
  border-color: #3b82f6;
}
</style>
