import axios, { AxiosInstance, AxiosRequestConfig } from 'axios'
import type { ApiResponse, FilterOptions } from '../types'

class MerApiClient {
  private client: AxiosInstance

  constructor(baseURL: string = '/api/v1/mer') {
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    })

    this.client.interceptors.request.use((config) => {
      const token = localStorage.getItem('mer_token')
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    })

    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('mer_token')
          window.location.href = '/login'
        }
        return Promise.reject(error)
      }
    )
  }

  async get<T>(url: string, params?: FilterOptions): Promise<ApiResponse<T>> {
    const { data } = await this.client.get(url, { params })
    return data
  }

  async post<T>(url: string, payload: any): Promise<ApiResponse<T>> {
    const { data } = await this.client.post(url, payload)
    return data
  }

  async put<T>(url: string, payload: any): Promise<ApiResponse<T>> {
    const { data } = await this.client.put(url, payload)
    return data
  }

  async delete<T>(url: string): Promise<ApiResponse<T>> {
    const { data } = await this.client.delete(url)
    return data
  }

  // Customers
  getCustomers(filters?: FilterOptions) {
    return this.get('/customers', filters)
  }

  getCustomer(id: number) {
    return this.get(`/customers/${id}`)
  }

  createCustomer(payload: any) {
    return this.post('/customers', payload)
  }

  updateCustomer(id: number, payload: any) {
    return this.put(`/customers/${id}`, payload)
  }

  deleteCustomer(id: number) {
    return this.delete(`/customers/${id}`)
  }

  // Products
  getProducts(filters?: FilterOptions) {
    return this.get('/products', filters)
  }

  getProduct(id: number) {
    return this.get(`/products/${id}`)
  }

  createProduct(payload: any) {
    return this.post('/products', payload)
  }

  updateProduct(id: number, payload: any) {
    return this.put(`/products/${id}`, payload)
  }

  deleteProduct(id: number) {
    return this.delete(`/products/${id}`)
  }

  // Categories
  getCategories(filters?: FilterOptions) {
    return this.get('/categories', filters)
  }

  getCategory(id: number) {
    return this.get(`/categories/${id}`)
  }

  createCategory(payload: any) {
    return this.post('/categories', payload)
  }

  updateCategory(id: number, payload: any) {
    return this.put(`/categories/${id}`, payload)
  }

  deleteCategory(id: number) {
    return this.delete(`/categories/${id}`)
  }

  // Orders
  getOrders(filters?: FilterOptions) {
    return this.get('/orders', filters)
  }

  getOrder(id: number) {
    return this.get(`/orders/${id}`)
  }

  updateOrderStatus(id: number, status: string) {
    return this.put(`/orders/${id}/status`, { status })
  }

  // Discounts
  getDiscounts(filters?: FilterOptions) {
    return this.get('/discounts', filters)
  }

  getDiscount(id: number) {
    return this.get(`/discounts/${id}`)
  }

  createDiscount(payload: any) {
    return this.post('/discounts', payload)
  }

  updateDiscount(id: number, payload: any) {
    return this.put(`/discounts/${id}`, payload)
  }

  deleteDiscount(id: number) {
    return this.delete(`/discounts/${id}`)
  }

  // Dashboard
  getDashboardStats() {
    return this.get('/dashboard/stats')
  }

  getRevenueChart(period: string = '7days') {
    return this.get(`/dashboard/revenue-chart?period=${period}`)
  }

  getOrdersChart(period: string = '7days') {
    return this.get(`/dashboard/orders-chart?period=${period}`)
  }
}

export const merApi = new MerApiClient()
export default merApi
