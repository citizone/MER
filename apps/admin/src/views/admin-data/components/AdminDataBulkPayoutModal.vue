<script setup>
import { computed } from "vue";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  bulkPayoutFilters: { type: Object, required: true },
  bulkPayoutLoading: { type: Boolean, default: false },
  bulkPayoutCreating: { type: Boolean, default: false },
  bulkPayoutHasSearched: { type: Boolean, default: false },
  bulkPayoutCandidates: { type: Array, default: () => [] },
  bulkPayoutCandidatesTotal: { type: Number, default: 0 },
  bulkPayoutListTab: { type: String, default: "eligible" },
  eligibleBulkPayoutCandidates: { type: Array, default: () => [] },
  ineligibleBulkPayoutCandidates: { type: Array, default: () => [] },
  bulkPayoutDisplayRows: { type: Array, default: () => [] },
  bulkPayoutSelectedIds: { type: Array, default: () => [] },
  bulkPayoutSelectedCount: { type: Number, default: 0 },
  bulkPayoutAllSelected: { type: Boolean, default: false },
  bulkPayoutSomeSelected: { type: Boolean, default: false },
  searchBulkPayoutCandidates: { type: Function, required: true },
  resetBulkPayoutSelection: { type: Function, required: true },
  toggleAllBulkPayoutRows: { type: Function, required: true },
  toggleBulkPayoutRowSelection: { type: Function, required: true },
  submitBulkPayoutCreation: { type: Function, required: true },
  formatAccountStatus: { type: Function, required: true },
  formatAffiliateRole: { type: Function, required: true },
  formatAffiliateStatus: { type: Function, required: true },
  formatCellValue: { type: Function, required: true },
});

const emit = defineEmits(["update:modelValue", "update:bulkPayoutListTab"]);

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

const currentListTab = computed({
  get: () => props.bulkPayoutListTab,
  set: (value) => emit("update:bulkPayoutListTab", value),
});
</script>

<template>
  <BModal
    v-model="visible"
    title="Tạo chi trả hàng loạt"
    size="xl"
    modal-class="bulk-payout-modal"
    hide-footer
    body-class="pt-2"
  >
    <BRow class="g-3">
      <BCol cols="12">
        <BCard no-body class="border">
          <BCardBody>
            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
              <h6 class="mb-0">Bộ lọc</h6>
              <div class="small text-muted text-end" style="max-width: 620px">
                Điều kiện đủ chi trả: tài khoản đang hoạt động, vai trò là cộng tác viên hoặc quản trị, trạng thái
                affiliate đang hoạt động, có đủ thông tin ngân hàng, số dư hoa hồng đạt mức rút tối thiểu và không
                có chi trả đang chờ xử lý.
              </div>
            </div>

            <BRow class="g-2">
              <BCol lg="4" md="6">
                <label class="form-label mb-1">Từ khóa</label>
                <BFormInput v-model="bulkPayoutFilters.search" placeholder="Tên, email, SĐT, referral, ngân hàng..." />
              </BCol>
              <BCol lg="2" md="6">
                <label class="form-label mb-1">Trạng thái Affiliate</label>
                <BFormSelect v-model="bulkPayoutFilters.affiliate_status">
                  <option value="all">Tất cả</option>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="inactive">Inactive</option>
                  <option value="rejected">Rejected</option>
                </BFormSelect>
              </BCol>
              <BCol lg="2" md="6">
                <label class="form-label mb-1">Ngày bắt đầu</label>
                <BFormInput v-model="bulkPayoutFilters.start_date" type="date" />
              </BCol>
              <BCol lg="2" md="6">
                <label class="form-label mb-1">Ngày kết thúc</label>
                <BFormInput v-model="bulkPayoutFilters.end_date" type="date" />
              </BCol>
              <BCol lg="2" md="6">
                <label class="form-label mb-1">Thông tin ngân hàng</label>
                <BFormSelect v-model="bulkPayoutFilters.has_bank_account">
                  <option value="">Tất cả</option>
                  <option value="1">Đã cập nhật</option>
                  <option value="0">Chưa cập nhật</option>
                </BFormSelect>
              </BCol>
              <BCol lg="2" md="6">
                <label class="form-label mb-1">Số dư từ</label>
                <BFormInput v-model="bulkPayoutFilters.min_balance" type="number" min="0" step="1000" />
              </BCol>
              <BCol lg="2" md="6">
                <label class="form-label mb-1">Số dư đến</label>
                <BFormInput v-model="bulkPayoutFilters.max_balance" type="number" min="0" step="1000" />
              </BCol>

              <BCol lg="2" md="6">
                <label class="form-label mb-1">Phương thức chi trả</label>
                <BFormSelect v-model="bulkPayoutFilters.payment_method">
                  <option value="bank_transfer">Chuyển khoản</option>
                </BFormSelect>
              </BCol>
              <BCol lg="4" md="12">
                <label class="form-label mb-1">Ghi chú chung</label>
                <BFormInput v-model="bulkPayoutFilters.note" placeholder="Ghi chú cho các chi trả được tạo" />
              </BCol>
            </BRow>

            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3">
              <BFormCheckbox v-model="bulkPayoutFilters.only_eligible">Chỉ lấy dòng đủ điều kiện tạo chi trả</BFormCheckbox>
              <div class="d-flex gap-2">
                <BButton variant="primary" :disabled="bulkPayoutLoading" @click="searchBulkPayoutCandidates">
                  <BSpinner v-if="bulkPayoutLoading" small class="me-1" />
                  Lọc dữ liệu
                </BButton>
                <BButton variant="light" @click="resetBulkPayoutSelection">Bỏ chọn</BButton>
              </div>
            </div>
          </BCardBody>
        </BCard>
      </BCol>

      <BCol cols="12">
        <BCard no-body class="border">
          <BCardBody>
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="mb-0">Danh sách tạo chi trả</h6>
              <div class="d-flex align-items-center gap-2">
                <BButton size="sm" :variant="currentListTab === 'eligible' ? 'primary' : 'light'" @click="currentListTab = 'eligible'">
                  Đủ điều kiện ({{ eligibleBulkPayoutCandidates.length }})
                </BButton>
                <BButton size="sm" :variant="currentListTab === 'ineligible' ? 'warning' : 'light'" @click="currentListTab = 'ineligible'">
                  Không đủ điều kiện ({{ ineligibleBulkPayoutCandidates.length }})
                </BButton>
                <div class="text-muted small ms-1">
                  {{
                    bulkPayoutHasSearched
                      ? `Tổng: ${bulkPayoutCandidates.length}/${bulkPayoutCandidatesTotal}`
                      : "Chưa lọc dữ liệu"
                  }}
                </div>
              </div>
            </div>

            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0 bulk-payout-table">
                <thead class="table-light">
                  <tr>
                    <th style="width: 36px">
                      <input
                        class="form-check-input"
                        type="checkbox"
                        :checked="bulkPayoutAllSelected"
                        :indeterminate.prop="bulkPayoutSomeSelected"
                        :disabled="currentListTab === 'ineligible'"
                        @change="toggleAllBulkPayoutRows($event.target.checked)"
                      />
                    </th>
                    <th>Affiliate</th>
                    <th class="text-center">TT tài khoản</th>
                    <th class="text-center">Vai trò</th>
                    <th class="text-center">TT Affiliate</th>
                    <th class="text-end">Số dư HH</th>
                    <th class="text-end">Mức rút tối thiểu</th>
                    <th class="text-end">Đề xuất chi trả</th>
                    <th class="text-center">Chờ chi trả</th>
                    <th class="text-center">TT ngân hàng</th>
                    <th class="text-center">Điều kiện</th>
                    <th v-if="currentListTab === 'ineligible'" class="text-start">Lý do chưa đủ</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="bulkPayoutLoading">
                    <td :colspan="currentListTab === 'ineligible' ? 12 : 11" class="text-center py-3">
                      <BSpinner small class="me-1" /> Đang tải ứng viên...
                    </td>
                  </tr>
                  <tr v-else-if="!bulkPayoutHasSearched">
                    <td :colspan="currentListTab === 'ineligible' ? 12 : 11" class="text-center text-muted py-3">
                      Chưa có dữ liệu. Vui lòng dùng bộ lọc rồi bấm "Lọc dữ liệu".
                    </td>
                  </tr>
                  <tr v-else-if="!bulkPayoutDisplayRows.length">
                    <td :colspan="currentListTab === 'ineligible' ? 12 : 11" class="text-center text-muted py-3">
                      {{
                        currentListTab === "ineligible"
                          ? "Không có ứng viên không đủ điều kiện trong bộ lọc hiện tại."
                          : "Không có ứng viên đủ điều kiện trong bộ lọc hiện tại."
                      }}
                    </td>
                  </tr>
                  <tr v-for="row in bulkPayoutDisplayRows" :key="`candidate-${row.id}`">
                    <td>
                      <input
                        class="form-check-input"
                        type="checkbox"
                        :checked="bulkPayoutSelectedIds.includes(String(row.id))"
                        :disabled="!row.eligible_for_payout"
                        @change="toggleBulkPayoutRowSelection(row, $event.target.checked)"
                      />
                    </td>
                    <td>
                      <div class="fw-semibold">{{ row.full_name || "-" }}</div>
                      <div class="text-muted small">{{ row.email || "-" }} | {{ row.referral_code || "-" }}</div>
                    </td>
                    <td class="text-center">{{ formatAccountStatus(row.status) }}</td>
                    <td class="text-center">{{ formatAffiliateRole(row.role) }}</td>
                    <td class="text-center">{{ formatAffiliateStatus(row.affiliate_status) }}</td>
                    <td class="text-end">{{ formatCellValue(row.commission_balance, "currency") }}</td>
                    <td class="text-end">{{ formatCellValue(row.minimum_payout_amount, "currency") }}</td>
                    <td class="text-end">{{ formatCellValue(row.recommended_payout_amount, "currency") }}</td>
                    <td class="text-center">{{ row.pending_payouts_count || 0 }}</td>
                    <td class="text-center">
                      <BBadge :variant="row.has_bank_account ? 'success' : 'danger'">
                        {{ row.has_bank_account ? "Đã cập nhật" : "Chưa cập nhật" }}
                      </BBadge>
                    </td>
                    <td class="text-center">
                      <BBadge :variant="row.eligible_for_payout ? 'success' : 'warning'">
                        {{ row.eligible_for_payout ? "Đủ điều kiện" : "Không đủ" }}
                      </BBadge>
                    </td>
                    <td v-if="currentListTab === 'ineligible'" class="text-start text-muted">
                      {{
                        Array.isArray(row.ineligible_reasons) && row.ineligible_reasons.length
                          ? row.ineligible_reasons.join(" | ")
                          : "-"
                      }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="d-flex justify-content-between align-items-center mt-3 gap-2">
              <div class="text-muted">Đã chọn {{ bulkPayoutSelectedCount }} dòng</div>
              <div class="d-flex gap-2">
                <BButton variant="light" @click="visible = false">Đóng</BButton>
                <BButton variant="primary" :disabled="bulkPayoutCreating || bulkPayoutSelectedCount === 0" @click="submitBulkPayoutCreation">
                  <BSpinner v-if="bulkPayoutCreating" small class="me-1" />
                  Tạo
                </BButton>
              </div>
            </div>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>
  </BModal>
</template>
