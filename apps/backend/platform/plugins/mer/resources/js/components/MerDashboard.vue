<template>
  <div class="mer-dashboard">
    <div class="dashboard-header">
      <h1>Dashboard MER</h1>
      <div class="header-actions">
        <select v-model="selectedPeriod" @change="handlePeriodChange" class="period-select">
          <option value="7days">7 ngày qua</option>
          <option value="30days">30 ngày qua</option>
          <option value="90days">90 ngày qua</option>
          <option value="year">Năm nay</option>
        </select>
        <button @click="refreshDashboard" class="refresh-btn" :disabled="loading">
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Làm mới
        </button>
      </div>
    </div>

    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <p>Đang tải dữ liệu...</p>
    </div>

    <div v-else class="dashboard-content">
      <!-- Stats Cards -->
      <div class="stats-grid">
        <MerStatCard
          label="Tổng khách hàng"
          :value="stats.total_customers"
          format="number"
          :growth="stats.customers_growth"
          variant="primary"
        >
          <template #icon>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </template>
        </MerStatCard>

        <MerStatCard
          label="Tổng đơn hàng"
          :value="stats.total_orders"
          format="number"
          :growth="stats.orders_growth"
          variant="success"
        >
          <template #icon>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </template>
        </MerStatCard>

        <MerStatCard
          label="Doanh thu"
          :value="stats.total_revenue"
          format="currency"
          :growth="stats.revenue_growth"
          variant="warning"
        >
          <template #icon>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </template>
        </MerStatCard>

        <MerStatCard
          label="Đơn chờ xử lý"
          :value="stats.pending_orders"
          format="number"
          variant="danger"
        >
          <template #icon>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </template>
        </MerStatCard>

        <MerStatCard
          label="Sản phẩm"
          :value="stats.total_products"
          format="number"
          variant="primary"
        >
          <template #icon>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </template>
        </MerStatCard>

        <MerStatCard
          label="Affiliates hoạt động"
          :value="stats.active_affiliates"
          format="number"
          variant="success"
        >
          <template #icon>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </template>
        </MerStatCard>

        <MerStatCard
          label="Hoa hồng đã trả"
          :value="stats.total_commission_paid"
          format="currency"
          variant="warning"
        >
          <template #icon>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </template>
        </MerStatCard>
      </div>

      <!-- Charts -->
      <div class="charts-grid">
        <div class="chart-card">
          <h3>Doanh thu theo thời gian</h3>
          <canvas ref="revenueChartCanvas"></canvas>
        </div>

        <div class="chart-card">
          <h3>Đơn hàng theo thời gian</h3>
          <canvas ref="ordersChartCanvas"></canvas>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="quick-actions">
        <h3>Thao tác nhanh</h3>
        <div class="actions-grid">
          <router-link to="/mer/customers" class="action-card">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <span>Quản lý khách hàng</span>
          </router-link>

          <router-link to="/mer/products" class="action-card">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <span>Quản lý sản phẩm</span>
          </router-link>

          <router-link to="/mer/orders" class="action-card">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <span>Quản lý đơn hàng</span>
          </router-link>

          <router-link to="/mer/discounts" class="action-card">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            <span>Quản lý khuyến mãi</span>
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { Chart, registerables } from 'chart.js'
import MerStatCard from '../components/MerStatCard.vue'
import { useDashboard } from '../composables/useDashboard'

Chart.register(...registerables)

const { stats, revenueChart, ordersChart, loading, refreshDashboard, changePeriod } = useDashboard()

const selectedPeriod = ref('7days')
const revenueChartCanvas = ref<HTMLCanvasElement>()
const ordersChartCanvas = ref<HTMLCanvasElement>()

let revenueChartInstance: Chart | null = null
let ordersChartInstance: Chart | null = null

const handlePeriodChange = () => {
  changePeriod(selectedPeriod.value)
}

const initCharts = () => {
  if (revenueChartCanvas.value) {
    revenueChartInstance = new Chart(revenueChartCanvas.value, {
      type: 'line',
      data: revenueChart.value,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value as number)
            }
          }
        }
      }
    })
  }

  if (ordersChartCanvas.value) {
    ordersChartInstance = new Chart(ordersChartCanvas.value, {
      type: 'bar',
      data: ordersChart.value,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: { beginAtZero: true }
        }
      }
    })
  }
}

watch([revenueChart, ordersChart], () => {
  if (revenueChartInstance) {
    revenueChartInstance.data = revenueChart.value
    revenueChartInstance.update()
  }
  if (ordersChartInstance) {
    ordersChartInstance.data = ordersChart.value
    ordersChartInstance.update()
  }
})

onMounted(() => {
  setTimeout(initCharts, 100)
})
</script>

<style scoped>
.mer-dashboard {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.dashboard-header h1 {
  font-size: 2rem;
  font-weight: 700;
  color: #111827;
}

.header-actions {
  display: flex;
  gap: 1rem;
}

.period-select {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.875rem;
  cursor: pointer;
}

.refresh-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;
}

.refresh-btn:hover:not(:disabled) {
  background: #2563eb;
}

.refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.refresh-btn svg {
  width: 1.25rem;
  height: 1.25rem;
}

.loading-overlay {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem;
  color: #6b7280;
}

.loading-spinner {
  width: 3rem;
  height: 3rem;
  border: 4px solid #e5e7eb;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.chart-card {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.chart-card h3 {
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
  margin-bottom: 1rem;
}

.chart-card canvas {
  height: 300px !important;
}

.quick-actions {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.quick-actions h3 {
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
  margin-bottom: 1rem;
}

.actions-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.action-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 1.5rem;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  text-decoration: none;
  color: #374151;
  transition: all 0.2s;
}

.action-card:hover {
  background: #f3f4f6;
  border-color: #3b82f6;
  color: #3b82f6;
  transform: translateY(-2px);
}

.action-card svg {
  width: 2rem;
  height: 2rem;
}

.action-card span {
  font-size: 0.875rem;
  font-weight: 500;
  text-align: center;
}
</style>
