<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Affiliate MER</h1>
          <p class="mer-hero__subtitle">
            Trung tâm quản trị affiliate đầy đủ: dashboard, applications, links, commissions, payouts và settings.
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
      :title="apiWarning"
    />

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

    <el-tabs v-model="tab">
      <el-tab-pane label="Applications" name="applications">
        <el-card class="mer-panel" shadow="never">
          <el-table :data="applications" v-loading="loading.applications" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="customer_name" label="Khách hàng" min-width="180" />
            <el-table-column prop="email" label="Email" min-width="220" />
            <el-table-column label="Status" width="170">
              <template #default="{ row }">
                <el-select
                  :model-value="row.affiliate_status"
                  size="small"
                  @change="handleApplicationStatusChange(row.id, $event)"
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
      </el-tab-pane>

      <el-tab-pane label="Links" name="links">
        <el-card class="mer-panel" shadow="never">
          <el-table :data="links" v-loading="loading.links" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="name" label="Tên link" min-width="180" />
            <el-table-column prop="short_code" label="Short" width="100" />
            <el-table-column prop="referral_code" label="Ref" width="120" />
            <el-table-column label="Status" width="110">
              <template #default="{ row }">
                <span class="mer-status-pill" :class="row.is_active ? 'is-success' : 'is-warning'">
                  {{ row.is_active ? 'active' : 'inactive' }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Commissions" name="commissions">
        <el-card class="mer-panel" shadow="never">
          <el-table :data="commissions" v-loading="loading.commissions" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="order_code" label="Order" width="140" />
            <el-table-column prop="beneficiary_name" label="Beneficiary" min-width="180" />
            <el-table-column label="Amount" width="150" align="right">
              <template #default="{ row }">{{ formatCurrency(Number(row.commission_amount || row.amount || 0)) }}</template>
            </el-table-column>
            <el-table-column label="Type" width="110">
              <template #default="{ row }">{{ row.type || '-' }}</template>
            </el-table-column>
            <el-table-column label="Status" width="160">
              <template #default="{ row }">
                <el-select
                  :model-value="row.status || 'pending'"
                  size="small"
                  @change="handleCommissionStatusChange(row.id, $event)"
                >
                  <el-option label="pending" value="pending" />
                  <el-option label="approved" value="approved" />
                  <el-option label="paid" value="paid" />
                  <el-option label="rejected" value="rejected" />
                  <el-option label="canceled" value="canceled" />
                </el-select>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Payouts" name="payouts">
        <el-card class="mer-panel" shadow="never">
          <el-table :data="payouts" v-loading="loading.payouts" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="customer_name" label="Affiliate" min-width="200" />
            <el-table-column label="Amount" width="150" align="right">
              <template #default="{ row }">{{ formatCurrency(row.amount || 0) }}</template>
            </el-table-column>
            <el-table-column label="Status" width="170">
              <template #default="{ row }">
                <el-select
                  :model-value="row.status || 'pending'"
                  size="small"
                  @change="handlePayoutStatusChange(row.id, $event)"
                >
                  <el-option label="pending" value="pending" />
                  <el-option label="processing" value="processing" />
                  <el-option label="paid" value="paid" />
                  <el-option label="rejected" value="rejected" />
                  <el-option label="canceled" value="canceled" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="Paid at" width="170">
              <template #default="{ row }">{{ formatDate(row.paid_at) }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Settings" name="settings">
        <el-card class="mer-panel" shadow="never">
          <el-form label-width="140px">
            <el-form-item label="Settings JSON">
              <el-input v-model="settingsJson" type="textarea" :rows="12" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="loading.settings" @click="saveSettings">Lưu Affiliate Settings</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import {
  affiliateApi,
  type AffiliateApplication,
  type AffiliateCommission,
  type AffiliateDashboard,
  type AffiliateLink,
  type AffiliatePayout,
} from '@/api/affiliate'

const tab = ref<'applications' | 'links' | 'commissions' | 'payouts' | 'settings'>('applications')
const apiWarning = ref('')

const loading = reactive({
  applications: false,
  links: false,
  commissions: false,
  payouts: false,
  settings: false,
})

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
const commissions = ref<AffiliateCommission[]>([])
const payouts = ref<AffiliatePayout[]>([])
const settingsJson = ref('{}')

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0)
}

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const loadDashboard = async () => {
  dashboard.value = await affiliateApi.getDashboard()
}

const loadApplications = async () => {
  loading.applications = true
  try {
    const data = await affiliateApi.getApplications({ page: 1, per_page: 30 })
    applications.value = data.items
  } finally {
    loading.applications = false
  }
}

const loadLinks = async () => {
  loading.links = true
  try {
    const data = await affiliateApi.getLinks({ page: 1, per_page: 30 })
    links.value = data.items
  } finally {
    loading.links = false
  }
}

const loadCommissions = async () => {
  loading.commissions = true
  try {
    const data = await affiliateApi.getCommissions({ page: 1, per_page: 50 })
    commissions.value = data.items
  } finally {
    loading.commissions = false
  }
}

const loadPayouts = async () => {
  loading.payouts = true
  try {
    const data = await affiliateApi.getPayouts({ page: 1, per_page: 50 })
    payouts.value = data.items
  } finally {
    loading.payouts = false
  }
}

const loadSettings = async () => {
  loading.settings = true
  try {
    const data = await affiliateApi.getSettings()
    settingsJson.value = JSON.stringify(data, null, 2)
  } finally {
    loading.settings = false
  }
}

const reload = async () => {
  try {
    apiWarning.value = ''
    await Promise.all([loadDashboard(), loadApplications(), loadLinks(), loadCommissions(), loadPayouts(), loadSettings()])
  } catch (error: any) {
    apiWarning.value = String(error?.response?.data?.message || 'Không thể tải đầy đủ dữ liệu affiliate. Kiểm tra quyền token MER admin.')
  }
}

const changeApplicationStatus = async (id: number, status: string) => {
  try {
    await affiliateApi.updateApplicationStatus(id, status)
    ElMessage.success(`Đã cập nhật application #${id}`)
    loadApplications()
    loadDashboard()
  } catch (error: any) {
    ElMessage.error(String(error?.response?.data?.message || 'Không thể cập nhật trạng thái application.'))
  }
}

const handleApplicationStatusChange = async (id: number, status: unknown) => {
  await changeApplicationStatus(id, String(status || ''))
}

const updateCommission = async (id: number, status: string) => {
  try {
    await affiliateApi.updateCommission(id, { status })
    ElMessage.success(`Đã cập nhật commission #${id}`)
    loadCommissions()
  } catch (error: any) {
    ElMessage.error(String(error?.response?.data?.message || 'Không thể cập nhật commission.'))
  }
}

const handleCommissionStatusChange = async (id: number, status: unknown) => {
  await updateCommission(id, String(status || ''))
}

const updatePayout = async (id: number, status: string) => {
  try {
    await affiliateApi.updatePayout(id, { status })
    ElMessage.success(`Đã cập nhật payout #${id}`)
    loadPayouts()
  } catch (error: any) {
    ElMessage.error(String(error?.response?.data?.message || 'Không thể cập nhật payout.'))
  }
}

const handlePayoutStatusChange = async (id: number, status: unknown) => {
  await updatePayout(id, String(status || ''))
}

const saveSettings = async () => {
  loading.settings = true

  try {
    const payload = JSON.parse(settingsJson.value || '{}')
    await affiliateApi.updateSettings(payload)
    ElMessage.success('Đã lưu affiliate settings')
    await loadSettings()
  } catch (error: any) {
    ElMessage.error(String(error?.message || 'Settings JSON không hợp lệ.'))
  } finally {
    loading.settings = false
  }
}

onMounted(() => {
  reload()
})
</script>
