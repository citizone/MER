import axios, { AxiosError } from 'axios'
import type { AxiosInstance } from 'axios'
import { ElMessage } from 'element-plus'
import { computed, readonly, ref } from 'vue'

const TOKEN_STORAGE_KEYS = ['mer.admin.access_token', 'mer_admin_token', 'mer_token'] as const
const PROFILE_STORAGE_KEYS = ['mer.admin.profile', 'mer_admin_profile'] as const
const AUTH_EVENT_NAME = 'mer-admin-auth-changed'

let lastUnauthorizedToastAt = 0
let hasBoundStorageListener = false

const merTokenRef = ref<string | null>(null)
const merProfileRef = ref<Record<string, unknown> | null>(null)

function normalizeToken(candidate: string | null | undefined): string | null {
  const raw = String(candidate || '').trim()

  if (raw === '') {
    return null
  }

  if (raw.toLowerCase().startsWith('bearer ')) {
    const stripped = raw.slice(7).trim()
    return stripped !== '' ? stripped : null
  }

  return raw
}

function parseProfileValue(candidate: string | null | undefined): Record<string, unknown> | null {
  const raw = String(candidate || '').trim()

  if (raw === '') {
    return null
  }

  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function readTokenFromStorage(): string | null {
  for (const key of TOKEN_STORAGE_KEYS) {
    const normalized = normalizeToken(localStorage.getItem(key))

    if (normalized) {
      return normalized
    }
  }

  return null
}

function readProfileFromStorage(): Record<string, unknown> | null {
  for (const key of PROFILE_STORAGE_KEYS) {
    const parsed = parseProfileValue(localStorage.getItem(key))

    if (parsed) {
      return parsed
    }
  }

  return null
}

function emitAuthChanged(): void {
  if (typeof window === 'undefined') {
    return
  }

  window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME))
}

function syncReactiveSessionFromStorage(): void {
  if (typeof window === 'undefined') {
    return
  }

  merTokenRef.value = readTokenFromStorage()
  merProfileRef.value = readProfileFromStorage()
}

function bindStorageListener(): void {
  if (typeof window === 'undefined' || hasBoundStorageListener) {
    return
  }

  hasBoundStorageListener = true

  window.addEventListener('storage', (event) => {
    if (!event.key) {
      syncReactiveSessionFromStorage()
      return
    }

    if (TOKEN_STORAGE_KEYS.includes(event.key as (typeof TOKEN_STORAGE_KEYS)[number])) {
      syncReactiveSessionFromStorage()
      return
    }

    if (PROFILE_STORAGE_KEYS.includes(event.key as (typeof PROFILE_STORAGE_KEYS)[number])) {
      syncReactiveSessionFromStorage()
    }
  })
}

if (typeof window !== 'undefined') {
  syncReactiveSessionFromStorage()
  bindStorageListener()
}

export function getMerApiToken(): string | null {
  if (typeof window === 'undefined') {
    return null
  }

  return readTokenFromStorage()
}

export function getMerAdminProfile<T = Record<string, unknown>>(): T | null {
  if (typeof window === 'undefined') {
    return null
  }

  return (readProfileFromStorage() as T | null) ?? null
}

export function setMerApiSession(token: string, profile?: unknown): void {
  if (typeof window === 'undefined') {
    return
  }

  const normalizedToken = normalizeToken(token)

  if (!normalizedToken) {
    clearMerApiSession()
    return
  }

  for (const key of TOKEN_STORAGE_KEYS) {
    localStorage.setItem(key, normalizedToken)
  }

  let normalizedProfile: Record<string, unknown> | null = null

  if (profile && typeof profile === 'object') {
    const serializedProfile = JSON.stringify(profile)

    for (const key of PROFILE_STORAGE_KEYS) {
      localStorage.setItem(key, serializedProfile)
    }

    normalizedProfile = profile as Record<string, unknown>
  } else {
    for (const key of PROFILE_STORAGE_KEYS) {
      localStorage.removeItem(key)
    }
  }

  merTokenRef.value = normalizedToken
  merProfileRef.value = normalizedProfile
  emitAuthChanged()
}

export function clearMerApiSession(): void {
  if (typeof window === 'undefined') {
    return
  }

  for (const key of TOKEN_STORAGE_KEYS) {
    localStorage.removeItem(key)
  }

  for (const key of PROFILE_STORAGE_KEYS) {
    localStorage.removeItem(key)
  }

  merTokenRef.value = null
  merProfileRef.value = null
  emitAuthChanged()
}

export function useMerAuthSession() {
  return {
    token: readonly(merTokenRef),
    profile: readonly(merProfileRef),
    isAuthenticated: computed(() => merTokenRef.value !== null),
  }
}

export function syncMerAuthSession(): void {
  syncReactiveSessionFromStorage()
}

export function subscribeMerAuthChange(handler: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined
  }

  const listener = () => handler()
  window.addEventListener(AUTH_EVENT_NAME, listener)

  return () => {
    window.removeEventListener(AUTH_EVENT_NAME, listener)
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
  const token = merTokenRef.value || getMerApiToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (
    error: AxiosError<{
      message?: string
      errors?: Record<string, string[]>
    }>
  ) => {
    const status = error.response?.status
    const message = error.response?.data?.message
    const validationErrors = error.response?.data?.errors
    const firstValidationMessage = validationErrors
      ? Object.values(validationErrors).find((messages) => Array.isArray(messages) && messages.length > 0)?.[0]
      : undefined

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

    if (firstValidationMessage) {
      ElMessage.error(firstValidationMessage)
      return Promise.reject(error)
    }

    if (message) {
      ElMessage.error(message)
    }

    return Promise.reject(error)
  }
)

export default apiClient
