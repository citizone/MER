import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type {
  MerApiEnvelope,
  MerListResult,
  PaginationParams,
  PaymentMethod,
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
}
