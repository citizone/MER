<script setup lang="ts">
useMerSeo({ title: "MER Market — Ăn vặt và rao vặt", path: "/mer-market",
  description: "MER Market: đồ ăn, ăn vặt và rao vặt kiểu chợ online — tin đã duyệt trong admin MER, liên hệ trực tiếp người bán qua Zalo." });
const { fetchListings } = useMerApi();
const { data: listings } = await useAsyncData("mer-market-listings", fetchListings,
  { default: () => [] });
</script>

<template>
  <h1>MER Market</h1>
  <p class="mer-muted">Đồ ăn, ăn vặt và rao vặt kiểu chợ online — tin đã duyệt trong admin.</p>
  <div v-if="listings?.length" class="mer-grid">
    <article v-for="l in listings" :key="l.slug" class="mer-card">
      <img v-if="l.coverUrl" :src="l.coverUrl" :alt="l.title" class="mer-cover" loading="lazy">
      <h2><NuxtLink :to="'/mer-market/' + l.slug">{{ l.title }}</NuxtLink></h2>
      <p v-if="l.priceVnd" class="mer-price">{{ formatVnd(l.priceVnd) }}</p>
      <p v-else class="mer-muted">Liên hệ</p>
    </article>
  </div>
  <div v-else class="mer-card">
    <p>Chưa có món/tin thật đang bán. Gửi món hoặc tin đăng qua Zalo 093.878.8091, MER Team đăng và duyệt trong admin.</p>
  </div>
</template>
