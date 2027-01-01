<script setup lang="ts">
// Personal order lookup: noindex (robots.txt deliberately does
// not block it, so Google can read this noindex).
useMerSeo({ title: "Tra cứu đơn — MER Team", path: "/tra-cuu", noIndex: true,
  description: "Tra cứu trạng thái đơn hàng MER bằng mã đơn và số điện thoại đặt hàng." });
const { trackOrder } = useMerApi();
const route = useRoute();
const code = ref(String(route.query.q || ""));
const phone = ref("");
const loading = ref(false);
const result = ref<any>(null);
const error = ref("");
async function search() {
  if (!code.value.trim() || !phone.value.trim()) {
    error.value = "Nhập mã đơn và số điện thoại đặt hàng.";
    return;
  }
  loading.value = true; error.value = ""; result.value = null;
  const res = await trackOrder(code.value, phone.value);
  loading.value = false;
  if (res.ok) result.value = res.order;
  else error.value = res.message;
}
</script>

<template>
  <h1>Tra cứu đơn hàng</h1>
  <p class="mer-muted">Nhập mã đơn và số điện thoại đặt hàng để xem trạng thái, thanh toán và vận chuyển.</p>
  <form class="mer-search" @submit.prevent="search">
    <input v-model="code" placeholder="Mã đơn, ví dụ DH-20261229-ABC123" autocomplete="off">
    <input v-model="phone" placeholder="Số điện thoại" inputmode="tel" autocomplete="tel">
    <button class="mer-btn" type="submit" :disabled="loading">
      {{ loading ? "Đang tra cứu..." : "Tra cứu" }}
    </button>
  </form>
  <p v-if="error" class="mer-error">{{ error }}</p>
  <div v-if="result" class="mer-card" style="margin-top:18px">
    <h2>Đơn {{ result.code }}</h2>
    <p>Trạng thái: <strong>{{ result.status }}</strong>
      <span v-if="result.paymentStatus"> · Thanh toán: {{ result.paymentStatus }}</span>
      <span v-if="result.trackingCode"> · Vận đơn: {{ result.trackingCode }}</span>
    </p>
    <div v-for="(item, i) in result.items || []" :key="i" class="mer-row">
      <span>{{ item.name }} x{{ item.quantity }}</span>
      <strong>{{ formatVnd(item.lineTotalVnd || 0) }}</strong>
    </div>
    <p v-if="result.totals?.grandTotalVnd" class="mer-row">
      <span>Tổng thanh toán</span><strong>{{ formatVnd(result.totals.grandTotalVnd) }}</strong>
    </p>
  </div>
</template>
