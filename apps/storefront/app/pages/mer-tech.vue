<script setup lang="ts">
useMerSeo({ title: "MER Tech — Linh kiện, laptop, PC, điện thoại", path: "/mer-tech",
  description: "MER Tech: linh kiện, máy tính, laptop, PC, điện thoại, máy tính bảng — hàng thật, giá thật từ catalog MER, đặt hàng và tra cứu đơn trực tuyến." });
const { fetchProducts } = useMerApi();
const { add } = useCart();
const { data: products } = await useAsyncData("mer-tech-products", fetchProducts,
  { default: () => [] });
const added = ref("");
const query = ref("");
const category = ref("");
const categories = computed(() => [...new Set(
  (products.value || []).map((p: any) => p.categorySlug).filter(Boolean))]);
const filtered = computed(() => (products.value || []).filter((p: any) =>
  (!category.value || p.categorySlug === category.value) &&
  matchesSearch(query.value, p.name, p.sku, p.categorySlug)));
function addToCart(p: any) {
  if (!p.priceVnd) return;
  add({ ma: p.slug, ten: p.name, gia: p.priceVnd, anh: p.coverUrl });
  added.value = p.slug;
}
</script>

<template>
  <h1>MER Tech</h1>
  <p class="mer-muted">Linh kiện, máy tính, laptop, PC, điện thoại, máy tính bảng — dữ liệu thật từ catalog MER.</p>
  <form class="mer-search" style="margin-bottom:18px" @submit.prevent>
    <input v-model="query" placeholder="Tìm laptop, CPU, iPhone... (không cần gõ dấu)" autocomplete="off">
    <select v-model="category" class="mer-select">
      <option value="">Tất cả danh mục</option>
      <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
    </select>
  </form>
  <div v-if="filtered.length" class="mer-grid">
    <article v-for="p in filtered" :key="p.slug" class="mer-card">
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
    <p v-if="products?.length">Không tìm thấy sản phẩm khớp từ khóa/danh mục.</p>
    <p v-else>Chưa có sản phẩm thật đang bán. Nhắn Zalo 093.878.8091 để được tư vấn cấu hình và báo giá.</p>
  </div>
</template>
