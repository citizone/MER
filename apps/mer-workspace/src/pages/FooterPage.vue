<script setup lang="ts">
import { onMounted, ref } from 'vue'
import JsonEditorCard from '@/components/JsonEditorCard.vue'
import { getFrontendPage, updateFrontendPage } from '@/services/mer-api'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const loading = ref(false)
const saving = ref(false)
const error = ref('')
const success = ref('')
const status = ref('published')
const notes = ref('')
const footerJson = ref('{}')
const fullConfig = ref<Record<string, unknown>>({})
const meta = ref<Record<string, unknown>>({})

function pickFooterConfig(source: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(source).filter(([key]) => key.toLowerCase().includes('footer')))
}

function mergeIntoFullConfig(footerConfig: Record<string, unknown>): Record<string, unknown> {
  const merged = { ...fullConfig.value }

  Object.keys(merged).forEach((key) => {
    if (key.toLowerCase().includes('footer')) {
      delete merged[key]
    }
  })

  return {
    ...merged,
    ...footerConfig,
  }
}

function clearMessages(): void {
  error.value = ''
  success.value = ''
}

async function loadFooterModule(): Promise<void> {
  clearMessages()
  loading.value = true

  try {
    const data = await getFrontendPage('home')
    status.value = String(data.status || 'published')
    notes.value = String(data.notes || '')
    fullConfig.value = (data.config || {}) as Record<string, unknown>
    meta.value = data.meta || {}

    const footerConfig = pickFooterConfig(fullConfig.value)
    footerJson.value = JSON.stringify(footerConfig, null, 2)
  } catch (loadError) {
    error.value = loadError instanceof Error ? loadError.message : 'Không thể tải Footer payload.'
  } finally {
    loading.value = false
  }
}

async function saveFooterModule(): Promise<void> {
  if (!authStore.isAuthenticated) {
    error.value = 'Cần đăng nhập MER Admin API trước khi lưu.'
    return
  }

  clearMessages()
  saving.value = true

  try {
    const parsed = JSON.parse(footerJson.value)

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Footer config phải là JSON object hợp lệ.')
    }

    const updated = await updateFrontendPage('home', {
      status: status.value,
      notes: notes.value,
      config: mergeIntoFullConfig(parsed as Record<string, unknown>),
      meta: meta.value,
    })

    fullConfig.value = (updated.config || {}) as Record<string, unknown>
    footerJson.value = JSON.stringify(pickFooterConfig(fullConfig.value), null, 2)
    success.value = 'Đã cập nhật Footer payload thành công.'
  } catch (saveError) {
    error.value = saveError instanceof Error ? saveError.message : 'Không thể lưu Footer payload.'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadFooterModule()
})
</script>

<template>
  <section class="card">
    <h2>Footer Module</h2>
    <p class="muted">Tách phần khóa có chứa `footer` từ Home config để chỉnh sửa độc lập.</p>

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
        <label>Notes</label>
        <input v-model="notes" :disabled="loading || saving" />
      </div>
    </div>

    <div class="control-row" style="margin-top: 10px;">
      <button class="btn-outline" :disabled="loading || saving" @click="loadFooterModule">Reload</button>
      <button class="btn-primary" :disabled="loading || saving" @click="saveFooterModule">
        {{ saving ? 'Đang lưu...' : 'Lưu Footer Payload' }}
      </button>
    </div>
  </section>

  <JsonEditorCard
    v-model="footerJson"
    title="Footer Config JSON"
    description="Chỉ lưu các key có chứa `footer`. Phần còn lại của Home config được giữ nguyên."
  />
</template>
