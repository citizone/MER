<script setup lang="ts">
const { items, setQty, total } = useCart();
const { submitOrder } = useMerApi();
useSeoMeta({ title: "Giỏ hàng — MER Team" });
const form = reactive({ name: "", phone: "", email: "", address: "",
  payment: "COD", note: "", website: "" });
const sending = ref(false);
const done = ref("");
const error = ref("");
async function checkout() {
  if (form.website) return;
  if (!form.name.trim() || form.phone.replace(/\D/g, "").length < 9 || !form.address.trim()) {
    error.value = "Nhập họ tên, số điện thoại hợp lệ và địa chỉ giao hàng.";
    return;
  }
  sending.value = true; error.value = "";
  const lines = items.value.map((i) => `${i.ten} x${i.soLuong} = ${formatVnd(i.gia * i.soLuong)}`);
  const res = await submitOrder({
    name: form.name.trim(), phone: form.phone.trim(),
    email: form.email.trim() || undefined,
    message: [`Đặt hàng MER Storefront`, ...lines,
      `Tổng: ${formatVnd(total.value)}`, `Thanh toán: ${form.payment}`,
      `Địa chỉ: ${form.address.trim()}`, form.note.trim()].filter(Boolean).join("\n"),
    payload: { items: items.value, totalVnd: total.value,
      paymentMethod: form.payment, address: form.address.trim() },
  });
  sending.value = false;
  if (res.ok) {
    done.value = res.id
      ? `Đã nhận đơn, mã tiếp nhận ${res.id}. MER Team sẽ liên hệ xác nhận qua Zalo/điện thoại.`
      : "Đã nhận đơn. MER Team sẽ liên hệ xác nhận qua Zalo/điện thoại.";
    items.value = [];
    if (import.meta.client) localStorage.removeItem("mer-gio-hang");
  } else error.value = res.message;
}
</script>

<template>
  <h1>Giỏ hàng</h1>
  <p v-if="done" class="mer-card">{{ done }}</p>
  <div v-else-if="items.length" class="mer-card">
    <div v-for="i in items" :key="i.ma" class="mer-row">
      <span>{{ i.ten }}</span>
      <span>
        <button type="button" @click="setQty(i.ma, i.soLuong - 1)">-</button>
        {{ i.soLuong }}
        <button type="button" @click="setQty(i.ma, i.soLuong + 1)">+</button>
      </span>
      <strong>{{ formatVnd(i.gia * i.soLuong) }}</strong>
    </div>
    <p class="mer-row"><span>Tổng tiền</span><strong>{{ formatVnd(total) }}</strong></p>
    <form class="mer-form" @submit.prevent="checkout">
      <input v-model="form.name" placeholder="Họ và tên" autocomplete="name">
      <input v-model="form.phone" placeholder="Số điện thoại" inputmode="tel" autocomplete="tel">
      <input v-model="form.email" placeholder="Email (không bắt buộc)" type="email" autocomplete="email">
      <input v-model="form.address" placeholder="Địa chỉ giao hàng" autocomplete="street-address">
      <select v-model="form.payment">
        <option>COD</option>
        <option>Chuyển khoản VietQR</option>
      </select>
      <input v-model="form.note" placeholder="Ghi chú">
      <input v-model="form.website" class="mer-honeypot" tabindex="-1" autocomplete="off">
      <p v-if="error" class="mer-error">{{ error }}</p>
      <button class="mer-btn" type="submit" :disabled="sending">
        {{ sending ? "Đang gửi đơn..." : "Đặt hàng" }}
      </button>
      <p class="mer-muted">Giá và tồn kho được MER Team đối chiếu từ hệ thống khi xác nhận đơn. Chọn VietQR sẽ nhận mã QR đúng số tiền khi xác nhận.</p>
    </form>
  </div>
  <div v-else class="mer-card"><p>Giỏ hàng đang trống.</p></div>
</template>
