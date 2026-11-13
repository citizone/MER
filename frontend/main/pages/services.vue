<template>
  <div class="services-page container">
    <div class="page-header">
      <h1>Giải Pháp & Dịch Vụ</h1>
      <p>Cung cấp giải pháp phần mềm, quản trị nội dung và tích hợp hệ thống toàn diện</p>
    </div>

    <div class="services-grid">
      <div class="service-box" v-for="s in services" :key="s.title">
        <div class="icon">{{ s.icon }}</div>
        <h3>{{ s.title }}</h3>
        <p>{{ s.desc }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const services = [
  { icon: '🚀', title: 'Headless CMS Architecture', desc: 'Kiến trúc tách rời giao diện và cơ sở dữ liệu giúp tối ưu hiệu năng và mở rộng không giới hạn.' },
  { icon: '⚡', title: 'Nuxt 3 SSR & Micro-Frontends', desc: 'Giao diện Nuxt 3 đa subdomain tối ưu hóa tốc độ nạp trang dưới 0.5s và chuẩn SEO.' },
  { icon: '🛡️', title: 'Quản Trị API & Phân Quyền', desc: 'Bảo mật các đầu mút API qua cơ chế Sanctum Tokens, phân quyền theo từng vai trò cụ thể.' },
  { icon: '🐳', title: 'Container Hóa Docker Toàn Diện', desc: 'Hạ tầng đóng gói 100% trong Docker Compose, tự động renew SSL và độc lập cổng mạng.' }
]
</script>

<style scoped>
.services-page {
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
.services-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1.5rem;
}
.service-box {
  background: #fff;
  padding: 2rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
}
.service-box .icon {
  font-size: 2rem;
  margin-bottom: 1rem;
}
.service-box h3 {
  font-size: 1.15rem;
  margin-bottom: 0.5rem;
  color: var(--secondary);
}
.service-box p {
  color: var(--text-muted);
  font-size: 0.9rem;
}
</style>

