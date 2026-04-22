<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Blogs MER</h1>
          <p class="mer-hero__subtitle">
            Quản trị nội dung blog với khả năng lọc, tạo mới và cập nhật trực tiếp từ MER admin API.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">Tạo bài viết</el-button>
        </div>
      </div>
    </section>

    <el-alert
      v-if="apiWarning"
      type="warning"
      :closable="false"
      :title="apiWarning"
    />

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            :prefix-icon="Search"
            style="width: 300px"
            placeholder="Tìm theo tiêu đề, slug"
            clearable
            @input="debouncedSearch"
          />
          <el-select v-model="query.category" style="width: 170px" clearable placeholder="Category" @change="reload">
            <el-option label="event" value="event" />
            <el-option label="health" value="health" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="100" />
        <el-table-column label="Tiêu đề" min-width="260">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.title }}</strong>
              <small>{{ row.slug }}</small>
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
        <el-table-column prop="views" label="Views" width="120" align="right" />
        <el-table-column label="Thao tác" width="160" fixed="right">
          <template #default="{ row }">
            <el-space>
              <el-button link type="primary" @click="openEdit(row)">Sửa</el-button>
              <el-button link type="danger" @click="remove(row)">Xóa</el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog.visible" :title="dialog.mode === 'create' ? 'Tạo blog post' : 'Sửa blog post'" width="820px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="140px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Category" prop="category">
              <el-select v-model="form.category" style="width: 100%">
                <el-option label="event" value="event" />
                <el-option label="health" value="health" />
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

        <el-form-item label="Tiêu đề" prop="title">
          <el-input v-model="form.title" />
        </el-form-item>

        <el-form-item label="Slug">
          <el-input v-model="form.slug" />
        </el-form-item>

        <el-form-item label="Thumbnail URL">
          <el-input v-model="form.thumbnail" />
        </el-form-item>

        <el-form-item label="Excerpt">
          <el-input v-model="form.excerpt" type="textarea" :rows="3" />
        </el-form-item>

        <el-form-item label="Content">
          <el-input v-model="form.content" type="textarea" :rows="8" />
        </el-form-item>

        <el-form-item label="Featured">
          <el-switch v-model="form.featured" />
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
import { onMounted, reactive, ref } from 'vue'
import { Search, Refresh, Plus } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import { ElMessage, ElMessageBox } from 'element-plus'
import { blogApi, type BlogManagePayload } from '@/api/blogs'
import type { BlogPost } from '@/types'

const apiWarning = ref('')
const loading = ref(false)
const saving = ref(false)
const rows = ref<BlogPost[]>([])

const query = reactive({
  search: '',
  category: '',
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
  excerpt: '',
  content: '',
  thumbnail: '',
  featured: false,
  status: 'published' as 'published' | 'draft' | 'pending',
})

const rules = {
  category: [{ required: true, message: 'Category là bắt buộc', trigger: 'change' }],
  title: [{ required: true, message: 'Tiêu đề là bắt buộc', trigger: 'blur' }],
}

const resolveNumericId = (id: number | string): number => {
  if (typeof id === 'number') {
    return id
  }

  const numeric = Number(String(id).replace(/[^0-9]/g, ''))
  return Number.isFinite(numeric) ? numeric : 0
}

const reload = async () => {
  loading.value = true

  try {
    apiWarning.value = ''
    const list = await blogApi.getAll({
      page: 1,
      per_page: 100,
      search: query.search,
      category: query.category,
    })

    rows.value = list.items
  } catch (error: any) {
    apiWarning.value = String(error?.response?.data?.message || 'Không thể tải blogs. Kiểm tra quyền token MER admin.')
    rows.value = []
  } finally {
    loading.value = false
  }
}

const debouncedSearch = debounce(() => {
  reload()
}, 450)

const resetForm = () => {
  Object.assign(form, {
    category: 'event',
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    thumbnail: '',
    featured: false,
    status: 'published',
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
  dialog.editingId = resolveNumericId(row.id)

  Object.assign(form, {
    category: query.category === 'health' ? 'health' : 'event',
    title: row.title || '',
    slug: row.slug || '',
    excerpt: row.excerpt || '',
    content: '',
    thumbnail: '',
    featured: Boolean(row.featured),
    status: (row.status as 'published' | 'draft' | 'pending') || 'published',
  })

  dialog.visible = true
}

const buildPayload = (): BlogManagePayload => ({
  category: form.category,
  title: form.title,
  slug: form.slug || undefined,
  excerpt: form.excerpt || undefined,
  content: form.content || undefined,
  thumbnail: form.thumbnail || undefined,
  featured: form.featured,
  status: form.status,
})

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
    await reload()
  } catch (error: any) {
    const message = String(error?.response?.data?.message || error?.message || 'Lưu blog thất bại.')
    ElMessage.error(message)
  } finally {
    saving.value = false
  }
}

const remove = async (row: BlogPost) => {
  const id = resolveNumericId(row.id)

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
    await reload()
  } catch (error: any) {
    const message = String(error?.response?.data?.message || 'Không thể xóa blog post.')
    ElMessage.error(message)
  }
}

onMounted(() => {
  reload()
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
