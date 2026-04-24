<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Sản phẩm MER</h1>
          <p class="mer-hero__subtitle">
            CRUD sản phẩm qua REST API `products`, có lọc trạng thái, danh mục, tìm kiếm SKU/tên và quản trị tồn kho.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button type="primary" :icon="Plus" @click="openCreate">Thêm sản phẩm</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng sản phẩm</div>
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
        <div class="mer-kpi__label">Tồn kho thấp (&lt;10)</div>
        <div class="mer-kpi__value">{{ lowStockCount.toLocaleString('vi-VN') }}</div>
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
            placeholder="Tìm theo tên, slug, SKU"
            @input="debouncedSearch"
          />

          <el-select v-model="query.status" placeholder="Trạng thái" clearable style="width: 150px" @change="reload">
            <el-option label="Published" value="published" />
            <el-option label="Draft" value="draft" />
            <el-option label="Pending" value="pending" />
          </el-select>

          <el-select
            v-model="query.category_id"
            placeholder="Danh mục"
            clearable
            style="width: 220px"
            @change="reload"
          >
            <el-option v-for="item in categoryOptions" :key="item.id" :value="item.id" :label="item.name" />
          </el-select>
        </div>

        <div class="mer-toolbar__right">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column label="Sản phẩm" min-width="220">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.name }}</strong>
              <small>SKU: {{ row.sku || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Giá" width="170" align="right">
          <template #default="{ row }">
            {{ formatCurrency(resolveFinalPrice(row)) }}
          </template>
        </el-table-column>
        <el-table-column label="Tồn kho" width="110" align="center">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="stockClass(resolveQuantity(row))">
              {{ resolveQuantity(row) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Danh mục" min-width="160">
          <template #default="{ row }">{{ row.category?.name || '-' }}</template>
        </el-table-column>
        <el-table-column label="Trạng thái" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="statusClass(row.status)">{{ row.status }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Ngày tạo" width="170">
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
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

    <el-dialog v-model="dialog.visible" :title="dialog.mode === 'create' ? 'Thêm sản phẩm' : 'Sửa sản phẩm'" width="760px">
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
            <el-form-item label="SKU">
              <el-input v-model="form.sku" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Danh mục">
              <el-select v-model="form.category_id" style="width: 100%" clearable>
                <el-option v-for="item in categoryOptions" :key="item.id" :value="item.id" :label="item.name" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="Giá" prop="price">
              <el-input-number v-model="form.price" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Giá sale">
              <el-input-number v-model="form.sale_price" :min="0" style="width: 100%" />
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
            <el-form-item label="Trạng thái">
              <el-select v-model="form.status" style="width: 100%">
                <el-option label="Published" value="published" />
                <el-option label="Draft" value="draft" />
                <el-option label="Pending" value="pending" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Nổi bật">
              <el-switch v-model="form.is_featured" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Mô tả">
          <el-input v-model="form.description" type="textarea" :rows="3" />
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
import { productApi } from '@/api/products'
import { categoryApi } from '@/api/categories'
import type { Category, MerListResult, Product } from '@/types'

const loading = ref(false)
const saving = ref(false)
const rows = ref<Product[]>([])
const categoryOptions = ref<Category[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: '',
  category_id: undefined as number | undefined,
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
  sku: '',
  price: 0,
  sale_price: 0,
  quantity: 0,
  category_id: undefined as number | undefined,
  status: 'published' as 'published' | 'draft' | 'pending',
  is_featured: false,
})

const rules = {
  name: [{ required: true, message: 'Tên sản phẩm là bắt buộc', trigger: 'blur' }],
  slug: [{ required: true, message: 'Slug là bắt buộc', trigger: 'blur' }],
  price: [{ required: true, message: 'Giá là bắt buộc', trigger: 'blur' }],
}

const toOptionalPositiveInt = (value: unknown): number | undefined => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return undefined
  }

  return parsed
}

const upsertCategoryOption = (raw: Partial<Category> & { id?: unknown }): boolean => {
  const normalizedId = toOptionalPositiveInt(raw.id)
  if (!normalizedId) {
    return false
  }

  const normalized: Category = {
    ...(raw as Category),
    id: normalizedId,
    name: String(raw.name || `#${normalizedId}`),
    slug: String(raw.slug || `category-${normalizedId}`),
    status: (raw.status as Category['status']) || 'active',
  }

  const existingIndex = categoryOptions.value.findIndex((item) => item.id === normalizedId)
  if (existingIndex >= 0) {
    categoryOptions.value[existingIndex] = {
      ...categoryOptions.value[existingIndex],
      ...normalized,
      id: normalizedId,
    }
    return true
  }

  categoryOptions.value.push(normalized)
  return true
}

const ensureCategoryOption = async (categoryId: unknown, category?: Product['category'] | null) => {
  const normalizedId = toOptionalPositiveInt(categoryId)
  if (!normalizedId) {
    return
  }

  const exists = categoryOptions.value.some((item) => item.id === normalizedId)
  if (exists) {
    return
  }

  if (category && upsertCategoryOption({ id: category.id, name: category.name, slug: category.slug, status: 'active' })) {
    return
  }

  try {
    const detail = await categoryApi.getById(normalizedId)
    upsertCategoryOption(detail)
  } catch {
    upsertCategoryOption({ id: normalizedId, name: `#${normalizedId}`, slug: `category-${normalizedId}`, status: 'active' })
  }
}

const resolveQuantity = (row: Product) => {
  const stockValue =
    row.quantity ??
    (typeof row.stock === 'number'
      ? row.stock
      : (row.stock as { quantity?: number } | undefined)?.quantity)

  const parsed = Number(stockValue ?? 0)

  return Number.isFinite(parsed) ? parsed : 0
}

const resolveFinalPrice = (row: Product) => {
  if (typeof row.price === 'number') {
    return row.price
  }

  return row.price.final ?? row.price.original ?? 0
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY')
}

const statusClass = (status: string) => {
  if (status === 'published') {
    return 'is-success'
  }

  if (status === 'draft') {
    return 'is-warning'
  }

  return 'is-info'
}

const stockClass = (quantity: number) => {
  if (quantity <= 0) {
    return 'is-danger'
  }

  if (quantity < 10) {
    return 'is-warning'
  }

  return 'is-success'
}

const publishedCount = computed(() => rows.value.filter((row) => row.status === 'published').length)
const draftCount = computed(() => rows.value.filter((row) => row.status === 'draft').length)
const lowStockCount = computed(() => rows.value.filter((row) => resolveQuantity(row) < 10).length)

const fetchCategories = async () => {
  const list = await categoryApi.getAll({ page: 1, per_page: 200 })
  categoryOptions.value = list.items.reduce<Category[]>((acc, item) => {
      const normalizedId = toOptionalPositiveInt(item.id)
      if (!normalizedId) {
        return acc
      }

      acc.push({
        ...item,
        id: normalizedId,
      })

      return acc
    }, [])
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Product> = await productApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status,
      category_id: query.category_id,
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
    description: '',
    sku: '',
    price: 0,
    sale_price: 0,
    quantity: 0,
    category_id: undefined,
    status: 'published',
    is_featured: false,
  })
}

const openCreate = () => {
  dialog.mode = 'create'
  dialog.editingId = 0
  resetForm()
  dialog.visible = true
}

const openEdit = async (row: Product) => {
  dialog.mode = 'edit'
  dialog.editingId = row.id

  const originalPrice =
    typeof row.price === 'number'
      ? Number(row.price || 0)
      : Number((row.price.original ?? row.price.final) || 0)

  const rawSalePrice =
    typeof row.price === 'number'
      ? Number(row.sale_price ?? 0)
      : Number((row.price.sale ?? 0) || 0)

  const normalizedSalePrice =
    rawSalePrice > 0 && rawSalePrice < originalPrice ? rawSalePrice : 0
  const normalizedCategoryId = toOptionalPositiveInt(row.category_id ?? row.category?.id)

  if (categoryOptions.value.length === 0) {
    await fetchCategories()
  }
  await ensureCategoryOption(normalizedCategoryId, row.category)

  Object.assign(form, {
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    sku: row.sku || '',
    price: originalPrice,
    sale_price: normalizedSalePrice,
    quantity: resolveQuantity(row),
    category_id: normalizedCategoryId,
    status: (['published', 'draft', 'pending'].includes(row.status) ? row.status : 'draft') as
      | 'published'
      | 'draft'
      | 'pending',
    is_featured: Boolean(row.is_featured),
  })

  dialog.visible = true
}

const submit = async () => {
  await formRef.value?.validate()
  saving.value = true

  const payload = {
    ...form,
    price: Number(form.price || 0),
    quantity: Number.isFinite(Number(form.quantity)) ? Number(form.quantity) : 0,
    category_id: form.category_id ?? null,
    sale_price: form.sale_price > 0 ? Number(form.sale_price) : null,
  }

  try {
    if (dialog.mode === 'create') {
      await productApi.create(payload)
      ElMessage.success('Tạo sản phẩm thành công')
    } else {
      await productApi.update(dialog.editingId, payload)
      ElMessage.success('Cập nhật sản phẩm thành công')
    }

    dialog.visible = false
    fetchRows()
  } finally {
    saving.value = false
  }
}

const remove = async (row: Product) => {
  await ElMessageBox.confirm(`Xóa sản phẩm ${row.name}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await productApi.delete(row.id)
  ElMessage.success('Đã xóa sản phẩm')
  fetchRows()
}

onMounted(async () => {
  await fetchCategories()
  await fetchRows()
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
