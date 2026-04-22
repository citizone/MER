import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type {
  ContactPageInfo,
  ContactSubmission,
  MerApiEnvelope,
  MerListResult,
  PaginationParams,
} from '@/types'

export const contactsApi = {
  async getPageInfo(): Promise<ContactPageInfo> {
    const response = await apiClient.get<MerApiEnvelope<ContactPageInfo>>('/contact-page')
    return ensureData(response)
  },

  async updatePageInfo(payload: Partial<ContactPageInfo>): Promise<ContactPageInfo> {
    const response = await apiClient.put<MerApiEnvelope<ContactPageInfo>>('/contact-page', payload)
    return ensureData(response)
  },

  async getSubmissions(params: PaginationParams = {}): Promise<MerListResult<ContactSubmission>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/contact-submissions', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        keyword: params.keyword ?? params.search ?? params.q,
        status: params.status,
      },
    })

    return toListResult<ContactSubmission>(response)
  },
}
