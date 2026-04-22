import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { FrontendPage, MerApiEnvelope, MerListResult, PaginationParams } from '@/types'

export const frontendPagesApi = {
  async getAll(params: PaginationParams = {}): Promise<MerListResult<FrontendPage>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/frontend-pages', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        group: params.group,
        status: params.status,
        q: params.q ?? params.search,
      },
    })

    return toListResult<FrontendPage>(response)
  },

  async getRouteMap(params: PaginationParams = {}): Promise<MerListResult<FrontendPage>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/frontend-pages/route-map', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        group: params.group,
        status: params.status,
        q: params.q ?? params.search,
      },
    })

    return toListResult<FrontendPage>(response)
  },

  async getByKey(pageKey: string, withSchema = true): Promise<FrontendPage> {
    const response = await apiClient.get<MerApiEnvelope<FrontendPage>>(
      `/frontend-pages/${encodeURIComponent(pageKey)}`,
      {
        params: {
          with_schema: withSchema ? 1 : 0,
        },
      }
    )

    return ensureData(response)
  },

  async update(pageKey: string, payload: Record<string, unknown>, withSchema = true): Promise<FrontendPage> {
    const response = await apiClient.put<MerApiEnvelope<FrontendPage>>(
      `/frontend-pages/${encodeURIComponent(pageKey)}`,
      payload,
      {
        params: {
          with_schema: withSchema ? 1 : 0,
        },
      }
    )

    return ensureData(response)
  },
}
