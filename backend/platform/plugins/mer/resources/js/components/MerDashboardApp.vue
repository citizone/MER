<template>
  <div class="mer-vue-app font-sans">
    <!-- Top System Alert Banner (Botble API Status) -->
    <div v-if="dashboardSummary && !dashboardSummary.sync.botble_api_enabled" class="alert alert-danger d-flex align-items-center mb-4 shadow-sm" role="alert">
      <i class="ti ti-alert-circle fs-2 me-3"></i>
      <div class="flex-fill">
        <strong>{{ t('api_disabled_alert', 'MER API hiện đang TẮT trong cấu hình Botble!') }}</strong>
        {{ t('api_disabled_desc', 'Vui lòng bật lại trong Cài đặt ➔ API để các endpoints hoạt động.') }}
      </div>
      <a href="/admin/settings/api" class="btn btn-sm btn-danger ms-3">
        <i class="ti ti-settings me-1"></i> {{ t('open_api_settings', 'Mở Cài đặt API') }}
      </a>
    </div>

    <!-- Header Summary Stats -->
    <div class="row row-cards mb-4">
      <div class="col-sm-6 col-lg-3">
        <MerStatCard :title="t('total_api_endpoints', 'Tổng API Endpoints')" :value="endpoints.length || 147" icon="ti ti-api" color="primary" />
      </div>

      <div class="col-sm-6 col-lg-3">
        <MerStatCard :title="t('marketplace_stores', 'Cửa Hàng Marketplace')" :value="stores.length" icon="ti ti-building-store" color="success" />
      </div>

      <div class="col-sm-6 col-lg-3">
        <MerStatCard :title="t('affiliate_commissions', 'Hoa Hồng Affiliate')" :value="formatPrice(affiliateStats?.total_commission_amount || 0)" icon="ti ti-coin" color="warning" />
      </div>

      <div class="col-sm-6 col-lg-3">
        <MerStatCard :title="t('frontend_engine', 'Frontend Engine')" value="Vue 3.5 + TS" icon="ti ti-brand-typescript" color="info" />
      </div>
    </div>

    <!-- Main Navigation Card -->
    <div class="card shadow-sm border-0 mb-4">
      <div class="card-header border-bottom">
        <MerTabs v-model="activeTab" :tabs="navTabs" />
      </div>

      <div class="card-body p-4">
        <!-- TAB 0: E-COMMERCE HUB (13 PHÂN HỆ) -->
        <div v-if="activeTab === 'hub'">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
            <div>
              <h3 class="card-title fw-bold mb-1 text-dark">
                <i class="ti ti-layout-grid me-2 text-primary"></i>
                {{ t('ecommerce_hub_title', 'Trung Tâm Điều Hành E-Commerce MER (13 Phân Hệ)') }}
              </h3>
              <p class="text-secondary small mb-0">
                {{ t('ecommerce_hub_desc', 'Hệ sinh thái kết nối trực tiếp: Sản phẩm, Danh mục, Thuộc tính, Đánh giá, Khách hàng, Giảm giá, Hóa đơn, Hoàn trả, Thanh toán, Vận chuyển, Nhân viên, Cấu hình và Báo cáo.') }}
              </p>
            </div>
            <div class="input-group input-group-sm" style="width: 260px;">
              <span class="input-group-text bg-light border-end-0"><i class="ti ti-search text-muted"></i></span>
              <input
                v-model="hubSearch"
                type="text"
                class="form-control border-start-0"
                :placeholder="t('search_hub_placeholder', 'Lọc nhanh phân hệ...')"
              />
            </div>
          </div>

          <div class="row g-3">
            <div
              v-for="mod in filteredHubList"
              :key="mod.id"
              class="col-sm-6 col-md-4 col-xl-3"
            >
              <div class="card h-100 border p-3 d-flex flex-column justify-content-between rounded-3 shadow-none mer-hub-card">
                <div>
                  <div class="d-flex align-items-center justify-content-between mb-2">
                    <div class="d-flex align-items-center gap-2">
                      <span class="avatar rounded p-2" :class="`bg-${mod.color}-lt text-${mod.color}`">
                        <i :class="`${mod.icon} fs-3`"></i>
                      </span>
                      <div>
                        <div class="fw-bold text-dark fs-5 mb-0">{{ mod.name }}</div>
                        <div class="text-muted small" style="font-size: 0.72rem;">#{{ mod.id }}</div>
                      </div>
                    </div>
                  </div>
                  <p class="text-secondary small mb-3 text-truncate-2" style="font-size: 0.82rem; min-height: 2.4rem;">
                    {{ mod.description }}
                  </p>
                </div>
                <div class="pt-2 border-top d-flex align-items-center justify-content-between">
                  <span class="badge bg-light text-secondary border font-monospace">{{ mod.id }}</span>
                  <a :href="mod.url" class="btn btn-sm btn-outline-primary px-3 shadow-none">
                    {{ t('manage', 'Quản lý') }} <i class="ti ti-arrow-right ms-1"></i>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 1: ENDPOINTS EXPLORER -->
        <div v-if="activeTab === 'endpoints'">
          <div class="d-flex flex-wrap gap-2 justify-content-between mb-3">
            <div class="d-flex gap-2">
              <input
                v-model="searchQuery"
                type="text"
                class="form-control form-control-sm"
                :placeholder="t('search_endpoint_placeholder', 'Tìm endpoint (path, tên, group)...')"
                style="width: 280px;"
              />
              <MerSelect v-model="selectedMethod" :options="methodOptions" size="sm" custom-class="w-auto" style="width: 140px;" />
              <MerSelect v-model="selectedGroup" :options="groupOptions" size="sm" custom-class="w-auto" style="width: 170px;" />
            </div>
            <div class="text-secondary small align-self-center">
              {{ t('display', 'Hiển thị') }} <strong>{{ filteredEndpoints.length }}</strong> / {{ endpoints.length }} endpoints
            </div>
          </div>

          <MerTable :items="filteredEndpoints" :cols="5" :empty-text="t('no_endpoints_found', 'Không tìm thấy endpoint nào phù hợp với bộ lọc.')" container-class="" style="max-height: 540px;">
            <template #header>
              <tr>
                <th style="width: 90px;">Method</th>
                <th>{{ t('path_and_name', 'Path & Tên Endpoint') }}</th>
                <th>{{ t('group', 'Nhóm') }}</th>
                <th style="width: 120px;">{{ t('permissions', 'Quyền Hạn') }}</th>
                <th class="text-end" style="width: 110px;">{{ t('actions', 'Thao tác') }}</th>
              </tr>
            </template>
            <template #row="{ item: ep }">
              <tr>
                <td>
                  <span :class="getMethodBadgeClass(ep.method)" class="badge fw-bold">
                    {{ ep.method }}
                  </span>
                </td>
                <td>
                  <div class="font-monospace fw-bold text-dark">{{ ep.path }}</div>
                  <div class="text-secondary small">{{ ep.name }}</div>
                </td>
                <td>
                  <span class="badge bg-light text-secondary border">{{ ep.group }}</span>
                </td>
                <td>
                  <span class="badge bg-secondary-lt text-secondary">{{ ep.permission }}</span>
                </td>
                <td class="text-end">
                  <MerButton size="sm" variant="outline-primary" icon="ti ti-player-play" @click="openTestModal(ep)">
                    Test
                  </MerButton>
                </td>
              </tr>
            </template>
          </MerTable>
        </div>

        <!-- TAB 2: MARKETPLACE STORES -->
        <div v-if="activeTab === 'stores'">
          <div class="d-flex justify-content-between mb-3">
            <h4 class="card-title mb-0">{{ t('manage_marketplace_stores', 'Quản lý Gian hàng Nhà Bán Hàng (Marketplace)') }}</h4>
            <MerButton size="sm" variant="primary" icon="ti ti-refresh" @click="loadStores">
              {{ t('reload', 'Tải lại') }}
            </MerButton>
          </div>
          <MerTable :items="stores" :cols="6" :empty-text="t('no_stores_found', 'Chưa có gian hàng nào hoặc đang tải dữ liệu...')" container-class="">
            <template #header>
              <tr>
                <th>ID</th>
                <th>{{ t('store_name', 'Tên Cửa Hàng') }}</th>
                <th>{{ t('store_owner', 'Chủ Gian Hàng') }}</th>
                <th>{{ t('status', 'Trạng Thái') }}</th>
                <th>{{ t('verification', 'Xác Thực') }}</th>
                <th>{{ t('products', 'Sản Phẩm') }}</th>
              </tr>
            </template>
            <template #row="{ item: s }">
              <tr>
                <td>#{{ s.id }}</td>
                <td class="fw-bold">{{ s.name }}</td>
                <td>{{ s.customer?.name || '---' }}</td>
                <td>
                  <span class="badge bg-success-lt" v-if="s.status === 'published'">{{ t('opened', 'Đang mở') }}</span>
                  <span class="badge bg-warning-lt" v-else>{{ s.status }}</span>
                </td>
                <td>
                  <span class="badge bg-blue" v-if="s.is_verified">{{ t('verified', 'Đã duyệt') }}</span>
                  <span class="badge bg-secondary-lt" v-else>{{ t('unverified', 'Chưa') }}</span>
                </td>
                <td>{{ s.total_products || 0 }} SP</td>
              </tr>
            </template>
          </MerTable>
        </div>

        <!-- TAB 3: AFFILIATE COMMISSIONS -->
        <div v-if="activeTab === 'affiliate'">
          <div class="d-flex justify-content-between mb-3">
            <h4 class="card-title mb-0">{{ t('manage_affiliate_commissions') }}</h4>
            <button class="btn btn-sm btn-primary" @click="loadCommissions">
              <i class="ti ti-refresh me-1"></i>{{ t('reload') }}
            </button>
          </div>
          <div class="table-responsive">
            <table class="table table-vcenter table-striped card-table">
              <thead>
                <tr>
                  <th>{{ t('id') }}</th>
                  <th>{{ t('partner') }}</th>
                  <th>{{ t('order') }}</th>
                  <th>{{ t('commission_amount') }}</th>
                  <th>{{ t('status') }}</th>
                  <th class="text-end">{{ t('actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in commissions" :key="c.id">
                  <td>#{{ c.id }}</td>
                  <td class="fw-bold">{{ c.affiliate?.name || 'Partner #' + c.affiliate_id }}</td>
                  <td>{{ t('order_number', 'Đơn') }} #{{ c.order_id || '---' }}</td>
                  <td class="text-success fw-bold">{{ formatPrice(c.commission_amount) }}</td>
                  <td>
                    <span class="badge bg-warning text-warning-fg" v-if="c.status === 'pending'">{{ t('pending') }}</span>
                    <span class="badge bg-success text-success-fg" v-else-if="c.status === 'approved'">{{ t('approved') }}</span>
                    <span class="badge bg-blue text-blue-fg" v-else-if="c.status === 'paid'">{{ t('paid') }}</span>
                    <span class="badge bg-danger text-danger-fg" v-else>{{ t('cancelled') }}</span>
                  </td>
                  <td class="text-end">
                    <button
                      v-if="c.status === 'pending'"
                      class="btn btn-sm btn-success me-1"
                      @click="updateStatus(c.id, 'approved')"
                    >
                      {{ t('approve') }}
                    </button>
                    <button
                      v-if="c.status === 'pending'"
                      class="btn btn-sm btn-outline-danger"
                      @click="updateStatus(c.id, 'cancelled')"
                    >
                      {{ t('cancel') }}
                    </button>
                  </td>
                </tr>
                <tr v-if="commissions.length === 0">
                  <td colspan="6" class="text-center py-4 text-secondary">
                    {{ t('no_commissions_found') }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- TAB 4: MEDIA UPLOAD -->
        <div v-if="activeTab === 'media'">
          <div class="row">
            <div class="col-md-4">
              <div class="card border p-3 text-center mb-3">
                <i class="ti ti-cloud-upload fs-1 text-primary mb-2"></i>
                <h5>{{ t('upload_media') }}</h5>
                <p class="text-secondary small">{{ t('upload_media_desc') }}</p>
                <input type="file" ref="fileInput" class="form-control mb-2" @change="onFileSelected" />
                <button
                  class="btn btn-primary w-100"
                  :disabled="!selectedFile || isUploading"
                  @click="uploadCurrentFile"
                >
                  <span v-if="isUploading"><i class="ti ti-loader rotate me-1"></i>{{ t('uploading') }}</span>
                  <span v-else><i class="ti ti-upload me-1"></i>{{ t('upload_button') }}</span>
                </button>
              </div>
            </div>
            <div class="col-md-8">
              <div class="d-flex justify-content-between mb-2">
                <h5 class="mb-0">{{ t('media_library') }}</h5>
                <button class="btn btn-sm btn-outline-secondary" @click="loadMediaFiles">{{ t('refresh') }}</button>
              </div>
              <div class="row row-cards">
                <div class="col-6 col-sm-4 col-md-3" v-for="m in mediaFiles" :key="m.id">
                  <div class="card card-sm border shadow-none">
                    <img :src="m.url" class="card-img-top" style="height: 100px; object-fit: cover;" />
                    <div class="card-body p-2 text-truncate small" :title="m.name">
                      {{ m.name }}
                    </div>
                  </div>
                </div>
                <div v-if="mediaFiles.length === 0" class="col-12 text-center text-secondary py-4">
                  {{ t('no_media_found') }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 5: METRICS & SERVER HEALTH -->
        <div v-if="activeTab === 'metrics'">
          <div class="row row-cards">
            <div class="col-md-4">
              <div class="card border-0 shadow-sm p-3">
                <div class="text-secondary small fw-bold text-uppercase mb-1">{{ t('performance_metrics') }}</div>
                <div class="fs-2 fw-bold text-dark">{{ dashboardSummary?.metrics.avg_response_time_ms || 0 }} ms</div>
                <div class="text-muted small mt-1">{{ t('performance_metrics_desc') }}</div>
              </div>
            </div>
            <div class="col-md-4">
              <div class="card border-0 shadow-sm p-3">
                <div class="text-secondary small fw-bold text-uppercase mb-1">{{ t('successful_requests') }}</div>
                <div class="fs-2 fw-bold text-success">{{ dashboardSummary?.metrics.success_requests || 0 }}</div>
                <div class="text-muted small mt-1">{{ t('successful_requests_desc') }}</div>
              </div>
            </div>
            <div class="col-md-4">
              <div class="card border-0 shadow-sm p-3">
                <div class="text-secondary small fw-bold text-uppercase mb-1">{{ t('client_server_errors') }}</div>
                <div class="fs-2 fw-bold text-danger">
                  {{ (dashboardSummary?.metrics.client_errors || 0) + (dashboardSummary?.metrics.server_errors || 0) }}
                </div>
                <div class="text-muted small mt-1">{{ t('client_server_errors_desc') }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- API Tester Modal -->
    <div
      v-if="testModal.show"
      class="modal modal-blur fade show d-block"
      style="background: rgba(0,0,0,0.5);"
      tabindex="-1"
    >
      <div class="modal-dialog modal-lg modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">
              <span :class="getMethodBadgeClass(testModal.endpoint.method)" class="badge me-2">
                {{ testModal.endpoint.method }}
              </span>
              {{ testModal.endpoint.path }}
            </h5>
            <button type="button" class="btn-close" @click="testModal.show = false"></button>
          </div>
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label">{{ t('api_key_label') }}</label>
              <input
                v-model="testModal.apiKey"
                type="text"
                class="form-control font-monospace"
                placeholder="mer_pk_..."
              />
              <div class="form-hint text-muted">{{ t('api_key_hint') }}</div>
            </div>

            <div v-if="['POST', 'PUT', 'PATCH'].includes(testModal.endpoint.method)" class="mb-3">
              <label class="form-label">{{ t('request_payload') }}</label>
              <textarea
                v-model="testModal.body"
                rows="5"
                class="form-control font-monospace"
                placeholder="{}"
              ></textarea>
            </div>

            <div v-if="testModal.response" class="mb-3">
              <label class="form-label d-flex justify-content-between">
                <span>{{ t('response_result') }}</span>
                <span class="badge bg-success" v-if="testModal.response.status >= 200 && testModal.response.status < 300">
                  HTTP {{ testModal.response.status }} OK
                </span>
                <span class="badge bg-danger" v-else>
                  HTTP {{ testModal.response.status }}
                </span>
              </label>
              <pre class="bg-dark text-white p-3 rounded font-monospace small" style="max-height: 250px; overflow: auto;">{{ JSON.stringify(testModal.response, null, 2) }}</pre>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="testModal.show = false">{{ t('close') }}</button>
            <button
              type="button"
              class="btn btn-primary"
              :disabled="testModal.loading"
              @click="executeApiTest"
            >
              <span v-if="testModal.loading"><div class="spinner-border spinner-border-sm me-1"></div> {{ t('calling_api') }}</span>
              <span v-else><i class="ti ti-send me-1"></i> {{ t('send_request') }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, onMounted } from 'vue';
import { useMerApi } from '../services/MerApiClient';
import type {
  DashboardSummary,
  MerApiEndpoint,
  Store,
  AffiliateCommission,
  AffiliateStats,
  MediaFile,
} from '../types/mer-api';
import { t } from '../services/i18n';
import MerStatCard from './MerStatCard.vue';
import MerTabs from './MerTabs.vue';
import MerTable from './MerTable.vue';
import MerSelect from './MerSelect.vue';
import MerButton from './MerButton.vue';

const api = useMerApi();

const activeTab = ref<'hub' | 'endpoints' | 'stores' | 'affiliate' | 'media' | 'metrics'>('hub');
const searchQuery = ref('');
const selectedMethod = ref('');
const selectedGroup = ref('');
const hubSearch = ref('');

const dashboardSummary = shallowRef<DashboardSummary | null>(null);
const endpoints = shallowRef<MerApiEndpoint[]>([]);
const stores = shallowRef<Store[]>([]);
const commissions = shallowRef<AffiliateCommission[]>([]);
const affiliateStats = shallowRef<AffiliateStats | null>(null);
const mediaFiles = shallowRef<MediaFile[]>([]);

const selectedFile = ref<File | null>(null);
const isUploading = ref(false);

const testModal = ref({
  show: false,
  endpoint: {} as MerApiEndpoint,
  apiKey: '',
  body: '',
  loading: false,
  response: null as any,
});

const navTabs = computed(() => [
  { key: 'hub', label: t('tab_ecommerce_hub', 'E-Commerce Hub (13 Phân Hệ)'), icon: 'ti ti-layout-grid' },
  { key: 'endpoints', label: `RESTful APIs (${endpoints.value.length} Endpoints)`, icon: 'ti ti-list-details' },
  { key: 'stores', label: `Marketplace Stores (${stores.value.length})`, icon: 'ti ti-building-store' },
  { key: 'affiliate', label: 'MER Affiliate', icon: 'ti ti-coin' },
  { key: 'media', label: `Media & Upload (${mediaFiles.value.length})`, icon: 'ti ti-photo' },
  { key: 'metrics', label: 'Metrics & Server Health', icon: 'ti ti-activity' },
]);

const hubList = computed(() => [
  { id: 'products', name: t('products', 'Sản phẩm'), icon: 'ti ti-box', color: 'blue', url: '/admin/ecommerce/products', description: t('products_desc', 'Quản lý toàn bộ danh mục sản phẩm, biến thể và giá bán.') },
  { id: 'categories', name: t('categories', 'Danh mục sản phẩm'), icon: 'ti ti-category', color: 'purple', url: '/admin/ecommerce/product-categories', description: t('categories_desc', 'Cây phân cấp danh mục đa tầng và tối ưu hóa SEO.') },
  { id: 'attributes', name: t('attributes', 'Thuộc tính & Biến thể'), icon: 'ti ti-adjustments-horizontal', color: 'cyan', url: '/admin/ecommerce/product-attribute-sets', description: t('attributes_desc', 'Bộ thuộc tính (màu sắc, kích thước, dung lượng) cho sản phẩm.') },
  { id: 'reviews', name: t('reviews', 'Đánh giá sản phẩm'), icon: 'ti ti-star', color: 'yellow', url: '/admin/ecommerce/reviews', description: t('reviews_desc', 'Nhận xét và xếp hạng sao từ người mua hàng.') },
  { id: 'customers', name: t('customers', 'Khách hàng'), icon: 'ti ti-users', color: 'green', url: '/admin/ecommerce/customers', description: t('customers_desc', 'Danh sách tài khoản khách hàng, lịch sử mua sắm và liên hệ.') },
  { id: 'discounts', name: t('discounts', 'Khuyến mãi & Voucher'), icon: 'ti ti-ticket', color: 'orange', url: '/admin/ecommerce/discounts', description: t('discounts_desc', 'Mã giảm giá, coupon ưu đãi và các chương trình khuyến mại.') },
  { id: 'invoices', name: t('invoices', 'Hóa đơn bán hàng'), icon: 'ti ti-file-certificate', color: 'teal', url: '/admin/ecommerce/invoices', description: t('invoices_desc', 'Chứng từ hóa đơn điện tử phục vụ hạch toán kế toán.') },
  { id: 'returns', name: t('returns', 'Trả hàng & Hoàn tiền'), icon: 'ti ti-receipt-refund', color: 'red', url: '/admin/ecommerce/order-returns', description: t('returns_desc', 'Yêu cầu hoàn trả, đổi hàng và giải quyết khiếu nại.') },
  { id: 'payments', name: t('payments', 'Cổng thanh toán'), icon: 'ti ti-credit-card', color: 'indigo', url: '/admin/payments/methods', description: t('payments_desc', 'Cấu hình cổng VNPAY, Momo, chuyển khoản ngân hàng và COD.') },
  { id: 'shipping', name: t('shipping', 'Vận chuyển & Phí giao'), icon: 'ti ti-truck', color: 'lime', url: '/admin/ecommerce/settings/shipping', description: t('shipping_desc', 'Đơn vị vận chuyển, bảng cước và khu vực giao nhận hàng.') },
  { id: 'users', name: t('users', 'Nhân sự & Quản trị'), icon: 'ti ti-user-check', color: 'dark', url: '/admin/system/users', description: t('users_desc', 'Tài khoản quản trị viên và phân quyền nhân viên vận hành.') },
  { id: 'ecommerce', name: t('ecommerce_settings', 'Cấu hình Cửa hàng'), icon: 'ti ti-building-store', color: 'pink', url: '/admin/ecommerce/settings', description: t('ecommerce_settings_desc', 'Thiết lập thông tin thương hiệu, tiền tệ, email và kho hàng.') },
  { id: 'report', name: t('report', 'Báo cáo & Phân tích'), icon: 'ti ti-report-analytics', color: 'azure', url: '/admin/ecommerce/reports', description: t('report_desc', 'Báo cáo tổng hợp doanh thu, lượng bán và tăng trưởng theo kỳ.') },
]);

const filteredHubList = computed(() => {
  if (!hubSearch.value.trim()) return hubList.value;
  const q = hubSearch.value.toLowerCase().trim();
  return hubList.value.filter(m => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || m.description.toLowerCase().includes(q));
});

const methodOptions = computed(() => [
  { value: '', label: t('all_methods', 'Tất cả Method') },
  { value: 'GET', label: 'GET' },
  { value: 'POST', label: 'POST' },
  { value: 'PUT', label: 'PUT' },
  { value: 'DELETE', label: 'DELETE' },
]);

const groups = computed(() => {
  const set = new Set<string>();
  endpoints.value.forEach((ep) => {
    if (ep.group) set.add(ep.group);
  });
  return Array.from(set).sort();
});

const groupOptions = computed(() => [
  { value: '', label: t('all_groups', 'Tất cả Nhóm') },
  ...groups.value.map(g => ({ value: g, label: g })),
]);

const filteredEndpoints = computed(() => {
  return endpoints.value.filter((ep) => {
    const matchSearch =
      !searchQuery.value ||
      ep.path.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      ep.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      ep.group.toLowerCase().includes(searchQuery.value.toLowerCase());

    const matchMethod = !selectedMethod.value || ep.method === selectedMethod.value;
    const matchGroup = !selectedGroup.value || ep.group === selectedGroup.value;

    return matchSearch && matchMethod && matchGroup;
  });
});

function getMethodBadgeClass(method: string): string {
  switch (method) {
    case 'GET': return 'bg-blue text-white';
    case 'POST': return 'bg-green text-white';
    case 'PUT': return 'bg-warning text-dark';
    case 'DELETE': return 'bg-danger text-white';
    default: return 'bg-secondary text-white';
  }
}

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);
}

async function loadSummary() {
  const res = await api.getAdminSummary();
  if (res.status === 'success' && res.data) {
    dashboardSummary.value = res.data;
    if (res.data.metrics?.default_api_key) {
      testModal.value.apiKey = res.data.metrics.default_api_key;
      api.setApiKey(res.data.metrics.default_api_key);
    }
  }
}

async function loadEndpoints() {
  const res = await api.getEndpoints();
  if (res.status === 'success' && res.data) {
    endpoints.value = res.data;
  }
}

async function loadStores() {
  const res = await api.getStores();
  if (res.status === 'success' && res.data) {
    stores.value = res.data;
  }
}

async function loadCommissions() {
  const res = await api.getCommissions();
  if (res.status === 'success' && res.data) {
    commissions.value = res.data;
  }
  const statRes = await api.getAffiliateStats();
  if (statRes.status === 'success' && statRes.data) {
    affiliateStats.value = statRes.data;
  }
}

async function updateStatus(id: number, status: string) {
  await api.updateCommissionStatus(id, status);
  await loadCommissions();
}

async function loadMediaFiles() {
  const res = await api.getMediaFiles();
  if (res.status === 'success' && res.data) {
    mediaFiles.value = res.data;
  }
}

function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    selectedFile.value = input.files[0];
  }
}

async function uploadCurrentFile() {
  if (!selectedFile.value) return;
  isUploading.value = true;
  try {
    const res = await api.uploadMedia(selectedFile.value);
    if (res.status === 'success') {
      selectedFile.value = null;
      await loadMediaFiles();
    }
  } finally {
    isUploading.value = false;
  }
}

function openTestModal(ep: MerApiEndpoint) {
  testModal.value = {
    show: true,
    endpoint: ep,
    apiKey: testModal.value.apiKey || api.getApiKey(),
    body: ep.response_sample ? JSON.stringify(ep.response_sample, null, 2) : '',
    loading: false,
    response: null,
  };
}

async function executeApiTest() {
  testModal.value.loading = true;
  testModal.value.response = null;
  const ep = testModal.value.endpoint;
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (testModal.value.apiKey) {
    headers['X-API-KEY'] = testModal.value.apiKey;
    headers['Authorization'] = `Bearer ${testModal.value.apiKey}`;
  }

  const opts: RequestInit = { method: ep.method, headers };
  if (['POST', 'PUT', 'PATCH'].includes(ep.method) && testModal.value.body) {
    headers['Content-Type'] = 'application/json';
    opts.body = testModal.value.body;
  }

  try {
    const res = await fetch('/api/v2' + ep.path, opts);
    const json = await res.json();
    testModal.value.response = { status: res.status, data: json };
  } catch (err: any) {
    testModal.value.response = { status: 500, error: err?.message || t('network_error') };
  } finally {
    testModal.value.loading = false;
  }
}

onMounted(() => {
  loadSummary();
  loadEndpoints();
  loadStores();
  loadCommissions();
  loadMediaFiles();
});
</script>

<style scoped>
.mer-vue-app {
  width: 100%;
}
.rotate {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.mer-hub-card {
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
  background-color: #ffffff;
}
.mer-hub-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06) !important;
  border-color: #206bc4 !important;
}
.text-truncate-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
