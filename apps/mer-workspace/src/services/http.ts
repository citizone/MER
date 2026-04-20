import axios, { type AxiosError } from 'axios'

export interface MerWorkspaceBoot {
  apiBaseUrl: string
  adminBaseUrl: string
  routeName: string
  path: string
  initialModule: string
}

const DEFAULT_BOOT: MerWorkspaceBoot = {
  apiBaseUrl: '/api/v1/mer',
  adminBaseUrl: '/admin',
  routeName: '',
  path: '/',
  initialModule: 'workspace',
}

const TOKEN_STORAGE_KEY = 'mer.admin.access_token'

declare global {
  interface Window {
    __MER_WORKSPACE__?: Partial<MerWorkspaceBoot>
  }
}

function readRootBoot(): Partial<MerWorkspaceBoot> {
  const appNode = document.getElementById('mer-workspace-app')
  const raw = appNode?.dataset.merWorkspace

  if (!raw) {
    return {}
  }

  try {
    const parsed = JSON.parse(raw)

    return typeof parsed === 'object' && parsed !== null ? parsed : {}
  } catch {
    return {}
  }
}

export function getWorkspaceBoot(): MerWorkspaceBoot {
  const parsed = readRootBoot()
  const merged = {
    ...DEFAULT_BOOT,
    ...parsed,
  }

  window.__MER_WORKSPACE__ = merged

  return merged
}

const boot = getWorkspaceBoot()

export const http = axios.create({
  baseURL: boot.apiBaseUrl,
  timeout: 30000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

http.interceptors.request.use((config) => {
  const token = String(localStorage.getItem(TOKEN_STORAGE_KEY) || '').trim()

  if (token !== '') {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

function resolveErrorMessage(error: AxiosError<{ message?: string; errors?: Record<string, string[]> }>): string {
  const payload = error.response?.data

  if (payload?.errors && typeof payload.errors === 'object') {
    const firstErrorGroup = Object.values(payload.errors)[0]

    if (Array.isArray(firstErrorGroup) && firstErrorGroup.length > 0) {
      return String(firstErrorGroup[0])
    }
  }

  if (payload?.message) {
    return String(payload.message)
  }

  return error.message || 'MER API request failed'
}

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; errors?: Record<string, string[]> }>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }

    return Promise.reject(new Error(resolveErrorMessage(error)))
  }
)
