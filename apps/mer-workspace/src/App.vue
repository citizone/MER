<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import WorkspaceHeader from '@/components/WorkspaceHeader.vue'

const authStore = useAuthStore()

onMounted(() => {
  authStore.hydrate()
})
</script>

<template>
  <div class="workspace-root">
    <WorkspaceHeader />
    <main class="workspace-main">
      <RouterView />
    </main>
  </div>
</template>
