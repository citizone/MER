<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Trung Tâm Báo Cáo MER</h1>
          <p class="mer-hero__subtitle">
            Theo dõi tình trạng kinh doanh theo thời gian thực, phân tích nhanh theo trạng thái đơn hàng và hiệu quả thanh toán.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" :loading="loading" @click="reloadAll">Làm mới</el-button>
          <el-button type="primary" @click="exportOrdersCsv">Export đơn hàng</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Doanh thu</div>
        <div class="mer-kpi__value">{{ formatCurrency(stats.total_revenue) }}</div>
        <small class="mer-kpi__hint">Biến động: {{ formatTrend(stats.revenue_change) }}</small>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đơn hàng</div>
        <div class="mer-kpi__value">{{ stats.total_orders.toLocaleString('vi-VN') }}</div>
        <small class="mer-kpi__hint">Hoàn tất: {{ completionRateLabel }}</small>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Khách hàng</div>
        <div class="mer-kpi__value">{{ stats.total_customers.toLocaleString('vi-VN') }}</div>
        <small class="mer-kpi__hint">Biến động: {{ formatTrend(stats.customers_change) }}</small>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Giá trị đơn TB</div>
        <div class="mer-kpi__value">{{ formatCurrency(averageOrderValue) }}</div>
        <small class="mer-kpi__hint">Thanh toán thành công: {{ paymentSuccessRateLabel }}</small>
      </article>
    </section>

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-select v-model="filters.period" style="width: 160px" @change="reloadAll">
            <el-option label="7 ngày" value="week" />
            <el-option label="30 ngày" value="month" />
            <el-option label="12 tháng" value="year" />
          </el-select>

          <el-select
            v-model="filters.orderStatus"
            clearable
            style="width: 190px"
            placeholder="Lọc trạng thái đơn"
          >
            <el-option v-for="status in orderStatusOptions" :key="status" :label="status" :value="status" />
          </el-select>

          <el-select
            v-model="filters.paymentStatus"
            clearable
            style="width: 210px"
            placeholder="Lọc trạng thái thanh toán"
          >
            <el-option v-for="status in paymentStatusOptions" :key="status" :label="status" :value="status" />
          </el-select>

          <el-input
            v-model="filters.search"
            :prefix-icon="Search"
            clearable
            style="width: 280px"
            placeholder="Tìm theo mã đơn, khách hàng"
            @input="debouncedApplyFilters"
          />
        </div>

        <div class="mer-toolbar__right">
          <el-button :icon="Download" @click="exportTransactionsCsv">Export giao dịch</el-button>
        </div>
      </div>
    </el-card>

    <el-row :gutter="14">
      <el-col :lg="16" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header>
            <div class="mer-toolbar">
              <strong>Đơn hàng theo bộ lọc</strong>
              <span class="kpi-inline">{{ filteredOrders.length.toLocaleString('vi-VN') }} kết quả</span>
            </div>
          </template>

          <el-table :data="pagedOrders" stripe border @sort-change="handleOrderSort">
            <el-table-column prop="id" label="ID" width="80" sortable />
            <el-table-column prop="order_code" label="Mã đơn" min-width="150" sortable />
            <el-table-column label="Khách hàng" min-width="220" sortable="custom" prop="customer_name">
              <template #default="{ row }">
                <div class="cell-main">
                  <strong>{{ row.customer_name || '-' }}</strong>
                  <small>{{ row.customer_email || row.customer?.email || '-' }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="Tổng tiền" width="170" align="right" sortable="custom" prop="total">
              <template #default="{ row }">{{ formatCurrency(row.total || 0) }}</template>
            </el-table-column>
            <el-table-column label="Trạng thái" width="150" prop="status" sortable>
              <template #default="{ row }">
                <span class="mer-status-pill" :class="statusClass(row.status)">{{ row.status || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="Thanh toán" width="150" prop="payment_status" sortable>
              <template #default="{ row }">
                <span class="mer-status-pill" :class="paymentClass(row.payment_status)">
                  {{ row.payment_status || 'unpaid' }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="Ngày tạo" width="170" prop="created_at" sortable>
              <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
            </el-table-column>
            <el-table-column label="Thao tác" width="110" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openOrderDetail(row)">Xem</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="table-pagination">
            <el-pagination
              v-model:current-page="orderPagination.page"
              v-model:page-size="orderPagination.perPage"
              :page-sizes="[10, 20, 50, 100]"
              :total="filteredOrders.length"
              layout="total, sizes, prev, pager, next, jumper"
            />
          </div>
        </el-card>
      </el-col>

      <el-col :lg="8" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Phân bổ trạng thái đơn</strong></template>
          <div class="status-list">
            <div v-for="item in orderStatusStats" :key="item.status" class="status-item">
              <span>{{ item.status }}</span>
              <strong>{{ item.count.toLocaleString('vi-VN') }}</strong>
            </div>
          </div>
        </el-card>

        <el-card class="mer-panel top-product-card" shadow="never">
          <template #header>
            <div class="mer-toolbar">
              <strong>Top sản phẩm</strong>
              <span class="kpi-inline">{{ filteredTopProducts.length.toLocaleString('vi-VN') }}</span>
            </div>
          </template>

          <el-input
            v-model="topProductSearch"
            :prefix-icon="Search"
            clearable
            placeholder="Tìm sản phẩm"
            @input="debouncedTopProductSearch"
          />

          <el-table :data="pagedTopProducts" stripe border @sort-change="handleTopProductSort">
            <el-table-column label="Sản phẩm" prop="name" min-width="170" sortable="custom" />
            <el-table-column label="Lượt bán" prop="sales" width="100" align="right" sortable="custom" />
            <el-table-column label="Doanh thu" prop="revenue" width="140" align="right" sortable="custom">
              <template #default="{ row }">{{ formatCurrency(Number(row.revenue || 0)) }}</template>
            </el-table-column>
          </el-table>

          <div class="table-pagination compact">
            <el-pagination
              v-model:current-page="productPagination.page"
              v-model:page-size="productPagination.perPage"
              :page-sizes="[5, 10, 20]"
              :total="filteredTopProducts.length"
              layout="total, sizes, prev, pager, next"
            />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card class="mer-panel" shadow="never">
      <template #header>
        <div class="mer-toolbar">
          <strong>Giao dịch thanh toán</strong>
          <span class="kpi-inline">{{ filteredTransactions.length.toLocaleString('vi-VN') }} giao dịch</span>
        </div>
      </template>

      <el-table :data="pagedTransactions" stripe border @sort-change="handleTransactionSort">
        <el-table-column prop="id" label="ID" width="80" sortable />
        <el-table-column prop="order_code" label="Order" min-width="150" sortable />
        <el-table-column label="Phương thức" min-width="180" prop="payment_method.name" sortable="custom">
          <template #default="{ row }">{{ row.payment_method?.name || '-' }}</template>
        </el-table-column>
        <el-table-column label="Số tiền" prop="amount" width="170" align="right" sortable="custom">
          <template #default="{ row }">{{ formatCurrency(Number(row.amount || 0)) }}</template>
        </el-table-column>
        <el-table-column label="Status" prop="status" width="150" sortable>
          <template #default="{ row }">
            <span class="mer-status-pill" :class="paymentClass(row.status)">{{ row.status }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Ngày tạo" prop="created_at" width="170" sortable>
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          v-model:current-page="transactionPagination.page"
          v-model:page-size="transactionPagination.perPage"
          :page-sizes="[10, 20, 50, 100]"
          :total="filteredTransactions.length"
          layout="total, sizes, prev, pager, next, jumper"
        />
      </div>
    </el-card>

    <el-drawer v-model="orderDetail.visible" title="Chi tiết đơn hàng" size="620px" destroy-on-close>
      <div v-if="orderDetail.row" class="detail-wrap">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="Mã đơn">{{ orderDetail.row.order_code }}</el-descriptions-item>
          <el-descriptions-item label="Khách hàng">{{ orderDetail.row.customer_name || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Email">{{ orderDetail.row.customer_email || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Số điện thoại">{{ orderDetail.row.customer_phone || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Trạng thái đơn">{{ orderDetail.row.status || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Trạng thái thanh toán">{{ orderDetail.row.payment_status || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Tổng tiền">{{ formatCurrency(orderDetail.row.total || 0) }}</el-descriptions-item>
          <el-descriptions-item label="Ngày tạo">{{ formatDate(orderDetail.row.created_at) }}</el-descriptions-item>
          <el-descriptions-item label="Ghi chú">{{ orderDetail.row.note || '-' }}</el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { debounce } from 'lodash-es'
import { Download, Refresh, Search } from '@element-plus/icons-vue'
import { dashboardApi, type TopProduct } from '@/api/dashboard'
import { orderApi } from '@/api/orders'
import { paymentApi } from '@/api/payments'
import type { DashboardStats, Order, PaymentTransaction } from '@/types'

type SortOrder = 'ascending' | 'descending' | null

interface SortState {
  prop: string
  order: SortOrder
}

const loading = ref(false)

const stats = ref<DashboardStats>({
  total_revenue: 0,
  total_orders: 0,
  total_customers: 0,
  total_products: 0,
  revenue_change: 0,
  orders_change: 0,
  customers_change: 0,
  products_change: 0,
})

const filters = reactive({
  period: 'month' as 'week' | 'month' | 'year',
  orderStatus: '',
  paymentStatus: '',
  search: '',
})

const topProductSearch = ref('')

const orderRows = ref<Order[]>([])
const transactionRows = ref<PaymentTransaction[]>([])
const topProductRows = ref<TopProduct[]>([])

const orderSort = reactive<SortState>({ prop: 'created_at', order: 'descending' })
const transactionSort = reactive<SortState>({ prop: 'created_at', order: 'descending' })
const topProductSort = reactive<SortState>({ prop: 'revenue', order: 'descending' })

const orderPagination = reactive({ page: 1, perPage: 20 })
const transactionPagination = reactive({ page: 1, perPage: 20 })
const productPagination = reactive({ page: 1, perPage: 10 })

const orderDetail = reactive({
  visible: false,
  row: null as Order | null,
})

const orderStatusOptions = computed(() => {
  const statuses = new Set<string>()
  orderRows.value.forEach((row) => {
    if (row.status) {
      statuses.add(String(row.status))
    }
  })
  return Array.from(statuses)
})

const paymentStatusOptions = computed(() => {
  const statuses = new Set<string>()
  orderRows.value.forEach((row) => {
    if (row.payment_status) {
      statuses.add(String(row.payment_status))
    }
  })
  transactionRows.value.forEach((row) => {
    if (row.status) {
      statuses.add(String(row.status))
    }
  })
  return Array.from(statuses)
})

const normalizeKeyword = (value: unknown) => String(value || '').toLowerCase().trim()

const filteredOrders = computed(() => {
  const keyword = normalizeKeyword(filters.search)

  return orderRows.value.filter((row) => {
    if (filters.orderStatus && row.status !== filters.orderStatus) {
      return false
    }

    if (filters.paymentStatus && String(row.payment_status || '') !== filters.paymentStatus) {
      return false
    }

    if (keyword === '') {
      return true
    }

    return [row.order_code, row.customer_name, row.customer_email, row.customer_phone].some((value) =>
      normalizeKeyword(value).includes(keyword)
    )
  })
})

const filteredTransactions = computed(() => {
  const keyword = normalizeKeyword(filters.search)

  return transactionRows.value.filter((row) => {
    if (filters.paymentStatus && row.status !== filters.paymentStatus) {
      return false
    }

    if (keyword === '') {
      return true
    }

    return [row.order_code, row.payment_method?.name, row.status].some((value) =>
      normalizeKeyword(value).includes(keyword)
    )
  })
})

const filteredTopProducts = computed(() => {
  const keyword = normalizeKeyword(topProductSearch.value)

  if (keyword === '') {
    return topProductRows.value
  }

  return topProductRows.value.filter((row) => normalizeKeyword(row.name).includes(keyword))
})

const toComparableValue = (value: unknown) => {
  if (value === null || value === undefined) {
    return ''
  }

  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string') {
    const numeric = Number(value)

    if (!Number.isNaN(numeric) && value.trim() !== '') {
      return numeric
    }

    const timestamp = dayjs(value).valueOf()
    if (!Number.isNaN(timestamp) && timestamp > 0) {
      return timestamp
    }

    return value.toLowerCase()
  }

  return String(value).toLowerCase()
}

const getNestedValue = (row: Record<string, any>, prop: string) => {
  if (!prop.includes('.')) {
    return row[prop]
  }

  return prop.split('.').reduce((acc: any, key) => acc?.[key], row)
}

const sortRows = <T extends Record<string, any>>(rows: T[], sort: SortState): T[] => {
  if (!sort.prop || !sort.order) {
    return rows
  }

  const multiplier = sort.order === 'ascending' ? 1 : -1

  return [...rows].sort((left, right) => {
    const a = toComparableValue(getNestedValue(left, sort.prop))
    const b = toComparableValue(getNestedValue(right, sort.prop))

    if (a === b) {
      return 0
    }

    return a > b ? multiplier : -multiplier
  })
}

const sortedOrders = computed(() => sortRows(filteredOrders.value, orderSort))
const sortedTransactions = computed(() => sortRows(filteredTransactions.value, transactionSort))
const sortedTopProducts = computed(() => sortRows(filteredTopProducts.value, topProductSort))

const pagedOrders = computed(() => {
  const start = (orderPagination.page - 1) * orderPagination.perPage
  return sortedOrders.value.slice(start, start + orderPagination.perPage)
})

const pagedTransactions = computed(() => {
  const start = (transactionPagination.page - 1) * transactionPagination.perPage
  return sortedTransactions.value.slice(start, start + transactionPagination.perPage)
})

const pagedTopProducts = computed(() => {
  const start = (productPagination.page - 1) * productPagination.perPage
  return sortedTopProducts.value.slice(start, start + productPagination.perPage)
})

const averageOrderValue = computed(() => {
  if (filteredOrders.value.length === 0) {
    return 0
  }

  const total = filteredOrders.value.reduce((sum, row) => sum + Number(row.total || 0), 0)
  return total / filteredOrders.value.length
})

const completionRate = computed(() => {
  if (filteredOrders.value.length === 0) {
    return 0
  }

  const completed = filteredOrders.value.filter((row) => ['completed'].includes(String(row.status || ''))).length
  return (completed / filteredOrders.value.length) * 100
})

const completionRateLabel = computed(() => `${completionRate.value.toFixed(1)}%`)

const paymentSuccessRate = computed(() => {
  if (filteredTransactions.value.length === 0) {
    return 0
  }

  const success = filteredTransactions.value.filter((row) => ['paid', 'completed'].includes(String(row.status || ''))).length
  return (success / filteredTransactions.value.length) * 100
})

const paymentSuccessRateLabel = computed(() => `${paymentSuccessRate.value.toFixed(1)}%`)

const orderStatusStats = computed(() => {
  const map = new Map<string, number>()

  filteredOrders.value.forEach((row) => {
    const key = String(row.status || 'unknown')
    map.set(key, (map.get(key) || 0) + 1)
  })

  return Array.from(map.entries())
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count)
})

const formatCurrency = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)

const formatTrend = (value: number) => {
  const normalized = Number(value || 0)
  const prefix = normalized > 0 ? '+' : ''
  return `${prefix}${normalized.toFixed(1)}%`
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : '-'
}

const statusClass = (status?: string | null) => {
  if (['completed', 'approved', 'resolved'].includes(String(status || ''))) {
    return 'is-success'
  }

  if (['pending', 'processing', 'shipping', 'reviewing'].includes(String(status || ''))) {
    return 'is-warning'
  }

  if (['rejected', 'canceled', 'cancelled'].includes(String(status || ''))) {
    return 'is-danger'
  }

  return 'is-info'
}

const paymentClass = (status?: string | null) => {
  if (['paid', 'completed', 'success'].includes(String(status || ''))) {
    return 'is-success'
  }

  if (['pending', 'processing'].includes(String(status || ''))) {
    return 'is-warning'
  }

  if (['failed', 'cancelled', 'canceled', 'error'].includes(String(status || ''))) {
    return 'is-danger'
  }

  return 'is-info'
}

const handleOrderSort = ({ prop, order }: { prop: string; order: SortOrder }) => {
  orderSort.prop = prop || ''
  orderSort.order = order
}

const handleTransactionSort = ({ prop, order }: { prop: string; order: SortOrder }) => {
  transactionSort.prop = prop || ''
  transactionSort.order = order
}

const handleTopProductSort = ({ prop, order }: { prop: string; order: SortOrder }) => {
  topProductSort.prop = prop || ''
  topProductSort.order = order
}

const openOrderDetail = (row: Order) => {
  orderDetail.row = row
  orderDetail.visible = true
}

const downloadCsv = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
  const csvContent = [headers, ...rows]
    .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const exportOrdersCsv = () => {
  downloadCsv(
    `mer-orders-report-${dayjs().format('YYYYMMDD-HHmmss')}.csv`,
    ['ID', 'Order Code', 'Customer', 'Total', 'Status', 'Payment Status', 'Created At'],
    sortedOrders.value.map((row) => [
      row.id,
      row.order_code,
      row.customer_name || '-',
      Number(row.total || 0),
      row.status || '-',
      row.payment_status || '-',
      formatDate(row.created_at),
    ])
  )
}

const exportTransactionsCsv = () => {
  downloadCsv(
    `mer-transactions-report-${dayjs().format('YYYYMMDD-HHmmss')}.csv`,
    ['ID', 'Order Code', 'Method', 'Amount', 'Status', 'Created At'],
    sortedTransactions.value.map((row) => [
      row.id,
      row.order_code,
      row.payment_method?.name || '-',
      Number(row.amount || 0),
      row.status || '-',
      formatDate(row.created_at),
    ])
  )
}

const fetchData = async () => {
  loading.value = true

  try {
    const [statsData, topData, ordersData, transactionsData] = await Promise.all([
      dashboardApi.getStats(),
      dashboardApi.getTopProducts(120),
      orderApi.getAll({
        page: 1,
        per_page: 200,
      }),
      paymentApi.getTransactions({
        page: 1,
        per_page: 300,
      }),
    ])

    stats.value = statsData
    topProductRows.value = topData
    orderRows.value = ordersData.items
    transactionRows.value = transactionsData.items
  } finally {
    loading.value = false
  }
}

const reloadAll = async () => {
  await dashboardApi.getRevenueChart(filters.period)
  await fetchData()
}

const debouncedApplyFilters = debounce(() => {
  orderPagination.page = 1
  transactionPagination.page = 1
}, 320)

const debouncedTopProductSearch = debounce(() => {
  productPagination.page = 1
}, 320)

watch(
  () => [filters.search, filters.orderStatus, filters.paymentStatus],
  () => {
    orderPagination.page = 1
    transactionPagination.page = 1
  }
)

watch(
  () => filteredOrders.value.length,
  () => {
    const maxPage = Math.max(1, Math.ceil(filteredOrders.value.length / orderPagination.perPage))
    if (orderPagination.page > maxPage) {
      orderPagination.page = maxPage
    }
  }
)

watch(
  () => filteredTransactions.value.length,
  () => {
    const maxPage = Math.max(1, Math.ceil(filteredTransactions.value.length / transactionPagination.perPage))
    if (transactionPagination.page > maxPage) {
      transactionPagination.page = maxPage
    }
  }
)

watch(
  () => filteredTopProducts.value.length,
  () => {
    const maxPage = Math.max(1, Math.ceil(filteredTopProducts.value.length / productPagination.perPage))
    if (productPagination.page > maxPage) {
      productPagination.page = maxPage
    }
  }
)

onMounted(() => {
  reloadAll()
})
</script>

<style scoped>
.kpi-inline {
  color: var(--mer-text-soft);
  font-size: 0.82rem;
}

.status-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1px solid var(--mer-border);
  border-radius: 10px;
  padding: 8px 10px;
  background: var(--mer-surface-muted);
}

.top-product-card {
  margin-top: 12px;
}

.table-pagination {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}

.table-pagination.compact {
  justify-content: flex-start;
}

.cell-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-main small {
  color: var(--mer-text-muted);
}

.detail-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (max-width: 992px) {
  .top-product-card {
    margin-top: 0;
  }
}
</style>
