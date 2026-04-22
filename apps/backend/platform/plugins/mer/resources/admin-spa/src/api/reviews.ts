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
        // Ignore and fallback to empty rows.
      }

      return []
    }
  },
}
