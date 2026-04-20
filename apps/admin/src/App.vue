<script setup>
  import { Toaster } from "vue-sonner";
  import "vue-sonner/style.css";
</script>

<template>
  <router-view />
  <Toaster position="top-right" rich-colors />
</template>
