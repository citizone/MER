<template>
  <div class="mer-page dashboard-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Dashboard MER</h1>
          <p class="mer-hero__subtitle">
            Trung tâm vận hành tổng quan doanh thu, đơn hàng, khách hàng và sản phẩm theo thời gian thực.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button type="primary" :icon="Refresh" :loading="loading" @click="loadDashboard">Làm mới</el-button>
          <el-button :icon="TrendCharts" @click="router.push('/reports')">Xem báo cáo</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Doanh thu</div>
        <div class="mer-kpi__value">{{ formatCurrency(stats.total_revenue) }}</div>
        <small class="mer-kpi__hint" :class="trendClass(stats.revenue_change)">
          {{ formatTrend(stats.revenue_change) }} so với kỳ trước
        </small>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đơn hàng</div>
        <div class="mer-kpi__value">{{ stats.total_orders.toLocaleString('vi-VN') }}</div>
        <small class="mer-kpi__hint" :class="trendClass(stats.orders_change)">
          {{ formatTrend(stats.orders_change) }} theo chu kỳ gần nhất
        </small>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Khách hàng</div>
        <div class="mer-kpi__value">{{ stats.total_customers.toLocaleString('vi-VN') }}</div>
        <small class="mer-kpi__hint" :class="trendClass(stats.customers_change)">
          {{ formatTrend(stats.customers_change) }} tỷ lệ tăng trưởng
        </small>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Sản phẩm</div>
        <div class="mer-kpi__value">{{ stats.total_products.toLocaleString('vi-VN') }}</div>
        <small class="mer-kpi__hint" :class="trendClass(stats.products_change)">
          {{ formatTrend(stats.products_change) }} thay đổi danh mục
        </small>
      </article>
    </section>

    <section class="dashboard-signals">
      <article class="signal-card">
        <span class="signal-card__label">Vận hành đơn hàng</span>
        <strong>{{ recentOrders.length.toLocaleString('vi-VN') }} đơn cần theo dõi</strong>
        <p>Tập trung xử lý các đơn trạng thái pending, processing và shipping trong ngày.</p>
      </article>
      <article class="signal-card">
        <span class="signal-card__label">Sản phẩm hiệu suất cao</span>
        <strong>{{ topProducts.length.toLocaleString('vi-VN') }} mặt hàng top</strong>
        <p>Duy trì tồn kho và media cho nhóm sản phẩm đang tạo doanh thu chính.</p>
      </article>
      <article class="signal-card">
        <span class="signal-card__label">Độ sẵn sàng API</span>
        <strong>{{ chartLabels.length > 0 ? 'Online' : 'Đang thu thập dữ liệu' }}</strong>
        <p>Chart doanh thu phản ánh tín hiệu từ REST API để đối tác theo dõi realtime.</p>
      </article>
    </section>

    <el-row :gutter="14">
      <el-col :lg="16" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header>
            <div class="mer-toolbar">
              <strong>Biểu đồ doanh thu</strong>
              <el-radio-group v-model="period" size="small" @change="loadChart">
                <el-radio-button label="week">Tuần</el-radio-button>
                <el-radio-button label="month">Tháng</el-radio-button>
                <el-radio-button label="year">Năm</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <div style="height: 320px">
            <Line :data="lineData" :options="lineOptions" />
          </div>
        </el-card>
      </el-col>

      <el-col :lg="8" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Top sản phẩm</strong></template>
          <el-empty v-if="topProducts.length === 0" description="Chưa có dữ liệu top sản phẩm" />
          <div v-else class="top-product-list">
            <article v-for="(item, index) in topProducts" :key="item.id" class="top-product-item">
              <span class="rank">#{{ index + 1 }}</span>
              <div class="info">
                <strong>{{ item.name }}</strong>
                <small>
                  {{ (item.sales || 0).toLocaleString('vi-VN') }} lượt bán
                  • {{ formatCurrency(item.revenue || 0) }}
                </small>
              </div>
            </article>
          </div>
        </el-card>

        <el-card class="mer-panel quick-actions-card" shadow="never">
          <template #header><strong>Điều phối nhanh</strong></template>
          <div class="quick-actions-list">
            <button
              v-for="action in quickActions"
              :key="action.path"
              type="button"
              class="quick-action-button"
              @click="router.push(action.path)"
            >
              <strong>{{ action.title }}</strong>
              <small>{{ action.description }}</small>
            </button>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card class="mer-panel" shadow="never">
      <template #header>
        <div class="mer-toolbar">
          <strong>Đơn hàng gần đây</strong>
          <el-button link type="primary" @click="router.push('/orders')">Đi tới quản lý đơn hàng</el-button>
        </div>
      </template>
      <el-table :data="recentOrders" stripe border>
        <el-table-column prop="order_code" label="Mã đơn" width="140" />
        <el-table-column prop="customer_name" label="Khách hàng" min-width="180" />
        <el-table-column label="Tổng tiền" width="170" align="right">
          <template #default="{ row }">{{ formatCurrency(row.total) }}</template>
        </el-table-column>
        <el-table-column prop="status" label="Trạng thái" width="140">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="statusClass(row.status)">
              {{ row.status }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="Thời gian" width="180">
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Line } from 'vue-chartjs'
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type ChartData,
} from 'chart.js'
import dayjs from 'dayjs'
import { Refresh, TrendCharts } from '@element-plus/icons-vue'
import { dashboardApi, type RecentOrder, type TopProduct } from '@/api/dashboard'
import type { DashboardStats } from '@/types'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler)

const router = useRouter()

const loading = ref(false)
const period = ref<'week' | 'month' | 'year'>('month')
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

const chartLabels = ref<string[]>([])
const chartValues = ref<number[]>([])
const topProducts = ref<TopProduct[]>([])
const recentOrders = ref<RecentOrder[]>([])
const compactNumber = new Intl.NumberFormat('vi-VN', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const quickActions = [
  {
    title: 'Quản lý đơn hàng',
    description: 'Theo dõi đơn mới và cập nhật trạng thái giao dịch.',
    path: '/orders',
  },
  {
    title: 'Quản lý sản phẩm',
    description: 'Cập nhật giá, tồn kho và danh mục hiển thị.',
    path: '/products',
  },
  {
    title: 'Chăm sóc khách hàng',
    description: 'Phản hồi review, contact và xử lý affiliate.',
    path: '/customers',
  },
]

const chartPalette = {
  line: '#0f766e',
  fill: 'rgba(15, 118, 110, 0.14)',
  axis: '#334155',
  grid: 'rgba(100, 116, 139, 0.2)',
}

const lineData = computed<ChartData<'line'>>(() => ({
  labels: chartLabels.value,
  datasets: [
    {
      label: 'Doanh thu',
      data: chartValues.value,
      borderColor: chartPalette.line,
      borderWidth: 2.5,
      pointRadius: 2.5,
      tension: 0.36,
      backgroundColor: chartPalette.fill,
      fill: true,
    },
  ],
}))

const lineOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      display: false,
    },
  },
  scales: {
    x: {
      ticks: {
        color: chartPalette.axis,
      },
      grid: {
        color: chartPalette.grid,
      },
    },
    y: {
      ticks: {
        color: chartPalette.axis,
        callback: (value: string | number) => {
          const normalized = typeof value === 'number' ? value : Number(value)
          return compactNumber.format(normalized)
        },
      },
      grid: {
        color: chartPalette.grid,
      },
    },
  },
}

const formatTrend = (value: number) => {
  const normalized = Number(value || 0)
  const prefix = normalized > 0 ? '+' : ''
  return `${prefix}${normalized.toFixed(1)}%`
}

const trendClass = (value: number) => {
  if (value > 0) {
    return 'is-up'
  }

  if (value < 0) {
    return 'is-down'
  }

  return 'is-flat'
}

const statusClass = (status: string) => {
  if (['completed', 'paid'].includes(status)) {
    return 'is-success'
  }

  if (['pending', 'processing', 'shipping'].includes(status)) {
    return 'is-warning'
  }

  if (['canceled', 'cancelled'].includes(status)) {
    return 'is-danger'
  }

  return 'is-info'
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const formatDate = (value?: string) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const loadChart = async () => {
  const chart = await dashboardApi.getRevenueChart(period.value)
  chartLabels.value = chart.labels
  chartValues.value = chart.data
}

const loadDashboard = async () => {
  if (loading.value) {
    return
  }

  loading.value = true

  try {
    const [statsData, topData, orderData] = await Promise.all([
      dashboardApi.getStats(),
      dashboardApi.getTopProducts(8),
      dashboardApi.getRecentOrders(8),
    ])

    stats.value = statsData
    topProducts.value = topData
    recentOrders.value = orderData

    await loadChart()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadDashboard()
})
</script>

<style scoped>
.dashboard-page {
  gap: 14px;
}

.dashboard-signals {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.signal-card {
  border: 1px solid var(--mer-border);
  border-radius: 12px;
  background: linear-gradient(165deg, #ffffff 0%, #f6fbff 100%);
  box-shadow: var(--mer-shadow-soft);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.signal-card__label {
  font-size: 0.75rem;
  color: var(--mer-text-soft);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.signal-card strong {
  color: var(--mer-text);
}

.signal-card p {
  margin: 0;
  font-size: 0.8rem;
  color: var(--mer-text-muted);
}

.mer-kpi__hint {
  margin-top: 6px;
  font-size: 0.72rem;
  color: var(--mer-text-soft);
}

.mer-kpi__hint.is-up {
  color: var(--mer-success);
}

.mer-kpi__hint.is-down {
  color: var(--mer-danger);
}

.mer-kpi__hint.is-flat {
  color: var(--mer-text-soft);
}

.top-product-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.top-product-item {
  border: 1px solid var(--mer-border);
  background: var(--mer-surface-muted);
  border-radius: 10px;
  padding: 8px 10px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.rank {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--mer-primary-soft);
  color: var(--mer-primary);
  font-size: 0.78rem;
  font-weight: 700;
}

.info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.info small {
  color: var(--mer-text-muted);
}

.quick-actions-card {
  margin-top: 12px;
}

.quick-actions-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quick-action-button {
  border: 1px solid var(--mer-border);
  border-radius: 10px;
  background: var(--mer-surface-muted);
  color: var(--mer-text);
  padding: 10px;
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  transition: border-color 0.2s ease, transform 0.2s ease, background 0.2s ease;
}

.quick-action-button strong {
  font-size: 0.84rem;
}

.quick-action-button small {
  color: var(--mer-text-soft);
  font-size: 0.76rem;
}

.quick-action-button:hover {
  border-color: var(--mer-border-strong);
  transform: translateY(-1px);
  background: rgba(15, 118, 110, 0.08);
}

@media (max-width: 1200px) {
  .dashboard-signals {
    grid-template-columns: 1fr;
  }
}
</style>
