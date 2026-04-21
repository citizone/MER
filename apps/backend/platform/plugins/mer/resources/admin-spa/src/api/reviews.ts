import apiClient from './client'
import type { ReviewItem } from '@/types'

export const reviewApi = {
  async getAll(): Promise<ReviewItem[]> {
    try {
      const response = await apiClient.get('/api/v1/ecommerce/reviews')
      const payload = response?.data?.data

      if (Array.isArray(payload?.items)) {
        return payload.items
      }

      if (Array.isArray(payload)) {
        return payload
      }

      return []
    } catch {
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
