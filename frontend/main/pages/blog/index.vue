<template>
  <div class="blog-page container">
    <div class="page-header">
      <h1>Tin tức & Bài viết</h1>
      <p>Cập nhật thông tin mới nhất từ hệ thống MER CMS</p>
    </div>

    <div v-if="loading" class="state-msg">Đang tải bài viết...</div>
    <div v-else-if="posts.length === 0" class="state-msg">Chưa có bài viết nào được xuất bản.</div>

    <div v-else class="post-grid">
      <div v-for="post in posts" :key="post.id" class="post-card">
        <div class="post-img" :style="{ backgroundImage: post.image ? `url(${post.image})` : 'none' }">
          <span v-if="!post.image" class="placeholder-icon">MER</span>
        </div>
        <div class="post-body">
          <span class="post-date">{{ formatDate(post.created_at) }}</span>
          <h3>{{ post.name }}</h3>
          <p>{{ post.description }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Post {
  id: number
  name: string
  description?: string
  image?: string
  created_at: string
}

const config = useRuntimeConfig()
const posts = ref<Post[]>([])
const loading = ref(true)

onMounted(async () => {
  try {
    const res = await $fetch<{ data?: Post[] }>(`${config.public.apiBase}/posts`, {
      headers: {
        'X-API-KEY': config.public.apiKey
      }
    }).catch(() => null)

    if (res?.data && Array.isArray(res.data)) {
      posts.value = res.data
    }
  } catch (err) {
    console.warn('API fetch warning:', err)
  } finally {
    loading.value = false
  }
})

const formatDate = (str: string) => {
  if (!str) return ''
  return new Date(str).toLocaleDateString('vi-VN')
}
</script>

<style scoped>
.blog-page {
  padding: 3rem 1.5rem;
}
.page-header {
  text-align: center;
  margin-bottom: 3rem;
}
.page-header h1 {
  font-size: 2.2rem;
  color: var(--secondary);
  margin-bottom: 0.5rem;
}
.page-header p {
  color: var(--text-muted);
}
.state-msg {
  text-align: center;
  color: var(--text-muted);
  padding: 3rem;
}
.post-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 2rem;
}
.post-card {
  background: #fff;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  overflow: hidden;
  transition: transform 0.2s;
}
.post-card:hover {
  transform: translateY(-3px);
}
.post-img {
  height: 200px;
  background-color: #f1f5f9;
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
}
.placeholder-icon {
  font-size: 1.5rem;
  font-weight: 800;
  color: #cbd5e1;
}
.post-body {
  padding: 1.5rem;
}
.post-date {
  font-size: 0.8rem;
  color: var(--primary);
  font-weight: 600;
}
.post-body h3 {
  font-size: 1.2rem;
  margin: 0.5rem 0;
  color: var(--secondary);
}
.post-body p {
  color: var(--text-muted);
  font-size: 0.9rem;
}
</style>

