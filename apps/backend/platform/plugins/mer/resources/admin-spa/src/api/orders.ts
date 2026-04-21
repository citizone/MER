import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { MerApiEnvelope, MerListResult, Order, PaginationParams } from '@/types'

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

  async getLogs(_params: PaginationParams): Promise<MerListResult<Record<string, unknown>>> {
    return {
      items: [],
      page: 1,
      per_page: 20,
      total: 0,
      last_page: 1,
    }
  },

  async getReports(_params: PaginationParams): Promise<Record<string, number>> {
    return this.getStats()
  },
}
