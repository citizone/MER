<script setup lang="ts">
const route = useRoute();
const { fetchProduct } = useMerApi();
const { add } = useCart();
const slug = String(route.params.slug || "");
const { data: product } = await useAsyncData(`product-${slug}`,
  () => fetchProduct(slug), { default: () => null });
if (!product.value) {
  throw createError({ statusCode: 404, statusMessage: "Không tìm thấy sản phẩm" });
}
useSeoMeta({
  title: `${product.value.name} — MER Tech`,
  description: product.value.description || `${product.value.name} tại MER Tech. Liên hệ Zalo 093.878.8091.`,
  ogImage: product.value.coverUrl || undefined,
});
const added = ref(false);
function addToCart() {
  if (!product.value?.priceVnd) return;
  add({ ma: product.value.slug, ten: product.value.name,
    gia: product.value.priceVnd, anh: product.value.coverUrl });
  added.value = true;
}
</script>

<template>
  <div v-if="product" class="mer-detail">
    <img v-if="product.coverUrl" :src="product.coverUrl" :alt="product.name" class="mer-detail-cover">
    <div class="mer-card">
      <h1>{{ product.name }}</h1>
      <p v-if="product.sku" class="mer-muted">Mã: {{ product.sku }}</p>
      <p v-if="product.priceVnd" class="mer-price">{{ formatVnd(product.priceVnd) }}
        <s v-if="product.compareAtPriceVnd && product.compareAtPriceVnd > product.priceVnd" class="mer-muted">
          {{ formatVnd(product.compareAtPriceVnd) }}</s>
      </p>
      <p v-else class="mer-muted">Liên hệ báo giá qua Zalo 093.878.8091</p>
      <p v-if="product.description">{{ product.description }}</p>
      <button v-if="product.priceVnd" class="mer-btn" type="button" @click="addToCart">
        {{ added ? "Đã thêm vào giỏ" : "Thêm vào giỏ" }}
      </button>
      <NuxtLink class="mer-btn mer-btn-light" to="/gio-hang">Xem giỏ hàng</NuxtLink>
    </div>
  </div>
</template>
