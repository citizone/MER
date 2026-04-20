<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ReusableTable from '@/components/ReusableTable.vue'
import { listAffiliateCommissions } from '@/services/mer-api'
import type { AffiliateCommissionItem } from '@/types/affiliate'

const rows = ref<AffiliateCommissionItem[]>([])
const loading = ref(false)
const error = ref('')
const message = ref('')

const search = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)

const columns = [
  { key: 'id', label: 'ID', width: '72px' },
  { key: 'order_code', label: 'Order', width: '140px' },
  { key: 'beneficiary_name', label: 'Beneficiary', width: '180px' },
  { key: 'commission_type', label: 'Type', width: '110px' },
  { key: 'percentage', label: 'Rate %', width: '90px', align: 'right' as const },
  { key: 'commission_amount', label: 'Amount', width: '120px', align: 'right' as const },
  { key: 'status', label: 'Status', width: '100px' },
  { key: 'created_at', label: 'Created', width: '180px' },
]

const normalizedRows = ref<Record<string, unknown>[]>([])

function normalizeRows(): void {
  normalizedRows.value = rows.value.map((item) => ({
    id: item.id,
    order_code: item.order?.order_code || '-',
    beneficiary_name: item.beneficiary?.full_name || item.beneficiary?.email || '-',
    commission_type: item.commission_type,
    percentage: item.percentage,
    commission_amount: item.commission_amount,
    status: item.status,
    created_at: item.created_at,
  }))
}

async function loadRows(): Promise<void> {
  loading.value = true
  error.value = ''

  try {
    const result = await listAffiliateCommissions({
      page: page.value,
      per_page: perPage.value,
      search: search.value,
    })

    rows.value = result.items
    page.value = result.page
    perPage.value = result.perPage
    total.value = result.total
    message.value = result.message
    normalizeRows()
  } catch (loadError) {
    error.value = loadError instanceof Error ? loadError.message : 'Không thể tải affiliate commissions'
  } finally {
    loading.value = false
  }
}

function applySearch(): void {
  page.value = 1
  loadRows()
}

onMounted(() => {
  loadRows()
})
</script>

<template>
  <section class="card">
    <h2>Affiliate Commissions Module</h2>
    <p class="muted">Danh sách commissions đang lấy từ `GET /affiliate/commissions`.</p>

    <div class="alert alert-error" v-if="error">{{ error }}</div>
    <div class="alert alert-success" v-if="!error && message">{{ message }}</div>

    <div class="control-row">
      <input v-model="search" placeholder="Tìm theo order/customer" @keyup.enter="applySearch" />
      <button class="btn-primary" @click="applySearch">Lọc</button>
      <button class="btn-outline" @click="loadRows">Reload</button>
    </div>
  </section>

  <ReusableTable :title="`Affiliate Commissions (${total})`" :columns="columns" :rows="normalizedRows" :loading="loading" />
</template>
