export interface DiscountItem {
  id: number
  title: string
  code: string
  type: string
  value: number
  quantity: number | null
  total_used: number
  left_quantity: number | null
  is_active: boolean
  is_expired: boolean
  start_date: string | null
  end_date: string | null
  target: string
  description: string
  created_at: string | null
  updated_at: string | null
}
