<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';

interface UserMenuItem {
  text: string;
  href: string;
}

const props = withDefaults(defineProps<{
  logoSrc?: string;
  darkLogoSrc?: string;
  homePageUrl?: string;
  wishlistCount?: number;
  cartCount?: number;
  userMenuItems?: UserMenuItem[];
  isDarkMode?: boolean; // To dynamically switch logo, would come from a theme store
}>(), {
  logoSrc: '/assets/images/logo/logo.png', // Default path
  darkLogoSrc: '/assets/images/logo/dark-logo.png', // Default path
  homePageUrl: 'index.html', // Or '/' for SPA
  wishlistCount: 4,
  cartCount: 3,
  userMenuItems: () => [
    { text: 'Register', href: 'register.html' },
    { text: 'Checkout', href: 'checkout.html' },
    { text: 'Login', href: 'login.html' },
  ],
  isDarkMode: false,
});

const emit = defineEmits([
  'search',
  'navigate-user-action',
  'open-wishlist',
  'toggle-side-cart',
]);

const searchTerm = ref('');
const isUserDropdownOpen = ref(false);
const userDropdownRef = ref<HTMLDivElement | null>(null);

const handleSearchSubmit = () => {
  if (searchTerm.value.trim()) {
    emit('search', searchTerm.value.trim());
    // searchTerm.value = ''; // Optionally clear after search
  }
};

const toggleUserDropdown = () => {
  isUserDropdownOpen.value = !isUserDropdownOpen.value;
};

const handleUserMenuAction = (item: UserMenuItem) => {
  isUserDropdownOpen.value = false;
  emit('navigate-user-action', item.href);
  // For SPA, typically: router.push(item.href)
  // For non-SPA: window.location.href = item.href;
};

const handleClickOutsideUserDropdown = (event: MouseEvent) => {
  if (isUserDropdownOpen.value && userDropdownRef.value && !userDropdownRef.value.contains(event.target as Node)) {
    isUserDropdownOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutsideUserDropdown);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutsideUserDropdown);
});
</script>

<template>
  <div class="ec-header-bottom d-none d-lg-block">
    <div class="container position-relative">
      <div class="row">
        <div class="ec-flex">
          <div class="align-self-center">
            <div class="header-logo">
              <a :href="homePageUrl">
                <img :src="logoSrc" alt="Site Logo" :style="{ display: isDarkMode ? 'none' : 'inline-block' }" />
                <img :src="darkLogoSrc" alt="Site Logo" class="dark-logo" :style="{ display: isDarkMode ? 'inline-block' : 'none' }" />
              </a>
            </div>
          </div>
          <div class="align-self-center">
            <div class="header-search">
              <form class="ec-btn-group-form" @submit.prevent="handleSearchSubmit">
                <input
                  v-model="searchTerm"
                  class="form-control ec-search-bar"
                  placeholder="Search products..."
                  type="text"
                />
                <button class="submit" type="submit"><i class="fi-rr-search"></i></button>
              </form>
            </div>
          </div>
          <div class="align-self-center">
            <div class="ec-header-bottons">
              <div class="ec-header-user dropdown" ref="userDropdownRef" :class="{ show: isUserDropdownOpen }">
                <button
                  class="dropdown-toggle"
                  type="button"
                  @click="toggleUserDropdown"
                  aria-expanded="false"
                  data-bs-toggle="dropdown" >
                  <i class="fi-rr-user"></i>
                </button>
                <ul class="dropdown-menu dropdown-menu-right" :class="{ show: isUserDropdownOpen }">
                  <li v-for="item in userMenuItems" :key="item.text">
                    <a class="dropdown-item" :href="item.href" @click.prevent="handleUserMenuAction(item)">
                      {{ item.text }}
                    </a>
                  </li>
                </ul>
              </div>
              <a href="wishlist.html" @click.prevent="emit('open-wishlist')" class="ec-header-btn ec-header-wishlist">
                <div class="header-icon"><i class="fi-rr-heart"></i></div>
                <span class="ec-header-count">{{ wishlistCount }}</span>
              </a>
              <a href="#ec-side-cart" @click.prevent="emit('toggle-side-cart')" class="ec-header-btn ec-side-toggle">
                <div class="header-icon"><i class="fi-rr-shopping-bag"></i></div>
                <span class="ec-header-count cart-count-lable">{{ cartCount }}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Scoped styles for HeaderMainDesktop */
.dropdown .dropdown-menu.show {
  display: block;
}
.ec-header-btn {
  cursor: pointer;
}
.header-logo img {
  /* Ensure only one logo shows at a time if CSS solution is preferred over dynamic style binding */
}
.header-logo img.dark-logo {
  /* display: none; */ /* Can be controlled by a global dark mode class on body/html instead of inline style */
}
/* body.dark-mode .header-logo img.dark-logo { display: inline-block; } */
/* body.dark-mode .header-logo img:not(.dark-logo) { display: none; } */
</style>