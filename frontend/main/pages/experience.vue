<template>
  <div class="container">
    <header class="page-intro">
      <span class="eyebrow">Trải nghiệm sản phẩm</span>
      <h1>Tiền về chưa?<br />Mỗi trạng thái, một bước rõ ràng.</h1>
      <p>
        Thử luồng đối soát thanh toán: tạo yêu cầu, nhận tiền, xử lý thiếu/thừa
        và kết quả chưa rõ.
      </p>
    </header>
    <div class="notice">
      <strong>Bản mẫu FR-60 · dữ liệu giả lập.</strong> Không tạo mã thanh toán
      thật, không kết nối ngân hàng và không ghi sổ. Nút bên dưới chỉ mô phỏng
      sự kiện để đánh giá trải nghiệm.
    </div>
    <div class="demo-layout">
      <section class="panel payment-panel" aria-labelledby="payment-heading">
        <div class="demo-heading">
          <span class="eyebrow">Đơn DEMO-001</span
          ><button class="text-button" @click="reset">Bắt đầu lại ↻</button>
        </div>
        <h2 id="payment-heading">Thanh toán chuyển khoản</h2>
        <p class="demo-amount">{{ money(state.expected) }}</p>
        <div class="sample-code" aria-hidden="true">
          <span>MẪU</span>
          <div class="sample-grid">
            <i
              v-for="i in 49"
              :key="i"
              :class="{ dark: (i * 7 + (i % 3)) % 5 < 3 }"
            />
          </div>
        </div>
        <p class="field-help">Hình minh họa · không quét để chuyển tiền</p>
        <div class="payment-status" role="status" aria-live="polite">
          <span
            class="state-pill"
            :class="{
              warning: ['waiting', 'unknown', 'expired'].includes(state.status),
              error: state.status === 'exception',
            }"
            >{{ labels[state.status] }}</span
          >
          <p v-if="state.reason">{{ state.reason }}</p>
        </div>
        <dl class="payment-summary">
          <div>
            <dt>Tiền ngân hàng báo về</dt>
            <dd>{{ money(state.received) }}</dd>
          </div>
          <div>
            <dt>Đã ghi nhận vào đơn (mẫu)</dt>
            <dd>{{ money(state.posted) }}</dd>
          </div>
          <div>
            <dt>Giao dịch duy nhất</dt>
            <dd>{{ state.events.length }}</dd>
          </div>
        </dl>
        <button
          v-if="state.status === 'idle'"
          class="btn btn-primary full-width"
          @click="state = requestPayment(state)"
        >
          Tạo yêu cầu minh họa →
        </button>
        <button
          v-else-if="state.status === 'unknown'"
          class="btn btn-primary full-width"
          @click="receive(500000)"
        >
          Tra cứu giao dịch cũ
        </button>
        <p v-else-if="state.status === 'paid'" class="success-state">
          Đã khớp. Không cần thu lại.
        </p>
        <button
          v-else-if="state.status === 'exception' || state.status === 'expired'"
          class="btn btn-outline full-width"
          @click="showCase = true"
        >
          Mở hàng chờ ngoại lệ →
        </button>
        <p v-else class="field-help">
          Chọn một tình huống ở bên cạnh để tiếp tục.
        </p>
      </section>
      <div class="demo-right">
        <section class="panel">
          <span class="eyebrow">Thử một tình huống</span>
          <h2>Sự kiện từ phía ngân hàng</h2>
          <p class="demo-help">
            Tạo yêu cầu trước, sau đó thử từng nhánh. Số tiền nhận lấy từ sự
            kiện giả lập, không sửa bằng tay.
          </p>
          <div class="scenario-grid">
            <button
              class="btn btn-outline"
              :disabled="!canReceive"
              @click="receive(500000)"
            >
              Nhận đủ 500.000 ₫
            </button>
            <button
              class="btn btn-outline"
              :disabled="!canReceive"
              @click="receive(300000)"
            >
              Nhận thiếu 300.000 ₫
            </button>
            <button
              class="btn btn-outline"
              :disabled="!canReceive"
              @click="receive(600000)"
            >
              Nhận thừa 600.000 ₫
            </button>
            <button
              class="btn btn-outline"
              :disabled="state.status !== 'waiting'"
              @click="state = markUnknown(state)"
            >
              Chưa rõ kết quả
            </button>
            <button
              class="btn btn-outline"
              :disabled="state.status !== 'waiting'"
              @click="state = expirePayment(state)"
            >
              Yêu cầu hết hạn
            </button>
            <button
              class="btn btn-outline"
              :disabled="state.status !== 'waiting'"
              @click="state = cancelOrder(state)"
            >
              Đơn bị hủy
            </button>
            <button
              class="btn btn-outline"
              :disabled="state.events.length === 0"
              @click="repeatEvent"
            >
              Gửi lại webhook cũ
            </button>
          </div>
        </section>
        <section
          v-if="showCase"
          class="panel exception-case"
          aria-labelledby="case-heading"
        >
          <span class="eyebrow">Hàng chờ ngoại lệ · minh họa</span>
          <h2 id="case-heading">Cần đối soát DEMO-001</h2>
          <p>{{ state.reason }}</p>
          <dl class="payment-summary">
            <div>
              <dt>Cần thu</dt>
              <dd>{{ money(state.expected) }}</dd>
            </div>
            <div>
              <dt>Ngân hàng đã báo</dt>
              <dd>{{ money(state.received) }}</dd>
            </div>
            <div>
              <dt>Chênh lệch</dt>
              <dd>{{ money(state.received - state.expected) }}</dd>
            </div>
          </dl>
          <p class="field-help">
            Bước tiếp theo: kiểm tra giao dịch nguồn và người có quyền xử lý.
            Bản mẫu không tự thu thêm, hoàn tiền hoặc đóng đơn.
          </p>
        </section>
        <section class="panel">
          <span class="eyebrow">Truy vết từng bước</span>
          <h2>Nhật ký minh họa</h2>
          <ol v-if="state.log.length" class="demo-log">
            <li v-for="(entry, i) in state.log" :key="i">{{ entry }}</li>
          </ol>
          <p v-else class="demo-help">
            Chưa có sự kiện. Bắt đầu bằng việc tạo yêu cầu.
          </p>
        </section>
      </div>
    </div>
    <div class="cta-panel">
      <div>
        <h2>Chọn trải nghiệm tiếp theo.</h2>
        <p>Cùng xác định luồng công việc cần ưu tiên cho cửa hàng của bạn.</p>
      </div>
      <NuxtLink to="/contact?solution=Đối%20soát%20thanh%20toán" class="btn"
        >Trao đổi nhu cầu →</NuxtLink
      >
    </div>
  </div>
</template>
<script setup lang="ts">
import {
  initialPayment,
  requestPayment,
  markUnknown,
  expirePayment,
  cancelOrder,
  receiveBankEvent,
  type PaymentStatus,
} from '~/utils/payment-demo'
const state = ref(initialPayment())
const showCase = ref(false)
let eventId = 0
const labels: Record<PaymentStatus, string> = {
  idle: 'Chưa tạo yêu cầu',
  waiting: 'Chờ thanh toán',
  unknown: 'Đang xác minh',
  paid: 'Đã khớp',
  expired: 'Hết hạn',
  exception: 'Cần đối soát',
}
const money = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    amount,
  )
const canReceive = computed(() => state.value.status !== 'idle')
function receive(amount: number) {
  state.value = receiveBankEvent(state.value, {
    id: 'DEMO-TXN-' + ++eventId,
    amount,
  })
}
function repeatEvent() {
  const event = state.value.events[0]
  if (event) state.value = receiveBankEvent(state.value, event)
}
function reset() {
  state.value = initialPayment()
  showCase.value = false
  eventId = 0
}
useSeoMeta({
  robots: 'noindex, follow',
  title: 'Trải nghiệm đối soát thanh toán | MER-CMS',
  description:
    'Thử bản mẫu MER-CMS với dữ liệu minh họa: nhận đủ, thiếu, thừa tiền và xử lý thanh toán chưa rõ kết quả.',
})
</script>
<style scoped>
.demo-layout {
  display: grid;
  grid-template-columns: minmax(280px, 0.8fr) minmax(0, 1.2fr);
  gap: 24px;
  margin: 28px 0 48px;
  align-items: start;
}
.demo-heading {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: start;
}
.demo-heading .eyebrow {
  margin-bottom: 20px;
}
.text-button {
  background: none;
  border: 0;
  color: var(--green);
  font-size: 11px;
  padding: 0;
  min-height: 24px;
}
.demo-layout h2 {
  font-size: 23px;
}
.demo-amount {
  font-size: 34px;
  font-weight: 600;
  color: var(--ink);
  margin-top: 13px;
  letter-spacing: -1px;
}
.payment-panel {
  text-align: center;
}
.sample-code {
  width: 160px;
  height: 160px;
  margin: 24px auto 12px;
  background: #f3f2eb;
  position: relative;
  border: 1px solid var(--line);
  padding: 12px;
}
.sample-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  height: 100%;
  gap: 3px;
  opacity: 0.3;
}
.sample-grid i {
  background: transparent;
}
.sample-grid i.dark {
  background: var(--green);
}
.sample-code > span {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  z-index: 1;
  font-size: 24px;
  font-weight: 700;
  color: var(--green);
  text-shadow: 0 0 10px #fff;
  background: #ffffff99;
}
.payment-status {
  margin: 22px 0;
}
.payment-status p {
  font-size: 12px;
  margin-top: 12px;
}
.payment-summary {
  margin: 20px 0;
  text-align: left;
  font-size: 12px;
}
.payment-summary > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
}
.payment-summary dt {
  color: var(--muted);
}
.payment-summary dd {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.full-width {
  width: 100%;
}
.demo-right {
  display: flex;
  flex-direction: column;
  gap: 22px;
}
.demo-help {
  font-size: 12px;
  margin: 14px 0;
}
.scenario-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 24px;
}
.scenario-grid .btn {
  font-size: 11px;
  padding-inline: 10px;
}
.demo-log {
  padding-left: 18px;
  margin: 20px 0 0;
  font-size: 12px;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 300px;
  overflow: auto;
}
.exception-case {
  border-color: #d5ba89;
  background: #fffbf2;
}
.exception-case > p {
  font-size: 12px;
  margin-top: 16px;
}
@media (max-width: 760px) {
  .demo-layout {
    grid-template-columns: 1fr;
  }
  .demo-amount {
    font-size: 30px;
  }
}
</style>
