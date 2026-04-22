<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Media MER</h1>
          <p class="mer-hero__subtitle">
            Quản lý thư viện media tập trung, tìm nhanh theo album hoặc đường dẫn file và xem chi tiết ngay tại màn hình.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reloadAll">Làm mới</el-button>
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
        <div class="mer-kpi__label">Tổng album</div>
        <div class="mer-kpi__value">{{ albumPagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng file</div>
        <div class="mer-kpi__value">{{ filePagination.total.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Album đang xem</div>
        <div class="mer-kpi__value">{{ albums.length.toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">File đang xem</div>
        <div class="mer-kpi__value">{{ files.length.toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-row :gutter="14">
      <el-col :lg="10" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header>
            <div class="mer-toolbar">
              <strong>Albums</strong>
            </div>
          </template>

          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="albumQuery.search"
                :prefix-icon="Search"
                clearable
                style="width: 100%"
                placeholder="Tìm album theo tên hoặc slug"
                @input="debouncedAlbumSearch"
              />
            </div>
          </div>

          <el-table :data="albums" v-loading="loading.albums" stripe border @sort-change="handleAlbumSort">
            <el-table-column prop="id" label="ID" width="80" sortable />
            <el-table-column prop="name" label="Tên album" min-width="180" sortable />
            <el-table-column prop="slug" label="Slug" width="130" sortable />
            <el-table-column prop="items_count" label="Items" width="90" align="center" sortable />
            <el-table-column label="Thao tác" width="100" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openAlbumDetail(row)">Xem</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="table-pagination compact">
            <el-pagination
              v-model:current-page="albumPagination.page"
              v-model:page-size="albumPagination.per_page"
              :page-sizes="[10, 20, 50, 100]"
              :total="albumPagination.total"
              layout="total, sizes, prev, pager, next"
              @current-change="fetchAlbums"
              @size-change="onAlbumSizeChange"
            />
          </div>
        </el-card>
      </el-col>

      <el-col :lg="14" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header>
            <div class="mer-toolbar">
              <strong>Media Files</strong>
            </div>
          </template>

          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="fileQuery.search"
                :prefix-icon="Search"
                clearable
                style="width: 260px"
                placeholder="Tìm theo path"
                @input="debouncedFileSearch"
              />
              <el-select
                v-model="fileQuery.album_id"
                clearable
                style="width: 220px"
                placeholder="Lọc theo album"
                @change="onFileFilterChange"
              >
                <el-option v-for="item in albumOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </div>
          </div>

          <el-table :data="files" v-loading="loading.files" stripe border @sort-change="handleFileSort">
            <el-table-column prop="id" label="ID" width="80" sortable />
            <el-table-column label="Preview" width="100" align="center">
              <template #default="{ row }">
                <el-image :src="row.thumb || row.url" fit="cover" style="width: 46px; height: 46px; border-radius: 8px" />
              </template>
            </el-table-column>
            <el-table-column prop="path" label="Path" min-width="260" sortable show-overflow-tooltip />
            <el-table-column label="Ngày tạo" prop="created_at" width="170" sortable>
              <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
            </el-table-column>
            <el-table-column label="Thao tác" width="100" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openFileDetail(row)">Xem</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="table-pagination">
            <el-pagination
              v-model:current-page="filePagination.page"
              v-model:page-size="filePagination.per_page"
              :page-sizes="[10, 20, 50, 100]"
              :total="filePagination.total"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="fetchFiles"
              @size-change="onFileSizeChange"
            />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-drawer v-model="detail.visible" :title="detail.title" size="620px" destroy-on-close>
      <div v-if="detail.type === 'album' && detail.album" class="detail-wrap">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="ID">{{ detail.album.id }}</el-descriptions-item>
          <el-descriptions-item label="Tên">{{ detail.album.name }}</el-descriptions-item>
          <el-descriptions-item label="Slug">{{ detail.album.slug }}</el-descriptions-item>
          <el-descriptions-item label="Số file">{{ detail.album.items_count }}</el-descriptions-item>
          <el-descriptions-item label="Ngày tạo">{{ formatDate(detail.album.created_at) }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <div v-if="detail.type === 'file' && detail.file" class="detail-wrap">
        <el-image :src="detail.file.url" fit="contain" class="detail-image" />

        <el-descriptions :column="1" border>
          <el-descriptions-item label="ID">{{ detail.file.id }}</el-descriptions-item>
          <el-descriptions-item label="Album ID">{{ detail.file.album_id || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Path">{{ detail.file.path }}</el-descriptions-item>
          <el-descriptions-item label="URL">{{ detail.file.url }}</el-descriptions-item>
          <el-descriptions-item label="Ngày tạo">{{ formatDate(detail.file.created_at) }}</el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { Refresh, Search } from '@element-plus/icons-vue'
import { mediaApi } from '@/api/media'
import type { MediaAlbum, MediaFile, MerListResult } from '@/types'

const loading = reactive({
  albums: false,
  files: false,
})

const apiWarning = ref('')

const albums = ref<MediaAlbum[]>([])
const files = ref<MediaFile[]>([])
const albumOptions = ref<MediaAlbum[]>([])

const albumQuery = reactive({
  search: '',
  sort_by: '',
  sort_order: 'desc' as 'asc' | 'desc',
})

const fileQuery = reactive({
  search: '',
  album_id: undefined as number | undefined,
  sort_by: '',
  sort_order: 'desc' as 'asc' | 'desc',
})

const albumPagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const filePagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const detail = reactive({
  visible: false,
  type: 'album' as 'album' | 'file',
  title: 'Chi tiết',
  album: null as MediaAlbum | null,
  file: null as MediaFile | null,
})

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('DD/MM/YYYY HH:mm') : '-'
}

const fetchAlbumOptions = async () => {
  const list = await mediaApi.getAlbums({ page: 1, per_page: 200 })
  albumOptions.value = list.items
}

const fetchAlbums = async () => {
  loading.albums = true

  try {
    apiWarning.value = ''

    const result: MerListResult<MediaAlbum> = await mediaApi.getAlbums({
      page: albumPagination.page,
      per_page: albumPagination.per_page,
      search: albumQuery.search,
      sort_by: albumQuery.sort_by,
      sort_order: albumQuery.sort_order,
    })

    albums.value = result.items
    albumPagination.page = result.page
    albumPagination.per_page = result.per_page
    albumPagination.total = result.total
    albumPagination.last_page = result.last_page
  } catch (error: any) {
    apiWarning.value = String(error?.response?.data?.message || 'Không thể tải danh sách album media.')
    albums.value = []
  } finally {
    loading.albums = false
  }
}

const fetchFiles = async () => {
  loading.files = true

  try {
    apiWarning.value = ''

    const result: MerListResult<MediaFile> = await mediaApi.getFiles({
      page: filePagination.page,
      per_page: filePagination.per_page,
      search: fileQuery.search,
      album_id: fileQuery.album_id,
      sort_by: fileQuery.sort_by,
      sort_order: fileQuery.sort_order,
    })

    files.value = result.items
    filePagination.page = result.page
    filePagination.per_page = result.per_page
    filePagination.total = result.total
    filePagination.last_page = result.last_page
  } catch (error: any) {
    apiWarning.value = String(error?.response?.data?.message || 'Không thể tải danh sách file media.')
    files.value = []
  } finally {
    loading.files = false
  }
}

const reloadAll = async () => {
  await Promise.all([fetchAlbumOptions(), fetchAlbums(), fetchFiles()])
}

const onAlbumSizeChange = () => {
  albumPagination.page = 1
  fetchAlbums()
}

const onFileSizeChange = () => {
  filePagination.page = 1
  fetchFiles()
}

const onFileFilterChange = () => {
  filePagination.page = 1
  fetchFiles()
}

const debouncedAlbumSearch = debounce(() => {
  albumPagination.page = 1
  fetchAlbums()
}, 350)

const debouncedFileSearch = debounce(() => {
  filePagination.page = 1
  fetchFiles()
}, 350)

const handleAlbumSort = ({ prop, order }: { prop: string; order: 'ascending' | 'descending' | null }) => {
  if (!prop || !order) {
    albumQuery.sort_by = ''
    albumQuery.sort_order = 'desc'
  } else {
    albumQuery.sort_by = prop
    albumQuery.sort_order = order === 'ascending' ? 'asc' : 'desc'
  }

  fetchAlbums()
}

const handleFileSort = ({ prop, order }: { prop: string; order: 'ascending' | 'descending' | null }) => {
  if (!prop || !order) {
    fileQuery.sort_by = ''
    fileQuery.sort_order = 'desc'
  } else {
    fileQuery.sort_by = prop
    fileQuery.sort_order = order === 'ascending' ? 'asc' : 'desc'
  }

  fetchFiles()
}

const openAlbumDetail = (row: MediaAlbum) => {
  detail.type = 'album'
  detail.title = 'Chi tiết album'
  detail.album = row
  detail.file = null
  detail.visible = true
}

const openFileDetail = (row: MediaFile) => {
  detail.type = 'file'
  detail.title = 'Chi tiết file media'
  detail.file = row
  detail.album = null
  detail.visible = true
}

onMounted(() => {
  reloadAll()
})
</script>

<style scoped>
.table-pagination {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}

.table-pagination.compact {
  justify-content: flex-start;
}

.detail-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-image {
  width: 100%;
  max-height: 280px;
  border-radius: 10px;
  border: 1px solid var(--mer-border);
  background: var(--mer-surface-muted);
}
</style>
