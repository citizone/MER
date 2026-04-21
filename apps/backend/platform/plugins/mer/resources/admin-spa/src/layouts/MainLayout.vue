<template>
  <el-container class="mer-layout">
    <el-aside class="mer-layout__aside" :width="collapsed ? '86px' : '268px'">
      <div class="mer-brand" @click="router.push('/')">
        <div class="mer-brand__badge">MER</div>
        <div v-if="!collapsed" class="mer-brand__text">
          <strong>MER Workspace</strong>
          <small>API-first Admin</small>
        </div>
      </div>

      <el-menu
        class="mer-menu"
        :default-active="activePath"
        :collapse="collapsed"
        :collapse-transition="false"
        :router="isAuthenticated"
      >
        <el-menu-item v-for="item in flatMenu" :key="item.path" :index="item.path" :disabled="!isAuthenticated">
          <el-icon>
            <component :is="resolveIcon(item.icon)" />
          </el-icon>
          <template #title>{{ item.title }}</template>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="mer-layout__header">
        <div class="header-left">
          <el-button link @click="collapsed = !collapsed">
            <el-icon>
              <Fold v-if="!collapsed" />
              <Expand v-else />
            </el-icon>
          </el-button>

          <el-breadcrumb separator=">">
            <el-breadcrumb-item to="/">MER</el-breadcrumb-item>
            <el-breadcrumb-item>{{ currentTitle }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="header-right">
          <el-tag v-if="isAuthenticated" type="info" effect="plain">API: /api/v1/mer</el-tag>
          <el-tag v-else type="warning" effect="plain">MER API: chưa đăng nhập</el-tag>

          <el-dropdown v-if="isAuthenticated">
            <span class="header-user">
              <el-avatar :size="32">M</el-avatar>
              <strong>{{ adminLabel }}</strong>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="router.push('/settings')">Cài đặt</el-dropdown-item>
                <el-dropdown-item @click="reloadWorkspace">Làm mới</el-dropdown-item>
                <el-dropdown-item divided @click="logout">Đăng xuất MER API</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="mer-layout__main">
        <section v-if="!isAuthenticated" class="mer-login-wrap">
          <el-card class="mer-login-card" shadow="never">
            <template #header>
              <strong>Đăng nhập MER Admin API</strong>
            </template>

            <p class="mer-login-note">
              MER dùng cơ chế auth độc lập. Super Admin Botble không tự cấp token cho MER API.
            </p>

            <el-form label-position="top" @submit.prevent>
              <el-form-item label="Email Admin MER">
                <el-input
                  v-model="loginForm.email"
                  autocomplete="username"
                  placeholder="admin@mer.local"
                />
              </el-form-item>

              <el-form-item label="Mật khẩu">
                <el-input
                  v-model="loginForm.password"
                  type="password"
                  show-password
                  autocomplete="current-password"
                  @keyup.enter="login"
                />
              </el-form-item>

              <el-button type="primary" :loading="authLoading" @click="login">
                Đăng nhập MER Admin API
              </el-button>
            </el-form>
          </el-card>
        </section>

        <router-view v-else v-slot="{ Component }">
          <transition name="fade-slide" mode="out-in">
            <component :is="Component" :key="route.fullPath" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  Box,
  ChatRound,
  CollectionTag,
  CreditCard,
  Document,
  Expand,
  Fold,
  HomeFilled,
  Lock,
  Picture,
  Setting,
  Share,
  ShoppingCart,
  TrendCharts,
  User,
} from '@element-plus/icons-vue'
import {
  clearMerApiSession,
  getMerAdminProfile,
  getMerApiToken,
  setMerApiSession,
} from '@/api/client'

interface MenuItem {
  path: string
  title: string
  icon: string
}

const route = useRoute()
const router = useRouter()

const collapsed = ref(false)
const isAuthenticated = ref(Boolean(getMerApiToken()))
const authLoading = ref(false)
const currentAdmin = ref<Record<string, unknown> | null>(getMerAdminProfile())
const loginForm = reactive({
  email: 'phuc.pham.dev@gmail.com',
  password: '',
})

const flatMenu = computed<MenuItem[]>(() => [
  { path: '/', title: 'Dashboard', icon: 'HomeFilled' },
  { path: '/products', title: 'Sản phẩm', icon: 'Box' },
  { path: '/categories', title: 'Danh mục', icon: 'CollectionTag' },
  { path: '/orders', title: 'Đơn hàng', icon: 'ShoppingCart' },
  { path: '/reviews', title: 'Review', icon: 'ChatRound' },
  { path: '/customers', title: 'Khách hàng', icon: 'User' },
  { path: '/blogs', title: 'Blogs', icon: 'Document' },
  { path: '/media', title: 'Media', icon: 'Picture' },
  { path: '/payments', title: 'Thanh toán', icon: 'CreditCard' },
  { path: '/affiliate', title: 'Affiliate', icon: 'Share' },
  { path: '/reports', title: 'Báo cáo', icon: 'TrendCharts' },
  { path: '/iam', title: 'IAM', icon: 'Lock' },
  { path: '/settings', title: 'Cài đặt', icon: 'Setting' },
])

const iconMap = {
  HomeFilled,
  Lock,
  Box,
  CollectionTag,
  ShoppingCart,
  ChatRound,
  User,
  Document,
  Picture,
  CreditCard,
  Share,
  TrendCharts,
  Setting,
} as const

const activePath = computed(() => {
  if (route.path === '/') {
    return '/'
  }

  const found = flatMenu.value.find((item) => route.path.startsWith(item.path))
  return found?.path || '/'
})

const currentTitle = computed(() => String(route.meta.title || 'Dashboard'))
const adminLabel = computed(() => {
  const fullName = String(currentAdmin.value?.full_name || '').trim()

  if (fullName !== '') {
    return fullName
  }

  const email = String(currentAdmin.value?.email || '').trim()

  if (email !== '') {
    return email
  }

  return 'MER Admin'
})

const resolveIcon = (icon: string) => {
  return iconMap[icon as keyof typeof iconMap] || HomeFilled
}

const login = async () => {
  if (authLoading.value) {
    return
  }

  if (loginForm.email.trim() === '' || loginForm.password.trim() === '') {
    ElMessage.warning('Vui lòng nhập email và mật khẩu MER Admin.')
    return
  }

  authLoading.value = true

  try {
    const response = await axios.post(
      '/api/v1/mer/admin/auth/login',
      {
        email: loginForm.email.trim(),
        password: loginForm.password,
      },
      {
        withCredentials: true,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      }
    )

    const payload = response?.data?.data
    const token = typeof payload?.token === 'string' ? payload.token.trim() : ''
    const admin = payload?.admin && typeof payload.admin === 'object' ? payload.admin : null

    if (token === '') {
      throw new Error('Token MER Admin không hợp lệ.')
    }

    setMerApiSession(token, admin)
    currentAdmin.value = admin
    isAuthenticated.value = true
    loginForm.password = ''
    ElMessage.success('Đăng nhập MER Admin thành công.')
  } catch (error: any) {
    const message = String(error?.response?.data?.message || error?.message || 'Đăng nhập thất bại.')
    ElMessage.error(message)
  } finally {
    authLoading.value = false
  }
}

const logout = () => {
  clearMerApiSession()
  currentAdmin.value = null
  isAuthenticated.value = false
  loginForm.password = ''
  router.push('/')
  ElMessage.success('Đã đăng xuất MER Admin API.')
}

const reloadWorkspace = () => {
  window.location.reload()
}
</script>

<style scoped>
.mer-layout {
  min-height: 100vh;
}

.mer-layout__aside {
  border-right: 1px solid var(--mer-border);
  background: linear-gradient(180deg, #102346 0%, #0f1b37 100%);
  transition: width 0.2s ease;
}

.mer-brand {
  height: 72px;
  padding: 14px 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.mer-brand__badge {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  color: #e2e8f0;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(30, 58, 138, 0.45);
}

.mer-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  color: #f1f5f9;
}

.mer-brand__text small {
  color: #93a7c6;
}

.mer-menu {
  border-right: none;
  background: transparent;
}

.mer-menu :deep(.el-menu-item) {
  margin: 4px 10px;
  border-radius: 10px;
  color: #aac0e6;
}

.mer-menu :deep(.el-menu-item.is-active),
.mer-menu :deep(.el-menu-item:hover) {
  color: #f8fafc;
  background: rgba(37, 99, 235, 0.3) !important;
}

.mer-layout__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid var(--mer-border);
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(6px);
}

.header-left,
.header-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.header-user {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--mer-text);
}

.mer-layout__main {
  padding: 16px;
}

.mer-login-wrap {
  min-height: calc(100vh - 130px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.mer-login-card {
  width: min(520px, 100%);
}

.mer-login-note {
  margin: 0 0 12px;
  color: var(--mer-text-muted);
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.24s ease;
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (max-width: 992px) {
  .mer-layout__aside {
    width: 82px !important;
  }
}
</style>
