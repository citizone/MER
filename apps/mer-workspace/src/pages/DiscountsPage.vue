<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ReusableTable from '@/components/ReusableTable.vue'
import { listDiscounts } from '@/services/mer-api'
import type { DiscountItem } from '@/types/discount'

const rows = ref<DiscountItem[]>([])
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
  { key: 'title', label: 'Title', width: '220px' },
  { key: 'code', label: 'Code', width: '120px' },
  { key: 'type', label: 'Type', width: '100px' },
  { key: 'value', label: 'Value', width: '100px', align: 'right' as const },
  { key: 'left_quantity', label: 'Left', width: '80px', align: 'right' as const },
  { key: 'is_active', label: 'Active', width: '90px', align: 'center' as const },
  { key: 'updated_at', label: 'Updated', width: '180px' },
]

async function loadRows(): Promise<void> {
  loading.value = true
  error.value = ''

  try {
    const result = await listDiscounts({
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
    error.value = loadError instanceof Error ? loadError.message : 'Không thể tải discounts'
  } finally {
    loading.value = false
  }
}

function applySearch(): void {
  page.value = 1
  loadRows()
}

function nextPage(): void {
  if (page.value < lastPage.value) {
    page.value += 1
    loadRows()
  }
}

function prevPage(): void {
  if (page.value > 1) {
    page.value -= 1
    loadRows()
  }
}

onMounted(() => {
  loadRows()
})
</script>

<template>
  <section class="card">
    <h2>Discounts Module</h2>
    <p class="muted">Danh sách discount đang lấy từ endpoint `GET /admin/discounts`.</p>

    <div class="alert alert-error" v-if="error">{{ error }}</div>
    <div class="alert alert-success" v-if="!error && message">{{ message }}</div>

    <div class="control-row">
      <input v-model="search" placeholder="Tìm theo title/code" @keyup.enter="applySearch" />
      <select v-model.number="perPage" @change="applySearch" style="max-width: 120px;">
        <option :value="10">10</option>
        <option :value="20">20</option>
        <option :value="50">50</option>
      </select>
      <button class="btn-primary" @click="applySearch">Lọc</button>
      <button class="btn-outline" @click="loadRows">Reload</button>
    </div>
  </section>

  <ReusableTable :title="`Discounts (${total})`" :columns="columns" :rows="rows as unknown as Record<string, unknown>[]" :loading="loading">
    <template #cell-is_active="{ row }">
      <span :style="{ color: row.is_active ? '#0c6d3f' : '#b42318', fontWeight: '600' }">
        {{ row.is_active ? 'Yes' : 'No' }}
      </span>
    </template>
  </ReusableTable>

  <section class="card">
    <div class="control-row" style="justify-content: space-between; align-items: center;">
      <span class="muted">Page {{ page }} / {{ lastPage }} - Tổng {{ total }} bản ghi</span>
      <div class="control-row" style="margin: 0;">
        <button class="btn-outline" :disabled="page <= 1" @click="prevPage">Prev</button>
        <button class="btn-outline" :disabled="page >= lastPage" @click="nextPage">Next</button>
      </div>
    </div>
  </section>
</template>
