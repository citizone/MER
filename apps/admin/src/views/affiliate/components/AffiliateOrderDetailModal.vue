<script setup>
import { computed } from "vue";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  orderDetailError: { type: String, default: "" },
  selectedOrderDetail: { type: Object, default: null },
  orderDetailLoading: { type: Boolean, default: false },
  selectedOrderSummary: { type: Object, default: () => ({}) },
  selectedOrderPaymentDetail: { type: Object, default: () => ({}) },
  selectedOrderRecipient: { type: Object, default: () => ({}) },
  selectedOrderMetadataRows: { type: Array, default: () => [] },
  selectedOrderItems: { type: Array, default: () => [] },
  selectedOrderTimeline: { type: Array, default: () => [] },
  statusBadgeClass: { type: Function, required: true },
  formatStatusLabel: { type: Function, required: true },
  formatOrderSourceLabel: { type: Function, required: true },
  formatTextValue: { type: Function, required: true },
  formatDateTimeValue: { type: Function, required: true },
  formatCurrencyValue: { type: Function, required: true },
  formatNumberValue: { type: Function, required: true },
  formatShippingMethodLabel: { type: Function, required: true },
  formatPaymentMethodLabel: { type: Function, required: true },
});

const emit = defineEmits(["update:modelValue"]);

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});
</script>

<template>
  <BModal v-model="visible" title="Chi tiết đơn hàng" size="lg" hide-footer body-class="pt-2">
    <div v-if="orderDetailError" class="mb-3">
      <BAlert show variant="danger" class="mb-0">{{ orderDetailError }}</BAlert>
    </div>

    <div v-if="!selectedOrderDetail" class="text-muted py-3">Không có dữ liệu đơn hàng.</div>

    <div v-else class="d-flex flex-column gap-3">
      <div class="border rounded-3 p-3 bg-light-subtle">
        <div class="d-flex align-items-center justify-content-between gap-2">
          <div class="fw-semibold">{{ selectedOrderDetail.order_code || `#${selectedOrderDetail.id}` }}</div>
          <span class="badge" :class="statusBadgeClass(selectedOrderDetail.status)">
            {{ formatStatusLabel(selectedOrderDetail.status_label || selectedOrderDetail.status) }}
          </span>
        </div>
        <div class="small text-muted mt-2">
          Mã nội bộ: #{{ selectedOrderDetail.id || "--" }} · Loại:
          {{ formatOrderSourceLabel(selectedOrderDetail.source_type) }}
        </div>
        <div class="small text-muted">
          Trạng thái thanh toán:
          {{ formatStatusLabel(selectedOrderDetail.payment_status_label || selectedOrderDetail.payment_status) }}
          · Trạng thái hoa hồng:
          {{
            formatStatusLabel(
              selectedOrderDetail.affiliate?.commission_status_label ||
                selectedOrderDetail.commission_status_label ||
                selectedOrderDetail.commission_status
            )
          }}
        </div>
        <div class="small text-muted">
          Người mua: {{ formatTextValue(selectedOrderDetail.customer?.name) }} ·
          SĐT: {{ formatTextValue(selectedOrderDetail.customer?.phone) }} ·
          Email: {{ formatTextValue(selectedOrderDetail.customer?.email) }}
        </div>
        <div class="small text-muted">
          Mã giới thiệu:
          {{
            formatTextValue(
              selectedOrderDetail.affiliate?.effective_referral_code || selectedOrderDetail.affiliate?.referral_code
            )
          }}
        </div>
        <div class="small text-muted">
          Tạo lúc:
          {{ selectedOrderDetail.created_at ? formatDateTimeValue(selectedOrderDetail.created_at) : "--" }}
        </div>
      </div>

      <div v-if="orderDetailLoading" class="text-center text-muted py-2">
        <BSpinner small class="me-2" />
        Đang tải chi tiết đơn hàng...
      </div>

      <BRow class="g-2">
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Tạm tính</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.sub_total) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Phí giao hàng</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.shipping_fee) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Giảm giá</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.discount) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Thuế</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.tax_amount) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Phụ phí</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.service_fee) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Tổng thanh toán</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.total) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Đã thanh toán</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.paid_amount) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Đã hoàn tiền</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.refunded_amount) }}</div>
          </div>
        </BCol>
        <BCol cols="6">
          <div class="border rounded-3 p-2">
            <div class="small text-muted">Còn phải thu</div>
            <div class="fw-semibold">{{ formatCurrencyValue(selectedOrderSummary.due_amount) }}</div>
          </div>
        </BCol>
      </BRow>

      <div class="border rounded-3 p-3">
        <div class="fw-semibold mb-2">Vận chuyển và thanh toán</div>
        <div class="small text-muted">
          Phương thức giao:
          {{
            formatShippingMethodLabel(
              selectedOrderDetail.shipping_method,
              selectedOrderDetail.shipping_address?.method_label || ""
            )
          }}
        </div>
        <div class="small text-muted">
          Phương thức thanh toán:
          {{
            formatPaymentMethodLabel(
              selectedOrderPaymentDetail.method,
              selectedOrderDetail.payment_method_label || selectedOrderDetail.payment?.method_label || ""
            )
          }}
        </div>
        <div class="small text-muted">
          Thời gian thanh toán:
          {{ selectedOrderPaymentDetail.paidAt ? formatDateTimeValue(selectedOrderPaymentDetail.paidAt) : "--" }}
          · Số tiền: {{ formatCurrencyValue(selectedOrderPaymentDetail.paidAmount || 0) }}
        </div>
        <div class="small text-muted">
          Địa chỉ giao hàng:
          {{ formatTextValue(selectedOrderRecipient.addressLine) }}
        </div>
        <div class="small text-muted">
          Người nhận: {{ formatTextValue(selectedOrderRecipient.name) }} ·
          SĐT nhận: {{ formatTextValue(selectedOrderRecipient.phone) }} ·
          Email nhận: {{ formatTextValue(selectedOrderRecipient.email) }}
        </div>
        <div class="small text-muted">
          Người giới thiệu:
          {{ formatTextValue(selectedOrderDetail.affiliate?.affiliate_referrer?.full_name) }}
          ({{ formatTextValue(selectedOrderDetail.affiliate?.affiliate_referrer?.email) }})
        </div>
        <div class="small text-muted">
          Link affiliate:
          {{ formatTextValue(selectedOrderDetail.affiliate?.affiliate_link?.name) }} ·
          Mã rút gọn: {{ formatTextValue(selectedOrderDetail.affiliate?.affiliate_link?.short_code) }}
        </div>
        <div class="small text-muted">
          Ghi chú đơn hàng: {{ formatTextValue(selectedOrderDetail.note || selectedOrderDetail.commission_notes) }}
        </div>
        <div class="small text-muted">
          Mốc thời gian:
          Xác nhận {{ selectedOrderDetail.confirmed_at ? formatDateTimeValue(selectedOrderDetail.confirmed_at) : "--" }}
          ·
          Hoàn tất
          {{ selectedOrderDetail.completed_at ? formatDateTimeValue(selectedOrderDetail.completed_at) : "--" }} · Hủy
          {{ selectedOrderDetail.canceled_at ? formatDateTimeValue(selectedOrderDetail.canceled_at) : "--" }}
        </div>
      </div>

      <div v-if="selectedOrderMetadataRows.length" class="border rounded-3 p-3">
        <div class="fw-semibold mb-2">Thông tin bổ sung</div>
        <div class="d-flex flex-column gap-1">
          <div v-for="(row, index) in selectedOrderMetadataRows" :key="`order-meta-${index}`" class="small text-muted">
            {{ row.label }}: {{ row.display }}
          </div>
        </div>
      </div>

      <div class="border rounded-3 p-3">
        <div class="fw-semibold mb-2">Sản phẩm trong đơn</div>
        <div v-if="selectedOrderItems.length" class="d-flex flex-column gap-2">
          <div v-for="item in selectedOrderItems" :key="`order-item-${item._key}`" class="border rounded px-2 py-2 small">
            <div class="d-flex justify-content-between gap-2">
              <span class="fw-medium text-truncate">{{ formatTextValue(item.product_name) }}</span>
              <span>{{ formatCurrencyValue(item.sub_total || 0) }}</span>
            </div>
            <div class="text-muted">
              Mã SP: {{ formatTextValue(item.product_sku) }} · SL: {{ formatNumberValue(item.qty || 0) }} ·
              Đơn giá: {{ formatCurrencyValue(item.price || 0) }}
            </div>
            <div v-if="item.variant" class="text-muted">Phân loại: {{ item.variant }}</div>
          </div>
        </div>
        <div v-else class="small text-muted">Không có dữ liệu sản phẩm chi tiết.</div>
      </div>

      <div v-if="selectedOrderTimeline.length" class="border rounded-3 p-3">
        <div class="fw-semibold mb-2">Lịch sử đơn hàng</div>
        <div class="d-flex flex-column gap-2">
          <div v-for="(row, index) in selectedOrderTimeline" :key="`order-timeline-${index}`" class="border rounded px-2 py-2 small">
            <div class="d-flex justify-content-between gap-2">
              <span class="fw-medium">{{ formatStatusLabel(row.action) }}</span>
              <span class="text-muted">{{ row.at ? formatDateTimeValue(row.at) : "--" }}</span>
            </div>
            <div v-if="row.actor" class="text-muted">Người thao tác: {{ formatTextValue(row.actor) }}</div>
            <div v-if="row.note" class="text-muted">Ghi chú: {{ formatTextValue(row.note) }}</div>
          </div>
        </div>
      </div>
    </div>
  </BModal>
</template>
