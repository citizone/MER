<script setup lang="ts">
// Server cart + checkout (MER Tech public commerce API): the client
// sends slug + quantity + shopper details only. Prices, shipping,
// tax and discounts are computed by the server and shown back before
// the order is placed; place-order carries a persisted idempotency
// key so a retry after a lost response never creates a second order.
const { items, setQty, total } = useCart();
const api = useMerApi();
useMerSeo({ title: "Giỏ hàng — MER Team", path: "/gio-hang", noIndex: true,
  description: "Giỏ hàng MER Tech: giá, vận chuyển và khuyến mãi do hệ thống tính trước khi đặt hàng." });
const form = reactive({ name: "", phone: "", email: "", province: "",
  district: "", ward: "", detail: "", payment: "cod", coupon: "",
  note: "", website: "" });
const sending = ref(false);
const done = ref("");
const error = ref("");
const serverTotals = ref<null | { subtotalVnd: number; discountVnd: number;
  shippingFeeVnd: number; taxVnd: number; grandTotalVnd: number }>(null);

function fieldMessage(res: { message: string; fields?: any[] }): string {
  const first = res.fields?.[0];
  return first?.message ? `${res.message} (${first.field})` : res.message;
}

async function checkout() {
  if (form.website) return;
  if (form.name.trim().length < 2
    || form.phone.replace(/\D/g, "").length < 9
    || !form.province.trim() || !form.district.trim()
    || !form.ward.trim() || !form.detail.trim()) {
    error.value = "Nhập họ tên, số điện thoại hợp lệ và đầy đủ tỉnh/thành, quận/huyện, phường/xã, địa chỉ chi tiết.";
    return;
  }
  sending.value = true; error.value = ""; serverTotals.value = null;
  try {
    const cart = await api.createServerCart(items.value.map((i) => ({
      slug: i.ma, quantity: i.soLuong })));
    if (!cart.ok) { error.value = fieldMessage(cart); return; }
    const cartId = String(cart.data?.id || "");
    const cartToken = String(cart.data?.accessToken || "");
    if (!cartId || !cartToken) {
      error.value = "Hệ thống chưa tạo được giỏ hàng, vui lòng thử lại.";
      return;
    }
    if (form.coupon.trim()) {
      const coupon = await api.applyCoupon(cartId, cartToken,
        form.coupon.trim().toUpperCase());
      if (!coupon.ok) { error.value = fieldMessage(coupon); return; }
    }
    const session = await api.createCheckout(cartId, cartToken, {
      customer: { name: form.name.trim(), phone: form.phone.trim(),
        ...(form.email.trim() ? { email: form.email.trim() } : {}) },
      address: { province: form.province.trim(),
        district: form.district.trim(), ward: form.ward.trim(),
        detail: form.detail.trim() },
      paymentMethod: form.payment,
      ...(form.note.trim() ? { customerNote: form.note.trim() } : {}),
    });
    if (!session.ok) { error.value = fieldMessage(session); return; }
    const sessionId = String(session.data?.id || "");
    const sessionToken = String(session.data?.accessToken || "");
    const totals = session.data?.totals;
    if (totals) serverTotals.value = totals;
    if (!sessionId || !sessionToken) {
      error.value = "Hệ thống chưa tạo được phiên thanh toán, vui lòng thử lại.";
      return;
    }
    // One idempotency key per checkout session, kept across retries.
    const keyName = `mer-checkout-key-${sessionId}`;
    let idempotencyKey = localStorage.getItem(keyName) || "";
    if (!idempotencyKey) {
      idempotencyKey = `sf-${crypto.randomUUID()}`;
      localStorage.setItem(keyName, idempotencyKey);
    }
    const placed = await api.placeOrder(sessionId, sessionToken,
      idempotencyKey);
    if (!placed.ok) { error.value = fieldMessage(placed); return; }
    const order = placed.data?.order;
    const grand = Number(order?.totals?.grandTotalVnd) || 0;
    done.value = order?.code
      ? `Đã đặt hàng thành công, mã đơn ${order.code}`
        + (grand ? ` — tổng ${formatVnd(grand)}` : "")
        + (form.payment === "cod"
          ? ". Thanh toán khi nhận hàng (COD)."
          : ". MER Team sẽ gửi mã VietQR đúng số tiền để bạn thanh toán.")
        + " Tra cứu đơn bằng mã đơn + số điện thoại tại trang Tra cứu."
      : "Đã đặt hàng thành công. MER Team sẽ liên hệ xác nhận qua Zalo/điện thoại.";
    localStorage.removeItem(keyName);
    items.value = [];
    localStorage.removeItem("mer-gio-hang");
  } finally {
    sending.value = false;
  }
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
    <p class="mer-row"><span>Tạm tính</span><strong>{{ formatVnd(total) }}</strong></p>
    <template v-if="serverTotals">
      <p class="mer-row"><span>Giảm giá</span><span>-{{ formatVnd(serverTotals.discountVnd) }}</span></p>
      <p class="mer-row"><span>Phí vận chuyển</span><span>{{ formatVnd(serverTotals.shippingFeeVnd) }}</span></p>
      <p v-if="serverTotals.taxVnd" class="mer-row"><span>Thuế</span><span>{{ formatVnd(serverTotals.taxVnd) }}</span></p>
      <p class="mer-row"><span>Tổng hệ thống tính</span><strong>{{ formatVnd(serverTotals.grandTotalVnd) }}</strong></p>
    </template>
    <form class="mer-form" @submit.prevent="checkout">
      <input v-model="form.name" placeholder="Họ và tên" autocomplete="name">
      <input v-model="form.phone" placeholder="Số điện thoại" inputmode="tel" autocomplete="tel">
      <input v-model="form.email" placeholder="Email (không bắt buộc)" type="email" autocomplete="email">
      <input v-model="form.province" placeholder="Tỉnh/Thành phố" autocomplete="address-level1">
      <input v-model="form.district" placeholder="Quận/Huyện" autocomplete="address-level2">
      <input v-model="form.ward" placeholder="Phường/Xã" autocomplete="address-level3">
      <input v-model="form.detail" placeholder="Số nhà, tên đường" autocomplete="street-address">
      <select v-model="form.payment" aria-label="Phương thức thanh toán">
        <option value="cod">COD — thanh toán khi nhận hàng</option>
        <option value="bank-qr">Chuyển khoản VietQR</option>
        <option value="bank-transfer">Chuyển khoản ngân hàng</option>
      </select>
      <input v-model="form.coupon" placeholder="Mã giảm giá (nếu có)">
      <input v-model="form.note" placeholder="Ghi chú">
      <input v-model="form.website" class="mer-honeypot" tabindex="-1" autocomplete="off">
      <p v-if="error" class="mer-error">{{ error }}</p>
      <button class="mer-btn" type="submit" :disabled="sending">
        {{ sending ? "Đang đặt hàng..." : "Đặt hàng" }}
      </button>
      <p class="mer-muted">Giá, phí vận chuyển, thuế và giảm giá do hệ thống MER tính lại khi đặt hàng — số tiền cuối cùng hiển thị theo mã đơn. Chọn VietQR sẽ nhận mã QR đúng số tiền khi xác nhận.</p>
    </form>
  </div>
  <div v-else class="mer-card"><p>Giỏ hàng đang trống.</p></div>
</template>
