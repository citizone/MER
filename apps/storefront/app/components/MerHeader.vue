<script setup lang="ts">
const { settings } = useSettings();
const { count } = useCart();
</script>

<template>
  <header class="mer-header">
    <NuxtLink to="/" class="mer-logo">
      <span class="mer-logo-mark">M</span>
      <span>{{ settings.storeName }}</span>
    </NuxtLink>
    <nav class="mer-nav">
      <NuxtLink to="/">Hệ thống Website</NuxtLink>
      <NuxtLink to="/mer-tech">MER Tech</NuxtLink>
      <NuxtLink to="/mer-market">MER Market</NuxtLink>
      <NuxtLink to="/giai-phap">Giải pháp</NuxtLink>
      <NuxtLink to="/tra-cuu">Tra cứu đơn</NuxtLink>
      <NuxtLink to="/lien-he">Liên hệ</NuxtLink>
      <NuxtLink to="/gio-hang">Giỏ hàng ({{ count }})</NuxtLink>
    </nav>
    <a v-if="settings.zalo" :href="settings.zalo" class="mer-hotline" target="_blank" rel="noopener">
      Zalo {{ settings.hotline }}
    </a>
  </header>
  <p v-if="settings.announcement" class="mer-announcement">{{ settings.announcement }}</p>
</template>
