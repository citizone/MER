<template>
  <div class="module-workspace">
    <section class="module-hero">
      <div>
        <h1 class="module-hero__title">{{ title }}</h1>
        <p class="module-hero__subtitle">{{ subtitle }}</p>
      </div>
      <div class="module-hero__actions">
        <el-button type="primary" :icon="Plus" @click="openCreate">Tạo {{ entityLabel }}</el-button>
        <el-button :icon="Refresh" @click="resetWorkspace">Làm mới</el-button>
      </div>
    </section>

    <section class="module-kpis">
      <article class="module-kpi">
        <small>Tổng bản ghi</small>
        <strong>{{ stats.total.toLocaleString('vi-VN') }}</strong>
      </article>
      <article class="module-kpi">
        <small>Đang hoạt động</small>
        <strong>{{ stats.active.toLocaleString('vi-VN') }}</strong>
      </article>
      <article class="module-kpi">
        <small>Đang xử lý</small>
        <strong>{{ stats.pending.toLocaleString('vi-VN') }}</strong>
      </article>
      <article class="module-kpi">
        <small>Tổng giá trị</small>
        <strong>{{ formatCurrency(stats.totalValue) }}</strong>
      </article>
    </section>

    <el-card class="module-panel" shadow="never">
      <div class="module-filters">
        <el-input
          v-model="filters.search"
          placeholder="Tìm theo tên, mã hoặc phụ trách"
          clearable
          class="module-filters__search"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>

        <el-select v-model="filters.status" class="module-filters__select" placeholder="Trạng thái">
          <el-option label="Tất cả trạng thái" value="all" />
          <el-option label="Đang hoạt động" value="active" />
          <el-option label="Đang xử lý" value="pending" />
          <el-option label="Nháp" value="draft" />
          <el-option label="Lưu trữ" value="archived" />
        </el-select>

        <el-select v-model="filters.priority" class="module-filters__select" placeholder="Ưu tiên">
          <el-option label="Tất cả mức ưu tiên" value="all" />
          <el-option label="Cao" value="high" />
          <el-option label="Trung bình" value="medium" />
          <el-option label="Thấp" value="low" />
        </el-select>
      </div>

      <el-table :data="pagedRows" stripe border @sort-change="handleSortChange">
        <el-table-column
          v-for="column in columns"
          :key="column.prop"
          :prop="column.prop"
          :label="column.label"
          :min-width="column.minWidth"
          :width="column.width"
          :sortable="column.sortable ? 'custom' : false"
        >
          <template #default="{ row }">
            <template v-if="column.type === 'status'">
              <el-tag :type="statusTagType(row.status)">{{ statusLabel(row.status) }}</el-tag>
            </template>
            <template v-else-if="column.type === 'priority'">
              <el-tag effect="plain" :type="priorityTagType(row.priority)">{{ priorityLabel(row.priority) }}</el-tag>
            </template>
            <template v-else-if="column.type === 'currency'">
              {{ formatCurrency(readNumber(row[column.prop])) }}
            </template>
            <template v-else-if="column.type === 'datetime'">
              {{ formatDateTime(readString(row[column.prop])) }}
            </template>
            <template v-else>
              {{ readString(row[column.prop]) || '-' }}
            </template>
          </template>
        </el-table-column>

        <el-table-column label="Thao tác" width="220" fixed="right">
          <template #default="{ row }">
            <el-space>
              <el-button link type="primary" @click="openView(row)">Xem</el-button>
              <el-button link type="warning" @click="openEdit(row)">Sửa</el-button>
              <el-button link type="danger" @click="removeRecord(row)">Xóa</el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>

      <div class="module-pagination">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.perPage"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          :total="totalRecords"
          background
        />
      </div>
    </el-card>

    <el-dialog v-model="editorVisible" :title="editorMode === 'create' ? `Tạo ${entityLabel}` : `Sửa ${entityLabel}`" width="560px">
      <el-form label-position="top" @submit.prevent>
        <el-form-item :label="`Tên ${entityLabel}`" required>
          <el-input v-model="editorForm.name" placeholder="Nhập tên" />
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Mã">
              <el-input v-model="editorForm.code" placeholder="Mã nội bộ" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Phụ trách">
              <el-input v-model="editorForm.owner" placeholder="Tên phụ trách" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Trạng thái">
              <el-select v-model="editorForm.status" style="width: 100%">
                <el-option label="Đang hoạt động" value="active" />
                <el-option label="Đang xử lý" value="pending" />
                <el-option label="Nháp" value="draft" />
                <el-option label="Lưu trữ" value="archived" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Ưu tiên">
              <el-select v-model="editorForm.priority" style="width: 100%">
                <el-option label="Cao" value="high" />
                <el-option label="Trung bình" value="medium" />
                <el-option label="Thấp" value="low" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Giá trị vận hành (VND)">
          <el-input-number v-model="editorForm.value" :min="0" :step="100000" style="width: 100%" />
        </el-form-item>

        <el-form-item label="Ghi chú">
          <el-input v-model="editorForm.note" type="textarea" :rows="3" placeholder="Thông tin bổ sung" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editorVisible = false">Hủy</el-button>
        <el-button type="primary" @click="saveRecord">Lưu</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" :title="`Chi tiết ${entityLabel}`" size="430px">
      <el-descriptions v-if="currentRecord" :column="1" border>
        <el-descriptions-item :label="`Tên ${entityLabel}`">{{ currentRecord.name }}</el-descriptions-item>
        <el-descriptions-item label="Mã">{{ currentRecord.code }}</el-descriptions-item>
        <el-descriptions-item label="Phụ trách">{{ currentRecord.owner }}</el-descriptions-item>
        <el-descriptions-item label="Trạng thái">{{ statusLabel(currentRecord.status) }}</el-descriptions-item>
        <el-descriptions-item label="Ưu tiên">{{ priorityLabel(currentRecord.priority) }}</el-descriptions-item>
        <el-descriptions-item label="Giá trị">{{ formatCurrency(currentRecord.value) }}</el-descriptions-item>
        <el-descriptions-item label="Tạo lúc">{{ formatDateTime(currentRecord.created_at) }}</el-descriptions-item>
        <el-descriptions-item label="Cập nhật">{{ formatDateTime(currentRecord.updated_at) }}</el-descriptions-item>
        <el-descriptions-item label="Ghi chú">{{ currentRecord.note || '-' }}</el-descriptions-item>
      </el-descriptions>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'

type ModuleStatus = 'active' | 'pending' | 'draft' | 'archived'
type ModulePriority = 'high' | 'medium' | 'low'

type SortOrder = 'ascending' | 'descending' | null

interface ModuleRecord {
  id: number
  name: string
  code: string
  owner: string
  status: ModuleStatus
  priority: ModulePriority
  value: number
  note: string
  created_at: string
  updated_at: string
}

interface ColumnDef {
  prop: keyof ModuleRecord
  label: string
  minWidth?: number
  width?: number
  sortable?: boolean
  type?: 'text' | 'status' | 'priority' | 'currency' | 'datetime'
}

interface Props {
  title: string
  subtitle: string
  entityLabel: string
  storageKey: string
  moduleCode?: string
  seedCount?: number
  columns?: ColumnDef[]
}

const defaultColumns: ColumnDef[] = [
  { prop: 'name', label: 'Tên', minWidth: 220, sortable: true },
  { prop: 'code', label: 'Mã', width: 130, sortable: true },
  { prop: 'owner', label: 'Phụ trách', minWidth: 170, sortable: true },
  { prop: 'status', label: 'Trạng thái', width: 150, sortable: true, type: 'status' },
  { prop: 'priority', label: 'Ưu tiên', width: 130, sortable: true, type: 'priority' },
  { prop: 'value', label: 'Giá trị', minWidth: 160, sortable: true, type: 'currency' },
  { prop: 'updated_at', label: 'Cập nhật', minWidth: 170, sortable: true, type: 'datetime' },
]

const props = withDefaults(defineProps<Props>(), {
  moduleCode: 'MER',
  seedCount: 24,
})

const columns = computed(() => {
  if (props.columns && props.columns.length > 0) {
    return props.columns
  }

  return defaultColumns
})

const createSeedRows = (count: number): ModuleRecord[] => {
  const owners = ['Ngọc Anh', 'Hồng Quân', 'Mai Trâm', 'Quốc Trung', 'Phương Linh']
  const statuses: ModuleStatus[] = ['active', 'pending', 'draft', 'archived']
  const priorities: ModulePriority[] = ['high', 'medium', 'low']

  return Array.from({ length: count }, (_, index) => {
    const sequence = index + 1
    const dayOffset = count - sequence
    const createdAt = dayjs().subtract(dayOffset + 15, 'day').format('YYYY-MM-DD HH:mm:ss')
    const updatedAt = dayjs().subtract(dayOffset, 'day').format('YYYY-MM-DD HH:mm:ss')

    return {
      id: sequence,
      name: `${props.entityLabel} ${sequence}`,
      code: `${props.moduleCode}-${String(sequence).padStart(4, '0')}`,
      owner: owners[index % owners.length],
      status: statuses[index % statuses.length],
      priority: priorities[index % priorities.length],
      value: sequence * 375000,
      note: `Tự động tạo workspace cho ${props.entityLabel.toLowerCase()} #${sequence}.`,
      created_at: createdAt,
      updated_at: updatedAt,
    }
  })
}

const normalizeStatus = (value: unknown): ModuleStatus => {
  if (value === 'active' || value === 'pending' || value === 'draft' || value === 'archived') {
    return value
  }

  return 'draft'
}

const normalizePriority = (value: unknown): ModulePriority => {
  if (value === 'high' || value === 'medium' || value === 'low') {
    return value
  }

  return 'medium'
}

const readNumber = (value: unknown): number => {
  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }

  return 0
}

const readString = (value: unknown): string => {
  if (typeof value === 'string') {
    return value
  }

  if (typeof value === 'number') {
    return String(value)
  }

  return ''
}

const normalizeRecord = (value: unknown, fallbackId: number): ModuleRecord => {
  const source = typeof value === 'object' && value !== null ? (value as Partial<ModuleRecord>) : {}
  const created = readString(source.created_at) || dayjs().format('YYYY-MM-DD HH:mm:ss')
  const updated = readString(source.updated_at) || created

  return {
    id: readNumber(source.id) || fallbackId,
    name: readString(source.name) || `${props.entityLabel} ${fallbackId}`,
    code: readString(source.code) || `${props.moduleCode}-${String(fallbackId).padStart(4, '0')}`,
    owner: readString(source.owner) || 'Chưa gán',
    status: normalizeStatus(source.status),
    priority: normalizePriority(source.priority),
    value: readNumber(source.value),
    note: readString(source.note),
    created_at: created,
    updated_at: updated,
  }
}

const loadStoredRows = (): ModuleRecord[] | null => {
  const raw = localStorage.getItem(props.storageKey)

  if (!raw) {
    return null
  }

  try {
    const parsed = JSON.parse(raw)

    if (!Array.isArray(parsed)) {
      return null
    }

    return parsed.map((item, index) => normalizeRecord(item, index + 1))
  } catch {
    return null
  }
}

const initialRows = loadStoredRows() ?? createSeedRows(props.seedCount)
const rows = ref<ModuleRecord[]>(initialRows)

const persistRows = () => {
  localStorage.setItem(props.storageKey, JSON.stringify(rows.value))
}

const filters = reactive({
  search: '',
  status: 'all' as 'all' | ModuleStatus,
  priority: 'all' as 'all' | ModulePriority,
})

const sortState = reactive({
  prop: 'updated_at' as keyof ModuleRecord,
  order: 'descending' as SortOrder,
})

const pagination = reactive({
  page: 1,
  perPage: 10,
})

const compareByProp = (a: ModuleRecord, b: ModuleRecord, prop: keyof ModuleRecord): number => {
  const left = a[prop]
  const right = b[prop]

  if (prop === 'value' || prop === 'id') {
    return readNumber(left) - readNumber(right)
  }

  if (prop === 'updated_at' || prop === 'created_at') {
    return dayjs(readString(left)).valueOf() - dayjs(readString(right)).valueOf()
  }

  return readString(left).localeCompare(readString(right), 'vi', { sensitivity: 'base' })
}

const filteredRows = computed(() => {
  const keyword = filters.search.trim().toLowerCase()
  let data = rows.value.filter((record) => {
    const passStatus = filters.status === 'all' ? true : record.status === filters.status
    const passPriority = filters.priority === 'all' ? true : record.priority === filters.priority

    if (!passStatus || !passPriority) {
      return false
    }

    if (keyword === '') {
      return true
    }

    const targets = [record.name, record.code, record.owner, record.note]
    return targets.some((text) => text.toLowerCase().includes(keyword))
  })

  if (sortState.order) {
    const direction = sortState.order === 'ascending' ? 1 : -1
    data = [...data].sort((left, right) => compareByProp(left, right, sortState.prop) * direction)
  }

  return data
})

const totalRecords = computed(() => filteredRows.value.length)

const pagedRows = computed(() => {
  const start = (pagination.page - 1) * pagination.perPage
  const end = start + pagination.perPage
  return filteredRows.value.slice(start, end)
})

const stats = computed(() => {
  const total = rows.value.length
  const active = rows.value.filter((record) => record.status === 'active').length
  const pending = rows.value.filter((record) => record.status === 'pending').length
  const totalValue = rows.value.reduce((sum, record) => sum + record.value, 0)

  return {
    total,
    active,
    pending,
    totalValue,
  }
})

const statusLabel = (status: ModuleStatus): string => {
  if (status === 'active') {
    return 'Đang hoạt động'
  }

  if (status === 'pending') {
    return 'Đang xử lý'
  }

  if (status === 'archived') {
    return 'Lưu trữ'
  }

  return 'Nháp'
}

const statusTagType = (status: ModuleStatus): 'success' | 'warning' | 'info' => {
  if (status === 'active') {
    return 'success'
  }

  if (status === 'pending') {
    return 'warning'
  }

  return 'info'
}

const priorityLabel = (priority: ModulePriority): string => {
  if (priority === 'high') {
    return 'Cao'
  }

  if (priority === 'medium') {
    return 'Trung bình'
  }

  return 'Thấp'
}

const priorityTagType = (priority: ModulePriority): 'danger' | 'warning' | 'info' => {
  if (priority === 'high') {
    return 'danger'
  }

  if (priority === 'medium') {
    return 'warning'
  }

  return 'info'
}

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value)
}

const formatDateTime = (value: string): string => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : value
}

const editorVisible = ref(false)
const editorMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)

const editorForm = reactive({
  name: '',
  code: '',
  owner: '',
  status: 'draft' as ModuleStatus,
  priority: 'medium' as ModulePriority,
  value: 0,
  note: '',
})

const detailVisible = ref(false)
const currentRecord = ref<ModuleRecord | null>(null)

const resetEditorForm = () => {
  editorForm.name = ''
  editorForm.code = ''
  editorForm.owner = ''
  editorForm.status = 'draft'
  editorForm.priority = 'medium'
  editorForm.value = 0
  editorForm.note = ''
}

const openCreate = () => {
  editorMode.value = 'create'
  editingId.value = null
  resetEditorForm()
  editorVisible.value = true
}

const openEdit = (record: ModuleRecord) => {
  editorMode.value = 'edit'
  editingId.value = record.id
  editorForm.name = record.name
  editorForm.code = record.code
  editorForm.owner = record.owner
  editorForm.status = record.status
  editorForm.priority = record.priority
  editorForm.value = record.value
  editorForm.note = record.note
  editorVisible.value = true
}

const openView = (record: ModuleRecord) => {
  currentRecord.value = record
  detailVisible.value = true
}

const saveRecord = () => {
  if (editorForm.name.trim() === '') {
    ElMessage.warning(`Vui lòng nhập tên ${props.entityLabel.toLowerCase()}.`)
    return
  }

  const now = dayjs().format('YYYY-MM-DD HH:mm:ss')

  if (editorMode.value === 'create') {
    const nextId = rows.value.reduce((maxId, record) => Math.max(maxId, record.id), 0) + 1
    rows.value.unshift({
      id: nextId,
      name: editorForm.name.trim(),
      code: editorForm.code.trim() || `${props.moduleCode}-${String(nextId).padStart(4, '0')}`,
      owner: editorForm.owner.trim() || 'Chưa gán',
      status: editorForm.status,
      priority: editorForm.priority,
      value: readNumber(editorForm.value),
      note: editorForm.note.trim(),
      created_at: now,
      updated_at: now,
    })
    ElMessage.success(`Đã tạo ${props.entityLabel.toLowerCase()} mới.`)
  } else {
    const index = rows.value.findIndex((record) => record.id === editingId.value)

    if (index === -1) {
      ElMessage.error('Không tìm thấy bản ghi cần cập nhật.')
      return
    }

    const current = rows.value[index]
    rows.value[index] = {
      ...current,
      name: editorForm.name.trim(),
      code: editorForm.code.trim() || current.code,
      owner: editorForm.owner.trim() || 'Chưa gán',
      status: editorForm.status,
      priority: editorForm.priority,
      value: readNumber(editorForm.value),
      note: editorForm.note.trim(),
      updated_at: now,
    }
    ElMessage.success(`Đã cập nhật ${props.entityLabel.toLowerCase()}.`)
  }

  persistRows()
  editorVisible.value = false
}

const removeRecord = async (record: ModuleRecord) => {
  try {
    await ElMessageBox.confirm(
      `Bạn có chắc chắn muốn xóa ${props.entityLabel.toLowerCase()} "${record.name}" không?`,
      'Xác nhận xóa',
      {
        type: 'warning',
        confirmButtonText: 'Xóa',
        cancelButtonText: 'Hủy',
      }
    )

    rows.value = rows.value.filter((item) => item.id !== record.id)
    persistRows()
    ElMessage.success('Đã xóa bản ghi thành công.')
  } catch {
    // Người dùng hủy thao tác.
  }
}

const resetWorkspace = () => {
  filters.search = ''
  filters.status = 'all'
  filters.priority = 'all'
  sortState.prop = 'updated_at'
  sortState.order = 'descending'
  pagination.page = 1
  ElMessage.success('Đã làm mới bộ lọc và sắp xếp.')
}

const recordKeys: Array<keyof ModuleRecord> = [
  'id',
  'name',
  'code',
  'owner',
  'status',
  'priority',
  'value',
  'note',
  'created_at',
  'updated_at',
]

const isRecordKey = (key: string): key is keyof ModuleRecord => {
  return recordKeys.includes(key as keyof ModuleRecord)
}

const handleSortChange = ({ prop, order }: { prop: string; order: SortOrder }) => {
  if (prop && isRecordKey(prop)) {
    sortState.prop = prop
  }

  sortState.order = order
}

watch(
  () => [filters.search, filters.status, filters.priority, sortState.prop, sortState.order, pagination.perPage],
  () => {
    pagination.page = 1
  }
)

watch(totalRecords, (total) => {
  const maxPage = Math.max(1, Math.ceil(total / pagination.perPage))
  if (pagination.page > maxPage) {
    pagination.page = maxPage
  }
})
</script>

<style scoped>
.module-workspace {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.module-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid rgba(227, 183, 117, 0.36);
  background:
    radial-gradient(circle at 0% 0%, rgba(255, 212, 153, 0.16), transparent 42%),
    linear-gradient(180deg, #161f2d 0%, #101826 100%);
}

.module-hero__title {
  margin: 0;
  font-size: 22px;
  line-height: 1.3;
  color: #fff2d7;
}

.module-hero__subtitle {
  margin: 6px 0 0;
  color: #e9d0ad;
  max-width: 780px;
}

.module-hero__actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.module-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.module-kpi {
  border: 1px solid rgba(227, 183, 117, 0.28);
  border-radius: 12px;
  padding: 12px;
  background: linear-gradient(180deg, #192434 0%, #121b29 100%);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.module-kpi small {
  color: #dfc7a4;
  font-size: 12px;
}

.module-kpi strong {
  color: #fff0d1;
  font-size: 20px;
  line-height: 1.2;
}

.module-panel {
  border: 1px solid rgba(227, 183, 117, 0.3);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(22, 31, 45, 0.92) 0%, rgba(16, 24, 38, 0.92) 100%);
}

.module-panel :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.module-filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.module-filters__search {
  width: min(420px, 100%);
}

.module-filters__select {
  width: 210px;
}

.module-panel :deep(.el-table) {
  --el-table-bg-color: #0f1622;
  --el-table-tr-bg-color: #0f1622;
  --el-table-header-bg-color: #1c2738;
  --el-table-text-color: #f4ead5;
  --el-table-header-text-color: #f5dfbf;
  --el-table-border-color: rgba(227, 183, 117, 0.22);
}

.module-panel :deep(.el-table th.el-table__cell) {
  background-color: #1c2738;
}

.module-panel :deep(.el-table__row:hover > td.el-table__cell) {
  background-color: rgba(227, 183, 117, 0.12);
}

.module-pagination {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 992px) {
  .module-hero {
    flex-direction: column;
  }

  .module-hero__actions {
    width: 100%;
    justify-content: flex-start;
  }

  .module-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .module-filters__search,
  .module-filters__select {
    width: 100%;
  }
}

@media (max-width: 640px) {
  .module-kpis {
    grid-template-columns: 1fr;
  }
}
</style>
