import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { Discount, MerApiEnvelope, MerListResult, PaginationParams } from '@/types'

export interface DiscountPayload {
  title: string
  code?: string
  type: 'coupon' | 'promotion'
  value: number
  quantity?: number | null
  target?: string | null
  start_date?: string | null
  end_date?: string | null
  display_at_checkout?: boolean
  apply_via_url?: boolean
  description?: string | null
}

export const discountApi = {
  async getAll(params: PaginationParams = {}): Promise<MerListResult<Discount>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/discounts', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        type: params.type,
        target: params.target,
        is_active: params.is_active,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction ?? params.sort_order,
      },
    })

    return toListResult<Discount>(response)
  },

  async getById(id: number): Promise<Discount> {
    const response = await apiClient.get<MerApiEnvelope<Discount>>(`/discounts/${id}`)
    return ensureData(response)
  },

  async create(payload: DiscountPayload): Promise<Discount> {
    const response = await apiClient.post<MerApiEnvelope<Discount>>('/discounts', payload)
    return ensureData(response)
  },

  async update(id: number, payload: Partial<DiscountPayload>): Promise<Discount> {
    const response = await apiClient.put<MerApiEnvelope<Discount>>(`/discounts/${id}`, payload)
    return ensureData(response)
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/discounts/${id}`)
  },

  async getStats(): Promise<Record<string, number>> {
    const response = await apiClient.get<MerApiEnvelope<{ summary?: Record<string, number> }>>('/discounts/stats')
    const payload = ensureData(response)
    return payload.summary || {}
  },

  async getOptions(): Promise<Record<string, unknown>> {
    const response = await apiClient.get<MerApiEnvelope<{ filters?: Record<string, unknown> }>>('/discounts/options')
    const payload = ensureData(response)
    return payload.filters || {}
  },
}
