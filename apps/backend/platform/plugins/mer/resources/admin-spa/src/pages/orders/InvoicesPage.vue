<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Invoice Center</h1>
          <p class="mer-hero__subtitle">
            Quản lý hóa đơn tập trung cho đối tác, đồng bộ trạng thái thanh toán và theo dõi dữ liệu xuất hóa đơn theo từng order.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">Tạo hóa đơn</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng hóa đơn</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Draft</div>
        <div class="mer-kpi__value">{{ draftCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Issued</div>
        <div class="mer-kpi__value">{{ issuedCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Paid</div>
        <div class="mer-kpi__value">{{ paidCount.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            style="width: 320px"
            :prefix-icon="Search"
            clearable
            placeholder="Tìm theo invoice, mã đơn, người mua, mã số thuế"
            @input="debouncedSearch"
          />

          <el-select
            v-model="query.status"
            placeholder="Trạng thái hóa đơn"
            clearable
            style="width: 220px"
            @change="reload"
          >
            <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="invoice_number" label="Invoice #" width="190" />
        <el-table-column prop="order_code" label="Mã đơn" width="150" />
        <el-table-column label="Người mua" min-width="240">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.buyer_name || '-' }}</strong>
              <small>{{ row.buyer_email || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="tax_code" label="Mã số thuế" width="150" show-overflow-tooltip />
        <el-table-column label="Tổng tiền" width="170" align="right">
          <template #default="{ row }">{{ formatCurrency(Number(row.total || 0)) }}</template>
        </el-table-column>
        <el-table-column label="Thanh toán" width="120">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="paymentClass(row.payment_status || 'unpaid')">
              {{ row.payment_status || 'unpaid' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Trạng thái" width="150">
          <template #default="{ row }">
            <el-select :model-value="row.status" size="small" @change="handleStatusQuick(row, $event)">
              <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="Ngày xuất" width="170">
          <template #default="{ row }">{{ formatDate(row.issued_at) }}</template>
        </el-table-column>
        <el-table-column label="Cập nhật" width="170">
          <template #default="{ row }">{{ formatDate(row.updated_at) }}</template>
        </el-table-column>
        <el-table-column label="Thao tác" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">Sửa</el-button>
            <el-button link type="danger" @click="removeInvoice(row)">Xóa</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.per_page"
          :page-sizes="[10, 20, 50, 100]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="reload"
          @size-change="onSizeChange"
        />
      </div>
    </el-card>

    <el-dialog v-model="createDialog.visible" title="Tạo hóa đơn" width="760px">
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="Đơn hàng">
          <el-select
            v-model="createForm.order_id"
            filterable
            remote
            clearable
            style="width: 100%"
            :loading="orderOptionsLoading"
            :remote-method="fetchOrderOptions"
            placeholder="Tìm theo mã đơn hoặc tên khách"
          >
            <el-option
              v-for="order in orderOptions"
              :key="order.id"
              :label="orderOptionLabel(order)"
              :value="order.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="Số hóa đơn (để trống để tự sinh)">
          <el-input v-model="createForm.invoice_number" maxlength="120" />
        </el-form-item>

        <el-form-item label="Tên đơn vị/Người mua">
          <el-input v-model="createForm.buyer_name" maxlength="255" />
        </el-form-item>

        <el-form-item label="Email người mua">
          <el-input v-model="createForm.buyer_email" maxlength="255" />
        </el-form-item>

        <el-form-item label="Địa chỉ xuất hóa đơn">
          <el-input v-model="createForm.buyer_address" type="textarea" :rows="3" maxlength="500" show-word-limit />
        </el-form-item>

        <el-form-item label="Mã số thuế">
          <el-input v-model="createForm.tax_code" maxlength="64" />
        </el-form-item>

        <el-form-item label="Ghi chú">
          <el-input v-model="createForm.note" type="textarea" :rows="3" maxlength="2000" show-word-limit />
        </el-form-item>

        <el-form-item label="Trạng thái">
          <el-select v-model="createForm.status" style="width: 220px">
            <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="createDialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="savingCreate" @click="submitCreate">Tạo hóa đơn</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="editDialog.visible" title="Cập nhật hóa đơn" width="760px">
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="Số hóa đơn">
          <el-input v-model="editForm.invoice_number" maxlength="120" />
        </el-form-item>

        <el-form-item label="Tên đơn vị/Người mua">
          <el-input v-model="editForm.buyer_name" maxlength="255" />
        </el-form-item>

        <el-form-item label="Email người mua">
          <el-input v-model="editForm.buyer_email" maxlength="255" />
        </el-form-item>

        <el-form-item label="Địa chỉ xuất hóa đơn">
          <el-input v-model="editForm.buyer_address" type="textarea" :rows="3" maxlength="500" show-word-limit />
        </el-form-item>

        <el-form-item label="Mã số thuế">
          <el-input v-model="editForm.tax_code" maxlength="64" />
        </el-form-item>

        <el-form-item label="Ghi chú">
          <el-input v-model="editForm.note" type="textarea" :rows="3" maxlength="2000" show-word-limit />
        </el-form-item>

        <el-form-item label="Trạng thái">
          <el-select v-model="editForm.status" style="width: 220px">
            <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editDialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="savingEdit" @click="submitEdit">Lưu thay đổi</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Search, Refresh, Plus } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { orderApi } from '@/api/orders'
import type { Invoice, MerListResult, Order } from '@/types'

const loading = ref(false)
const savingCreate = ref(false)
const savingEdit = ref(false)

const rows = ref<Invoice[]>([])
const statuses: Invoice['status'][] = ['draft', 'issued', 'canceled', 'paid']

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: '',
})

const createDialog = reactive({
  visible: false,
})

const createForm = reactive({
  order_id: null as number | null,
  invoice_number: '',
  buyer_name: '',
  buyer_email: '',
  buyer_address: '',
  tax_code: '',
  note: '',
  status: 'issued' as Invoice['status'],
})

const editDialog = reactive({
  visible: false,
  id: null as number | null,
})

const editForm = reactive({
  invoice_number: '',
  buyer_name: '',
  buyer_email: '',
  buyer_address: '',
  tax_code: '',
  note: '',
  status: 'issued' as Invoice['status'],
})

const orderOptions = ref<Order[]>([])
const orderOptionsLoading = ref(false)

const draftCount = computed(() => rows.value.filter((item) => item.status === 'draft').length)
const issuedCount = computed(() => rows.value.filter((item) => item.status === 'issued').length)
const paidCount = computed(() => rows.value.filter((item) => item.status === 'paid').length)

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)

const paymentClass = (status: string) => {
  if (status === 'paid') {
    return 'is-success'
  }

  if (status === 'refunded') {
    return 'is-danger'
  }

  return 'is-warning'
}

const orderOptionLabel = (order: Order) => {
  const customer = order.customer?.name || order.customer_name || 'Khách lẻ'
  return `${order.order_code} - ${customer}`
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Invoice> = await orderApi.getInvoices({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status || undefined,
    })

    rows.value = result.items
    pagination.page = result.page
    pagination.per_page = result.per_page
    pagination.total = result.total
    pagination.last_page = result.last_page
  } finally {
    loading.value = false
  }
}

const reload = () => {
  void fetchRows()
}

const onSizeChange = () => {
  pagination.page = 1
  void fetchRows()
}

const debouncedSearch = debounce(() => {
  pagination.page = 1
  void fetchRows()
}, 400)

const fetchOrderOptions = async (keyword = '') => {
  orderOptionsLoading.value = true

  try {
    const result = await orderApi.getAll({
      page: 1,
      per_page: 30,
      search: keyword,
    })

    orderOptions.value = result.items
  } finally {
    orderOptionsLoading.value = false
  }
}

const openCreate = () => {
  createForm.order_id = null
  createForm.invoice_number = ''
  createForm.buyer_name = ''
  createForm.buyer_email = ''
  createForm.buyer_address = ''
  createForm.tax_code = ''
  createForm.note = ''
  createForm.status = 'issued'
  createDialog.visible = true
  void fetchOrderOptions('')
}

const submitCreate = async () => {
  if (!createForm.order_id) {
    ElMessage.warning('Vui lòng chọn đơn hàng')
    return
  }

  savingCreate.value = true

  try {
    await orderApi.createInvoice({
      order_id: createForm.order_id,
      invoice_number: createForm.invoice_number.trim() || null,
      buyer_name: createForm.buyer_name.trim() || null,
      buyer_email: createForm.buyer_email.trim() || null,
      buyer_address: createForm.buyer_address.trim() || null,
      tax_code: createForm.tax_code.trim() || null,
      note: createForm.note.trim() || null,
      status: createForm.status,
    })

    createDialog.visible = false
    ElMessage.success('Đã tạo hóa đơn')
    pagination.page = 1
    await fetchRows()
  } finally {
    savingCreate.value = false
  }
}

const openEdit = (item: Invoice) => {
  editDialog.id = item.id
  editForm.invoice_number = item.invoice_number || ''
  editForm.buyer_name = item.buyer_name || ''
  editForm.buyer_email = item.buyer_email || ''
  editForm.buyer_address = item.buyer_address || ''
  editForm.tax_code = item.tax_code || ''
  editForm.note = item.note || ''
  editForm.status = item.status
  editDialog.visible = true
}

const submitEdit = async () => {
  if (!editDialog.id) {
    return
  }

  savingEdit.value = true

  try {
    await orderApi.updateInvoice(editDialog.id, {
      invoice_number: editForm.invoice_number.trim() || null,
      buyer_name: editForm.buyer_name.trim() || null,
      buyer_email: editForm.buyer_email.trim() || null,
      buyer_address: editForm.buyer_address.trim() || null,
      tax_code: editForm.tax_code.trim() || null,
      note: editForm.note.trim() || null,
      status: editForm.status,
    })

    editDialog.visible = false
    ElMessage.success('Đã cập nhật hóa đơn')
    await fetchRows()
  } finally {
    savingEdit.value = false
  }
}

const handleStatusQuick = async (item: Invoice, nextStatus: unknown) => {
  const status = String(nextStatus || '').trim() as Invoice['status']

  if (!status || status === item.status) {
    return
  }

  await orderApi.updateInvoice(item.id, { status })
  ElMessage.success(`Đã cập nhật ${item.invoice_number} -> ${status}`)
  void fetchRows()
}

const removeInvoice = async (item: Invoice) => {
  await ElMessageBox.confirm(
    `Bạn có chắc muốn xóa hóa đơn ${item.invoice_number}?`,
    'Xác nhận',
    {
      type: 'warning',
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy',
    }
  )

  await orderApi.deleteInvoice(item.id)
  ElMessage.success('Đã xóa hóa đơn')

  if (rows.value.length === 1 && pagination.page > 1) {
    pagination.page -= 1
  }

  void fetchRows()
}

onMounted(() => {
  void fetchRows()
})
</script>
