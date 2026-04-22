<template>
  <div class="mer-data-table">
    <!-- Toolbar -->
    <div class="table-toolbar">
      <div class="toolbar-left">
        <el-input
          v-if="searchable"
          v-model="searchQuery"
          placeholder="Search..."
          :prefix-icon="Search"
          clearable
          style="width: 300px"
          @input="handleSearch"
        />
        <slot name="toolbar-left" />
      </div>
      <div class="toolbar-right">
        <el-button v-if="exportable" :icon="Download" @click="handleExport">
          Export
        </el-button>
        <el-button v-if="refreshable" :icon="Refresh" @click="handleRefresh">
          Refresh
        </el-button>
        <slot name="toolbar-right" />
      </div>
    </div>

    <!-- Filters -->
    <div v-if="filters && filters.length" class="table-filters">
      <el-space wrap>
        <template v-for="filter in filters" :key="filter.key">
          <el-select
            v-if="filter.type === 'select'"
            v-model="filterValues[filter.key]"
            :placeholder="filter.label"
            clearable
            style="width: 200px"
            @change="handleFilterChange"
          >
            <el-option
              v-for="option in filter.options"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
          
          <el-date-picker
            v-else-if="filter.type === 'daterange'"
            v-model="filterValues[filter.key]"
            type="daterange"
            range-separator="To"
            start-placeholder="Start date"
            end-placeholder="End date"
            @change="handleFilterChange"
          />
        </template>
      </el-space>
    </div>

    <!-- Table -->
    <el-table
      v-loading="loading"
      :data="tableData"
      stripe
      border
      style="width: 100%"
      @selection-change="handleSelectionChange"
      @sort-change="handleSortChange"
    >
      <el-table-column v-if="selectable" type="selection" width="55" />
      
      <el-table-column
        v-for="column in columns"
        :key="column.prop"
        :prop="column.prop"
        :label="column.label"
        :width="column.width"
        :sortable="column.sortable ? 'custom' : false"
        :formatter="column.formatter"
      />
      
      <el-table-column v-if="actions" label="Actions" width="180" fixed="right">
        <template #default="{ row }">
          <el-space>
            <el-button
              v-for="action in actions"
              :key="action.label"
              :type="action.type"
              :icon="action.icon"
              size="small"
              @click="action.handler(row)"
            >
              {{ action.label }}
            </el-button>
          </el-space>
        </template>
      </el-table-column>
    </el-table>

    <!-- Pagination -->
    <div class="table-pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="total"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="handleSizeChange"
        @current-change="handlePageChange"
      />
    </div>

    <!-- Bulk Actions -->
    <div v-if="selectedRows.length > 0 && bulkActions" class="bulk-actions-bar">
      <span>{{ selectedRows.length }} items selected</span>
      <el-space>
        <el-button
          v-for="action in bulkActions"
          :key="action.label"
          :type="action.type"
          :icon="action.icon"
          size="small"
          @click="action.handler(selectedRows)"
        >
          {{ action.label }}
        </el-button>
      </el-space>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import { Search, Download, Refresh } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import type { TableColumn, Filter } from '@/types'

interface Action {
  label: string
  type?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  icon?: any
  handler: (row: any) => void
}

interface Props {
  columns: TableColumn[]
  apiEndpoint?: string
  data?: any[]
  filters?: Filter[]
  actions?: Action[]
  bulkActions?: Action[]
  searchable?: boolean
  exportable?: boolean
  refreshable?: boolean
  selectable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  searchable: true,
  exportable: true,
  refreshable: true,
  selectable: true,
})

const emit = defineEmits(['refresh', 'export'])

const loading = ref(false)
const tableData = ref<any[]>([])
const currentPage = ref(1)
const pageSize = ref(20)
const total = ref(0)
const searchQuery = ref('')
const filterValues = reactive<Record<string, any>>({})
const selectedRows = ref<any[]>([])
const sortBy = ref('')
const sortOrder = ref<'asc' | 'desc'>('asc')

const fetchData = async () => {
  if (!props.apiEndpoint) {
    tableData.value = props.data || []
    total.value = tableData.value.length
    return
  }

  loading.value = true
  try {
    // Implement API call here
    // const response = await axios.get(props.apiEndpoint, { params: {...} })
    // tableData.value = response.data.data
    // total.value = response.data.meta.total
    
    // Mock data for now
    tableData.value = props.data || []
    total.value = tableData.value.length
  } catch (error) {
    console.error('Failed to fetch data:', error)
  } finally {
    loading.value = false
  }
}

const handleSearch = debounce(() => {
  currentPage.value = 1
  fetchData()
}, 300)

const handleFilterChange = () => {
  currentPage.value = 1
  fetchData()
}

const handlePageChange = () => {
  fetchData()
}

const handleSizeChange = () => {
  currentPage.value = 1
  fetchData()
}

const handleSortChange = ({ prop, order }: any) => {
  sortBy.value = prop
  sortOrder.value = order === 'ascending' ? 'asc' : 'desc'
  fetchData()
}

const handleSelectionChange = (rows: any[]) => {
  selectedRows.value = rows
}

const handleRefresh = () => {
  fetchData()
  emit('refresh')
}

const handleExport = () => {
  emit('export', { data: tableData.value, filters: filterValues })
}

onMounted(() => {
  fetchData()
})

watch(() => props.data, () => {
  if (props.data) {
    tableData.value = props.data
    total.value = props.data.length
  }
})
</script>

<style scoped>
.mer-data-table {
  background: var(--mer-surface);
  border: 1px solid var(--mer-border);
  border-radius: 12px;
  padding: 20px;
  color: var(--mer-text);
}

.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  gap: 12px;
  align-items: center;
}

.table-filters {
  margin-bottom: 16px;
}

.table-pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.bulk-actions-bar {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--mer-surface-elevated);
  border: 1px solid var(--mer-border);
  padding: 12px 24px;
  border-radius: 8px;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  gap: 16px;
  z-index: 1000;
}
</style>
