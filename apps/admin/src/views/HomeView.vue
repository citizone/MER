<script setup lang="ts">
import { ref } from 'vue'

const title = ref('MER Admin')
</script>

<template>
  <main class="container">
    <h1>{{ title }}</h1>
    <p>Vue.js + TypeScript</p>
  </main>
</template>

<style scoped>
.container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 2rem;
}

h1 {
  font-size: 3rem;
  font-weight: bold;
  margin-bottom: 1rem;
}

p {
  font-size: 1.25rem;
}
</style>
