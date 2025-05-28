<script setup lang="ts">
import { ref } from 'vue';
import HeaderTopBar from './HeaderTopBar.vue';
import HeaderMainDesktop from './HeaderMainDesktop.vue';
import HeaderMainMobile from './HeaderMainMobile.vue';
import DesktopMainMenu from './DesktopMainMenu.vue';
import MobileMenu from '../features/MobileMenu.vue'; // Path might vary
import CategorySidebar from './CategorySidebar.vue'; // Path might vary

// --- Dummy Data / Props (These would typically come from App.vue or Pinia store) ---
const wishlistCount = ref(4);
const cartCount = ref(3);
const isDarkMode = ref(false); // Example: could be toggled by ThemeCustomizer

const appLanguages = ref([ { text: 'English', href: '#', active: true }, { text: 'Italiano', href: '#' }]);
const appCurrencies = ref([ { text: 'USD $', href: '#', active: true }, { text: 'EUR €', href: '#' }]);
const appSocialLinks = ref([
  { name: 'Fb', class: 'hdr-facebook', iconClass: 'ecicon eci-facebook', url: '#' },
  { name: 'Tw', class: 'hdr-twitter', iconClass: 'ecicon eci-twitter', url: '#' }
]);
const userMenuItemsForDesktop = ref([
  { text: 'Register', href: 'register.html' },
  { text: 'Checkout', href: 'checkout.html' },
  { text: 'Login', href: 'login.html' },
]);
// You would have separate menu item definitions for desktop and mobile if structures differ greatly
// Or a single source transformed for each. Using DesktopMainMenu's default for now.
// const desktopNavItems = ref([...DesktopMainMenu.props.menuItems.default()]);
// const mobileNavItems = ref([...MobileMenu.props.menuItems.default()]);

// --- State for side panels ---
const isMobileMenuOpen = ref(false);
const isCategorySidebarOpen = ref(false);

// --- Event Handlers ---
const emit = defineEmits(['navigate', 'search', 'toggle-side-cart', 'open-wishlist', 'scroll-to-section']);

function handleSelectCurrency(currency: any) {
  console.log('Header: Currency selected:', currency);
  // Update global state (e.g. Pinia)
  appCurrencies.value.forEach(c => c.active = (c.text === currency.text));
}

function handleSelectLanguage(language: any) {
  console.log('Header: Language selected:', language);
  // Update global state
  appLanguages.value.forEach(l => l.active = (l.text === language.text));
}

function handleUserNavigation(href: string) {
  console.log('Header: User navigation to:', href);
  emit('navigate', href); // Or router.push(href)
}

function handleSearch(term: string) {
  console.log('Header: Search for:', term);
  emit('search', term);
}

function handleNavigation(href: string) {
  console.log('Header: Main navigation to:', href);
  emit('navigate', href); // Or router.push(href)
}

function handleScrollTo(target: string) {
  console.log('Header: Scroll to:', target);
  const element = document.querySelector(`[data-scroll="${target}"]`) || document.getElementById(target);
  if (element) {
    element.scrollIntoView({ behavior: 'smooth' });
  }
  emit('scroll-to-section', target);
}

// Functions to toggle panels based on events from children
function toggleMobileMenu(forceState?: boolean) {
  isMobileMenuOpen.value = typeof forceState === 'boolean' ? forceState : !isMobileMenuOpen.value;
}
function toggleCategorySidebar(forceState?: boolean) {
  isCategorySidebarOpen.value = typeof forceState === 'boolean' ? forceState : !isCategorySidebarOpen.value;
}

</script>

<template>
  <header class="ec-header">
    <HeaderTopBar
      :wishlist-count="wishlistCount"
      :cart-count="cartCount"
      :currencies="appCurrencies"
      :languages="appLanguages"
      :social-links="appSocialLinks"
      @select-currency="handleSelectCurrency"
      @select-language="handleSelectLanguage"
      @open-wishlist="emit('open-wishlist')"
      @toggle-side-cart="emit('toggle-side-cart')"
      @toggle-category-sidebar="toggleCategorySidebar"
      @toggle-mobile-menu="toggleMobileMenu"
      @navigate-user-action="handleUserNavigation"
    />

    <HeaderMainDesktop
      :wishlist-count="wishlistCount"
      :cart-count="cartCount"
      :is-dark-mode="isDarkMode"
      :user-menu-items="userMenuItemsForDesktop"
      @search="handleSearch"
      @navigate-user-action="handleUserNavigation"
      @open-wishlist="emit('open-wishlist')"
      @toggle-side-cart="emit('toggle-side-cart')"
    />

    <HeaderMainMobile
      :is-dark-mode="isDarkMode"
      @search="handleSearch"
    />

    <DesktopMainMenu
      @navigate="handleNavigation"
      @toggle-category-sidebar="toggleCategorySidebar"
      @scroll-to-section="handleScrollTo"
      :menu-items="undefined"
    />

    <MobileMenu
      :is-open="isMobileMenuOpen"
      @close="toggleMobileMenu(false)"
      @navigate="handleNavigation"
      @select-language="handleSelectLanguage"
      @select-currency="handleSelectCurrency"
      :menu-items="undefined"
      :languages="appLanguages"
      :currencies="appCurrencies"
      :social-links="appSocialLinks"
    />

    <CategorySidebar
      :is-open="isCategorySidebarOpen"
      @close="toggleCategorySidebar(false)"
      @navigate-category="handleNavigation"
      @navigate-product="handleNavigation"
      :categories="undefined"
      :best-sellers="undefined"
    />

  </header>
</template>

<style scoped>
/* Styles for TheHeader itself, if any */
</style>