export interface MerCustomer {
  id: number
  email: string
  first_name: string
  last_name: string
  phone_number?: string
  city?: string
  address?: string
  country?: string
  zip_code?: string
  status: 'active' | 'inactive'
  role: 'customer' | 'affiliate' | 'admin' | 'super_admin'
  affiliate_status: 'active' | 'inactive' | 'pending'
  referral_code?: string
  commission_pending_balance: number
  commission_balance: number
  lifetime_commission_earned: number
  total_payout_amount: number
  created_at: string
  updated_at: string
}

export interface MerProduct {
  id: number
  name: string
  description?: string
  price: number
  sale_price?: number
  sku?: string
  stock_quantity: number
  status: 'active' | 'inactive' | 'draft'
  image_url?: string
  image_media_file_id?: number
  last_price_update_at?: string
  created_at: string
  updated_at: string
}

export interface MerCategory {
  id: number
  name: string
  slug: string
  description?: string
  parent_id?: number
  image_url?: string
  status: 'active' | 'inactive'
  order: number
  created_at: string
  updated_at: string
}

export interface MerOrder {
  id: number
  customer_id: number
  customer?: MerCustomer
  order_number: string
  status: 'pending' | 'processing' | 'completed' | 'cancelled' | 'refunded'
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
  total_amount: number
  discount_amount: number
  final_amount: number
  coupon_code?: string
  shipping_address?: string
  billing_address?: string
  notes?: string
  created_at: string
  updated_at: string
  items?: MerOrderItem[]
}

export interface MerOrderItem {
  id: number
  order_id: number
  product_id: number
  product?: MerProduct
  quantity: number
  unit_price: number
  total_price: number
}

export interface MerDiscount {
  id: number
  code: string
  type: 'percentage' | 'fixed'
  value: number
  min_order_amount?: number
  max_discount_amount?: number
  usage_limit?: number
  usage_count: number
  start_date?: string
  end_date?: string
  status: 'active' | 'inactive' | 'expired'
  created_at: string
  updated_at: string
}

export interface PaginationMeta {
  current_page: number
  from: number
  last_page: number
  per_page: number
  to: number
  total: number
}

export interface ApiResponse<T> {
  data: T
  meta?: PaginationMeta
  message?: string
}

export interface DashboardStats {
  total_customers: number
  total_orders: number
  total_revenue: number
  total_products: number
  pending_orders: number
  active_affiliates: number
  total_commission_paid: number
  revenue_growth: number
  orders_growth: number
  customers_growth: number
}

export interface ChartData {
  labels: string[]
  datasets: {
    label: string
    data: number[]
    backgroundColor?: string | string[]
    borderColor?: string
    borderWidth?: number
  }[]
}

export interface FilterOptions {
  search?: string
  status?: string
  role?: string
  date_from?: string
  date_to?: string
  sort_by?: string
  sort_order?: 'asc' | 'desc'
  page?: number
  per_page?: number
}
