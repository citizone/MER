<template>
  <div class="dashboard-container">
    <!-- Stats Cards -->
    <el-row :gutter="20" class="stats-row">
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card revenue">
          <div class="stat-content">
            <div class="stat-icon">
              <el-icon><Money /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ formatCurrency(stats.total_revenue) }}</div>
              <div class="stat-label">Doanh thu</div>
              <div class="stat-change" :class="stats.revenue_change >= 0 ? 'positive' : 'negative'">
                <el-icon><CaretTop v-if="stats.revenue_change >= 0" /><CaretBottom v-else /></el-icon>
                {{ Math.abs(stats.revenue_change) }}%
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card orders">
          <div class="stat-content">
            <div class="stat-icon">
              <el-icon><ShoppingCart /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total_orders }}</div>
              <div class="stat-label">Đơn hàng</div>
              <div class="stat-change" :class="stats.orders_change >= 0 ? 'positive' : 'negative'">
                <el-icon><CaretTop v-if="stats.orders_change >= 0" /><CaretBottom v-else /></el-icon>
                {{ Math.abs(stats.orders_change) }}%
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card customers">
          <div class="stat-content">
            <div class="stat-icon">
              <el-icon><User /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total_customers }}</div>
              <div class="stat-label">Khách hàng</div>
              <div class="stat-change" :class="stats.customers_change >= 0 ? 'positive' : 'negative'">
                <el-icon><CaretTop v-if="stats.customers_change >= 0" /><CaretBottom v-else /></el-icon>
                {{ Math.abs(stats.customers_change) }}%
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card products">
          <div class="stat-content">
            <div class="stat-icon">
              <el-icon><Box /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total_products }}</div>
              <div class="stat-label">Sản phẩm</div>
              <div class="stat-change" :class="stats.products_change >= 0 ? 'positive' : 'negative'">
                <el-icon><CaretTop v-if="stats.products_change >= 0" /><CaretBottom v-else /></el-icon>
                {{ Math.abs(stats.products_change) }}%
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- Charts -->
    <el-row :gutter="20" class="charts-row">
      <el-col :xs="24" :lg="16">
        <el-card class="chart-card">
          <template #header>
            <div class="card-header">
              <span>Biểu đồ doanh thu</span>
              <el-radio-group v-model="revenuePeriod" size="small" @change="loadRevenueChart">
                <el-radio-button label="week">Tuần</el-radio-button>
                <el-radio-button label="month">Tháng</el-radio-button>
                <el-radio-button label="year">Năm</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <v-chart :option="revenueChartOption" :loading="chartLoading" style="height: 350px" />
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card class="chart-card">
          <template #header>
            <span>Top sản phẩm bán chạy</span>
          </template>
          <div v-loading="topProductsLoading" class="top-products">
            <div v-for="(product, index) in topProducts" :key="product.id" class="product-item">
              <div class="product-rank">{{ index + 1 }}</div>
              <el-avatar :size="40" :src="product.image_url" />
              <div class="product-info">
                <div class="product-name">{{ product.name }}</div>
                <div class="product-sales">{{ product.sales }} đã bán</div>
              </div>
              <div class="product-revenue">{{ formatCurrency(product.revenue) }}</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- Recent Orders -->
    <el-row :gutter="20">
      <el-col :span="24">
        <el-card class="recent-orders-card">
          <template #header>
            <div class="card-header">
              <span>Đơn hàng gần đây</span>
              <el-button type="primary" link @click="$router.push('/admin/mer/orders')">
                Xem tất cả
              </el-button>
            </div>
          </template>
          <el-table :data="recentOrders" v-loading="ordersLoading" stripe>
            <el-table-column prop="order_number" label="Mã đơn" width="150" />
            <el-table-column prop="customer_name" label="Khách hàng" />
            <el-table-column prop="total" label="Tổng tiền" width="150">
              <template #default="{ row }">
                {{ formatCurrency(row.total) }}
              </template>
            </el-table-column>
            <el-table-column prop="status" label="Trạng thái" width="120">
              <template #default="{ row }">
                <el-tag :type="getStatusType(row.status)">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="created_at" label="Ngày tạo" width="180">
              <template #default="{ row }">
                {{ formatDate(row.created_at) }}
              </template>
            </el-table-column>
            <el-table-column label="Thao tác" width="100" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="viewOrder(row.id)">
                  Chi tiết
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Money, ShoppingCart, User, Box, CaretTop, CaretBottom } from '@element-plus/icons-vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { dashboardApi, DashboardStats, TopProduct, RecentOrder } from '@/api/dashboard'
import dayjs from 'dayjs'

use([CanvasRenderer, LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent])

const router = useRouter()

const stats = ref<DashboardStats>({
  total_revenue: 0,
  total_orders: 0,
  total_customers: 0,
  total_products: 0,
  revenue_change: 0,
  orders_change: 0,
  customers_change: 0,
  products_change: 0
})

const revenuePeriod = ref<'week' | 'month' | 'year'>('month')
const chartLoading = ref(false)
const topProductsLoading = ref(false)
const ordersLoading = ref(false)

const revenueChartOption = ref({})
const topProducts = ref<TopProduct[]>([])
const recentOrders = ref<RecentOrder[]>([])

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND'
  }).format(value)
}

const formatDate = (date: string) => {
  return dayjs(date).format('DD/MM/YYYY HH:mm')
}

const getStatusType = (status: string) => {
  const types: Record<string, any> = {
    'pending': 'warning',
    'processing': 'info',
    'completed': 'success',
    'cancelled': 'danger'
  }
  return types[status] || 'info'
}

const loadStats = async () => {
  try {
    stats.value = await dashboardApi.getStats()
  } catch (error) {
    console.error('Failed to load stats:', error)
  }
}

const loadRevenueChart = async () => {
  chartLoading.value = true
  try {
    const data = await dashboardApi.getRevenueChart(revenuePeriod.value)
    revenueChartOption.value = {
      tooltip: {
        trigger: 'axis'
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: data.labels,
        boundaryGap: false
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          formatter: (value: number) => formatCurrency(value)
        }
      },
      series: [
        {
          name: 'Doanh thu',
          type: 'line',
          smooth: true,
          data: data.data,
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
                { offset: 1, color: 'rgba(24, 144, 255, 0)' }
              ]
            }
          },
          lineStyle: {
            color: '#1890ff',
            width: 2
          },
          itemStyle: {
            color: '#1890ff'
          }
        }
      ]
    }
  } catch (error) {
    console.error('Failed to load revenue chart:', error)
  } finally {
    chartLoading.value = false
  }
}

const loadTopProducts = async () => {
  topProductsLoading.value = true
  try {
    topProducts.value = await dashboardApi.getTopProducts(10)
  } catch (error) {
    console.error('Failed to load top products:', error)
  } finally {
    topProductsLoading.value = false
  }
}

const loadRecentOrders = async () => {
  ordersLoading.value = true
  try {
    recentOrders.value = await dashboardApi.getRecentOrders(10)
  } catch (error) {
    console.error('Failed to load recent orders:', error)
  } finally {
    ordersLoading.value = false
  }
}

const viewOrder = (id: number) => {
  router.push(`/admin/mer/orders/${id}`)
}

onMounted(() => {
  loadStats()
  loadRevenueChart()
  loadTopProducts()
  loadRecentOrders()
})
</script>

<style lang="scss" scoped>
.dashboard-container {
  .stats-row {
    margin-bottom: 20px;
  }

  .stat-card {
    height: 120px;
    cursor: pointer;
    transition: all 0.3s;

    &:hover {
      transform: translateY(-4px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    }

    .stat-content {
      display: flex;
      align-items: center;
      gap: 20px;

      .stat-icon {
        width: 60px;
        height: 60px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 28px;
        color: #fff;
      }

      .stat-info {
        flex: 1;

        .stat-value {
          font-size: 24px;
          font-weight: bold;
          margin-bottom: 4px;
        }

        .stat-label {
          font-size: 14px;
          color: #666;
          margin-bottom: 4px;
        }

        .stat-change {
          font-size: 12px;
          display: flex;
          align-items: center;
          gap: 4px;

          &.positive {
            color: #52c41a;
          }

          &.negative {
            color: #f5222d;
          }
        }
      }
    }

    &.revenue .stat-icon {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }

    &.orders .stat-icon {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    }

    &.customers .stat-icon {
      background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
    }

    &.products .stat-icon {
      background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
    }
  }

  .charts-row {
    margin-bottom: 20px;
  }

  .chart-card {
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
  }

  .top-products {
    .product-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 0;
      border-bottom: 1px solid #f0f0f0;

      &:last-child {
        border-bottom: none;
      }

      .product-rank {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: #f0f0f0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        font-weight: bold;
      }

      .product-info {
        flex: 1;

        .product-name {
          font-size: 14px;
          margin-bottom: 4px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .product-sales {
          font-size: 12px;
          color: #999;
        }
      }

      .product-revenue {
        font-size: 14px;
        font-weight: bold;
        color: #1890ff;
      }
    }
  }

  .recent-orders-card {
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
  }
}
</style>
