<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Blog Categories</h1>
          <p class="mer-hero__subtitle">
            Quản trị taxonomy category cho Blog MER, hỗ trợ phân cấp parent-child và theo dõi số bài viết theo từng category.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">Thêm category</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng category</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Published</div>
        <div class="mer-kpi__value">{{ publishedCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Draft</div>
        <div class="mer-kpi__value">{{ draftCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Pending</div>
        <div class="mer-kpi__value">{{ pendingCount.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            style="width: 290px"
            :prefix-icon="Search"
            clearable
            placeholder="Tìm theo tên, slug, mô tả"
            @input="debouncedSearch"
          />

          <el-select v-model="query.status" style="width: 170px" clearable placeholder="Status" @change="reload">
            <el-option label="published" value="published" />
            <el-option label="draft" value="draft" />
            <el-option label="pending" value="pending" />
          </el-select>

          <el-select v-model="query.parent_id" style="width: 190px" clearable placeholder="Parent category" @change="reload">
            <el-option label="Root categories" value="root" />
            <el-option
              v-for="item in parentOptions"
              :key="item.id"
              :label="`${item.name} (${item.slug})`"
              :value="String(item.id)"
            />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column label="Category" min-width="240">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.name }}</strong>
              <small>{{ row.slug }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Parent" width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ parentName(row.parent_id) }}</template>
        </el-table-column>
        <el-table-column label="Posts" width="100" align="right">
          <template #default="{ row }">{{ Number(row.posts_count || 0).toLocaleString('vi-VN') }}</template>
        </el-table-column>
        <el-table-column label="Status" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="statusClass(row.status)">{{ row.status }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Cập nhật" width="170">
          <template #default="{ row }">{{ formatDate(row.updated_at) }}</template>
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

    <el-dialog v-model="dialog.visible" :title="dialog.mode === 'create' ? 'Thêm blog category' : 'Sửa blog category'" width="740px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="130px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Tên" prop="name">
              <el-input v-model="form.name" @blur="autoSlug" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Slug">
              <el-input v-model="form.slug" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Parent">
              <el-select v-model="form.parent_id" clearable style="width: 100%" placeholder="Root">
                <el-option
                  v-for="item in parentCandidates"
                  :key="item.id"
                  :label="`${item.name} (${item.slug})`"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option label="published" value="published" />
                <el-option label="draft" value="draft" />
                <el-option label="pending" value="pending" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Mô tả">
          <el-input v-model="form.description" type="textarea" :rows="4" />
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
import { Search, Refresh, Plus } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { blogApi } from '@/api/blogs'
import type { BlogCategory, MerListResult } from '@/types'

const loading = ref(false)
const saving = ref(false)
const rows = ref<BlogCategory[]>([])
const allCategories = ref<BlogCategory[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: '',
  parent_id: '',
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
  description: '',
  parent_id: null as number | null,
  status: 'published' as 'published' | 'draft' | 'pending',
})

const rules = {
  name: [{ required: true, message: 'Tên category là bắt buộc', trigger: 'blur' }],
}

const toNullablePositiveInt = (value: unknown): number | null => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null
  }

  return parsed
}

const publishedCount = computed(() => rows.value.filter((item) => item.status === 'published').length)
const draftCount = computed(() => rows.value.filter((item) => item.status === 'draft').length)
const pendingCount = computed(() => rows.value.filter((item) => item.status === 'pending').length)

const parentOptions = computed(() => allCategories.value)

const parentCandidates = computed(() =>
  allCategories.value.filter((item) => item.id !== dialog.editingId)
)

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const statusClass = (status?: string) => {
  if (status === 'published') {
    return 'is-success'
  }

  if (status === 'draft') {
    return 'is-warning'
  }

  if (status === 'pending') {
    return 'is-info'
  }

  return 'is-danger'
}

const parentName = (parentId?: number | string | null) => {
  const normalizedParentId = toNullablePositiveInt(parentId)
  if (!normalizedParentId) {
    return '-'
  }

  const found = allCategories.value.find((item) => toNullablePositiveInt(item.id) === normalizedParentId)
  return found ? `${found.name} (${found.slug})` : `#${normalizedParentId}`
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<BlogCategory> = await blogApi.getCategories({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status || undefined,
      parent_id: query.parent_id || undefined,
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

const loadAllCategories = async () => {
  const result = await blogApi.getCategories({ page: 1, per_page: 300 })
  allCategories.value = result.items.reduce<BlogCategory[]>((acc, item) => {
      const normalizedId = toNullablePositiveInt(item.id)
      if (!normalizedId) {
        return acc
      }

      acc.push({
        ...item,
        id: normalizedId,
        parent_id: toNullablePositiveInt(item.parent_id),
      })

      return acc
    }, [])
}

const reload = async () => {
  await Promise.all([fetchRows(), loadAllCategories()])
}

const debouncedSearch = debounce(() => {
  pagination.page = 1
  void fetchRows()
}, 450)

const onSizeChange = () => {
  pagination.page = 1
  void fetchRows()
}

const autoSlug = () => {
  if (form.slug.trim() !== '' || form.name.trim() === '') {
    return
  }

  form.slug = form.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

const resetForm = () => {
  Object.assign(form, {
    name: '',
    slug: '',
    description: '',
    parent_id: null,
    status: 'published',
  })
}

const openCreate = () => {
  dialog.mode = 'create'
  dialog.editingId = 0
  resetForm()
  dialog.visible = true
}

const openEdit = (row: BlogCategory) => {
  dialog.mode = 'edit'
  dialog.editingId = row.id

  Object.assign(form, {
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    parent_id: toNullablePositiveInt(row.parent_id),
    status: (row.status as 'published' | 'draft' | 'pending') || 'published',
  })

  dialog.visible = true
}

const submit = async () => {
  await formRef.value?.validate()
  saving.value = true

  try {
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      description: form.description.trim() || undefined,
      parent_id: form.parent_id,
      status: form.status,
    }

    if (dialog.mode === 'create') {
      await blogApi.createCategory(payload)
      ElMessage.success('Đã tạo blog category')
    } else {
      await blogApi.updateCategory(dialog.editingId, payload)
      ElMessage.success('Đã cập nhật blog category')
    }

    dialog.visible = false
    await reload()
  } finally {
    saving.value = false
  }
}

const remove = async (row: BlogCategory) => {
  await ElMessageBox.confirm(`Xóa category ${row.name}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await blogApi.deleteCategory(row.id)
  ElMessage.success('Đã xóa blog category')

  if (rows.value.length === 1 && pagination.page > 1) {
    pagination.page -= 1
  }

  await reload()
}

onMounted(() => {
  void reload()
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
