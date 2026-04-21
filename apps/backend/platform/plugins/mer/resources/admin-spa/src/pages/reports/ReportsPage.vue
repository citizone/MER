<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Báo cáo & Thống kê</h1>
          <p class="mer-hero__subtitle">
            Theo dõi tiến độ hợp nhất Ecommerce + Plugins vào MER theo lộ trình 2 giai đoạn (Foundation, Cutover).
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Doanh thu</div>
        <div class="mer-kpi__value">{{ formatCurrency(stats.total_revenue) }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Đơn hàng</div>
        <div class="mer-kpi__value">{{ stats.total_orders.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Khách hàng</div>
        <div class="mer-kpi__value">{{ stats.total_customers.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Sản phẩm</div>
        <div class="mer-kpi__value">{{ stats.total_products.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-row :gutter="14">
      <el-col :lg="14" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Execution Checklist</strong></template>
          <el-table :data="checklist" stripe border>
            <el-table-column prop="phase" label="Phase" width="120" />
            <el-table-column prop="task" label="Task" min-width="300" />
            <el-table-column prop="owner" label="Owner" width="140" />
            <el-table-column label="Status" width="150">
              <template #default="{ row }">
                <el-tag :type="statusTagType(row.status)">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :lg="10" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Compatibility Alias</strong></template>
          <el-progress :percentage="aliasProgress" :stroke-width="14" />
          <ul class="report-list">
            <li><strong>Alias scope:</strong> /api/v1/ecommerce/* -> /api/v1/mer/*</li>
            <li><strong>Sunset target:</strong> 3-6 tháng theo kế hoạch cutover.</li>
            <li><strong>Monitoring:</strong> thống kê lượng client còn gọi alias cũ.</li>
            <li><strong>Gate:</strong> chỉ gỡ plugin cũ khi smoke test + parity pass.</li>
          </ul>
        </el-card>

        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Rủi ro kỹ thuật</strong></template>
          <ul class="risk-list">
            <li>Chuẩn hóa pagination/envelope giữa API cũ và MER API.</li>
            <li>Đồng bộ enum status giữa Ecommerce và MER domain.</li>
            <li>Ngăn race condition khi merge guest cart sang customer cart.</li>
            <li>Đảm bảo precedence tax/discount/shipping khi tính total.</li>
          </ul>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { dashboardApi } from '@/api/dashboard'
import type { DashboardStats } from '@/types'

const stats = ref<DashboardStats>({
  total_revenue: 0,
  total_orders: 0,
  total_customers: 0,
  total_products: 0,
  revenue_change: 0,
  orders_change: 0,
  customers_change: 0,
  products_change: 0,
})

const aliasProgress = ref(62)

const checklist = ref([
  {
    phase: 'Phase 1',
    task: 'Chuẩn hóa MER API surface cho catalog + commerce + engagement',
    owner: 'MER API',
    status: 'in_progress',
  },
  {
    phase: 'Phase 1',
    task: 'Alias /api/v1/ecommerce/* giữ backward compatibility',
    owner: 'Platform',
    status: 'in_progress',
  },
  {
    phase: 'Phase 1',
    task: 'Migrate dữ liệu idempotent + mer_legacy_id_maps',
    owner: 'Data',
    status: 'pending',
  },
  {
    phase: 'Phase 2',
    task: 'Cutover frontend/admin sang MER API duy nhất',
    owner: 'Frontend',
    status: 'pending',
  },
  {
    phase: 'Phase 2',
    task: 'Gỡ plugin cũ sau khi alias sunset + test pass',
    owner: 'Platform',
    status: 'pending',
  },
])

const statusTagType = (status: string): 'success' | 'warning' | 'info' => {
  if (status === 'done') {
    return 'success'
  }

  if (status === 'in_progress') {
    return 'warning'
  }

  return 'info'
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const reload = async () => {
  stats.value = await dashboardApi.getStats()
}

onMounted(() => {
  reload()
})
</script>

<style scoped>
.report-list,
.risk-list {
  margin: 12px 0 0;
  padding-left: 18px;
  color: var(--mer-text-muted);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
</style>
