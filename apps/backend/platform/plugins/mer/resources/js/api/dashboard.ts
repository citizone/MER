import api from './service'
import { PaginationParams, PaginatedResponse } from './products'

export interface DashboardStats {
  total_revenue: number
  total_orders: number
  total_customers: number
  total_products: number
  revenue_change: number
  orders_change: number
  customers_change: number
  products_change: number
}

export interface RevenueChart {
  labels: string[]
  data: number[]
}

export interface TopProduct {
  id: number
  name: string
  sales: number
  revenue: number
  image_url?: string
}

export interface RecentOrder {
  id: number
  order_number: string
  customer_name: string
  total: number
  status: string
  created_at: string
}

export const dashboardApi = {
  getStats: () => 
    api.get<DashboardStats>('/dashboard/stats'),
  
  getRevenueChart: (period: 'week' | 'month' | 'year' = 'month') => 
    api.get<RevenueChart>('/dashboard/revenue-chart', { params: { period } }),
  
  getTopProducts: (limit = 10) => 
    api.get<TopProduct[]>('/dashboard/top-products', { params: { limit } }),
  
  getRecentOrders: (limit = 10) => 
    api.get<RecentOrder[]>('/dashboard/recent-orders', { params: { limit } })
}
