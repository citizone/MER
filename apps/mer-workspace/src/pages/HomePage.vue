<script setup lang="ts">
import { onMounted, ref } from 'vue'
import JsonEditorCard from '@/components/JsonEditorCard.vue'
import { getFrontendPage, updateFrontendPage } from '@/services/mer-api'
import { useAuthStore } from '@/stores/auth'
import type { FrontendPagePayload } from '@/types/frontend-page'

const authStore = useAuthStore()

const loading = ref(false)
const saving = ref(false)
const error = ref('')
const success = ref('')

const status = ref('published')
const notes = ref('')
const configJson = ref('{}')
const meta = ref<Record<string, unknown>>({})
const payload = ref<FrontendPagePayload | null>(null)

function clearMessages(): void {
  error.value = ''
  success.value = ''
}

function parseConfig(): Record<string, unknown> {
  const parsed = JSON.parse(configJson.value)

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Config phải là JSON object hợp lệ.')
  }

  return parsed as Record<string, unknown>
}

async function loadHomePage(): Promise<void> {
  clearMessages()
  loading.value = true

  try {
    const data = await getFrontendPage('home')
    payload.value = data
    status.value = String(data.status || 'published')
    notes.value = String(data.notes || '')
    meta.value = data.meta || {}
    configJson.value = JSON.stringify(data.config || {}, null, 2)
  } catch (loadError) {
    error.value = loadError instanceof Error ? loadError.message : 'Không thể tải Home payload.'
  } finally {
    loading.value = false
  }
}

async function saveHomePage(): Promise<void> {
  if (!authStore.isAuthenticated) {
    error.value = 'Cần đăng nhập MER Admin API trước khi lưu.'
    return
  }

  clearMessages()
  saving.value = true

  try {
    const config = parseConfig()
    const updated = await updateFrontendPage('home', {
      status: status.value,
      notes: notes.value,
      config,
      meta: meta.value,
    })

    payload.value = updated
    configJson.value = JSON.stringify(updated.config || {}, null, 2)
    success.value = 'Đã cập nhật Home API payload thành công.'
  } catch (saveError) {
    error.value = saveError instanceof Error ? saveError.message : 'Không thể lưu Home payload.'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadHomePage()
})
</script>

<template>
  <section class="card">
    <h2>Home Module</h2>
    <p class="muted">Quản lý payload `frontend-pages/home` trực tiếp bằng REST API.</p>

    <div class="alert alert-error" v-if="error">{{ error }}</div>
    <div class="alert alert-success" v-if="success">{{ success }}</div>

    <div class="grid-2">
      <div>
        <label>Trạng thái</label>
        <select v-model="status" :disabled="loading || saving">
          <option value="published">published</option>
          <option value="draft">draft</option>
          <option value="pending">pending</option>
        </select>
      </div>
      <div>
        <label>Page key</label>
        <input :value="payload?.page_key || 'home'" disabled />
      </div>
    </div>

    <div style="margin-top: 10px;">
      <label>Notes</label>
      <textarea v-model="notes" :disabled="loading || saving" style="min-height: 90px;" />
    </div>

    <div class="control-row" style="margin-top: 10px;">
      <button class="btn-outline" :disabled="loading || saving" @click="loadHomePage">Reload</button>
      <button class="btn-primary" :disabled="loading || saving" @click="saveHomePage">
        {{ saving ? 'Đang lưu...' : 'Lưu Home Payload' }}
      </button>
    </div>
  </section>

  <JsonEditorCard
    v-model="configJson"
    title="Home Config JSON"
    description="Toàn bộ cấu hình Home được sửa trực tiếp ở đây và gửi về API `PUT /frontend-pages/home`."
  />
</template>
