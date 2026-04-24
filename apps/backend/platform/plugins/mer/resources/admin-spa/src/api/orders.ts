import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type {
  Invoice,
  MerApiEnvelope,
  MerListResult,
  Order,
  OrderLog,
  OrderReturn,
  OrderSetting,
  PaginationParams,
} from '@/types'

export const orderApi = {
  async getAll(params: PaginationParams = {}): Promise<MerListResult<Order>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/orders', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        status: params.status,
        payment_status: params.payment_status,
        shipping_method: params.shipping_method,
        commission_status: params.commission_status,
        created_from: params.created_from,
        created_to: params.created_to,
        sort_by: params.sort_by,
        sort_order: params.sort_order ?? params.sort_direction,
      },
    })

    return toListResult<Order>(response)
  },

  async getById(id: number): Promise<Order> {
    const response = await apiClient.get<MerApiEnvelope<Order>>(`/orders/${id}`)
    return ensureData(response)
  },

  async create(payload: {
    customer_id?: number | null
    customer_name: string
    customer_phone: string
    customer_email?: string | null
    shipping_address: string
    shipping_method?: 'delivery' | 'store_pickup'
    shipping_fee?: number | null
    payment_method: string
    coupon_code?: string | null
    referral_code?: string | null
    note?: string | null
    items: Array<{
      product_id?: number | null
      product_name: string
      product_sku?: string | null
      qty: number
      price?: number | null
    }>
  }): Promise<Order> {
    const response = await apiClient.post<MerApiEnvelope<Order>>('/orders', payload)
    return ensureData(response)
  },

  async updateStatus(
    id: number,
    payload: {
      status: string
      payment_status?: 'unpaid' | 'paid' | 'refunded'
    }
  ): Promise<Order> {
    const response = await apiClient.put<MerApiEnvelope<Order>>(`/orders/${id}/status`, payload)
    return ensureData(response)
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/orders/${id}`)
  },

  async getStats(): Promise<Record<string, number>> {
    try {
      const response = await apiClient.get<MerApiEnvelope<Record<string, number>>>('/orders/stats')
      return ensureData(response)
    } catch {
      const list = await this.getAll({ page: 1, per_page: 1 })
      return {
        total: list.total,
      }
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
        search: params.search ?? params.q,
        action: params.action,
        status: params.status,
        order_id: params.order_id,
        sort_by: params.sort_by,
        sort_order: params.sort_order ?? params.sort_direction,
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
        search: params.search ?? params.q,
        include_reserved: params.include_reserved,
        sort_by: params.sort_by,
        sort_order: params.sort_order ?? params.sort_direction,
      },
    })

    return toListResult<OrderSetting>(response)
  },

  async saveSetting(payload: { key: string; value: Record<string, unknown>; description?: string | null }): Promise<OrderSetting> {
    const response = await apiClient.post<MerApiEnvelope<OrderSetting>>('/order-settings', payload)
    return ensureData(response)
  },

  async deleteSetting(key: string): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/order-settings/${encodeURIComponent(key)}`)
  },

  async getReturns(params: PaginationParams = {}): Promise<MerListResult<OrderReturn>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/order-returns', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        status: params.status,
      },
    })

    return toListResult<OrderReturn>(response)
  },

  async getReturnById(id: number): Promise<OrderReturn> {
    const response = await apiClient.get<MerApiEnvelope<OrderReturn>>(`/order-returns/${id}`)
    return ensureData(response)
  },

  async getReturnByOrder(orderIdOrCode: number | string): Promise<OrderReturn | null> {
    try {
      const response = await apiClient.get<MerApiEnvelope<OrderReturn | null>>(
        `/orders/${encodeURIComponent(String(orderIdOrCode))}/returns`
      )

      return ensureData(response)
    } catch {
      return null
    }
  },

  async createReturn(payload: {
    order_id: number
    reason: string
    note?: string | null
    status?: OrderReturn['status']
  }): Promise<OrderReturn> {
    const response = await apiClient.post<MerApiEnvelope<OrderReturn>>('/order-returns', payload)
    return ensureData(response)
  },

  async updateReturn(
    id: number,
    payload: {
      status?: OrderReturn['status']
      reason?: string | null
      note?: string | null
      resolution_note?: string | null
    }
  ): Promise<OrderReturn> {
    const response = await apiClient.put<MerApiEnvelope<OrderReturn>>(`/order-returns/${id}`, payload)
    return ensureData(response)
  },

  async deleteReturn(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/order-returns/${id}`)
  },

  async getInvoices(params: PaginationParams = {}): Promise<MerListResult<Invoice>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/invoices', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        status: params.status,
      },
    })

    return toListResult<Invoice>(response)
  },

  async getInvoiceById(id: number): Promise<Invoice> {
    const response = await apiClient.get<MerApiEnvelope<Invoice>>(`/invoices/${id}`)
    return ensureData(response)
  },

  async getInvoiceByOrder(orderIdOrCode: number | string): Promise<Invoice | null> {
    try {
      const response = await apiClient.get<MerApiEnvelope<Invoice | null>>(
        `/orders/${encodeURIComponent(String(orderIdOrCode))}/invoice`
      )

      return ensureData(response)
    } catch {
      return null
    }
  },

  async createInvoice(payload: {
    order_id: number
    invoice_number?: string | null
    buyer_name?: string | null
    buyer_email?: string | null
    buyer_address?: string | null
    tax_code?: string | null
    note?: string | null
    status?: Invoice['status']
    issued_at?: string | null
  }): Promise<Invoice> {
    const response = await apiClient.post<MerApiEnvelope<Invoice>>('/invoices', payload)
    return ensureData(response)
  },

  async updateInvoice(
    id: number,
    payload: {
      invoice_number?: string | null
      buyer_name?: string | null
      buyer_email?: string | null
      buyer_address?: string | null
      tax_code?: string | null
      note?: string | null
      status?: Invoice['status']
      issued_at?: string | null
    }
  ): Promise<Invoice> {
    const response = await apiClient.put<MerApiEnvelope<Invoice>>(`/invoices/${id}`, payload)
    return ensureData(response)
  },

  async deleteInvoice(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/invoices/${id}`)
  },
}
