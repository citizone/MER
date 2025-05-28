<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import MobileMenuItem, { type MenuItem as MobileMenuItemType } from './MobileMenuItem.vue'; // Import the type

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
  isOpen: boolean;
  menuTitle?: string;
  menuItems?: MobileMenuItemType[];
  languages?: LinkItem[];
  currencies?: LinkItem[];
  socialLinks?: SocialLink[];
}>(), {
  menuTitle: 'My Menu',
  // Provide a default structure for menuItems matching the complex example
  menuItems: () => [
    { id: 'home', text: 'Home', href: 'index.html' },
    { id: 'cat', text: 'Categories', href: 'javascript:void(0)', isDropdown: true, children: [
        { id: 'cat-cv1', text: 'Classic Variation (1)', href: 'javascript:void(0)', isDropdown: true, children: [
            { id: 'cat-cv1-1', text: 'Left sidebar 3 col', href: 'shop-left-sidebar-col-3.html'},
            { id: 'cat-cv1-2', text: 'Left sidebar 4 col', href: 'shop-left-sidebar-col-4.html'},
          ]},
        { id: 'cat-cv2', text: 'Classic Variation (2)', href: 'javascript:void(0)', isDropdown: true, children: [
            { id: 'cat-cv2-1', text: 'Banner LSB 3 col', href: 'shop-banner-left-sidebar-col-3.html'},
          ]},
        { id: 'cat-img', text: 'Category Banner', href: 'shop-left-sidebar-col-3.html', isImageLink: true, imageUrl: '/assets/images/menu-banner/1.jpg', imgResponsiveClass: 'img-responsive', anchorClass: 'p-0'},
      ]},
    { id: 'prod', text: 'Products', href: 'javascript:void(0)', isDropdown: true, children: [/* ... */] },
    { id: 'others', text: 'Others', href: 'javascript:void(0)', isDropdown: true, children: [/* ... */] },
    { id: 'pages', text: 'Pages', href: 'javascript:void(0)', isDropdown: true, children: [/* ... */] },
    { id: 'blog', text: 'Blog', href: 'javascript:void(0)', isDropdown: true, children: [/* ... */] },
    { id: 'elements', text: 'Elements', href: 'javascript:void(0)', isDropdown: true, children: [/* ... */] },
    { id: 'hot', text: 'Hot Offers', href: 'offer.html'},
  ],
  languages: () => [
    { text: 'English', href: '#', active: true }, { text: 'Italiano', href: '#' },
  ],
  currencies: () => [
    { text: 'USD $', href: '#', active: true }, { text: 'EUR €', href: '#' },
  ],
  socialLinks: () => [
    { name: 'Fb', class: 'hdr-facebook', iconClass: 'ecicon eci-facebook', url: '#' },
    { name: 'Tw', class: 'hdr-twitter', iconClass: 'ecicon eci-twitter', url: '#' },
    { name: 'Ig', class: 'hdr-instagram', iconClass: 'ecicon eci-instagram', url: '#' },
    { name: 'Li', class: 'hdr-linkedin', iconClass: 'ecicon eci-linkedin', url: '#' },
  ],
});

const emit = defineEmits(['close', 'navigate', 'select-language', 'select-currency']);

const activeLanguage = ref(props.languages.find(l => l.active) || props.languages[0]);
const activeCurrency = ref(props.currencies.find(c => c.active) || props.currencies[0]);

const languageDropdownOpen = ref(false);
const currencyDropdownOpen = ref(false);

const languageDropdownRef = ref<HTMLDivElement | null>(null);
const currencyDropdownRef = ref<HTMLDivElement | null>(null);


const toggleLanguageDropdown = () => {
  languageDropdownOpen.value = !languageDropdownOpen.value;
  if (languageDropdownOpen.value) currencyDropdownOpen.value = false;
};
const toggleCurrencyDropdown = () => {
  currencyDropdownOpen.value = !currencyDropdownOpen.value;
  if (currencyDropdownOpen.value) languageDropdownOpen.value = false;
};

const selectLanguage = (language: LinkItem) => {
  activeLanguage.value = language;
  props.languages.forEach(l => l.active = (l.text === language.text));
  languageDropdownOpen.value = false;
  emit('select-language', language);
};

const selectCurrency = (currency: LinkItem) => {
  activeCurrency.value = currency;
  props.currencies.forEach(c => c.active = (c.text === currency.text));
  currencyDropdownOpen.value = false;
  emit('select-currency', currency);
};

const handleNavigation = (href: string) => {
  emit('navigate', href);
  emit('close'); // Typically close mobile menu after navigation
};

// Handle click outside for language/currency dropdowns within the mobile menu
const handleClickOutside = (event: MouseEvent) => {
  if (languageDropdownOpen.value && languageDropdownRef.value && !languageDropdownRef.value.contains(event.target as Node)) {
    languageDropdownOpen.value = false;
  }
  if (currencyDropdownOpen.value && currencyDropdownRef.value && !currencyDropdownRef.value.contains(event.target as Node)) {
    currencyDropdownOpen.value = false;
  }
};

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    document.addEventListener('click', handleClickOutside);
    // Potentially add a class to body to prevent scrolling
    document.body.style.overflow = 'hidden';
  } else {
    document.removeEventListener('click', handleClickOutside);
    document.body.style.overflow = '';
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside);
  document.body.style.overflow = ''; // Ensure body scroll is restored
});

</script>

<template>
  <div
    id="ec-mobile-menu"
    class="ec-side-cart ec-mobile-menu"
    :class="{ 'ec-open': isOpen }"
  >
    <div class="ec-menu-title">
      <span class="menu_title">{{ menuTitle }}</span>
      <button class="ec-close" @click="emit('close')">×</button>
    </div>
    <div class="ec-menu-inner">
      <div class="ec-menu-content">
        <ul>
          <MobileMenuItem
            v-for="item in menuItems"
            :key="item.id"
            :item="item"
            @navigate="handleNavigation"
          />
        </ul>
      </div>
      <div class="header-res-lan-curr">
        <div class="header-top-lan-curr">
          <div class="header-top-lan dropdown" ref="languageDropdownRef" :class="{ show: languageDropdownOpen }">
            <button
              class="dropdown-toggle text-upper"
              @click="toggleLanguageDropdown"
              data-bs-toggle="dropdown"
            >
              {{ activeLanguage.text }} <i class="ecicon eci-caret-down" aria-hidden="true"></i>
            </button>
            <ul class="dropdown-menu" :class="{ show: languageDropdownOpen }">
              <li v-for="lang in languages" :key="lang.text" :class="{active: lang.text === activeLanguage.text}">
                <a class="dropdown-item" :href="lang.href" @click.prevent="selectLanguage(lang)">{{ lang.text }}</a>
              </li>
            </ul>
          </div>
          <div class="header-top-curr dropdown" ref="currencyDropdownRef" :class="{ show: currencyDropdownOpen }">
            <button
              class="dropdown-toggle text-upper"
              @click="toggleCurrencyDropdown"
              data-bs-toggle="dropdown"
            >
              {{ activeCurrency.text.split(' ')[0] }} <i class="ecicon eci-caret-down" aria-hidden="true"></i>
            </button>
            <ul class="dropdown-menu" :class="{ show: currencyDropdownOpen }">
              <li v-for="curr in currencies" :key="curr.text" :class="{active: curr.text === activeCurrency.text}">
                <a class="dropdown-item" :href="curr.href" @click.prevent="selectCurrency(curr)">{{ curr.text }}</a>
              </li>
            </ul>
          </div>
        </div>
        <div class="header-res-social">
          <div class="header-top-social">
            <ul class="mb-0">
              <li v-for="social in socialLinks" :key="social.name" class="list-inline-item">
                <a :class="social.class" :href="social.url"><i :class="social.iconClass"></i></a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div v-if="isOpen" class="ec-side-cat-overlay ec-open" @click="emit('close')"></div>
</template>

<style scoped>
/* Styles for MobileMenu.vue */
.ec-mobile-menu {
  position: fixed;
  top: 0;
  left: -300px; /* Adjust as per your menu width */
  width: 300px; /* Adjust as per your menu width */
  height: 100%;
  background: #fff;
  z-index: 10001; /* Higher than overlay */
  transition: left 0.3s ease-in-out;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.ec-mobile-menu.ec-open {
  left: 0;
}

.ec-side-cat-overlay { /* Re-using a class name, but this is for mobile menu */
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 10000;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s ease-in-out, visibility 0.3s ease-in-out;
}
.ec-side-cat-overlay.ec-open {
  opacity: 1;
  visibility: visible;
}

.ec-menu-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  border-bottom: 1px solid #eee;
}
.ec-menu-title .menu_title {
  font-size: 18px;
  font-weight: 500;
}
.ec-menu-title .ec-close {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
}
.ec-menu-inner {
  flex-grow: 1;
  display: flex;
  flex-direction: column;
}
.ec-menu-content {
  padding: 15px 0; /* No horizontal padding, let li handle it */
  flex-grow: 1;
  overflow-y: auto;
}
.ec-menu-content ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
/* Further list item styling should be in MobileMenuItem.vue or global */

.header-res-lan-curr {
  padding: 15px;
  border-top: 1px solid #eee;
}
.header-top-lan-curr {
  display: flex;
  justify-content: space-around; /* Or space-between */
  margin-bottom: 15px;
}
.header-top-lan-curr .dropdown .dropdown-menu.show {
  display: block;
  position: absolute; /* Ensure it drops correctly */
  /* May need additional styling for positioning within mobile menu */
}
.header-res-social .header-top-social ul {
  display: flex;
  justify-content: center;
}
.header-res-social .header-top-social ul li {
  margin: 0 10px;
}

.img-responsive { /* From original template */
  display: block;
  max-width: 100%;
  height: auto;
}
.p-0 { /* From original template */
  padding: 0 !important;
}

</style>