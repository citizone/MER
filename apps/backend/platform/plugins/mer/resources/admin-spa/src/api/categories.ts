import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { Category, MerApiEnvelope, MerListResult, PaginationParams } from '@/types'

export interface CreateCategoryDto {
  name: string
  slug?: string
  content?: string
  note?: string
  status: 'active' | 'inactive'
  image_url?: string
  order?: number
}

export interface UpdateCategoryDto extends Partial<CreateCategoryDto> {}

export const categoryApi = {
  async getAll(params?: PaginationParams): Promise<MerListResult<Category>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/categories', {
      params: {
        page: params?.page,
        per_page: params?.per_page ?? params?.perPage,
        q: params?.q ?? params?.search,
        status: params?.status,
      },
    })

    return toListResult<Category>(response)
  },

  async getTree(params?: PaginationParams): Promise<Category[]> {
    const list = await this.getAll({
      ...params,
      per_page: params?.per_page ?? params?.perPage ?? 200,
    })

    return list.items
  },

  async getById(id: number): Promise<Category> {
    const response = await apiClient.get<MerApiEnvelope<Category>>(`/categories/${id}`)
    return ensureData(response)
  },

  async create(data: CreateCategoryDto): Promise<Category> {
    const response = await apiClient.post<MerApiEnvelope<Category>>('/categories', data)
    return ensureData(response)
  },

  async update(id: number, data: UpdateCategoryDto): Promise<Category> {
    const response = await apiClient.put<MerApiEnvelope<Category>>(`/categories/${id}`, data)
    return ensureData(response)
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete<MerApiEnvelope<null>>(`/categories/${id}`)
  },

  async getStats(): Promise<Record<string, number>> {
    const list = await this.getAll({ per_page: 200 })
    const stats = list.items.reduce(
      (acc, item) => {
        if (item.status === 'active') {
          acc.active += 1
        } else {
          acc.inactive += 1
        }

        return acc
      },
      { total: 0, active: 0, inactive: 0 }
    )

    stats.total = list.total

    return stats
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
