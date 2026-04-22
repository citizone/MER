import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { MerApiEnvelope, MerListResult, PaginationParams, Product } from '@/types'

export interface CreateProductDto {
  name: string
  slug?: string
  description?: string
  content?: string
  sku?: string
  price: number
  sale_price?: number | null
  quantity: number
  category_id?: number | null
  status: 'published' | 'draft' | 'pending'
  is_featured?: boolean
}

export interface UpdateProductDto extends Partial<CreateProductDto> {}

export const productApi = {
  async getAll(params?: PaginationParams): Promise<MerListResult<Product>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/products', {
      params: {
        page: params?.page,
        per_page: params?.per_page ?? params?.perPage,
        q: params?.q ?? params?.search,
        status: params?.status,
        category_id: params?.category_id,
        sort_by: params?.sort_by,
        sort_order: params?.sort_order,
      },
    })

    return toListResult<Product>(response)
  },

  async getById(id: number): Promise<Product> {
    const response = await apiClient.get<MerApiEnvelope<Product>>(`/products/${id}`)
    return ensureData(response)
  },

  async create(data: CreateProductDto): Promise<Product> {
    const response = await apiClient.post<MerApiEnvelope<Product>>('/products', data)
    return ensureData(response)
  },

  async update(id: number, data: UpdateProductDto): Promise<Product> {
    const response = await apiClient.put<MerApiEnvelope<Product>>(`/products/${id}`, data)
    return ensureData(response)
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/products/${id}`)
  },

  async bulkDelete(ids: number[]): Promise<void> {
    await Promise.all(ids.map((id) => this.delete(id)))
  },

  async updateStatus(id: number, status: CreateProductDto['status']): Promise<Product> {
    return this.update(id, { status })
  },

  async getStats(): Promise<Record<string, number>> {
    const list = await this.getAll({ page: 1, per_page: 200 })

    return list.items.reduce(
      (acc, item) => {
        const status = item.status

        if (status === 'published') {
          acc.published += 1
        }

        if (status === 'draft') {
          acc.draft += 1
        }

        if (status === 'pending') {
          acc.pending += 1
        }

        acc.total += 1

        return acc
      },
      {
        total: 0,
        published: 0,
        draft: 0,
        pending: 0,
      }
    )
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
