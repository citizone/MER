<script setup lang="ts">
const route = useRoute();
const api = useMerApi();
const { add } = useCart();
const slug = String(route.params.slug || "");
const { data: product } = await useAsyncData(`product-${slug}`,
  () => api.fetchProduct(slug), { default: () => null });
if (!product.value) {
  throw createError({ statusCode: 404, statusMessage: "Không tìm thấy sản phẩm" });
}
const { data: reviews } = await useAsyncData(`reviews-${slug}`,
  () => api.fetchReviews(slug),
  { default: () => ({ total: 0, averageRating: null, items: [] }) });
useMerSeo({
  title: `${product.value.name} — MER Tech`,
  description: product.value.description || `${product.value.name} tại MER Tech. Liên hệ Zalo 093.878.8091.`,
  path: `/mer-tech/${product.value.slug}`,
  image: product.value.coverUrl || undefined,
  // Product schema only with a real published price; rating only
  // from real approved reviews. Nothing is invented for rich results.
  jsonLd: product.value.priceVnd ? {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.value.name,
    ...(product.value.description
      ? { description: product.value.description } : {}),
    ...(product.value.sku ? { sku: product.value.sku } : {}),
    ...(product.value.coverUrl ? { image: product.value.coverUrl } : {}),
    ...(reviews.value?.total > 0 && reviews.value.averageRating
      ? { aggregateRating: { "@type": "AggregateRating",
          ratingValue: reviews.value.averageRating,
          reviewCount: reviews.value.total } }
      : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "VND",
      price: product.value.priceVnd,
      ...(product.value.stockStatus === "in-stock"
        ? { availability: "https://schema.org/InStock" }
        : product.value.stockStatus === "out-of-stock"
          ? { availability: "https://schema.org/OutOfStock" } : {}),
      seller: { "@type": "Organization", name: "MER Team" },
    },
  } : null,
});
const added = ref(false);
function addToCart() {
  if (!product.value?.priceVnd) return;
  add({ ma: product.value.slug, ten: product.value.name,
    gia: product.value.priceVnd, anh: product.value.coverUrl });
  added.value = true;
}
const wishlisted = ref(false);
const wishlistError = ref("");
async function addToWishlist() {
  wishlistError.value = "";
  const res = await api.addWishlist(slug);
  if (res.ok) wishlisted.value = true;
  else wishlistError.value = res.message;
}
const reviewForm = reactive({ authorName: "", rating: 5, content: "",
  orderCode: "", phone: "", website: "" });
const reviewSending = ref(false);
const reviewDone = ref("");
const reviewError = ref("");
async function submitReview() {
  if (reviewForm.website) return;
  if (reviewForm.authorName.trim().length < 2
    || !reviewForm.content.trim()) {
    reviewError.value = "Nhập tên và nội dung đánh giá.";
    return;
  }
  if (Boolean(reviewForm.orderCode.trim())
    !== Boolean(reviewForm.phone.trim())) {
    reviewError.value = "Nhập cả mã đơn và số điện thoại để xác thực đã mua, hoặc để trống cả hai.";
    return;
  }
  reviewSending.value = true; reviewError.value = "";
  const res = await api.submitReview(slug, {
    authorName: reviewForm.authorName.trim(),
    rating: Number(reviewForm.rating),
    content: reviewForm.content.trim(),
    idempotencyKey: `sf-review-${crypto.randomUUID()}`,
    ...(reviewForm.orderCode.trim()
      ? { orderCode: reviewForm.orderCode.trim(),
          phone: reviewForm.phone.trim() } : {}),
  });
  reviewSending.value = false;
  if (res.ok) {
    reviewDone.value = res.data?.verifiedPurchase
      ? "Cảm ơn bạn! Đánh giá đã mua hàng sẽ hiển thị sau khi MER Team duyệt."
      : "Cảm ơn bạn! Đánh giá sẽ hiển thị sau khi MER Team duyệt.";
    reviewForm.content = "";
  } else reviewError.value = res.message;
}
</script>

<template>
  <div v-if="product" class="mer-detail">
    <img v-if="product.coverUrl" :src="product.coverUrl" :alt="product.name" class="mer-detail-cover" width="1200" height="900" fetchpriority="high" decoding="async">
    <div class="mer-card">
      <h1>{{ product.name }}</h1>
      <p v-if="product.sku" class="mer-muted">Mã: {{ product.sku }}</p>
      <p v-if="reviews?.averageRating" class="mer-muted">
        Đánh giá {{ reviews.averageRating }}/5 từ {{ reviews.total }} khách hàng
      </p>
      <p v-if="product.priceVnd" class="mer-price">{{ formatVnd(product.priceVnd) }}
        <s v-if="product.compareAtPriceVnd && product.compareAtPriceVnd > product.priceVnd" class="mer-muted">
          {{ formatVnd(product.compareAtPriceVnd) }}</s>
      </p>
      <p v-else class="mer-muted">Liên hệ báo giá qua Zalo 093.878.8091</p>
      <p v-if="product.description">{{ product.description }}</p>
      <button v-if="product.priceVnd" class="mer-btn" type="button" @click="addToCart">
        {{ added ? "Đã thêm vào giỏ" : "Thêm vào giỏ" }}
      </button>
      <button class="mer-btn mer-btn-light" type="button" @click="addToWishlist">
        {{ wishlisted ? "Đã lưu yêu thích" : "Lưu yêu thích" }}
      </button>
      <NuxtLink class="mer-btn mer-btn-light" to="/gio-hang">Xem giỏ hàng</NuxtLink>
      <p v-if="wishlistError" class="mer-error">{{ wishlistError }}</p>
    </div>
    <section class="mer-card">
      <h2>Đánh giá sản phẩm</h2>
      <div v-for="review in reviews?.items || []" :key="review.id" class="mer-row">
        <span>
          <strong>{{ review.authorName }}</strong>
          <span v-if="review.verifiedPurchase" class="mer-muted"> · Đã mua hàng</span>
          <br>{{ review.content }}
        </span>
        <strong>{{ review.rating }}/5</strong>
      </div>
      <p v-if="!reviews?.items?.length" class="mer-muted">
        Chưa có đánh giá đã duyệt cho sản phẩm này.
      </p>
      <p v-if="reviewDone" class="mer-card">{{ reviewDone }}</p>
      <form v-else class="mer-form" @submit.prevent="submitReview">
        <input v-model="reviewForm.authorName" placeholder="Tên của bạn" autocomplete="name">
        <select v-model.number="reviewForm.rating" aria-label="Số sao đánh giá">
          <option :value="5">5 sao — Rất tốt</option>
          <option :value="4">4 sao — Tốt</option>
          <option :value="3">3 sao — Bình thường</option>
          <option :value="2">2 sao — Chưa tốt</option>
          <option :value="1">1 sao — Kém</option>
        </select>
        <input v-model="reviewForm.content" placeholder="Nội dung đánh giá">
        <input v-model="reviewForm.orderCode" placeholder="Mã đơn (nếu đã mua, để xác thực)">
        <input v-model="reviewForm.phone" placeholder="Số điện thoại đặt hàng" inputmode="tel">
        <input v-model="reviewForm.website" class="mer-honeypot" tabindex="-1" autocomplete="off">
        <p v-if="reviewError" class="mer-error">{{ reviewError }}</p>
        <button class="mer-btn" type="submit" :disabled="reviewSending">
          {{ reviewSending ? "Đang gửi..." : "Gửi đánh giá" }}
        </button>
      </form>
    </section>
  </div>
</template>
