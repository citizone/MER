<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Thanh toán MER</h1>
          <p class="mer-hero__subtitle">
            Quản trị phương thức thanh toán, transaction, payment settings và payment logs trong cùng một trung tâm.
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
                <el-switch :model-value="row.is_enabled" @change="handleMethodToggle(row, $event)" />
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
              <template #default="{ row }">{{ row.payment_method?.name || '-' }}</template>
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
                  @change="handleTransactionStatusChange(row, $event)"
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

      <el-tab-pane label="Settings" name="settings">
        <el-card class="mer-panel" shadow="never">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-button type="primary" :icon="Plus" @click="openCreateSetting">Thêm setting</el-button>
            </div>
          </div>

          <el-table v-loading="loading.settings" :data="settings" stripe border>
            <el-table-column prop="key" label="Key" width="260" show-overflow-tooltip />
            <el-table-column label="Value" min-width="300" show-overflow-tooltip>
              <template #default="{ row }">
                <code class="json-inline">{{ toJson(row.value) }}</code>
              </template>
            </el-table-column>
            <el-table-column prop="description" label="Description" min-width="220" />
            <el-table-column label="Cập nhật" width="170">
              <template #default="{ row }">{{ formatDate(row.updated_at) }}</template>
            </el-table-column>
            <el-table-column label="Thao tác" width="120" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openEditSetting(row)">Sửa</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Logs" name="logs">
        <el-card class="mer-panel" shadow="never">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="logQuery.action"
                :prefix-icon="Search"
                style="width: 260px"
                clearable
                placeholder="Lọc theo action"
                @input="debouncedLogSearch"
              />
              <el-select
                v-model="logQuery.status"
                style="width: 160px"
                clearable
                placeholder="Status"
                @change="fetchLogs"
              >
                <el-option label="success" value="success" />
                <el-option label="warning" value="warning" />
                <el-option label="error" value="error" />
              </el-select>
            </div>
          </div>

          <el-table v-loading="loading.logs" :data="logs" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="action" label="Action" min-width="220" />
            <el-table-column label="Status" width="120">
              <template #default="{ row }">
                <span class="mer-status-pill" :class="statusClass(row.status)">{{ row.status || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="message" label="Message" min-width="260" show-overflow-tooltip />
            <el-table-column label="Thời gian" width="170">
              <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
            </el-table-column>
            <el-table-column label="Thao tác" width="110" fixed="right">
              <template #default="{ row }">
                <el-button link type="danger" @click="removeLog(row.id)">Xóa</el-button>
              </template>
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

    <el-dialog v-model="settingDialog.visible" title="Payment Setting" width="760px">
      <el-form ref="settingFormRef" :model="settingForm" :rules="settingRules" label-width="120px">
        <el-form-item label="Key" prop="key">
          <el-input v-model="settingForm.key" :disabled="settingDialog.mode === 'edit'" />
        </el-form-item>
        <el-form-item label="Description">
          <el-input v-model="settingForm.description" />
        </el-form-item>
        <el-form-item label="Value (JSON)" prop="valueJson">
          <el-input v-model="settingForm.valueJson" type="textarea" :rows="8" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="settingDialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="loading.savingSetting" @click="submitSetting">Lưu setting</el-button>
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
import type { PaymentLog, PaymentMethod, PaymentSetting, PaymentTransaction } from '@/types'

const tab = ref('methods')

const loading = reactive({
  methods: false,
  transactions: false,
  settings: false,
  logs: false,
  savingMethod: false,
  savingSetting: false,
})

const methods = ref<PaymentMethod[]>([])
const transactions = ref<PaymentTransaction[]>([])
const settings = ref<PaymentSetting[]>([])
const logs = ref<PaymentLog[]>([])

const transactionQuery = reactive({
  search: '',
  status: '',
})

const logQuery = reactive({
  action: '',
  status: '',
})

const methodDialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  editingId: 0,
})

const settingDialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
})

const methodFormRef = ref()
const settingFormRef = ref()

const methodForm = reactive({
  name: '',
  code: '',
  description: '',
  is_default: false,
  is_enabled: true,
})

const settingForm = reactive({
  key: '',
  description: '',
  valueJson: '{}',
})

const methodRules = {
  name: [{ required: true, message: 'Tên là bắt buộc', trigger: 'blur' }],
  code: [{ required: true, message: 'Code là bắt buộc', trigger: 'blur' }],
}

const settingRules = {
  key: [{ required: true, message: 'Key là bắt buộc', trigger: 'blur' }],
  valueJson: [{ required: true, message: 'Value JSON là bắt buộc', trigger: 'blur' }],
}

const statusClass = (status?: string | null) => {
  if (status === 'success') {
    return 'is-success'
  }

  if (status === 'warning') {
    return 'is-warning'
  }

  if (status === 'error') {
    return 'is-danger'
  }

  return 'is-info'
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

const toJson = (value: unknown) => {
  try {
    return JSON.stringify(value || {}, null, 0)
  } catch {
    return '{}'
  }
}

const fetchMethods = async () => {
  loading.methods = true
  try {
    const list = await paymentApi.getMethods({ page: 1, per_page: 200 })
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
      per_page: 120,
      search: transactionQuery.search,
      status: transactionQuery.status,
    })

    transactions.value = list.items
  } finally {
    loading.transactions = false
  }
}

const fetchSettings = async () => {
  loading.settings = true
  try {
    const list = await paymentApi.getSettings({ page: 1, per_page: 150 })
    settings.value = list.items
  } finally {
    loading.settings = false
  }
}

const fetchLogs = async () => {
  loading.logs = true
  try {
    const list = await paymentApi.getLogs({
      page: 1,
      per_page: 150,
      action: logQuery.action,
      status: logQuery.status,
    })

    logs.value = list.items
  } finally {
    loading.logs = false
  }
}

const debouncedTransactionSearch = debounce(() => {
  fetchTransactions()
}, 450)

const debouncedLogSearch = debounce(() => {
  fetchLogs()
}, 450)

const refreshAll = async () => {
  await Promise.all([fetchMethods(), fetchTransactions(), fetchSettings(), fetchLogs()])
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

const resetSettingForm = () => {
  Object.assign(settingForm, {
    key: '',
    description: '',
    valueJson: '{}',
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

const openCreateSetting = () => {
  settingDialog.mode = 'create'
  resetSettingForm()
  settingDialog.visible = true
}

const openEditSetting = (row: PaymentSetting) => {
  settingDialog.mode = 'edit'
  Object.assign(settingForm, {
    key: row.key,
    description: row.description || '',
    valueJson: JSON.stringify(row.value || {}, null, 2),
  })
  settingDialog.visible = true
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

const submitSetting = async () => {
  await settingFormRef.value?.validate()
  loading.savingSetting = true

  try {
    const value = JSON.parse(settingForm.valueJson || '{}')

    await paymentApi.saveSetting({
      key: settingForm.key,
      value,
      description: settingForm.description || null,
    })

    ElMessage.success('Đã cập nhật payment setting')
    settingDialog.visible = false
    fetchSettings()
  } catch (error: any) {
    ElMessage.error(String(error?.message || 'Value JSON không hợp lệ'))
  } finally {
    loading.savingSetting = false
  }
}

const toggleMethod = async (row: PaymentMethod, value: boolean) => {
  await paymentApi.updateMethod(row.id, { is_enabled: value })
  ElMessage.success(`Phương thức ${row.name} đã ${value ? 'bật' : 'tắt'}`)
  fetchMethods()
}

const handleMethodToggle = async (row: PaymentMethod, value: unknown) => {
  await toggleMethod(row, Boolean(value))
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

const removeLog = async (id: number) => {
  await paymentApi.deleteLog(id)
  ElMessage.success('Đã xóa log')
  fetchLogs()
}

const updateTransactionStatus = async (row: PaymentTransaction, status: string) => {
  if (status === row.status) {
    return
  }

  await paymentApi.updateTransactionStatus(row.id, status as PaymentTransaction['status'])
  ElMessage.success(`Đã cập nhật transaction ${row.id}`)
  fetchTransactions()
}

const handleTransactionStatusChange = async (row: PaymentTransaction, status: unknown) => {
  await updateTransactionStatus(row, String(status || ''))
}

onMounted(() => {
  refreshAll()
})
</script>

<style scoped>
.json-inline {
  display: inline-block;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
