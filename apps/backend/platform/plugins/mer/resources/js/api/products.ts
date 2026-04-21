import api from './service'

export interface PaginationParams {
  page?: number
  per_page?: number
  search?: string
  sort_by?: string
  sort_order?: 'asc' | 'desc'
  [key: string]: any
}

export interface PaginatedResponse<T> {
  data: T[]
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface Product {
  id: number
  name: string
  slug: string
  sku: string
  price: number
  sale_price?: number
  stock: number
  status: string
  image_url?: string
  category_id?: number
  created_at: string
  updated_at: string
}

export const productApi = {
  list: (params?: PaginationParams) => 
    api.get<PaginatedResponse<Product>>('/products', { params }),
  
  get: (id: number) => 
    api.get<Product>(`/products/${id}`),
  
  create: (data: Partial<Product>) => 
    api.post<Product>('/products', data),
  
  update: (id: number, data: Partial<Product>) => 
    api.put<Product>(`/products/${id}`, data),
  
  delete: (id: number) => 
    api.delete(`/products/${id}`),
  
  bulkDelete: (ids: number[]) => 
    api.post('/products/bulk-delete', { ids }),
  
  updateStatus: (id: number, status: string) => 
    api.patch(`/products/${id}/status`, { status })
}
