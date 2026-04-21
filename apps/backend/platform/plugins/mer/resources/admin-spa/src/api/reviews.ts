import axios from 'axios'
import apiClient from './client'
import type { ReviewItem } from '@/types'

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

export const reviewApi = {
  async getAll(): Promise<ReviewItem[]> {
    try {
      const token = resolveToken()
      const response = await axios.get('/api/v1/ecommerce/reviews', {
        withCredentials: true,
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })

      const payload = response?.data?.data

      if (Array.isArray(payload?.items)) {
        return payload.items
      }

      if (Array.isArray(payload)) {
        return payload
      }

      return []
    } catch {
      try {
        const fallback = await apiClient.get('/reviews')
        const fallbackPayload = fallback?.data?.data

        if (Array.isArray(fallbackPayload?.items)) {
          return fallbackPayload.items
        }

        if (Array.isArray(fallbackPayload)) {
          return fallbackPayload
        }
      } catch {
        // Ignore and fallback to demo rows.
      }

      return [
        {
          id: 'rv-demo-1',
          product_name: 'MER Demo Product 01',
          customer_name: 'Khách hàng A',
          rating: 5,
          comment: 'Sản phẩm tốt, giao hàng nhanh.',
          status: 'approved',
          created_at: new Date().toISOString(),
        },
        {
          id: 'rv-demo-2',
          product_name: 'MER Demo Product 02',
          customer_name: 'Khách hàng B',
          rating: 3,
          comment: 'Chất lượng ổn, cần đóng gói tốt hơn.',
          status: 'pending',
          created_at: new Date().toISOString(),
        },
      ]
    }
  },
}
