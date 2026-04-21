<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Blogs MER</h1>
          <p class="mer-hero__subtitle">
            Theo dõi nội dung blog theo domain event/health; hỗ trợ lọc trạng thái và từ khóa.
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
      title="Blogs API quản trị yêu cầu quyền admin token; đang hiển thị dữ liệu public/demo." />

    <el-card class="mer-panel" shadow="never">
      <div class="mer-toolbar">
        <div class="mer-toolbar__left">
          <el-input
            v-model="query.search"
            :prefix-icon="Search"
            style="width: 300px"
            placeholder="Tìm theo tiêu đề, slug"
            clearable
            @input="debouncedSearch"
          />
          <el-select v-model="query.category" style="width: 170px" clearable placeholder="Category" @change="reload">
            <el-option label="event" value="event" />
            <el-option label="health" value="health" />
          </el-select>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe border>
        <el-table-column prop="id" label="ID" width="100" />
        <el-table-column label="Tiêu đề" min-width="260">
          <template #default="{ row }">
            <div class="cell-main">
              <strong>{{ row.title }}</strong>
              <small>{{ row.slug }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="author" label="Tác giả" width="140" />
        <el-table-column prop="status" label="Status" width="120" />
        <el-table-column label="Featured" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.featured ? 'success' : 'info'">{{ row.featured ? 'Yes' : 'No' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="views" label="Views" width="120" align="right" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import { blogApi } from '@/api/blogs'
import type { BlogPost } from '@/types'

const apiWarning = ref(false)
const loading = ref(false)
const rows = ref<BlogPost[]>([])

const query = reactive({
  search: '',
  category: '',
})

const setFallback = () => {
  rows.value = [
    {
      id: 'blog_demo_1',
      title: 'MER Campaign Event 2026',
      slug: 'mer-campaign-event-2026',
      author: 'MER Team',
      status: 'published',
      featured: true,
      views: 2350,
    },
    {
      id: 'blog_demo_2',
      title: 'Health Review: Product Lifecycle',
      slug: 'health-review-product-lifecycle',
      author: 'MER Team',
      status: 'draft',
      featured: false,
      views: 980,
    },
  ]
}

const reload = async () => {
  loading.value = true

  try {
    apiWarning.value = false
    const list = await blogApi.getAll({
      page: 1,
      per_page: 100,
      search: query.search,
      category: query.category,
    })

    rows.value = list.items
  } catch {
    apiWarning.value = true
    setFallback()
  } finally {
    loading.value = false
  }
}

const debouncedSearch = debounce(() => {
  reload()
}, 450)

onMounted(() => {
  reload()
})
</script>

<style scoped>
.cell-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-main small {
  color: var(--mer-text-muted);
}
</style>
