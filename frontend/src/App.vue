<script setup lang="ts">
import { ref, onMounted } from 'vue';
import LoadingSpinner from './components/ui/LoadingSpinner.vue';
import TheHeader from './components/header/TheHeader.vue';
const isLoading = ref(true);

onMounted(() => {
  setTimeout(() => {
    isLoading.value = false;
  }, 500);
});

</script>

<template>
  <LoadingSpinner v-if="isLoading" />

  <TheHeader v-show="!isLoading"/>


</template>

<style>

</style>