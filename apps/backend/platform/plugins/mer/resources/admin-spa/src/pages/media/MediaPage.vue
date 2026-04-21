<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Media MER</h1>
          <p class="mer-hero__subtitle">
            Quản trị album và file media từ MER API, dùng cho sản phẩm/nội dung với cấu trúc lưu trữ tập trung.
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
      title="Media API cần token xác thực. Đang hiển thị dữ liệu demo để kiểm tra UI." />

    <el-row :gutter="14">
      <el-col :lg="10" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Albums</strong></template>
          <el-table :data="albums" v-loading="loading" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="name" label="Tên album" min-width="160" />
            <el-table-column prop="slug" label="Slug" width="130" />
            <el-table-column prop="items_count" label="Items" width="90" align="center" />
          </el-table>
        </el-card>
      </el-col>

      <el-col :lg="14" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Media Files</strong></template>
          <el-table :data="files" v-loading="loading" stripe border>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column label="Preview" width="100" align="center">
              <template #default="{ row }">
                <el-image :src="row.url" fit="cover" style="width: 46px; height: 46px; border-radius: 8px" />
              </template>
            </el-table-column>
            <el-table-column prop="path" label="Path" min-width="260" show-overflow-tooltip />
            <el-table-column prop="created_at" label="Ngày tạo" width="170">
              <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import dayjs from 'dayjs'
import { Refresh } from '@element-plus/icons-vue'
import { mediaApi } from '@/api/media'
import type { MediaAlbum, MediaFile } from '@/types'

const loading = ref(false)
const apiWarning = ref(false)

const albums = ref<MediaAlbum[]>([])
const files = ref<MediaFile[]>([])

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const setFallback = () => {
  albums.value = [
    {
      id: 1,
      name: 'General Uploads',
      slug: 'general-uploads',
      items_count: 15,
    },
  ]

  files.value = [
    {
      id: 10,
      path: 'mer/media/demo-1.jpg',
      url: 'https://via.placeholder.com/80x80.png?text=MER',
    },
  ]
}

const reload = async () => {
  loading.value = true

  try {
    apiWarning.value = false
    const [albumsData, filesData] = await Promise.all([
      mediaApi.getAlbums({ page: 1, per_page: 50 }),
      mediaApi.getFiles({ page: 1, per_page: 50 }),
    ])

    albums.value = albumsData.items
    files.value = filesData.items
  } catch {
    apiWarning.value = true
    setFallback()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  reload()
})
</script>
