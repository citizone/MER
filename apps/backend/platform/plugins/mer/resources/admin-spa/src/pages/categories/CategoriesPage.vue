<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Danh mục MER</h1>
          <p class="mer-hero__subtitle">
            Quản lý danh mục sản phẩm/blog theo MER API, hỗ trợ lọc trạng thái, tìm kiếm nhanh và cập nhật trực tiếp.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button type="primary" :icon="Plus" @click="openCreate">Thêm danh mục</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng danh mục</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Active</div>
        <div class="mer-kpi__value">{{ activeCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Inactive</div>
        <div class="mer-kpi__value">{{ inactiveCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Có ảnh</div>
        <div class="mer-kpi__value">{{ imageCount.toLocaleString('vi-VN') }}</div>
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
            placeholder="Tìm theo tên danh mục"
            @input="debouncedSearch"
          />

          <el-select v-model="query.status" placeholder="Trạng thái" clearable style="width: 170px" @change="reload">
            <el-option label="Active" value="active" />
            <el-option label="Inactive" value="inactive" />
          </el-select>
        </div>

        <div class="mer-toolbar__right">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column label="Danh mục" min-width="220">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.name }}</strong>
              <small>{{ row.slug }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Ảnh" width="110" align="center">
          <template #default="{ row }">
            <el-image
              v-if="row.image_url"
              :src="row.image_url"
              fit="cover"
              style="width: 48px; height: 48px; border-radius: 8px"
              preview-teleported
            />
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="Trạng thái" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="row.status === 'active' ? 'is-success' : 'is-warning'">
              {{ row.status }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="order" label="Thứ tự" width="100" />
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

    <el-dialog v-model="dialog.visible" :title="dialog.mode === 'create' ? 'Thêm danh mục' : 'Sửa danh mục'" width="700px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="140px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Tên" prop="name">
              <el-input v-model="form.name" @blur="autoSlug" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Slug" prop="slug">
              <el-input v-model="form.slug" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Trạng thái">
              <el-select v-model="form.status">
                <el-option label="Active" value="active" />
                <el-option label="Inactive" value="inactive" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Thứ tự">
              <el-input-number v-model="form.order" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Image URL">
          <el-input v-model="form.image_url" placeholder="https://..." />
        </el-form-item>

        <el-form-item label="Mô tả">
          <el-input v-model="form.content" type="textarea" :rows="3" />
        </el-form-item>

        <el-form-item label="Ghi chú">
          <el-input v-model="form.note" type="textarea" :rows="2" />
        </el-form-item>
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
import { categoryApi } from '@/api/categories'
import type { Category, MerListResult } from '@/types'

const loading = ref(false)
const saving = ref(false)
const rows = ref<Category[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: '',
})

const dialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  editingId: 0,
})

const formRef = ref()
const form = reactive({
  name: '',
  slug: '',
  status: 'active' as 'active' | 'inactive',
  image_url: '',
  content: '',
  note: '',
  order: 0,
})

const rules = {
  name: [{ required: true, message: 'Tên danh mục là bắt buộc', trigger: 'blur' }],
  slug: [{ required: true, message: 'Slug là bắt buộc', trigger: 'blur' }],
}

const activeCount = computed(() => rows.value.filter((row) => row.status === 'active').length)
const inactiveCount = computed(() => rows.value.filter((row) => row.status !== 'active').length)
const imageCount = computed(() => rows.value.filter((row) => Boolean(row.image_url)).length)

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY')
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Category> = await categoryApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status,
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

const autoSlug = () => {
  if (form.slug.trim() || !form.name.trim()) {
    return
  }

  form.slug = form.name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const resetForm = () => {
  Object.assign(form, {
    name: '',
    slug: '',
    status: 'active',
    image_url: '',
    content: '',
    note: '',
    order: 0,
  })
}

const openCreate = () => {
  dialog.mode = 'create'
  dialog.editingId = 0
  resetForm()
  dialog.visible = true
}

const openEdit = (row: Category) => {
  dialog.mode = 'edit'
  dialog.editingId = row.id
  Object.assign(form, {
    name: row.name,
    slug: row.slug,
    status: row.status === 'active' ? 'active' : 'inactive',
    image_url: row.image_url || '',
    content: row.content || '',
    note: row.note || '',
    order: row.order || 0,
  })
  dialog.visible = true
}

const submit = async () => {
  await formRef.value?.validate()
  saving.value = true

  try {
    if (dialog.mode === 'create') {
      await categoryApi.create(form)
      ElMessage.success('Tạo danh mục thành công')
    } else {
      await categoryApi.update(dialog.editingId, form)
      ElMessage.success('Cập nhật danh mục thành công')
    }

    dialog.visible = false
    fetchRows()
  } finally {
    saving.value = false
  }
}

const remove = async (row: Category) => {
  await ElMessageBox.confirm(`Xóa danh mục ${row.name}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await categoryApi.delete(row.id)
  ElMessage.success('Đã xóa danh mục')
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
