import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type {
  Customer,
  CreateCustomerDto,
  MerApiEnvelope,
  MerListResult,
  PaginationParams,
  UpdateCustomerDto,
} from '@/types'

function normalizeCustomerPayload(payload: Partial<CreateCustomerDto> & { name?: string; phone?: string }) {
  const fullName = (payload.name || '').trim()
  const [firstName, ...rest] = fullName.split(' ').filter(Boolean)

  return {
    email: payload.email,
    password: payload.password,
    first_name: payload.first_name || firstName || '',
    last_name: payload.last_name || rest.join(' '),
    phone_number: payload.phone_number || payload.phone,
    city: payload.city,
    address: payload.address,
    country: payload.country,
    zip_code: payload.zip_code,
    status: payload.status,
    role: payload.role,
    affiliate_status: payload.affiliate_status,
  }
}

export const customerApi = {
  async getAll(params: PaginationParams): Promise<MerListResult<Customer>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/customers', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search ?? params.q,
        status: params.status,
        role: params.role,
        affiliate_status: params.affiliate_status,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction ?? params.sort_order,
      },
    })

    return toListResult<Customer>(response)
  },

  async getById(id: number): Promise<Customer> {
    const response = await apiClient.get<MerApiEnvelope<Customer>>(`/customers/${id}`)
    return ensureData(response)
  },

  async create(data: CreateCustomerDto): Promise<Customer> {
    const response = await apiClient.post<MerApiEnvelope<Customer>>(
      '/customers',
      normalizeCustomerPayload(data)
    )

    return ensureData(response)
  },

  async update(id: number, data: UpdateCustomerDto): Promise<Customer> {
    const response = await apiClient.put<MerApiEnvelope<Customer>>(
      `/customers/${id}`,
      normalizeCustomerPayload(data)
    )

    return ensureData(response)
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/customers/${id}`)
  },

  async bulkDelete(ids: number[]): Promise<void> {
    await apiClient.post<MerApiEnvelope<unknown>>('/customers/bulk', {
      action: 'delete',
      ids,
    })
  },

  async getStats(): Promise<Record<string, number>> {
    try {
      const response = await apiClient.get<MerApiEnvelope<{ summary?: Record<string, number> }>>('/customers/stats')
      return ensureData(response).summary || {}
    } catch {
      const list = await this.getAll({ page: 1, per_page: 1 })
      return {
        total: list.total,
      }
    }
  },
}
