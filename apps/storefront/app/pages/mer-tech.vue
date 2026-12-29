<script setup lang="ts">
useSeoMeta({ title: "MER Tech — Linh kiện, laptop, PC, điện thoại" });
const { fetchProducts } = useMerApi();
const { add } = useCart();
const { data: products } = await useAsyncData("mer-tech-products", fetchProducts,
  { default: () => [] });
const added = ref("");
function addToCart(p: any) {
  if (!p.priceVnd) return;
  add({ ma: p.slug, ten: p.name, gia: p.priceVnd, anh: p.coverUrl });
  added.value = p.slug;
}
</script>

<template>
  <h1>MER Tech</h1>
  <p class="mer-muted">Linh kiện, máy tính, laptop, PC, điện thoại, máy tính bảng — dữ liệu thật từ catalog MER.</p>
  <div v-if="products?.length" class="mer-grid">
    <article v-for="p in products" :key="p.slug" class="mer-card">
      <img v-if="p.coverUrl" :src="p.coverUrl" :alt="p.name" class="mer-cover" loading="lazy">
      <h2><NuxtLink :to="'/mer-tech/' + p.slug">{{ p.name }}</NuxtLink></h2>
      <p v-if="p.priceVnd" class="mer-price">{{ formatVnd(p.priceVnd) }}
        <s v-if="p.compareAtPriceVnd && p.compareAtPriceVnd > p.priceVnd" class="mer-muted">
          {{ formatVnd(p.compareAtPriceVnd) }}</s>
      </p>
      <p v-else class="mer-muted">Liên hệ báo giá</p>
      <button v-if="p.priceVnd" class="mer-btn" type="button" @click="addToCart(p)">
        {{ added === p.slug ? "Đã thêm vào giỏ" : "Thêm vào giỏ" }}
      </button>
    </article>
  </div>
  <div v-else class="mer-card">
    <p>Chưa có sản phẩm thật đang bán. Nhắn Zalo 093.878.8091 để được tư vấn cấu hình và báo giá.</p>
  </div>
</template>
