<script setup lang="ts">
defineProps<{ error: { statusCode?: number; statusMessage?: string } }>();
</script>

<template>
  <div class="mer-shell">
    <MerHeader />
    <main class="mer-main">
      <div class="mer-card" style="text-align:center;padding:48px 24px">
        <h1>{{ error.statusCode === 404 ? "Không tìm thấy trang" : "Có lỗi xảy ra" }}</h1>
        <p class="mer-muted">Trang bạn tìm không còn hoặc đã chuyển địa chỉ.</p>
        <p>
          <NuxtLink class="mer-btn" to="/">Về trang chủ</NuxtLink>
          <a class="mer-btn mer-btn-light" href="https://zalo.me/0938788091" target="_blank" rel="noopener">Zalo 093.878.8091</a>
        </p>
      </div>
    </main>
    <MerFooter />
    <MerFloatingContact />
  </div>
</template>
