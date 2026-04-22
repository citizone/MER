<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Discount Center</h1>
          <p class="mer-hero__subtitle">
            Quản trị toàn bộ chương trình coupon/promotion của MER: lọc nhanh, kiểm soát thời hạn và hiển thị checkout.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="refreshAll">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">Tạo mã giảm giá</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng chiến dịch</div>
        <div class="mer-kpi__value">{{ Number(stats.total || pagination.total).toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đang hoạt động</div>
        <div class="mer-kpi__value">{{ Number(stats.active || activeCount).toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Coupon</div>
        <div class="mer-kpi__value">{{ Number(stats.coupon || couponCount).toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Promotion</div>
        <div class="mer-kpi__value">{{ Number(stats.promotion || promotionCount).toLocaleString('vi-VN') }}</div>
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
            placeholder="Tìm theo title, code"
            @input="debouncedSearch"
          />

          <el-select v-model="query.type" style="width: 150px" clearable placeholder="Loại" @change="reload">
            <el-option label="Coupon" value="coupon" />
            <el-option label="Promotion" value="promotion" />
          </el-select>

          <el-select
            v-model="query.is_active"
            style="width: 160px"
            clearable
            placeholder="Trạng thái"
            @change="reload"
          >
            <el-option label="Active" value="active" />
            <el-option label="Inactive" value="inactive" />
          </el-select>

          <el-select
            v-model="query.target"
            style="width: 180px"
            clearable
            placeholder="Target"
            @change="reload"
          >
            <el-option v-for="target in targetOptions" :key="target" :label="target" :value="target" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column label="Chương trình" min-width="280">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.title }}</strong>
              <small>Code: {{ row.code || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Loại" width="120">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="row.type === 'coupon' ? 'is-info' : 'is-warning'">
              {{ row.type }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Giá trị" width="150" align="right">
          <template #default="{ row }">{{ Number(row.value || 0).toLocaleString('vi-VN') }}</template>
        </el-table-column>
        <el-table-column label="Số lượng" width="130" align="center">
          <template #default="{ row }">{{ row.quantity ?? '∞' }}</template>
        </el-table-column>
        <el-table-column label="Trạng thái" width="120">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="row.is_active ? 'is-success' : 'is-danger'">
              {{ row.is_active ? 'active' : 'inactive' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Hiệu lực" width="190">
          <template #default="{ row }">{{ formatRange(row.start_date, row.end_date) }}</template>
        </el-table-column>
        <el-table-column label="Thao tác" width="170" fixed="right">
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

    <el-dialog v-model="dialog.visible" :title="dialog.mode === 'create' ? 'Tạo mã giảm giá' : 'Sửa mã giảm giá'" width="760px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="145px">
        <el-row :gutter="12">
          <el-col :span="14">
            <el-form-item label="Tiêu đề" prop="title">
              <el-input v-model="form.title" />
            </el-form-item>
          </el-col>
          <el-col :span="10">
            <el-form-item label="Code">
              <el-input v-model="form.code" placeholder="MERCODE10" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="Loại" prop="type">
              <el-select v-model="form.type" style="width: 100%">
                <el-option label="Coupon" value="coupon" />
                <el-option label="Promotion" value="promotion" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Giá trị" prop="value">
              <el-input-number v-model="form.value" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Số lượng">
              <el-input-number v-model="form.quantity" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Target">
              <el-input v-model="form.target" placeholder="all, customer..." />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Mô tả">
              <el-input v-model="form.description" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Bắt đầu">
              <el-date-picker
                v-model="form.start_date"
                type="datetime"
                value-format="YYYY-MM-DD HH:mm:ss"
                style="width: 100%"
                placeholder="Chọn thời gian"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Kết thúc">
              <el-date-picker
                v-model="form.end_date"
                type="datetime"
                value-format="YYYY-MM-DD HH:mm:ss"
                style="width: 100%"
                placeholder="Chọn thời gian"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Hiển thị checkout">
              <el-switch v-model="form.display_at_checkout" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Áp dụng qua URL">
              <el-switch v-model="form.apply_via_url" />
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
import { discountApi, type DiscountPayload } from '@/api/discounts'
import type { Discount, MerListResult } from '@/types'

const loading = ref(false)
const saving = ref(false)
const rows = ref<Discount[]>([])
const targetOptions = ref<string[]>([])
const stats = ref<Record<string, number>>({})

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  type: '',
  target: '',
  is_active: '',
})

const dialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  editingId: 0,
})

const formRef = ref()
const form = reactive({
  title: '',
  code: '',
  type: 'coupon' as 'coupon' | 'promotion',
  value: 0,
  quantity: null as number | null,
  target: '',
  start_date: '',
  end_date: '',
  display_at_checkout: true,
  apply_via_url: false,
  description: '',
})

const rules = {
  title: [{ required: true, message: 'Tiêu đề là bắt buộc', trigger: 'blur' }],
  type: [{ required: true, message: 'Loại là bắt buộc', trigger: 'change' }],
  value: [{ required: true, message: 'Giá trị là bắt buộc', trigger: 'blur' }],
}

const activeCount = computed(() => rows.value.filter((item) => item.is_active).length)
const couponCount = computed(() => rows.value.filter((item) => item.type === 'coupon').length)
const promotionCount = computed(() => rows.value.filter((item) => item.type === 'promotion').length)

const formatRange = (start?: string | null, end?: string | null) => {
  if (!start && !end) {
    return '-'
  }

  const startLabel = start ? dayjs(start).format('DD/MM HH:mm') : '...'
  const endLabel = end ? dayjs(end).format('DD/MM HH:mm') : '...'

  return `${startLabel} - ${endLabel}`
}

const normalizePayload = (): DiscountPayload => ({
  title: form.title,
  code: form.code || undefined,
  type: form.type,
  value: Number(form.value || 0),
  quantity: form.quantity ?? null,
  target: form.target || null,
  start_date: form.start_date || null,
  end_date: form.end_date || null,
  display_at_checkout: Boolean(form.display_at_checkout),
  apply_via_url: Boolean(form.apply_via_url),
  description: form.description || null,
})

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Discount> = await discountApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      type: query.type,
      target: query.target,
      is_active: query.is_active,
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

const fetchStats = async () => {
  try {
    stats.value = await discountApi.getStats()
  } catch {
    stats.value = {}
  }
}

const fetchOptions = async () => {
  try {
    const options = await discountApi.getOptions()
    targetOptions.value = Array.isArray(options.targets) ? options.targets.map((item) => String(item)) : []
  } catch {
    targetOptions.value = []
  }
}

const refreshAll = async () => {
  await Promise.all([fetchRows(), fetchStats(), fetchOptions()])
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
    title: '',
    code: '',
    type: 'coupon',
    value: 0,
    quantity: null,
    target: '',
    start_date: '',
    end_date: '',
    display_at_checkout: true,
    apply_via_url: false,
    description: '',
  })
}

const openCreate = () => {
  dialog.mode = 'create'
  dialog.editingId = 0
  resetForm()
  dialog.visible = true
}

const openEdit = (row: Discount) => {
  dialog.mode = 'edit'
  dialog.editingId = row.id

  Object.assign(form, {
    title: row.title || '',
    code: row.code || '',
    type: row.type || 'coupon',
    value: Number(row.value || 0),
    quantity: row.quantity ?? null,
    target: row.target || '',
    start_date: row.start_date ? dayjs(row.start_date).format('YYYY-MM-DD HH:mm:ss') : '',
    end_date: row.end_date ? dayjs(row.end_date).format('YYYY-MM-DD HH:mm:ss') : '',
    display_at_checkout: Boolean(row.display_at_checkout),
    apply_via_url: Boolean(row.apply_via_url),
    description: row.description || '',
  })

  dialog.visible = true
}

const submit = async () => {
  await formRef.value?.validate()
  saving.value = true

  try {
    if (dialog.mode === 'create') {
      await discountApi.create(normalizePayload())
      ElMessage.success('Tạo mã giảm giá thành công')
    } else {
      await discountApi.update(dialog.editingId, normalizePayload())
      ElMessage.success('Cập nhật mã giảm giá thành công')
    }

    dialog.visible = false
    await refreshAll()
  } finally {
    saving.value = false
  }
}

const remove = async (row: Discount) => {
  await ElMessageBox.confirm(`Xóa mã giảm giá ${row.title}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await discountApi.delete(row.id)
  ElMessage.success('Đã xóa mã giảm giá')
  await refreshAll()
}

onMounted(() => {
  refreshAll()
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
