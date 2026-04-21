<template>
  <el-config-provider :locale="locale">
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
  </el-config-provider>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import viVN from 'element-plus/es/locale/lang/vi'
import enUS from 'element-plus/es/locale/lang/en'

const locale = computed(() => {
  const lang = localStorage.getItem('mer_locale') || 'vi'
  return lang === 'vi' ? viVN : enUS
})
</script>

<style lang="scss">
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
