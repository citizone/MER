<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="hero-breadcrumb">
        <el-breadcrumb separator="/">
          <el-breadcrumb-item>MER Admin</el-breadcrumb-item>
          <el-breadcrumb-item>Ecommerce</el-breadcrumb-item>
          <el-breadcrumb-item>Orders</el-breadcrumb-item>
        </el-breadcrumb>
      </div>

      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Orders Control Center</h1>
          <p class="mer-hero__subtitle">
            Trung tâm vận hành đơn hàng với CRUD đầy đủ, lọc thông minh, bulk actions, logs và settings.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="refreshAll">Reload toàn bộ</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreateOrder">Tạo đơn hàng</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng đơn hàng</div>
        <div class="mer-kpi__value">{{ summary.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đang xử lý</div>
        <div class="mer-kpi__value">{{ summary.processing.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Hoàn thành</div>
        <div class="mer-kpi__value">{{ summary.completed.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Doanh thu completed</div>
        <div class="mer-kpi__value">{{ formatCurrency(summary.revenue_completed) }}</div>
      </article>
    </section>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="Orders" name="orders">
        <el-card class="mer-panel" shadow="never">
          <MerDataTable
            title="Danh sách đơn hàng"
            note="Bảng vận hành cho phép tìm kiếm, lọc nâng cao, chọn nhiều dòng, cập nhật trạng thái nhanh và CRUD đầy đủ."
            :rows="orders"
            :columns="orderColumns"
            :filters="orderFilters"
            :loading="loading.orders"
            row-key="id"
            search-enabled
            search-placeholder="Tìm theo mã đơn, khách hàng, email, điện thoại"
            :search-value="orderState.search"
            :filter-values="orderState.filters"
            selection="multiple"
            :row-actions="orderRowActions"
            :bulk-actions="orderBulkActions"
            :pagination="orderPaginationView"
            :show-create="true"
            create-label="Tạo đơn hàng"
            :default-sort="{ prop: 'created_at', order: 'descending' }"
            @update:search-value="orderState.search = $event"
            @update:filter-values="handleOrderFilterModel"
            @query-change="handleOrderQueryChange"
            @page-change="handleOrderPageChange"
            @size-change="handleOrderSizeChange"
            @sort-change="handleOrderSortChange"
            @selection-change="handleOrderSelectionChange"
            @row-action="handleOrderRowAction"
            @bulk-action="handleOrderBulkAction"
            @refresh="fetchOrders"
            @create="openCreateOrder"
          >
            <template #cell-customer="{ row }">
              <div class="cell-main">
                <strong>{{ resolveCustomerName(row) }}</strong>
                <small>{{ resolveCustomerContact(row) }}</small>
              </div>
            </template>

            <template #cell-total="{ row }">
              {{ formatCurrency(Number(row.total || 0)) }}
            </template>

            <template #cell-shipping_method="{ row }">
              <span class="mer-status-pill is-info">{{ shippingMethodLabel(row.shipping_method) }}</span>
            </template>

            <template #cell-payment_status="{ row }">
              <el-select
                :model-value="row.payment_status || 'unpaid'"
                size="small"
                style="width: 130px"
                @change="updateInlinePaymentStatus(row, $event)"
              >
                <el-option v-for="status in paymentStatuses" :key="status" :label="status" :value="status" />
              </el-select>
            </template>

            <template #cell-status="{ row }">
              <el-select
                :model-value="row.status || 'pending'"
                size="small"
                style="width: 145px"
                @change="updateInlineOrderStatus(row, $event)"
              >
                <el-option v-for="status in orderStatuses" :key="status" :label="status" :value="status" />
              </el-select>
            </template>

            <template #cell-commission_status="{ row }">
              <span class="mer-status-pill" :class="commissionClass(String(row.commission_status || 'pending'))">
                {{ row.commission_status || 'pending' }}
              </span>
            </template>

            <template #cell-created_at="{ row }">
              {{ formatDate(row.created_at) }}
            </template>
          </MerDataTable>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Order Logs" name="logs">
        <el-card class="mer-panel" shadow="never">
          <MerDataTable
            title="Order Logs"
            note="Theo dõi timeline thao tác trên đơn hàng. Hỗ trợ lọc action/status, sort và xóa log."
            :rows="orderLogs"
            :columns="logColumns"
            :filters="logFilters"
            :loading="loading.logs"
            row-key="id"
            search-enabled
            search-placeholder="Tìm theo action, message, mã đơn"
            :search-value="logsState.search"
            :filter-values="logsState.filters"
            selection="multiple"
            :row-actions="logRowActions"
            :bulk-actions="logBulkActions"
            :pagination="logPaginationView"
            :show-create="false"
            @update:search-value="logsState.search = $event"
            @update:filter-values="handleLogFilterModel"
            @query-change="handleLogQueryChange"
            @page-change="handleLogPageChange"
            @size-change="handleLogSizeChange"
            @sort-change="handleLogSortChange"
            @selection-change="handleLogSelectionChange"
            @row-action="handleLogRowAction"
            @bulk-action="handleLogBulkAction"
            @refresh="fetchLogs"
          >
            <template #cell-status="{ row }">
              <span class="mer-status-pill" :class="statusClass(String(row.status || 'info'))">
                {{ row.status || '-' }}
              </span>
            </template>
            <template #cell-created_at="{ row }">
              {{ formatDate(row.created_at) }}
            </template>
          </MerDataTable>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Order Settings" name="settings">
        <el-card class="mer-panel" shadow="never">
          <MerDataTable
            title="Order Settings"
            note="Quản lý cấu hình module orders. Hỗ trợ tạo mới, sửa, xóa, lọc và sắp xếp."
            :rows="orderSettings"
            :columns="settingColumns"
            :filters="settingFilters"
            :loading="loading.settings"
            row-key="key"
            search-enabled
            search-placeholder="Tìm theo key hoặc description"
            :search-value="settingsState.search"
            :filter-values="settingsState.filters"
            selection="multiple"
            :row-actions="settingRowActions"
            :bulk-actions="settingBulkActions"
            :pagination="settingPaginationView"
            :show-create="true"
            create-label="Thêm setting"
            @update:search-value="settingsState.search = $event"
            @update:filter-values="handleSettingFilterModel"
            @query-change="handleSettingQueryChange"
            @page-change="handleSettingPageChange"
            @size-change="handleSettingSizeChange"
            @sort-change="handleSettingSortChange"
            @selection-change="handleSettingSelectionChange"
            @row-action="handleSettingRowAction"
            @bulk-action="handleSettingBulkAction"
            @refresh="fetchSettings"
            @create="openCreateSetting"
          >
            <template #cell-value="{ row }">
              <code class="json-inline">{{ compactJson(row.value) }}</code>
            </template>
            <template #cell-updated_at="{ row }">
              {{ formatDate(row.updated_at) }}
            </template>
          </MerDataTable>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-drawer v-model="detail.visible" :title="`Chi tiết ${detail.data?.order_code || 'đơn hàng'}`" size="62%">
      <div v-loading="detail.loading" class="detail-drawer">
        <template v-if="detail.data">
          <section class="detail-grid">
            <article class="detail-item">
              <label>Khách hàng</label>
              <strong>{{ detail.data.customer_name || '-' }}</strong>
              <span>{{ detail.data.customer_phone || '-' }}</span>
              <span>{{ detail.data.customer_email || '-' }}</span>
            </article>
            <article class="detail-item">
              <label>Trạng thái</label>
              <strong>{{ detail.data.status || '-' }}</strong>
              <span>Thanh toán: {{ detail.data.payment_status || '-' }}</span>
              <span>Vận chuyển: {{ detail.data.shipping_method || '-' }}</span>
            </article>
            <article class="detail-item">
              <label>Tổng thanh toán</label>
              <strong>{{ formatCurrency(Number(detail.data.total || 0)) }}</strong>
              <span>Sub total: {{ formatCurrency(Number(detail.data.sub_total || 0)) }}</span>
              <span>Discount: {{ formatCurrency(Number(detail.data.discount || 0)) }}</span>
            </article>
            <article class="detail-item">
              <label>Địa chỉ giao hàng</label>
              <strong>{{ detail.data.shipping_address_text || '-' }}</strong>
              <span>{{ detail.data.note || 'Không có ghi chú' }}</span>
            </article>
          </section>

          <el-table :data="detail.data.items || []" stripe border>
            <el-table-column prop="product_name" label="Sản phẩm" min-width="220" />
            <el-table-column prop="product_sku" label="SKU" width="140" />
            <el-table-column prop="qty" label="SL" width="80" align="center" />
            <el-table-column label="Đơn giá" width="150" align="right">
              <template #default="{ row }">{{ formatCurrency(Number(row.price || 0)) }}</template>
            </el-table-column>
            <el-table-column label="Thành tiền" width="170" align="right">
              <template #default="{ row }">{{ formatCurrency(Number(row.sub_total || 0)) }}</template>
            </el-table-column>
          </el-table>
        </template>
      </div>
    </el-drawer>

    <el-dialog v-model="editDialog.visible" title="Cập nhật đơn hàng" width="520px">
      <el-form label-width="130px">
        <el-form-item label="Mã đơn">
          <el-input :model-value="editDialog.order_code" disabled />
        </el-form-item>
        <el-form-item label="Trạng thái đơn">
          <el-select v-model="editDialog.status" style="width: 100%">
            <el-option v-for="status in orderStatuses" :key="status" :label="status" :value="status" />
          </el-select>
        </el-form-item>
        <el-form-item label="Thanh toán">
          <el-select v-model="editDialog.payment_status" style="width: 100%">
            <el-option v-for="status in paymentStatuses" :key="status" :label="status" :value="status" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="loading.updatingOrder" @click="submitEditOrder">Cập nhật</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="createDialog.visible" title="Tạo đơn hàng mới" width="980px" top="4vh">
      <el-form label-width="140px">
        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="Khách hàng" required>
              <el-input v-model="createForm.customer_name" placeholder="Nguyễn Văn A" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Điện thoại" required>
              <el-input v-model="createForm.customer_phone" placeholder="090..." />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Email">
              <el-input v-model="createForm.customer_email" placeholder="abc@email.com" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Địa chỉ giao hàng" required>
              <el-input v-model="createForm.shipping_address" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="Vận chuyển">
              <el-select v-model="createForm.shipping_method" style="width: 100%">
                <el-option label="delivery" value="delivery" />
                <el-option label="store_pickup" value="store_pickup" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="Phí ship">
              <el-input-number v-model="createForm.shipping_fee" :min="0" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="Phương thức TT" required>
              <el-input v-model="createForm.payment_method" placeholder="COD/Bank transfer..." />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Coupon code">
              <el-input v-model="createForm.coupon_code" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Referral code">
              <el-input v-model="createForm.referral_code" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Ghi chú">
          <el-input v-model="createForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>

      <div class="create-items-head">
        <strong>Sản phẩm trong đơn</strong>
        <el-button type="primary" plain :icon="Plus" @click="addCreateItem">Thêm dòng</el-button>
      </div>
      <el-table :data="createForm.items" border stripe>
        <el-table-column label="Tên sản phẩm" min-width="260">
          <template #default="{ row }">
            <el-input v-model="row.product_name" placeholder="Tên sản phẩm" />
          </template>
        </el-table-column>
        <el-table-column label="SKU" width="150">
          <template #default="{ row }">
            <el-input v-model="row.product_sku" />
          </template>
        </el-table-column>
        <el-table-column label="SL" width="90">
          <template #default="{ row }">
            <el-input-number v-model="row.qty" :min="1" controls-position="right" style="width: 100%" />
          </template>
        </el-table-column>
        <el-table-column label="Đơn giá" width="160">
          <template #default="{ row }">
            <el-input-number v-model="row.price" :min="0" controls-position="right" style="width: 100%" />
          </template>
        </el-table-column>
        <el-table-column label="Thành tiền" width="170" align="right">
          <template #default="{ row }">
            {{ formatCurrency(Number(row.qty || 0) * Number(row.price || 0)) }}
          </template>
        </el-table-column>
        <el-table-column label="Thao tác" width="110">
          <template #default="{ $index }">
            <el-button link type="danger" :disabled="createForm.items.length <= 1" @click="removeCreateItem($index)">
              Xóa
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="create-summary">
        <div>Sub total: <strong>{{ formatCurrency(createSubTotal) }}</strong></div>
        <div>Tổng tạm tính: <strong>{{ formatCurrency(createGrandTotal) }}</strong></div>
      </div>

      <template #footer>
        <el-button @click="createDialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="loading.creatingOrder" @click="submitCreateOrder">Tạo đơn</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="settingDialog.visible" :title="settingDialog.mode === 'create' ? 'Thêm setting' : 'Sửa setting'" width="720px">
      <el-form label-width="120px">
        <el-form-item label="Key" required>
          <el-input v-model="settingDialog.form.key" :disabled="settingDialog.mode === 'edit'" />
        </el-form-item>
        <el-form-item label="Description">
          <el-input v-model="settingDialog.form.description" />
        </el-form-item>
        <el-form-item label="Value (JSON)" required>
          <el-input v-model="settingDialog.form.valueJson" type="textarea" :rows="8" />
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
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import MerDataTable from '@/components/common/MerDataTable.vue'
import { orderApi } from '@/api/orders'
import type { Filter, MerListResult, Order, OrderLog, OrderSetting, TableColumn } from '@/types'

type SortOrder = 'asc' | 'desc' | ''
type AnyRow = Record<string, any>
type ActionType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

interface TableRowAction {
  key: string
  label: string
  type?: ActionType
  link?: boolean
}

interface TableBulkAction {
  key: string
  label: string
  type?: ActionType
}

const activeTab = ref<'orders' | 'logs' | 'settings'>('orders')

const loading = reactive({
  orders: false,
  logs: false,
  settings: false,
  creatingOrder: false,
  updatingOrder: false,
  savingSetting: false,
})

const summary = reactive({
  total: 0,
  pending: 0,
  processing: 0,
  completed: 0,
  canceled: 0,
  paid: 0,
  unpaid: 0,
  revenue_completed: 0,
  revenue_paid: 0,
})

const orders = ref<Order[]>([])
const orderLogs = ref<OrderLog[]>([])
const orderSettings = ref<OrderSetting[]>([])

const selectedOrderRows = ref<Order[]>([])
const selectedLogRows = ref<OrderLog[]>([])
const selectedSettingRows = ref<OrderSetting[]>([])

const orderStatuses = ['pending', 'confirmed', 'processing', 'shipping', 'completed', 'canceled']
const paymentStatuses = ['unpaid', 'paid', 'refunded']
const commissionStatuses = ['pending', 'approved', 'canceled', 'not_applicable']

const orderState = reactive({
  search: '',
  filters: {} as Record<string, unknown>,
  sortBy: 'created_at',
  sortOrder: 'desc' as SortOrder,
  page: 1,
  perPage: 20,
  total: 0,
})

const logsState = reactive({
  search: '',
  filters: {} as Record<string, unknown>,
  sortBy: 'created_at',
  sortOrder: 'desc' as SortOrder,
  page: 1,
  perPage: 20,
  total: 0,
})

const settingsState = reactive({
  search: '',
  filters: {} as Record<string, unknown>,
  sortBy: 'key',
  sortOrder: 'asc' as SortOrder,
  page: 1,
  perPage: 20,
  total: 0,
})

const detail = reactive({
  visible: false,
  loading: false,
  data: null as AnyRow | null,
})

const editDialog = reactive({
  visible: false,
  id: 0,
  order_code: '',
  status: 'pending',
  payment_status: 'unpaid',
})

const createDialog = reactive({
  visible: false,
})

const createForm = reactive({
  customer_name: '',
  customer_phone: '',
  customer_email: '',
  shipping_address: '',
  shipping_method: 'delivery' as 'delivery' | 'store_pickup',
  shipping_fee: 20000,
  payment_method: '',
  coupon_code: '',
  referral_code: '',
  note: '',
  items: [
    {
      product_name: '',
      product_sku: '',
      qty: 1,
      price: 0,
    },
  ] as Array<{
    product_name: string
    product_sku: string
    qty: number
    price: number
  }>,
})

const settingDialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  form: {
    key: '',
    description: '',
    valueJson: '{}',
  },
})

const orderColumns: TableColumn[] = [
  { key: 'id', prop: 'id', label: 'ID', width: 74, sortable: true, required: true },
  { key: 'order_code', prop: 'order_code', label: 'Mã đơn', width: 150, sortable: true, required: true },
  { key: 'customer', prop: 'customer.name', label: 'Khách hàng', minWidth: 230, required: true },
  { key: 'shipping_method', prop: 'shipping_method', label: 'Vận chuyển', width: 140, sortable: true },
  { key: 'total', prop: 'total', label: 'Tổng tiền', width: 180, align: 'right', sortable: true, required: true },
  { key: 'payment_status', prop: 'payment_status', label: 'Thanh toán', width: 150, sortable: true, required: true },
  { key: 'status', prop: 'status', label: 'Trạng thái', width: 170, sortable: true, required: true },
  { key: 'commission_status', prop: 'commission_status', label: 'Hoa hồng', width: 150, sortable: true, defaultVisible: false },
  { key: 'created_at', prop: 'created_at', label: 'Ngày tạo', width: 175, sortable: true, required: true },
]

const orderFilters: Filter[] = [
  {
    key: 'status',
    label: 'Trạng thái đơn',
    type: 'select',
    options: orderStatuses.map((status) => ({ label: status, value: status })),
    clearable: true,
  },
  {
    key: 'payment_status',
    label: 'Thanh toán',
    type: 'select',
    options: paymentStatuses.map((status) => ({ label: status, value: status })),
    clearable: true,
  },
  {
    key: 'shipping_method',
    label: 'Vận chuyển',
    type: 'select',
    advanced: true,
    options: [
      { label: 'delivery', value: 'delivery' },
      { label: 'store_pickup', value: 'store_pickup' },
    ],
    clearable: true,
  },
  {
    key: 'commission_status',
    label: 'Hoa hồng',
    type: 'select',
    advanced: true,
    options: commissionStatuses.map((status) => ({ label: status, value: status })),
    clearable: true,
  },
  {
    key: 'created_range',
    label: 'Ngày tạo',
    type: 'daterange',
    advanced: true,
    width: 320,
  },
]

const logColumns: TableColumn[] = [
  { key: 'id', prop: 'id', label: 'ID', width: 80, sortable: true, required: true },
  { key: 'order_id', prop: 'order_id', label: 'Order ID', width: 110, sortable: true },
  { key: 'action', prop: 'action', label: 'Action', minWidth: 180, sortable: true, required: true },
  { key: 'status', prop: 'status', label: 'Status', width: 120, sortable: true, required: true },
  { key: 'message', prop: 'message', label: 'Message', minWidth: 280, showOverflowTooltip: true, required: true },
  { key: 'created_at', prop: 'created_at', label: 'Thời gian', width: 170, sortable: true, required: true },
]

const logFilters: Filter[] = [
  { key: 'status', label: 'Status', type: 'select', options: [
    { label: 'success', value: 'success' },
    { label: 'warning', value: 'warning' },
    { label: 'error', value: 'error' },
  ], clearable: true },
  { key: 'action', label: 'Action', type: 'input', clearable: true },
  { key: 'order_id', label: 'Order ID', type: 'number', advanced: true, width: 180 },
]

const settingColumns: TableColumn[] = [
  { key: 'key', prop: 'key', label: 'Key', minWidth: 260, sortable: true, required: true },
  { key: 'value', prop: 'value', label: 'Value', minWidth: 320, showOverflowTooltip: true, required: true },
  { key: 'description', prop: 'description', label: 'Description', minWidth: 240, sortable: true },
  { key: 'updated_at', prop: 'updated_at', label: 'Cập nhật', width: 170, sortable: true, required: true },
]

const settingFilters: Filter[] = [
  { key: 'include_reserved', label: 'Include reserved', type: 'switch', advanced: true },
]

const orderRowActions: TableRowAction[] = [
  { key: 'view', label: 'View', type: 'primary', link: true },
  { key: 'edit', label: 'Edit', type: 'warning', link: true },
  { key: 'delete', label: 'Delete', type: 'danger', link: true },
]

const orderBulkActions: TableBulkAction[] = [
  { key: 'mark_processing', label: 'Set processing', type: 'warning' },
  { key: 'mark_completed', label: 'Set completed', type: 'success' },
  { key: 'mark_canceled', label: 'Set canceled', type: 'danger' },
  { key: 'delete', label: 'Delete selected', type: 'danger' },
]

const logRowActions: TableRowAction[] = [
  { key: 'delete', label: 'Delete', type: 'danger', link: true },
]

const logBulkActions: TableBulkAction[] = [
  { key: 'delete', label: 'Delete selected', type: 'danger' },
]

const settingRowActions: TableRowAction[] = [
  { key: 'edit', label: 'Edit', type: 'primary', link: true },
  { key: 'delete', label: 'Delete', type: 'danger', link: true },
]

const settingBulkActions: TableBulkAction[] = [
  { key: 'delete', label: 'Delete selected', type: 'danger' },
]

const orderPaginationView = computed(() => ({
  page: orderState.page,
  perPage: orderState.perPage,
  total: orderState.total,
  pageSizes: [10, 20, 50, 100],
}))

const logPaginationView = computed(() => ({
  page: logsState.page,
  perPage: logsState.perPage,
  total: logsState.total,
  pageSizes: [10, 20, 50, 100],
}))

const settingPaginationView = computed(() => ({
  page: settingsState.page,
  perPage: settingsState.perPage,
  total: settingsState.total,
  pageSizes: [10, 20, 50, 100],
}))

const createSubTotal = computed(() =>
  createForm.items.reduce((total, item) => total + Number(item.qty || 0) * Number(item.price || 0), 0)
)

const createGrandTotal = computed(() => createSubTotal.value + Number(createForm.shipping_fee || 0))

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const compactJson = (value: unknown): string => {
  try {
    return JSON.stringify(value ?? {}, null, 0)
  } catch {
    return '{}'
  }
}

const toText = (value: unknown): string => String(value || '').trim()

const toDateRange = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return []
  }

  return value.map((item) => String(item || '')).filter(Boolean)
}

const resolveCustomerName = (row: AnyRow): string => {
  const customerName = toText(row.customer?.name)
  if (customerName !== '') {
    return customerName
  }

  return toText(row.customer_name) || '-'
}

const resolveCustomerContact = (row: AnyRow): string => {
  const phone = toText(row.customer?.phone || row.customer_phone)
  const email = toText(row.customer?.email || row.customer_email)
  return [phone, email].filter(Boolean).join(' • ') || '-'
}

const shippingMethodLabel = (method?: string): string => {
  if (method === 'store_pickup') {
    return 'Nhận tại cửa hàng'
  }

  return 'Giao hàng'
}

const statusClass = (status: string): string => {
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

const commissionClass = (status: string): string => {
  if (status === 'approved') {
    return 'is-success'
  }
  if (status === 'canceled') {
    return 'is-danger'
  }
  if (status === 'not_applicable') {
    return 'is-info'
  }
  return 'is-warning'
}

const fetchOrderStats = async () => {
  try {
    const stats = await orderApi.getStats()
    Object.assign(summary, {
      total: Number(stats.total || 0),
      pending: Number(stats.pending || 0),
      processing: Number(stats.processing || 0),
      completed: Number(stats.completed || 0),
      canceled: Number(stats.canceled || 0),
      paid: Number(stats.paid || 0),
      unpaid: Number(stats.unpaid || 0),
      revenue_completed: Number(stats.revenue_completed || 0),
      revenue_paid: Number(stats.revenue_paid || 0),
    })
  } catch {
    Object.assign(summary, {
      total: 0,
      pending: 0,
      processing: 0,
      completed: 0,
      canceled: 0,
      paid: 0,
      unpaid: 0,
      revenue_completed: 0,
      revenue_paid: 0,
    })
  }
}

const fetchOrders = async () => {
  loading.orders = true

  try {
    const createdRange = toDateRange(orderState.filters.created_range)

    const result: MerListResult<Order> = await orderApi.getAll({
      page: orderState.page,
      per_page: orderState.perPage,
      search: orderState.search || undefined,
      status: toText(orderState.filters.status) || undefined,
      payment_status: toText(orderState.filters.payment_status) || undefined,
      shipping_method: toText(orderState.filters.shipping_method) || undefined,
      commission_status: toText(orderState.filters.commission_status) || undefined,
      created_from: createdRange[0] || undefined,
      created_to: createdRange[1] || undefined,
      sort_by: orderState.sortBy || undefined,
      sort_order: orderState.sortOrder || undefined,
    })

    orders.value = result.items
    orderState.page = result.page
    orderState.perPage = result.per_page
    orderState.total = result.total
  } finally {
    loading.orders = false
  }
}

const fetchLogs = async () => {
  loading.logs = true

  try {
    const result = await orderApi.getLogs({
      page: logsState.page,
      per_page: logsState.perPage,
      search: logsState.search || undefined,
      action: toText(logsState.filters.action) || undefined,
      status: toText(logsState.filters.status) || undefined,
      order_id: Number(logsState.filters.order_id || 0) || undefined,
      sort_by: logsState.sortBy || undefined,
      sort_order: logsState.sortOrder || undefined,
    })

    orderLogs.value = result.items
    logsState.page = result.page
    logsState.perPage = result.per_page
    logsState.total = result.total
  } finally {
    loading.logs = false
  }
}

const fetchSettings = async () => {
  loading.settings = true

  try {
    const result = await orderApi.getSettings({
      page: settingsState.page,
      per_page: settingsState.perPage,
      search: settingsState.search || undefined,
      include_reserved: Boolean(settingsState.filters.include_reserved),
      sort_by: settingsState.sortBy || undefined,
      sort_order: settingsState.sortOrder || undefined,
    })

    orderSettings.value = result.items
    settingsState.page = result.page
    settingsState.perPage = result.per_page
    settingsState.total = result.total
  } finally {
    loading.settings = false
  }
}

const refreshAll = async () => {
  await Promise.all([fetchOrderStats(), fetchOrders(), fetchLogs(), fetchSettings()])
}

const handleOrderFilterModel = (filters: Record<string, unknown>) => {
  orderState.filters = { ...filters }
}

const handleOrderQueryChange = async (payload: { search: string; filters: Record<string, unknown> }) => {
  orderState.search = payload.search
  orderState.filters = { ...payload.filters }
  orderState.page = 1
  await fetchOrders()
}

const handleOrderPageChange = async (page: number) => {
  orderState.page = page
  await fetchOrders()
}

const handleOrderSizeChange = async (size: number) => {
  orderState.perPage = size
  orderState.page = 1
  await fetchOrders()
}

const handleOrderSortChange = async (payload: { prop: string; order: SortOrder }) => {
  orderState.sortBy = payload.prop || 'created_at'
  orderState.sortOrder = payload.order || 'desc'
  await fetchOrders()
}

const handleOrderSelectionChange = (rows: AnyRow[]) => {
  selectedOrderRows.value = rows as Order[]
}

const updateInlineOrderStatus = async (row: AnyRow, status: unknown) => {
  const nextStatus = String(status || '')
  if (nextStatus === '' || nextStatus === row.status) {
    return
  }

  loading.updatingOrder = true
  try {
    await orderApi.updateStatus(Number(row.id), {
      status: nextStatus,
      payment_status: String(row.payment_status || 'unpaid') as 'unpaid' | 'paid' | 'refunded',
    })
    ElMessage.success(`Đã cập nhật trạng thái đơn ${row.order_code}`)
    await Promise.all([fetchOrders(), fetchOrderStats()])
  } finally {
    loading.updatingOrder = false
  }
}

const updateInlinePaymentStatus = async (row: AnyRow, paymentStatus: unknown) => {
  const nextPaymentStatus = String(paymentStatus || '')
  if (nextPaymentStatus === '' || nextPaymentStatus === row.payment_status) {
    return
  }

  loading.updatingOrder = true
  try {
    await orderApi.updateStatus(Number(row.id), {
      status: String(row.status || 'pending'),
      payment_status: nextPaymentStatus as 'unpaid' | 'paid' | 'refunded',
    })
    ElMessage.success(`Đã cập nhật thanh toán cho ${row.order_code}`)
    await Promise.all([fetchOrders(), fetchOrderStats()])
  } finally {
    loading.updatingOrder = false
  }
}

const openOrderDetail = async (row: AnyRow) => {
  detail.visible = true
  detail.loading = true
  detail.data = null

  try {
    detail.data = await orderApi.getById(Number(row.id))
  } finally {
    detail.loading = false
  }
}

const openOrderEdit = (row: AnyRow) => {
  editDialog.visible = true
  editDialog.id = Number(row.id)
  editDialog.order_code = String(row.order_code || '')
  editDialog.status = String(row.status || 'pending')
  editDialog.payment_status = String(row.payment_status || 'unpaid')
}

const submitEditOrder = async () => {
  if (!editDialog.id) {
    return
  }

  loading.updatingOrder = true
  try {
    await orderApi.updateStatus(editDialog.id, {
      status: editDialog.status,
      payment_status: editDialog.payment_status as 'unpaid' | 'paid' | 'refunded',
    })
    ElMessage.success('Đã cập nhật đơn hàng')
    editDialog.visible = false
    await Promise.all([fetchOrders(), fetchOrderStats()])
  } finally {
    loading.updatingOrder = false
  }
}

const deleteOrder = async (row: AnyRow) => {
  await ElMessageBox.confirm(`Xóa đơn ${row.order_code}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await orderApi.delete(Number(row.id))
  ElMessage.success('Đã xóa đơn hàng')
  await Promise.all([fetchOrders(), fetchOrderStats()])
}

const handleOrderRowAction = async (payload: { key: string; row: AnyRow }) => {
  if (payload.key === 'view') {
    await openOrderDetail(payload.row)
    return
  }

  if (payload.key === 'edit') {
    openOrderEdit(payload.row)
    return
  }

  if (payload.key === 'delete') {
    await deleteOrder(payload.row)
  }
}

const handleOrderBulkAction = async (payload: { key: string; rows: AnyRow[] }) => {
  if (!payload.rows.length) {
    return
  }

  const ids = payload.rows.map((row) => Number(row.id)).filter((id) => Number.isFinite(id) && id > 0)
  if (!ids.length) {
    return
  }

  if (payload.key === 'delete') {
    await ElMessageBox.confirm(`Xóa ${ids.length} đơn hàng đã chọn?`, 'Xác nhận', {
      type: 'warning',
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy',
    })

    for (const id of ids) {
      await orderApi.delete(id)
    }

    ElMessage.success(`Đã xóa ${ids.length} đơn hàng`)
    await Promise.all([fetchOrders(), fetchOrderStats()])
    return
  }

  const statusMap: Record<string, string> = {
    mark_processing: 'processing',
    mark_completed: 'completed',
    mark_canceled: 'canceled',
  }

  const nextStatus = statusMap[payload.key]
  if (!nextStatus) {
    return
  }

  for (const row of payload.rows) {
    await orderApi.updateStatus(Number(row.id), {
      status: nextStatus,
      payment_status: String(row.payment_status || 'unpaid') as 'unpaid' | 'paid' | 'refunded',
    })
  }

  ElMessage.success(`Đã cập nhật ${ids.length} đơn hàng -> ${nextStatus}`)
  await Promise.all([fetchOrders(), fetchOrderStats()])
}

const resetCreateForm = () => {
  Object.assign(createForm, {
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    shipping_address: '',
    shipping_method: 'delivery',
    shipping_fee: 20000,
    payment_method: '',
    coupon_code: '',
    referral_code: '',
    note: '',
  })

  createForm.items = [
    {
      product_name: '',
      product_sku: '',
      qty: 1,
      price: 0,
    },
  ]
}

const openCreateOrder = () => {
  resetCreateForm()
  createDialog.visible = true
}

const addCreateItem = () => {
  createForm.items.push({
    product_name: '',
    product_sku: '',
    qty: 1,
    price: 0,
  })
}

const removeCreateItem = (index: number) => {
  if (createForm.items.length <= 1) {
    return
  }
  createForm.items.splice(index, 1)
}

const submitCreateOrder = async () => {
  if (toText(createForm.customer_name) === '' || toText(createForm.customer_phone) === '' || toText(createForm.shipping_address) === '') {
    ElMessage.warning('Vui lòng nhập đủ thông tin khách hàng và địa chỉ giao hàng.')
    return
  }

  if (toText(createForm.payment_method) === '') {
    ElMessage.warning('Vui lòng nhập phương thức thanh toán.')
    return
  }

  const items = createForm.items
    .map((item) => ({
      product_name: toText(item.product_name),
      product_sku: toText(item.product_sku) || null,
      qty: Number(item.qty || 0),
      price: Number(item.price || 0),
    }))
    .filter((item) => item.product_name !== '' && item.qty > 0)

  if (!items.length) {
    ElMessage.warning('Đơn hàng cần ít nhất 1 dòng sản phẩm hợp lệ.')
    return
  }

  loading.creatingOrder = true
  try {
    await orderApi.create({
      customer_name: createForm.customer_name.trim(),
      customer_phone: createForm.customer_phone.trim(),
      customer_email: toText(createForm.customer_email) || null,
      shipping_address: createForm.shipping_address.trim(),
      shipping_method: createForm.shipping_method,
      shipping_fee: Number(createForm.shipping_fee || 0),
      payment_method: createForm.payment_method.trim(),
      coupon_code: toText(createForm.coupon_code) || null,
      referral_code: toText(createForm.referral_code) || null,
      note: toText(createForm.note) || null,
      items,
    })

    ElMessage.success('Đã tạo đơn hàng mới')
    createDialog.visible = false
    await Promise.all([fetchOrders(), fetchOrderStats()])
  } finally {
    loading.creatingOrder = false
  }
}

const handleLogFilterModel = (filters: Record<string, unknown>) => {
  logsState.filters = { ...filters }
}

const handleLogQueryChange = async (payload: { search: string; filters: Record<string, unknown> }) => {
  logsState.search = payload.search
  logsState.filters = { ...payload.filters }
  logsState.page = 1
  await fetchLogs()
}

const handleLogPageChange = async (page: number) => {
  logsState.page = page
  await fetchLogs()
}

const handleLogSizeChange = async (size: number) => {
  logsState.perPage = size
  logsState.page = 1
  await fetchLogs()
}

const handleLogSortChange = async (payload: { prop: string; order: SortOrder }) => {
  logsState.sortBy = payload.prop || 'created_at'
  logsState.sortOrder = payload.order || 'desc'
  await fetchLogs()
}

const handleLogSelectionChange = (rows: AnyRow[]) => {
  selectedLogRows.value = rows as OrderLog[]
}

const removeLog = async (id: number) => {
  await orderApi.deleteLog(id)
  ElMessage.success('Đã xóa order log')
}

const handleLogRowAction = async (payload: { key: string; row: AnyRow }) => {
  if (payload.key !== 'delete') {
    return
  }

  await ElMessageBox.confirm(`Xóa log #${payload.row.id}?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  await removeLog(Number(payload.row.id))
  await fetchLogs()
}

const handleLogBulkAction = async (payload: { key: string; rows: AnyRow[] }) => {
  if (payload.key !== 'delete' || !payload.rows.length) {
    return
  }

  await ElMessageBox.confirm(`Xóa ${payload.rows.length} log đã chọn?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  for (const row of payload.rows) {
    await removeLog(Number(row.id))
  }

  ElMessage.success(`Đã xóa ${payload.rows.length} log`)
  await fetchLogs()
}

const handleSettingFilterModel = (filters: Record<string, unknown>) => {
  settingsState.filters = { ...filters }
}

const handleSettingQueryChange = async (payload: { search: string; filters: Record<string, unknown> }) => {
  settingsState.search = payload.search
  settingsState.filters = { ...payload.filters }
  settingsState.page = 1
  await fetchSettings()
}

const handleSettingPageChange = async (page: number) => {
  settingsState.page = page
  await fetchSettings()
}

const handleSettingSizeChange = async (size: number) => {
  settingsState.perPage = size
  settingsState.page = 1
  await fetchSettings()
}

const handleSettingSortChange = async (payload: { prop: string; order: SortOrder }) => {
  settingsState.sortBy = payload.prop || 'key'
  settingsState.sortOrder = payload.order || 'asc'
  await fetchSettings()
}

const handleSettingSelectionChange = (rows: AnyRow[]) => {
  selectedSettingRows.value = rows as OrderSetting[]
}

const openCreateSetting = () => {
  settingDialog.mode = 'create'
  settingDialog.visible = true
  settingDialog.form = {
    key: '',
    description: '',
    valueJson: '{}',
  }
}

const openEditSetting = (row: AnyRow) => {
  settingDialog.mode = 'edit'
  settingDialog.visible = true
  settingDialog.form = {
    key: String(row.key || ''),
    description: String(row.description || ''),
    valueJson: JSON.stringify(row.value || {}, null, 2),
  }
}

const submitSetting = async () => {
  if (toText(settingDialog.form.key) === '') {
    ElMessage.warning('Key là bắt buộc.')
    return
  }

  loading.savingSetting = true
  try {
    const parsed = JSON.parse(settingDialog.form.valueJson || '{}')
    await orderApi.saveSetting({
      key: settingDialog.form.key.trim(),
      description: toText(settingDialog.form.description) || null,
      value: parsed,
    })
    ElMessage.success('Đã lưu order setting')
    settingDialog.visible = false
    await fetchSettings()
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'JSON value không hợp lệ'
    ElMessage.error(message)
  } finally {
    loading.savingSetting = false
  }
}

const deleteSetting = async (key: string) => {
  await orderApi.deleteSetting(key)
  ElMessage.success(`Đã xóa setting ${key}`)
}

const handleSettingRowAction = async (payload: { key: string; row: AnyRow }) => {
  if (payload.key === 'edit') {
    openEditSetting(payload.row)
    return
  }

  if (payload.key === 'delete') {
    const key = String(payload.row.key || '')
    await ElMessageBox.confirm(`Xóa setting ${key}?`, 'Xác nhận', {
      type: 'warning',
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy',
    })
    await deleteSetting(key)
    await fetchSettings()
  }
}

const handleSettingBulkAction = async (payload: { key: string; rows: AnyRow[] }) => {
  if (payload.key !== 'delete' || !payload.rows.length) {
    return
  }

  await ElMessageBox.confirm(`Xóa ${payload.rows.length} setting đã chọn?`, 'Xác nhận', {
    type: 'warning',
    confirmButtonText: 'Xóa',
    cancelButtonText: 'Hủy',
  })

  for (const row of payload.rows) {
    await deleteSetting(String(row.key || ''))
  }

  await fetchSettings()
}

onMounted(() => {
  refreshAll()
})
</script>

<style scoped>
.hero-breadcrumb {
  margin-bottom: 10px;
}

.detail-drawer {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.detail-item {
  border: 1px solid var(--mer-border);
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: #fff;
}

.detail-item label {
  font-size: 0.78rem;
  color: var(--mer-text-soft);
}

.detail-item strong {
  color: var(--mer-text);
}

.detail-item span {
  color: var(--mer-text-muted);
  font-size: 0.82rem;
}

.create-items-head {
  margin: 4px 0 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.create-summary {
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 20px;
  color: var(--mer-text-muted);
}

@media (max-width: 1024px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
