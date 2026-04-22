import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type {
  MerApiEnvelope,
  MerListResult,
  Order,
  OrderLog,
  OrderSetting,
  PaginationParams,
} from '@/types'

export const orderApi = {
  async getAll(params: PaginationParams): Promise<MerListResult<Order>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/orders', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        status: params.status,
        payment_status: params.payment_status,
        commission_status: params.commission_status,
      },
    })

    return toListResult<Order>(response)
  },

  async getById(id: number): Promise<Order> {
    const response = await apiClient.get<MerApiEnvelope<Order>>(`/orders/${id}`)
    return ensureData(response)
  },

  async updateStatus(id: number, status: string): Promise<Order> {
    const response = await apiClient.put<MerApiEnvelope<Order>>(`/orders/${id}/status`, { status })
    return ensureData(response)
  },

  async getStats(): Promise<Record<string, number>> {
    const list = await this.getAll({ page: 1, per_page: 1 })

    return {
      total: list.total,
    }
  },

  async getReports(_params: PaginationParams): Promise<Record<string, number>> {
    return this.getStats()
  },

  async getLogs(params: PaginationParams = {}): Promise<MerListResult<OrderLog>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/order-logs', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        action: params.action,
        status: params.status,
        order_id: params.order_id,
      },
    })

    return toListResult<OrderLog>(response)
  },

  async deleteLog(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/order-logs/${id}`)
  },

  async getSettings(params: PaginationParams = {}): Promise<MerListResult<OrderSetting>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/order-settings', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
      },
    })

    return toListResult<OrderSetting>(response)
  },

  async saveSetting(payload: { key: string; value: Record<string, unknown>; description?: string | null }): Promise<OrderSetting> {
    const response = await apiClient.post<MerApiEnvelope<OrderSetting>>('/order-settings', payload)
    return ensureData(response)
  },
}
