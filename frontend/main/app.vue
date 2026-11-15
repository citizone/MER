<template>
  <div class="site-wrapper">
    <header class="navbar">
      <div class="container nav-container">
        <NuxtLink to="/" class="brand">
          <span class="brand-badge">MER</span>
          <span class="brand-name">mercms.shop</span>
        </NuxtLink>

        <nav class="nav-links">
          <NuxtLink to="/" class="nav-item">Trang chủ</NuxtLink>
          <NuxtLink to="/giai-phap" class="nav-item">Giải pháp</NuxtLink>
          <NuxtLink to="/services" class="nav-item">Dịch vụ</NuxtLink>
          <NuxtLink to="/blog" class="nav-item">Tin tức</NuxtLink>
          <NuxtLink to="/contact" class="nav-item">Liên hệ</NuxtLink>
        </nav>

        <div class="nav-actions">
          <a :href="config.public.adminUrl" target="_blank" class="btn btn-outline">Admin CMS</a>
          <a href="https://docs.mercms.shop" target="_blank" class="btn btn-primary">API Docs</a>
        </div>
      </div>
    </header>

    <main class="main-content">
      <NuxtPage />
    </main>

    <footer class="footer">
      <div class="container footer-content">
        <div class="footer-info">
          <h3>MER-CMS</h3>
          <p>Phần mềm quản lý bán hàng và vận hành doanh nghiệp. Nền tảng kết nối bán hàng, hàng hóa, tồn kho, tài chính, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ.</p>
        </div>
        <div class="footer-links">
          <h4>Giải pháp</h4>
          <ul>
            <li><NuxtLink to="/giai-phap/quan-ly-ban-hang">Quản lý bán hàng</NuxtLink></li>
            <li><NuxtLink to="/giai-phap/quan-ly-kho">Quản lý kho & tồn kho</NuxtLink></li>
            <li><NuxtLink to="/giai-phap/quan-ly-thu-chi">Quản lý thu chi & công nợ</NuxtLink></li>
            <li><NuxtLink to="/giai-phap/ke-toan-noi-bo">Kế toán nội bộ</NuxtLink></li>
            <li><NuxtLink to="/giai-phap/quan-ly-nhan-su">Quản lý nhân sự</NuxtLink></li>
            <li><NuxtLink to="/giai-phap/bao-cao-kinh-doanh">Báo cáo doanh thu & BI</NuxtLink></li>
          </ul>
        </div>
        <div class="footer-links">
          <h4>Subdomains</h4>
          <ul>
            <li><a href="https://admin.mercms.shop">admin.mercms.shop</a></li>
            <li><a href="https://api.mercms.shop">api.mercms.shop</a></li>
            <li><a href="https://docs.mercms.shop">docs.mercms.shop</a></li>
            <li><a href="https://affiliate.mercms.shop">affiliate.mercms.shop</a></li>
            <li><a href="https://controller.mercms.shop">controller.mercms.shop</a></li>
            <li><a href="https://phpmyadmin.mercms.shop">phpmyadmin.mercms.shop</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <p>&copy; 2026 MER-CMS. All rights reserved.</p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
const config = useRuntimeConfig()
</script>

<style scoped>
.site-wrapper {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.navbar {
  background: #ffffff;
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 50;
}
.nav-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 70px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-weight: 800;
  font-size: 1.25rem;
  color: var(--secondary);
}
.brand-badge {
  background: var(--primary);
  color: #fff;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  font-size: 0.85rem;
}
.nav-links {
  display: flex;
  gap: 2rem;
}
.nav-item {
  color: var(--text-muted);
  font-weight: 500;
  transition: color 0.2s;
}
.nav-item:hover, .nav-item.router-link-active {
  color: var(--primary);
}
.nav-actions {
  display: flex;
  gap: 0.75rem;
}
.main-content {
  flex: 1;
}
.footer {
  background: #0f172a;
  color: #94a3b8;
  padding: 3rem 0 1.5rem;
  margin-top: 4rem;
}
.footer-content {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 3rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid #1e293b;
}
.footer-info h3 {
  color: #f8fafc;
  margin-bottom: 0.75rem;
}
.footer-links h4 {
  color: #f8fafc;
  margin-bottom: 0.75rem;
}
.footer-links ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.footer-links a:hover {
  color: #38bdf8;
}
.footer-bottom {
  text-align: center;
  padding-top: 1.5rem;
  font-size: 0.85rem;
}
</style>

