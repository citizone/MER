<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Đơn hàng MER</h1>
          <p class="mer-hero__subtitle">
            Theo dõi vòng đời đơn hàng, xử lý trạng thái nhanh và quản trị order logs/settings trong cùng trung tâm.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="refreshAll">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreateSetting">Thêm Order Setting</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng đơn</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Chờ xử lý</div>
        <div class="mer-kpi__value">{{ pendingCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Hoàn thành</div>
        <div class="mer-kpi__value">{{ completedCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đã hủy</div>
        <div class="mer-kpi__value">{{ canceledCount.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-tabs v-model="tab">
      <el-tab-pane label="Orders" name="orders">
        <el-card class="mer-panel" shadow="never">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="query.search"
                style="width: 280px"
                :prefix-icon="Search"
                clearable
                placeholder="Tìm theo mã đơn, khách hàng, điện thoại"
                @input="debouncedSearch"
              />

              <el-select v-model="query.status" placeholder="Trạng thái đơn" clearable style="width: 180px" @change="reloadOrders">
                <el-option v-for="status in orderStatuses" :key="status" :label="status" :value="status" />
              </el-select>

              <el-select
                v-model="query.payment_status"
                placeholder="Trạng thái thanh toán"
                clearable
                style="width: 190px"
                @change="reloadOrders"
              >
                <el-option label="unpaid" value="unpaid" />
                <el-option label="paid" value="paid" />
                <el-option label="refunded" value="refunded" />
              </el-select>
            </div>
          </div>

          <el-table v-loading="loading.orders" :data="orders" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="order_code" label="Mã đơn" width="145" />
            <el-table-column label="Khách hàng" min-width="200">
              <template #default="{ row }">
                <div class="cell-main">
                  <strong>{{ row.customer?.name || row.customer_name || '-' }}</strong>
                  <small>{{ row.customer?.phone || '-' }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="Tổng tiền" width="170" align="right">
              <template #default="{ row }">{{ formatCurrency(row.total) }}</template>
            </el-table-column>
            <el-table-column label="Thanh toán" width="130">
              <template #default="{ row }">
                <span class="mer-status-pill" :class="paymentClass(row.payment_status || 'unpaid')">
                  {{ row.payment_status || 'unpaid' }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="Trạng thái" width="180">
              <template #default="{ row }">
                <el-select :model-value="row.status" size="small" @change="handleOrderStatusChange(row, $event)">
                  <el-option v-for="status in orderStatuses" :key="status" :label="status" :value="status" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="Ngày tạo" width="170">
              <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
            </el-table-column>
          </el-table>

          <div class="table-pagination">
            <el-pagination
              v-model:current-page="pagination.page"
              v-model:page-size="pagination.per_page"
              :page-sizes="[10, 20, 50, 100]"
              :total="pagination.total"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="reloadOrders"
              @size-change="onOrderSizeChange"
            />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Order Logs" name="logs">
        <el-card class="mer-panel" shadow="never">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="logsQuery.action"
                :prefix-icon="Search"
                style="width: 220px"
                clearable
                placeholder="Lọc theo action"
                @input="debouncedLogsSearch"
              />
              <el-select v-model="logsQuery.status" clearable style="width: 150px" placeholder="Status" @change="fetchLogs">
                <el-option label="success" value="success" />
                <el-option label="warning" value="warning" />
                <el-option label="error" value="error" />
              </el-select>
              <el-input-number v-model="logsQuery.order_id" :min="0" controls-position="right" placeholder="Order ID" @change="fetchLogs" />
            </div>
          </div>

          <el-table v-loading="loading.logs" :data="orderLogs" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="order_id" label="Order ID" width="110" />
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

      <el-tab-pane label="Order Settings" name="settings">
        <el-card class="mer-panel" shadow="never">
          <el-table v-loading="loading.settings" :data="orderSettings" stripe border>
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
    </el-tabs>

    <el-dialog v-model="settingDialog.visible" title="Order Setting" width="760px">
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
import { computed, onMounted, reactive, ref } from 'vue'
import { Search, Refresh, Plus } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { orderApi } from '@/api/orders'
import type { MerListResult, Order, OrderLog, OrderSetting } from '@/types'

const tab = ref<'orders' | 'logs' | 'settings'>('orders')
const orderStatuses = ['pending', 'confirmed', 'processing', 'shipping', 'completed', 'canceled']

const loading = reactive({
  orders: false,
  logs: false,
  settings: false,
  savingSetting: false,
})

const orders = ref<Order[]>([])
const orderLogs = ref<OrderLog[]>([])
const orderSettings = ref<OrderSetting[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: '',
  payment_status: '',
})

const logsQuery = reactive({
  action: '',
  status: '',
  order_id: 0,
})

const settingDialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
})

const settingFormRef = ref()
const settingForm = reactive({
  key: '',
  description: '',
  valueJson: '{}',
})

const settingRules = {
  key: [{ required: true, message: 'Key là bắt buộc', trigger: 'blur' }],
  valueJson: [{ required: true, message: 'Value JSON là bắt buộc', trigger: 'blur' }],
}

const pendingCount = computed(() => orders.value.filter((row) => row.status === 'pending').length)
const completedCount = computed(() => orders.value.filter((row) => row.status === 'completed').length)
const canceledCount = computed(() => orders.value.filter((row) => ['canceled', 'cancelled'].includes(row.status)).length)

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const paymentClass = (status: string) => {
  if (status === 'paid') {
    return 'is-success'
  }

  if (status === 'refunded') {
    return 'is-danger'
  }

  return 'is-warning'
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

const toJson = (value: unknown) => {
  try {
    return JSON.stringify(value || {}, null, 0)
  } catch {
    return '{}'
  }
}

const fetchOrders = async () => {
  loading.orders = true

  try {
    const result: MerListResult<Order> = await orderApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status,
      payment_status: query.payment_status,
    })

    orders.value = result.items
    pagination.page = result.page
    pagination.per_page = result.per_page
    pagination.total = result.total
    pagination.last_page = result.last_page
  } finally {
    loading.orders = false
  }
}

const fetchLogs = async () => {
  loading.logs = true

  try {
    const result = await orderApi.getLogs({
      page: 1,
      per_page: 150,
      action: logsQuery.action,
      status: logsQuery.status,
      order_id: logsQuery.order_id > 0 ? logsQuery.order_id : undefined,
    })

    orderLogs.value = result.items
  } finally {
    loading.logs = false
  }
}

const fetchSettings = async () => {
  loading.settings = true

  try {
    const result = await orderApi.getSettings({ page: 1, per_page: 150 })
    orderSettings.value = result.items
  } finally {
    loading.settings = false
  }
}

const refreshAll = async () => {
  await Promise.all([fetchOrders(), fetchLogs(), fetchSettings()])
}

const reloadOrders = () => {
  fetchOrders()
}

const debouncedSearch = debounce(() => {
  pagination.page = 1
  fetchOrders()
}, 450)

const debouncedLogsSearch = debounce(() => {
  fetchLogs()
}, 450)

const onOrderSizeChange = () => {
  pagination.page = 1
  fetchOrders()
}

const updateStatus = async (row: Order, status: string) => {
  if (status === row.status) {
    return
  }

  await orderApi.updateStatus(row.id, status)
  ElMessage.success(`Đã cập nhật đơn ${row.order_code} -> ${status}`)
  fetchOrders()
}

const handleOrderStatusChange = async (row: Order, status: unknown) => {
  await updateStatus(row, String(status || ''))
}

const removeLog = async (id: number) => {
  await orderApi.deleteLog(id)
  ElMessage.success('Đã xóa log')
  fetchLogs()
}

const resetSettingForm = () => {
  Object.assign(settingForm, {
    key: '',
    description: '',
    valueJson: '{}',
  })
}

const openCreateSetting = () => {
  settingDialog.mode = 'create'
  resetSettingForm()
  settingDialog.visible = true
}

const openEditSetting = (row: OrderSetting) => {
  settingDialog.mode = 'edit'
  Object.assign(settingForm, {
    key: row.key,
    description: row.description || '',
    valueJson: JSON.stringify(row.value || {}, null, 2),
  })
  settingDialog.visible = true
}

const submitSetting = async () => {
  await settingFormRef.value?.validate()
  loading.savingSetting = true

  try {
    const value = JSON.parse(settingForm.valueJson || '{}')

    await orderApi.saveSetting({
      key: settingForm.key,
      value,
      description: settingForm.description || null,
    })

    ElMessage.success('Đã cập nhật order setting')
    settingDialog.visible = false
    fetchSettings()
  } catch (error: any) {
    ElMessage.error(String(error?.message || 'Value JSON không hợp lệ'))
  } finally {
    loading.savingSetting = false
  }
}

onMounted(() => {
  refreshAll()
})
</script>

<style scoped>
.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.cell-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-main small {
  color: var(--mer-text-muted);
}

.json-inline {
  display: inline-block;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
