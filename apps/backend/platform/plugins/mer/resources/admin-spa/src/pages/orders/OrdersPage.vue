<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Đơn hàng MER</h1>
          <p class="mer-hero__subtitle">
            Theo dõi vòng đời đơn hàng: pending, confirmed, processing, shipping, completed, canceled; hỗ trợ lọc và cập nhật trạng thái nhanh.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng đơn</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Chờ xử lý</div>
        <div class="mer-kpi__value">{{ pendingCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Hoàn thành</div>
        <div class="mer-kpi__value">{{ completedCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đã hủy</div>
        <div class="mer-kpi__value">{{ canceledCount.toLocaleString('vi-VN') }}</div>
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
            placeholder="Tìm theo mã đơn, khách hàng, điện thoại"
            @input="debouncedSearch"
          />

          <el-select v-model="query.status" placeholder="Trạng thái đơn" clearable style="width: 180px" @change="reload">
            <el-option v-for="status in orderStatuses" :key="status" :label="status" :value="status" />
          </el-select>

          <el-select
            v-model="query.payment_status"
            placeholder="Trạng thái thanh toán"
            clearable
            style="width: 190px"
            @change="reload"
          >
            <el-option label="unpaid" value="unpaid" />
            <el-option label="paid" value="paid" />
            <el-option label="refunded" value="refunded" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="order_code" label="Mã đơn" width="145" />
        <el-table-column label="Khách hàng" min-width="200">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.customer?.name || row.customer_name || '-' }}</strong>
              <small>{{ row.customer?.phone || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Tổng tiền" width="170" align="right">
          <template #default="{ row }">{{ formatCurrency(row.total) }}</template>
        </el-table-column>
        <el-table-column label="Thanh toán" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="paymentClass(row.payment_status || 'unpaid')">
              {{ row.payment_status || 'unpaid' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Trạng thái" width="180">
          <template #default="{ row }">
            <el-select
              :model-value="row.status"
              size="small"
              @change="(status) => updateStatus(row, String(status))"
            >
              <el-option v-for="status in orderStatuses" :key="status" :label="status" :value="status" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="Ngày tạo" width="170">
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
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
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { orderApi } from '@/api/orders'
import type { MerListResult, Order } from '@/types'

const orderStatuses = ['pending', 'confirmed', 'processing', 'shipping', 'completed', 'canceled']

const loading = ref(false)
const rows = ref<Order[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: '',
  payment_status: '',
})

const pendingCount = computed(() => rows.value.filter((row) => row.status === 'pending').length)
const completedCount = computed(() => rows.value.filter((row) => row.status === 'completed').length)
const canceledCount = computed(() => rows.value.filter((row) => ['canceled', 'cancelled'].includes(row.status)).length)

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const paymentClass = (status: string) => {
  if (status === 'paid') {
    return 'is-success'
  }

  if (status === 'refunded') {
    return 'is-danger'
  }

  return 'is-warning'
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Order> = await orderApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status,
      payment_status: query.payment_status,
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

const updateStatus = async (row: Order, status: string) => {
  if (status === row.status) {
    return
  }

  await orderApi.updateStatus(row.id, status)
  ElMessage.success(`Đã cập nhật đơn ${row.order_code} -> ${status}`)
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
