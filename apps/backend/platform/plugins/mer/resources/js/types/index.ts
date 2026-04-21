export interface ApiResponse<T = any> {
  success: boolean
  message?: string
  data: T
  errors?: Record<string, string[]>
}

export interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
  from: number
  to: number
}

export interface User {
  id: number
  name: string
  email: string
  avatar?: string
  role: string
}

export interface MenuItem {
  path: string
  name: string
  title: string
  icon?: string
  hidden?: boolean
  children?: MenuItem[]
}
