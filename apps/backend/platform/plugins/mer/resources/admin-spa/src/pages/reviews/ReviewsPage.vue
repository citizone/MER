<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Review Center</h1>
          <p class="mer-hero__subtitle">
            Quản lý đánh giá sản phẩm theo mức độ ưu tiên, hỗ trợ lọc nhanh và xử lý phản hồi trực tiếp.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" :loading="loading" @click="reload">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">Tạo đánh giá</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng đánh giá</div>
        <div class="mer-kpi__value">{{ filteredRows.length.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Chờ duyệt</div>
        <div class="mer-kpi__value">{{ pendingCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đã duyệt</div>
        <div class="mer-kpi__value">{{ approvedCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Điểm trung bình</div>
        <div class="mer-kpi__value">{{ averageRating.toFixed(1) }}/5</div>
      </article>
    </section>

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            :prefix-icon="Search"
            clearable
            style="width: 280px"
            placeholder="Tìm theo sản phẩm hoặc khách hàng"
            @input="debouncedSearch"
          />

          <el-select
            v-model="query.status"
            clearable
            style="width: 170px"
            placeholder="Lọc trạng thái"
            @change="onFilterChange"
          >
            <el-option label="pending" value="pending" />
            <el-option label="approved" value="approved" />
            <el-option label="rejected" value="rejected" />
          </el-select>

          <el-select
            v-model="query.rating"
            clearable
            style="width: 170px"
            placeholder="Lọc số sao"
            @change="onFilterChange"
          >
            <el-option v-for="item in [5, 4, 3, 2, 1]" :key="item" :label="`${item} sao`" :value="item" />
          </el-select>
        </div>
      </div>

      <el-table :data="pagedRows" v-loading="loading" stripe border @sort-change="handleSort">
        <el-table-column prop="id" label="ID" width="90" sortable />
        <el-table-column prop="product_name" label="Sản phẩm" min-width="220" sortable="custom" />
        <el-table-column prop="customer_name" label="Khách hàng" min-width="170" sortable="custom" />
        <el-table-column label="Rating" prop="rating" width="140" align="center" sortable>
          <template #default="{ row }">
            <el-rate :model-value="row.rating" disabled />
          </template>
        </el-table-column>
        <el-table-column prop="comment" label="Nhận xét" min-width="260" show-overflow-tooltip />
        <el-table-column label="Trạng thái" prop="status" width="140" sortable>
          <template #default="{ row }">
            <span class="mer-status-pill" :class="statusClass(row.status)">{{ row.status || 'pending' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Ngày tạo" prop="created_at" width="170" sortable>
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="Thao tác" width="180" fixed="right">
          <template #default="{ row }">
            <el-space>
              <el-button link type="info" @click="openView(row)">Xem</el-button>
              <el-button link type="primary" @click="openEdit(row)">Sửa</el-button>
              <el-button link type="danger" @click="remove(row)">Xóa</el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.perPage"
          :page-sizes="[10, 20, 50, 100]"
          :total="filteredRows.length"
          layout="total, sizes, prev, pager, next, jumper"
        />
      </div>
    </el-card>

    <el-dialog v-model="editor.visible" :title="editor.mode === 'create' ? 'Tạo đánh giá' : 'Cập nhật đánh giá'" width="720px">
      <el-form ref="editorFormRef" :model="editor.form" :rules="rules" label-width="140px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Sản phẩm" prop="product_name">
              <el-input v-model="editor.form.product_name" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Khách hàng" prop="customer_name">
              <el-input v-model="editor.form.customer_name" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Số sao" prop="rating">
              <el-rate v-model="editor.form.rating" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Trạng thái" prop="status">
              <el-select v-model="editor.form.status" style="width: 100%">
                <el-option label="pending" value="pending" />
                <el-option label="approved" value="approved" />
                <el-option label="rejected" value="rejected" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Nội dung" prop="comment">
          <el-input v-model="editor.form.comment" type="textarea" :rows="5" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editor.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="saving" @click="submit">Lưu</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detail.visible" title="Chi tiết đánh giá" size="620px" destroy-on-close>
      <div v-if="detail.row" class="detail-wrap">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="ID">{{ detail.row.id }}</el-descriptions-item>
          <el-descriptions-item label="Sản phẩm">{{ detail.row.product_name }}</el-descriptions-item>
          <el-descriptions-item label="Khách hàng">{{ detail.row.customer_name }}</el-descriptions-item>
          <el-descriptions-item label="Số sao">{{ detail.row.rating }}/5</el-descriptions-item>
          <el-descriptions-item label="Trạng thái">{{ detail.row.status }}</el-descriptions-item>
          <el-descriptions-item label="Ngày tạo">{{ formatDate(detail.row.created_at) }}</el-descriptions-item>
          <el-descriptions-item label="Nội dung">{{ detail.row.comment }}</el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import { reviewApi } from '@/api/reviews'
import type { ReviewItem } from '@/types'

type SortOrder = 'ascending' | 'descending' | null

const loading = ref(false)
const saving = ref(false)

const rows = ref<ReviewItem[]>([])

const query = reactive({
  search: '',
  status: '',
  rating: undefined as number | undefined,
})

const sort = reactive({
  prop: 'created_at',
  order: 'descending' as SortOrder,
})

const pagination = reactive({
  page: 1,
  perPage: 20,
})

const editor = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  editingId: '' as string,
  form: {
    product_name: '',
    customer_name: '',
    rating: 5,
    comment: '',
    status: 'pending' as 'pending' | 'approved' | 'rejected',
  },
})

const detail = reactive({
  visible: false,
  row: null as ReviewItem | null,
})

const editorFormRef = ref()
const rules = {
  product_name: [{ required: true, message: 'Tên sản phẩm là bắt buộc', trigger: 'blur' }],
  customer_name: [{ required: true, message: 'Tên khách hàng là bắt buộc', trigger: 'blur' }],
  comment: [{ required: true, message: 'Nội dung đánh giá là bắt buộc', trigger: 'blur' }],
}

const filteredRows = computed(() => {
  const keyword = String(query.search || '').toLowerCase().trim()

  return rows.value.filter((row) => {
    if (query.status && row.status !== query.status) {
      return false
    }

    if (query.rating && Number(row.rating || 0) !== Number(query.rating)) {
      return false
    }

    if (!keyword) {
      return true
    }

    return [row.product_name, row.customer_name, row.comment]
      .some((value) => String(value || '').toLowerCase().includes(keyword))
  })
})

const toComparable = (value: unknown) => {
  if (value === null || value === undefined) {
    return ''
  }

  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string') {
    const timestamp = dayjs(value).valueOf()
    if (!Number.isNaN(timestamp) && timestamp > 0) {
      return timestamp
    }

    const numeric = Number(value)
    if (!Number.isNaN(numeric) && value.trim() !== '') {
      return numeric
    }

    return value.toLowerCase()
  }

  return String(value).toLowerCase()
}

const sortedRows = computed(() => {
  if (!sort.prop || !sort.order) {
    return filteredRows.value
  }

  const multiplier = sort.order === 'ascending' ? 1 : -1

  return [...filteredRows.value].sort((left, right) => {
    const a = toComparable((left as Record<string, unknown>)[sort.prop])
    const b = toComparable((right as Record<string, unknown>)[sort.prop])

    if (a === b) {
      return 0
    }

    return a > b ? multiplier : -multiplier
  })
})

const pagedRows = computed(() => {
  const start = (pagination.page - 1) * pagination.perPage
  return sortedRows.value.slice(start, start + pagination.perPage)
})

const pendingCount = computed(() => filteredRows.value.filter((row) => row.status === 'pending').length)
const approvedCount = computed(() => filteredRows.value.filter((row) => row.status === 'approved').length)
const averageRating = computed(() => {
  if (filteredRows.value.length === 0) {
    return 0
  }

  const sum = filteredRows.value.reduce((total, row) => total + Number(row.rating || 0), 0)
  return sum / filteredRows.value.length
})

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : '-'
}

const statusClass = (status?: string | null) => {
  if (status === 'approved') {
    return 'is-success'
  }

  if (status === 'rejected') {
    return 'is-danger'
  }

  return 'is-warning'
}

const handleSort = ({ prop, order }: { prop: string; order: SortOrder }) => {
  sort.prop = prop || ''
  sort.order = order
}

const resetEditor = () => {
  editor.form.product_name = ''
  editor.form.customer_name = ''
  editor.form.rating = 5
  editor.form.comment = ''
  editor.form.status = 'pending'
}

const openCreate = () => {
  editor.mode = 'create'
  editor.editingId = ''
  resetEditor()
  editor.visible = true
}

const openEdit = (row: ReviewItem) => {
  editor.mode = 'edit'
  editor.editingId = String(row.id)
  editor.form.product_name = row.product_name
  editor.form.customer_name = row.customer_name
  editor.form.rating = Number(row.rating || 5)
  editor.form.comment = row.comment
  editor.form.status = row.status || 'pending'
  editor.visible = true
}

const openView = (row: ReviewItem) => {
  detail.row = row
  detail.visible = true
}

const submit = async () => {
  await editorFormRef.value?.validate()
  saving.value = true

  try {
    if (editor.mode === 'create') {
      await reviewApi.create({
        product_name: editor.form.product_name,
        customer_name: editor.form.customer_name,
        rating: editor.form.rating,
        comment: editor.form.comment,
        status: editor.form.status,
      })

      ElMessage.success('Đã tạo đánh giá mới.')
      await reload()
    } else {
      const index = rows.value.findIndex((row) => String(row.id) === editor.editingId)
      if (index >= 0) {
        rows.value[index] = {
          ...rows.value[index],
          product_name: editor.form.product_name,
          customer_name: editor.form.customer_name,
          rating: editor.form.rating,
          comment: editor.form.comment,
          status: editor.form.status,
        }
      }

      ElMessage.success('Đã cập nhật đánh giá trên phiên làm việc hiện tại.')
    }

    editor.visible = false
  } catch (error: any) {
    ElMessage.error(String(error?.message || 'Không thể lưu đánh giá.'))
  } finally {
    saving.value = false
  }
}

const remove = async (row: ReviewItem) => {
  await ElMessageBox.confirm(`Xóa đánh giá #${row.id}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await reviewApi.delete(Number(row.id))
  rows.value = rows.value.filter((item) => String(item.id) !== String(row.id))
  ElMessage.success('Đã xóa đánh giá.')
}

const reload = async () => {
  loading.value = true
  try {
    const data = await reviewApi.getAll()
    rows.value = Array.isArray(data) ? data : []
  } finally {
    loading.value = false
  }
}

const onFilterChange = () => {
  pagination.page = 1
}

const debouncedSearch = debounce(() => {
  pagination.page = 1
}, 320)

watch(
  () => filteredRows.value.length,
  () => {
    const maxPage = Math.max(1, Math.ceil(filteredRows.value.length / pagination.perPage))
    if (pagination.page > maxPage) {
      pagination.page = maxPage
    }
  }
)

onMounted(() => {
  reload()
})
</script>

<style scoped>
.table-pagination {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}

.detail-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
