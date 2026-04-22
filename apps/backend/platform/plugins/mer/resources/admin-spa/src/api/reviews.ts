import axios from 'axios'
import apiClient from './client'
import type { ReviewItem } from '@/types'

export interface ReviewPayload {
  product_id?: number
  product_name?: string
  customer_id?: number
  customer_name?: string
  rating: number
  comment: string
  status?: string
}

function resolveToken(): string | null {
  const keys = ['mer.admin.access_token', 'mer_admin_token', 'mer_token']

  for (const key of keys) {
    const value = localStorage.getItem(key)

    if (value && value.trim() !== '') {
      return value.trim()
    }
  }

  return null
}

function parseReviewsPayload(payload: unknown): ReviewItem[] {
  if (Array.isArray((payload as any)?.items)) {
    return (payload as any).items
  }

  if (Array.isArray(payload)) {
    return payload as ReviewItem[]
  }

  return []
}

async function requestCompat(
  method: 'get' | 'post' | 'delete',
  path: string,
  payload?: Record<string, unknown> | ReviewPayload,
) {
  const token = resolveToken()

  return axios.request({
    method,
    url: `/api/v1/ecommerce/${path}`,
    data: payload,
    withCredentials: true,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
}

export const reviewApi = {
  async getAll(params: Record<string, unknown> = {}): Promise<ReviewItem[]> {
    try {
      const response = await requestCompat('get', 'reviews', params)
      return parseReviewsPayload(response?.data?.data)
    } catch {
      try {
        const fallback = await apiClient.get('/reviews', { params })
        return parseReviewsPayload(fallback?.data?.data)
      } catch {
        return []
      }
    }
  },

  async create(payload: ReviewPayload): Promise<void> {
    try {
      await requestCompat('post', 'reviews', payload)
    } catch {
      await apiClient.post('/reviews', payload)
    }
  },

  async delete(id: number): Promise<void> {
    try {
      await requestCompat('delete', `reviews/${id}`)
    } catch {
      await apiClient.delete(`/reviews/${id}`)
    }
  },
}
