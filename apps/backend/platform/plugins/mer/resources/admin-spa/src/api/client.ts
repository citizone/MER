import axios, { AxiosError } from 'axios'
import type { AxiosInstance } from 'axios'
import { ElMessage } from 'element-plus'

const TOKEN_STORAGE_KEYS = ['mer.admin.access_token', 'mer_admin_token', 'mer_token'] as const
const PROFILE_STORAGE_KEYS = ['mer.admin.profile', 'mer_admin_profile'] as const

let lastUnauthorizedToastAt = 0

export function getMerApiToken(): string | null {
  for (const key of TOKEN_STORAGE_KEYS) {
    const value = localStorage.getItem(key)

    if (value && value.trim() !== '') {
      return value.trim()
    }
  }

  return null
}

export function getMerAdminProfile<T = Record<string, unknown>>(): T | null {
  for (const key of PROFILE_STORAGE_KEYS) {
    const value = localStorage.getItem(key)

    if (!value || value.trim() === '') {
      continue
    }

    try {
      return JSON.parse(value) as T
    } catch {
      continue
    }
  }

  return null
}

export function setMerApiSession(token: string, profile?: unknown): void {
  for (const key of TOKEN_STORAGE_KEYS) {
    localStorage.setItem(key, token)
  }

  if (profile && typeof profile === 'object') {
    const serializedProfile = JSON.stringify(profile)

    for (const key of PROFILE_STORAGE_KEYS) {
      localStorage.setItem(key, serializedProfile)
    }
  }
}

export function clearMerApiSession(): void {
  for (const key of TOKEN_STORAGE_KEYS) {
    localStorage.removeItem(key)
  }

  for (const key of PROFILE_STORAGE_KEYS) {
    localStorage.removeItem(key)
  }
}

function shouldShowUnauthorizedToast(): boolean {
  const now = Date.now()

  if (now - lastUnauthorizedToastAt < 5000) {
    return false
  }

  lastUnauthorizedToastAt = now

  return true
}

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
  const token = getMerApiToken()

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
      clearMerApiSession()

      if (shouldShowUnauthorizedToast()) {
        ElMessage.warning(message || 'Phiên đăng nhập MER Admin đã hết hạn. Vui lòng đăng nhập lại.')
      }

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
