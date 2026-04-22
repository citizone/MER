<template>
  <el-container class="mer-layout">
    <transition name="overlay-fade">
      <button
        v-if="isMobile && mobileMenuOpen"
        class="mer-mobile-overlay"
        type="button"
        aria-label="Đóng menu"
        @click="closeMobileMenu"
      />
    </transition>

    <el-aside class="mer-sidebar" :class="{ 'is-mobile-open': mobileMenuOpen }" :width="asideWidth">
      <div class="mer-brand" @click="router.push('/admin/mer/dashboard')">
        <div class="mer-brand__badge">MER</div>
        <div v-if="!menuCollapsed" class="mer-brand__text">
          <strong>MER Admin Hub</strong>
          <small>Operations Workspace</small>
        </div>
      </div>

      <div class="mer-meta" v-if="!menuCollapsed && !isMobile">
        <div class="mer-meta__row">
          <span class="mer-meta__label">Môi trường</span>
          <span class="mer-meta__value mer-meta__value--live">Production</span>
        </div>
        <div class="mer-meta__row">
          <span class="mer-meta__label">API</span>
          <span class="mer-meta__value">/api/v1/mer</span>
        </div>
        <div class="mer-meta__row">
          <span class="mer-meta__label">Phiên</span>
          <span class="mer-meta__value">{{ hasToken ? 'Đã xác thực' : 'Chưa xác thực' }}</span>
        </div>
      </div>

      <el-menu
        class="mer-menu"
        :default-active="activeMenu"
        :collapse="menuCollapsed"
        :collapse-transition="false"
        @select="handleMenuSelect"
      >
        <el-menu-item v-for="item in menuRoutes" :key="item.path" :index="item.path">
          <el-icon>
            <component :is="resolveIcon(item.meta?.icon)" />
          </el-icon>
          <template #title>{{ item.meta?.title || item.name }}</template>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="mer-header">
        <div class="header-topline" v-if="!isMobile">
          <div class="header-topline__left">
            <span class="ops-badge" :class="hasToken ? 'is-live' : 'is-warning'">
              {{ hasToken ? 'API session ready' : 'API session required' }}
            </span>
            <span class="ops-chip">Production</span>
            <span class="ops-chip">REST /api/v1/mer</span>
          </div>
          <div class="header-topline__right">
            <span class="ops-time">Đồng bộ: {{ syncTimeLabel }}</span>
          </div>
        </div>

        <div class="header-main">
          <div class="header-main__left">
            <el-button link class="nav-toggle" @click="toggleNavigation">
              <el-icon>
                <Fold v-if="!isMobile && !collapsed" />
                <Expand v-else />
              </el-icon>
            </el-button>

            <el-breadcrumb separator=">">
              <el-breadcrumb-item :to="{ path: '/admin/mer/dashboard' }">MER</el-breadcrumb-item>
              <el-breadcrumb-item v-for="item in breadcrumbs" :key="item.path">{{ item.title }}</el-breadcrumb-item>
            </el-breadcrumb>

            <el-select
              v-if="!isMobile"
              v-model="quickPath"
              class="quick-nav"
              filterable
              clearable
              placeholder="Đi nhanh tới module"
              @change="handleQuickNavigate"
            >
              <el-option
                v-for="item in menuRoutes"
                :key="item.path"
                :label="String(item.meta?.title || item.name || item.path)"
                :value="item.path"
              />
            </el-select>
          </div>

          <div class="header-main__right">
            <el-tag type="info" effect="plain">{{ currentTitle }}</el-tag>
            <el-tag :type="hasToken ? 'success' : 'warning'" effect="plain">
              {{ hasToken ? 'Token Active' : 'Token Missing' }}
            </el-tag>

            <el-button link @click="handleRefresh">
              <el-icon><Refresh /></el-icon>
            </el-button>

            <el-dropdown trigger="click" @command="handleCommand">
              <span class="header-user">
                <el-avatar :size="32">M</el-avatar>
                <strong>MER Admin</strong>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="settings">Cài đặt</el-dropdown-item>
                  <el-dropdown-item command="refresh">Làm mới</el-dropdown-item>
                  <el-dropdown-item divided command="logout">Đăng xuất</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </div>
      </el-header>

      <el-main class="mer-main">
        <router-view v-slot="{ Component }">
          <transition name="fade-slide" mode="out-in">
            <component :is="Component" :key="route.fullPath" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import dayjs from 'dayjs'
import {
  Box,
  CreditCard,
  DataAnalysis,
  Document,
  Expand,
  Fold,
  Folder,
  FolderOpened,
  HomeFilled,
  Message,
  Picture,
  Refresh,
  Setting,
  Share,
  ShoppingCart,
  TrendCharts,
  User,
} from '@element-plus/icons-vue'

const MOBILE_BREAKPOINT = 992

const route = useRoute()
const router = useRouter()

const collapsed = ref(false)
const isMobile = ref(false)
const mobileMenuOpen = ref(false)
const quickPath = ref('')
const syncTime = ref(Date.now())
const tokenSnapshot = ref('')

let syncTimer: number | null = null

const iconMap = {
  HomeFilled,
  DataAnalysis,
  Box,
  FolderOpened,
  Folder,
  ShoppingCart,
  User,
  CreditCard,
  Share,
  Document,
  Message,
  Picture,
  TrendCharts,
  Setting,
} as const

const menuRoutes = computed(() => {
  const root = router.getRoutes().find((item) => item.path === '/admin/mer')
  return (root?.children || []).filter((item) => !item.meta?.hidden)
})

const activeMenu = computed(() => route.path)

const breadcrumbs = computed(() => {
  return route.matched
    .filter((item) => item.meta?.title)
    .map((item) => ({
      path: item.path,
      title: String(item.meta.title),
    }))
})

const currentTitle = computed(() => String(route.meta?.title || 'Dashboard'))

const menuCollapsed = computed(() => !isMobile.value && collapsed.value)
const asideWidth = computed(() => (isMobile.value ? '278px' : collapsed.value ? '92px' : '296px'))

const hasToken = computed(() => tokenSnapshot.value !== '')

const syncTokenState = () => {
  const token = localStorage.getItem('mer_token')
  tokenSnapshot.value = typeof token === 'string' ? token.trim() : ''
}

const syncTimeLabel = computed(() => dayjs(syncTime.value).format('HH:mm DD/MM/YYYY'))

const resolveIcon = (icon: unknown) => {
  if (typeof icon !== 'string') {
    return HomeFilled
  }

  return iconMap[icon as keyof typeof iconMap] || HomeFilled
}

const closeMobileMenu = () => {
  mobileMenuOpen.value = false
}

const updateViewportState = () => {
  const mobile = window.innerWidth <= MOBILE_BREAKPOINT
  isMobile.value = mobile

  if (!mobile) {
    mobileMenuOpen.value = false
    return
  }

  collapsed.value = false
}

const toggleNavigation = () => {
  if (isMobile.value) {
    mobileMenuOpen.value = !mobileMenuOpen.value
    return
  }

  collapsed.value = !collapsed.value
}

const handleMenuSelect = (path: string) => {
  if (route.path !== path) {
    router.push(path)
  }

  if (isMobile.value) {
    closeMobileMenu()
  }
}

const handleQuickNavigate = (path: string) => {
  if (!path) {
    return
  }

  handleMenuSelect(path)
}

const handleRefresh = () => {
  window.location.reload()
}

const handleCommand = (command: string) => {
  if (command === 'settings') {
    handleMenuSelect('/admin/mer/settings')
    return
  }

  if (command === 'refresh') {
    handleRefresh()
    return
  }

  if (command === 'logout') {
    localStorage.removeItem('mer_token')
    syncTokenState()
    window.location.href = '/admin/login'
  }
}

watch(
  () => route.path,
  (path) => {
    quickPath.value = path

    if (isMobile.value) {
      closeMobileMenu()
    }
  },
  { immediate: true }
)

watch([isMobile, mobileMenuOpen], ([mobile, isOpen]) => {
  if (mobile && isOpen) {
    document.body.style.setProperty('overflow', 'hidden')
    return
  }

  document.body.style.removeProperty('overflow')
})

onMounted(() => {
  updateViewportState()
  syncTokenState()

  syncTimer = window.setInterval(() => {
    syncTime.value = Date.now()
  }, 30000)

  window.addEventListener('resize', updateViewportState)
  window.addEventListener('storage', syncTokenState)
  window.addEventListener('focus', syncTokenState)
})

onUnmounted(() => {
  if (syncTimer !== null) {
    clearInterval(syncTimer)
  }

  window.removeEventListener('resize', updateViewportState)
  window.removeEventListener('storage', syncTokenState)
  window.removeEventListener('focus', syncTokenState)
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
  z-index: 90;
  border: 0;
  padding: 0;
  background: rgba(8, 11, 17, 0.6);
  cursor: pointer;
}

.overlay-fade-enter-active,
.overlay-fade-leave-active {
  transition: opacity 0.2s ease;
}

.overlay-fade-enter-from,
.overlay-fade-leave-to {
  opacity: 0;
}

.mer-sidebar {
  border-right: 1px solid rgba(244, 201, 131, 0.34);
  background:
    radial-gradient(circle at 0% 0%, rgba(244, 201, 131, 0.24), transparent 35%),
    linear-gradient(180deg, #1f2735 0%, #18202b 100%);
  transition: width 0.2s ease, transform 0.24s ease;
  overflow: hidden;
  z-index: 100;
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

.mer-meta {
  margin: 0 14px 10px;
  border: 1px solid rgba(244, 201, 131, 0.42);
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(155, 109, 54, 0.24);
}

.mer-meta__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mer-meta__label {
  color: #f0d7b0;
  font-size: 12px;
}

.mer-meta__value {
  color: #fff1d1;
  font-size: 12px;
  font-weight: 700;
}

.mer-meta__value--live {
  color: #8de0ae;
}

.mer-menu {
  border-right: none;
  background: transparent;
  max-height: calc(100vh - 88px);
  overflow-y: auto;
  padding-bottom: 12px;
}

.mer-menu :deep(.el-menu-item) {
  margin: 4px 10px;
  border-radius: 10px;
  color: #efd7b4;
  font-weight: 600;
}

.mer-menu :deep(.el-menu-item:hover) {
  color: #fff5e2;
  background: rgba(155, 109, 54, 0.5) !important;
}

.mer-menu :deep(.el-menu-item.is-active) {
  color: #25180d;
  background: linear-gradient(135deg, #f4c983 0%, #9b6d36 100%) !important;
  border: 1px solid rgba(244, 201, 131, 0.8);
  font-weight: 700;
}

.mer-menu :deep(.el-menu-item.is-active .el-icon) {
  color: #25180d;
}

.mer-header {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: auto;
  padding: 10px 16px 12px;
  border-bottom: 1px solid rgba(244, 201, 131, 0.32);
  background:
    radial-gradient(circle at 100% 0%, rgba(244, 201, 131, 0.16), transparent 45%),
    linear-gradient(180deg, #161f2d 0%, #101826 100%);
}

.header-topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.header-topline__left,
.header-topline__right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ops-badge,
.ops-chip,
.ops-time {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  font-size: 12px;
}

.ops-badge {
  padding: 4px 10px;
  border: 1px solid rgba(227, 183, 117, 0.34);
  color: #f4e1c5;
  background: rgba(155, 109, 54, 0.3);
}

.ops-badge.is-live {
  border-color: rgba(123, 224, 165, 0.44);
  color: #b6f4cf;
  background: rgba(35, 107, 65, 0.35);
}

.ops-badge.is-warning {
  border-color: rgba(255, 193, 92, 0.45);
  color: #ffdfa5;
  background: rgba(123, 82, 21, 0.32);
}

.ops-chip {
  padding: 4px 10px;
  border: 1px solid rgba(227, 183, 117, 0.28);
  color: #f4e1c5;
  background: rgba(17, 24, 37, 0.54);
}

.ops-time {
  padding: 4px 10px;
  border: 1px solid rgba(227, 183, 117, 0.26);
  color: #dfc7a4;
  background: rgba(17, 24, 37, 0.54);
}

.header-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.header-main__left,
.header-main__right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.nav-toggle {
  color: #f1dbb8;
}

.nav-toggle:hover {
  color: #fff4df;
}

.quick-nav {
  width: 240px;
}

.header-user {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: #f4e5cc;
}

.mer-main {
  background:
    radial-gradient(circle at 0% 0%, rgba(244, 201, 131, 0.12), transparent 35%),
    radial-gradient(circle at 100% 100%, rgba(122, 181, 255, 0.1), transparent 42%),
    #0c1320;
  padding: 14px;
  min-height: calc(100vh - 112px);
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.2s ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 992px) {
  .mer-sidebar {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    width: 278px !important;
    transform: translateX(-100%);
  }

  .mer-sidebar.is-mobile-open {
    transform: translateX(0);
  }

  .mer-header {
    padding-top: 12px;
  }

  .quick-nav {
    width: 100%;
  }

  .header-main {
    align-items: flex-start;
  }

  .mer-main {
    padding: 12px;
  }
}

@media (max-width: 640px) {
  .header-main__right {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
