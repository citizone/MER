import apiClient from './client'
import { ensureData } from './helpers'
import type { DashboardChart, DashboardStats, MerApiEnvelope } from '@/types'

export interface TopProduct {
  id: number
  name: string
  sales?: number
  revenue?: number
  image_url?: string | null
}

export interface RecentOrder {
  id: number
  order_code: string
  customer_name: string
  total: number
  status: string
  created_at: string
}

const defaultStats: DashboardStats = {
  total_revenue: 0,
  total_orders: 0,
  total_customers: 0,
  total_products: 0,
  revenue_change: 0,
  orders_change: 0,
  customers_change: 0,
  products_change: 0,
}

export const dashboardApi = {
  async getStats(): Promise<DashboardStats> {
    try {
      const response = await apiClient.get<MerApiEnvelope<DashboardStats>>('/dashboard/stats')
      const payload = ensureData(response)
      return {
        ...defaultStats,
        ...payload,
      }
    } catch {
      return defaultStats
    }
  },

  async getRevenueChart(period: 'week' | 'month' | 'year' = 'month'): Promise<DashboardChart> {
    try {
      const response = await apiClient.get<MerApiEnvelope<DashboardChart>>('/dashboard/revenue-chart', {
        params: { period },
      })

      const payload = ensureData(response)

      if (Array.isArray(payload.labels) && Array.isArray(payload.data)) {
        return payload
      }

      return { labels: [], data: [] }
    } catch {
      return { labels: [], data: [] }
    }
  },

  async getTopProducts(limit = 8): Promise<TopProduct[]> {
    try {
      const response = await apiClient.get<MerApiEnvelope<TopProduct[]>>('/dashboard/top-products', {
        params: { limit },
      })

      const payload = ensureData(response)
      return Array.isArray(payload) ? payload : []
    } catch {
      return []
    }
  },

  async getRecentOrders(limit = 8): Promise<RecentOrder[]> {
    try {
      const response = await apiClient.get<MerApiEnvelope<RecentOrder[]>>('/dashboard/recent-orders', {
        params: { limit },
      })

      const payload = ensureData(response)
      return Array.isArray(payload) ? payload : []
    } catch {
      return []
    }
  },
}
