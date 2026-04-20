<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ReusableTable from '@/components/ReusableTable.vue'
import { listAffiliatePayouts } from '@/services/mer-api'
import type { AffiliatePayoutItem } from '@/types/affiliate'

const rows = ref<AffiliatePayoutItem[]>([])
const loading = ref(false)
const error = ref('')
const message = ref('')

const search = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)

const columns = [
  { key: 'id', label: 'ID', width: '72px' },
  { key: 'customer_name', label: 'Customer', width: '220px' },
  { key: 'payment_method', label: 'Method', width: '130px' },
  { key: 'amount', label: 'Amount', width: '120px', align: 'right' as const },
  { key: 'status', label: 'Status', width: '100px' },
  { key: 'paid_at', label: 'Paid At', width: '170px' },
  { key: 'updated_at', label: 'Updated', width: '170px' },
]

const normalizedRows = ref<Record<string, unknown>[]>([])

function normalizeRows(): void {
  normalizedRows.value = rows.value.map((item) => ({
    id: item.id,
    customer_name: item.customer?.full_name || item.customer?.email || '-',
    payment_method: item.payment_method || '-',
    amount: item.amount,
    status: item.status,
    paid_at: item.paid_at,
    updated_at: item.updated_at,
  }))
}

async function loadRows(): Promise<void> {
  loading.value = true
  error.value = ''

  try {
    const result = await listAffiliatePayouts({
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
    error.value = loadError instanceof Error ? loadError.message : 'Không thể tải affiliate payouts'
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
    <h2>Affiliate Payouts Module</h2>
    <p class="muted">Danh sách payouts đang lấy từ `GET /affiliate/payouts`.</p>

    <div class="alert alert-error" v-if="error">{{ error }}</div>
    <div class="alert alert-success" v-if="!error && message">{{ message }}</div>

    <div class="control-row">
      <input v-model="search" placeholder="Tìm theo customer/status" @keyup.enter="applySearch" />
      <button class="btn-primary" @click="applySearch">Lọc</button>
      <button class="btn-outline" @click="loadRows">Reload</button>
    </div>
  </section>

  <ReusableTable :title="`Affiliate Payouts (${total})`" :columns="columns" :rows="normalizedRows" :loading="loading" />
</template>
