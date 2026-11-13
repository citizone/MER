<template>
  <div class="marketing-page">
    <div class="card">
      <h2>Tài Liệu & Banners Tiếp Thị</h2>
      <p class="subtitle">Sử dụng các banner thiết kế chuẩn kích thước để quảng bá MER CMS trên website, blog và mạng xã hội.</p>

      <div class="banner-grid">
        <div class="banner-item" v-for="b in banners" :key="b.size">
          <div class="banner-preview">
            <span class="preview-text">MER CMS {{ b.size }}</span>
          </div>
          <div class="banner-meta">
            <strong>{{ b.name }} ({{ b.size }})</strong>
            <button class="btn btn-outline" @click="getEmbedCode(b)">Lấy Mã Embed</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const banners = [
  { name: 'Leaderboard Banner', size: '728x90' },
  { name: 'Medium Rectangle', size: '300x250' },
  { name: 'Wide Skyscraper', size: '160x600' },
  { name: 'Social Square', size: '1080x1080' }
]

const getEmbedCode = (b: { name: string, size: string }) => {
  const code = `<a href="https://mercms.shop?ref=AFF_MER_USER"><img src="https://mercms.shop/banners/banner-${b.size}.png" alt="MER CMS" /></a>`
  navigator.clipboard?.writeText(code)
  alert(`Đã sao chép mã HTML nhúng cho ${b.name}!`)
}
</script>

<style scoped>
.card {
  background: #ffffff;
  padding: 2.5rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
}
.card h2 {
  font-size: 1.5rem;
  color: var(--secondary);
}
.subtitle {
  color: var(--text-muted);
  margin-bottom: 2rem;
}
.banner-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
}
.banner-item {
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  overflow: hidden;
}
.banner-preview {
  height: 140px;
  background: linear-gradient(135deg, #fdf2f8, #fbcfe8);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary);
  font-weight: 700;
}
.banner-meta {
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.85rem;
}
</style>

