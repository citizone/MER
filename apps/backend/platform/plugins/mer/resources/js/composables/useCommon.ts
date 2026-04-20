import { ref, computed, Ref } from 'vue'
import type { FilterOptions, PaginationMeta } from '../types'

export function usePagination(initialPerPage: number = 15) {
  const currentPage = ref(1)
  const perPage = ref(initialPerPage)
  const total = ref(0)
  const lastPage = ref(1)

  const meta = computed<PaginationMeta>(() => ({
    current_page: currentPage.value,
    from: (currentPage.value - 1) * perPage.value + 1,
    last_page: lastPage.value,
    per_page: perPage.value,
    to: Math.min(currentPage.value * perPage.value, total.value),
    total: total.value,
  }))

  const updateMeta = (newMeta: PaginationMeta) => {
    currentPage.value = newMeta.current_page
    perPage.value = newMeta.per_page
    total.value = newMeta.total
    lastPage.value = newMeta.last_page
  }

  const goToPage = (page: number) => {
    if (page >= 1 && page <= lastPage.value) {
      currentPage.value = page
    }
  }

  const nextPage = () => goToPage(currentPage.value + 1)
  const prevPage = () => goToPage(currentPage.value - 1)

  return {
    currentPage,
    perPage,
    total,
    lastPage,
    meta,
    updateMeta,
    goToPage,
    nextPage,
    prevPage,
  }
}

export function useFilters() {
  const filters = ref<FilterOptions>({
    search: '',
    status: '',
    role: '',
    date_from: '',
    date_to: '',
    sort_by: 'created_at',
    sort_order: 'desc',
    page: 1,
    per_page: 15,
  })

  const resetFilters = () => {
    filters.value = {
      search: '',
      status: '',
      role: '',
      date_from: '',
      date_to: '',
      sort_by: 'created_at',
      sort_order: 'desc',
      page: 1,
      per_page: 15,
    }
  }

  const updateFilter = (key: keyof FilterOptions, value: any) => {
    filters.value[key] = value as never
    filters.value.page = 1 // Reset to first page when filter changes
  }

  const getActiveFilters = computed(() => {
    return Object.entries(filters.value)
      .filter(([key, value]) => value && !['page', 'per_page', 'sort_by', 'sort_order'].includes(key))
      .map(([key, value]) => ({ key, value }))
  })

  return {
    filters,
    resetFilters,
    updateFilter,
    getActiveFilters,
  }
}

export function useLoading() {
  const loading = ref(false)
  const error = ref<string | null>(null)

  const startLoading = () => {
    loading.value = true
    error.value = null
  }

  const stopLoading = () => {
    loading.value = false
  }

  const setError = (message: string) => {
    error.value = message
    loading.value = false
  }

  const clearError = () => {
    error.value = null
  }

  return {
    loading,
    error,
    startLoading,
    stopLoading,
    setError,
    clearError,
  }
}

export function useDebounce<T>(value: Ref<T>, delay: number = 500) {
  const debouncedValue = ref(value.value) as Ref<T>
  let timeout: ReturnType<typeof setTimeout>

  const updateValue = () => {
    clearTimeout(timeout)
    timeout = setTimeout(() => {
      debouncedValue.value = value.value
    }, delay)
  }

  return {
    debouncedValue,
    updateValue,
  }
}
