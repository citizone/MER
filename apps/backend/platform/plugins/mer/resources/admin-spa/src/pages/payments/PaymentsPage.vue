<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Thanh toán MER</h1>
          <p class="mer-hero__subtitle">
            Quản trị phương thức thanh toán và transaction theo API MER; hỗ trợ bật/tắt phương thức và cập nhật trạng thái giao dịch.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="refreshAll">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreateMethod">Thêm phương thức</el-button>
        </div>
      </div>
    </section>

    <el-tabs v-model="tab">
      <el-tab-pane label="Payment Methods" name="methods">
        <el-card class="mer-panel" shadow="never">
          <el-table v-loading="loading.methods" :data="methods" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="name" label="Tên" min-width="180" />
            <el-table-column prop="code" label="Code" width="180" />
            <el-table-column label="Mặc định" width="120" align="center">
              <template #default="{ row }">
                <el-tag :type="row.is_default ? 'success' : 'info'">{{ row.is_default ? 'Yes' : 'No' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Kích hoạt" width="140" align="center">
              <template #default="{ row }">
                <el-switch :model-value="row.is_enabled" @change="(value) => toggleMethod(row, Boolean(value))" />
              </template>
            </el-table-column>
            <el-table-column label="Thao tác" width="160" fixed="right">
              <template #default="{ row }">
                <el-space>
                  <el-button link type="primary" @click="openEditMethod(row)">Sửa</el-button>
                  <el-button link type="danger" @click="removeMethod(row)">Xóa</el-button>
                </el-space>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Transactions" name="transactions">
        <el-card class="mer-panel" shadow="never">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="transactionQuery.search"
                :prefix-icon="Search"
                placeholder="Tìm theo order code"
                style="width: 280px"
                clearable
                @input="debouncedTransactionSearch"
              />
              <el-select
                v-model="transactionQuery.status"
                placeholder="Status"
                clearable
                style="width: 170px"
                @change="fetchTransactions"
              >
                <el-option label="pending" value="pending" />
                <el-option label="processing" value="processing" />
                <el-option label="completed" value="completed" />
                <el-option label="paid" value="paid" />
                <el-option label="failed" value="failed" />
                <el-option label="cancelled" value="cancelled" />
              </el-select>
            </div>
          </div>

          <el-table v-loading="loading.transactions" :data="transactions" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="order_code" label="Order" width="150" />
            <el-table-column label="Phương thức" min-width="180">
              <template #default="{ row }">
                {{ row.payment_method?.name || '-' }}
              </template>
            </el-table-column>
            <el-table-column label="Số tiền" width="170" align="right">
              <template #default="{ row }">{{ formatCurrency(row.amount) }}</template>
            </el-table-column>
            <el-table-column prop="currency" label="Currency" width="110" />
            <el-table-column label="Status" width="180">
              <template #default="{ row }">
                <el-select
                  :model-value="row.status"
                  size="small"
                  @change="(value) => updateTransactionStatus(row, String(value))"
                >
                  <el-option label="pending" value="pending" />
                  <el-option label="processing" value="processing" />
                  <el-option label="completed" value="completed" />
                  <el-option label="paid" value="paid" />
                  <el-option label="failed" value="failed" />
                  <el-option label="cancelled" value="cancelled" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="Ngày tạo" width="170">
              <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog
      v-model="methodDialog.visible"
      :title="methodDialog.mode === 'create' ? 'Thêm phương thức thanh toán' : 'Sửa phương thức thanh toán'"
      width="640px"
    >
      <el-form ref="methodFormRef" :model="methodForm" :rules="methodRules" label-width="120px">
        <el-form-item label="Tên" prop="name">
          <el-input v-model="methodForm.name" />
        </el-form-item>
        <el-form-item label="Code" prop="code">
          <el-input v-model="methodForm.code" />
        </el-form-item>
        <el-form-item label="Mô tả">
          <el-input v-model="methodForm.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="Mặc định">
          <el-switch v-model="methodForm.is_default" />
        </el-form-item>
        <el-form-item label="Kích hoạt">
          <el-switch v-model="methodForm.is_enabled" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="methodDialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="loading.savingMethod" @click="submitMethod">Lưu</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import { paymentApi } from '@/api/payments'
import type { PaymentMethod, PaymentTransaction } from '@/types'

const tab = ref('methods')

const loading = reactive({
  methods: false,
  transactions: false,
  savingMethod: false,
})

const methods = ref<PaymentMethod[]>([])
const transactions = ref<PaymentTransaction[]>([])

const transactionQuery = reactive({
  search: '',
  status: '',
})

const methodDialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  editingId: 0,
})

const methodFormRef = ref()
const methodForm = reactive({
  name: '',
  code: '',
  description: '',
  is_default: false,
  is_enabled: true,
})

const methodRules = {
  name: [{ required: true, message: 'Tên là bắt buộc', trigger: 'blur' }],
  code: [{ required: true, message: 'Code là bắt buộc', trigger: 'blur' }],
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const fetchMethods = async () => {
  loading.methods = true
  try {
    const list = await paymentApi.getMethods({ page: 1, per_page: 100 })
    methods.value = list.items
  } finally {
    loading.methods = false
  }
}

const fetchTransactions = async () => {
  loading.transactions = true
  try {
    const list = await paymentApi.getTransactions({
      page: 1,
      per_page: 100,
      search: transactionQuery.search,
      status: transactionQuery.status,
    })

    transactions.value = list.items
  } finally {
    loading.transactions = false
  }
}

const debouncedTransactionSearch = debounce(() => {
  fetchTransactions()
}, 450)

const refreshAll = async () => {
  await Promise.all([fetchMethods(), fetchTransactions()])
}

const resetMethodForm = () => {
  Object.assign(methodForm, {
    name: '',
    code: '',
    description: '',
    is_default: false,
    is_enabled: true,
  })
}

const openCreateMethod = () => {
  methodDialog.mode = 'create'
  methodDialog.editingId = 0
  resetMethodForm()
  methodDialog.visible = true
}

const openEditMethod = (row: PaymentMethod) => {
  methodDialog.mode = 'edit'
  methodDialog.editingId = row.id

  Object.assign(methodForm, {
    name: row.name,
    code: row.code,
    description: row.description || '',
    is_default: row.is_default,
    is_enabled: row.is_enabled,
  })

  methodDialog.visible = true
}

const submitMethod = async () => {
  await methodFormRef.value?.validate()
  loading.savingMethod = true

  try {
    if (methodDialog.mode === 'create') {
      await paymentApi.createMethod(methodForm)
      ElMessage.success('Đã thêm phương thức thanh toán')
    } else {
      await paymentApi.updateMethod(methodDialog.editingId, methodForm)
      ElMessage.success('Đã cập nhật phương thức thanh toán')
    }

    methodDialog.visible = false
    fetchMethods()
  } finally {
    loading.savingMethod = false
  }
}

const toggleMethod = async (row: PaymentMethod, value: boolean) => {
  await paymentApi.updateMethod(row.id, { is_enabled: value })
  ElMessage.success(`Phương thức ${row.name} đã ${value ? 'bật' : 'tắt'}`)
  fetchMethods()
}

const removeMethod = async (row: PaymentMethod) => {
  await ElMessageBox.confirm(`Xóa phương thức ${row.name}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await paymentApi.deleteMethod(row.id)
  ElMessage.success('Đã xóa phương thức')
  fetchMethods()
}

const updateTransactionStatus = async (row: PaymentTransaction, status: string) => {
  if (status === row.status) {
    return
  }

  await paymentApi.updateTransactionStatus(row.id, status as PaymentTransaction['status'])
  ElMessage.success(`Đã cập nhật transaction ${row.id}`)
  fetchTransactions()
}

onMounted(() => {
  refreshAll()
})
</script>
