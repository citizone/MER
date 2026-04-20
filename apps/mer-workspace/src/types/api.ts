export interface ApiEnvelope<T = unknown> {
  success: boolean
  message: string
  timestamp?: string
  data?: T
  page?: number
  per_page?: number
  total?: number
  last_page?: number
  errors?: Record<string, string[]>
}

export interface PaginatedData<T> {
  items: T[]
  page: number
  per_page: number
  total: number
  last_page: number
}

export interface ApiListResult<T> {
  items: T[]
  page: number
  perPage: number
  total: number
  lastPage: number
  message: string
}
