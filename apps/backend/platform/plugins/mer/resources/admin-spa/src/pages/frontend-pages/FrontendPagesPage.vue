<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Frontend Pages Hub</h1>
          <p class="mer-hero__subtitle">
            Quản trị nội dung và cấu hình hiển thị từng trang frontend, giúp đội vận hành cập nhật nhanh và đồng bộ.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>
    </section>

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            :prefix-icon="Search"
            clearable
            style="width: 280px"
            placeholder="Tìm theo tên/route"
            @input="debouncedSearch"
          />

          <el-select v-model="query.group" clearable style="width: 170px" placeholder="Group" @change="reload">
            <el-option label="company" value="company" />
            <el-option label="content" value="content" />
            <el-option label="catalog" value="catalog" />
            <el-option label="checkout" value="checkout" />
            <el-option label="auth" value="auth" />
          </el-select>

          <el-select
            v-model="query.status"
            clearable
            style="width: 160px"
            placeholder="Trạng thái"
            @change="reload"
          >
            <el-option label="published" value="published" />
            <el-option label="draft" value="draft" />
            <el-option label="pending" value="pending" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="page_key" label="Page Key" width="170" />
        <el-table-column label="Tên trang" min-width="220">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.name }}</strong>
              <small>{{ row.description || '-' }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="group_name" label="Group" width="170" />
        <el-table-column prop="route_path" label="Route" min-width="220" />
        <el-table-column label="Status" width="130">
          <template #default="{ row }">
            <span class="mer-status-pill" :class="statusClass(row.status)">{{ row.status || 'draft' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Thao tác" width="180" fixed="right">
          <template #default="{ row }">
            <el-space>
              <el-button link type="info" @click="openDetail(row)">Chi tiết</el-button>
              <el-button link type="primary" @click="openEdit(row)">Cấu hình</el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.per_page"
          :page-sizes="[10, 20, 50, 100]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="reload"
          @size-change="onSizeChange"
        />
      </div>
    </el-card>

    <el-drawer v-model="detail.visible" title="Frontend Page Detail" size="720px">
      <div v-if="detail.page" class="detail-wrap">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="Page Key">{{ detail.page.page_key }}</el-descriptions-item>
          <el-descriptions-item label="Tên">{{ detail.page.name }}</el-descriptions-item>
          <el-descriptions-item label="Route">{{ detail.page.route_path }}</el-descriptions-item>
          <el-descriptions-item label="Example route">{{ detail.page.route_example_path || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Frontend URL">{{ detail.page.frontend_example_url || '-' }}</el-descriptions-item>
          <el-descriptions-item label="Status">{{ detail.page.status || '-' }}</el-descriptions-item>
        </el-descriptions>

        <el-divider />

        <h4 class="detail-title">API Endpoints</h4>
        <el-empty v-if="!detail.page.api_endpoints?.length" description="Không có endpoint" />
        <el-table v-else :data="detail.page.api_endpoints" stripe border>
          <el-table-column prop="method" label="Method" width="100" />
          <el-table-column prop="label" label="Label" min-width="170" />
          <el-table-column prop="url" label="URL" min-width="220" show-overflow-tooltip />
          <el-table-column prop="example_url" label="Example" min-width="220" show-overflow-tooltip />
        </el-table>
      </div>
    </el-drawer>

    <el-dialog v-model="editor.visible" title="Cập nhật cấu hình trang" width="900px" destroy-on-close>
      <el-form label-width="140px">
        <el-form-item label="Page Key">
          <el-input :model-value="editor.form.page_key" disabled />
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="Status">
              <el-select v-model="editor.form.status" style="width: 100%">
                <el-option label="published" value="published" />
                <el-option label="draft" value="draft" />
                <el-option label="pending" value="pending" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Notes">
              <el-input v-model="editor.form.notes" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Config (JSON)">
          <el-input
            v-model="editor.form.configJson"
            type="textarea"
            :rows="10"
            placeholder="Nhập JSON config"
          />
        </el-form-item>

        <el-form-item label="Meta (JSON)">
          <el-input
            v-model="editor.form.metaJson"
            type="textarea"
            :rows="8"
            placeholder="Nhập JSON meta"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editor.visible = false">Hủy</el-button>
        <el-button type="primary" :loading="saving" @click="submitUpdate">Lưu cấu hình</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { debounce } from 'lodash-es'
import { ElMessage } from 'element-plus'
import { Refresh, Search } from '@element-plus/icons-vue'
import { frontendPagesApi } from '@/api/frontend-pages'
import type { FrontendPage, MerListResult } from '@/types'

const loading = ref(false)
const saving = ref(false)
const rows = ref<FrontendPage[]>([])

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const query = reactive({
  search: '',
  group: '',
  status: '',
})

const detail = reactive({
  visible: false,
  page: null as FrontendPage | null,
})

const editor = reactive({
  visible: false,
  form: {
    page_key: '',
    status: 'published',
    notes: '',
    configJson: '{}',
    metaJson: '{}',
  },
})

const statusClass = (status?: string) => {
  if (status === 'published') {
    return 'is-success'
  }

  if (status === 'pending') {
    return 'is-warning'
  }

  return 'is-info'
}

const fetchRows = async () => {
  loading.value = true

  try {
    const result: MerListResult<FrontendPage> = await frontendPagesApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      group: query.group,
      status: query.status,
      search: query.search,
    })

    rows.value = result.items
    pagination.page = result.page
    pagination.per_page = result.per_page
    pagination.total = result.total
    pagination.last_page = result.last_page
  } finally {
    loading.value = false
  }
}

const reload = () => {
  fetchRows()
}

const debouncedSearch = debounce(() => {
  pagination.page = 1
  fetchRows()
}, 450)

const onSizeChange = () => {
  pagination.page = 1
  fetchRows()
}

const openDetail = async (row: FrontendPage) => {
  detail.visible = true
  detail.page = await frontendPagesApi.getByKey(row.page_key, false)
}

const openEdit = async (row: FrontendPage) => {
  const page = await frontendPagesApi.getByKey(row.page_key, true)

  editor.form.page_key = page.page_key
  editor.form.status = page.status || 'published'
  editor.form.notes = String(page.notes || '')
  editor.form.configJson = JSON.stringify(page.config || {}, null, 2)
  editor.form.metaJson = JSON.stringify(page.meta || {}, null, 2)
  editor.visible = true
}

const submitUpdate = async () => {
  saving.value = true

  try {
    const config = JSON.parse(editor.form.configJson || '{}')
    const meta = JSON.parse(editor.form.metaJson || '{}')

    await frontendPagesApi.update(editor.form.page_key, {
      status: editor.form.status,
      notes: editor.form.notes,
      config,
      meta,
    })

    ElMessage.success('Cập nhật frontend page thành công')
    editor.visible = false
    fetchRows()
  } catch (error: any) {
    const message = String(error?.message || 'Config JSON hoặc Meta JSON không hợp lệ.')
    ElMessage.error(message)
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  fetchRows()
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

.detail-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-title {
  margin: 0;
}
</style>
