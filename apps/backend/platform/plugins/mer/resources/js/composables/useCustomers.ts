import { ref, watch } from 'vue'
import { merApi } from '../api/client'
import { usePagination, useFilters, useLoading } from './useCommon'
import type { MerCustomer } from '../types'

export function useCustomers() {
  const customers = ref<MerCustomer[]>([])
  const { currentPage, perPage, updateMeta, goToPage } = usePagination()
  const { filters, updateFilter, resetFilters } = useFilters()
  const { loading, error, startLoading, stopLoading, setError } = useLoading()

  const fetchCustomers = async () => {
    startLoading()
    try {
      const response = await merApi.getCustomers({
        ...filters.value,
        page: currentPage.value,
        per_page: perPage.value,
      })
      customers.value = response.data as MerCustomer[]
      if (response.meta) {
        updateMeta(response.meta)
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không thể tải danh sách khách hàng')
    } finally {
      stopLoading()
    }
  }

  const createCustomer = async (payload: Partial<MerCustomer>) => {
    startLoading()
    try {
      await merApi.createCustomer(payload)
      await fetchCustomers()
      return true
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không thể tạo khách hàng')
      return false
    } finally {
      stopLoading()
    }
  }

  const updateCustomer = async (id: number, payload: Partial<MerCustomer>) => {
    startLoading()
    try {
      await merApi.updateCustomer(id, payload)
      await fetchCustomers()
      return true
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không thể cập nhật khách hàng')
      return false
    } finally {
      stopLoading()
    }
  }

  const deleteCustomer = async (id: number) => {
    startLoading()
    try {
      await merApi.deleteCustomer(id)
      await fetchCustomers()
      return true
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không thể xóa khách hàng')
      return false
    } finally {
      stopLoading()
    }
  }

  watch([currentPage, filters], () => {
    fetchCustomers()
  }, { deep: true })

  return {
    customers,
    loading,
    error,
    currentPage,
    perPage,
    filters,
    fetchCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    updateFilter,
    resetFilters,
    goToPage,
  }
}
