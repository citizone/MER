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

export interface AffiliateCommission {
  id: number
  order_id?: number | null
  order_code?: string | null
  amount?: number
  commission_amount?: number
  type?: string | null
  status?: string | null
  beneficiary_name?: string | null
  buyer_name?: string | null
  created_at?: string | null
}

export interface AffiliatePayout {
  id: number
  customer_id?: number
  customer_name?: string | null
  amount: number
  status?: string | null
  note?: string | null
  paid_at?: string | null
  created_at?: string | null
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

  async getCommissions(params: PaginationParams = {}): Promise<MerListResult<AffiliateCommission>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/affiliate/commissions', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search,
        status: params.status,
      },
    })

    return toListResult<AffiliateCommission>(response)
  },

  async updateCommission(id: number, payload: Record<string, unknown>): Promise<void> {
    await apiClient.put<MerApiEnvelope<unknown>>(`/affiliate/commissions/${id}`, payload)
  },

  async getPayouts(params: PaginationParams = {}): Promise<MerListResult<AffiliatePayout>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/affiliate/payouts', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
        search: params.search,
        status: params.status,
      },
    })

    return toListResult<AffiliatePayout>(response)
  },

  async updatePayout(id: number, payload: Record<string, unknown>): Promise<void> {
    await apiClient.put<MerApiEnvelope<unknown>>(`/affiliate/payouts/${id}`, payload)
  },

  async getSettings(): Promise<Record<string, unknown>> {
    const response = await apiClient.get<MerApiEnvelope<Record<string, unknown>>>('/affiliate/settings')
    return ensureData(response)
  },

  async updateSettings(payload: Record<string, unknown>): Promise<void> {
    await apiClient.put<MerApiEnvelope<unknown>>('/affiliate/settings', payload)
  },

  async getRates(params: PaginationParams = {}): Promise<MerListResult<Record<string, unknown>>> {
    const response = await apiClient.get<MerApiEnvelope<unknown>>('/affiliate/rates', {
      params: {
        page: params.page,
        per_page: params.per_page ?? params.perPage,
      },
    })

    return toListResult<Record<string, unknown>>(response)
  },
}
