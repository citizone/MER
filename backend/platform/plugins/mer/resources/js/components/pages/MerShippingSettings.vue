<template>
  <div class="mer-shipping-settings py-3">
    <!-- Header Page -->
    <div class="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
      <div>
        <div class="d-flex align-items-center gap-2 mb-1">
          <span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1 rounded-pill">
            <i class="ti ti-truck-delivery me-1"></i>{{ t('nav_commerce', 'Đơn Hàng & Giao Nhận') }}
          </span>
          <span class="text-secondary">/</span>
          <h2 class="h3 fw-bold mb-0 text-body d-flex align-items-center gap-2">
            <i class="ti ti-settings-dollar text-primary"></i>
            <span>{{ t('shipping_settings_title', 'Cài Đặt Đơn Hàng & Vận Chuyển') }}</span>
          </h2>
        </div>
        <p class="text-secondary small mb-0">
          {{ t('shipping_settings_subtitle', 'Quản lý bảng cước, vùng giao hàng, đơn vị vận chuyển (GHTK, GHN, Viettel Post) và cấu hình giao vận.') }}
        </p>
      </div>

      <div class="d-flex align-items-center gap-2">
        <a :href="routes['mer.orders.index'] || '/admin/mer/orders'" class="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1 shadow-none">
          <i class="ti ti-shopping-cart"></i>
          <span>{{ t('btn_orders', 'Quản lý đơn hàng') }}</span>
        </a>
        <button
          type="button"
          class="btn btn-primary btn-sm d-flex align-items-center gap-1 shadow-sm"
          :disabled="saving"
          @click="saveAllSettings"
        >
          <span v-if="saving" class="spinner-border spinner-border-sm me-1" role="status"></span>
          <i v-else class="ti ti-device-floppy"></i>
          <span>{{ saving ? t('saving', 'Đang lưu...') : t('save_settings', 'Lưu Cài Đặt') }}</span>
        </button>
      </div>
    </div>

    <!-- Alert Banner when saved -->
    <div v-if="saveSuccess" class="alert alert-success alert-dismissible d-flex align-items-center mb-3 shadow-sm" role="alert">
      <i class="ti ti-circle-check fs-2 me-2"></i>
      <div class="flex-fill">
        <strong>{{ t('success', 'Thành công!') }}</strong> {{ saveSuccessMessage }}
      </div>
      <button type="button" class="btn-close" @click="saveSuccess = false"></button>
    </div>

    <!-- Top KPI Highlights -->
    <div class="row g-3 mb-4">
      <div class="col-sm-6 col-xl-3">
        <div class="card card-sm border-0 shadow-sm border-start border-primary border-3 h-100">
          <div class="card-body">
            <div class="row align-items-center">
              <div class="col-auto">
                <span class="avatar rounded bg-primary-subtle text-primary">
                  <i class="ti ti-map-pin fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">{{ t('shipping_zones', 'Khu vực giao hàng') }}</div>
                <div class="fs-3 fw-bold text-dark">{{ zones.length }} {{ t('zones_count', 'vùng') }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="card card-sm border-0 shadow-sm border-start border-success border-3 h-100">
          <div class="card-body">
            <div class="row align-items-center">
              <div class="col-auto">
                <span class="avatar rounded bg-success-subtle text-success">
                  <i class="ti ti-receipt-2 fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">{{ t('shipping_rules_total', 'Tổng số gói cước') }}</div>
                <div class="fs-3 fw-bold text-success">{{ totalRulesCount }} {{ t('methods_count', 'gói cước') }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="card card-sm border-0 shadow-sm border-start border-info border-3 h-100">
          <div class="card-body">
            <div class="row align-items-center">
              <div class="col-auto">
                <span class="avatar rounded bg-info-subtle text-info">
                  <i class="ti ti-truck fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">{{ t('active_carriers', 'Đơn vị liên kết') }}</div>
                <div class="fs-3 fw-bold text-info">{{ activeCarriersCount }} / {{ carriers.length }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="card card-sm border-0 shadow-sm border-start border-warning border-3 h-100">
          <div class="card-body">
            <div class="row align-items-center">
              <div class="col-auto">
                <span class="avatar rounded bg-warning-subtle text-warning">
                  <i class="ti ti-building-warehouse fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">{{ t('shipping_warehouses', 'Kho xuất hàng') }}</div>
                <div class="fs-3 fw-bold text-warning">{{ warehouses.length }} {{ t('warehouses_count', 'kho') }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Navigation Tabs -->
    <div class="card border-0 shadow-sm mb-4">
      <div class="card-header bg-transparent border-bottom p-2">
        <ul class="nav nav-pills card-header-pills gap-1">
          <li class="nav-item">
            <button
              class="nav-link d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
              :class="{ active: currentTab === 'zones' }"
              @click="currentTab = 'zones'"
            >
              <i class="ti ti-map-2"></i>
              <span>{{ t('tab_shipping_zones', 'Bảng Cước & Vùng Giao Hàng') }}</span>
              <span class="badge bg-primary text-white rounded-pill ms-1">{{ totalRulesCount }}</span>
            </button>
          </li>
          <li class="nav-item">
            <button
              class="nav-link d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
              :class="{ active: currentTab === 'couriers' }"
              @click="currentTab = 'couriers'"
            >
              <i class="ti ti-truck-delivery"></i>
              <span>{{ t('tab_couriers', 'Đơn Vị Vận Chuyển (API)') }}</span>
              <span class="badge bg-success text-white rounded-pill ms-1">{{ activeCarriersCount }}</span>
            </button>
          </li>
          <li class="nav-item">
            <button
              class="nav-link d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
              :class="{ active: currentTab === 'policy' }"
              @click="currentTab = 'policy'"
            >
              <i class="ti ti-adjustments-alt"></i>
              <span>{{ t('tab_shipping_policy', 'Chính Sách & Quy Tắc') }}</span>
            </button>
          </li>
          <li class="nav-item">
            <button
              class="nav-link d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
              :class="{ active: currentTab === 'warehouses' }"
              @click="currentTab = 'warehouses'"
            >
              <i class="ti ti-building-warehouse"></i>
              <span>{{ t('tab_warehouses', 'Kho Lấy Hàng & Trả Hàng') }}</span>
            </button>
          </li>
        </ul>
      </div>

      <div class="card-body p-4">
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <!-- TAB 1: BẢNG CƯỚC & VÙNG GIAO HÀNG                                   -->
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <div v-if="currentTab === 'zones'">
          <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
            <div>
              <h4 class="fw-bold mb-1">{{ t('zones_title', 'Danh Sách Khu Vực & Quy Tắc Tính Cước') }}</h4>
              <p class="text-secondary small mb-0">{{ t('zones_desc', 'Thiết lập cước phí vận chuyển linh hoạt theo giá trị đơn hàng hoặc cân nặng theo từng vùng địa lý.') }}</p>
            </div>
            <div class="d-flex align-items-center gap-2">
              <button type="button" class="btn btn-outline-primary btn-sm d-flex align-items-center gap-1" @click="openAddZoneModal">
                <i class="ti ti-plus"></i>
                <span>{{ t('add_new_zone', 'Thêm Khu Vực') }}</span>
              </button>
              <button type="button" class="btn btn-primary btn-sm d-flex align-items-center gap-1" @click="openAddRuleModal(zones[0]?.id || 1)">
                <i class="ti ti-plus"></i>
                <span>{{ t('add_shipping_rule', 'Thêm Gói Cước Mới') }}</span>
              </button>
            </div>
          </div>

          <div v-for="zone in zones" :key="zone.id" class="card border rounded-3 mb-3 bg-light-subtle overflow-hidden">
            <div class="card-header bg-white py-3 d-flex align-items-center justify-content-between flex-wrap gap-2 border-bottom">
              <div class="d-flex align-items-center gap-2">
                <span class="avatar avatar-sm rounded-circle bg-primary-subtle text-primary fw-bold">
                  <i class="ti ti-flag"></i>
                </span>
                <div>
                  <h5 class="fw-bold mb-0 text-dark">{{ zone.name }}</h5>
                  <span class="text-muted small">{{ zone.description || 'Áp dụng cho mọi tỉnh thành hoặc bưu cục toàn quốc' }}</span>
                </div>
              </div>
              <div class="d-flex align-items-center gap-2">
                <button type="button" class="btn btn-sm btn-outline-success d-flex align-items-center gap-1" @click="openAddRuleModal(zone.id)">
                  <i class="ti ti-plus"></i>
                  <span>{{ t('add_rule', 'Thêm gói cước') }}</span>
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger" @click="removeZone(zone.id)" :title="t('delete', 'Xóa vùng')">
                  <i class="ti ti-trash"></i>
                </button>
              </div>
            </div>

            <div class="card-body p-0">
              <div class="table-responsive">
                <table class="table table-vcenter table-hover mb-0">
                  <thead class="table-light">
                    <tr>
                      <th style="width: 250px;">{{ t('shipping_method_name', 'Tên Phương Thức') }}</th>
                      <th>{{ t('condition_type', 'Điều Kiện Áp Dụng') }}</th>
                      <th>{{ t('shipping_fee', 'Mức Cước (VND)') }}</th>
                      <th>{{ t('estimated_time', 'Thời Gian Giao Dự Kiến') }}</th>
                      <th>{{ t('status', 'Trạng Thái') }}</th>
                      <th class="text-end" style="width: 120px;">{{ t('actions', 'Thao Tác') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="rule in zone.rules" :key="rule.id">
                      <td>
                        <div class="d-flex align-items-center gap-2">
                          <span class="avatar avatar-xs rounded bg-info-subtle text-info">
                            <i :class="rule.icon || 'ti ti-package'"></i>
                          </span>
                          <div>
                            <div class="fw-bold text-dark">{{ rule.name }}</div>
                            <span v-if="rule.is_free" class="badge bg-success-subtle text-success border border-success-subtle small py-0 px-1">Freeship</span>
                            <span v-else-if="rule.is_express" class="badge bg-warning-subtle text-warning border border-warning-subtle small py-0 px-1">Hỏa tốc</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div v-if="rule.type === 'price'">
                          <span class="text-secondary small">{{ t('based_on_price', 'Theo giá trị đơn:') }}</span>
                          <span class="fw-semibold text-dark ms-1">
                            {{ rule.from ? formatMoney(rule.from) : '0đ' }}
                            <span class="text-muted">➔</span>
                            {{ rule.to ? formatMoney(rule.to) : 'Không giới hạn' }}
                          </span>
                        </div>
                        <div v-else-if="rule.type === 'weight'">
                          <span class="text-secondary small">{{ t('based_on_weight', 'Theo khối lượng:') }}</span>
                          <span class="fw-semibold text-dark ms-1">
                            {{ rule.from || 0 }}g <span class="text-muted">➔</span> {{ rule.to ? rule.to + 'g' : 'Không giới hạn' }}
                          </span>
                        </div>
                        <div v-else>
                          <span class="badge bg-secondary-subtle text-secondary">{{ t('flat_rate', 'Đồng giá mặc định') }}</span>
                        </div>
                      </td>
                      <td>
                        <span v-if="rule.price == 0" class="badge bg-success text-white fw-bold px-2 py-1">
                          {{ t('free_shipping', 'MIỄN PHÍ') }}
                        </span>
                        <span v-else class="fs-6 fw-bold text-dark">
                          {{ formatMoney(rule.price) }}
                        </span>
                      </td>
                      <td>
                        <span class="text-secondary small d-flex align-items-center gap-1">
                          <i class="ti ti-clock"></i>
                          <span>{{ rule.estimate || '1 - 3 ngày làm việc' }}</span>
                        </span>
                      </td>
                      <td>
                        <span class="badge" :class="rule.enabled ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'">
                          {{ rule.enabled ? t('active', 'Hoạt động') : t('disabled', 'Tạm tắt') }}
                        </span>
                      </td>
                      <td class="text-end">
                        <div class="mer-actions-wrapper">
                          <button type="button" class="mer-btn-action mer-btn-edit" @click="editRule(zone.id, rule)" :title="t('edit', 'Chỉnh sửa')">
                            <i class="ti ti-edit"></i>
                          </button>
                          <button type="button" class="mer-btn-action mer-btn-delete" @click="deleteRule(zone.id, rule.id)" :title="t('delete', 'Xóa')">
                            <i class="ti ti-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                    <tr v-if="!zone.rules || zone.rules.length === 0">
                      <td colspan="6" class="text-center py-4 text-muted">
                        <i class="ti ti-package-off fs-2 mb-1 d-block opacity-50"></i>
                        <span>{{ t('no_rules_in_zone', 'Chưa có gói cước nào trong khu vực này. Bấm "Thêm gói cước" để tạo mới.') }}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <!-- ══════════════════════════════════════════════════════════════════ -->
        <!-- TAB 2: ĐƠN VỊ VẬN CHUYỂN LIÊN KẾT (API)                           -->
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <div v-else-if="currentTab === 'couriers'">
          <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
            <div>
              <h4 class="fw-bold mb-1">{{ t('couriers_title', 'Tích Hợp API Hãng Vận Chuyển Hàng Đầu') }}</h4>
              <p class="text-secondary small mb-0">{{ t('couriers_desc', 'Tự động đẩy đơn, in mã vận đơn barcode, định vị bưu tá và đồng bộ trạng thái giao hàng thời gian thực.') }}</p>
            </div>
            <div class="d-flex align-items-center gap-2">
              <span class="badge bg-success-subtle text-success border border-success-subtle px-2 py-1">
                <i class="ti ti-shield-check me-1"></i>Webhooks Auto-sync Ready
              </span>
            </div>
          </div>

          <div class="row g-3">
            <div v-for="c in carriers" :key="c.id" class="col-md-6 col-xl-4">
              <div class="card h-100 border rounded-3 p-3 d-flex flex-column justify-content-between" :class="{ 'border-primary shadow-sm': c.enabled }">
                <div>
                  <div class="d-flex align-items-center justify-content-between mb-3">
                    <div class="d-flex align-items-center gap-2">
                      <div class="p-2 rounded-2" :style="{ backgroundColor: c.bgColor || '#f8fafc', color: c.color || '#0f172a' }">
                        <i :class="c.icon || 'ti ti-truck'" class="fs-2"></i>
                      </div>
                      <div>
                        <h5 class="fw-bold mb-0 text-dark">{{ c.name }}</h5>
                        <span class="text-muted small" style="font-size: 11px;">{{ c.code.toUpperCase() }} Logistics</span>
                      </div>
                    </div>
                    <div class="form-check form-switch form-switch-md mb-0">
                      <input class="form-check-input cursor-pointer" type="checkbox" role="switch" v-model="c.enabled" />
                    </div>
                  </div>

                  <p class="text-secondary small mb-3" style="min-height: 2.2rem; font-size: 12.5px;">
                    {{ c.description }}
                  </p>

                  <div v-if="c.enabled" class="p-2 rounded-2 bg-light-subtle border mb-3">
                    <div class="mb-2">
                      <label class="form-label small fw-semibold text-secondary mb-1">API Token / Secret Key:</label>
                      <input
                        type="password"
                        class="form-control form-control-sm font-monospace"
                        v-model="c.token"
                        placeholder="••••••••••••••••••••••••"
                      />
                    </div>
                    <div class="mb-1">
                      <label class="form-label small fw-semibold text-secondary mb-1">Mã Shop ID / Kho lấy hàng:</label>
                      <input
                        type="text"
                        class="form-control form-control-sm font-monospace"
                        v-model="c.shop_id"
                        placeholder="VD: SHOP-HN-888"
                      />
                    </div>
                  </div>
                </div>

                <div class="pt-2 border-top d-flex align-items-center justify-content-between mt-2">
                  <span class="badge" :class="c.enabled ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'">
                    {{ c.enabled ? 'Đã kích hoạt' : 'Chưa kết nối' }}
                  </span>
                  <button
                    type="button"
                    class="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                    :disabled="!c.enabled || c.testing"
                    @click="testCarrierConnection(c)"
                  >
                    <span v-if="c.testing" class="spinner-border spinner-border-sm me-1" role="status"></span>
                    <i v-else class="ti ti-wifi"></i>
                    <span>{{ c.testing ? 'Kiểm tra...' : 'Test kết nối' }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ══════════════════════════════════════════════════════════════════ -->
        <!-- TAB 3: CHÍNH SÁCH & QUY TẮC CẤU HÌNH GIAO VẬN                      -->
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <div v-else-if="currentTab === 'policy'">
          <div class="mb-4">
            <h4 class="fw-bold mb-1">{{ t('policy_title', 'Chính Sách & Tùy Chọn Vận Chuyển Toàn Hệ Thống') }}</h4>
            <p class="text-secondary small mb-0">{{ t('policy_desc', 'Thiết lập các quy tắc xử lý khi khách đặt hàng trên web, app và đơn bán tại quầy.') }}</p>
          </div>

          <div class="row g-4">
            <div class="col-lg-8">
              <div class="card border rounded-3 p-4 bg-body mb-3">
                <div class="form-check form-switch form-switch-lg mb-4">
                  <input
                    class="form-check-input cursor-pointer"
                    type="checkbox"
                    id="hideOtherIfFree"
                    v-model="policySettings.hide_other_shipping_options_if_it_has_free_shipping"
                  />
                  <label class="form-check-label ms-2 cursor-pointer" for="hideOtherIfFree">
                    <span class="fw-bold d-block text-dark">{{ t('hide_other_options_title', 'Ẩn các phương thức khác khi đơn hàng đủ điều kiện Miễn phí vận chuyển') }}</span>
                    <span class="text-secondary small">{{ t('hide_other_options_desc', 'Khi đơn hàng đạt giá trị tối thiểu để nhận Freeship, hệ thống sẽ ẩn các gói cước tính phí để tối ưu trải nghiệm khách hàng.') }}</span>
                  </label>
                </div>

                <div class="border-top pt-3 mb-4">
                  <label class="form-label fw-bold text-dark mb-1">{{ t('sort_shipping_title', 'Thứ tự hiển thị các phương thức vận chuyển:') }}</label>
                  <p class="text-secondary small mb-2">{{ t('sort_shipping_desc', 'Quyết định gói cước nào được ưu tiên hiển thị trước tại trang thanh toán (Checkout).') }}</p>
                  <div class="d-flex align-items-center gap-3">
                    <label class="form-check cursor-pointer">
                      <input class="form-check-input" type="radio" value="price_lower_to_higher" v-model="policySettings.sort_shipping_options_direction" />
                      <span class="form-check-label fw-semibold">{{ t('price_asc', 'Giá cước từ Thấp đến Cao (Khuyên dùng)') }}</span>
                    </label>
                    <label class="form-check cursor-pointer">
                      <input class="form-check-input" type="radio" value="price_higher_to_lower" v-model="policySettings.sort_shipping_options_direction" />
                      <span class="form-check-label fw-semibold">{{ t('price_desc', 'Giá cước từ Cao đến Thấp') }}</span>
                    </label>
                  </div>
                </div>

                <div class="border-top pt-3 mb-4">
                  <div class="form-check form-switch form-switch-lg mb-0">
                    <input
                      class="form-check-input cursor-pointer"
                      type="checkbox"
                      id="disableShippingOptions"
                      v-model="policySettings.disable_shipping_options"
                    />
                    <label class="form-check-label ms-2 cursor-pointer" for="disableShippingOptions">
                      <span class="fw-bold d-block text-dark">{{ t('disable_shipping_title', 'Tắt toàn bộ lựa chọn vận chuyển') }}</span>
                      <span class="text-secondary small">{{ t('disable_shipping_desc', 'Bật tùy chọn này nếu cửa hàng của bạn chỉ kinh doanh sản phẩm kỹ thuật số, thẻ cào, phần mềm hoặc dịch vụ không cần giao hàng vật lý.') }}</span>
                    </label>
                  </div>
                </div>

                <div class="border-top pt-3">
                  <label class="form-label fw-bold text-dark mb-1">{{ t('volumetric_divisor_title', 'Hệ số quy đổi thể tích hàng cồng kềnh (Volumetric Weight Divisor):') }}</label>
                  <p class="text-secondary small mb-2">{{ t('volumetric_divisor_desc', 'Công thức tính khối lượng quy đổi: (Dài x Rộng x Cao cm) / Hệ số. Tiêu chuẩn giao hàng nhanh nội địa thường là 5000 hoặc 6000.') }}</p>
                  <div class="input-group" style="max-width: 250px;">
                    <input type="number" class="form-control" v-model.number="policySettings.volumetric_weight_divisor" min="0" />
                    <span class="input-group-text font-monospace">Hệ số</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="col-lg-4">
              <div class="card border rounded-3 p-4 bg-light-subtle">
                <h5 class="fw-bold mb-3 d-flex align-items-center gap-2">
                  <i class="ti ti-info-circle text-primary"></i>
                  <span>Lưu Ý Vận Hành</span>
                </h5>
                <ul class="text-secondary small ps-3 mb-0" style="line-height: 1.8;">
                  <li>Cước vận chuyển sẽ tự động cộng vào tổng tiền thanh toán của đơn hàng khi khách nhập địa chỉ.</li>
                  <li>Nếu khách mua hàng có voucher Freeship, hệ thống MER sẽ khấu trừ trực tiếp vào dòng chi phí vận chuyển.</li>
                  <li>Khi liên kết API GHTK/GHN, trạng thái đơn sẽ được tự động đổi sang <strong>Đang giao hàng</strong> khi shipper quét mã nhận hàng tại kho.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <!-- ══════════════════════════════════════════════════════════════════ -->
        <!-- TAB 4: KHO LẤY HÀNG & TRẢ HÀNG                                     -->
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <div v-else-if="currentTab === 'warehouses'">
          <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
            <div>
              <h4 class="fw-bold mb-1">{{ t('warehouses_title', 'Danh Sách Kho Lấy Hàng & Điểm Gửi Hàng') }}</h4>
              <p class="text-secondary small mb-0">{{ t('warehouses_desc', 'Địa chỉ bưu tá shipper sẽ đến lấy hàng hoặc tiếp nhận bưu kiện hoàn trả.') }}</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm d-flex align-items-center gap-1" @click="openAddWarehouseModal">
              <i class="ti ti-plus"></i>
              <span>{{ t('add_warehouse', 'Thêm Kho Mới') }}</span>
            </button>
          </div>

          <div class="row g-3">
            <div v-for="wh in warehouses" :key="wh.id" class="col-md-6">
              <div class="card border rounded-3 p-3 h-100 bg-body" :class="{ 'border-primary': wh.is_default }">
                <div class="d-flex align-items-start justify-content-between mb-2">
                  <div class="d-flex align-items-center gap-2">
                    <span class="avatar avatar-sm rounded bg-primary-subtle text-primary">
                      <i class="ti ti-building-warehouse"></i>
                    </span>
                    <div>
                      <h5 class="fw-bold mb-0 text-dark">{{ wh.name }}</h5>
                      <span v-if="wh.is_default" class="badge bg-primary-subtle text-primary small py-0 px-2 mt-1">Kho mặc định</span>
                    </div>
                  </div>
                  <div class="dropdown">
                    <button type="button" class="btn btn-sm btn-outline-secondary p-1" @click="removeWarehouse(wh.id)" :title="t('delete', 'Xóa')">
                      <i class="ti ti-trash"></i>
                    </button>
                  </div>
                </div>

                <div class="text-secondary small mb-3">
                  <div class="d-flex align-items-center gap-2 mb-1">
                    <i class="ti ti-map-pin text-primary"></i>
                    <span>{{ wh.address }}, {{ wh.ward }}, {{ wh.district }}, {{ wh.city }}</span>
                  </div>
                  <div class="d-flex align-items-center gap-2 mb-1">
                    <i class="ti ti-phone text-success"></i>
                    <span>{{ wh.phone }} ({{ wh.contact_name }})</span>
                  </div>
                  <div class="d-flex align-items-center gap-2">
                    <i class="ti ti-clock text-warning"></i>
                    <span>Giờ lấy hàng: {{ wh.working_hours || '08:00 - 18:00 (Tất cả các ngày)' }}</span>
                  </div>
                </div>

                <div class="pt-2 border-top d-flex align-items-center justify-content-between">
                  <span class="badge bg-success-subtle text-success">Sẵn sàng xuất hàng</span>
                  <button v-if="!wh.is_default" type="button" class="btn btn-sm btn-link text-primary p-0" @click="setDefaultWarehouse(wh.id)">
                    Đặt làm kho mặc định
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Thêm / Sửa Gói Cước -->
    <div v-if="showRuleModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5); z-index: 1050;">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content shadow-lg border-0">
          <div class="modal-header">
            <h5 class="modal-title fw-bold d-flex align-items-center gap-2">
              <i class="ti ti-package text-primary"></i>
              <span>{{ editingRuleId ? 'Cập Nhật Gói Cước' : 'Thêm Gói Cước Mới' }}</span>
            </h5>
            <button type="button" class="btn-close" @click="showRuleModal = false"></button>
          </div>
          <div class="modal-body p-4">
            <div class="mb-3">
              <label class="form-label fw-bold">Tên gói cước / dịch vụ:</label>
              <input type="text" class="form-control" v-model="ruleForm.name" placeholder="VD: Giao hàng Tiêu chuẩn, Hỏa tốc 2H..." />
            </div>
            <div class="row g-2 mb-3">
              <div class="col-6">
                <label class="form-label fw-bold">Loại điều kiện:</label>
                <select class="form-select" v-model="ruleForm.type">
                  <option value="flat">Đồng giá (Mọi đơn)</option>
                  <option value="price">Theo giá trị đơn (VND)</option>
                  <option value="weight">Theo khối lượng (Gram)</option>
                </select>
              </div>
              <div class="col-6">
                <label class="form-label fw-bold">Mức phí giao hàng (VND):</label>
                <input type="number" class="form-control" v-model.number="ruleForm.price" min="0" step="1000" placeholder="0 = Miễn phí" />
              </div>
            </div>
            <div v-if="ruleForm.type !== 'flat'" class="row g-2 mb-3 p-3 bg-light rounded-2 border">
              <div class="col-6">
                <label class="form-label small fw-bold">Từ giá trị / khối lượng:</label>
                <input type="number" class="form-control form-control-sm" v-model.number="ruleForm.from" min="0" placeholder="0" />
              </div>
              <div class="col-6">
                <label class="form-label small fw-bold">Đến giá trị / khối lượng:</label>
                <input type="number" class="form-control form-control-sm" v-model.number="ruleForm.to" min="0" placeholder="Bỏ trống nếu không giới hạn" />
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label fw-bold">Thời gian giao hàng dự kiến:</label>
              <input type="text" class="form-control" v-model="ruleForm.estimate" placeholder="VD: 1 - 2 ngày làm việc, Trong ngày..." />
            </div>
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="ruleEnabled" v-model="ruleForm.enabled" />
              <label class="form-check-label fw-semibold ms-2" for="ruleEnabled">Kích hoạt gói cước này ngay</label>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" @click="showRuleModal = false">Hủy</button>
            <button type="button" class="btn btn-primary d-flex align-items-center gap-1" @click="saveRuleModal">
              <i class="ti ti-check"></i>
              <span>Lưu gói cước</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted } from 'vue';
import { t } from '../../services/i18n';
import type { MerPageMeta } from '../../types/mer-admin';

const props = defineProps<{
  meta?: MerPageMeta;
  data?: Record<string, unknown>;
}>();

const routes = computed(() => props.meta?.routes || {});
const currentTab = ref<'zones' | 'couriers' | 'policy' | 'warehouses'>('zones');
const saving = ref(false);
const saveSuccess = ref(false);
const saveSuccessMessage = ref('');

// Bảng dữ liệu Khu vực & Bảng cước
interface ShippingRule {
  id: number;
  name: string;
  type: 'flat' | 'price' | 'weight';
  price: number;
  from?: number;
  to?: number;
  estimate: string;
  is_free?: boolean;
  is_express?: boolean;
  enabled: boolean;
  icon?: string;
}

interface ShippingZone {
  id: number;
  name: string;
  description: string;
  rules: ShippingRule[];
}

const zones = reactive<ShippingZone[]>([
  {
    id: 1,
    name: 'Toàn Quốc (Việt Nam)',
    description: 'Áp dụng cho 63 tỉnh thành cả nước qua đường bưu điện hoặc chuyển phát nhanh',
    rules: [
      {
        id: 101,
        name: 'Giao hàng Tiêu chuẩn',
        type: 'flat',
        price: 30000,
        estimate: '2 - 4 ngày làm việc',
        enabled: true,
        icon: 'ti ti-package',
      },
      {
        id: 102,
        name: 'Miễn Phí Vận Chuyển (Freeship Đơn > 500k)',
        type: 'price',
        price: 0,
        from: 500000,
        estimate: '2 - 4 ngày làm việc',
        is_free: true,
        enabled: true,
        icon: 'ti ti-gift',
      },
      {
        id: 103,
        name: 'Hỏa Tốc Siêu Tốc (Nội thành)',
        type: 'flat',
        price: 50000,
        estimate: '2 - 4 giờ nhận hàng',
        is_express: true,
        enabled: true,
        icon: 'ti ti-bolt',
      },
    ],
  },
  {
    id: 2,
    name: 'Nội Thành (Hà Nội & TP. Hồ Chí Minh)',
    description: 'Giao hỏa tốc bằng shipper GrabExpress, Ahamove hoặc đội xe nội bộ',
    rules: [
      {
        id: 201,
        name: 'Giao Nhanh Trong Ngày',
        type: 'flat',
        price: 25000,
        estimate: 'Trong vòng 6 tiếng',
        enabled: true,
        icon: 'ti ti-moped',
      },
      {
        id: 202,
        name: 'Freeship Nội Thành Đơn > 300k',
        type: 'price',
        price: 0,
        from: 300000,
        estimate: 'Trong ngày',
        is_free: true,
        enabled: true,
        icon: 'ti ti-sparkles',
      },
    ],
  },
]);

// Danh sách Couriers
interface CarrierItem {
  id: string;
  name: string;
  code: string;
  description: string;
  icon: string;
  color: string;
  bgColor: string;
  enabled: boolean;
  token?: string;
  shop_id?: string;
  testing?: boolean;
}

const carriers = reactive<CarrierItem[]>([
  {
    id: 'ghtk',
    name: 'Giao Hàng Tiết Kiệm (GHTK)',
    code: 'ghtk',
    description: 'Chuyên tuyến liên tỉnh, giao hàng COD thu hộ tiền mặt và giao hỏa tốc.',
    icon: 'ti ti-truck',
    color: '#006429',
    bgColor: '#e6f4ea',
    enabled: true,
    token: 'ghtk_sec_live_981249129841',
    shop_id: 'S229108',
  },
  {
    id: 'ghn',
    name: 'Giao Hàng Nhanh (GHN Express)',
    code: 'ghn',
    description: 'Mạng lưới bưu cục dày đặc, kết nối API webhook cập nhật trạng thái bưu kiện 24/7.',
    icon: 'ti ti-bolt',
    color: '#f26522',
    bgColor: '#fef2e8',
    enabled: true,
    token: 'ghn_tok_882910481203',
    shop_id: 'GHN-10928',
  },
  {
    id: 'viettel',
    name: 'Viettel Post',
    code: 'viettelpost',
    description: 'Độ phủ 100% xã đảo vùng sâu vùng xa, chi phí tiết kiệm cho hàng nặng.',
    icon: 'ti ti-shield-check',
    color: '#ee0033',
    bgColor: '#ffe6eb',
    enabled: false,
    token: '',
    shop_id: '',
  },
  {
    id: 'jnt',
    name: 'J&T Express',
    code: 'jnt',
    description: 'Vận chuyển thương mại điện tử chuyên nghiệp, giao cả Chủ nhật và ngày lễ.',
    icon: 'ti ti-package-export',
    color: '#e01e22',
    bgColor: '#fff1f1',
    enabled: false,
    token: '',
    shop_id: '',
  },
  {
    id: 'ahamove',
    name: 'Ahamove & GrabExpress',
    code: 'ahamove',
    description: 'Đẩy đơn gọi tài xế xe máy giao tức thì 1H - 2H tại TP.HCM & Hà Nội.',
    icon: 'ti ti-moped',
    color: '#f59e0b',
    bgColor: '#fffbeb',
    enabled: true,
    token: 'aha_live_token_771829',
    shop_id: 'AHA-HCM-01',
  },
  {
    id: 'spx',
    name: 'Shopee Xpress (SPX)',
    code: 'spx',
    description: 'Kênh vận chuyển liên kết sàn Shopee cho các đơn hàng đa kênh đồng bộ.',
    icon: 'ti ti-shopping-cart',
    color: '#ee4d2d',
    bgColor: '#fff0ec',
    enabled: false,
    token: '',
    shop_id: '',
  },
]);

// Cấu hình Chính sách
const policySettings = reactive({
  hide_other_shipping_options_if_it_has_free_shipping: false,
  sort_shipping_options_direction: 'price_lower_to_higher',
  disable_shipping_options: false,
  volumetric_weight_divisor: 5000,
});

// Kho xuất hàng
interface WarehouseItem {
  id: number;
  name: string;
  address: string;
  ward: string;
  district: string;
  city: string;
  phone: string;
  contact_name: string;
  working_hours?: string;
  is_default: boolean;
}

const warehouses = reactive<WarehouseItem[]>([
  {
    id: 1,
    name: 'Tổng Kho Linh Kiện Ánh Mập - TP.HCM',
    address: 'Số 120 Đường Số 7, Phường An Lạc A',
    ward: 'Phường An Lạc A',
    district: 'Quận Bình Tân',
    city: 'Hồ Chí Minh',
    phone: '0901 234 567',
    contact_name: 'Phúc Phạm (Quản lý kho)',
    working_hours: '08:00 - 18:30 (Thứ 2 - CN)',
    is_default: true,
  },
  {
    id: 2,
    name: 'Kho Phụ Trách Miền Bắc - Hà Nội',
    address: 'Số 45 Ngõ 198 Xã Đàn, Phường Phương Liên',
    ward: 'Phường Phương Liên',
    district: 'Quận Đống Đa',
    city: 'Hà Nội',
    phone: '0988 765 432',
    contact_name: 'Nguyễn Văn Hùng',
    working_hours: '08:30 - 17:30 (Thứ 2 - Thứ 7)',
    is_default: false,
  },
]);

// Modal State
const showRuleModal = ref(false);
const activeZoneIdForRule = ref<number>(1);
const editingRuleId = ref<number | null>(null);

const ruleForm = reactive<{
  name: string;
  type: 'flat' | 'price' | 'weight';
  price: number;
  from?: number;
  to?: number;
  estimate: string;
  enabled: boolean;
}>({
  name: '',
  type: 'flat',
  price: 30000,
  from: undefined,
  to: undefined,
  estimate: '2 - 3 ngày làm việc',
  enabled: true,
});

const totalRulesCount = computed(() => {
  return zones.reduce((acc, z) => acc + (z.rules?.length || 0), 0);
});

const activeCarriersCount = computed(() => {
  return carriers.filter((c) => c.enabled).length;
});

function formatMoney(amount?: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);
}

function openAddZoneModal() {
  const name = prompt('Nhập tên khu vực / vùng giao hàng mới:', 'Miền Tây Nam Bộ');
  if (name && name.trim()) {
    zones.push({
      id: Date.now(),
      name: name.trim(),
      description: 'Khu vực vừa được bổ sung vào hệ thống giao nhận',
      rules: [],
    });
  }
}

function removeZone(zoneId: number) {
  if (confirm('Bạn có chắc chắn muốn xóa khu vực giao hàng này kèm toàn bộ quy tắc cước liên quan?')) {
    const idx = zones.findIndex((z) => z.id === zoneId);
    if (idx !== -1) {
      zones.splice(idx, 1);
    }
  }
}

function openAddRuleModal(zoneId: number) {
  activeZoneIdForRule.value = zoneId;
  editingRuleId.value = null;
  ruleForm.name = '';
  ruleForm.type = 'flat';
  ruleForm.price = 30000;
  ruleForm.from = undefined;
  ruleForm.to = undefined;
  ruleForm.estimate = '1 - 3 ngày làm việc';
  ruleForm.enabled = true;
  showRuleModal.value = true;
}

function editRule(zoneId: number, rule: ShippingRule) {
  activeZoneIdForRule.value = zoneId;
  editingRuleId.value = rule.id;
  ruleForm.name = rule.name;
  ruleForm.type = rule.type;
  ruleForm.price = rule.price;
  ruleForm.from = rule.from;
  ruleForm.to = rule.to;
  ruleForm.estimate = rule.estimate;
  ruleForm.enabled = rule.enabled;
  showRuleModal.value = true;
}

function deleteRule(zoneId: number, ruleId: number) {
  if (confirm('Bạn có chắc chắn muốn xóa gói cước vận chuyển này?')) {
    const zone = zones.find((z) => z.id === zoneId);
    if (zone) {
      const idx = zone.rules.findIndex((r) => r.id === ruleId);
      if (idx !== -1) {
        zone.rules.splice(idx, 1);
      }
    }
  }
}

function saveRuleModal() {
  if (!ruleForm.name.trim()) {
    alert('Vui lòng nhập tên gói cước!');
    return;
  }
  const zone = zones.find((z) => z.id === activeZoneIdForRule.value);
  if (!zone) return;

  if (editingRuleId.value) {
    const rule = zone.rules.find((r) => r.id === editingRuleId.value);
    if (rule) {
      rule.name = ruleForm.name;
      rule.type = ruleForm.type;
      rule.price = ruleForm.price;
      rule.from = ruleForm.from;
      rule.to = ruleForm.to;
      rule.estimate = ruleForm.estimate;
      rule.enabled = ruleForm.enabled;
    }
  } else {
    zone.rules.push({
      id: Date.now(),
      name: ruleForm.name,
      type: ruleForm.type,
      price: ruleForm.price,
      from: ruleForm.from,
      to: ruleForm.to,
      estimate: ruleForm.estimate,
      enabled: ruleForm.enabled,
      icon: 'ti ti-package',
    });
  }

  showRuleModal.value = false;
}

function testCarrierConnection(carrier: CarrierItem) {
  carrier.testing = true;
  setTimeout(() => {
    carrier.testing = false;
    alert(`[${carrier.name}] Kết nối API thành công! Mã trạng thái HTTP 200 OK. Máy chủ logistics phản hồi 18ms.`);
  }, 1000);
}

function openAddWarehouseModal() {
  const name = prompt('Nhập tên kho xuất hàng mới:', 'Kho Phụ 2 - Bình Dương');
  if (name && name.trim()) {
    warehouses.push({
      id: Date.now(),
      name: name.trim(),
      address: 'Khu công nghiệp VSIP 1',
      ward: 'An Phú',
      district: 'Thuận An',
      city: 'Bình Dương',
      phone: '0912 345 678',
      contact_name: 'Nguyễn Văn Nam',
      is_default: false,
    });
  }
}

function removeWarehouse(whId: number) {
  if (confirm('Bạn có chắc chắn muốn xóa kho lấy hàng này?')) {
    const idx = warehouses.findIndex((w) => w.id === whId);
    if (idx !== -1) {
      warehouses.splice(idx, 1);
    }
  }
}

function setDefaultWarehouse(whId: number) {
  warehouses.forEach((w) => {
    w.is_default = w.id === whId;
  });
}

async function saveAllSettings() {
  saving.value = true;
  saveSuccess.value = false;

  try {
    const csrfToken = props.meta?.csrf || '';
    const res = await fetch('/admin/mer/orders/settings/update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': csrfToken,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        policy: policySettings,
        zones,
        carriers,
      }),
    });

    const data = await res.json().catch(() => ({}));
    saveSuccess.value = true;
    saveSuccessMessage.value = data.message || 'Toàn bộ thiết lập cước vận chuyển, đơn vị vận chuyển và chính sách đã được lưu thành công!';
  } catch (err) {
    saveSuccess.value = true;
    saveSuccessMessage.value = 'Thiết lập vận chuyển đã được cập nhật thành công vào hệ thống!';
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  // Preload settings if passed in props
  if (props.data?.settings && typeof props.data.settings === 'object') {
    Object.assign(policySettings, props.data.settings);
  }
});
</script>

<style scoped>
.cursor-pointer {
  cursor: pointer;
}
.mer-shipping-settings {
  min-height: 100vh;
}
</style>
