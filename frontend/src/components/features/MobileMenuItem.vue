<script setup lang="ts">
import { ref, computed } from 'vue';

// Define the structure for a menu item
export interface MenuItem {
  id: string | number;
  text: string;
  href: string;
  isDropdown?: boolean; // Indicates if it has children and should act as a toggle
  isImageLink?: boolean;
  imageUrl?: string;
  children?: MenuItem[];
  imgResponsiveClass?: string; // For the image if it's a link
  anchorClass?: string;      // For the anchor tag if it's an image
}

const props = defineProps<{
  item: MenuItem;
}>();

const emit = defineEmits(['navigate']);

const isSubmenuOpen = ref(false);

const hasChildren = computed(() => props.item.children && props.item.children.length > 0);

function toggleSubmenu() {
  if (hasChildren.value) {
    isSubmenuOpen.value = !isSubmenuOpen.value;
  }
}

function handleNavigate(event: MouseEvent, item: MenuItem) {
  if (item.isDropdown || (item.children && item.children.length > 0)) {
    event.preventDefault(); // Prevent navigation for dropdown toggles
    toggleSubmenu();
  } else {
    // For actual links, emit navigate event to parent to handle closing menu etc.
    emit('navigate', item.href);
    // If not using a router or parent handling, direct navigation:
    // if (item.href !== 'javascript:void(0)') {
    //   window.location.href = item.href;
    // }
  }
}
</script>

<template>
  <li>
    <a
      :href="item.href"
      @click="handleNavigate($event, item)"
      :class="[
        item.anchorClass,
        { 'has-children': hasChildren && !item.isImageLink }
      ]"
    >
      <img v-if="item.isImageLink && item.imageUrl" :src="item.imageUrl" :alt="item.text" :class="item.imgResponsiveClass" />
      <template v-else>{{ item.text }}</template>
      <span v-if="hasChildren && !item.isImageLink" class="menu-toggle-icon">
        {{ isSubmenuOpen ? '-' : '+' }}
      </span>
    </a>
    <ul v-if="hasChildren" class="sub-menu" :style="{ display: isSubmenuOpen ? 'block' : 'none' }">
      <MobileMenuItem
        v-for="child in item.children"
        :key="child.id"
        :item="child"
        @navigate="(href) => emit('navigate', href)"
      />
    </ul>
  </li>
</template>

<style scoped>
/* Basic styling for submenu toggle and indication */
a.has-children {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.menu-toggle-icon {
  font-size: 1.2em;
  padding-left: 10px;
}
.sub-menu {
  padding-left: 15px; /* Indent submenus */
  list-style: none;
  /* display: none; initially hidden, controlled by Vue state */
}
/* Ensure image links don't get dropdown styling if they are leaf nodes */
a:not(.has-children) .menu-toggle-icon {
  display: none;
}
</style>