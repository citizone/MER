<template>
  <div class="reports-page">
    <section class="reports-hero">
      <div>
        <h1>Báo cáo vận hành MER</h1>
        <p>Theo dõi doanh thu, trạng thái đơn hàng và hiệu suất sản phẩm theo thời gian thực để ra quyết định nhanh.</p>
      </div>
      <el-space>
        <el-button :icon="Refresh" :loading="loading" @click="reloadAll">Làm mới</el-button>
        <el-button type="primary" :icon="Download" @click="exportOrdersCsv">Xuất CSV</el-button>
      </el-space>
    </section>

    <section class="reports-kpis">
      <article class="kpi-card">
        <small>Doanh thu tổng</small>
        <strong>{{ formatCurrency(stats.total_revenue) }}</strong>
      </article>
      <article class="kpi-card">
        <small>Tổng đơn hàng</small>
        <strong>{{ stats.total_orders.toLocaleString('vi-VN') }}</strong>
      </article>
      <article class="kpi-card">
        <small>Đơn đang xử lý</small>
        <strong>{{ pendingOrders.toLocaleString('vi-VN') }}</strong>
      </article>
      <article class="kpi-card">
        <small>Giá trị TB/đơn</small>
        <strong>{{ formatCurrency(averageOrderValue) }}</strong>
      </article>
    </section>

    <el-card shadow="never" class="reports-panel">
      <div class="reports-filters">
        <el-select v-model="period" style="width: 180px">
          <el-option label="7 ngày" value="week" />
          <el-option label="30 ngày" value="month" />
          <el-option label="12 tháng" value="year" />
        </el-select>

        <el-select v-model="statusFilter" style="width: 220px">
          <el-option label="Tất cả trạng thái" value="all" />
          <el-option v-for="status in statusOptions" :key="status" :label="status" :value="status" />
        </el-select>

        <el-input v-model="searchKeyword" clearable placeholder="Tìm mã đơn hoặc khách hàng" class="reports-filters__search">
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
      </div>

      <v-chart :option="revenueChartOption" :loading="chartLoading" style="height: 320px" />
    </el-card>

    <el-row :gutter="12">
      <el-col :xs="24" :lg="16">
        <el-card shadow="never" class="reports-panel">
          <template #header>
            <div class="panel-header">
              <strong>Đơn hàng gần đây</strong>
              <span>{{ filteredOrders.length.toLocaleString('vi-VN') }} bản ghi</span>
            </div>
          </template>

          <el-table :data="pagedOrders" stripe border @sort-change="handleOrderSortChange">
            <el-table-column prop="order_number" label="Mã đơn" min-width="150" sortable="custom" />
            <el-table-column prop="customer_name" label="Khách hàng" min-width="180" sortable="custom" />
            <el-table-column prop="status" label="Trạng thái" width="140" sortable="custom">
              <template #default="{ row }">
                <el-tag :type="statusTagType(row.status)">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="total" label="Giá trị" min-width="140" sortable="custom">
              <template #default="{ row }">
                {{ formatCurrency(row.total) }}
              </template>
            </el-table-column>
            <el-table-column prop="created_at" label="Thời gian" min-width="170" sortable="custom">
              <template #default="{ row }">
                {{ formatDateTime(row.created_at) }}
              </template>
            </el-table-column>
            <el-table-column label="Thao tác" width="120" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openOrderDetail(row)">Xem</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="reports-pagination">
            <el-pagination
              v-model:current-page="pagination.page"
              v-model:page-size="pagination.perPage"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              :total="filteredOrders.length"
              background
            />
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card shadow="never" class="reports-panel">
          <template #header>
            <div class="panel-header">
              <strong>Top sản phẩm</strong>
              <span>{{ filteredProducts.length.toLocaleString('vi-VN') }} mục</span>
            </div>
          </template>

          <el-table :data="filteredProducts" stripe border max-height="520">
            <el-table-column label="#" width="58">
              <template #default="{ $index }">
                {{ $index + 1 }}
              </template>
            </el-table-column>
            <el-table-column prop="name" label="Sản phẩm" min-width="180" />
            <el-table-column prop="sales" label="Đã bán" width="100" />
            <el-table-column prop="revenue" label="Doanh thu" min-width="140">
              <template #default="{ row }">
                {{ formatCurrency(row.revenue) }}
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-drawer v-model="orderDetailVisible" title="Chi tiết đơn hàng" size="420px">
      <el-descriptions v-if="selectedOrder" :column="1" border>
        <el-descriptions-item label="Mã đơn">{{ selectedOrder.order_number }}</el-descriptions-item>
        <el-descriptions-item label="Khách hàng">{{ selectedOrder.customer_name }}</el-descriptions-item>
        <el-descriptions-item label="Trạng thái">{{ selectedOrder.status }}</el-descriptions-item>
        <el-descriptions-item label="Giá trị">{{ formatCurrency(selectedOrder.total) }}</el-descriptions-item>
        <el-descriptions-item label="Thời gian tạo">{{ formatDateTime(selectedOrder.created_at) }}</el-descriptions-item>
      </el-descriptions>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { Download, Refresh, Search } from '@element-plus/icons-vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import type { DashboardStats, RecentOrder, TopProduct } from '@/api/dashboard'
import { dashboardApi } from '@/api/dashboard'

type Period = 'week' | 'month' | 'year'
type SortOrder = 'ascending' | 'descending' | null

interface OrderSortState {
  prop: keyof RecentOrder
  order: SortOrder
}

use([CanvasRenderer, LineChart, GridComponent, TooltipComponent, LegendComponent])

const loading = ref(false)
const chartLoading = ref(false)
const period = ref<Period>('month')
const statusFilter = ref('all')
const searchKeyword = ref('')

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

const orders = ref<RecentOrder[]>([])
const topProducts = ref<TopProduct[]>([])
const revenueChartOption = ref<Record<string, unknown>>({})

const sortState = reactive<OrderSortState>({
  prop: 'created_at',
  order: 'descending',
})

const pagination = reactive({
  page: 1,
  perPage: 10,
})

const orderDetailVisible = ref(false)
const selectedOrder = ref<RecentOrder | null>(null)

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value)
}

const formatDateTime = (value: string): string => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : value
}

const statusOptions = computed(() => {
  const list = Array.from(new Set(orders.value.map((item) => item.status).filter((status) => status !== '')))
  return list.sort((left, right) => left.localeCompare(right, 'vi', { sensitivity: 'base' }))
})

const filteredOrders = computed(() => {
  const keyword = searchKeyword.value.trim().toLowerCase()

  let data = orders.value.filter((order) => {
    const passStatus = statusFilter.value === 'all' ? true : order.status === statusFilter.value

    if (!passStatus) {
      return false
    }

    if (keyword === '') {
      return true
    }

    return [order.order_number, order.customer_name]
      .map((value) => value.toLowerCase())
      .some((value) => value.includes(keyword))
  })

  if (sortState.order) {
    const direction = sortState.order === 'ascending' ? 1 : -1
    data = [...data].sort((left, right) => {
      if (sortState.prop === 'total' || sortState.prop === 'id') {
        return (left[sortState.prop] - right[sortState.prop]) * direction
      }

      if (sortState.prop === 'created_at') {
        return (dayjs(left.created_at).valueOf() - dayjs(right.created_at).valueOf()) * direction
      }

      const leftValue = String(left[sortState.prop] ?? '')
      const rightValue = String(right[sortState.prop] ?? '')
      return leftValue.localeCompare(rightValue, 'vi', { sensitivity: 'base' }) * direction
    })
  }

  return data
})

const pagedOrders = computed(() => {
  const start = (pagination.page - 1) * pagination.perPage
  return filteredOrders.value.slice(start, start + pagination.perPage)
})

const filteredProducts = computed(() => {
  const keyword = searchKeyword.value.trim().toLowerCase()
  const prepared = [...topProducts.value].sort((left, right) => right.revenue - left.revenue)

  if (keyword === '') {
    return prepared
  }

  return prepared.filter((item) => item.name.toLowerCase().includes(keyword))
})

const pendingOrders = computed(() => {
  return orders.value.filter((order) => order.status.toLowerCase().includes('pending')).length
})

const averageOrderValue = computed(() => {
  if (stats.value.total_orders <= 0) {
    return 0
  }

  return Math.round(stats.value.total_revenue / stats.value.total_orders)
})

const statusTagType = (status: string): 'success' | 'warning' | 'info' | 'danger' => {
  const normalized = status.toLowerCase()

  if (normalized.includes('complete') || normalized.includes('success') || normalized.includes('paid')) {
    return 'success'
  }

  if (normalized.includes('pending') || normalized.includes('hold')) {
    return 'warning'
  }

  if (normalized.includes('cancel') || normalized.includes('fail')) {
    return 'danger'
  }

  return 'info'
}

const loadStats = async () => {
  try {
    stats.value = await dashboardApi.getStats()
  } catch {
    ElMessage.warning('Không tải được KPI tổng quan từ API.')
  }
}

const loadOrders = async () => {
  try {
    orders.value = await dashboardApi.getRecentOrders(120)
  } catch {
    orders.value = []
    ElMessage.warning('Không tải được danh sách đơn hàng báo cáo.')
  }
}

const loadTopProducts = async () => {
  try {
    topProducts.value = await dashboardApi.getTopProducts(30)
  } catch {
    topProducts.value = []
    ElMessage.warning('Không tải được dữ liệu top sản phẩm.')
  }
}

const loadRevenueChart = async () => {
  chartLoading.value = true

  try {
    const payload = await dashboardApi.getRevenueChart(period.value)

    revenueChartOption.value = {
      tooltip: {
        trigger: 'axis',
      },
      legend: {
        textStyle: {
          color: '#f5dfbf',
        },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: payload.labels,
        axisLabel: {
          color: '#dfc7a4',
        },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: '#dfc7a4',
          formatter: (value: number) => formatCurrency(value),
        },
      },
      series: [
        {
          name: 'Doanh thu',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 8,
          data: payload.data,
          lineStyle: {
            color: '#f4c983',
            width: 3,
          },
          areaStyle: {
            color: 'rgba(244, 201, 131, 0.22)',
          },
          itemStyle: {
            color: '#f9d89a',
          },
        },
      ],
    }
  } catch {
    ElMessage.warning('Không tải được biểu đồ doanh thu.')
  } finally {
    chartLoading.value = false
  }
}

const handleOrderSortChange = ({ prop, order }: { prop: string; order: SortOrder }) => {
  if (!prop) {
    sortState.prop = 'created_at'
    sortState.order = 'descending'
    return
  }

  if (prop === 'id' || prop === 'order_number' || prop === 'customer_name' || prop === 'status' || prop === 'total' || prop === 'created_at') {
    sortState.prop = prop
  }

  sortState.order = order
}

const openOrderDetail = (order: RecentOrder) => {
  selectedOrder.value = order
  orderDetailVisible.value = true
}

const exportOrdersCsv = () => {
  if (filteredOrders.value.length === 0) {
    ElMessage.warning('Không có dữ liệu để xuất CSV.')
    return
  }

  const rows = filteredOrders.value.map((item) => {
    return [
      item.id,
      item.order_number,
      item.customer_name,
      item.status,
      item.total,
      item.created_at,
    ]
  })

  const header = ['id', 'order_number', 'customer_name', 'status', 'total', 'created_at']
  const csvContent = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/\"/g, '\"\"')}"`).join(','))
    .join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const downloadUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = downloadUrl
  anchor.download = `mer-reports-${dayjs().format('YYYYMMDD-HHmmss')}.csv`
  anchor.click()
  URL.revokeObjectURL(downloadUrl)
}

const reloadAll = async () => {
  loading.value = true

  await Promise.all([loadStats(), loadOrders(), loadTopProducts(), loadRevenueChart()])

  loading.value = false
}

watch(period, () => {
  void loadRevenueChart()
})

watch(
  () => [searchKeyword.value, statusFilter.value, pagination.perPage],
  () => {
    pagination.page = 1
  }
)

watch(filteredOrders, (ordersData) => {
  const maxPage = Math.max(1, Math.ceil(ordersData.length / pagination.perPage))
  if (pagination.page > maxPage) {
    pagination.page = maxPage
  }
})

onMounted(() => {
  void reloadAll()
})
</script>

<style scoped>
.reports-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reports-hero {
  border: 1px solid rgba(227, 183, 117, 0.3);
  border-radius: 14px;
  background:
    radial-gradient(circle at 0% 0%, rgba(255, 212, 153, 0.16), transparent 42%),
    linear-gradient(180deg, #161f2d 0%, #101826 100%);
  padding: 16px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.reports-hero h1 {
  margin: 0;
  font-size: 22px;
  color: #fff2d7;
}

.reports-hero p {
  margin: 6px 0 0;
  color: #e9d0ad;
  max-width: 780px;
}

.reports-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.kpi-card {
  border: 1px solid rgba(227, 183, 117, 0.28);
  border-radius: 12px;
  padding: 12px;
  background: linear-gradient(180deg, #192434 0%, #121b29 100%);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-card small {
  color: #dfc7a4;
  font-size: 12px;
}

.kpi-card strong {
  color: #fff0d1;
  font-size: 20px;
  line-height: 1.2;
}

.reports-panel {
  border: 1px solid rgba(227, 183, 117, 0.28);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(22, 31, 45, 0.92) 0%, rgba(16, 24, 38, 0.92) 100%);
}

.reports-panel :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reports-filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.reports-filters__search {
  width: min(380px, 100%);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: #f6e6ca;
}

.panel-header span {
  color: #dfc7a4;
  font-size: 13px;
}

.reports-panel :deep(.el-table) {
  --el-table-bg-color: #0f1622;
  --el-table-tr-bg-color: #0f1622;
  --el-table-header-bg-color: #1c2738;
  --el-table-text-color: #f4ead5;
  --el-table-header-text-color: #f5dfbf;
  --el-table-border-color: rgba(227, 183, 117, 0.22);
}

.reports-panel :deep(.el-table th.el-table__cell) {
  background-color: #1c2738;
}

.reports-panel :deep(.el-table__row:hover > td.el-table__cell) {
  background-color: rgba(227, 183, 117, 0.12);
}

.reports-pagination {
  display: flex;
  justify-content: flex-end;
}

.reports-panel :deep(.el-descriptions__label) {
  background: #1c2738;
  color: #f5dfbf;
}

.reports-panel :deep(.el-descriptions__content) {
  background: #0f1622;
  color: #f4ead5;
}

@media (max-width: 1200px) {
  .reports-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 992px) {
  .reports-hero {
    flex-direction: column;
  }

  .reports-filters__search {
    width: 100%;
  }
}

@media (max-width: 640px) {
  .reports-kpis {
    grid-template-columns: 1fr;
  }
}
</style>
