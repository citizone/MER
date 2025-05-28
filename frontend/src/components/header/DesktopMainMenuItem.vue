<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';

// Define interfaces for menu items
export interface DesktopSubMenuItem {
  id: string | number;
  text: string;
  href: string;
  isDropdown?: boolean; // For nested dropdowns within a regular dropdown
  isStaticPosition?: boolean;
  iconClass?: string; // e.g., eci-angle-right
  children?: DesktopSubMenuItem[];
  badge?: { type: 'new' | 'hot' | 'trending'; text?: string; tooltip?: string };
}

export interface DesktopMegaMenuColumn {
  id: string | number;
  menu_title?: string; // Optional title for a column
  titleHref?: string;
  items: DesktopSubMenuItem[]; // Regular items within a mega menu column
}
export interface DesktopMegaMenuStructure {
  columns: DesktopMegaMenuColumn[];
  bannerImages?: { id: string | number; href: string; src: string; alt: string }[];
}

export interface DesktopMenuItemType {
  id: string | number;
  text: string;
  href: string;
  isDropdown?: boolean;
  isMegaMenu?: boolean;
  isStaticPosition?: boolean; // For 'position-static' class on <li>
  isScrollTo?: boolean; // for the last "scroll to section" menu
  iconClass?: string; // for scroll-to icon or top-level dropdown icon
  badge?: { type: 'new' | 'hot' | 'trending'; text?: string; tooltip?: string };
  children?: DesktopSubMenuItem[] | DesktopMegaMenuStructure; // Can be regular sub-menu or mega menu
}

const props = defineProps<{
  item: DesktopMenuItemType;
}>();

const emit = defineEmits(['navigate', 'scroll-to-section']);

const isDropdownOpen = ref(false);
const menuItemRef = ref<HTMLLIElement | null>(null);

const hasSubmenu = computed(() => props.item.isDropdown || props.item.isMegaMenu);
const isSimpleDropdown = computed(() => props.item.isDropdown && !props.item.isMegaMenu && Array.isArray(props.item.children));
const isActualMegaMenu = computed(() => props.item.isMegaMenu && typeof props.item.children === 'object' && 'columns' in props.item.children);


// For click-based dropdowns; hover is often CSS-only for desktop
const toggleDropdown = (event: MouseEvent) => {
  if (hasSubmenu.value) {
    event.preventDefault(); // Prevent navigation if it's a dropdown toggle
    isDropdownOpen.value = !isDropdownOpen.value;
  } else if (props.item.isScrollTo && props.item.href.startsWith('javascript:void(0)')) {
    event.preventDefault(); // If it's a scroll-to trigger
    // The actual scroll links are children, handled by handleNavigate
  } else {
    handleNavigate(props.item.href, event);
  }
};

const handleNavigate = (href: string, event?: MouseEvent, dataScroll?: string) => {
  if (event) event.stopPropagation(); // Stop event from bubbling up if needed
  isDropdownOpen.value = false; // Close dropdown on navigation
  if (dataScroll) {
    emit('scroll-to-section', dataScroll);
  } else if (href && href !== '#' && !href.startsWith('javascript:void(0)')) {
    emit('navigate', href);
    // Or window.location.href = href; for non-SPA
  }
};


// Click outside to close dropdowns
const handleClickOutside = (event: MouseEvent) => {
  if (menuItemRef.value && !menuItemRef.value.contains(event.target as Node)) {
    isDropdownOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleClickOutside);
});
</script>

<template>
  <li
    ref="menuItemRef"
    :class="{
      dropdown: item.isDropdown || item.isMegaMenu || item.isScrollTo,
      'position-static': item.isStaticPosition,
      'scroll-to': item.isScrollTo,
      'open': isDropdownOpen && hasSubmenu // For Vue-controlled dropdown visibility
    }"
  >
    <a :href="item.href" @click="toggleDropdown">
      <span v-if="item.badge" :class="`main-label-note-${item.badge.type}`" :data-toggle="item.badge.tooltip ? 'tooltip' : undefined" :title="item.badge.tooltip">
        {{ item.badge.text }}
      </span>
      <i v-if="item.isScrollTo && item.iconClass" :class="item.iconClass"></i>
      <template v-else>{{ item.text }}</template>
      <i v-if="item.isDropdown && item.children && (item.children as DesktopSubMenuItem[]).length > 0 && !item.isMegaMenu && !item.isScrollTo" class="ecicon eci-angle-down"></i> </a>

    <ul v-if="isSimpleDropdown" class="sub-menu" :style="{ display: isDropdownOpen ? 'block' : 'none' }">
      <DesktopMainMenuItem
        v-for="child in (item.children as DesktopSubMenuItem[])"
        :key="child.id"
        :item="child"
        @navigate="handleNavigate"
        @scroll-to-section="(target) => emit('scroll-to-section', target)"
      />
    </ul>

    <ul v-if="isActualMegaMenu" class="mega-menu d-block" :style="{ display: isDropdownOpen ? 'block' : 'none' }">
      <li class="d-flex">
        <ul v-for="column in (item.children as DesktopMegaMenuStructure).columns" :key="column.id" class="d-block">
          <li v-if="column.menu_title" class="menu_title">
            <a :href="column.titleHref || 'javascript:void(0)'" @click.prevent="handleNavigate(column.titleHref || '#')">{{ column.menu_title }}</a>
          </li>
          <DesktopMainMenuItem
            v-for="childItem in column.items"
            :key="childItem.id"
            :item="childItem"
            @navigate="handleNavigate"
            @scroll-to-section="(target) => emit('scroll-to-section', target)"
          />
        </ul>
      </li>
      <li v-if="(item.children as DesktopMegaMenuStructure).bannerImages">
        <ul class="ec-main-banner w-100">
          <li v-for="banner in (item.children as DesktopMegaMenuStructure).bannerImages" :key="banner.id">
            <a class="p-0" :href="banner.href" @click.prevent="handleNavigate(banner.href)">
              <img class="img-responsive" :src="banner.src" :alt="banner.alt" />
            </a>
          </li>
        </ul>
      </li>
    </ul>

    <ul v-if="item.isScrollTo && Array.isArray(item.children)" class="sub-menu" :style="{ display: isDropdownOpen ? 'block' : 'none' }">
      <li v-if="(item.children[0] as DesktopSubMenuItem)?.menu_title" class="menu_title">{{ (item.children[0] as DesktopSubMenuItem).menu_title }}</li>
      <li v-for="child in (item.children as DesktopSubMenuItem[]).slice((item.children[0] as DesktopSubMenuItem)?.menu_title ? 1 : 0)" :key="child.id">
        <a :href="child.href" class="nav-scroll" :data-scroll="child.text.toLowerCase().replace(' ', '-') " @click.prevent="handleNavigate(child.href, $event, child.text.toLowerCase().replace(/\s+/g, '-'))">
          {{ child.text }}
        </a>
      </li>
    </ul>
  </li>
</template>

<style scoped>
/* Add basic styling for .open or rely on Bootstrap's JS/CSS if using data-bs-toggle */
.dropdown.open > .sub-menu,
.dropdown.open > .mega-menu {
  display: block !important; /* Ensure Vue-controlled visibility */
  opacity: 1;
  visibility: visible;
}
.sub-menu, .mega-menu {
  /* Default desktop menus often appear on hover or click.
     If click-controlled via Vue, this is fine.
     If CSS hover, these would be display:none initially and shown on li:hover > ul */
}
/* Ensure nested dropdown icons are handled if any */
.sub-menu .dropdown > a > .eci-angle-right {
  float: right; /* Example */
}
</style>