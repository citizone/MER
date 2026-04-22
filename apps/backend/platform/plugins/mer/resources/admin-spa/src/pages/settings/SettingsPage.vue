<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Cấu Hình Hệ Thống MER</h1>
          <p class="mer-hero__subtitle">
            Quản trị tham số vận hành, cấu hình thanh toán và cấu hình đơn hàng tập trung trong một màn hình.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" :loading="loading.payment || loading.order" @click="reloadAll">Làm mới</el-button>
          <el-button type="primary" :icon="Check" @click="saveWorkspace">Lưu cấu hình vận hành</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Payment Settings</div>
        <div class="mer-kpi__value">{{ paymentRows.length.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Order Settings</div>
        <div class="mer-kpi__value">{{ orderRows.length.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Cập nhật 24h</div>
        <div class="mer-kpi__value">{{ updatedIn24h.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Khóa cấu hình</div>
        <div class="mer-kpi__value">{{ totalConfigKeys.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="Vận hành" name="workspace">
        <el-row :gutter="14">
          <el-col :lg="12" :xs="24">
            <el-card class="mer-panel" shadow="never">
              <template #header><strong>Thông số nền</strong></template>
              <el-form label-width="200px">
                <el-form-item label="Múi giờ hệ thống">
                  <el-input v-model="workspace.timezone" placeholder="Asia/Ho_Chi_Minh" />
                </el-form-item>
                <el-form-item label="Tiền tệ mặc định">
                  <el-input v-model="workspace.defaultCurrency" placeholder="VND" />
                </el-form-item>
                <el-form-item label="Ngưỡng tồn kho thấp">
                  <el-input-number v-model="workspace.lowStockThreshold" :min="1" :max="999" style="width: 100%" />
                </el-form-item>
                <el-form-item label="Chu kỳ tự làm mới (giây)">
                  <el-input-number v-model="workspace.autoRefreshSeconds" :min="10" :max="3600" style="width: 100%" />
                </el-form-item>
              </el-form>
            </el-card>
          </el-col>

          <el-col :lg="12" :xs="24">
            <el-card class="mer-panel" shadow="never">
              <template #header><strong>Bảo mật & cảnh báo</strong></template>
              <el-form label-width="200px">
                <el-form-item label="Bật xác thực 2 lớp cho admin">
                  <el-switch v-model="workspace.requireTwoFactor" />
                </el-form-item>
                <el-form-item label="Thời gian hết hạn phiên (phút)">
                  <el-input-number v-model="workspace.sessionExpiryMinutes" :min="15" :max="1440" style="width: 100%" />
                </el-form-item>
                <el-form-item label="Email nhận cảnh báo">
                  <el-input v-model="workspace.alertEmail" placeholder="ops@company.com" />
                </el-form-item>
                <el-form-item label="Nhận cảnh báo thanh toán lỗi">
                  <el-switch v-model="workspace.notifyPaymentIssue" />
                </el-form-item>
                <el-form-item label="Nhận cảnh báo đơn hàng treo">
                  <el-switch v-model="workspace.notifyStuckOrders" />
                </el-form-item>
              </el-form>
            </el-card>
          </el-col>
        </el-row>
      </el-tab-pane>

      <el-tab-pane label="Payment Settings" name="payment">
        <el-card class="mer-panel" shadow="never">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="paymentQuery.search"
                :prefix-icon="Search"
                clearable
                style="width: 280px"
                placeholder="Tìm theo key hoặc mô tả"
                @input="debouncedPaymentSearch"
              />
            </div>
            <div class="mer-toolbar__right">
              <el-button type="primary" :icon="Plus" @click="openCreate('payment')">Thêm setting</el-button>
            </div>
          </div>

          <el-table :data="pagedPaymentRows" stripe border @sort-change="handlePaymentSort">
            <el-table-column prop="key" label="Key" min-width="260" sortable="custom" show-overflow-tooltip />
            <el-table-column label="Value" min-width="320">
              <template #default="{ row }">
                <code class="json-inline">{{ compactJson(row.value) }}</code>
              </template>
            </el-table-column>
            <el-table-column prop="description" label="Description" min-width="220" sortable="custom" />
            <el-table-column prop="updated_at" label="Cập nhật" width="170" sortable>
              <template #default="{ row }">{{ formatDate(row.updated_at) }}</template>
            </el-table-column>
            <el-table-column label="Thao tác" width="170" fixed="right">
              <template #default="{ row }">
                <el-space>
                  <el-button link type="info" @click="openView('payment', row)">Xem</el-button>
                  <el-button link type="primary" @click="openEdit('payment', row)">Sửa</el-button>
                </el-space>
              </template>
            </el-table-column>
          </el-table>

          <div class="table-pagination">
            <el-pagination
              v-model:current-page="paymentPagination.page"
              v-model:page-size="paymentPagination.perPage"
              :page-sizes="[10, 20, 50, 100]"
              :total="filteredPaymentRows.length"
              layout="total, sizes, prev, pager, next, jumper"
            />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Order Settings" name="order">
        <el-card class="mer-panel" shadow="never">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="orderQuery.search"
                :prefix-icon="Search"
                clearable
                style="width: 280px"
                placeholder="Tìm theo key hoặc mô tả"
                @input="debouncedOrderSearch"
              />
            </div>
            <div class="mer-toolbar__right">
              <el-button type="primary" :icon="Plus" @click="openCreate('order')">Thêm setting</el-button>
            </div>
          </div>

          <el-table :data="pagedOrderRows" stripe border @sort-change="handleOrderSort">
            <el-table-column prop="key" label="Key" min-width="260" sortable="custom" show-overflow-tooltip />
            <el-table-column label="Value" min-width="320">
              <template #default="{ row }">
                <code class="json-inline">{{ compactJson(row.value) }}</code>
              </template>
            </el-table-column>
            <el-table-column prop="description" label="Description" min-width="220" sortable="custom" />
            <el-table-column prop="updated_at" label="Cập nhật" width="170" sortable>
              <template #default="{ row }">{{ formatDate(row.updated_at) }}</template>
            </el-table-column>
            <el-table-column label="Thao tác" width="170" fixed="right">
              <template #default="{ row }">
                <el-space>
                  <el-button link type="info" @click="openView('order', row)">Xem</el-button>
                  <el-button link type="primary" @click="openEdit('order', row)">Sửa</el-button>
                </el-space>
              </template>
            </el-table-column>
          </el-table>

          <div class="table-pagination">
            <el-pagination
              v-model:current-page="orderPagination.page"
              v-model:page-size="orderPagination.perPage"
              :page-sizes="[10, 20, 50, 100]"
              :total="filteredOrderRows.length"
              layout="total, sizes, prev, pager, next, jumper"
            />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog
      v-model="editor.visible"
      :title="editor.mode === 'create' ? 'Thêm cấu hình' : 'Cập nhật cấu hình'"
      width="760px"
      destroy-on-close
    >
      <el-form ref="editorFormRef" :model="editor.form" :rules="editorRules" label-width="130px">
        <el-form-item label="Phạm vi">
          <el-tag type="info" effect="plain">{{ editor.scope === 'payment' ? 'Payment Settings' : 'Order Settings' }}</el-tag>
        </el-form-item>
        <el-form-item label="Key" prop="key">
          <el-input v-model="editor.form.key" :disabled="editor.mode === 'edit'" />
        </el-form-item>
        <el-form-item label="Description">
          <el-input v-model="editor.form.description" />
        </el-form-item>
        <el-form-item label="Value (JSON)" prop="valueJson">
          <el-input v-model="editor.form.valueJson" type="textarea" :rows="10" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editor.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="loading.saving" @click="submitEditor">Lưu</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="viewer.visible" title="Chi tiết cấu hình" size="700px" destroy-on-close>
      <div v-if="viewer.item" class="detail-wrap">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="Phạm vi">
            {{ viewer.scope === 'payment' ? 'Payment Settings' : 'Order Settings' }}
          </el-descriptions-item>
          <el-descriptions-item label="Key">{{ viewer.item.key }}</el-descriptions-item>
          <el-descriptions-item label="Description">{{ viewer.item.description || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Updated At">{{ formatDate(viewer.item.updated_at) }}</el-descriptions-item>
        </el-descriptions>

        <el-divider />

        <h4 class="detail-title">JSON Value</h4>
        <el-input :model-value="prettyJson(viewer.item.value)" type="textarea" :rows="12" readonly />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { Check, Plus, Refresh, Search } from '@element-plus/icons-vue'
import { paymentApi } from '@/api/payments'
import { orderApi } from '@/api/orders'
import type { OrderSetting, PaymentSetting } from '@/types'

type Scope = 'payment' | 'order'
type SortOrder = 'ascending' | 'descending' | null

interface SortState {
  prop: string
  order: SortOrder
}

type SettingRow = PaymentSetting | OrderSetting

const WORKSPACE_STORAGE_KEY = 'mer.admin.workspace.settings'

const activeTab = ref<'workspace' | 'payment' | 'order'>('workspace')

const loading = reactive({
  payment: false,
  order: false,
  saving: false,
})

const workspace = reactive({
  timezone: 'Asia/Ho_Chi_Minh',
  defaultCurrency: 'VND',
  lowStockThreshold: 10,
  autoRefreshSeconds: 60,
  requireTwoFactor: false,
  sessionExpiryMinutes: 120,
  alertEmail: '',
  notifyPaymentIssue: true,
  notifyStuckOrders: true,
})

const paymentRows = ref<PaymentSetting[]>([])
const orderRows = ref<OrderSetting[]>([])

const paymentQuery = reactive({ search: '' })
const orderQuery = reactive({ search: '' })

const paymentSort = reactive<SortState>({ prop: 'updated_at', order: 'descending' })
const orderSort = reactive<SortState>({ prop: 'updated_at', order: 'descending' })

const paymentPagination = reactive({ page: 1, perPage: 20 })
const orderPagination = reactive({ page: 1, perPage: 20 })

const editor = reactive({
  visible: false,
  scope: 'payment' as Scope,
  mode: 'create' as 'create' | 'edit',
  form: {
    key: '',
    description: '',
    valueJson: '{}',
  },
})

const viewer = reactive({
  visible: false,
  scope: 'payment' as Scope,
  item: null as SettingRow | null,
})

const editorFormRef = ref()
const editorRules = {
  key: [{ required: true, message: 'Key là bắt buộc', trigger: 'blur' }],
  valueJson: [{ required: true, message: 'Value JSON là bắt buộc', trigger: 'blur' }],
}

const normalizeKeyword = (value: unknown) => String(value || '').toLowerCase().trim()

const compactJson = (value: unknown) => {
  try {
    return JSON.stringify(value || {})
  } catch {
    return '{}'
  }
}

const prettyJson = (value: unknown) => {
  try {
    return JSON.stringify(value || {}, null, 2)
  } catch {
    return '{}'
  }
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : '-'
}

const toComparable = (value: unknown) => {
  if (value === null || value === undefined) {
    return ''
  }

  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string') {
    const timestamp = dayjs(value).valueOf()
    if (!Number.isNaN(timestamp) && timestamp > 0) {
      return timestamp
    }

    const numeric = Number(value)
    if (!Number.isNaN(numeric) && value.trim() !== '') {
      return numeric
    }

    return value.toLowerCase()
  }

  return String(value).toLowerCase()
}

const sortRows = <T extends Record<string, any>>(rows: T[], sort: SortState): T[] => {
  if (!sort.prop || !sort.order) {
    return rows
  }

  const multiplier = sort.order === 'ascending' ? 1 : -1

  return [...rows].sort((left, right) => {
    const a = toComparable(left[sort.prop])
    const b = toComparable(right[sort.prop])

    if (a === b) {
      return 0
    }

    return a > b ? multiplier : -multiplier
  })
}

const filteredPaymentRows = computed(() => {
  const keyword = normalizeKeyword(paymentQuery.search)

  if (keyword === '') {
    return paymentRows.value
  }

  return paymentRows.value.filter((row) =>
    [row.key, row.description, compactJson(row.value)].some((value) => normalizeKeyword(value).includes(keyword))
  )
})

const filteredOrderRows = computed(() => {
  const keyword = normalizeKeyword(orderQuery.search)

  if (keyword === '') {
    return orderRows.value
  }

  return orderRows.value.filter((row) =>
    [row.key, row.description, compactJson(row.value)].some((value) => normalizeKeyword(value).includes(keyword))
  )
})

const sortedPaymentRows = computed(() => sortRows(filteredPaymentRows.value, paymentSort))
const sortedOrderRows = computed(() => sortRows(filteredOrderRows.value, orderSort))

const pagedPaymentRows = computed(() => {
  const start = (paymentPagination.page - 1) * paymentPagination.perPage
  return sortedPaymentRows.value.slice(start, start + paymentPagination.perPage)
})

const pagedOrderRows = computed(() => {
  const start = (orderPagination.page - 1) * orderPagination.perPage
  return sortedOrderRows.value.slice(start, start + orderPagination.perPage)
})

const updatedIn24h = computed(() => {
  const now = dayjs()
  const rows = [...paymentRows.value, ...orderRows.value]

  return rows.filter((row) => {
    if (!row.updated_at) {
      return false
    }

    const updatedAt = dayjs(row.updated_at)
    return updatedAt.isValid() && now.diff(updatedAt, 'hour') <= 24
  }).length
})

const totalConfigKeys = computed(() => paymentRows.value.length + orderRows.value.length)

const fetchPaymentSettings = async () => {
  loading.payment = true
  try {
    const list = await paymentApi.getSettings({ page: 1, per_page: 300 })
    paymentRows.value = list.items
  } finally {
    loading.payment = false
  }
}

const fetchOrderSettings = async () => {
  loading.order = true
  try {
    const list = await orderApi.getSettings({ page: 1, per_page: 300 })
    orderRows.value = list.items
  } finally {
    loading.order = false
  }
}

const reloadAll = async () => {
  await Promise.all([fetchPaymentSettings(), fetchOrderSettings()])
}

const saveWorkspace = () => {
  localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace))
  ElMessage.success('Đã lưu cấu hình vận hành hệ thống.')
}

const loadWorkspace = () => {
  try {
    const stored = localStorage.getItem(WORKSPACE_STORAGE_KEY)
    if (!stored) {
      return
    }

    const parsed = JSON.parse(stored)
    Object.assign(workspace, parsed)
  } catch {
    // Ignore invalid local data.
  }
}

const openCreate = (scope: Scope) => {
  editor.scope = scope
  editor.mode = 'create'
  editor.form.key = ''
  editor.form.description = ''
  editor.form.valueJson = '{}'
  editor.visible = true
}

const openEdit = (scope: Scope, row: SettingRow) => {
  editor.scope = scope
  editor.mode = 'edit'
  editor.form.key = row.key
  editor.form.description = row.description || ''
  editor.form.valueJson = prettyJson(row.value)
  editor.visible = true
}

const openView = (scope: Scope, row: SettingRow) => {
  viewer.scope = scope
  viewer.item = row
  viewer.visible = true
}

const submitEditor = async () => {
  await editorFormRef.value?.validate()
  loading.saving = true

  try {
    const parsed = JSON.parse(editor.form.valueJson || '{}')

    if (editor.scope === 'payment') {
      await paymentApi.saveSetting({
        key: editor.form.key,
        description: editor.form.description,
        value: parsed,
      })
      await fetchPaymentSettings()
    } else {
      await orderApi.saveSetting({
        key: editor.form.key,
        description: editor.form.description,
        value: parsed,
      })
      await fetchOrderSettings()
    }

    editor.visible = false
    ElMessage.success('Đã lưu cấu hình thành công.')
  } catch (error: any) {
    ElMessage.error(String(error?.message || 'Value JSON không hợp lệ.'))
  } finally {
    loading.saving = false
  }
}

const handlePaymentSort = ({ prop, order }: { prop: string; order: SortOrder }) => {
  paymentSort.prop = prop || ''
  paymentSort.order = order
}

const handleOrderSort = ({ prop, order }: { prop: string; order: SortOrder }) => {
  orderSort.prop = prop || ''
  orderSort.order = order
}

const debouncedPaymentSearch = debounce(() => {
  paymentPagination.page = 1
}, 320)

const debouncedOrderSearch = debounce(() => {
  orderPagination.page = 1
}, 320)

watch(
  () => filteredPaymentRows.value.length,
  () => {
    const maxPage = Math.max(1, Math.ceil(filteredPaymentRows.value.length / paymentPagination.perPage))
    if (paymentPagination.page > maxPage) {
      paymentPagination.page = maxPage
    }
  }
)

watch(
  () => filteredOrderRows.value.length,
  () => {
    const maxPage = Math.max(1, Math.ceil(filteredOrderRows.value.length / orderPagination.perPage))
    if (orderPagination.page > maxPage) {
      orderPagination.page = maxPage
    }
  }
)

onMounted(() => {
  loadWorkspace()
  reloadAll()
})
</script>

<style scoped>
.table-pagination {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}

.detail-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-title {
  margin: 0;
}
</style>
