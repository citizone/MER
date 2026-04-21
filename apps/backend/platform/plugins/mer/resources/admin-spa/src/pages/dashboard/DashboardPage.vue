<template>
  <div class="mer-page dashboard-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Dashboard MER</h1>
          <p class="mer-hero__subtitle">
            Bảng điều khiển tổng hợp theo chuẩn API-first: doanh thu, đơn hàng, khách hàng và sản phẩm.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button type="primary" :icon="Refresh" @click="loadDashboard">Làm mới</el-button>
          <el-button :icon="TrendCharts" @click="router.push('/reports')">Xem báo cáo</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Doanh thu</div>
        <div class="mer-kpi__value">{{ formatCurrency(stats.total_revenue) }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đơn hàng</div>
        <div class="mer-kpi__value">{{ stats.total_orders.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Khách hàng</div>
        <div class="mer-kpi__value">{{ stats.total_customers.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Sản phẩm</div>
        <div class="mer-kpi__value">{{ stats.total_products.toLocaleString('vi-VN') }}</div>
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

const lineData = computed<ChartData<'line'>>(() => ({
  labels: chartLabels.value,
  datasets: [
    {
      label: 'Doanh thu',
      data: chartValues.value,
      borderColor: '#1d4ed8',
      borderWidth: 2,
      pointRadius: 3,
      tension: 0.36,
      backgroundColor: 'rgba(37, 99, 235, 0.14)',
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
    y: {
      ticks: {
        callback: (value: string | number) => {
          const normalized = typeof value === 'number' ? value : Number(value)
          return `${Math.round(normalized / 1000)}k`
        },
      },
    },
  },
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
  const [statsData, topData, orderData] = await Promise.all([
    dashboardApi.getStats(),
    dashboardApi.getTopProducts(8),
    dashboardApi.getRecentOrders(8),
  ])

  stats.value = statsData
  topProducts.value = topData
  recentOrders.value = orderData

  await loadChart()
}

onMounted(() => {
  loadDashboard()
})
</script>

<style scoped>
.dashboard-page {
  gap: 14px;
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
</style>
