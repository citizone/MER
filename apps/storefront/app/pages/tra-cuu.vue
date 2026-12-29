<script setup lang="ts">
useSeoMeta({ title: "Tra cứu đơn — MER Team" });
const code = ref("");
const route = useRoute();
if (route.query.q) code.value = String(route.query.q);
</script>

<template>
  <h1>Tra cứu đơn hang</h1>
  <p class="mer-muted">Nhập mã đơn, mã khách hàng, số điện thoại hoặc email. Thông tin cá nhân được che một phần.</p>
  <form class="mer-search" @submit.prevent>
    <input v-model="code" placeholder="Ví dụ DH-20261229-ABC123" autocomplete="off">
    <button class="mer-btn" type="submit">Tra cứu</button>
  </form>
  <p v-if="code" class="mer-muted">Mã tra cứu: {{ code }} — kết nối API tra cứu ở bước tiếp theo.</p>
</template>
