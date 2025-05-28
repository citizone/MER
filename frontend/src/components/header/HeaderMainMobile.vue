<script setup lang="ts">
import { ref } from 'vue';

const props = withDefaults(defineProps<{
  logoSrc?: string;
  darkLogoSrc?: string;
  homePageUrl?: string;
  isDarkMode?: boolean; // To dynamically switch logo, would come from a theme store
}>(), {
  logoSrc: '/assets/images/logo/logo.png', // Default path
  darkLogoSrc: '/assets/images/logo/dark-logo.png', // Default path
  homePageUrl: 'index.html', // Or '/' for SPA
  isDarkMode: false,
});

const emit = defineEmits(['search']);

const searchTerm = ref('');

const handleSearchSubmit = () => {
  if (searchTerm.value.trim()) {
    emit('search', searchTerm.value.trim());
    // searchTerm.value = ''; // Optionally clear after search
  }
};
</script>

<template>
  <div class="ec-header-bottom d-lg-none">
    <div class="container position-relative">
      <div class="row">
        <div class="col">
          <div class="header-logo">
            <a :href="homePageUrl">
              <img
                :src="logoSrc"
                alt="Site Logo"
                :style="{ display: isDarkMode ? 'none' : 'inline-block' }"
              />
              <img
                :src="darkLogoSrc"
                alt="Site Logo"
                class="dark-logo"
                :style="{ display: isDarkMode ? 'inline-block' : 'none' }"
              />
            </a>
          </div>
        </div>
        <div class="col">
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
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Scoped styles for HeaderMainMobile if any specific adjustments are needed.
   Mostly relies on global 'ekka' theme CSS and Bootstrap display classes. */

.header-logo img {
  /* Ensure only one logo shows at a time if CSS solution is preferred over dynamic style binding */
}
.header-logo img.dark-logo {
  /* display: none; */ /* Can be controlled by a global dark mode class on body/html instead of inline style */
}
/* Example for global dark mode styling if not using inline styles:
body.dark-mode .header-logo img.dark-logo { display: inline-block; }
body.dark-mode .header-logo img:not(.dark-logo) { display: none; }
*/
</style>