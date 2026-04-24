<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Shipments MER</h1>
          <p class="mer-hero__subtitle">
            Điều phối giao vận theo trạng thái đơn hàng, theo dõi phương thức giao và thời gian hoàn tất vận chuyển.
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
        <div class="mer-kpi__label">Shipment đang xử lý</div>
        <div class="mer-kpi__value">{{ shippingCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đã giao</div>
        <div class="mer-kpi__value">{{ deliveredCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Delivery</div>
        <div class="mer-kpi__value">{{ deliveryCount.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Store pickup</div>
        <div class="mer-kpi__value">{{ pickupCount.toLocaleString('vi-VN') }}</div>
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
            placeholder="Tìm theo mã đơn, khách hàng, địa chỉ"
            @input="debouncedSearch"
          />

          <el-select
            v-model="query.status"
            placeholder="Trạng thái"
            clearable
            style="width: 170px"
            @change="reload"
          >
            <el-option label="processing" value="processing" />
            <el-option label="shipping" value="shipping" />
            <el-option label="completed" value="completed" />
            <el-option label="canceled" value="canceled" />
          </el-select>

          <el-select
            v-model="query.shipping_method"
            placeholder="Shipping method"
            clearable
            style="width: 180px"
            @change="reload"
          >
            <el-option label="delivery" value="delivery" />
            <el-option label="store_pickup" value="store_pickup" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="order_code" label="Mã đơn" width="150" />
        <el-table-column label="Khách hàng" min-width="200">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.customer_name || row.customer?.name || '-' }}</strong>
              <small>{{ row.customer_phone || row.customer?.phone || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Địa chỉ giao" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">{{ row.shipping_address || '-' }}</template>
        </el-table-column>
        <el-table-column label="Method" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="row.shipping_method === 'store_pickup' ? 'is-info' : 'is-success'">
              {{ row.shipping_method || 'delivery' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Phí ship" width="140" align="right">
          <template #default="{ row }">{{ formatCurrency(Number(row.shipping_fee || 0)) }}</template>
        </el-table-column>
        <el-table-column label="Trạng thái" width="170">
          <template #default="{ row }">
            <el-select :model-value="row.status" size="small" @change="updateStatus(row, $event)">
              <el-option label="processing" value="processing" />
              <el-option label="shipping" value="shipping" />
              <el-option label="completed" value="completed" />
              <el-option label="canceled" value="canceled" />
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

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  status: 'shipping',
  shipping_method: '',
})

const shippingCount = computed(() => rows.value.filter((item) => item.status === 'shipping').length)
const deliveredCount = computed(() => rows.value.filter((item) => item.status === 'completed').length)
const deliveryCount = computed(() => rows.value.filter((item) => String(item.shipping_method || 'delivery') === 'delivery').length)
const pickupCount = computed(() => rows.value.filter((item) => String(item.shipping_method || '') === 'store_pickup').length)

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<Order> = await orderApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
      status: query.status || undefined,
      shipping_method: query.shipping_method || undefined,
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

const updateStatus = async (row: Order, nextStatus: unknown) => {
  const status = String(nextStatus || '').trim()

  if (!status || status === row.status) {
    return
  }

  await orderApi.updateStatus(row.id, {
    status,
    payment_status: String(row.payment_status || 'unpaid') as 'unpaid' | 'paid' | 'refunded',
  })
  ElMessage.success(`Đã cập nhật shipment ${row.order_code} -> ${status}`)
  void fetchRows()
}

onMounted(() => {
  void fetchRows()
})
</script>
