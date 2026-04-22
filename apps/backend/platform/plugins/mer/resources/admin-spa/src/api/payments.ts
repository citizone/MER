import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type {
  MerApiEnvelope,
  MerListResult,
  PaginationParams,
  PaymentLog,
  PaymentMethod,
  PaymentSetting,
  PaymentTransaction,
} from '@/types'

export const paymentApi = {
  async getMethods(params: PaginationParams = {}): Promise<MerListResult<PaymentMethod>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/payment-methods', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        enabled: params.enabled,
      },
    })

    return toListResult<PaymentMethod>(response)
  },

  async createMethod(payload: Partial<PaymentMethod> & { name: string; code: string }): Promise<PaymentMethod> {
    const response = await apiClient.post<MerApiEnvelope<PaymentMethod>>('/payment-methods', payload)
    return ensureData(response)
  },

  async updateMethod(id: number, payload: Partial<PaymentMethod>): Promise<PaymentMethod> {
    const response = await apiClient.put<MerApiEnvelope<PaymentMethod>>(`/payment-methods/${id}`, payload)
    return ensureData(response)
  },

  async deleteMethod(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/payment-methods/${id}`)
  },

  async getTransactions(params: PaginationParams = {}): Promise<MerListResult<PaymentTransaction>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/payment-transactions', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        status: params.status,
        order_code: params.order_code ?? params.search,
      },
    })

    return toListResult<PaymentTransaction>(response)
  },

  async updateTransactionStatus(id: number, status: PaymentTransaction['status']): Promise<PaymentTransaction> {
    const response = await apiClient.put<MerApiEnvelope<PaymentTransaction>>(
      `/payment-transactions/${id}/status`,
      { status }
    )

    return ensureData(response)
  },

  async getSettings(params: PaginationParams = {}): Promise<MerListResult<PaymentSetting>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/payment-settings', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
      },
    })

    return toListResult<PaymentSetting>(response)
  },

  async saveSetting(payload: { key: string; value: Record<string, unknown>; description?: string | null }): Promise<PaymentSetting> {
    const response = await apiClient.post<MerApiEnvelope<PaymentSetting>>('/payment-settings', payload)
    return ensureData(response)
  },

  async getLogs(params: PaginationParams = {}): Promise<MerListResult<PaymentLog>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/payment-logs', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        action: params.action,
        status: params.status,
      },
    })

    return toListResult<PaymentLog>(response)
  },

  async deleteLog(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/payment-logs/${id}`)
  },
}
