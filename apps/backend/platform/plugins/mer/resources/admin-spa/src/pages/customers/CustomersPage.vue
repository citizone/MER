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
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            style="width: 280px"
            :prefix-icon="Search"
            clearable
            placeholder="Tìm theo email, tên, số điện thoại"
            @input="debouncedSearch"
          />
          <el-select v-model="query.status" placeholder="Trạng thái" clearable style="width: 150px" @change="reload">
            <el-option label="Active" value="active" />
            <el-option label="Inactive" value="inactive" />
          </el-select>
          <el-select v-model="query.role" placeholder="Vai trò" clearable style="width: 150px" @change="reload">
            <el-option label="Customer" value="customer" />
            <el-option label="Affiliate" value="affiliate" />
            <el-option label="Admin" value="admin" />
          </el-select>
        </div>
        <div class="mer-toolbar__right">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column label="Khách hàng" min-width="220">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ displayName(row) }}</strong>
              <small>{{ row.email }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Liên hệ" min-width="170">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.phone_number || '-' }}</strong>
              <small>{{ row.city || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Vai trò" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="roleClass(row.role)">{{ row.role || 'customer' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Trạng thái" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="row.status === 'active' ? 'is-success' : 'is-danger'">
              {{ row.status }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="affiliate_status" label="Affiliate" width="130" />
        <el-table-column label="Ngày tạo" width="170">
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="Thao tác" width="160" fixed="right">
          <template #default="{ row }">
            <el-space>
              <el-button link type="primary" @click="openEdit(row)">Sửa</el-button>
              <el-button link type="danger" @click="remove(row)">Xóa</el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.per_page"
          :page-sizes="[10, 20, 50, 100]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="reload"
          @size-change="onSizeChange"
        />
      </div>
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
import { Search, Plus, Refresh } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { customerApi } from '@/api/customers'
import type { Customer, MerListResult } from '@/types'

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
})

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

const debouncedSearch = debounce(() => {
  pagination.page = 1
  fetchRows()
}, 450)

const onSizeChange = () => {
  pagination.page = 1
  fetchRows()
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
.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.cell-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-main small {
  color: var(--mer-text-muted);
}
</style>
