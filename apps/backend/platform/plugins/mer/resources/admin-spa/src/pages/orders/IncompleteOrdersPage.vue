<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Đơn hàng chưa hoàn tất</h1>
          <p class="mer-hero__subtitle">
            Theo dõi các đơn đang dừng ở trạng thái pending/processing để đội vận hành xử lý nhanh và giảm thất thoát doanh thu.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
          <el-button type="primary" @click="router.push('/orders')">Đi tới Order Center</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đơn chưa hoàn tất</div>
        <div class="mer-kpi__value">{{ pagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Quá 48 giờ</div>
        <div class="mer-kpi__value">{{ overdueCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Chưa thanh toán</div>
        <div class="mer-kpi__value">{{ unpaidCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Giá trị đơn</div>
        <div class="mer-kpi__value">{{ formatCurrency(totalAmount) }}</div>
      </article>
    </section>

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            style="width: 290px"
            :prefix-icon="Search"
            clearable
            placeholder="Tìm theo mã đơn, tên khách, điện thoại"
            @input="debouncedSearch"
          />

          <el-select
            v-model="query.status"
            placeholder="Trạng thái"
            clearable
            style="width: 180px"
            @change="reload"
          >
            <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
          </el-select>

          <el-select
            v-model="query.payment_status"
            placeholder="Thanh toán"
            clearable
            style="width: 160px"
            @change="reload"
          >
            <el-option label="unpaid" value="unpaid" />
            <el-option label="paid" value="paid" />
            <el-option label="refunded" value="refunded" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="90" />
        <el-table-column prop="order_code" label="Mã đơn" width="150" />
        <el-table-column label="Khách hàng" min-width="210">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.customer?.name || row.customer_name || '-' }}</strong>
              <small>{{ row.customer?.phone || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Tổng tiền" width="170" align="right">
          <template #default="{ row }">{{ formatCurrency(row.total || 0) }}</template>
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
            <el-select
              :model-value="row.status"
              size="small"
              @change="handleStatusChange(row, $event)"
            >
              <el-option v-for="status in statuses" :key="status" :label="status" :value="status" />
              <el-option label="completed" value="completed" />
              <el-option label="canceled" value="canceled" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="Tuổi đơn" width="120" align="center">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="isOverdue(row.created_at) ? 'is-danger' : 'is-info'">
              {{ orderAgeLabel(row.created_at) }}
            </span>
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
          @current-change="reload"
          @size-change="onSizeChange"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Search, Refresh } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { orderApi } from '@/api/orders'
import type { MerListResult, Order } from '@/types'

const router = useRouter()

const loading = ref(false)
const rows = ref<Order[]>([])
const statuses = ['pending', 'confirmed', 'processing', 'shipping']

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: 'pending',
  payment_status: 'unpaid',
})

const overdueCount = computed(() => rows.value.filter((item) => isOverdue(item.created_at)).length)
const unpaidCount = computed(
  () => rows.value.filter((item) => String(item.payment_status || 'unpaid') === 'unpaid').length
)
const totalAmount = computed(() => rows.value.reduce((sum, item) => sum + Number(item.total || 0), 0))

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const orderAgeLabel = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  const hours = dayjs().diff(dayjs(value), 'hour')

  if (!Number.isFinite(hours) || hours < 0) {
    return '-'
  }

  if (hours < 24) {
    return `${hours}h`
  }

  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

const isOverdue = (value?: string | null) => {
  if (!value) {
    return false
  }

  return dayjs().diff(dayjs(value), 'hour') >= 48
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

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Order> = await orderApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status || undefined,
      payment_status: query.payment_status || undefined,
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

const debouncedSearch = debounce(() => {
  pagination.page = 1
  void fetchRows()
}, 400)

const onSizeChange = () => {
  pagination.page = 1
  void fetchRows()
}

const handleStatusChange = async (row: Order, nextStatus: unknown) => {
  const status = String(nextStatus || '').trim()

  if (!status || status === row.status) {
    return
  }

  await orderApi.updateStatus(row.id, {
    status,
    payment_status: String(row.payment_status || 'unpaid') as 'unpaid' | 'paid' | 'refunded',
  })
  ElMessage.success(`Đã cập nhật ${row.order_code} -> ${status}`)
  void fetchRows()
}

onMounted(() => {
  void fetchRows()
})
</script>
