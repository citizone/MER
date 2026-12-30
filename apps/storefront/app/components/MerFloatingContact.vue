<script setup lang="ts">
const { settings } = useSettings();
const channels = computed(() => [
  { label: "Gọi", href: `tel:${settings.value.hotline.replace(/\./g, "")}`, show: !!settings.value.hotline },
  { label: "Zalo", href: settings.value.zalo, show: !!settings.value.zalo },
  { label: "Messenger", href: settings.value.messenger, show: !!settings.value.messenger },
  { label: "Telegram", href: settings.value.telegram, show: !!settings.value.telegram },
  { label: "Facebook", href: settings.value.facebook, show: !!settings.value.facebook },
  { label: "TikTok", href: settings.value.tiktok, show: !!settings.value.tiktok },
  { label: "YouTube", href: settings.value.youtube, show: !!settings.value.youtube },
].filter((c) => c.show));
</script>

<template>
  <div class="mer-floating">
    <a v-for="c in channels" :key="c.label" :href="c.href" target="_blank" rel="noopener">{{ c.label }}</a>
  </div>
</template>
