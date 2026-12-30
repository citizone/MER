<script setup lang="ts">
const route = useRoute();
const { fetchListing } = useMerApi();
const slug = String(route.params.slug || "");
const { data: listing } = await useAsyncData(`listing-${slug}`,
  () => fetchListing(slug), { default: () => null });
if (!listing.value) {
  throw createError({ statusCode: 404, statusMessage: "Không tìm thấy tin" });
}
useSeoMeta({
  title: `${listing.value.title} — MER Market`,
  description: listing.value.description || `${listing.value.title} tại MER Market.`,
  ogImage: listing.value.coverUrl || undefined,
});
</script>

<template>
  <div v-if="listing" class="mer-detail">
    <img v-if="listing.coverUrl" :src="listing.coverUrl" :alt="listing.title" class="mer-detail-cover">
    <div class="mer-card">
      <h1>{{ listing.title }}</h1>
      <p v-if="listing.priceVnd" class="mer-price">{{ formatVnd(listing.priceVnd) }}</p>
      <p v-else class="mer-muted">Liên hệ</p>
      <p v-if="listing.description">{{ listing.description }}</p>
      <a class="mer-btn" href="https://zalo.me/0938788091" target="_blank" rel="noopener">
        Nhắn Zalo 093.878.8091
      </a>
    </div>
  </div>
</template>
