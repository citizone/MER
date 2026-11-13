<template>
  <div class="controller-layout">
    <header class="navbar">
      <div class="container nav-container">
        <NuxtLink to="/" class="brand">
          <span class="brand-badge">CTRL</span>
          <span class="brand-name">controller.mercms.shop</span>
        </NuxtLink>

        <nav class="nav-links">
          <NuxtLink to="/" class="nav-item">Dashboard</NuxtLink>
          <NuxtLink to="/api-keys" class="nav-item">API Keys</NuxtLink>
          <NuxtLink to="/nodes" class="nav-item">VPS & Services</NuxtLink>
          <NuxtLink to="/logs" class="nav-item">Audit Logs</NuxtLink>
        </nav>

        <div class="nav-actions">
          <span class="pulse-indicator">
            <span class="pulse-dot"></span>
            System Online
          </span>
          <a href="https://docs.mercms.shop" target="_blank" class="btn btn-outline">Swagger API</a>
        </div>
      </div>
    </header>

    <main class="main-body container">
      <NuxtPage />
    </main>

    <footer class="footer">
      <div class="container">
        <p>&copy; 2026 MER Infrastructure Controller. Microservices healthcheck & secure node management.</p>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.controller-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.navbar {
  background: var(--dark-card);
  border-bottom: 1px solid var(--dark-border);
}
.nav-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 65px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-weight: 800;
  font-size: 1.1rem;
}
.brand-badge {
  background: var(--primary);
  color: #fff;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  font-size: 0.75rem;
}
.nav-links {
  display: flex;
  gap: 1.5rem;
}
.nav-item {
  color: var(--text-muted);
  font-weight: 500;
  font-size: 0.9rem;
}
.nav-item:hover, .nav-item.router-link-active {
  color: var(--primary);
}
.nav-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.pulse-indicator {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--success);
}
.pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--success);
  box-shadow: 0 0 8px var(--success);
}
.main-body {
  flex: 1;
  padding: 2.5rem 1.5rem;
}
.footer {
  background: var(--dark-card);
  color: var(--text-muted);
  padding: 1.5rem 0;
  text-align: center;
  font-size: 0.8rem;
  border-top: 1px solid var(--dark-border);
}
</style>

