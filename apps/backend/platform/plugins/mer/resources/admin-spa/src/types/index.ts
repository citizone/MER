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
  stock?:
    | number
    | {
        quantity?: number
        in_stock?: boolean
      }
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
  customer_phone?: string
  customer_email?: string
  shipping_address?: string
  shipping_method?: 'delivery' | 'store_pickup'
  shipping_method_label?: string
  payment_method?: string
  payment_status?: 'unpaid' | 'paid' | 'refunded' | 'pending' | 'processing'
  status: 'pending' | 'confirmed' | 'processing' | 'shipping' | 'completed' | 'canceled' | 'cancelled'
  status_label?: string
  sub_total?: number
  shipping_fee?: number
  discount?: number
  total: number
  item_count?: number
  note?: string | null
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

export interface PaymentSetting {
  key: string
  value: Record<string, unknown>
  description?: string | null
  updated_at?: string | null
}

export interface PaymentLog {
  id: number
  action?: string | null
  status?: string | null
  message?: string | null
  context?: Record<string, unknown> | null
  created_at?: string | null
  updated_at?: string | null
}

export interface OrderSetting {
  key: string
  value: Record<string, unknown>
  description?: string | null
  updated_at?: string | null
}

export interface OrderReturn {
  id: number
  key: string
  order_id: number | null
  order_code: string
  customer_name?: string
  customer_phone?: string
  status: 'requested' | 'reviewing' | 'approved' | 'rejected' | 'refunded' | 'resolved' | 'canceled'
  reason?: string
  note?: string
  resolution_note?: string
  requested_at?: string | null
  updated_at?: string | null
  updated_by?: number | null
  total?: number
  payment_status?: string
  order_status?: string
}

export interface Invoice {
  id: number
  key: string
  order_id: number | null
  order_code: string
  invoice_number: string
  buyer_name?: string
  buyer_email?: string
  buyer_address?: string
  tax_code?: string
  status: 'draft' | 'issued' | 'canceled' | 'paid'
  note?: string
  issued_at?: string | null
  updated_at?: string | null
  updated_by?: number | null
  total?: number
  payment_status?: string
  order_status?: string
}

export interface OrderLog {
  id: number
  order_id?: number | null
  action?: string | null
  status?: string | null
  message?: string | null
  context?: Record<string, unknown> | null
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
  numeric_id?: number
  public_numeric_id?: number
  title: string
  slug: string
  excerpt?: string
  content?: string
  thumbnail?: string
  category?: 'event' | 'health' | string
  categories?: BlogCategory[]
  tags?: BlogTag[]
  author?: string
  featured?: boolean
  status?: string
  publishedAt?: string
  createdAt?: string
  updatedAt?: string
  views?: number
}

export interface BlogCategory {
  id: number
  name: string
  slug: string
  description?: string
  parent_id?: number | null
  status: 'published' | 'draft' | 'pending' | string
  posts_count?: number
  created_at?: string | null
  updated_at?: string | null
}

export interface BlogTag {
  id: number
  name: string
  slug: string
  description?: string
  parent_id?: number | null
  status: 'published' | 'draft' | 'pending' | string
  posts_count?: number
  created_at?: string | null
  updated_at?: string | null
}

export interface BlogSettings {
  eventCategorySlug: string
  healthCategorySlug: string
  defaultPerPage: number
  maxPerPage: number
  recentPerPage: number
  defaultAuthor: string
  cacheTtl: number
  notes?: string
}

export interface BlogReportStats {
  total_posts: number
  total_views: number
  total_categories: number
  total_tags: number
  published_posts: number
  draft_posts: number
  pending_posts: number
  featured_posts: number
  average_views_per_post: number
}

export interface BlogReportPostItem {
  id: number
  public_numeric_id?: number
  title: string
  slug: string
  views: number
  status: string
  is_featured: boolean
  categories: string[]
  tags: string[]
  published_at?: string | null
  created_at?: string | null
}

export interface BlogReport {
  stats: BlogReportStats
  posts_per_category: Array<{
    id: number
    name: string
    slug: string
    status: string
    posts_count: number
  }>
  top_viewed_posts: BlogReportPostItem[]
  recent_posts: BlogReportPostItem[]
  tags_usage: Array<{
    id: number
    name: string
    slug: string
    status: string
    posts_count: number
  }>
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

export interface Discount {
  id: number
  title: string
  code?: string | null
  type: 'coupon' | 'promotion'
  value: number
  target?: string | null
  quantity?: number | null
  total_used?: number | null
  is_active?: boolean
  display_at_checkout?: boolean
  apply_via_url?: boolean
  start_date?: string | null
  end_date?: string | null
  created_at?: string | null
  updated_at?: string | null
  description?: string | null
}

export interface FrontendPageEndpoint {
  method?: string
  label?: string
  url?: string
  example_url?: string
}

export interface FrontendPage {
  page_key: string
  name: string
  short_name?: string
  description?: string
  notes?: string
  group_key?: string
  group_name?: string
  status?: string
  route_path?: string
  route_example_path?: string
  frontend_url?: string
  frontend_example_url?: string
  api_endpoints?: FrontendPageEndpoint[]
  api_examples?: string[]
  config?: Record<string, unknown>
  meta?: Record<string, unknown>
}

export interface ContactPageInfo {
  title: string
  introTitle?: string
  introContent?: string
  address?: string
  email?: string
  phone?: string
  businessHours?: string
  map?: {
    latitude?: number
    longitude?: number
    embedUrl?: string
  }
  [key: string]: unknown
}

export interface ContactSubmission {
  id: string
  name: string
  email: string
  phone?: string
  subject?: string
  status?: string
  createdAt?: string
}

export interface TableColumn {
  key?: string
  prop: string
  label: string
  width?: string | number
  minWidth?: string | number
  align?: 'left' | 'center' | 'right'
  headerAlign?: 'left' | 'center' | 'right'
  sortable?: boolean
  filterable?: boolean
  fixed?: boolean | 'left' | 'right'
  defaultVisible?: boolean
  required?: boolean
  showOverflowTooltip?: boolean
  formatter?: (row: unknown, column: unknown, cellValue: unknown) => string
}

export interface FilterOption {
  label: string
  value: string | number | boolean | null
}

export interface Filter {
  key: string
  label: string
  type: 'select' | 'date' | 'daterange' | 'input' | 'number' | 'switch'
  options?: FilterOption[]
  value?: unknown
  placeholder?: string
  width?: string | number
  clearable?: boolean
  multiple?: boolean
  advanced?: boolean
}
