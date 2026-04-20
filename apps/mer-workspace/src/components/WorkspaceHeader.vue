<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const loginEmail = ref('')
const loginPassword = ref('')

const links = [
  { to: '/admin/mer/home', label: 'Home' },
  { to: '/admin/mer/workspace/menu', label: 'Menu' },
  { to: '/admin/mer/workspace/footer', label: 'Footer' },
  { to: '/admin/mer/system-access/discounts', label: 'Discounts' },
  { to: '/admin/mer/affiliate/links', label: 'Affiliate Links' },
  { to: '/admin/mer/affiliate/commissions', label: 'Affiliate Commissions' },
  { to: '/admin/mer/affiliate/payouts', label: 'Affiliate Payouts' },
]

const isAuthenticated = computed(() => authStore.isAuthenticated)
const authError = computed(() => authStore.error)

async function submitLogin(): Promise<void> {
  if (loginEmail.value.trim() === '' || loginPassword.value.trim() === '') {
    authStore.error = 'Email và mật khẩu không được để trống.'
    return
  }

  try {
    await authStore.login(loginEmail.value, loginPassword.value)
    loginPassword.value = ''
  } catch {
    // Error message handled by store.
  }
}
</script>

<template>
  <header class="workspace-header card">
    <div class="workspace-header-top">
      <div>
        <h2>MER Vue + TypeScript Workspace</h2>
        <p class="muted">API-first admin workspace chạy độc lập với blade legacy.</p>
      </div>

      <div class="workspace-auth" v-if="!isAuthenticated">
        <input v-model="loginEmail" placeholder="Email hoặc số điện thoại admin" />
        <input v-model="loginPassword" placeholder="Mật khẩu" type="password" @keyup.enter="submitLogin" />
        <button class="btn-primary" :disabled="authStore.loading" @click="submitLogin">
          {{ authStore.loading ? 'Đang đăng nhập...' : 'Đăng nhập MER API' }}
        </button>
      </div>

      <div class="workspace-auth-ok" v-else>
        <span class="muted">Đăng nhập: <strong>{{ authStore.adminLabel }}</strong></span>
        <button class="btn-outline" @click="authStore.logout">Đăng xuất</button>
      </div>
    </div>

    <div class="alert alert-error" v-if="authError">{{ authError }}</div>

    <nav class="workspace-nav">
      <RouterLink v-for="item in links" :key="item.to" :to="item.to" class="workspace-nav-link">
        {{ item.label }}
      </RouterLink>
    </nav>
  </header>
</template>

<style scoped>
.workspace-header-top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.workspace-auth {
  display: grid;
  grid-template-columns: minmax(200px, 1fr) minmax(180px, 1fr) auto;
  gap: 8px;
  align-items: center;
  min-width: min(100%, 620px);
}

.workspace-auth-ok {
  display: flex;
  align-items: center;
  gap: 8px;
}

.workspace-nav {
  margin-top: 10px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.workspace-nav-link {
  text-decoration: none;
  color: var(--workspace-text);
  background: #fff;
  border: 1px solid var(--workspace-border);
  border-radius: 999px;
  padding: 6px 10px;
  font-size: 14px;
}

.workspace-nav-link.router-link-active {
  background: var(--workspace-primary);
  color: #fff;
  border-color: var(--workspace-primary);
}

@media (max-width: 960px) {
  .workspace-auth {
    grid-template-columns: 1fr;
  }
}
</style>
