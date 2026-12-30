<script setup lang="ts">
const { settings } = useSettings();
await settings;
</script>

<template>
  <div class="mer-shell">
    <MerHeader />
    <main class="mer-main">
      <NuxtPage />
    </main>
    <MerFooter />
    <MerFloatingContact />
  </div>
</template>
