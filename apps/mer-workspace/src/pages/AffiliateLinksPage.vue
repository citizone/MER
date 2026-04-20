<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ReusableTable from '@/components/ReusableTable.vue'
import { listAffiliateLinks } from '@/services/mer-api'
import type { AffiliateLinkItem } from '@/types/affiliate'

const rows = ref<AffiliateLinkItem[]>([])
const loading = ref(false)
const error = ref('')
const message = ref('')

const search = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const lastPage = ref(1)

const columns = [
  { key: 'id', label: 'ID', width: '72px' },
  { key: 'name', label: 'Name', width: '200px' },
  { key: 'short_code', label: 'Short', width: '120px' },
  { key: 'referral_code', label: 'Referral', width: '140px' },
  { key: 'is_active', label: 'Active', width: '80px', align: 'center' as const },
  { key: 'clicks', label: 'Clicks', width: '90px', align: 'right' as const },
  { key: 'conversions', label: 'Conversions', width: '110px', align: 'right' as const },
  { key: 'updated_at', label: 'Updated', width: '180px' },
]

async function loadRows(): Promise<void> {
  loading.value = true
  error.value = ''

  try {
    const result = await listAffiliateLinks({
      page: page.value,
      per_page: perPage.value,
      search: search.value,
    })

    rows.value = result.items
    page.value = result.page
    perPage.value = result.perPage
    total.value = result.total
    lastPage.value = result.lastPage
    message.value = result.message
  } catch (loadError) {
    error.value = loadError instanceof Error ? loadError.message : 'Không thể tải affiliate links'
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
    <h2>Affiliate Links Module</h2>
    <p class="muted">Danh sách links đang lấy từ `GET /affiliate/links`.</p>

    <div class="alert alert-error" v-if="error">{{ error }}</div>
    <div class="alert alert-success" v-if="!error && message">{{ message }}</div>

    <div class="control-row">
      <input v-model="search" placeholder="Tìm theo link/customer" @keyup.enter="applySearch" />
      <button class="btn-primary" @click="applySearch">Lọc</button>
      <button class="btn-outline" @click="loadRows">Reload</button>
    </div>
  </section>

  <ReusableTable :title="`Affiliate Links (${total})`" :columns="columns" :rows="rows as unknown as Record<string, unknown>[]" :loading="loading">
    <template #cell-is_active="{ row }">
      <span :style="{ color: row.is_active ? '#0c6d3f' : '#b42318', fontWeight: '600' }">
        {{ row.is_active ? 'Yes' : 'No' }}
      </span>
    </template>
  </ReusableTable>
</template>
