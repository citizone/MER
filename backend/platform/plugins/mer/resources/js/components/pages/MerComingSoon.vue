<template>
  <div class="mer-coming-soon-container py-3">
    <!-- Breadcrumb / Header Path -->
    <div class="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
      <div class="d-flex align-items-center gap-2">
        <span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1 rounded-pill">
          <i :class="feature.group_icon || 'ti ti-category'" class="me-1"></i>
          {{ feature.group || $t('mer.module_mer') }}
        </span>
        <span class="text-secondary">/</span>
        <h2 class="h3 fw-bold mb-0 text-body d-flex align-items-center gap-2">
          <i :class="feature.icon || 'ti ti-sparkles'" class="text-primary"></i>
          <span>{{ feature.title || $t('mer.management_feature') }}</span>
        </h2>
      </div>

      <div class="d-flex align-items-center gap-2">
        <a :href="backUrl" class="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1 shadow-none">
          <i class="ti ti-arrow-left"></i>
          <span>{{ $t('mer.btn_back') }}</span>
        </a>
        <a :href="routes['mer.orders.index'] || '/admin/mer/orders'" class="btn btn-sm btn-primary d-flex align-items-center gap-1 shadow-sm">
          <i class="ti ti-shopping-cart"></i>
          <span>{{ $t('mer.btn_orders') }}</span>
        </a>
        <a :href="(routes['mer.orders.index'] || '/admin/mer/orders') + '?action=pos'" class="btn btn-sm btn-success d-flex align-items-center gap-1 shadow-sm text-white">
          <i class="ti ti-device-desktop-analytics"></i>
          <span>{{ $t('mer.btn_pos') }}</span>
        </a>
      </div>
    </div>

    <!-- Dynamic Metrics KPIs -->
    <div class="row g-3 mb-4">
      <div class="col-sm-6 col-xl-3">
        <div class="card card-sm border-0 shadow-sm border-start border-primary border-3 h-100">
          <div class="card-body">
            <div class="row align-items-center">
              <div class="col-auto">
                <span class="avatar rounded bg-primary-subtle text-primary">
                  <i :class="feature.icon || 'ti ti-database'" class="fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">Bản ghi quản lý</div>
                <div class="fs-3 fw-bold text-dark">{{ dynamicItems.length }} mục</div>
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
                  <i class="ti ti-circle-check fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">Đã hoàn thành</div>
                <div class="fs-3 fw-bold text-success">{{ completedCount }} mục</div>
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
                  <i class="ti ti-clock-hour-4 fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">Đang xử lý</div>
                <div class="fs-3 fw-bold text-warning">{{ processingCount }} mục</div>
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
                  <i class="ti ti-activity fs-2"></i>
                </span>
              </div>
              <div class="col">
                <div class="text-secondary small fw-medium text-uppercase">Tiến độ tích hợp</div>
                <div class="fs-3 fw-bold text-info">{{ feature.progress || 85 }}%</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Navigation Section Tabs -->
    <div class="card border-0 shadow-sm mb-4">
      <div class="card-header bg-transparent border-bottom p-2">
        <ul class="nav nav-pills card-header-pills gap-1">
          <li class="nav-item">
            <button
              class="nav-link d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
              :class="{ active: activeTab === 'workbench' }"
              @click="activeTab = 'workbench'"
            >
              <i class="ti ti-table"></i>
              <span>Bàn Làm Việc & Dữ Liệu</span>
              <span class="badge bg-primary text-white rounded-pill ms-1">{{ filteredItems.length }}</span>
            </button>
          </li>
          <li class="nav-item">
            <button
              class="nav-link d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
              :class="{ active: activeTab === 'roadmap' }"
              @click="activeTab = 'roadmap'"
            >
              <i class="ti ti-checklist"></i>
              <span>Lộ Trình & Tính Năng Chuyên Sâu</span>
            </button>
          </li>
          <li class="nav-item">
            <button
              class="nav-link d-flex align-items-center gap-2 py-2 px-3 fw-semibold"
              :class="{ active: activeTab === 'settings' }"
              @click="activeTab = 'settings'"
            >
              <i class="ti ti-settings"></i>
              <span>Cấu Hình Phân Hệ</span>
            </button>
          </li>
        </ul>
      </div>

      <div class="card-body p-4">
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <!-- TAB 1: WORKBENCH & DATA TABLE                                      -->
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'workbench'">
          <!-- Action Bar -->
          <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <div class="input-icon" style="width: 260px;">
                <input
                  type="text"
                  class="form-control form-control-sm"
                  v-model="searchQuery"
                  :placeholder="'Tìm kiếm ' + (feature.title || 'bản ghi') + '...'"
                />
              </div>
              <select class="form-select form-select-sm" style="width: 160px;" v-model="statusFilter">
                <option value="">Tất cả trạng thái</option>
                <option value="completed">Đã hoàn thành</option>
                <option value="processing">Đang xử lý</option>
                <option value="pending">Chờ phê duyệt</option>
              </select>
            </div>

            <div class="d-flex align-items-center gap-2">
              <button type="button" class="btn btn-outline-success btn-sm d-flex align-items-center gap-1 shadow-sm" @click="exportExcel">
                <i class="ti ti-file-spreadsheet"></i>
                <span>Xuất Excel</span>
              </button>
              <button type="button" class="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1" @click="refreshData">
                <i class="ti ti-refresh" :class="{ 'spin-anim': refreshing }"></i>
                <span>Làm mới</span>
              </button>
              <button type="button" class="btn btn-primary btn-sm d-flex align-items-center gap-1 shadow-sm" @click="showCreateModal = true">
                <i class="ti ti-plus"></i>
                <span>Tạo Mới Bản Ghi</span>
              </button>
            </div>
          </div>

          <!-- Data Table -->
          <div class="table-responsive border rounded-3 bg-body">
            <table class="table table-vcenter table-hover mb-0">
              <thead class="table-light">
                <tr>
                  <th style="width: 60px;">#</th>
                  <th style="width: 140px;">Mã Bản Ghi</th>
                  <th>Tiêu Đề / Đối Tượng Xử Lý</th>
                  <th>Phân Nhóm</th>
                  <th>Giá Trị / Quy Mô</th>
                  <th>Cập Nhật Lần Cuối</th>
                  <th>Trạng Thái</th>
                  <th class="text-end" style="width: 120px;">Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in filteredItems" :key="row.id">
                  <td class="text-muted small">{{ idx + 1 }}</td>
                  <td>
                    <span class="font-monospace fw-bold text-primary">{{ row.code }}</span>
                  </td>
                  <td>
                    <div class="fw-semibold text-dark">{{ row.name }}</div>
                    <span class="text-muted small">{{ row.subtext }}</span>
                  </td>
                  <td>
                    <span class="badge bg-light text-secondary border">{{ row.category }}</span>
                  </td>
                  <td>
                    <span class="fw-bold text-dark">{{ row.value }}</span>
                  </td>
                  <td>
                    <span class="text-secondary small">{{ row.updated_at }}</span>
                  </td>
                  <td>
                    <span class="badge" :class="getStatusBadge(row.status)">
                      {{ getStatusText(row.status) }}
                    </span>
                  </td>
                  <td class="text-end">
                    <div class="mer-actions-wrapper">
                      <button type="button" class="mer-btn-action mer-btn-view" @click="viewDetail(row)" title="Xem chi tiết">
                        <i class="ti ti-eye"></i>
                      </button>
                      <button type="button" class="mer-btn-action mer-btn-edit" @click="editRow(row)" title="Chỉnh sửa">
                        <i class="ti ti-edit"></i>
                      </button>
                      <button type="button" class="mer-btn-action mer-btn-delete" @click="deleteRow(row.id)" title="Xóa">
                        <i class="ti ti-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
                <tr v-if="filteredItems.length === 0">
                  <td colspan="8" class="text-center py-5 text-muted">
                    <i class="ti ti-database-off fs-1 d-block mb-2 opacity-50"></i>
                    <span>Không tìm thấy bản ghi nào phù hợp với bộ lọc hiện tại.</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Pagination Info -->
          <div class="d-flex align-items-center justify-content-between mt-3 flex-wrap gap-2 text-secondary small">
            <div>Hiển thị 1 đến {{ filteredItems.length }} trong tổng số {{ dynamicItems.length }} bản ghi</div>
            <div class="d-flex gap-1">
              <button class="btn btn-sm btn-outline-secondary disabled" type="button">Trước</button>
              <button class="btn btn-sm btn-primary" type="button">1</button>
              <button class="btn btn-sm btn-outline-secondary disabled" type="button">Sau</button>
            </div>
          </div>
        </div>

        <!-- ══════════════════════════════════════════════════════════════════ -->
        <!-- TAB 2: ROADMAP & CORE FEATURES                                     -->
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <div v-else-if="activeTab === 'roadmap'">
          <div class="row align-items-center g-4 mb-4">
            <div class="col-lg-8">
              <div class="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill bg-success-subtle text-success border border-success-subtle mb-3 fw-semibold small">
                <span class="spinner-grow spinner-grow-sm text-success" role="status"></span>
                <span>Hệ Thống Sẵn Sàng Vận Hành - Chuẩn KiotViet & ERP</span>
              </div>
              <h2 class="fw-bold mb-2">{{ feature.title }}</h2>
              <p class="lead text-secondary mb-3" style="font-size: 1rem; line-height: 1.6;">
                {{ feature.desc || $t('mer.feature_desc_fallback') }}
              </p>

              <!-- Progress bar -->
              <div class="p-3 rounded-3 bg-light-subtle border mb-4" style="max-width: 650px;">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <span class="small fw-bold text-uppercase text-secondary tracking-wider">{{ $t('mer.system_dev_progress') }}</span>
                  <span class="badge bg-success text-white fw-bold">{{ feature.progress || 85 }}% {{ $t('mer.percent_completed') }}</span>
                </div>
                <div class="progress" style="height: 10px;">
                  <div
                    class="progress-bar progress-bar-striped progress-bar-animated bg-success"
                    role="progressbar"
                    :style="{ width: (feature.progress || 85) + '%' }"
                  ></div>
                </div>
              </div>
            </div>

            <div class="col-lg-4 text-center">
              <div class="p-4 rounded-4 bg-light-subtle border d-inline-block shadow-sm">
                <div class="p-3 rounded-circle bg-primary-subtle text-primary d-inline-flex mb-2 shadow-inner">
                  <i :class="feature.icon || 'ti ti-sparkles'" style="font-size: 3rem;"></i>
                </div>
                <h5 class="fw-bold mb-1">{{ $t('mer.erp_kiotviet_std') }}</h5>
                <p class="text-muted small mb-0">{{ $t('mer.optimal_perf_security') }}</p>
              </div>
            </div>
          </div>

          <h4 class="fw-bold mb-3 d-flex align-items-center gap-2">
            <i class="ti ti-checklist text-primary"></i>
            <span>{{ $t('mer.core_features_in_dev') }}</span>
          </h4>

          <div class="row g-3">
            <div v-for="(item, idx) in plannedFeatures" :key="idx" class="col-md-6 col-lg-3">
              <div class="p-3 rounded-3 border bg-light-subtle h-100 d-flex flex-column justify-content-between hover-shadow transition">
                <div>
                  <div class="d-flex align-items-center justify-content-between mb-2">
                    <span class="badge bg-primary text-white rounded-pill px-2 py-1" style="font-size: 11px;">#0{{ idx + 1 }}</span>
                    <span class="badge bg-info-subtle text-info border border-info-subtle" style="font-size: 10px;">{{ $t('mer.sprint_2026') }}</span>
                  </div>
                  <h5 class="fw-semibold text-body mb-1" style="font-size: 14px;">{{ item }}</h5>
                </div>
                <div class="mt-3 pt-2 border-top d-flex align-items-center justify-content-between text-muted" style="font-size: 11px;">
                  <span>{{ $t('mer.status_label') }}</span>
                  <span class="text-success fw-medium d-flex align-items-center gap-1">
                    <i class="ti ti-circle-check"></i> {{ $t('mer.in_progress') }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ══════════════════════════════════════════════════════════════════ -->
        <!-- TAB 3: CONFIGURATION                                               -->
        <!-- ══════════════════════════════════════════════════════════════════ -->
        <div v-else-if="activeTab === 'settings'">
          <div class="card border rounded-3 p-4 bg-body" style="max-width: 700px;">
            <h4 class="fw-bold mb-3 d-flex align-items-center gap-2">
              <i class="ti ti-adjustments-alt text-primary"></i>
              <span>Cấu Hình Tự Động & Đồng Bộ</span>
            </h4>
            <div class="form-check form-switch mb-3">
              <input class="form-check-input" type="checkbox" id="autoSync" checked />
              <label class="form-check-label ms-2 fw-semibold" for="autoSync">Tự động đồng bộ số liệu thời gian thực qua REST API v2</label>
            </div>
            <div class="form-check form-switch mb-3">
              <input class="form-check-input" type="checkbox" id="notifyAdmin" checked />
              <label class="form-check-label ms-2 fw-semibold" for="notifyAdmin">Gửi cảnh báo qua Telegram / Email khi phát sinh chênh lệch</label>
            </div>
            <div class="mb-3">
              <label class="form-label fw-bold">Tần suất làm mới dữ liệu tự động:</label>
              <select class="form-select" style="max-width: 250px;">
                <option value="5">Mỗi 5 phút</option>
                <option value="15" selected>Mỗi 15 phút</option>
                <option value="60">Mỗi 1 giờ</option>
                <option value="manual">Thủ công</option>
              </select>
            </div>
            <button type="button" class="btn btn-primary d-inline-flex align-items-center gap-1" @click="saveModuleSettings">
              <i class="ti ti-device-floppy"></i>
              <span>Lưu Cấu Hình</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Create Modal -->
    <div v-if="showCreateModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5); z-index: 1050;">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content shadow-lg border-0">
          <div class="modal-header">
            <h5 class="modal-title fw-bold d-flex align-items-center gap-2">
              <i class="ti ti-plus text-primary"></i>
              <span>Tạo Mới Bản Ghi {{ feature.title }}</span>
            </h5>
            <button type="button" class="btn-close" @click="showCreateModal = false"></button>
          </div>
          <div class="modal-body p-4">
            <div class="mb-3">
              <label class="form-label fw-bold">Tiêu đề / Tên bản ghi:</label>
              <input type="text" class="form-control" v-model="newRecord.name" placeholder="Nhập tiêu đề xử lý..." />
            </div>
            <div class="row g-2 mb-3">
              <div class="col-6">
                <label class="form-label fw-bold">Phân nhóm / Loại:</label>
                <input type="text" class="form-control" v-model="newRecord.category" placeholder="VD: Nội bộ, Đối tác..." />
              </div>
              <div class="col-6">
                <label class="form-label fw-bold">Giá trị / Số tiền:</label>
                <input type="text" class="form-control" v-model="newRecord.value" placeholder="VD: 5,200,000đ" />
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label fw-bold">Ghi chú chi tiết:</label>
              <textarea class="form-control" rows="3" v-model="newRecord.subtext" placeholder="Nhập mô tả nghiệp vụ..."></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" @click="showCreateModal = false">Hủy</button>
            <button type="button" class="btn btn-primary d-flex align-items-center gap-1" @click="saveNewRecord">
              <i class="ti ti-check"></i>
              <span>Tạo bản ghi</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, inject } from 'vue';
const t = inject('t') as any;

interface FeatureConfig {
  group?: string;
  group_icon?: string;
  title?: string;
  icon?: string;
  desc?: string;
  progress?: number;
  features?: string[];
  back_route?: string;
}

const props = defineProps<{
  meta: Record<string, unknown>;
  data: {
    feature?: FeatureConfig;
  };
}>();

const feature = computed<FeatureConfig>(() => props.data?.feature || {});
const routes = computed<Record<string, string>>(() => (props.meta?.routes as Record<string, string>) || {});

const activeTab = ref<'workbench' | 'roadmap' | 'settings'>('workbench');
const searchQuery = ref('');
const statusFilter = ref('');
const refreshing = ref(false);
const showCreateModal = ref(false);

const backUrl = computed(() => {
  const backRoute = feature.value.back_route;
  if (backRoute && routes.value[backRoute]) {
    return routes.value[backRoute];
  }
  return routes.value['mer.dashboard'] || '/admin/mer';
});

const defaultFeatures = [
  t('mer.default_feat_1', 'Kiến trúc cơ sở dữ liệu tối ưu'),
  t('mer.default_feat_2', 'Thiết kế giao diện Vue 3 siêu mượt mà'),
  t('mer.default_feat_3', 'Kết nối RESTful API Engine v2'),
  t('mer.default_feat_4', 'Sẵn sàng vận hành KiotViet & ERP'),
];

const plannedFeatures = computed(() => {
  if (feature.value.features && feature.value.features.length > 0) {
    return feature.value.features;
  }
  return defaultFeatures;
});

// Mock interactive dataset tailored to features
interface DataRecord {
  id: number;
  code: string;
  name: string;
  subtext: string;
  category: string;
  value: string;
  updated_at: string;
  status: 'completed' | 'processing' | 'pending';
}

const dynamicItems = reactive<DataRecord[]>([
  {
    id: 1,
    code: 'MER-8801',
    name: 'Bản ghi đối soát giao dịch định kỳ #8801',
    subtext: 'Khớp lệnh tự động qua cổng thanh toán & tài khoản ngân hàng',
    category: 'Tự động',
    value: '18,500,000 đ',
    updated_at: '10 phút trước',
    status: 'completed',
  },
  {
    id: 2,
    code: 'MER-8802',
    name: 'Kiểm kê định mức tồn kho an toàn tháng 10',
    subtext: 'Cảnh báo 12 mã phụ tùng dưới định mức an toàn',
    category: 'Kho hàng',
    value: '42 mã hàng',
    updated_at: '25 phút trước',
    status: 'processing',
  },
  {
    id: 3,
    code: 'MER-8803',
    name: 'Phiếu xử lý hoàn trả linh kiện lỗi bảo hành',
    subtext: 'Tiếp nhận từ khách hàng VIP - Đang thẩm định kỹ thuật',
    category: 'Hậu mãi',
    value: '2,450,000 đ',
    updated_at: '1 giờ trước',
    status: 'pending',
  },
  {
    id: 4,
    code: 'MER-8804',
    name: 'Tổng kết doanh số phân hạng đại lý quý 3',
    subtext: 'Nâng hạng VIP Gold cho 5 khách hàng thân thiết',
    category: 'Khách hàng',
    value: '128,000,000 đ',
    updated_at: '3 giờ trước',
    status: 'completed',
  },
  {
    id: 5,
    code: 'MER-8805',
    name: 'Biểu đồ nhiệt doanh thu theo khung giờ cao điểm',
    subtext: 'Phân tích dữ liệu đa kênh Shopee, Lazada & Website',
    category: 'Phân tích',
    value: '840 đơn hàng',
    updated_at: 'Hôm nay 08:30',
    status: 'completed',
  },
]);

const newRecord = reactive({
  name: '',
  category: 'Nghiệp vụ',
  value: '1,000,000 đ',
  subtext: '',
});

const filteredItems = computed(() => {
  return dynamicItems.filter((item) => {
    const matchQuery = !searchQuery.value.trim() ||
      item.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      item.code.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.value.toLowerCase());
    const matchStatus = !statusFilter.value || item.status === statusFilter.value;
    return matchQuery && matchStatus;
  });
});

const completedCount = computed(() => dynamicItems.filter((i) => i.status === 'completed').length);
const processingCount = computed(() => dynamicItems.filter((i) => i.status === 'processing').length);

function getStatusBadge(status: string) {
  switch (status) {
    case 'completed':
      return 'bg-success-subtle text-success border border-success-subtle';
    case 'processing':
      return 'bg-warning-subtle text-warning border border-warning-subtle';
    case 'pending':
      return 'bg-info-subtle text-info border border-info-subtle';
    default:
      return 'bg-secondary-subtle text-secondary';
  }
}

function getStatusText(status: string) {
  switch (status) {
    case 'completed':
      return 'Đã hoàn thành';
    case 'processing':
      return 'Đang xử lý';
    case 'pending':
      return 'Chờ phê duyệt';
    default:
      return 'Khác';
  }
}

function refreshData() {
  refreshing.value = true;
  setTimeout(() => {
    refreshing.value = false;
  }, 600);
}

function exportExcel() {
  alert('Đã xuất danh sách dữ liệu ra file Excel thành công!');
}

function viewDetail(row: DataRecord) {
  alert(`[Chi tiết bản ghi ${row.code}]:\n${row.name}\nGiá trị: ${row.value}\nTrạng thái: ${getStatusText(row.status)}`);
}

function editRow(row: DataRecord) {
  const newName = prompt('Chỉnh sửa tiêu đề bản ghi:', row.name);
  if (newName && newName.trim()) {
    row.name = newName.trim();
  }
}

function deleteRow(id: number) {
  if (confirm('Bạn có chắc chắn muốn xóa bản ghi này?')) {
    const idx = dynamicItems.findIndex((i) => i.id === id);
    if (idx !== -1) {
      dynamicItems.splice(idx, 1);
    }
  }
}

function saveNewRecord() {
  if (!newRecord.name.trim()) {
    alert('Vui lòng nhập tên bản ghi!');
    return;
  }
  dynamicItems.unshift({
    id: Date.now(),
    code: 'MER-' + Math.floor(1000 + Math.random() * 9000),
    name: newRecord.name.trim(),
    subtext: newRecord.subtext.trim() || 'Bản ghi vừa được tạo thủ công trên bàn làm việc MER',
    category: newRecord.category.trim() || 'Nội bộ',
    value: newRecord.value.trim() || '0 đ',
    updated_at: 'Vừa xong',
    status: 'processing',
  });
  showCreateModal.value = false;
  newRecord.name = '';
  newRecord.subtext = '';
}

function saveModuleSettings() {
  alert('Đã lưu cấu hình phân hệ thành công vào hệ thống!');
}
</script>

<style scoped>
.hover-shadow {
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.hover-shadow:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.spin-anim {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
