<template>
  <div class="mer-customers">
    <div class="page-header">
      <h1>Quản lý khách hàng</h1>
      <button @click="showCreateModal = true" class="btn-primary">
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Thêm khách hàng
      </button>
    </div>

    <MerDataTable
      :columns="columns"
      :data="customers"
      :loading="loading"
      :pagination="meta"
      search-placeholder="Tìm kiếm theo tên, email, số điện thoại..."
      @search="handleSearch"
      @sort="handleSort"
      @page-change="goToPage"
    >
      <template #filters>
        <select v-model="filters.status" @change="updateFilter('status', filters.status)" class="filter-select">
          <option value="">Tất cả trạng thái</option>
          <option value="active">Hoạt động</option>
          <option value="inactive">Không hoạt động</option>
        </select>
        <select v-model="filters.role" @change="updateFilter('role', filters.role)" class="filter-select">
          <option value="">Tất cả vai trò</option>
          <option value="customer">Khách hàng</option>
          <option value="affiliate">Affiliate</option>
          <option value="admin">Admin</option>
        </select>
      </template>

      <template #cell-email="{ value }">
        <span class="email-cell">{{ value }}</span>
      </template>

      <template #cell-status="{ value }">
        <span class="status-badge" :class="value">
          {{ value === 'active' ? 'Hoạt động' : 'Không hoạt động' }}
        </span>
      </template>

      <template #cell-role="{ value }">
        <span class="role-badge" :class="value">
          {{ getRoleLabel(value) }}
        </span>
      </template>

      <template #cell-commission_balance="{ value }">
        <span class="currency">{{ formatCurrency(value) }}</span>
      </template>

      <template #rowActions="{ row }">
        <div class="row-actions">
          <button @click="handleEdit(row)" class="btn-icon" title="Sửa">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button @click="handleDelete(row)" class="btn-icon danger" title="Xóa">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </template>
    </MerDataTable>

    <!-- Create/Edit Modal -->
    <div v-if="showCreateModal || showEditModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-content">
        <div class="modal-header">
          <h2>{{ showEditModal ? 'Sửa khách hàng' : 'Thêm khách hàng mới' }}</h2>
          <button @click="closeModal" class="btn-close">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form @submit.prevent="handleSubmit" class="modal-body">
          <div class="form-grid">
            <div class="form-group">
              <label>Email *</label>
              <input v-model="formData.email" type="email" required />
            </div>
            <div class="form-group">
              <label>Số điện thoại</label>
              <input v-model="formData.phone_number" type="tel" />
            </div>
            <div class="form-group">
              <label>Họ *</label>
              <input v-model="formData.first_name" type="text" required />
            </div>
            <div class="form-group">
              <label>Tên *</label>
              <input v-model="formData.last_name" type="text" required />
            </div>
            <div class="form-group">
              <label>Vai trò</label>
              <select v-model="formData.role">
                <option value="customer">Khách hàng</option>
                <option value="affiliate">Affiliate</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div class="form-group">
              <label>Trạng thái</label>
              <select v-model="formData.status">
                <option value="active">Hoạt động</option>
                <option value="inactive">Không hoạt động</option>
              </select>
            </div>
            <div class="form-group full-width">
              <label>Địa chỉ</label>
              <input v-model="formData.address" type="text" />
            </div>
            <div class="form-group">
              <label>Thành phố</label>
              <input v-model="formData.city" type="text" />
            </div>
            <div class="form-group">
              <label>Quốc gia</label>
              <input v-model="formData.country" type="text" />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" @click="closeModal" class="btn-secondary">Hủy</button>
            <button type="submit" class="btn-primary" :disabled="loading">
              {{ loading ? 'Đang xử lý...' : (showEditModal ? 'Cập nhật' : 'Tạo mới') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import MerDataTable from '../components/MerDataTable.vue'
import { useCustomers } from '../composables/useCustomers'
import type { MerCustomer } from '../types'

const {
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
} = useCustomers()

const columns = [
  { key: 'id', label: 'ID', sortable: true },
  { key: 'email', label: 'Email', sortable: true },
  { key: 'first_name', label: 'Họ', sortable: true },
  { key: 'last_name', label: 'Tên', sortable: true },
  { key: 'phone_number', label: 'Số điện thoại' },
  { key: 'role', label: 'Vai trò' },
  { key: 'status', label: 'Trạng thái' },
  { key: 'commission_balance', label: 'Số dư hoa hồng', format: 'currency' },
]

const showCreateModal = ref(false)
const showEditModal = ref(false)
const editingCustomer = ref<MerCustomer | null>(null)

const formData = ref({
  email: '',
  first_name: '',
  last_name: '',
  phone_number: '',
  address: '',
  city: '',
  country: 'Việt Nam',
  role: 'customer',
  status: 'active',
})

const meta = ref({
  current_page: currentPage.value,
  from: 1,
  last_page: 1,
  per_page: perPage.value,
  to: 1,
  total: 0,
})

const handleSearch = (query: string) => {
  updateFilter('search', query)
}

const handleSort = (key: string, order: 'asc' | 'desc') => {
  updateFilter('sort_by', key)
  updateFilter('sort_order', order)
}

const handleEdit = (customer: MerCustomer) => {
  editingCustomer.value = customer
  formData.value = {
    email: customer.email,
    first_name: customer.first_name,
    last_name: customer.last_name,
    phone_number: customer.phone_number || '',
    address: customer.address || '',
    city: customer.city || '',
    country: customer.country || 'Việt Nam',
    role: customer.role,
    status: customer.status,
  }
  showEditModal.value = true
}

const handleDelete = async (customer: MerCustomer) => {
  if (confirm(`Bạn có chắc muốn xóa khách hàng ${customer.email}?`)) {
    const success = await deleteCustomer(customer.id)
    if (success) {
      alert('Xóa khách hàng thành công!')
    }
  }
}

const handleSubmit = async () => {
  if (showEditModal.value && editingCustomer.value) {
    const success = await updateCustomer(editingCustomer.value.id, formData.value)
    if (success) {
      alert('Cập nhật khách hàng thành công!')
      closeModal()
    }
  } else {
    const success = await createCustomer(formData.value)
    if (success) {
      alert('Tạo khách hàng thành công!')
      closeModal()
    }
  }
}

const closeModal = () => {
  showCreateModal.value = false
  showEditModal.value = false
  editingCustomer.value = null
  formData.value = {
    email: '',
    first_name: '',
    last_name: '',
    phone_number: '',
    address: '',
    city: '',
    country: 'Việt Nam',
    role: 'customer',
    status: 'active',
  }
}

const getRoleLabel = (role: string) => {
  const labels: Record<string, string> = {
    customer: 'Khách hàng',
    affiliate: 'Affiliate',
    admin: 'Admin',
    super_admin: 'Super Admin',
  }
  return labels[role] || role
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
}

onMounted(() => {
  fetchCustomers()
})
</script>

<style scoped>
.mer-customers {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.page-header h1 {
  font-size: 2rem;
  font-weight: 700;
  color: #111827;
}

.btn-primary {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 1.25rem;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary:hover {
  background: #2563eb;
}

.btn-primary svg {
  width: 1.25rem;
  height: 1.25rem;
}

.filter-select {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.875rem;
  cursor: pointer;
}

.email-cell {
  color: #3b82f6;
  font-weight: 500;
}

.status-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 500;
}

.status-badge.active {
  background: #d1fae5;
  color: #065f46;
}

.status-badge.inactive {
  background: #fee2e2;
  color: #991b1b;
}

.role-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 500;
  background: #e5e7eb;
  color: #374151;
}

.role-badge.affiliate {
  background: #dbeafe;
  color: #1e40af;
}

.role-badge.admin {
  background: #fef3c7;
  color: #92400e;
}

.currency {
  font-weight: 500;
  color: #059669;
}

.row-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
}

.btn-icon {
  padding: 0.5rem;
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-icon:hover {
  background: #f3f4f6;
}

.btn-icon.danger:hover {
  background: #fee2e2;
  color: #dc2626;
}

.btn-icon svg {
  width: 1.25rem;
  height: 1.25rem;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 8px;
  width: 90%;
  max-width: 600px;
  max-height: 90vh;
  overflow: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.modal-header h2 {
  font-size: 1.25rem;
  font-weight: 600;
  color: #111827;
}

.btn-close {
  padding: 0.5rem;
  background: transparent;
  border: none;
  cursor: pointer;
  color: #6b7280;
}

.btn-close:hover {
  color: #111827;
}

.btn-close svg {
  width: 1.5rem;
  height: 1.5rem;
}

.modal-body {
  padding: 1.5rem;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group.full-width {
  grid-column: 1 / -1;
}

.form-group label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #374151;
}

.form-group input,
.form-group select {
  padding: 0.625rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.875rem;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.5rem;
}

.btn-secondary {
  padding: 0.625rem 1.25rem;
  background: white;
  color: #374151;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-secondary:hover {
  background: #f9fafb;
}
</style>
