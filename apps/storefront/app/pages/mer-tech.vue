<script setup lang="ts">
useSeoMeta({ title: "MER Tech — Linh kiện, laptop, PC, điện thoại" });
// San pham doc tu API catalog; chua co hang that thi hien trang thai trong that.
const config = useRuntimeConfig();
const { data: products } = await useFetch<any[]>(
  `${config.public.apiBase}/public/products`,
  { query: { area: "mer-tech" }, default: () => [], timeout: 4000 },
).catch(() => ({ data: ref([]) }));
</script>

<template>
  <h1>MER Tech</h1>
  <p class="mer-muted">Linh kiện, máy tính, laptop, PC, điện thoại, máy tính bảng.</p>
  <div v-if="products?.length" class="mer-grid">
    <article v-for="p in products" :key="p.id || p.code" class="mer-card">
      <h2>{{ p.name }}</h2>
      <p class="mer-price">{{ formatVnd(p.price || 0) }}</p>
    </article>
  </div>
  <div v-else class="mer-card">
    <p>Chưa có sản phẩm thật đang bán. Nhắn Zalo 093.878.8091 để được tư vấn cấu hình và báo giá.</p>
  </div>
</template>
