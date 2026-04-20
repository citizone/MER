import { ref, onMounted } from 'vue'
import { merApi } from '../api/client'
import { useLoading } from './useCommon'
import type { DashboardStats, ChartData } from '../types'

export function useDashboard() {
  const stats = ref<DashboardStats>({
    total_customers: 0,
    total_orders: 0,
    total_revenue: 0,
    total_products: 0,
    pending_orders: 0,
    active_affiliates: 0,
    total_commission_paid: 0,
    revenue_growth: 0,
    orders_growth: 0,
    customers_growth: 0,
  })

  const revenueChart = ref<ChartData>({
    labels: [],
    datasets: [],
  })

  const ordersChart = ref<ChartData>({
    labels: [],
    datasets: [],
  })

  const { loading, error, startLoading, stopLoading, setError } = useLoading()
  const chartPeriod = ref('7days')

  const fetchStats = async () => {
    startLoading()
    try {
      const response = await merApi.getDashboardStats()
      stats.value = response.data as DashboardStats
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không thể tải thống kê')
    } finally {
      stopLoading()
    }
  }

  const fetchRevenueChart = async (period: string = '7days') => {
    try {
      const response = await merApi.getRevenueChart(period)
      revenueChart.value = response.data as ChartData
    } catch (err: any) {
      console.error('Không thể tải biểu đồ doanh thu:', err)
    }
  }

  const fetchOrdersChart = async (period: string = '7days') => {
    try {
      const response = await merApi.getOrdersChart(period)
      ordersChart.value = response.data as ChartData
    } catch (err: any) {
      console.error('Không thể tải biểu đồ đơn hàng:', err)
    }
  }

  const refreshDashboard = async () => {
    await Promise.all([
      fetchStats(),
      fetchRevenueChart(chartPeriod.value),
      fetchOrdersChart(chartPeriod.value),
    ])
  }

  const changePeriod = async (period: string) => {
    chartPeriod.value = period
    await Promise.all([
      fetchRevenueChart(period),
      fetchOrdersChart(period),
    ])
  }

  onMounted(() => {
    refreshDashboard()
  })

  return {
    stats,
    revenueChart,
    ordersChart,
    loading,
    error,
    chartPeriod,
    fetchStats,
    fetchRevenueChart,
    fetchOrdersChart,
    refreshDashboard,
    changePeriod,
  }
}
