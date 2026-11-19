<template>
  <div class="container">
    <header class="page-intro">
      <span class="eyebrow">Góc vận hành</span>
      <h1>Thêm góc nhìn.<br />Bớt vướng mắc mỗi ngày.</h1>
      <p>
        Bài viết và cập nhật từ MER-CMS về kinh doanh, sản phẩm và cách tổ chức
        công việc.
      </p>
    </header>
    <p v-if="status === 'pending'" class="empty-state" role="status">
      Đang tải bài viết…
    </p>
    <div v-else-if="error" class="error-state" role="alert">
      <p>Chưa tải được bài viết. Kiểm tra kết nối và thử lại.</p>
      <button class="btn btn-outline" @click="refresh()">
        Tải lại bài viết ↻
      </button>
    </div>
    <div v-else-if="!data?.posts.length" class="empty-state">
      Chưa có bài viết được xuất bản. Bạn có thể khám phá các giải pháp hoặc
      trao đổi nhu cầu với MER-CMS.
    </div>
    <div v-else class="post-grid">
      <article
        v-for="post in data.posts"
        :key="post.id"
        class="panel post-card"
      >
        <span class="eyebrow">{{ formatDate(post.created_at) }}</span>
        <h2>{{ post.name }}</h2>
        <p>{{ post.description }}</p>
      </article>
    </div>
    <div class="hero-actions">
      <NuxtLink to="/services" class="btn btn-outline"
        >Khám phá giải pháp →</NuxtLink
      >
    </div>
  </div>
</template>
<script setup lang="ts">
const { data, status, error, refresh } = await useFetch('/api/posts')
function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('vi-VN')
}
useSeoMeta({
  title: 'Góc vận hành | MER-CMS',
  description:
    'Bài viết và cập nhật từ MER-CMS về quản lý kinh doanh, sản phẩm và tổ chức công việc.',
})
</script>
<style scoped>
.post-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px;
}
.post-card h2 {
  font-size: 23px;
  margin-bottom: 18px;
}
.post-card p {
  font-size: 13px;
}
.error-state button {
  margin-top: 14px;
}
@media (max-width: 900px) {
  .post-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 600px) {
  .post-grid {
    grid-template-columns: 1fr;
  }
}
</style>
