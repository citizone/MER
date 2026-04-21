import apiClient from './client'
import { ensureData, toListResult } from './helpers'
import type { MerApiEnvelope, MerListResult, PaginationParams } from '@/types'

export interface AffiliateDashboard {
  total_affiliates: number
  pending_applications: number
  total_links: number
  active_links: number
  pending_commissions: number
  approved_commissions: number
  pending_payouts: number
  paid_payouts: number
}

export interface AffiliateApplication {
  id: number
  customer_name: string
  email: string
  affiliate_status: string
  affiliate_note?: string
  created_at?: string | null
  updated_at?: string | null
}

export interface AffiliateLink {
  id: number
  name: string
  short_code: string
  referral_code: string
  is_active: boolean
  clicks_count?: number
  orders_count?: number
}

export const affiliateApi = {
  async getDashboard(): Promise<AffiliateDashboard> {
    const response = await apiClient.get<MerApiEnvelope<AffiliateDashboard>>('/affiliate/dashboard')
    return ensureData(response)
  },

  async getApplications(params: PaginationParams = {}): Promise<MerListResult<AffiliateApplication>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/affiliate/applications', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search,
        status: params.status,
      },
    })

    return toListResult<AffiliateApplication>(response)
  },

  async updateApplicationStatus(id: number, affiliate_status: string, affiliate_note?: string): Promise<void> {
    await apiClient.patch<MerApiEnvelope<unknown>>(`/affiliate/applications/${id}`, {
      affiliate_status,
      affiliate_note,
    })
  },

  async getLinks(params: PaginationParams = {}): Promise<MerListResult<AffiliateLink>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/affiliate/links', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search,
        status: params.status,
      },
    })

    return toListResult<AffiliateLink>(response)
  },
}
