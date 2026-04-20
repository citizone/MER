import { defineStore } from 'pinia'
import { loginAdmin } from '@/services/mer-api'

const TOKEN_STORAGE_KEY = 'mer.admin.access_token'
const ADMIN_STORAGE_KEY = 'mer.admin.profile'

interface AdminProfile {
  id: number
  email: string
  full_name: string
  role: string
  status: string
}

interface AuthState {
  token: string
  admin: AdminProfile | null
  loading: boolean
  error: string
}

export const useAuthStore = defineStore('mer-auth', {
  state: (): AuthState => ({
    token: '',
    admin: null,
    loading: false,
    error: '',
  }),
  getters: {
    isAuthenticated: (state) => state.token !== '',
    adminLabel: (state) => state.admin?.full_name || state.admin?.email || 'MER Admin',
  },
  actions: {
    hydrate(): void {
      this.token = String(localStorage.getItem(TOKEN_STORAGE_KEY) || '').trim()

      const raw = localStorage.getItem(ADMIN_STORAGE_KEY)

      if (!raw) {
        this.admin = null
        return
      }

      try {
        const parsed = JSON.parse(raw)
        this.admin = parsed && typeof parsed === 'object' ? (parsed as AdminProfile) : null
      } catch {
        this.admin = null
      }
    },
    async login(email: string, password: string): Promise<void> {
      this.loading = true
      this.error = ''

      try {
        const payload = await loginAdmin(email, password)
        this.token = String(payload.token || '').trim()
        this.admin = payload.admin || null

        localStorage.setItem(TOKEN_STORAGE_KEY, this.token)
        localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(this.admin))
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'MER admin login failed'
        throw error
      } finally {
        this.loading = false
      }
    },
    logout(): void {
      this.token = ''
      this.admin = null
      this.error = ''
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      localStorage.removeItem(ADMIN_STORAGE_KEY)
    },
  },
})
