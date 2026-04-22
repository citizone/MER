<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">Blog Settings</h1>
          <p class="mer-hero__subtitle">
            Cấu hình lõi cho API `/api/v1/mer/blogs`: mapping event/health, phân trang mặc định, cache TTL và tác giả fallback.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reload">Tải lại</el-button>
          <el-button type="primary" :loading="saving" @click="save">Lưu cấu hình</el-button>
        </div>
      </div>
    </section>

    <el-card class="mer-panel" shadow="never">
      <el-form label-width="220px">
        <el-row :gutter="12">
          <el-col :lg="12" :xs="24">
            <el-form-item label="Event category slug">
              <el-input v-model="form.eventCategorySlug" />
            </el-form-item>
          </el-col>
          <el-col :lg="12" :xs="24">
            <el-form-item label="Health category slug">
              <el-input v-model="form.healthCategorySlug" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :lg="8" :xs="24">
            <el-form-item label="Default per page">
              <el-input-number v-model="form.defaultPerPage" :min="1" :max="50" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :lg="8" :xs="24">
            <el-form-item label="Max per page">
              <el-input-number v-model="form.maxPerPage" :min="1" :max="100" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :lg="8" :xs="24">
            <el-form-item label="Recent per page">
              <el-input-number v-model="form.recentPerPage" :min="1" :max="100" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :lg="12" :xs="24">
            <el-form-item label="Default author">
              <el-input v-model="form.defaultAuthor" />
            </el-form-item>
          </el-col>
          <el-col :lg="12" :xs="24">
            <el-form-item label="Cache TTL (seconds)">
              <el-input-number v-model="form.cacheTtl" :min="30" :max="86400" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Notes">
          <el-input v-model="form.notes" type="textarea" :rows="4" maxlength="2000" show-word-limit />
        </el-form-item>
      </el-form>
    </el-card>

    <el-card class="mer-panel" shadow="never">
      <template #header>
        <strong>API Preview</strong>
      </template>

      <ul class="notes-list">
        <li><strong>Public list:</strong> <code>/api/v1/mer/blogs?category=event&page=1&per_page={{ form.defaultPerPage }}</code></li>
        <li><strong>Public detail:</strong> <code>/api/v1/mer/blogs?category=health&slug=sample-post</code></li>
        <li><strong>Admin list:</strong> <code>/api/v1/mer/blogs/all?page=1&per_page=20</code></li>
      </ul>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { blogApi } from '@/api/blogs'

const saving = ref(false)

const form = reactive({
  eventCategorySlug: 'event',
  healthCategorySlug: 'health',
  defaultPerPage: 9,
  maxPerPage: 50,
  recentPerPage: 5,
  defaultAuthor: 'MER Team',
  cacheTtl: 300,
  notes: '',
})

const reload = async () => {
  const settings = await blogApi.getSettings()

  Object.assign(form, {
    eventCategorySlug: settings.eventCategorySlug || 'event',
    healthCategorySlug: settings.healthCategorySlug || 'health',
    defaultPerPage: Number(settings.defaultPerPage || 9),
    maxPerPage: Number(settings.maxPerPage || 50),
    recentPerPage: Number(settings.recentPerPage || 5),
    defaultAuthor: settings.defaultAuthor || 'MER Team',
    cacheTtl: Number(settings.cacheTtl || 300),
    notes: settings.notes || '',
  })
}

const save = async () => {
  saving.value = true

  try {
    const updated = await blogApi.updateSettings({
      eventCategorySlug: form.eventCategorySlug.trim() || 'event',
      healthCategorySlug: form.healthCategorySlug.trim() || 'health',
      defaultPerPage: Number(form.defaultPerPage || 9),
      maxPerPage: Number(form.maxPerPage || 50),
      recentPerPage: Number(form.recentPerPage || 5),
      defaultAuthor: form.defaultAuthor.trim() || 'MER Team',
      cacheTtl: Number(form.cacheTtl || 300),
      notes: form.notes.trim() || '',
    })

    Object.assign(form, updated)
    ElMessage.success('Đã cập nhật Blog settings')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void reload()
})
</script>

<style scoped>
.notes-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: var(--mer-text-muted);
}

.notes-list code {
  color: var(--mer-text-primary);
}
</style>
