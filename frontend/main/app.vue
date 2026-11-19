<template>
  <div class="site-wrapper">
    <a class="skip-link" href="#main-content">Bỏ qua điều hướng</a>
    <header class="site-header">
      <div class="container header-inner">
        <NuxtLink
          to="/"
          class="brand"
          aria-label="MER-CMS · Trang chủ"
          @click="menuOpen = false"
          ><span class="brand-mark" aria-hidden="true">m<span>·</span></span
          ><span>MER<span class="brand-light">CMS</span></span></NuxtLink
        >
        <button
          class="menu-toggle"
          :aria-expanded="menuOpen"
          aria-controls="site-navigation"
          @click="menuOpen = !menuOpen"
        >
          {{ menuOpen ? 'Đóng menu' : 'Menu' }}
          <span aria-hidden="true">{{ menuOpen ? '×' : '☰' }}</span>
        </button>
        <nav
          id="site-navigation"
          class="site-nav"
          :class="{ 'is-open': menuOpen }"
          aria-label="Điều hướng chính"
          @keydown.esc="menuOpen = false"
        >
          <NuxtLink to="/services" @click="menuOpen = false"
            >Giải pháp</NuxtLink
          >
          <NuxtLink to="/experience" @click="menuOpen = false"
            >Khám phá sản phẩm</NuxtLink
          >
          <NuxtLink to="/blog" @click="menuOpen = false">Góc vận hành</NuxtLink>
          <NuxtLink to="/contact" @click="menuOpen = false">Liên hệ</NuxtLink>
          <a :href="config.public.adminUrl" class="login-link">Đăng nhập →</a>
          <NuxtLink
            to="/contact"
            class="btn btn-primary nav-cta"
            @click="menuOpen = false"
            >Trao đổi nhu cầu →</NuxtLink
          >
        </nav>
      </div>
    </header>
    <main id="main-content"><NuxtPage /></main>
    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <NuxtLink to="/" class="brand"
            ><span class="brand-mark" aria-hidden="true">m<span>·</span></span
            ><span>MER<span class="brand-light">CMS</span></span></NuxtLink
          >
          <p>Kết nối bán hàng.<br />Kiểm soát vận hành.</p>
        </div>
        <div>
          <h2>Sản phẩm</h2>
          <NuxtLink to="/services">Giải pháp theo nhu cầu</NuxtLink
          ><NuxtLink to="/experience">Trải nghiệm minh họa</NuxtLink
          ><a :href="config.public.adminUrl">Đăng nhập quản trị</a>
        </div>
        <div>
          <h2>Đồng hành</h2>
          <NuxtLink to="/blog">Góc vận hành</NuxtLink
          ><NuxtLink to="/contact">Trao đổi với MER-CMS</NuxtLink
          ><a
            href="https://docs.mercms.shop"
            target="_blank"
            rel="noopener noreferrer"
            >Tài liệu tích hợp →</a
          >
        </div>
      </div>
      <div class="container footer-bottom">
        <span>© {{ new Date().getFullYear() }} MER-CMS</span
        ><span>Dành cho những người làm kinh doanh.</span>
      </div>
    </footer>
  </div>
</template>
<script setup lang="ts">
const config = useRuntimeConfig()
const menuOpen = ref(false)
const route = useRoute()
useHead(() => ({
  link: [
    {
      rel: 'canonical',
      href: config.public.siteUrl.replace(/\/$/, '') + route.path,
    },
  ],
}))
useSeoMeta({ ogSiteName: 'MER-CMS', ogLocale: 'vi_VN', ogType: 'website' })
</script>
