export interface MerApiEnvelope<T = unknown> {
  success: boolean
  message?: string
  timestamp?: string
  page?: number
  per_page?: number
  total?: number
  last_page?: number
  data: T
  errors?: Record<string, string[]>
}

export interface PaginationParams {
  page?: number
  per_page?: number
  perPage?: number
  search?: string
  q?: string
  status?: string
  sort_by?: string
  sort_order?: 'asc' | 'desc'
  sort_direction?: 'asc' | 'desc'
  [key: string]: unknown
}

export interface MerListResult<T> {
  items: T[]
  page: number
  per_page: number
  total: number
  last_page: number
}

// Backward-compatible type used by some legacy components in this workspace.
export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    current_page: number
    per_page: number
    total: number
    last_page: number
  }
}

export interface ApiResponse<T> {
  data: T
  message?: string
  success: boolean
}

export interface Customer {
  id: number
  email: string
  first_name?: string
  last_name?: string
  full_name?: string
  name?: string
  phone_number?: string
  phone?: string
  city?: string
  address?: string
  country?: string
  zip_code?: string
  avatar_url?: string | null
  status: 'active' | 'inactive'
  role?: 'customer' | 'affiliate' | 'admin'
  affiliate_status?: 'inactive' | 'pending' | 'active' | 'rejected'
  created_at?: string | null
  updated_at?: string | null
}

export interface CreateCustomerDto {
  email: string
  password: string
  first_name?: string
  last_name?: string
  phone_number?: string
  city?: string
  address?: string
  country?: string
  zip_code?: string
  status?: 'active' | 'inactive'
  role?: 'customer' | 'affiliate' | 'admin'
  affiliate_status?: 'inactive' | 'pending' | 'active' | 'rejected'
}

export interface UpdateCustomerDto extends Partial<CreateCustomerDto> {}

export interface Product {
  id: number
  name: string
  slug: string
  sku?: string | null
  description?: string | null
  content?: string | null
  status: 'published' | 'draft' | 'pending' | 'active' | 'inactive'
  category?: {
    id: number
    name: string
    slug: string
  } | null
  category_id?: number | null
  quantity?: number
  stock?: number
  is_featured?: boolean
  image_url?: string | null
  images?: {
    main?: string | null
    gallery?: string[]
  }
  price:
    | number
    | {
        original: number
        sale?: number | null
        final: number
      }
  sale_price?: number | null
  created_at?: string | null
  updated_at?: string | null
}

export interface CreateProductDto {
  name: string
  slug?: string
  description?: string
  content?: string
  sku?: string
  price: number
  sale_price?: number | null
  quantity: number
  status: 'published' | 'draft' | 'pending'
  category_id?: number | null
  is_featured?: boolean
}

export interface UpdateProductDto extends Partial<CreateProductDto> {}

export interface Category {
  id: number
  name: string
  slug: string
  image_url?: string | null
  status: 'active' | 'inactive' | 'published' | 'draft' | 'pending'
  order?: number
  content?: string | null
  note?: string | null
  created_at?: string | null
  updated_at?: string | null
  children?: Category[]
  product_count?: number
}

export interface Order {
  id: number
  order_code: string
  customer?: {
    id?: number | null
    name: string
    phone?: string | null
    email?: string | null
  }
  customer_name?: string
  payment_method?: string
  payment_status?: 'unpaid' | 'paid' | 'refunded' | 'pending' | 'processing'
  status: 'pending' | 'confirmed' | 'processing' | 'shipping' | 'completed' | 'canceled' | 'cancelled'
  sub_total?: number
  shipping_fee?: number
  discount?: number
  total: number
  commission_status?: string
  created_at?: string | null
  updated_at?: string | null
}

export interface PaymentMethod {
  id: number
  name: string
  code: string
  description?: string | null
  is_default: boolean
  is_enabled: boolean
  order?: number
  created_at?: string | null
  updated_at?: string | null
}

export interface PaymentTransaction {
  id: number
  order_code: string
  payment_method?: {
    id: number
    name: string
    code: string
  }
  amount: number
  currency: string
  status: 'pending' | 'processing' | 'completed' | 'paid' | 'failed' | 'cancelled'
  transaction_id?: string
  paid_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface DashboardStats {
  total_revenue: number
  total_orders: number
  total_customers: number
  total_products: number
  revenue_change: number
  orders_change: number
  customers_change: number
  products_change: number
}

export interface DashboardChart {
  labels: string[]
  data: number[]
}

export interface BlogPost {
  id: number | string
  title: string
  slug: string
  excerpt?: string
  author?: string
  featured?: boolean
  status?: string
  publishedAt?: string
  views?: number
}

export interface MediaAlbum {
  id: number
  name: string
  slug: string
  items_count: number
  created_at?: string | null
}

export interface MediaFile {
  id: number
  album_id?: number
  path: string
  url: string
  thumb?: string
  created_at?: string | null
}

export interface ReviewItem {
  id: number | string
  product_name: string
  customer_name: string
  rating: number
  comment: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

export interface TableColumn {
  prop: string
  label: string
  width?: string | number
  sortable?: boolean
  filterable?: boolean
  formatter?: (row: unknown, column: unknown, cellValue: unknown) => string
}

export interface FilterOption {
  label: string
  value: string | number
}

export interface Filter {
  key: string
  label: string
  type: 'select' | 'date' | 'daterange' | 'input'
  options?: FilterOption[]
  value?: unknown
}
