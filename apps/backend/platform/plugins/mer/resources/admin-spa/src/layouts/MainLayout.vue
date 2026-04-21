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
        router
      >
        <el-menu-item v-for="item in flatMenu" :key="item.path" :index="item.path">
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
          <el-tag type="info" effect="plain">API: /api/v1/mer</el-tag>
          <el-dropdown>
            <span class="header-user">
              <el-avatar :size="32">M</el-avatar>
              <strong>MER Admin</strong>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="router.push('/settings')">Cài đặt</el-dropdown-item>
                <el-dropdown-item @click="reloadWorkspace">Làm mới</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="mer-layout__main">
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
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Box,
  ChatRound,
  CollectionTag,
  CreditCard,
  Document,
  Expand,
  Fold,
  HomeFilled,
  Picture,
  Setting,
  Share,
  ShoppingCart,
  TrendCharts,
  User,
} from '@element-plus/icons-vue'

interface MenuItem {
  path: string
  title: string
  icon: string
}

const route = useRoute()
const router = useRouter()

const collapsed = ref(false)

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
  { path: '/settings', title: 'Cài đặt', icon: 'Setting' },
])

const iconMap = {
  HomeFilled,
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

const resolveIcon = (icon: string) => {
  return iconMap[icon as keyof typeof iconMap] || HomeFilled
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
