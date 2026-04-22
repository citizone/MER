<template>
  <el-container class="mer-layout">
    <transition name="mer-overlay-fade">
      <button
        v-if="isMobile && mobileMenuOpen"
        class="mer-mobile-overlay"
        type="button"
        aria-label="Đóng menu điều hướng"
        @click="closeMobileMenu"
      />
    </transition>

    <el-aside class="mer-layout__aside" :class="{ 'is-mobile-open': mobileMenuOpen }" :width="asideWidth">
      <div class="mer-brand" @click="router.push('/')">
        <div class="mer-brand__badge">MER</div>
        <div v-if="!menuCollapsed" class="mer-brand__text">
          <strong>MER Admin Hub</strong>
          <small>Operations Workspace</small>
        </div>
      </div>

      <div class="mer-aside-meta" v-if="!menuCollapsed && !isMobile">
        <div class="mer-aside-meta__row">
          <span class="mer-aside-meta__label">Môi trường</span>
          <span class="mer-aside-meta__value mer-aside-meta__value--live">Production</span>
        </div>
        <div class="mer-aside-meta__row">
          <span class="mer-aside-meta__label">API</span>
          <span class="mer-aside-meta__value">/api/v1/mer</span>
        </div>
        <div class="mer-aside-meta__row">
          <span class="mer-aside-meta__label">Phiên</span>
          <span class="mer-aside-meta__value">{{ isAuthenticated ? 'Đã xác thực' : 'Chưa xác thực' }}</span>
        </div>
      </div>

      <el-menu
        class="mer-menu"
        :default-active="activePath"
        :collapse="menuCollapsed"
        :collapse-transition="false"
        @select="handleMenuSelect"
      >
        <el-sub-menu
          v-for="section in menuSections"
          :key="section.key"
          :index="`group:${section.key}`"
          :disabled="!isAuthenticated"
        >
          <template #title>
            <el-icon>
              <component :is="resolveIcon(section.icon)" />
            </el-icon>
            <span>{{ section.title }}</span>
          </template>

          <el-menu-item
            v-for="item in section.items"
            :key="item.path"
            :index="item.path"
            :disabled="!isAuthenticated"
          >
            <el-icon>
              <component :is="resolveIcon(item.icon)" />
            </el-icon>
            <template #title>{{ item.title }}</template>
          </el-menu-item>
        </el-sub-menu>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="mer-layout__header">
        <div class="header-topline" v-if="!isMobile">
          <div class="header-topline__left">
            <span class="ops-badge">
              <span class="ops-dot" :class="isAuthenticated ? 'is-live' : 'is-warning'" />
              {{ isAuthenticated ? 'API session ready' : 'API session required' }}
            </span>
            <span class="ops-chip">Production</span>
            <span class="ops-chip">REST /api/v1/mer</span>
          </div>
          <div class="header-topline__right">
            <span class="ops-time">Đồng bộ: {{ lastSyncLabel }}</span>
          </div>
        </div>

        <div class="header-main">
          <div class="header-left">
            <el-button link @click="toggleNavigation">
              <el-icon>
                <Fold v-if="!isMobile && !collapsed" />
                <Expand v-else />
              </el-icon>
            </el-button>

            <el-breadcrumb separator=">">
              <el-breadcrumb-item to="/">MER</el-breadcrumb-item>
              <el-breadcrumb-item v-if="activeSectionTitle">{{ activeSectionTitle }}</el-breadcrumb-item>
              <el-breadcrumb-item>{{ currentTitle }}</el-breadcrumb-item>
            </el-breadcrumb>

            <el-select
              v-if="isAuthenticated"
              v-model="quickNavPath"
              class="header-quick-nav"
              filterable
              clearable
              placeholder="Đi nhanh tới module"
              @change="handleQuickNavigate"
            >
              <el-option
                v-for="item in flatMenu"
                :key="item.path"
                :label="item.title"
                :value="item.path"
              />
            </el-select>
          </div>

          <div class="header-right">
            <el-tag v-if="isAuthenticated" type="success" effect="plain">Token Active</el-tag>
            <el-tag v-else type="warning" effect="plain">Yêu cầu đăng nhập API</el-tag>

            <el-button v-if="isAuthenticated" link @click="refreshProfile">Đồng bộ hồ sơ</el-button>

            <el-dropdown v-if="isAuthenticated" trigger="click">
              <span class="header-user">
                <el-avatar :size="32">M</el-avatar>
                <strong>{{ adminLabel }}</strong>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item @click="router.push('/settings')">Cài đặt</el-dropdown-item>
                  <el-dropdown-item @click="refreshProfile">Làm mới hồ sơ</el-dropdown-item>
                  <el-dropdown-item divided @click="logout">Đăng xuất MER API</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </div>
      </el-header>

      <el-main class="mer-layout__main">
        <section v-if="!isAuthenticated" class="mer-login-wrap">
          <el-card class="mer-login-card" shadow="never">
            <template #header>
              <strong>Đăng nhập MER Admin API</strong>
            </template>

            <p class="mer-login-note">
              MER dùng token riêng cho API admin. Vui lòng đăng nhập để truy cập toàn bộ module quản trị.
            </p>

            <el-form label-position="top" @submit.prevent>
              <el-form-item label="Email hoặc số điện thoại admin">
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
import dayjs from 'dayjs'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  Box,
  ChatLineRound,
  CollectionTag,
  CreditCard,
  DataAnalysis,
  Document,
  Expand,
  Fold,
  HomeFilled,
  Lock,
  Picture,
  Reading,
  Setting,
  Share,
  ShoppingCart,
  Tickets,
  TrendCharts,
  User,
} from '@element-plus/icons-vue'
import apiClient, {
  clearMerApiSession,
  setMerApiSession,
  syncMerAuthSession,
  useMerAuthSession,
} from '@/api/client'

interface MenuItem {
  path: string
  title: string
  icon: string
}

interface MenuSection {
  key: string
  title: string
  icon: string
  items: MenuItem[]
}

const route = useRoute()
const router = useRouter()

const MOBILE_BREAKPOINT = 992

const collapsed = ref(false)
const isMobile = ref(false)
const mobileMenuOpen = ref(false)
const authLoading = ref(false)
const quickNavPath = ref('')
const lastSessionSyncAt = ref<number | null>(null)

const loginForm = reactive({
  email: '',
  password: '',
})

const authSession = useMerAuthSession()
const isAuthenticated = computed(() => authSession.isAuthenticated.value)
const currentAdmin = computed<Record<string, unknown> | null>(() => authSession.profile.value)

const menuSections = computed<MenuSection[]>(() => [
  {
    key: 'core',
    title: 'Core',
    icon: 'HomeFilled',
    items: [
      { path: '/', title: 'Dashboard', icon: 'HomeFilled' },
      { path: '/frontend-pages', title: 'Frontend Pages', icon: 'Reading' },
      { path: '/settings', title: 'System Settings', icon: 'Setting' },
    ],
  },
  {
    key: 'catalog',
    title: 'Catalog',
    icon: 'Box',
    items: [
      { path: '/products', title: 'Products', icon: 'Box' },
      { path: '/categories', title: 'Categories', icon: 'CollectionTag' },
      { path: '/discounts', title: 'Discounts', icon: 'Tickets' },
      { path: '/media', title: 'Media Center', icon: 'Picture' },
    ],
  },
  {
    key: 'commerce',
    title: 'Commerce',
    icon: 'ShoppingCart',
    items: [
      { path: '/orders', title: 'Orders', icon: 'ShoppingCart' },
      { path: '/incomplete-orders', title: 'Incomplete Orders', icon: 'DataAnalysis' },
      { path: '/order-returns', title: 'Order Returns', icon: 'Tickets' },
      { path: '/shipments', title: 'Shipments', icon: 'Box' },
      { path: '/invoices', title: 'Invoices', icon: 'Reading' },
      { path: '/payments', title: 'Payments', icon: 'CreditCard' },
      { path: '/affiliate', title: 'Affiliate', icon: 'Share' },
      { path: '/reports', title: 'Reports', icon: 'TrendCharts' },
    ],
  },
  {
    key: 'content',
    title: 'Content & CRM',
    icon: 'Document',
    items: [
      { path: '/customers', title: 'Customers', icon: 'User' },
      { path: '/contacts', title: 'Contacts', icon: 'ChatLineRound' },
      { path: '/blogs', title: 'Blog Posts', icon: 'Document' },
      { path: '/blog-categories', title: 'Blog Categories', icon: 'CollectionTag' },
      { path: '/blog-tags', title: 'Blog Tags', icon: 'Tickets' },
      { path: '/blog-reports', title: 'Blog Reports', icon: 'TrendCharts' },
      { path: '/blog-settings', title: 'Blog Settings', icon: 'Setting' },
      { path: '/reviews', title: 'Reviews', icon: 'DataAnalysis' },
    ],
  },
  {
    key: 'access',
    title: 'Access Control',
    icon: 'Lock',
    items: [{ path: '/iam', title: 'IAM Center', icon: 'Lock' }],
  },
])

const menuCollapsed = computed(() => !isMobile.value && collapsed.value)
const asideWidth = computed(() => (isMobile.value ? '264px' : collapsed.value ? '88px' : '292px'))
const flatMenu = computed(() => menuSections.value.flatMap((section) => section.items))

const iconMap = {
  HomeFilled,
  Lock,
  Box,
  CollectionTag,
  ShoppingCart,
  User,
  Document,
  Picture,
  CreditCard,
  Share,
  TrendCharts,
  Setting,
  Tickets,
  Reading,
  ChatLineRound,
  DataAnalysis,
} as const

const activePath = computed(() => {
  if (route.path === '/') {
    return '/'
  }

  const matched = flatMenu.value
    .filter((item) => route.path === item.path || route.path.startsWith(`${item.path}/`))
    .sort((a, b) => b.path.length - a.path.length)

  return matched[0]?.path || '/'
})

const activeSectionTitle = computed(() => {
  for (const section of menuSections.value) {
    if (section.items.some((item) => item.path === activePath.value)) {
      return section.title
    }
  }

  return ''
})

const currentTitle = computed(() => {
  const found = flatMenu.value.find((item) => item.path === activePath.value)
  return found?.title || String(route.meta.title || 'Dashboard')
})

const lastSyncLabel = computed(() => {
  if (!lastSessionSyncAt.value) {
    return 'chưa có'
  }

  return dayjs(lastSessionSyncAt.value).format('HH:mm:ss DD/MM')
})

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

const closeMobileMenu = () => {
  mobileMenuOpen.value = false
}

const toggleNavigation = () => {
  if (isMobile.value) {
    mobileMenuOpen.value = !mobileMenuOpen.value
    return
  }

  collapsed.value = !collapsed.value
}

const updateViewportState = () => {
  const nextIsMobile = window.innerWidth <= MOBILE_BREAKPOINT
  isMobile.value = nextIsMobile

  if (!nextIsMobile) {
    mobileMenuOpen.value = false
    return
  }

  collapsed.value = false
}

const markSessionSynced = () => {
  lastSessionSyncAt.value = Date.now()
}

const hydrateSessionFromApi = async () => {
  if (!authSession.token.value) {
    lastSessionSyncAt.value = null
    return
  }

  try {
    const response = await apiClient.get('/admin/auth/me')
    const admin = response?.data?.data

    if (!admin || typeof admin !== 'object') {
      clearMerApiSession()
      lastSessionSyncAt.value = null
      return
    }

    setMerApiSession(authSession.token.value, admin)
    markSessionSynced()
  } catch {
    clearMerApiSession()
    lastSessionSyncAt.value = null
  }
}

const refreshProfile = async () => {
  await hydrateSessionFromApi()

  if (isAuthenticated.value) {
    ElMessage.success('Đã làm mới hồ sơ admin.')
  }
}

const login = async () => {
  if (authLoading.value) {
    return
  }

  if (loginForm.email.trim() === '' || loginForm.password.trim() === '') {
    ElMessage.warning('Vui lòng nhập email/số điện thoại và mật khẩu MER Admin.')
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
    markSessionSynced()

    if (!admin) {
      await hydrateSessionFromApi()
    }

    loginForm.password = ''

    if (!flatMenu.value.some((item) => item.path === route.path)) {
      router.push('/')
    }

    ElMessage.success('Đăng nhập MER Admin thành công.')
  } catch (error: any) {
    const message = String(error?.response?.data?.message || error?.message || 'Đăng nhập thất bại.')
    ElMessage.error(message)
  } finally {
    authLoading.value = false
  }
}

const logout = async () => {
  try {
    await apiClient.post('/admin/auth/logout')
  } catch {
    // Ignore API logout failure and clear local session anyway.
  }

  clearMerApiSession()
  lastSessionSyncAt.value = null
  loginForm.password = ''
  router.push('/')
  ElMessage.success('Đã đăng xuất MER Admin API.')
}

const handleMenuSelect = (index: string) => {
  if (!isAuthenticated.value || index.startsWith('group:')) {
    return
  }

  router.push(index)

  if (isMobile.value) {
    closeMobileMenu()
  }
}

const handleQuickNavigate = (path: string) => {
  if (!path || !isAuthenticated.value) {
    return
  }

  if (route.path !== path) {
    router.push(path)
  }

  if (isMobile.value) {
    closeMobileMenu()
  }
}

const handleWindowFocus = () => {
  syncMerAuthSession()
}

const handleWindowResize = () => {
  updateViewportState()
}

watch(
  () => authSession.token.value,
  (nextToken, prevToken) => {
    if (!nextToken) {
      lastSessionSyncAt.value = null
      return
    }

    if (nextToken && nextToken !== prevToken) {
      void hydrateSessionFromApi()
    }
  }
)

watch(
  () => activePath.value,
  (nextPath) => {
    quickNavPath.value = nextPath

    if (isMobile.value) {
      closeMobileMenu()
    }
  },
  { immediate: true }
)

watch([isMobile, mobileMenuOpen], ([mobile, isOpen]) => {
  if (!mobile || !isOpen) {
    document.body.style.removeProperty('overflow')
    return
  }

  document.body.style.setProperty('overflow', 'hidden')
})

onMounted(() => {
  syncMerAuthSession()
  updateViewportState()
  void hydrateSessionFromApi()
  window.addEventListener('focus', handleWindowFocus)
  window.addEventListener('resize', handleWindowResize)
})

onUnmounted(() => {
  window.removeEventListener('focus', handleWindowFocus)
  window.removeEventListener('resize', handleWindowResize)
  document.body.style.removeProperty('overflow')
})
</script>

<style scoped>
.mer-layout {
  min-height: 100vh;
  position: relative;
  overflow-x: clip;
}

.mer-mobile-overlay {
  position: fixed;
  inset: 0;
  z-index: 30;
  border: 0;
  padding: 0;
  background: rgba(12, 16, 24, 0.58);
  cursor: pointer;
}

.mer-overlay-fade-enter-active,
.mer-overlay-fade-leave-active {
  transition: opacity 0.2s ease;
}

.mer-overlay-fade-enter-from,
.mer-overlay-fade-leave-to {
  opacity: 0;
}

.mer-layout__aside {
  border-right: 1px solid rgba(244, 201, 131, 0.32);
  background:
    radial-gradient(circle at 0% 0%, rgba(244, 201, 131, 0.24), transparent 35%),
    linear-gradient(180deg, #1f2735 0%, #18202b 100%);
  transition: width 0.2s ease, transform 0.24s ease;
  overflow: hidden;
  will-change: transform;
}

.mer-brand {
  height: 76px;
  padding: 14px 14px 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.mer-brand__badge {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  color: #1c130b;
  border: 1px solid rgba(244, 201, 131, 0.72);
  background: linear-gradient(135deg, #f4c983 0%, #9b6d36 100%);
  box-shadow: 0 12px 30px -20px rgba(244, 201, 131, 0.9);
}

.mer-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  color: #fdf0d7;
}

.mer-brand__text small {
  color: #e1c7a3;
}

.mer-aside-meta {
  margin: 0 14px 10px;
  border: 1px solid rgba(244, 201, 131, 0.42);
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(155, 109, 54, 0.24);
}

.mer-aside-meta__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.mer-aside-meta__label {
  color: #f0d7b0;
  font-size: 12px;
}

.mer-aside-meta__value {
  color: #fff1d1;
  font-size: 12px;
  font-weight: 700;
}

.mer-aside-meta__value--live {
  color: #8de0ae;
}

.mer-menu {
  border-right: none;
  background: transparent;
  max-height: calc(100vh - 88px);
  overflow-y: auto;
  padding-bottom: 10px;
}

.mer-menu :deep(.el-sub-menu__title),
.mer-menu :deep(.el-menu-item) {
  margin: 4px 10px;
  border-radius: 10px;
  color: #efd7b4;
  font-weight: 600;
}

.mer-menu :deep(.el-sub-menu__title:hover),
.mer-menu :deep(.el-menu-item:hover) {
  color: #fff5e2;
  background: rgba(155, 109, 54, 0.5) !important;
}

.mer-menu :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
  color: #ffe7c0;
}

.mer-menu :deep(.el-menu-item.is-active) {
  color: #25180d;
  background: linear-gradient(135deg, #f4c983 0%, #9b6d36 100%) !important;
  border: 1px solid rgba(244, 201, 131, 0.8);
  font-weight: 700;
}

.mer-menu :deep(.el-menu-item.is-active .el-icon),
.mer-menu :deep(.el-menu-item.is-active .el-menu-tooltip__trigger) {
  color: #25180d;
}

.mer-layout__header {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: auto;
  padding: 10px 16px 12px;
  border-bottom: 1px solid rgba(244, 201, 131, 0.36);
  background: rgba(28, 34, 44, 0.92);
  backdrop-filter: blur(10px);
  position: sticky;
  top: 0;
  z-index: 20;
}

.header-topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.header-topline__left,
.header-topline__right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ops-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 999px;
  border: 1px solid rgba(244, 201, 131, 0.3);
  background: rgba(52, 63, 80, 0.84);
  padding: 4px 10px;
  font-size: 0.74rem;
  color: #fff2d7;
}

.ops-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.ops-dot.is-live {
  background: #26c281;
  box-shadow: 0 0 0 3px rgba(38, 194, 129, 0.24);
}

.ops-dot.is-warning {
  background: #f4a731;
  box-shadow: 0 0 0 3px rgba(244, 167, 49, 0.24);
}

.ops-chip {
  border-radius: 999px;
  border: 1px solid rgba(244, 201, 131, 0.34);
  background: rgba(55, 67, 84, 0.82);
  padding: 4px 9px;
  font-size: 0.72rem;
  color: #f0d9b8;
}

.ops-time {
  font-size: 0.74rem;
  color: #f0dbb9;
}

.header-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.header-left,
.header-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.header-quick-nav {
  width: min(320px, 100%);
}

.header-user {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: #fff0d4;
}

.mer-layout__main {
  padding: 18px 16px;
}

.mer-login-wrap {
  min-height: calc(100vh - 132px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.mer-login-card {
  width: min(560px, 100%);
  border: 1px solid rgba(244, 201, 131, 0.34);
  background: rgba(40, 48, 61, 0.9);
}

.mer-login-note {
  margin: 0 0 12px;
  color: #f0dbba;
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
    position: fixed;
    top: 0;
    left: 0;
    z-index: 35;
    height: 100vh;
    width: 264px !important;
    transform: translateX(-104%);
    box-shadow: 0 22px 48px -18px rgba(0, 0, 0, 0.62);
  }

  .mer-layout__aside.is-mobile-open {
    transform: translateX(0);
  }

  .header-main {
    width: 100%;
    align-items: center;
    gap: 8px;
  }

  .header-left {
    min-width: 0;
    flex: 1 1 auto;
  }

  .header-right {
    margin-left: auto;
    gap: 6px;
  }

  .header-right :deep(.el-tag),
  .header-right > .el-button,
  .header-quick-nav,
  .header-left :deep(.el-breadcrumb),
  .header-user strong {
    display: none;
  }

  .mer-layout__header {
    padding: 10px 12px 12px;
  }

  .mer-layout__main {
    padding: 14px 12px;
  }
}

@media (max-width: 680px) {
  .mer-layout__header {
    padding: 8px 10px 10px;
  }

  .mer-brand {
    height: 70px;
  }

  .mer-layout__main {
    padding: 12px 10px;
  }
}
</style>
