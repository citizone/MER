<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Affiliate MER</h1>
          <p class="mer-hero__subtitle">
            Trung tâm quản trị affiliate gồm dashboard hoa hồng, duyệt ứng viên và quản lý link tracking.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>
    </section>

    <el-alert
      v-if="apiWarning"
      type="warning"
      :closable="false"
      title="Affiliate API cần quyền admin token. Giao diện vẫn hiển thị data demo để vận hành UI." />

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng affiliate</div>
        <div class="mer-kpi__value">{{ dashboard.total_affiliates.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Ứng viên chờ duyệt</div>
        <div class="mer-kpi__value">{{ dashboard.pending_applications.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Hoa hồng chờ duyệt</div>
        <div class="mer-kpi__value">{{ formatCurrency(dashboard.pending_commissions) }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Payout pending</div>
        <div class="mer-kpi__value">{{ formatCurrency(dashboard.pending_payouts) }}</div>
      </article>
    </section>

    <el-row :gutter="14">
      <el-col :lg="14" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header>
            <div class="mer-toolbar">
              <strong>Danh sách ứng viên affiliate</strong>
            </div>
          </template>

          <el-table :data="applications" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="customer_name" label="Khách hàng" min-width="190" />
            <el-table-column prop="email" label="Email" min-width="220" />
            <el-table-column label="Status" width="160">
              <template #default="{ row }">
                <el-select
                  :model-value="row.affiliate_status"
                  size="small"
                  @change="(value) => changeApplicationStatus(row.id, String(value))"
                >
                  <el-option label="pending" value="pending" />
                  <el-option label="active" value="active" />
                  <el-option label="rejected" value="rejected" />
                  <el-option label="inactive" value="inactive" />
                </el-select>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :lg="10" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Affiliate Links</strong></template>
          <el-table :data="links" stripe border>
            <el-table-column prop="id" label="ID" width="70" />
            <el-table-column prop="name" label="Tên link" min-width="160" />
            <el-table-column prop="short_code" label="Short" width="90" />
            <el-table-column label="Status" width="100">
              <template #default="{ row }">
                <span class="mer-status-pill" :class="row.is_active ? 'is-success' : 'is-warning'">
                  {{ row.is_active ? 'active' : 'inactive' }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import {
  affiliateApi,
  type AffiliateApplication,
  type AffiliateDashboard,
  type AffiliateLink,
} from '@/api/affiliate'

const apiWarning = ref(false)

const dashboard = ref<AffiliateDashboard>({
  total_affiliates: 0,
  pending_applications: 0,
  total_links: 0,
  active_links: 0,
  pending_commissions: 0,
  approved_commissions: 0,
  pending_payouts: 0,
  paid_payouts: 0,
})

const applications = ref<AffiliateApplication[]>([])
const links = ref<AffiliateLink[]>([])

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const loadApiData = async () => {
  const [dashboardData, applicationsData, linksData] = await Promise.all([
    affiliateApi.getDashboard(),
    affiliateApi.getApplications({ page: 1, per_page: 8 }),
    affiliateApi.getLinks({ page: 1, per_page: 8 }),
  ])

  dashboard.value = dashboardData
  applications.value = applicationsData.items
  links.value = linksData.items
}

const setFallbackData = () => {
  dashboard.value = {
    total_affiliates: 26,
    pending_applications: 5,
    total_links: 41,
    active_links: 34,
    pending_commissions: 14200000,
    approved_commissions: 39800000,
    pending_payouts: 9100000,
    paid_payouts: 22900000,
  }

  applications.value = [
    {
      id: 1,
      customer_name: 'Affiliate Demo 01',
      email: 'affiliate1@demo.local',
      affiliate_status: 'pending',
    },
    {
      id: 2,
      customer_name: 'Affiliate Demo 02',
      email: 'affiliate2@demo.local',
      affiliate_status: 'active',
    },
  ]

  links.value = [
    {
      id: 8,
      name: 'Landing Summer',
      short_code: 'SMR24',
      referral_code: 'SMR24',
      is_active: true,
    },
    {
      id: 9,
      name: 'Combo Health',
      short_code: 'HLT01',
      referral_code: 'HLT01',
      is_active: false,
    },
  ]
}

const reload = async () => {
  try {
    apiWarning.value = false
    await loadApiData()
  } catch {
    apiWarning.value = true
    setFallbackData()
  }
}

const changeApplicationStatus = async (id: number, status: string) => {
  try {
    await affiliateApi.updateApplicationStatus(id, status)
    ElMessage.success(`Đã cập nhật application #${id}`)
    reload()
  } catch {
    ElMessage.warning('Không thể cập nhật do thiếu quyền API.')
  }
}

onMounted(() => {
  reload()
})
</script>
