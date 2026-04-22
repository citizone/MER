<template>
  <div class="order-detail-page">
    <section class="detail-hero">
      <div>
        <h1>Chi tiết đơn hàng</h1>
        <p>Theo dõi thông tin chi tiết, trạng thái và lịch sử cập nhật của đơn hàng.</p>
      </div>
      <el-space>
        <el-button @click="router.push('/admin/mer/orders')">Quay lại danh sách</el-button>
        <el-button type="primary" @click="reload">Làm mới dữ liệu</el-button>
      </el-space>
    </section>

    <el-card shadow="never" class="detail-panel">
      <el-empty v-if="!order" description="Không tìm thấy đơn hàng theo mã yêu cầu." />

      <template v-else>
        <el-row :gutter="12" class="detail-kpis">
          <el-col :xs="24" :sm="12" :lg="6">
            <div class="detail-kpi">
              <small>Mã đơn</small>
              <strong>{{ order.code }}</strong>
            </div>
          </el-col>
          <el-col :xs="24" :sm="12" :lg="6">
            <div class="detail-kpi">
              <small>Phụ trách</small>
              <strong>{{ order.owner }}</strong>
            </div>
          </el-col>
          <el-col :xs="24" :sm="12" :lg="6">
            <div class="detail-kpi">
              <small>Trạng thái</small>
              <strong>{{ statusLabel(order.status) }}</strong>
            </div>
          </el-col>
          <el-col :xs="24" :sm="12" :lg="6">
            <div class="detail-kpi">
              <small>Giá trị</small>
              <strong>{{ formatCurrency(order.value) }}</strong>
            </div>
          </el-col>
        </el-row>

        <el-descriptions :column="1" border>
          <el-descriptions-item label="Tên đơn hàng">{{ order.name }}</el-descriptions-item>
          <el-descriptions-item label="Ưu tiên">{{ priorityLabel(order.priority) }}</el-descriptions-item>
          <el-descriptions-item label="Tạo lúc">{{ formatDateTime(order.created_at) }}</el-descriptions-item>
          <el-descriptions-item label="Cập nhật gần nhất">{{ formatDateTime(order.updated_at) }}</el-descriptions-item>
          <el-descriptions-item label="Ghi chú">{{ order.note || '-' }}</el-descriptions-item>
        </el-descriptions>
      </template>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import dayjs from 'dayjs'
import { useRoute, useRouter } from 'vue-router'

type ModuleStatus = 'active' | 'pending' | 'draft' | 'archived'
type ModulePriority = 'high' | 'medium' | 'low'

interface OrderRecord {
  id: number
  name: string
  code: string
  owner: string
  status: ModuleStatus
  priority: ModulePriority
  value: number
  note: string
  created_at: string
  updated_at: string
}

const route = useRoute()
const router = useRouter()

const orders = ref<OrderRecord[]>([])

const normalizeStatus = (value: unknown): ModuleStatus => {
  if (value === 'active' || value === 'pending' || value === 'draft' || value === 'archived') {
    return value
  }

  return 'draft'
}

const normalizePriority = (value: unknown): ModulePriority => {
  if (value === 'high' || value === 'medium' || value === 'low') {
    return value
  }

  return 'medium'
}

const toNumber = (value: unknown): number => {
  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }

  return 0
}

const toString = (value: unknown): string => {
  if (typeof value === 'string') {
    return value
  }

  if (typeof value === 'number') {
    return String(value)
  }

  return ''
}

const loadOrders = () => {
  const raw = localStorage.getItem('mer.workspace.orders')

  if (!raw) {
    orders.value = []
    return
  }

  try {
    const parsed = JSON.parse(raw)

    if (!Array.isArray(parsed)) {
      orders.value = []
      return
    }

    orders.value = parsed.map((item, index) => {
      const source = typeof item === 'object' && item !== null ? (item as Partial<OrderRecord>) : {}
      const fallbackId = index + 1

      return {
        id: toNumber(source.id) || fallbackId,
        name: toString(source.name) || `Đơn hàng ${fallbackId}`,
        code: toString(source.code) || `ORD-${String(fallbackId).padStart(4, '0')}`,
        owner: toString(source.owner) || 'Chưa gán',
        status: normalizeStatus(source.status),
        priority: normalizePriority(source.priority),
        value: toNumber(source.value),
        note: toString(source.note),
        created_at: toString(source.created_at),
        updated_at: toString(source.updated_at),
      }
    })
  } catch {
    orders.value = []
  }
}

const orderId = computed(() => {
  const parsed = Number(route.params.id)
  return Number.isFinite(parsed) ? parsed : null
})

const order = computed(() => {
  if (orderId.value === null) {
    return null
  }

  return orders.value.find((item) => item.id === orderId.value) || null
})

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value)
}

const formatDateTime = (value: string): string => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : value
}

const statusLabel = (status: ModuleStatus): string => {
  if (status === 'active') {
    return 'Đang hoạt động'
  }

  if (status === 'pending') {
    return 'Đang xử lý'
  }

  if (status === 'archived') {
    return 'Lưu trữ'
  }

  return 'Nháp'
}

const priorityLabel = (priority: ModulePriority): string => {
  if (priority === 'high') {
    return 'Cao'
  }

  if (priority === 'medium') {
    return 'Trung bình'
  }

  return 'Thấp'
}

const reload = () => {
  loadOrders()
}

loadOrders()
</script>

<style scoped>
.order-detail-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-hero {
  border: 1px solid rgba(227, 183, 117, 0.3);
  border-radius: 14px;
  background:
    radial-gradient(circle at 0% 0%, rgba(255, 212, 153, 0.16), transparent 42%),
    linear-gradient(180deg, #161f2d 0%, #101826 100%);
  padding: 16px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.detail-hero h1 {
  margin: 0;
  color: #fff2d7;
  font-size: 22px;
}

.detail-hero p {
  margin: 6px 0 0;
  color: #e9d0ad;
}

.detail-panel {
  border: 1px solid rgba(227, 183, 117, 0.28);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(22, 31, 45, 0.92) 0%, rgba(16, 24, 38, 0.92) 100%);
}

.detail-kpis {
  margin-bottom: 12px;
}

.detail-kpi {
  border: 1px solid rgba(227, 183, 117, 0.28);
  border-radius: 10px;
  padding: 10px;
  background: rgba(15, 22, 34, 0.95);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-kpi small {
  color: #dfc7a4;
}

.detail-kpi strong {
  color: #fff0d1;
}

.detail-panel :deep(.el-descriptions__label) {
  background: #1c2738;
  color: #f5dfbf;
}

.detail-panel :deep(.el-descriptions__content) {
  background: #0f1622;
  color: #f4ead5;
}

@media (max-width: 992px) {
  .detail-hero {
    flex-direction: column;
  }
}
</style>
