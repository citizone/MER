<template>
  <div class="products-page">
    <el-page-header @back="$router.back()" title="Quản lý sản phẩm" />

    <SmartTable
      ref="tableRef"
      :data="products"
      :loading="loading"
      :total="pagination.total"
      :current-page="pagination.page"
      :page-size="pagination.per_page"
      @create="handleCreate"
      @edit="handleEdit"
      @delete="handleDelete"
      @bulk-delete="handleBulkDelete"
      @refresh="loadProducts"
      @search="handleSearch"
      @page-change="handlePageChange"
      @size-change="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar-left>
        <el-button type="primary" @click="handleCreate">
          <el-icon><Plus /></el-icon>
          Thêm sản phẩm
        </el-button>
        <el-button v-if="selectedRows.length > 0" type="danger" @click="handleBulkDelete">
          <el-icon><Delete /></el-icon>
          Xóa ({{ selectedRows.length }})
        </el-button>
        <el-button @click="handleExport">
          <el-icon><Download /></el-icon>
          Xuất Excel
        </el-button>
      </template>

      <template #filters>
        <el-dropdown-item command="all">Tất cả</el-dropdown-item>
        <el-dropdown-item command="active">Đang bán</el-dropdown-item>
        <el-dropdown-item command="inactive">Ngừng bán</el-dropdown-item>
        <el-dropdown-item command="out_of_stock">Hết hàng</el-dropdown-item>
      </template>

      <el-table-column prop="id" label="ID" width="80" sortable="custom" />
      
      <el-table-column label="Hình ảnh" width="100">
        <template #default="{ row }">
          <el-image
            :src="row.image_url || '/placeholder.png'"
            :preview-src-list="[row.image_url]"
            fit="cover"
            style="width: 60px; height: 60px; border-radius: 4px"
          />
        </template>
      </el-table-column>

      <el-table-column prop="name" label="Tên sản phẩm" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <div class="product-name">
            <div class="name">{{ row.name }}</div>
            <div class="sku">SKU: {{ row.sku }}</div>
          </div>
        </template>
      </el-table-column>

      <el-table-column prop="price" label="Giá" width="150" sortable="custom">
        <template #default="{ row }">
          <div class="price-info">
            <div v-if="row.sale_price" class="sale-price">{{ formatCurrency(row.sale_price) }}</div>
            <div :class="{ 'original-price': row.sale_price }">{{ formatCurrency(row.price) }}</div>
          </div>
        </template>
      </el-table-column>

      <el-table-column prop="stock" label="Tồn kho" width="120" sortable="custom">
        <template #default="{ row }">
          <el-tag :type="getStockType(row.stock)">
            {{ row.stock }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column prop="status" label="Trạng thái" width="120">
        <template #default="{ row }">
          <el-switch
            v-model="row.status"
            active-value="active"
            inactive-value="inactive"
            @change="handleStatusChange(row)"
          />
        </template>
      </el-table-column>

      <el-table-column prop="created_at" label="Ngày tạo" width="180" sortable="custom">
        <template #default="{ row }">
          {{ formatDate(row.created_at) }}
        </template>
      </el-table-column>

      <template #actions="{ row }">
        <el-button type="primary" link @click="handleEdit(row)">
          <el-icon><Edit /></el-icon>
          Sửa
        </el-button>
        <el-button type="info" link @click="handleView(row)">
          <el-icon><View /></el-icon>
          Xem
        </el-button>
        <el-button type="danger" link @click="handleDelete(row)">
          <el-icon><Delete /></el-icon>
          Xóa
        </el-button>
      </template>
    </SmartTable>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Delete, Download, Edit, View } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import SmartTable from '@/components/SmartTable.vue'
import { productApi, Product, PaginationParams } from '@/api/products'
import dayjs from 'dayjs'

const router = useRouter()
const tableRef = ref()
const loading = ref(false)
const products = ref<Product[]>([])
const selectedRows = ref<Product[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0
})

const filters = reactive<PaginationParams>({
  search: '',
  status: '',
  sort_by: 'id',
  sort_order: 'desc'
})

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND'
  }).format(value)
}

const formatDate = (date: string) => {
  return dayjs(date).format('DD/MM/YYYY HH:mm')
}

const getStockType = (stock: number) => {
  if (stock === 0) return 'danger'
  if (stock < 10) return 'warning'
  return 'success'
}

const loadProducts = async () => {
  loading.value = true
  try {
    const params: PaginationParams = {
      page: pagination.page,
      per_page: pagination.per_page,
      ...filters
    }
    
    const response = await productApi.list(params)
    products.value = response.data
    pagination.total = response.total
    pagination.page = response.current_page
  } catch (error) {
    ElMessage.error('Không thể tải danh sách sản phẩm')
  } finally {
    loading.value = false
  }
}

const handleCreate = () => {
  router.push('/admin/mer/products/create')
}

const handleEdit = (row: Product) => {
  router.push(`/admin/mer/products/${row.id}/edit`)
}

const handleView = (row: Product) => {
  window.open(`/products/${row.slug}`, '_blank')
}

const handleDelete = async (row: Product) => {
  try {
    await productApi.delete(row.id)
    ElMessage.success('Xóa sản phẩm thành công')
    loadProducts()
  } catch (error) {
    ElMessage.error('Không thể xóa sản phẩm')
  }
}

const handleBulkDelete = async (rows: Product[]) => {
  try {
    const ids = rows.map(r => r.id)
    await productApi.bulkDelete(ids)
    ElMessage.success(`Đã xóa ${ids.length} sản phẩm`)
    loadProducts()
  } catch (error) {
    ElMessage.error('Không thể xóa sản phẩm')
  }
}

const handleStatusChange = async (row: Product) => {
  try {
    await productApi.updateStatus(row.id, row.status)
    ElMessage.success('Cập nhật trạng thái thành công')
  } catch (error) {
    ElMessage.error('Không thể cập nhật trạng thái')
    loadProducts()
  }
}

const handleSearch = (query: string) => {
  filters.search = query
  pagination.page = 1
  loadProducts()
}

const handlePageChange = (page: number) => {
  pagination.page = page
  loadProducts()
}

const handleSizeChange = (size: number) => {
  pagination.per_page = size
  pagination.page = 1
  loadProducts()
}

const handleSortChange = ({ prop, order }: any) => {
  filters.sort_by = prop
  filters.sort_order = order === 'ascending' ? 'asc' : 'desc'
  loadProducts()
}

const handleExport = () => {
  ElMessage.info('Xuất Excel sẽ áp dụng theo bộ lọc hiện tại trong lần cập nhật kế tiếp.')
}

onMounted(() => {
  loadProducts()
})
</script>

<style lang="scss" scoped>
.products-page {
  .product-name {
    .name {
      font-weight: 500;
      margin-bottom: 4px;
    }

    .sku {
      font-size: 12px;
      color: #999;
    }
  }

  .price-info {
    .sale-price {
      color: #f5222d;
      font-weight: bold;
      margin-bottom: 4px;
    }

    .original-price {
      text-decoration: line-through;
      color: #999;
      font-size: 12px;
    }
  }
}
</style>
