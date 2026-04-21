import axios, { AxiosError } from 'axios'
import type { AxiosInstance } from 'axios'
import { ElMessage } from 'element-plus'

const apiClient: AxiosInstance = axios.create({
  baseURL: '/api/v1/mer',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('mer_admin_token') || localStorage.getItem('mer_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const status = error.response?.status
    const message = error.response?.data?.message

    if (status === 401) {
      ElMessage.warning(message || 'Phiên đăng nhập API đã hết hạn, đang dùng fallback dữ liệu.')
      return Promise.reject(error)
    }

    if (status && status >= 500) {
      ElMessage.error(message || 'API MER đang lỗi máy chủ.')
      return Promise.reject(error)
    }

    if (message) {
      ElMessage.error(message)
    }

    return Promise.reject(error)
  }
)

export default apiClient
