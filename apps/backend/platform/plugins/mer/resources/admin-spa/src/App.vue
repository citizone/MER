<template>
  <el-config-provider :locale="viLocale">
    <router-view />
  </el-config-provider>
</template>

<script setup lang="ts">
import viLocale from 'element-plus/es/locale/lang/vi'
</script>
