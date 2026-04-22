<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Review Center</h1>
          <p class="mer-hero__subtitle">
            Theo dõi đánh giá sản phẩm, ưu tiên review chờ duyệt và phản hồi nhanh từ đội vận hành.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>
    </section>

    <el-card class="mer-panel" shadow="never">
      <el-table :data="rows" v-loading="loading" stripe border>
        <el-table-column prop="id" label="ID" width="110" />
        <el-table-column prop="product_name" label="Sản phẩm" min-width="220" />
        <el-table-column prop="customer_name" label="Khách hàng" min-width="170" />
        <el-table-column label="Rating" width="130" align="center">
          <template #default="{ row }">
            <el-rate :model-value="row.rating" disabled />
          </template>
        </el-table-column>
        <el-table-column prop="comment" label="Nhận xét" min-width="260" show-overflow-tooltip />
        <el-table-column label="Trạng thái" width="140">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="statusClass(row.status)">{{ row.status || 'pending' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Ngày tạo" width="170">
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import dayjs from 'dayjs'
import { Refresh } from '@element-plus/icons-vue'
import { reviewApi } from '@/api/reviews'
import type { ReviewItem } from '@/types'

const loading = ref(false)
const rows = ref<ReviewItem[]>([])

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : '-'
}

const statusClass = (status?: string | null) => {
  if (status === 'approved') {
    return 'is-success'
  }

  if (status === 'rejected') {
    return 'is-danger'
  }

  return 'is-warning'
}

const reload = async () => {
  loading.value = true
  try {
    rows.value = await reviewApi.getAll()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  reload()
})
</script>
