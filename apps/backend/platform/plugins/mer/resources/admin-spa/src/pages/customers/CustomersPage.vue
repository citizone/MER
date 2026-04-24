<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Khách hàng MER</h1>
          <p class="mer-hero__subtitle">
            Quản lý hồ sơ khách hàng tập trung theo bảng `mer_customers`, có tìm kiếm, lọc trạng thái, vai trò,
            phân trang và thao tác nhanh.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button type="primary" :icon="Plus" @click="openCreate">Thêm khách hàng</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng khách hàng</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đang hoạt động</div>
        <div class="mer-kpi__value">{{ activeCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Affiliate</div>
        <div class="mer-kpi__value">{{ affiliateCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Admin</div>
        <div class="mer-kpi__value">{{ adminCount.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-card class="mer-panel" shadow="never">
      <MerDataTable
        title="Danh sách khách hàng"
        note="Table Vue tái sử dụng: tìm kiếm thông minh, lọc cơ bản/nâng cao, chọn nhiều, sắp xếp, CRUD, bulk delete, phân trang."
        :rows="rows"
        :columns="tableColumns"
        :filters="tableFilters"
        :loading="loading"
        row-key="id"
        search-enabled
        search-placeholder="Tìm theo email, tên, số điện thoại"
        :search-value="query.search"
        :filter-values="tableFilterValues"
        selection="multiple"
        :row-actions="rowActions"
        :bulk-actions="bulkActions"
        :pagination="tablePagination"
        :show-create="true"
        create-label="Thêm khách hàng"
        :default-sort="{ prop: query.sort_by, order: query.sort_direction === 'asc' ? 'ascending' : 'descending' }"
        @create="openCreate"
        @refresh="reload"
        @update:search-value="query.search = $event"
        @update:filter-values="handleFilterModelUpdate"
        @query-change="handleQueryChange"
        @page-change="handlePageChange"
        @size-change="handleSizeChange"
        @sort-change="handleSortChange"
        @selection-change="handleSelectionChange"
        @row-action="handleRowAction"
        @bulk-action="handleBulkAction"
      >
        <template #cell-customer="{ row }">
          <div class="cell-main">
            <strong>{{ displayName(row) }}</strong>
            <small>{{ row.email }}</small>
          </div>
        </template>

        <template #cell-contact="{ row }">
          <div class="cell-main">
            <strong>{{ row.phone_number || '-' }}</strong>
            <small>{{ row.city || '-' }}</small>
          </div>
        </template>

        <template #cell-role="{ row }">
          <span class="mer-status-pill" :class="roleClass(row.role)">{{ row.role || 'customer' }}</span>
        </template>

        <template #cell-status="{ row }">
          <span class="mer-status-pill" :class="row.status === 'active' ? 'is-success' : 'is-danger'">
            {{ row.status }}
          </span>
        </template>

        <template #cell-created_at="{ row }">{{ formatDate(row.created_at) }}</template>
      </MerDataTable>
    </el-card>

    <el-dialog v-model="dialog.visible" :title="dialog.mode === 'create' ? 'Thêm khách hàng' : 'Sửa khách hàng'" width="720px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="150px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item prop="email" label="Email">
              <el-input v-model="form.email" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item v-if="dialog.mode === 'create'" prop="password" label="Mật khẩu">
              <el-input v-model="form.password" show-password />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Họ" prop="first_name">
              <el-input v-model="form.first_name" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Tên" prop="last_name">
              <el-input v-model="form.last_name" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Điện thoại">
              <el-input v-model="form.phone_number" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Thành phố">
              <el-input v-model="form.city" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Địa chỉ">
          <el-input v-model="form.address" />
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="Trạng thái">
              <el-select v-model="form.status">
                <el-option label="Active" value="active" />
                <el-option label="Inactive" value="inactive" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Vai trò">
              <el-select v-model="form.role">
                <el-option label="Customer" value="customer" />
                <el-option label="Affiliate" value="affiliate" />
                <el-option label="Admin" value="admin" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Affiliate">
              <el-select v-model="form.affiliate_status">
                <el-option label="Inactive" value="inactive" />
                <el-option label="Pending" value="pending" />
                <el-option label="Active" value="active" />
                <el-option label="Rejected" value="rejected" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <template #footer>
        <el-button @click="dialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="saving" @click="submit">Lưu</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import MerDataTable from '@/components/common/MerDataTable.vue'
import { customerApi } from '@/api/customers'
import type { Customer, Filter, MerListResult, TableColumn } from '@/types'

type RowData = Record<string, any>

const loading = ref(false)
const saving = ref(false)
const rows = ref<Customer[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: '',
  role: '',
  affiliate_status: '',
  sort_by: 'created_at',
  sort_direction: 'desc' as 'asc' | 'desc',
})

const selectedRows = ref<Customer[]>([])

const dialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  editingId: 0,
})

const formRef = ref()

const form = reactive({
  email: '',
  password: '',
  first_name: '',
  last_name: '',
  phone_number: '',
  city: '',
  address: '',
  status: 'active' as 'active' | 'inactive',
  role: 'customer' as 'customer' | 'affiliate' | 'admin',
  affiliate_status: 'inactive' as 'inactive' | 'pending' | 'active' | 'rejected',
})

const rules = {
  email: [
    { required: true, message: 'Email là bắt buộc', trigger: 'blur' },
    { type: 'email', message: 'Email không hợp lệ', trigger: 'blur' },
  ],
  password: [{ required: true, message: 'Mật khẩu là bắt buộc', trigger: 'blur' }],
}

const activeCount = computed(() => rows.value.filter((row) => row.status === 'active').length)
const affiliateCount = computed(() => rows.value.filter((row) => row.role === 'affiliate').length)
const adminCount = computed(() => rows.value.filter((row) => row.role === 'admin').length)

const roleClass = (role?: string) => {
  if (role === 'admin') {
    return 'is-danger'
  }

  if (role === 'affiliate') {
    return 'is-warning'
  }

  return 'is-info'
}

const tableColumns: TableColumn[] = [
  { key: 'id', prop: 'id', label: 'ID', width: 90, sortable: true, required: true },
  { key: 'customer', prop: 'full_name', label: 'Khách hàng', minWidth: 240, sortable: true, required: true },
  { key: 'contact', prop: 'phone_number', label: 'Liên hệ', minWidth: 180 },
  { key: 'role', prop: 'role', label: 'Vai trò', width: 130, sortable: true },
  { key: 'status', prop: 'status', label: 'Trạng thái', width: 130, sortable: true },
  { key: 'affiliate_status', prop: 'affiliate_status', label: 'Affiliate', width: 130, sortable: true },
  { key: 'created_at', prop: 'created_at', label: 'Ngày tạo', width: 170, sortable: true },
]

const tableFilters: Filter[] = [
  {
    key: 'status',
    label: 'Trạng thái',
    type: 'select',
    width: 160,
    options: [
      { label: 'Active', value: 'active' },
      { label: 'Inactive', value: 'inactive' },
    ],
  },
  {
    key: 'role',
    label: 'Vai trò',
    type: 'select',
    width: 160,
    options: [
      { label: 'Customer', value: 'customer' },
      { label: 'Affiliate', value: 'affiliate' },
      { label: 'Admin', value: 'admin' },
    ],
  },
  {
    key: 'affiliate_status',
    label: 'Affiliate status',
    type: 'select',
    width: 180,
    advanced: true,
    options: [
      { label: 'Inactive', value: 'inactive' },
      { label: 'Pending', value: 'pending' },
      { label: 'Active', value: 'active' },
      { label: 'Rejected', value: 'rejected' },
    ],
  },
]

const rowActions = [
  { key: 'edit', label: 'Sửa', type: 'primary' as const },
  { key: 'delete', label: 'Xóa', type: 'danger' as const },
]

const bulkActions = [
  { key: 'bulk-delete', label: 'Xóa đã chọn', type: 'danger' as const },
]

const tableFilterValues = computed<Record<string, unknown>>(() => ({
  status: query.status || undefined,
  role: query.role || undefined,
  affiliate_status: query.affiliate_status || undefined,
}))

const tablePagination = computed(() => ({
  page: pagination.page,
  perPage: pagination.per_page,
  total: pagination.total,
  pageSizes: [10, 20, 50, 100],
}))

const displayName = (row: Customer) => {
  return row.full_name || `${row.first_name || ''} ${row.last_name || ''}`.trim() || row.name || '-'
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY')
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Customer> = await customerApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status,
      role: query.role,
      affiliate_status: query.affiliate_status,
      sort_by: query.sort_by,
      sort_direction: query.sort_direction,
    })

    rows.value = result.items
    pagination.page = result.page
    pagination.per_page = result.per_page
    pagination.total = result.total
    pagination.last_page = result.last_page
  } finally {
    loading.value = false
  }
}

const reload = () => {
  fetchRows()
}

const handleFilterModelUpdate = (values: Record<string, unknown>) => {
  query.status = String(values.status || '')
  query.role = String(values.role || '')
  query.affiliate_status = String(values.affiliate_status || '')
}

const handleQueryChange = (payload: { search: string; filters: Record<string, unknown> }) => {
  query.search = payload.search || ''
  query.status = String(payload.filters.status || '')
  query.role = String(payload.filters.role || '')
  query.affiliate_status = String(payload.filters.affiliate_status || '')
  pagination.page = 1
  fetchRows()
}

const handlePageChange = (page: number) => {
  pagination.page = page
  fetchRows()
}

const handleSizeChange = (size: number) => {
  pagination.per_page = size
  pagination.page = 1
  fetchRows()
}

const handleSortChange = (payload: { prop: string; order: 'asc' | 'desc' | '' }) => {
  query.sort_by = payload.prop || 'created_at'
  query.sort_direction = payload.order || 'desc'
  pagination.page = 1
  fetchRows()
}

const handleSelectionChange = (selection: RowData[]) => {
  selectedRows.value = selection as Customer[]
}

const resetForm = () => {
  Object.assign(form, {
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone_number: '',
    city: '',
    address: '',
    status: 'active',
    role: 'customer',
    affiliate_status: 'inactive',
  })
}

const openCreate = () => {
  dialog.mode = 'create'
  dialog.editingId = 0
  resetForm()
  dialog.visible = true
}

const openEdit = (row: Customer) => {
  dialog.mode = 'edit'
  dialog.editingId = row.id

  Object.assign(form, {
    email: row.email,
    password: '',
    first_name: row.first_name || '',
    last_name: row.last_name || '',
    phone_number: row.phone_number || '',
    city: row.city || '',
    address: row.address || '',
    status: row.status,
    role: row.role || 'customer',
    affiliate_status: row.affiliate_status || 'inactive',
  })

  dialog.visible = true
}

const handleRowAction = async (payload: { key: string; row: RowData; index: number }) => {
  const row = payload.row as Customer

  if (payload.key === 'edit') {
    openEdit(row)

    return
  }

  if (payload.key === 'delete') {
    await remove(row)
  }
}

const handleBulkAction = async (payload: { key: string; rows: RowData[] }) => {
  if (payload.key !== 'bulk-delete') {
    return
  }

  const rows = payload.rows as Customer[]
  const ids = rows.map((row) => Number(row.id)).filter((id) => Number.isInteger(id) && id > 0)

  if (!ids.length) {
    ElMessage.warning('Vui lòng chọn ít nhất 1 khách hàng')

    return
  }

  await ElMessageBox.confirm(`Xóa ${ids.length} khách hàng đã chọn?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await customerApi.bulkDelete(ids)
  ElMessage.success('Đã xóa khách hàng đã chọn')
  selectedRows.value = []
  fetchRows()
}

const submit = async () => {
  await formRef.value?.validate()
  saving.value = true

  try {
    if (dialog.mode === 'create') {
      await customerApi.create(form)
      ElMessage.success('Tạo khách hàng thành công')
    } else {
      await customerApi.update(dialog.editingId, form)
      ElMessage.success('Cập nhật khách hàng thành công')
    }

    dialog.visible = false
    fetchRows()
  } finally {
    saving.value = false
  }
}

const remove = async (row: Customer) => {
  await ElMessageBox.confirm(`Xóa khách hàng ${displayName(row)}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await customerApi.delete(row.id)
  ElMessage.success('Đã xóa khách hàng')
  fetchRows()
}

onMounted(() => {
  fetchRows()
})
</script>

<style scoped>
.cell-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-main small {
  color: var(--mer-text-muted);
}
</style>
