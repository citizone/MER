<script setup lang="ts">
import DesktopMainMenuItem, { type DesktopMenuItemType as DesktopMenuItemTypeAliased } from './DesktopMainMenuItem.vue'; // Aliased to avoid conflict

const props = withDefaults(defineProps<{
  menuItems?: DesktopMenuItemTypeAliased[];
}>(), {
  menuItems: () => [ // Default structure based on the provided HTML
    { id: 'home', text: 'Home', href: 'index.html' },
    {
      id: 'categories', text: 'Categories', href: 'javascript:void(0)', isMegaMenu: true, isStaticPosition: true,
      children: {
        columns: [
          { id: 'cat-col1', menu_title: 'Classic Variation', items: [
              { id: 'cat1-1', text: 'Left sidebar 3 column', href: 'shop-left-sidebar-col-3.html' },
              { id: 'cat1-2', text: 'Left sidebar 4 column', href: 'shop-left-sidebar-col-4.html' },
              // ... more
            ]},
          { id: 'cat-col2', menu_title: 'Classic Variation', items: [ /* ... */ ]},
          { id: 'cat-col3', menu_title: 'Columns Variation', items: [ /* ... */ ]},
          { id: 'cat-col4', menu_title: 'List Variation', items: [ /* ... */ ]},
        ],
        bannerImages: [
          { id: 'banner1', href: 'shop-left-sidebar-col-3.html', src: '/assets/images/menu-banner/1.jpg', alt: 'Menu Banner 1' },
          // ... more banners
        ]
      }
    },
    { id: 'products', text: 'Products', href: 'javascript:void(0)', isDropdown: true, children: [
        { id: 'prod-page', text: 'Product page', href: 'javascript:void(0)', isDropdown: true, isStaticPosition: true, iconClass: 'ecicon eci-angle-right', children: [
            { id: 'prod-L', text: 'Product left sidebar', href: 'product-left-sidebar.html'},
            // ...
          ]},
        // ... more product sub-items
      ]},
    { id: 'pages', text: 'Pages', href: 'javascript:void(0)', isDropdown: true, children: [ /* ... */ ]},
    { id: 'others', text: 'Others', href: 'javascript:void(0)', isDropdown: true, badge: { type: 'new', tooltip: 'NEW' }, children: [ /* ... */ ]},
    { id: 'blog', text: 'Blog', href: 'javascript:void(0)', isDropdown: true, children: [ /* ... */ ]},
    { id: 'elements', text: 'Elements', href: 'javascript:void(0)', isDropdown: true, children: [ /* ... */ ]},
    { id: 'hotOffers', text: 'Hot Offers', href: 'offer.html' },
    {
      id: 'scrollTo', text: '', href: 'javascript:void(0)', isScrollTo: true, iconClass: 'fi fi-rr-sort-amount-down-alt',
      children: [
        { id: 'scroll-title', menu_title:'Scroll To Section', text: 'Scroll To Section', href: '#'}, // Special item for title
        { id: 's-col', text: 'Top Collection', href: 'javascript:void(0)'},
        { id: 's-cat', text: 'Categories', href: 'javascript:void(0)'},
        // ... more scroll targets
      ]
    }
  ]
});

const emit = defineEmits(['navigate', 'toggle-category-sidebar', 'scroll-to-section']);

function handleMainNavigate(href: string) {
  emit('navigate', href);
}
function handleScroll(target: string) {
  emit('scroll-to-section', target);
}
</script>

<template>
  <div id="ec-main-menu-desk" class="d-none d-lg-block sticky-nav">
    <div class="container position-relative">
      <div class="row">
        <div class="col-md-12 align-self-center">
          <div class="ec-main-menu">
            <a
              href="javascript:void(0)"
              class="ec-header-btn ec-sidebar-toggle"
              @click.prevent="emit('toggle-category-sidebar')"
            >
              <i class="fi fi-rr-apps"></i>
            </a>
            <ul>
              <DesktopMainMenuItem
                v-for="item in menuItems"
                :key="item.id"
                :item="item"
                @navigate="handleMainNavigate"
                @scroll-to-section="handleScroll"
              />
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Styles specific to DesktopMainMenu container if needed */
</style>