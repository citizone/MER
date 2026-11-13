<template>
  <div class="affiliate-layout">
    <header class="navbar">
      <div class="container nav-container">
        <NuxtLink to="/" class="brand">
          <span class="brand-badge">AFFILIATE</span>
          <span class="brand-name">affiliate.mercms.shop</span>
        </NuxtLink>

        <nav class="nav-links">
          <NuxtLink to="/" class="nav-item">Tổng quan</NuxtLink>
          <NuxtLink to="/links" class="nav-item">Tạo Link</NuxtLink>
          <NuxtLink to="/payouts" class="nav-item">Rút tiền</NuxtLink>
          <NuxtLink to="/marketing" class="nav-item">Tài liệu Tiếp thị</NuxtLink>
        </nav>

        <div class="nav-actions">
          <a href="https://mercms.shop" target="_blank" class="btn btn-outline">Trang chủ MER</a>
          <a href="https://admin.mercms.shop" target="_blank" class="btn btn-primary">Đăng Nhập</a>
        </div>
      </div>
    </header>

    <main class="main-body container">
      <NuxtPage />
    </main>

    <footer class="footer">
      <div class="container">
        <p>&copy; 2026 MER Affiliate Network. Phân quyền và cấp hoa hồng tự động qua API Gateway.</p>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.affiliate-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.navbar {
  background: #ffffff;
  border-bottom: 1px solid var(--border);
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
  font-size: 1.15rem;
}
.brand-badge {
  background: var(--primary);
  color: #fff;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  font-size: 0.8rem;
}
.nav-links {
  display: flex;
  gap: 1.5rem;
}
.nav-item {
  color: var(--text-muted);
  font-weight: 500;
}
.nav-item:hover, .nav-item.router-link-active {
  color: var(--primary);
}
.nav-actions {
  display: flex;
  gap: 0.75rem;
}
.main-body {
  flex: 1;
  padding: 2.5rem 1.5rem;
}
.footer {
  background: #0f172a;
  color: #94a3b8;
  padding: 1.5rem 0;
  text-align: center;
  font-size: 0.85rem;
}
</style>

