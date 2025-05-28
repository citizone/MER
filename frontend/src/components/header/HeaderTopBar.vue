<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

interface LinkItem {
  text: string;
  href: string;
  active?: boolean;
}

interface SocialLink {
  name: string;
  class: string;
  iconClass: string;
  url: string;
}

const props = withDefaults(defineProps<{
  wishlistCount?: number;
  cartCount?: number;
  currencies?: LinkItem[];
  languages?: LinkItem[];
  socialLinks?: SocialLink[];
  shippingMessageMain?: string;
  shippingMessageDetail?: string;
  userMenuItems?: LinkItem[];
}>(), {
  wishlistCount: 4,
  cartCount: 3,
  currencies: () => [
    { text: 'USD $', href: '#', active: true },
    { text: 'EUR €', href: '#' },
  ],
  languages: () => [
    { text: 'English', href: '#', active: true },
    { text: 'Italiano', href: '#' },
  ],
  socialLinks: () => [
    { name: 'Facebook', class: 'hdr-facebook', iconClass: 'ecicon eci-facebook', url: '#' },
    { name: 'Twitter', class: 'hdr-twitter', iconClass: 'ecicon eci-twitter', url: '#' },
    { name: 'Instagram', class: 'hdr-instagram', iconClass: 'ecicon eci-instagram', url: '#' },
    { name: 'LinkedIn', class: 'hdr-linkedin', iconClass: 'ecicon eci-linkedin', url: '#' },
  ],
  shippingMessageMain: 'Free Shipping',
  shippingMessageDetail: 'This Week Order Over - $75',
  userMenuItems: () => [
    { text: 'Register', href: 'register.html'},
    { text: 'Checkout', href: 'checkout.html'},
    { text: 'Login', href: 'login.html'},
  ]
});

const emit = defineEmits([
  'select-currency',
  'select-language',
  'open-wishlist',
  'toggle-side-cart',
  'toggle-category-sidebar',
  'toggle-mobile-menu',
  'navigate-user-action' // for register, login, checkout
]);

const activeCurrency = ref(props.currencies.find(c => c.active) || props.currencies[0]);
const activeLanguage = ref(props.languages.find(l => l.active) || props.languages[0]);

const currencyDropdownOpen = ref(false);
const languageDropdownOpen = ref(false);
const userDropdownOpen = ref(false); // For mobile

const currencyDropdownRef = ref<HTMLDivElement | null>(null);
const languageDropdownRef = ref<HTMLDivElement | null>(null);
const userDropdownRef = ref<HTMLDivElement | null>(null);


const toggleCurrencyDropdown = () => {
  currencyDropdownOpen.value = !currencyDropdownOpen.value;
  if (currencyDropdownOpen.value) languageDropdownOpen.value = false; // Close other dropdown
  if (currencyDropdownOpen.value) userDropdownOpen.value = false;
};

const toggleLanguageDropdown = () => {
  languageDropdownOpen.value = !languageDropdownOpen.value;
  if (languageDropdownOpen.value) currencyDropdownOpen.value = false;
  if (languageDropdownOpen.value) userDropdownOpen.value = false;
};

const toggleUserDropdown = () => {
  userDropdownOpen.value = !userDropdownOpen.value;
  if (userDropdownOpen.value) currencyDropdownOpen.value = false;
  if (userDropdownOpen.value) languageDropdownOpen.value = false;
};

const selectCurrency = (currency: LinkItem) => {
  activeCurrency.value = currency;
  props.currencies.forEach(c => c.active = (c.text === currency.text));
  currencyDropdownOpen.value = false;
  emit('select-currency', currency);
};

const selectLanguage = (language: LinkItem) => {
  activeLanguage.value = language;
  props.languages.forEach(l => l.active = (l.text === language.text));
  languageDropdownOpen.value = false;
  emit('select-language', language);
};

const handleUserMenuAction = (item: LinkItem) => {
  userDropdownOpen.value = false;
  // In a real SPA, you would use Vue Router or emit an event
  // For this example, we can emit or directly navigate if it's simple links
  emit('navigate-user-action', item.href);
  // window.location.href = item.href; // If not a SPA
};

const handleClickOutside = (event: MouseEvent) => {
  if (currencyDropdownOpen.value && currencyDropdownRef.value && !currencyDropdownRef.value.contains(event.target as Node)) {
    currencyDropdownOpen.value = false;
  }
  if (languageDropdownOpen.value && languageDropdownRef.value && !languageDropdownRef.value.contains(event.target as Node)) {
    languageDropdownOpen.value = false;
  }
  if (userDropdownOpen.value && userDropdownRef.value && !userDropdownRef.value.contains(event.target as Node)) {
    userDropdownOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside);
});

</script>

<template>
  <div class="header-top">
    <div class="container">
      <div class="row align-items-center">
        <div class="col text-left header-top-left d-none d-lg-block">
          <div class="header-top-social">
            <span class="social-text text-upper">Follow us on:</span>
            <ul class="mb-0">
              <li v-for="social in socialLinks" :key="social.name" class="list-inline-item">
                <a :class="social.class" :href="social.url"><i :class="social.iconClass"></i></a>
              </li>
            </ul>
          </div>
        </div>
        <div class="col text-center header-top-center">
          <div class="header-top-message text-upper">
            <span>{{ shippingMessageMain }}</span>{{ shippingMessageDetail }}
          </div>
        </div>
        <div class="col header-top-right d-none d-lg-block">
          <div class="header-top-lan-curr d-flex justify-content-end">
            <div class="header-top-curr dropdown" ref="currencyDropdownRef" :class="{ show: currencyDropdownOpen }">
              <button
                class="dropdown-toggle text-upper"
                type="button"
                @click="toggleCurrencyDropdown"
                aria-expanded="false"
                data-bs-toggle="dropdown"
              >
                {{ activeCurrency.text.split(' ')[0] }} <i class="ecicon eci-caret-down" aria-hidden="true"></i>
              </button>
              <ul class="dropdown-menu" :class="{ show: currencyDropdownOpen }">
                <li v-for="currency in currencies" :key="currency.text" :class="{ active: currency.text === activeCurrency.text }">
                  <a class="dropdown-item" :href="currency.href" @click.prevent="selectCurrency(currency)">{{ currency.text }}</a>
                </li>
              </ul>
            </div>
            <div class="header-top-lan dropdown" ref="languageDropdownRef" :class="{ show: languageDropdownOpen }">
              <button
                class="dropdown-toggle text-upper"
                type="button"
                @click="toggleLanguageDropdown"
                aria-expanded="false"
                data-bs-toggle="dropdown"
              >
                {{ activeLanguage.text }} <i class="ecicon eci-caret-down" aria-hidden="true"></i>
              </button>
              <ul class="dropdown-menu" :class="{ show: languageDropdownOpen }">
                <li v-for="language in languages" :key="language.text" :class="{ active: language.text === activeLanguage.text }">
                  <a class="dropdown-item" :href="language.href" @click.prevent="selectLanguage(language)">{{ language.text }}</a>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div class="col d-lg-none">
          <div class="ec-header-bottons">
            <div class="ec-header-user dropdown" ref="userDropdownRef" :class="{ show: userDropdownOpen }">
              <button
                class="dropdown-toggle"
                type="button"
                @click="toggleUserDropdown"
                aria-expanded="false"
                data-bs-toggle="dropdown"
              >
                <i class="fi-rr-user"></i>
              </button>
              <ul class="dropdown-menu dropdown-menu-right" :class="{ show: userDropdownOpen }">
                <li v-for="item in userMenuItems" :key="item.text">
                  <a class="dropdown-item" :href="item.href" @click.prevent="handleUserMenuAction(item)">{{ item.text }}</a>
                </li>
              </ul>
            </div>
            <a href="#" @click.prevent="emit('open-wishlist')" class="ec-header-btn ec-header-wishlist">
              <div class="header-icon"><i class="fi-rr-heart"></i></div>
              <span class="ec-header-count">{{ wishlistCount }}</span>
            </a>
            <a href="#ec-side-cart" @click.prevent="emit('toggle-side-cart')" class="ec-header-btn ec-side-toggle">
              <div class="header-icon"><i class="fi-rr-shopping-bag"></i></div>
              <span class="ec-header-count cart-count-lable">{{ cartCount }}</span>
            </a>
            <a href="javascript:void(0)" @click.prevent="emit('toggle-category-sidebar')" class="ec-header-btn ec-sidebar-toggle">
              <i class="fi fi-rr-apps"></i>
            </a>
            <a href="#ec-mobile-menu" @click.prevent="emit('toggle-mobile-menu')" class="ec-header-btn ec-side-toggle d-lg-none">
              <i class="fi fi-rr-menu-burger"></i>
            </a>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Scoped styles for HeaderTopBar */
.dropdown .dropdown-menu.show {
  /* This is often handled by Bootstrap's JS,
     but for Vue-controlled state, we ensure it's displayed */
  display: block;
}
.ec-header-btn {
  cursor: pointer; /* Make sure anchor tags used as buttons are clearly interactive */
}
</style>