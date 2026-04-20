import { http } from '@/services/http'
import type { ApiEnvelope, ApiListResult } from '@/types/api'
import type { AffiliateCommissionItem, AffiliateLinkItem, AffiliatePayoutItem } from '@/types/affiliate'
import type { DiscountItem } from '@/types/discount'
import type { FrontendPagePayload, FrontendPageUpdatePayload } from '@/types/frontend-page'

interface LoginResponse {
  token: string
  token_type: string
  admin: {
    id: number
    email: string
    full_name: string
    role: string
    status: string
  }
}

interface ListParams {
  page?: number
  per_page?: number
  search?: string
}

function normalizeListResult<T>(envelope: ApiEnvelope<{ items?: T[]; page?: number; per_page?: number; total?: number; last_page?: number }>): ApiListResult<T> {
  const payload = envelope.data || {}

  return {
    items: Array.isArray(payload.items) ? payload.items : [],
    page: Number(payload.page ?? envelope.page ?? 1),
    perPage: Number(payload.per_page ?? envelope.per_page ?? 20),
    total: Number(payload.total ?? envelope.total ?? 0),
    lastPage: Number(payload.last_page ?? envelope.last_page ?? 1),
    message: envelope.message,
  }
}

export async function loginAdmin(email: string, password: string): Promise<LoginResponse> {
  const { data } = await http.post<ApiEnvelope<LoginResponse>>('/admin/auth/login', {
    email,
    password,
  })

  if (!data.success || !data.data) {
    throw new Error(data.message || 'Admin login failed')
  }

  return data.data
}

export async function getFrontendPage(pageKey: string): Promise<FrontendPagePayload> {
  const { data } = await http.get<ApiEnvelope<FrontendPagePayload>>(`/frontend-pages/${encodeURIComponent(pageKey)}`, {
    params: { with_schema: 1 },
  })

  if (!data.success || !data.data) {
    throw new Error(data.message || 'Cannot load frontend page payload')
  }

  return data.data
}

export async function updateFrontendPage(pageKey: string, payload: FrontendPageUpdatePayload): Promise<FrontendPagePayload> {
  const { data } = await http.put<ApiEnvelope<FrontendPagePayload>>(`/frontend-pages/${encodeURIComponent(pageKey)}`, payload)

  if (!data.success || !data.data) {
    throw new Error(data.message || 'Cannot update frontend page payload')
  }

  return data.data
}

export async function listDiscounts(params: ListParams): Promise<ApiListResult<DiscountItem>> {
  const { data } = await http.get<ApiEnvelope<{ items: DiscountItem[] }>>('/admin/discounts', { params })

  return normalizeListResult<DiscountItem>(data)
}

export async function listAffiliateLinks(params: ListParams): Promise<ApiListResult<AffiliateLinkItem>> {
  const { data } = await http.get<ApiEnvelope<{ items: AffiliateLinkItem[] }>>('/affiliate/links', { params })

  return normalizeListResult<AffiliateLinkItem>(data)
}

export async function listAffiliateCommissions(params: ListParams): Promise<ApiListResult<AffiliateCommissionItem>> {
  const { data } = await http.get<ApiEnvelope<{ items: AffiliateCommissionItem[] }>>('/affiliate/commissions', { params })

  return normalizeListResult<AffiliateCommissionItem>(data)
}

export async function listAffiliatePayouts(params: ListParams): Promise<ApiListResult<AffiliatePayoutItem>> {
  const { data } = await http.get<ApiEnvelope<{ items: AffiliatePayoutItem[] }>>('/affiliate/payouts', { params })

  return normalizeListResult<AffiliatePayoutItem>(data)
}
