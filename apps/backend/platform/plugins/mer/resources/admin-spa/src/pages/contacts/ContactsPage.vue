<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Contact & Support Center</h1>
          <p class="mer-hero__subtitle">
            Quản trị thông tin trang liên hệ và danh sách contact submissions theo luồng MER frontend.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>
    </section>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="Contact Page" name="page">
        <el-card class="mer-panel" shadow="never" v-loading="loading.page">
          <el-form label-width="170px">
            <el-form-item label="Tiêu đề">
              <el-input v-model="pageForm.title" />
            </el-form-item>
            <el-form-item label="Mô tả mở đầu">
              <el-input v-model="pageForm.introContent" type="textarea" :rows="2" />
            </el-form-item>

            <el-row :gutter="12">
              <el-col :span="12">
                <el-form-item label="Email">
                  <el-input v-model="pageForm.email" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="Điện thoại">
                  <el-input v-model="pageForm.phone" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-form-item label="Địa chỉ">
              <el-input v-model="pageForm.address" />
            </el-form-item>

            <el-row :gutter="12">
              <el-col :span="8">
                <el-form-item label="Latitude">
                  <el-input-number v-model="pageForm.mapLatitude" :step="0.0001" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="Longitude">
                  <el-input-number v-model="pageForm.mapLongitude" :step="0.0001" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="Business hours">
                  <el-input v-model="pageForm.businessHours" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-form-item label="Map Embed URL">
              <el-input v-model="pageForm.mapEmbedUrl" />
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="saving.page" @click="savePageInfo">Lưu Contact Page</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Submissions" name="submissions">
        <el-card class="mer-panel" shadow="never" v-loading="loading.submissions">
          <div class="mer-toolbar">
            <div class="mer-toolbar__left">
              <el-input
                v-model="submissionQuery.search"
                :prefix-icon="Search"
                clearable
                style="width: 280px"
                placeholder="Tìm theo tên/email/sđt"
                @input="debouncedSearch"
              />
              <el-select
                v-model="submissionQuery.status"
                clearable
                style="width: 160px"
                placeholder="Trạng thái"
                @change="fetchSubmissions"
              >
                <el-option label="unread" value="unread" />
                <el-option label="read" value="read" />
              </el-select>
            </div>
          </div>

          <el-table :data="submissions" stripe border>
            <el-table-column prop="id" label="ID" width="110" />
            <el-table-column label="Người gửi" min-width="240">
              <template #default="{ row }">
                <div class="cell-main">
                  <strong>{{ row.name }}</strong>
                  <small>{{ row.email }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="phone" label="Điện thoại" width="150" />
            <el-table-column prop="subject" label="Tiêu đề" min-width="220" show-overflow-tooltip />
            <el-table-column label="Status" width="120">
              <template #default="{ row }">
                <span class="mer-status-pill" :class="row.status === 'read' ? 'is-info' : 'is-warning'">
                  {{ row.status || 'unread' }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="Thời gian" width="170">
              <template #default="{ row }">{{ formatDate(row.createdAt) }}</template>
            </el-table-column>
          </el-table>

          <div class="table-pagination">
            <el-pagination
              v-model:current-page="submissionPagination.page"
              v-model:page-size="submissionPagination.per_page"
              :page-sizes="[10, 20, 50]"
              :total="submissionPagination.total"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="fetchSubmissions"
              @size-change="onSubmissionSizeChange"
            />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { debounce } from 'lodash-es'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { Refresh, Search } from '@element-plus/icons-vue'
import { contactsApi } from '@/api/contacts'
import type { ContactSubmission } from '@/types'

const activeTab = ref<'page' | 'submissions'>('page')

const loading = reactive({
  page: false,
  submissions: false,
})

const saving = reactive({
  page: false,
})

const pageForm = reactive({
  title: '',
  introContent: '',
  address: '',
  email: '',
  phone: '',
  businessHours: '',
  mapLatitude: 0,
  mapLongitude: 0,
  mapEmbedUrl: '',
})

const submissions = ref<ContactSubmission[]>([])

const submissionPagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const submissionQuery = reactive({
  search: '',
  status: '',
})

const formatDate = (value?: string) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const fetchPageInfo = async () => {
  loading.page = true

  try {
    const data = await contactsApi.getPageInfo()

    pageForm.title = String(data.title || '')
    pageForm.introContent = String(data.introContent || '')
    pageForm.address = String(data.address || '')
    pageForm.email = String(data.email || '')
    pageForm.phone = String(data.phone || '')
    pageForm.businessHours = String(data.businessHours || '')
    pageForm.mapLatitude = Number(data.map?.latitude || 0)
    pageForm.mapLongitude = Number(data.map?.longitude || 0)
    pageForm.mapEmbedUrl = String(data.map?.embedUrl || '')
  } finally {
    loading.page = false
  }
}

const savePageInfo = async () => {
  saving.page = true

  try {
    await contactsApi.updatePageInfo({
      title: pageForm.title,
      introContent: pageForm.introContent,
      address: pageForm.address,
      email: pageForm.email,
      phone: pageForm.phone,
      businessHours: pageForm.businessHours,
      map: {
        latitude: pageForm.mapLatitude,
        longitude: pageForm.mapLongitude,
        embedUrl: pageForm.mapEmbedUrl,
      },
    })

    ElMessage.success('Đã cập nhật Contact Page')
    await fetchPageInfo()
  } finally {
    saving.page = false
  }
}

const fetchSubmissions = async () => {
  loading.submissions = true

  try {
    const result = await contactsApi.getSubmissions({
      page: submissionPagination.page,
      per_page: submissionPagination.per_page,
      search: submissionQuery.search,
      status: submissionQuery.status,
    })

    submissions.value = result.items
    submissionPagination.page = result.page
    submissionPagination.per_page = result.per_page
    submissionPagination.total = result.total
    submissionPagination.last_page = result.last_page
  } finally {
    loading.submissions = false
  }
}

const debouncedSearch = debounce(() => {
  submissionPagination.page = 1
  fetchSubmissions()
}, 450)

const onSubmissionSizeChange = () => {
  submissionPagination.page = 1
  fetchSubmissions()
}

const reload = async () => {
  await Promise.all([fetchPageInfo(), fetchSubmissions()])
}

onMounted(() => {
  reload()
})
</script>

<style scoped>
.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.cell-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-main small {
  color: var(--mer-text-muted);
}
</style>
