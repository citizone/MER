<template>
  <div class="smart-table">
    <!-- Toolbar -->
    <div class="table-toolbar">
      <div class="toolbar-left">
        <slot name="toolbar-left">
          <el-button v-if="showCreate" type="primary" @click="handleCreate">
            <el-icon><Plus /></el-icon>
            {{ createText }}
          </el-button>
          <el-button v-if="selectedRows.length > 0" type="danger" @click="handleBulkDelete">
            <el-icon><Delete /></el-icon>
            Xóa ({{ selectedRows.length }})
          </el-button>
        </slot>
      </div>

      <div class="toolbar-right">
        <el-input
          v-model="searchQuery"
          :placeholder="searchPlaceholder"
          clearable
          @input="handleSearch"
          style="width: 300px"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>

        <el-button @click="handleRefresh">
          <el-icon><Refresh /></el-icon>
        </el-button>

        <el-dropdown v-if="showFilter" @command="handleFilterCommand">
          <el-button>
            <el-icon><Filter /></el-icon>
            Lọc
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <slot name="filters" />
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <el-button @click="showColumnSettings = true">
          <el-icon><Setting /></el-icon>
        </el-button>
      </div>
    </div>

    <!-- Table -->
    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="tableData"
      :stripe="stripe"
      :border="border"
      :height="height"
      :max-height="maxHeight"
      @selection-change="handleSelectionChange"
      @sort-change="handleSortChange"
      class="mer-table"
    >
      <el-table-column v-if="showSelection" type="selection" width="55" fixed="left" />
      <el-table-column v-if="showIndex" type="index" label="#" width="60" fixed="left" />

      <slot />

      <el-table-column v-if="showActions" label="Thao tác" :width="actionsWidth" fixed="right">
        <template #default="{ row, $index }">
          <slot name="actions" :row="row" :index="$index">
            <el-button type="primary" link @click="handleEdit(row)">
              <el-icon><Edit /></el-icon>
              Sửa
            </el-button>
            <el-button type="danger" link @click="handleDelete(row)">
              <el-icon><Delete /></el-icon>
              Xóa
            </el-button>
          </slot>
        </template>
      </el-table-column>
    </el-table>

    <!-- Pagination -->
    <div v-if="showPagination" class="table-pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="pageSizes"
        :total="total"
        :layout="paginationLayout"
        :background="true"
        @size-change="handleSizeChange"
        @current-change="handlePageChange"
      />
    </div>

    <!-- Column Settings Dialog -->
    <el-dialog v-model="showColumnSettings" title="Cài đặt cột" width="500px">
      <el-checkbox-group v-model="visibleColumns">
        <el-checkbox v-for="col in allColumns" :key="col.prop" :label="col.prop">
          {{ col.label }}
        </el-checkbox>
      </el-checkbox-group>
      <template #footer>
        <el-button @click="showColumnSettings = false">Hủy</el-button>
        <el-button type="primary" @click="applyColumnSettings">Áp dụng</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Plus, Delete, Search, Refresh, Filter, Setting, Edit } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { debounce } from 'lodash-es'

interface Props {
  data?: any[]
  loading?: boolean
  total?: number
  currentPage?: number
  pageSize?: number
  pageSizes?: number[]
  showSelection?: boolean
  showIndex?: boolean
  showActions?: boolean
  showCreate?: boolean
  showFilter?: boolean
  showPagination?: boolean
  createText?: string
  searchPlaceholder?: string
  actionsWidth?: number
  stripe?: boolean
  border?: boolean
  height?: string | number
  maxHeight?: string | number
  paginationLayout?: string
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  loading: false,
  total: 0,
  currentPage: 1,
  pageSize: 20,
  pageSizes: () => [10, 20, 50, 100],
  showSelection: true,
  showIndex: true,
  showActions: true,
  showCreate: true,
  showFilter: true,
  showPagination: true,
  createText: 'Thêm mới',
  searchPlaceholder: 'Tìm kiếm...',
  actionsWidth: 150,
  stripe: true,
  border: false,
  paginationLayout: 'total, sizes, prev, pager, next, jumper'
})

const emit = defineEmits([
  'create',
  'edit',
  'delete',
  'bulk-delete',
  'refresh',
  'search',
  'filter',
  'page-change',
  'size-change',
  'sort-change',
  'selection-change'
])

const tableRef = ref()
const searchQuery = ref('')
const selectedRows = ref<any[]>([])
const showColumnSettings = ref(false)
const visibleColumns = ref<string[]>([])
const allColumns = ref<any[]>([])

const tableData = computed(() => props.data)
const currentPage = ref(props.currentPage)
const pageSize = ref(props.pageSize)

const handleCreate = () => {
  emit('create')
}

const handleEdit = (row: any) => {
  emit('edit', row)
}

const handleDelete = async (row: any) => {
  try {
    await ElMessageBox.confirm('Bạn có chắc chắn muốn xóa?', 'Xác nhận', {
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy',
      type: 'warning'
    })
    emit('delete', row)
  } catch {
    // User cancelled
  }
}

const handleBulkDelete = async () => {
  try {
    await ElMessageBox.confirm(
      `Bạn có chắc chắn muốn xóa ${selectedRows.value.length} mục đã chọn?`,
      'Xác nhận',
      {
        confirmButtonText: 'Xóa',
        cancelButtonText: 'Hủy',
        type: 'warning'
      }
    )
    emit('bulk-delete', selectedRows.value)
  } catch {
    // User cancelled
  }
}

const handleRefresh = () => {
  emit('refresh')
}

const handleSearch = debounce(() => {
  emit('search', searchQuery.value)
}, 500)

const handleFilterCommand = (command: string) => {
  emit('filter', command)
}

const handleSelectionChange = (selection: any[]) => {
  selectedRows.value = selection
  emit('selection-change', selection)
}

const handleSortChange = ({ prop, order }: any) => {
  emit('sort-change', { prop, order })
}

const handlePageChange = (page: number) => {
  currentPage.value = page
  emit('page-change', page)
}

const handleSizeChange = (size: number) => {
  pageSize.value = size
  emit('size-change', size)
}

const applyColumnSettings = () => {
  showColumnSettings.value = false
  // Apply column visibility logic here
}

watch(() => props.currentPage, (val) => {
  currentPage.value = val
})

watch(() => props.pageSize, (val) => {
  pageSize.value = val
})

defineExpose({
  clearSelection: () => tableRef.value?.clearSelection(),
  toggleRowSelection: (row: any, selected?: boolean) => 
    tableRef.value?.toggleRowSelection(row, selected),
  setCurrentRow: (row: any) => tableRef.value?.setCurrentRow(row)
})
</script>

<style lang="scss" scoped>
.smart-table {
  background: #fff;
  border-radius: 4px;
  padding: 16px;

  .table-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;

    .toolbar-left,
    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }
  }

  .mer-table {
    margin-bottom: 16px;
  }

  .table-pagination {
    display: flex;
    justify-content: flex-end;
  }
}
</style>
