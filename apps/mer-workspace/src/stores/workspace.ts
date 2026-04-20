import { defineStore } from 'pinia'

interface WorkspaceState {
  loading: boolean
  error: string
  success: string
}

export const useWorkspaceStore = defineStore('mer-workspace', {
  state: (): WorkspaceState => ({
    loading: false,
    error: '',
    success: '',
  }),
  actions: {
    setLoading(value: boolean): void {
      this.loading = value
    },
    setError(value: string): void {
      this.error = value
      if (value !== '') {
        this.success = ''
      }
    },
    setSuccess(value: string): void {
      this.success = value
      if (value !== '') {
        this.error = ''
      }
    },
    clearMessages(): void {
      this.error = ''
      this.success = ''
    },
  },
})
