<script setup lang="ts">
const { settings } = useSettings();
</script>

<template>
  <footer class="mer-footer">
    <p><strong>{{ settings.storeName }}</strong> · {{ settings.address }} · {{ settings.openHours }}</p>
    <p class="mer-footer-links">
      <a :href="`tel:${settings.hotline.replace(/\./g, '')}`">Hotline {{ settings.hotline }}</a>
      <a v-if="settings.zalo" :href="settings.zalo" target="_blank" rel="noopener">Zalo</a>
      <a v-if="settings.facebook" :href="settings.facebook" target="_blank" rel="noopener">Facebook</a>
      <a v-if="settings.messenger" :href="settings.messenger" target="_blank" rel="noopener">Messenger</a>
      <a v-if="settings.telegram" :href="settings.telegram" target="_blank" rel="noopener">Telegram</a>
      <a v-if="settings.tiktok" :href="settings.tiktok" target="_blank" rel="noopener">TikTok</a>
      <a v-if="settings.youtube" :href="settings.youtube" target="_blank" rel="noopener">YouTube</a>
    </p>
  </footer>
</template>
