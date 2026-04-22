<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Order Returns</h1>
          <p class="mer-hero__subtitle">
            Quản lý yêu cầu hoàn trả theo chuẩn vận hành MER, theo dõi tiến độ xử lý và kết quả hoàn tiền từng đơn.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">Tạo yêu cầu trả hàng</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng yêu cầu</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đang review</div>
        <div class="mer-kpi__value">{{ reviewingCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đã hoàn tiền</div>
        <div class="mer-kpi__value">{{ refundedCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đã đóng</div>
        <div class="mer-kpi__value">{{ resolvedCount.toLocaleString('vi-VN') }}</div>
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
            placeholder="Tìm theo mã đơn, khách hàng, lý do"
            @input="debouncedSearch"
          />

          <el-select
            v-model="query.status"
            placeholder="Trạng thái"
            clearable
            style="width: 220px"
            @change="reload"
          >
            <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="order_code" label="Mã đơn" width="150" />
        <el-table-column label="Khách hàng" min-width="210">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.customer_name || '-' }}</strong>
              <small>{{ row.customer_phone || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="Lý do" min-width="240" show-overflow-tooltip />
        <el-table-column label="Trạng thái" width="180">
          <template #default="{ row }">
            <el-select :model-value="row.status" size="small" @change="handleStatusQuick(row, $event)">
              <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="Thanh toán" width="120">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="paymentClass(row.payment_status || 'unpaid')">
              {{ row.payment_status || 'unpaid' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Yêu cầu lúc" width="170">
          <template #default="{ row }">{{ formatDate(row.requested_at) }}</template>
        </el-table-column>
        <el-table-column label="Cập nhật" width="170">
          <template #default="{ row }">{{ formatDate(row.updated_at) }}</template>
        </el-table-column>
        <el-table-column label="Thao tác" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">Sửa</el-button>
            <el-button link type="danger" @click="removeReturn(row)">Xóa</el-button>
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

    <el-dialog v-model="createDialog.visible" title="Tạo yêu cầu trả hàng" width="760px">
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

        <el-form-item label="Lý do trả hàng">
          <el-input v-model="createForm.reason" maxlength="500" show-word-limit />
        </el-form-item>

        <el-form-item label="Ghi chú">
          <el-input v-model="createForm.note" type="textarea" :rows="4" maxlength="2000" show-word-limit />
        </el-form-item>

        <el-form-item label="Trạng thái khởi tạo">
          <el-select v-model="createForm.status" style="width: 220px">
            <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="createDialog.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="savingCreate" @click="submitCreate">Tạo yêu cầu</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="editDialog.visible" title="Cập nhật yêu cầu trả hàng" width="760px">
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="Trạng thái">
          <el-select v-model="editForm.status" style="width: 220px">
            <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
          </el-select>
        </el-form-item>

        <el-form-item label="Lý do">
          <el-input v-model="editForm.reason" maxlength="500" show-word-limit />
        </el-form-item>

        <el-form-item label="Ghi chú">
          <el-input v-model="editForm.note" type="textarea" :rows="4" maxlength="2000" show-word-limit />
        </el-form-item>

        <el-form-item label="Kết luận xử lý">
          <el-input v-model="editForm.resolution_note" type="textarea" :rows="4" maxlength="2000" show-word-limit />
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
import type { MerListResult, Order, OrderReturn } from '@/types'

const loading = ref(false)
const savingCreate = ref(false)
const savingEdit = ref(false)

const rows = ref<OrderReturn[]>([])
const statuses: OrderReturn['status'][] = ['requested', 'reviewing', 'approved', 'rejected', 'refunded', 'resolved', 'canceled']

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
  reason: '',
  note: '',
  status: 'requested' as OrderReturn['status'],
})

const editDialog = reactive({
  visible: false,
  id: null as number | null,
})

const editForm = reactive({
  status: 'requested' as OrderReturn['status'],
  reason: '',
  note: '',
  resolution_note: '',
})

const orderOptions = ref<Order[]>([])
const orderOptionsLoading = ref(false)

const reviewingCount = computed(() => rows.value.filter((item) => item.status === 'reviewing').length)
const refundedCount = computed(() => rows.value.filter((item) => item.status === 'refunded').length)
const resolvedCount = computed(() => rows.value.filter((item) => item.status === 'resolved').length)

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

const orderOptionLabel = (order: Order) => {
  const customer = order.customer?.name || order.customer_name || 'Khách lẻ'
  return `${order.order_code} - ${customer}`
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<OrderReturn> = await orderApi.getReturns({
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
  createForm.reason = ''
  createForm.note = ''
  createForm.status = 'requested'
  createDialog.visible = true
  void fetchOrderOptions('')
}

const submitCreate = async () => {
  if (!createForm.order_id) {
    ElMessage.warning('Vui lòng chọn đơn hàng')
    return
  }

  if (!createForm.reason.trim()) {
    ElMessage.warning('Vui lòng nhập lý do trả hàng')
    return
  }

  savingCreate.value = true

  try {
    await orderApi.createReturn({
      order_id: createForm.order_id,
      reason: createForm.reason.trim(),
      note: createForm.note.trim() || null,
      status: createForm.status,
    })

    createDialog.visible = false
    ElMessage.success('Đã tạo yêu cầu trả hàng')
    pagination.page = 1
    await fetchRows()
  } finally {
    savingCreate.value = false
  }
}

const openEdit = (item: OrderReturn) => {
  editDialog.id = item.id
  editForm.status = item.status
  editForm.reason = item.reason || ''
  editForm.note = item.note || ''
  editForm.resolution_note = item.resolution_note || ''
  editDialog.visible = true
}

const submitEdit = async () => {
  if (!editDialog.id) {
    return
  }

  savingEdit.value = true

  try {
    await orderApi.updateReturn(editDialog.id, {
      status: editForm.status,
      reason: editForm.reason.trim() || null,
      note: editForm.note.trim() || null,
      resolution_note: editForm.resolution_note.trim() || null,
    })

    editDialog.visible = false
    ElMessage.success('Đã cập nhật yêu cầu trả hàng')
    await fetchRows()
  } finally {
    savingEdit.value = false
  }
}

const handleStatusQuick = async (item: OrderReturn, nextStatus: unknown) => {
  const status = String(nextStatus || '').trim() as OrderReturn['status']

  if (!status || status === item.status) {
    return
  }

  await orderApi.updateReturn(item.id, { status })
  ElMessage.success(`Đã cập nhật ${item.order_code} -> ${status}`)
  void fetchRows()
}

const removeReturn = async (item: OrderReturn) => {
  await ElMessageBox.confirm(
    `Bạn có chắc muốn xóa yêu cầu trả hàng của đơn ${item.order_code}?`,
    'Xác nhận',
    {
      type: 'warning',
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy',
    }
  )

  await orderApi.deleteReturn(item.id)
  ElMessage.success('Đã xóa yêu cầu trả hàng')

  if (rows.value.length === 1 && pagination.page > 1) {
    pagination.page -= 1
  }

  void fetchRows()
}

onMounted(() => {
  void fetchRows()
})
</script>
