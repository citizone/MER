<template>
  <el-container class="mer-layout">
    <el-aside :width="isCollapse ? '64px' : '240px'" class="mer-sidebar">
      <div class="logo-container">
        <span v-if="!isCollapse" class="logo-text">MER Admin</span>
        <span v-else class="logo-mini">M</span>
      </div>
      
      <el-menu
        :default-active="activeMenu"
        :collapse="isCollapse"
        :unique-opened="true"
        router
        class="mer-menu"
      >
        <template v-for="route in menuRoutes" :key="route.path">
          <el-menu-item
            v-if="!route.meta?.hidden"
            :index="route.path"
            @click="handleMenuClick(route.path)"
          >
            <el-icon v-if="route.meta?.icon">
              <component :is="route.meta.icon" />
            </el-icon>
            <template #title>{{ route.meta?.title }}</template>
          </el-menu-item>
        </template>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="mer-header">
        <div class="header-left">
          <el-icon class="collapse-icon" @click="toggleCollapse">
            <Fold v-if="!isCollapse" />
            <Expand v-else />
          </el-icon>
          
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/admin/mer/dashboard' }">
              <el-icon><HomeFilled /></el-icon>
            </el-breadcrumb-item>
            <el-breadcrumb-item v-for="item in breadcrumbs" :key="item.path">
              {{ item.title }}
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="header-right">
          <el-button link @click="handleRefresh">
            <el-icon><Refresh /></el-icon>
          </el-button>
          
          <el-dropdown @command="handleCommand">
            <span class="user-dropdown">
              <el-avatar :size="32">A</el-avatar>
              <span class="username">Admin</span>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">Hồ sơ</el-dropdown-item>
                <el-dropdown-item command="settings">Cài đặt</el-dropdown-item>
                <el-dropdown-item divided command="logout">Đăng xuất</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="mer-main">
        <router-view v-slot="{ Component }">
          <transition name="fade-transform" mode="out-in">
            <keep-alive :include="cachedViews">
              <component :is="Component" :key="$route.fullPath" />
            </keep-alive>
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Fold, Expand, HomeFilled, Refresh } from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()

const isCollapse = ref(false)
const cachedViews = ref<string[]>([])

const menuRoutes = computed(() => {
  return router.getRoutes()
    .find(r => r.path === '/admin/mer')
    ?.children || []
})

const activeMenu = computed(() => route.path)

const breadcrumbs = computed(() => {
  const matched = route.matched.filter(r => r.meta?.title)
  return matched.map(r => ({
    path: r.path,
    title: r.meta.title as string
  }))
})

const toggleCollapse = () => {
  isCollapse.value = !isCollapse.value
}

const handleMenuClick = (path: string) => {
  router.push(path)
}

const handleRefresh = () => {
  window.location.reload()
}

const handleCommand = (command: string) => {
  switch (command) {
    case 'profile':
      router.push('/admin/mer/profile')
      break
    case 'settings':
      router.push('/admin/mer/settings')
      break
    case 'logout':
      localStorage.removeItem('mer_token')
      window.location.href = '/admin/login'
      break
  }
}

watch(() => route.name, (newName) => {
  if (newName && !cachedViews.value.includes(newName as string)) {
    cachedViews.value.push(newName as string)
  }
})
</script>

<style lang="scss" scoped>
.mer-layout {
  height: 100vh;
}

.mer-sidebar {
  background: #001529;
  transition: width 0.3s;
  
  .logo-container {
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #002140;
    
    .logo-text {
      font-size: 20px;
      font-weight: bold;
      color: #fff;
      letter-spacing: 1px;
    }
    
    .logo-mini {
      font-size: 24px;
      font-weight: bold;
      color: #fff;
    }
  }
  
  .mer-menu {
    border: none;
    background: #001529;
    
    :deep(.el-menu-item) {
      color: rgba(255, 255, 255, 0.65);
      
      &:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.08);
      }
      
      &.is-active {
        color: #fff;
        background: #1890ff;
      }
    }
  }
}

.mer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
  padding: 0 20px;
  
  .header-left {
    display: flex;
    align-items: center;
    gap: 20px;
    
    .collapse-icon {
      font-size: 20px;
      cursor: pointer;
      transition: color 0.3s;
      
      &:hover {
        color: #1890ff;
      }
    }
  }
  
  .header-right {
    display: flex;
    align-items: center;
    gap: 15px;
    
    .user-dropdown {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      
      .username {
        font-size: 14px;
      }
    }
  }
}

.mer-main {
  background: #f0f2f5;
  padding: 20px;
}

.fade-transform-enter-active,
.fade-transform-leave-active {
  transition: all 0.3s;
}

.fade-transform-enter-from {
  opacity: 0;
  transform: translateX(-30px);
}

.fade-transform-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
</style>
