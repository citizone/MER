<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Blog Reports</h1>
          <p class="mer-hero__subtitle">
            Báo cáo vận hành nội dung Blog MER: hiệu suất bài viết, phân bố category/tag và chất lượng xuất bản theo trạng thái.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Làm mới</el-button>
        </div>
      </div>
    </section>

    <section class="mer-grid-4">
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng bài viết</div>
        <div class="mer-kpi__value">{{ Number(report.stats.total_posts || 0).toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Tổng lượt xem</div>
        <div class="mer-kpi__value">{{ Number(report.stats.total_views || 0).toLocaleString('vi-VN') }}</div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Categories / Tags</div>
        <div class="mer-kpi__value">
          {{ Number(report.stats.total_categories || 0).toLocaleString('vi-VN') }} / {{ Number(report.stats.total_tags || 0).toLocaleString('vi-VN') }}
        </div>
      </article>
      <article class="mer-kpi">
        <div class="mer-kpi__label">Avg views/post</div>
        <div class="mer-kpi__value">{{ Number(report.stats.average_views_per_post || 0).toLocaleString('vi-VN') }}</div>
      </article>
    </section>

    <el-row :gutter="14">
      <el-col :lg="8" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Xuất bản</strong></template>

          <div class="status-kpi-grid">
            <div>
              <small>Published</small>
              <strong>{{ Number(report.stats.published_posts || 0).toLocaleString('vi-VN') }}</strong>
            </div>
            <div>
              <small>Draft</small>
              <strong>{{ Number(report.stats.draft_posts || 0).toLocaleString('vi-VN') }}</strong>
            </div>
            <div>
              <small>Pending</small>
              <strong>{{ Number(report.stats.pending_posts || 0).toLocaleString('vi-VN') }}</strong>
            </div>
            <div>
              <small>Featured</small>
              <strong>{{ Number(report.stats.featured_posts || 0).toLocaleString('vi-VN') }}</strong>
            </div>
          </div>
        </el-card>

        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Tag Usage</strong></template>
          <el-table :data="report.tags_usage" stripe border max-height="420">
            <el-table-column prop="name" label="Tag" min-width="160" />
            <el-table-column prop="posts_count" label="Posts" width="100" align="right" />
            <el-table-column prop="status" label="Status" width="110" />
          </el-table>
        </el-card>
      </el-col>

      <el-col :lg="16" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Posts Per Category</strong></template>
          <el-table :data="report.posts_per_category" stripe border>
            <el-table-column prop="name" label="Category" min-width="220" />
            <el-table-column prop="slug" label="Slug" min-width="160" />
            <el-table-column prop="posts_count" label="Posts" width="100" align="right" />
            <el-table-column prop="status" label="Status" width="110" />
          </el-table>
        </el-card>

        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Top Viewed Posts</strong></template>
          <el-table :data="report.top_viewed_posts" stripe border>
            <el-table-column label="Bài viết" min-width="260" show-overflow-tooltip>
              <template #default="{ row }">
                <div class="cell-main">
                  <strong>{{ row.title }}</strong>
                  <small>{{ row.slug }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="views" label="Views" width="100" align="right" />
            <el-table-column prop="status" label="Status" width="110" />
            <el-table-column label="Published" width="170">
              <template #default="{ row }">{{ formatDate(row.published_at) }}</template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card class="mer-panel" shadow="never">
          <template #header><strong>Recent Posts</strong></template>
          <el-table :data="report.recent_posts" stripe border>
            <el-table-column label="Bài viết" min-width="260" show-overflow-tooltip>
              <template #default="{ row }">
                <div class="cell-main">
                  <strong>{{ row.title }}</strong>
                  <small>{{ row.slug }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="status" label="Status" width="110" />
            <el-table-column prop="views" label="Views" width="100" align="right" />
            <el-table-column label="Created" width="170">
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
import { Refresh } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { blogApi } from '@/api/blogs'
import type { BlogReport } from '@/types'

const report = ref<BlogReport>({
  stats: {
    total_posts: 0,
    total_views: 0,
    total_categories: 0,
    total_tags: 0,
    published_posts: 0,
    draft_posts: 0,
    pending_posts: 0,
    featured_posts: 0,
    average_views_per_post: 0,
  },
  posts_per_category: [],
  top_viewed_posts: [],
  recent_posts: [],
  tags_usage: [],
})

const formatDate = (value?: string | null) => {
  if (!value) {
    return '-'
  }

  return dayjs(value).format('DD/MM/YYYY HH:mm')
}

const reload = async () => {
  report.value = await blogApi.getReports()
}

onMounted(() => {
  void reload()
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

.status-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.status-kpi-grid > div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border: 1px solid var(--mer-border-color);
  border-radius: 10px;
}

.status-kpi-grid small {
  color: var(--mer-text-muted);
}
</style>
