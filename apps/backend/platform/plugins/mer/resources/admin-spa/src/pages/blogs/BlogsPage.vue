<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Blog Posts Center</h1>
          <p class="mer-hero__subtitle">
            Quản trị bài viết blog theo chuẩn MER API, liên kết taxonomy categories/tags và đồng bộ trạng thái xuất bản.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">Tạo bài viết</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng bài viết</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Published</div>
        <div class="mer-kpi__value">{{ publishedCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Draft/Pending</div>
        <div class="mer-kpi__value">{{ draftPendingCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Featured</div>
        <div class="mer-kpi__value">{{ featuredCount.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-alert v-if="apiWarning" type="warning" :closable="false" :title="apiWarning" />

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            :prefix-icon="Search"
            style="width: 300px"
            placeholder="Tìm theo tiêu đề, slug, excerpt"
            clearable
            @input="debouncedSearch"
          />

          <el-select v-model="query.category" style="width: 170px" clearable placeholder="Category" @change="reload">
            <el-option label="event" value="event" />
            <el-option label="health" value="health" />
          </el-select>

          <el-select v-model="query.status" style="width: 170px" clearable placeholder="Status" @change="reload">
            <el-option label="published" value="published" />
            <el-option label="draft" value="draft" />
            <el-option label="pending" value="pending" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="110" />
        <el-table-column label="Tiêu đề" min-width="240">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.title }}</strong>
              <small>{{ row.slug }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Category" width="120">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="row.category === 'health' ? 'is-info' : 'is-success'">
              {{ row.category || 'event' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Taxonomy" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <div>
              <small>
                C: {{ joinNames(row.categories) || '-' }}
              </small>
              <br />
              <small>
                T: {{ joinNames(row.tags) || '-' }}
              </small>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="author" label="Tác giả" width="140" />
        <el-table-column prop="status" label="Status" width="120" />
        <el-table-column label="Featured" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.featured ? 'success' : 'info'">{{ row.featured ? 'Yes' : 'No' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="views" label="Views" width="110" align="right" />
        <el-table-column label="Published" width="165">
          <template #default="{ row }">{{ formatDate(row.publishedAt) }}</template>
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

    <el-dialog v-model="dialog.visible" :title="dialog.mode === 'create' ? 'Tạo blog post' : 'Sửa blog post'" width="860px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="140px">
        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="Category" prop="category">
              <el-select v-model="form.category" style="width: 100%">
                <el-option label="event" value="event" />
                <el-option label="health" value="health" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option label="published" value="published" />
                <el-option label="draft" value="draft" />
                <el-option label="pending" value="pending" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Featured">
              <el-switch v-model="form.featured" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Tiêu đề" prop="title">
          <el-input v-model="form.title" @blur="autoSlug" />
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Slug">
              <el-input v-model="form.slug" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Tác giả">
              <el-input v-model="form.author" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Thumbnail URL">
          <el-input v-model="form.thumbnail" placeholder="https://..." />
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Categories liên kết">
              <el-select v-model="form.category_ids" multiple filterable clearable style="width: 100%">
                <el-option
                  v-for="item in categoryOptions"
                  :key="item.id"
                  :label="`${item.name} (${item.slug})`"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Tags liên kết">
              <el-select v-model="form.tag_ids" multiple filterable clearable style="width: 100%">
                <el-option
                  v-for="item in tagOptions"
                  :key="item.id"
                  :label="`${item.name} (${item.slug})`"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Tag names (comma)">
          <el-input v-model="form.tags_text" placeholder="vd: mer, su-kien, affiliate" />
        </el-form-item>

        <el-form-item label="Excerpt">
          <el-input v-model="form.excerpt" type="textarea" :rows="3" />
        </el-form-item>

        <el-form-item label="Content">
          <el-input v-model="form.content" type="textarea" :rows="8" />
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
import { blogApi, type BlogManagePayload } from '@/api/blogs'
import type { BlogCategory, BlogPost, BlogTag, MerListResult } from '@/types'

const apiWarning = ref('')
const loading = ref(false)
const saving = ref(false)
const rows = ref<BlogPost[]>([])
const categoryOptions = ref<BlogCategory[]>([])
const tagOptions = ref<BlogTag[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  category: '',
  status: '',
})

const dialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  editingId: 0,
})

const formRef = ref()
const form = reactive({
  category: 'event' as 'event' | 'health',
  title: '',
  slug: '',
  author: '',
  excerpt: '',
  content: '',
  thumbnail: '',
  featured: false,
  status: 'published' as 'published' | 'draft' | 'pending',
  category_ids: [] as number[],
  tag_ids: [] as number[],
  tags_text: '',
})

const rules = {
  category: [{ required: true, message: 'Category là bắt buộc', trigger: 'change' }],
  title: [{ required: true, message: 'Tiêu đề là bắt buộc', trigger: 'blur' }],
}

const publishedCount = computed(() => rows.value.filter((item) => item.status === 'published').length)
const draftPendingCount = computed(() => rows.value.filter((item) => item.status === 'draft' || item.status === 'pending').length)
const featuredCount = computed(() => rows.value.filter((item) => Boolean(item.featured)).length)

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const joinNames = (items?: Array<{ name?: string }>) => {
  if (!Array.isArray(items)) {
    return ''
  }

  return items
    .map((item) => String(item.name || '').trim())
    .filter(Boolean)
    .join(', ')
}

const resolveNumericId = (row: BlogPost): number => {
  if (typeof row.numeric_id === 'number' && row.numeric_id > 0) {
    return row.numeric_id
  }

  if (typeof row.id === 'number') {
    return row.id
  }

  const numeric = Number(String(row.id).replace(/[^0-9]/g, ''))
  return Number.isFinite(numeric) ? numeric : 0
}

const fetchRows = async () => {
  loading.value = true

  try {
    apiWarning.value = ''

    const result: MerListResult<BlogPost> = await blogApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      category: query.category || undefined,
      status: query.status || undefined,
    })

    rows.value = result.items
    pagination.page = result.page
    pagination.per_page = result.per_page
    pagination.total = result.total
    pagination.last_page = result.last_page
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Không thể tải blogs. Kiểm tra quyền token MER admin.'
    apiWarning.value = String(message)
    rows.value = []
  } finally {
    loading.value = false
  }
}

const loadTaxonomyOptions = async () => {
  try {
    const [categories, tags] = await Promise.all([
      blogApi.getCategories({ page: 1, per_page: 200 }),
      blogApi.getTags({ page: 1, per_page: 300 }),
    ])

    categoryOptions.value = categories.items
    tagOptions.value = tags.items
  } catch {
    categoryOptions.value = []
    tagOptions.value = []
  }
}

const reload = async () => {
  await Promise.all([fetchRows(), loadTaxonomyOptions()])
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
  if (form.slug.trim() !== '' || form.title.trim() === '') {
    return
  }

  form.slug = form.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

const resetForm = () => {
  Object.assign(form, {
    category: 'event',
    title: '',
    slug: '',
    author: '',
    excerpt: '',
    content: '',
    thumbnail: '',
    featured: false,
    status: 'published',
    category_ids: [] as number[],
    tag_ids: [] as number[],
    tags_text: '',
  })
}

const openCreate = () => {
  dialog.mode = 'create'
  dialog.editingId = 0
  resetForm()
  dialog.visible = true
}

const openEdit = (row: BlogPost) => {
  dialog.mode = 'edit'
  dialog.editingId = resolveNumericId(row)

  Object.assign(form, {
    category: row.category === 'health' ? 'health' : 'event',
    title: row.title || '',
    slug: row.slug || '',
    author: row.author || '',
    excerpt: row.excerpt || '',
    content: row.content || '',
    thumbnail: row.thumbnail || '',
    featured: Boolean(row.featured),
    status: (row.status as 'published' | 'draft' | 'pending') || 'published',
    category_ids: Array.isArray(row.categories)
      ? row.categories.map((item) => Number(item.id)).filter((id) => Number.isFinite(id) && id > 0)
      : [],
    tag_ids: Array.isArray(row.tags)
      ? row.tags.map((item) => Number(item.id)).filter((id) => Number.isFinite(id) && id > 0)
      : [],
    tags_text: Array.isArray(row.tags)
      ? row.tags
          .map((item) => String(item.name || '').trim())
          .filter(Boolean)
          .join(', ')
      : '',
  })

  dialog.visible = true
}

const buildPayload = (): BlogManagePayload => {
  const tags = form.tags_text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  return {
    category: form.category,
    title: form.title,
    slug: form.slug || undefined,
    author: form.author || undefined,
    excerpt: form.excerpt || undefined,
    content: form.content || undefined,
    thumbnail: form.thumbnail || undefined,
    featured: form.featured,
    status: form.status,
    tags: tags.length ? tags : undefined,
    category_ids: form.category_ids.length ? form.category_ids : undefined,
    tag_ids: form.tag_ids.length ? form.tag_ids : undefined,
  }
}

const submit = async () => {
  await formRef.value?.validate()
  saving.value = true

  try {
    if (dialog.mode === 'create') {
      await blogApi.create(buildPayload())
      ElMessage.success('Tạo blog post thành công')
    } else {
      if (!dialog.editingId) {
        throw new Error('Không xác định được ID bài viết để cập nhật.')
      }

      await blogApi.update(dialog.editingId, buildPayload())
      ElMessage.success('Cập nhật blog post thành công')
    }

    dialog.visible = false
    await fetchRows()
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lưu blog thất bại.'
    ElMessage.error(String(message))
  } finally {
    saving.value = false
  }
}

const remove = async (row: BlogPost) => {
  const id = resolveNumericId(row)

  if (!id) {
    ElMessage.error('Không thể xóa vì không xác định được ID bài viết.')
    return
  }

  await ElMessageBox.confirm(`Xóa bài viết ${row.title}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  try {
    await blogApi.delete(id)
    ElMessage.success('Đã xóa blog post')

    if (rows.value.length === 1 && pagination.page > 1) {
      pagination.page -= 1
    }

    await fetchRows()
  } catch {
    ElMessage.error('Không thể xóa blog post.')
  }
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
