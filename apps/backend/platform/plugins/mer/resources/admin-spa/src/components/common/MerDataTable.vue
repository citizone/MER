<template>
  <div class="mer-data-table">
    <header v-if="title || note || $slots.headerActions" class="table-headline">
      <div class="table-headline__content">
        <h3 v-if="title" class="table-title">{{ title }}</h3>
        <p v-if="note" class="table-note">{{ note }}</p>
      </div>
      <div class="table-headline__actions">
        <slot name="headerActions" />
      </div>
    </header>

    <section class="table-toolbar">
      <div class="toolbar-left">
        <el-input
          v-if="searchEnabled"
          v-model="searchState"
          :prefix-icon="Search"
          :placeholder="searchPlaceholder"
          clearable
          class="toolbar-search"
          @input="handleSearchInput"
        />

        <template v-for="filter in basicFilters" :key="`basic-${filter.key}`">
          <component
            :is="resolveFilterComponent(filter)"
            :filter="filter"
            :model-value="stateFilters[filter.key]"
            @update:model-value="onFilterModelUpdate(filter.key, $event)"
            @change="emitFiltersChanged"
          />
        </template>

        <el-button
          v-if="advancedFilters.length > 0"
          :icon="Filter"
          @click="advancedVisible = !advancedVisible"
        >
          {{ advancedVisible ? 'Ẩn lọc nâng cao' : 'Lọc nâng cao' }}
          <el-badge v-if="advancedActiveCount > 0" :value="advancedActiveCount" class="advanced-count" />
        </el-button>

        <el-button v-if="hasActiveCriteria" text @click="resetCriteria">Reset bộ lọc</el-button>
        <slot name="toolbarLeft" />
      </div>

      <div class="toolbar-right">
        <el-button v-if="showColumnManager" :icon="Operation" @click="columnDialogVisible = true">
          Cột hiển thị
        </el-button>
        <el-button v-if="showReload" :icon="Refresh" @click="$emit('refresh')">Reload</el-button>
        <el-button v-if="showCreate" type="primary" :icon="Plus" @click="$emit('create')">
          {{ createLabel }}
        </el-button>
        <slot name="toolbarRight" />
      </div>
    </section>

    <transition name="advanced-filter-fade">
      <section v-if="advancedVisible && advancedFilters.length > 0" class="advanced-filters">
        <template v-for="filter in advancedFilters" :key="`advanced-${filter.key}`">
          <component
            :is="resolveFilterComponent(filter)"
            :filter="filter"
            :model-value="stateFilters[filter.key]"
            @update:model-value="onFilterModelUpdate(filter.key, $event)"
            @change="emitFiltersChanged"
          />
        </template>
      </section>
    </transition>

    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="rows"
      stripe
      border
      :row-key="rowKey"
      :default-sort="normalizedDefaultSort"
      @selection-change="handleSelectionChange"
      @sort-change="handleSortChange"
    >
      <el-table-column
        v-if="selection !== 'none'"
        type="selection"
        width="48"
        reserve-selection
      />

      <el-table-column
        v-for="column in visibleColumns"
        :key="columnKey(column)"
        :prop="column.prop || column.key"
        :label="column.label"
        :width="column.width"
        :min-width="column.minWidth"
        :align="column.align"
        :header-align="column.headerAlign || column.align"
        :sortable="column.sortable ? 'custom' : false"
        :show-overflow-tooltip="column.showOverflowTooltip"
        :fixed="column.fixed"
      >
        <template #default="{ row, $index }">
          <slot
            :name="`cell-${columnKey(column)}`"
            :row="row"
            :index="$index"
            :column="column"
          >
            {{ resolveCellValue(row, column) }}
          </slot>
        </template>
      </el-table-column>

      <el-table-column v-if="rowActions.length > 0" :label="actionsLabel" :width="actionsWidth" fixed="right">
        <template #default="{ row, $index }">
          <el-space wrap>
            <el-button
              v-for="action in visibleActions(row)"
              :key="action.key"
              :type="action.type || 'primary'"
              :link="action.link ?? true"
              :disabled="isActionDisabled(action, row)"
              @click="handleRowAction(action.key, row, $index)"
            >
              {{ action.label }}
            </el-button>
          </el-space>
        </template>
      </el-table-column>

      <template #empty>
        <slot name="empty">
          <el-empty :description="emptyText" />
        </slot>
      </template>
    </el-table>

    <footer class="table-footer">
      <div v-if="selectedRows.length > 0 && bulkActions.length > 0" class="bulk-actions">
        <strong>{{ selectedRows.length }} dòng được chọn</strong>
        <el-button text @click="clearSelection">Bỏ chọn</el-button>
        <el-space wrap>
          <el-button
            v-for="action in bulkActions"
            :key="action.key"
            :type="action.type || 'primary'"
            size="small"
            @click="emitBulkAction(action.key)"
          >
            {{ action.label }}
          </el-button>
        </el-space>
      </div>

      <el-pagination
        v-if="pagination"
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="pagination.pageSizes || [10, 20, 50, 100]"
        :total="pagination.total"
        :layout="pagination.layout || 'total, sizes, prev, pager, next, jumper'"
        @current-change="emitPageChange"
        @size-change="emitSizeChange"
      />
    </footer>

    <el-dialog v-model="columnDialogVisible" title="Tùy biến cột bảng" width="520px">
      <div class="column-manager">
        <article
          v-for="column in orderedColumns"
          :key="columnKey(column)"
          class="column-manager__item"
        >
          <el-checkbox
            :model-value="isColumnVisible(column)"
            :disabled="column.required"
            @change="toggleColumnVisibility(column, $event)"
          >
            {{ column.label }}
          </el-checkbox>
          <div class="column-manager__move">
            <el-button text :icon="ArrowUp" @click="moveColumn(column, -1)" />
            <el-button text :icon="ArrowDown" @click="moveColumn(column, 1)" />
          </div>
        </article>
      </div>
      <template #footer>
        <el-button @click="resetColumns">Khôi phục mặc định</el-button>
        <el-button type="primary" @click="columnDialogVisible = false">Đóng</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, Filter, Operation, Plus, Refresh, Search } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import type { Filter as DataFilter, TableColumn } from '@/types'

type RowData = Record<string, any>
type SelectionMode = 'none' | 'single' | 'multiple'

interface RowAction {
  key: string
  label: string
  type?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  link?: boolean
  visible?: (row: RowData) => boolean
  disabled?: (row: RowData) => boolean
}

interface BulkAction {
  key: string
  label: string
  type?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

interface PaginationState {
  page: number
  perPage: number
  total: number
  pageSizes?: number[]
  layout?: string
}

interface SortState {
  prop?: string
  order?: 'ascending' | 'descending'
}

interface QueryPayload {
  search: string
  filters: Record<string, unknown>
}

interface Props {
  title?: string
  note?: string
  rows: RowData[]
  columns: TableColumn[]
  filters?: DataFilter[]
  loading?: boolean
  rowKey?: string
  searchEnabled?: boolean
  searchPlaceholder?: string
  searchValue?: string
  searchDebounce?: number
  filterValues?: Record<string, unknown>
  selection?: SelectionMode
  rowActions?: RowAction[]
  bulkActions?: BulkAction[]
  pagination?: PaginationState | null
  defaultSort?: SortState
  showReload?: boolean
  showCreate?: boolean
  createLabel?: string
  showColumnManager?: boolean
  emptyText?: string
  actionsLabel?: string
  actionsWidth?: number | string
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  note: '',
  rows: () => [],
  columns: () => [],
  filters: () => [],
  loading: false,
  rowKey: 'id',
  searchEnabled: true,
  searchPlaceholder: 'Tìm kiếm thông minh',
  searchValue: '',
  searchDebounce: 400,
  filterValues: () => ({}),
  selection: 'multiple',
  rowActions: () => [],
  bulkActions: () => [],
  pagination: null,
  defaultSort: () => ({}),
  showReload: true,
  showCreate: false,
  createLabel: 'Tạo mới',
  showColumnManager: true,
  emptyText: 'No data to display',
  actionsLabel: 'Thao tác',
  actionsWidth: 180,
})

const emit = defineEmits<{
  (event: 'refresh'): void
  (event: 'create'): void
  (event: 'update:searchValue', value: string): void
  (event: 'update:filterValues', value: Record<string, unknown>): void
  (event: 'query-change', value: QueryPayload): void
  (event: 'page-change', value: number): void
  (event: 'size-change', value: number): void
  (event: 'sort-change', value: { prop: string; order: 'asc' | 'desc' | '' }): void
  (event: 'selection-change', value: RowData[]): void
  (event: 'row-action', payload: { key: string; row: RowData; index: number }): void
  (event: 'bulk-action', payload: { key: string; rows: RowData[] }): void
}>()

const tableRef = ref<any>(null)
const advancedVisible = ref(false)
const columnDialogVisible = ref(false)
const searchState = ref(props.searchValue)
const selectedRows = ref<RowData[]>([])
const columnOrder = ref<string[]>([])
const visibleColumnSet = ref<Set<string>>(new Set())
const currentPage = ref(props.pagination?.page || 1)
const pageSize = ref(props.pagination?.perPage || 20)

const stateFilters = reactive<Record<string, unknown>>({})

const basicFilters = computed(() => props.filters.filter((filter) => !filter.advanced))
const advancedFilters = computed(() => props.filters.filter((filter) => Boolean(filter.advanced)))

const normalizedFilterKeys = computed(() => props.filters.map((filter) => filter.key))

const advancedActiveCount = computed(() =>
  advancedFilters.value.reduce((count, filter) => count + (isFilterActive(stateFilters[filter.key]) ? 1 : 0), 0)
)

const hasActiveCriteria = computed(() => {
  if (searchState.value.trim() !== '') {
    return true
  }

  return props.filters.some((filter) => isFilterActive(stateFilters[filter.key]))
})

const orderedColumns = computed(() => {
  const map = new Map(props.columns.map((column) => [columnKey(column), column]))

  return columnOrder.value
    .map((key) => map.get(key))
    .filter((column): column is TableColumn => Boolean(column))
})

const visibleColumns = computed(() =>
  orderedColumns.value.filter((column) => visibleColumnSet.value.has(columnKey(column)))
)

const rowActions = computed(() => props.rowActions)
const bulkActions = computed(() => props.bulkActions)
const normalizedDefaultSort = computed(() => {
  if (!props.defaultSort?.prop || !props.defaultSort?.order) {
    return undefined
  }

  return {
    prop: props.defaultSort.prop,
    order: props.defaultSort.order,
  }
})

watch(
  () => props.searchValue,
  (value) => {
    if (value !== searchState.value) {
      searchState.value = value
    }
  }
)

watch(
  () => props.pagination,
  (value) => {
    if (!value) {
      return
    }

    currentPage.value = value.page
    pageSize.value = value.perPage
  },
  { deep: true }
)

watch(
  () => props.columns,
  (columns) => {
    const keys = columns.map((column) => columnKey(column))

    if (columnOrder.value.length === 0) {
      columnOrder.value = [...keys]
    } else {
      const preserved = columnOrder.value.filter((key) => keys.includes(key))
      const appended = keys.filter((key) => !preserved.includes(key))
      columnOrder.value = [...preserved, ...appended]
    }

    const nextVisible = new Set<string>()
    const currentVisible = visibleColumnSet.value

    for (const column of columns) {
      const key = columnKey(column)
      const shouldDisplayByDefault = column.defaultVisible !== false
      const isVisible = currentVisible.has(key) || shouldDisplayByDefault || column.required

      if (isVisible) {
        nextVisible.add(key)
      }
    }

    visibleColumnSet.value = nextVisible
  },
  { immediate: true }
)

watch(
  () => props.filterValues,
  (value) => {
    const fallback: Record<string, unknown> = {}

    for (const key of normalizedFilterKeys.value) {
      fallback[key] = value[key]
    }

    for (const key of Object.keys(stateFilters)) {
      if (!(key in fallback)) {
        delete stateFilters[key]
      }
    }

    for (const [key, filterValue] of Object.entries(fallback)) {
      stateFilters[key] = filterValue
    }
  },
  { deep: true, immediate: true }
)

const emitSearchChange = debounce(() => {
  emit('update:searchValue', searchState.value)
  emitQueryChanged()
}, props.searchDebounce)

onBeforeUnmount(() => {
  emitSearchChange.cancel()
})

function columnKey(column: TableColumn): string {
  return String(column.key || column.prop)
}

function resolveCellValue(row: RowData, column: TableColumn): string | number {
  const prop = String(column.prop || column.key || '')
  const value = prop
    .split('.')
    .reduce<unknown>((carry, key) => (carry && typeof carry === 'object' ? (carry as Record<string, unknown>)[key] : undefined), row)

  if (typeof column.formatter === 'function') {
    return column.formatter(row, column, value)
  }

  if (value === null || value === undefined || value === '') {
    return '-'
  }

  if (Array.isArray(value)) {
    return value.join(', ')
  }

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return value as string | number
}

function resolveFilterComponent(filter: DataFilter) {
  if (filter.type === 'select') {
    return SelectFilterControl
  }

  if (filter.type === 'date') {
    return DateFilterControl
  }

  if (filter.type === 'daterange') {
    return DateRangeFilterControl
  }

  if (filter.type === 'number') {
    return NumberFilterControl
  }

  if (filter.type === 'switch') {
    return SwitchFilterControl
  }

  return InputFilterControl
}

function onFilterModelUpdate(key: string, value: unknown): void {
  stateFilters[key] = value
  emit('update:filterValues', { ...stateFilters })
}

function handleSearchInput(): void {
  emitSearchChange()
}

function emitFiltersChanged(): void {
  emit('update:filterValues', { ...stateFilters })
  emitQueryChanged()
}

function emitQueryChanged(): void {
  emit('query-change', {
    search: searchState.value.trim(),
    filters: { ...stateFilters },
  })
}

function emitPageChange(page: number): void {
  emit('page-change', page)
}

function emitSizeChange(size: number): void {
  emit('size-change', size)
}

function handleSortChange(payload: { prop: string; order: 'ascending' | 'descending' | null }): void {
  emit('sort-change', {
    prop: payload.prop || '',
    order: payload.order === 'ascending' ? 'asc' : payload.order === 'descending' ? 'desc' : '',
  })
}

function handleSelectionChange(rows: RowData[]): void {
  if (props.selection === 'single' && rows.length > 1) {
    const latest = rows[rows.length - 1]
    tableRef.value?.clearSelection()
    tableRef.value?.toggleRowSelection(latest, true)
    selectedRows.value = [latest]
  } else {
    selectedRows.value = rows
  }

  emit('selection-change', [...selectedRows.value])
}

function clearSelection(): void {
  tableRef.value?.clearSelection()
  selectedRows.value = []
  emit('selection-change', [])
}

function visibleActions(row: RowData): RowAction[] {
  return rowActions.value.filter((action) => !action.visible || action.visible(row))
}

function isActionDisabled(action: RowAction, row: RowData): boolean {
  if (!action.disabled) {
    return false
  }

  return action.disabled(row)
}

function handleRowAction(key: string, row: RowData, index: number): void {
  emit('row-action', { key, row, index })
}

function emitBulkAction(key: string): void {
  emit('bulk-action', {
    key,
    rows: [...selectedRows.value],
  })
}

function isFilterActive(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.length > 0
  }

  if (typeof value === 'boolean') {
    return value
  }

  return value !== null && value !== undefined && String(value).trim() !== ''
}

function resetCriteria(): void {
  searchState.value = ''

  for (const key of Object.keys(stateFilters)) {
    stateFilters[key] = undefined
  }

  emit('update:searchValue', '')
  emit('update:filterValues', { ...stateFilters })
  emitQueryChanged()
}

function isColumnVisible(column: TableColumn): boolean {
  return visibleColumnSet.value.has(columnKey(column))
}

function toggleColumnVisibility(column: TableColumn, checked: unknown): void {
  const key = columnKey(column)

  if (column.required) {
    visibleColumnSet.value.add(key)
    return
  }

  if (checked) {
    visibleColumnSet.value.add(key)
  } else {
    visibleColumnSet.value.delete(key)
  }
}

function moveColumn(column: TableColumn, direction: -1 | 1): void {
  const key = columnKey(column)
  const index = columnOrder.value.indexOf(key)

  if (index < 0) {
    return
  }

  const target = index + direction

  if (target < 0 || target >= columnOrder.value.length) {
    return
  }

  const next = [...columnOrder.value]
  ;[next[index], next[target]] = [next[target], next[index]]
  columnOrder.value = next
}

function resetColumns(): void {
  columnOrder.value = props.columns.map((column) => columnKey(column))
  visibleColumnSet.value = new Set(
    props.columns
      .filter((column) => column.defaultVisible !== false || column.required)
      .map((column) => columnKey(column))
  )
}

const InputFilterControl = {
  props: ['filter', 'modelValue'],
  emits: ['update:model-value', 'change'],
  template: `
    <el-input
      :model-value="modelValue"
      :placeholder="filter.placeholder || filter.label"
      clearable
      :style="{ width: normalizeWidth(filter.width) }"
      @input="$emit('update:model-value', $event)"
      @change="$emit('change')"
    />
  `,
  methods: {
    normalizeWidth(width: string | number | undefined) {
      if (!width) {
        return '220px'
      }

      if (typeof width === 'number') {
        return width + 'px'
      }

      return width
    },
  },
}

const NumberFilterControl = {
  props: ['filter', 'modelValue'],
  emits: ['update:model-value', 'change'],
  template: `
    <el-input-number
      :model-value="modelValue"
      controls-position="right"
      :min="0"
      :placeholder="filter.placeholder || filter.label"
      :style="{ width: normalizeWidth(filter.width) }"
      @update:model-value="$emit('update:model-value', $event)"
      @change="$emit('change')"
    />
  `,
  methods: {
    normalizeWidth(width: string | number | undefined) {
      if (!width) {
        return '180px'
      }

      if (typeof width === 'number') {
        return width + 'px'
      }

      return width
    },
  },
}

const SelectFilterControl = {
  props: ['filter', 'modelValue'],
  emits: ['update:model-value', 'change'],
  template: `
    <el-select
      :model-value="modelValue"
      :placeholder="filter.placeholder || filter.label"
      :clearable="filter.clearable !== false"
      :multiple="Boolean(filter.multiple)"
      :style="{ width: normalizeWidth(filter.width) }"
      @update:model-value="$emit('update:model-value', $event)"
      @change="$emit('change')"
    >
      <el-option
        v-for="option in filter.options || []"
        :key="String(option.value)"
        :label="option.label"
        :value="option.value"
      />
    </el-select>
  `,
  methods: {
    normalizeWidth(width: string | number | undefined) {
      if (!width) {
        return '220px'
      }

      if (typeof width === 'number') {
        return width + 'px'
      }

      return width
    },
  },
}

const DateFilterControl = {
  props: ['filter', 'modelValue'],
  emits: ['update:model-value', 'change'],
  template: `
    <el-date-picker
      :model-value="modelValue"
      type="date"
      value-format="YYYY-MM-DD"
      :placeholder="filter.placeholder || filter.label"
      :style="{ width: normalizeWidth(filter.width) }"
      @update:model-value="$emit('update:model-value', $event)"
      @change="$emit('change')"
    />
  `,
  methods: {
    normalizeWidth(width: string | number | undefined) {
      if (!width) {
        return '200px'
      }

      if (typeof width === 'number') {
        return width + 'px'
      }

      return width
    },
  },
}

const DateRangeFilterControl = {
  props: ['filter', 'modelValue'],
  emits: ['update:model-value', 'change'],
  template: `
    <el-date-picker
      :model-value="modelValue"
      type="daterange"
      unlink-panels
      value-format="YYYY-MM-DD"
      range-separator="đến"
      start-placeholder="Từ ngày"
      end-placeholder="Đến ngày"
      :style="{ width: normalizeWidth(filter.width) }"
      @update:model-value="$emit('update:model-value', $event)"
      @change="$emit('change')"
    />
  `,
  methods: {
    normalizeWidth(width: string | number | undefined) {
      if (!width) {
        return '300px'
      }

      if (typeof width === 'number') {
        return width + 'px'
      }

      return width
    },
  },
}

const SwitchFilterControl = {
  props: ['filter', 'modelValue'],
  emits: ['update:model-value', 'change'],
  template: `
    <div class="switch-filter">
      <span class="switch-filter__label">{{ filter.label }}</span>
      <el-switch
        :model-value="Boolean(modelValue)"
        @update:model-value="$emit('update:model-value', $event)"
        @change="$emit('change')"
      />
    </div>
  `,
}
</script>

<style scoped>
.mer-data-table {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.table-headline {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.table-title {
  margin: 0;
  font-size: 1.05rem;
  color: var(--mer-text);
}

.table-note {
  margin: 6px 0 0;
  color: var(--mer-text-soft);
  font-size: 0.82rem;
}

.table-headline__actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.table-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-left,
.toolbar-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.toolbar-search {
  width: 280px;
}

.advanced-count {
  margin-left: 6px;
}

.advanced-filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  border: 1px dashed var(--mer-border);
  border-radius: 10px;
  padding: 10px;
  background: rgba(15, 118, 110, 0.03);
}

.table-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.bulk-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  background: rgba(15, 118, 110, 0.08);
  border: 1px solid rgba(15, 118, 110, 0.2);
  border-radius: 10px;
  padding: 8px 12px;
}

.column-manager {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.column-manager__item {
  border: 1px solid var(--mer-border);
  border-radius: 8px;
  padding: 8px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.column-manager__move {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.switch-filter {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--mer-border);
  border-radius: 8px;
  padding: 6px 10px;
  background: #fff;
}

.switch-filter__label {
  font-size: 0.82rem;
  color: var(--mer-text-muted);
}

.advanced-filter-fade-enter-active,
.advanced-filter-fade-leave-active {
  transition: opacity 0.2s ease;
}

.advanced-filter-fade-enter-from,
.advanced-filter-fade-leave-to {
  opacity: 0;
}
</style>
