<template>
    <div class="mer-promotions-page">
        <!-- Top Stats Row chuẩn MER Style -->
        <div class="row g-3 mb-4">
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-danger border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Tổng Mã Coupon</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-danger">{{ discounts.length }}</h3>
                        <span class="badge bg-danger-subtle text-danger p-2 rounded-circle">
                            <i class="ti ti-ticket fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-warning border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Chiến Dịch Flash Sale</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-warning">{{ flashSales.length }}</h3>
                        <span class="badge bg-warning-subtle text-warning p-2 rounded-circle">
                            <i class="ti ti-bolt fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-success border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Đang Có Hiệu Lực</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-success">{{ activeCouponsCount }}</h3>
                        <span class="badge bg-success-subtle text-success p-2 rounded-circle">
                            <i class="ti ti-circle-check fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-primary border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Tổng Lượt Sử Dụng</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-primary">{{ totalUsedCoupons }}</h3>
                        <span class="badge bg-primary-subtle text-primary p-2 rounded-circle">
                            <i class="ti ti-chart-arrows-vertical fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Main Card Navigation Tabs -->
        <div class="card mb-4 border-0 shadow-sm">
            <div class="card-header bg-white border-bottom p-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <ul class="nav nav-pills card-header-pills m-0">
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === 'coupons' }"
                            @click="activeTab = 'coupons'"
                        >
                            <i class="ti ti-ticket me-1"></i> Mã Coupon Khuyến Mãi ({{ discounts.length }})
                        </button>
                    </li>
                    <li class="nav-item">
                        <button
                            type="button"
                            class="nav-link fw-semibold px-3 py-2"
                            :class="{ active: activeTab === 'flash_sales' }"
                            @click="activeTab = 'flash_sales'"
                        >
                            <i class="ti ti-bolt me-1"></i> Flash Sale Giờ Vàng ({{ flashSales.length }})
                        </button>
                    </li>
                </ul>

                <div class="d-flex align-items-center gap-2">
                    <button
                        type="button"
                        class="btn btn-outline-secondary btn-sm"
                        @click="fetchData"
                        :disabled="loading"
                    >
                        <i class="ti ti-refresh me-1" :class="{ 'ti-spin': loading }"></i>Làm mới
                    </button>
                    <button
                        type="button"
                        class="btn btn-danger btn-sm text-white px-3 shadow-sm d-flex align-items-center gap-1"
                        @click="openCreateModal"
                    >
                        <i class="ti ti-plus fs-4"></i>
                        <span>Tạo Mã Coupon Mới</span>
                    </button>
                </div>
            </div>

            <!-- Tab 1: Danh Sách Mã Coupon Khuyến Mãi -->
            <div v-if="activeTab === 'coupons'" class="card-body p-0">
                <div class="table-responsive">
                    <table class="table table-vcenter table-hover table-striped mb-0">
                        <thead class="table-light text-secondary small text-uppercase">
                            <tr>
                                <th style="width: 250px;">Mã Coupon & Tiêu Đề</th>
                                <th style="width: 180px;">Mức Khuyến Mãi</th>
                                <th style="width: 200px;">Tiến Độ Sử Dụng</th>
                                <th style="width: 220px;">Thời Gian Hiệu Lực</th>
                                <th class="text-center" style="width: 120px;">Trạng Thái</th>
                                <th class="text-end" style="width: 100px;">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="loading && discounts.length === 0">
                                <td colspan="6" class="text-center py-5 text-secondary">
                                    <i class="ti ti-loader ti-spin fs-2 text-danger d-block mb-2"></i>
                                    Đang tải danh sách mã giảm giá...
                                </td>
                            </tr>
                            <tr v-else-if="discounts.length === 0">
                                <td colspan="6" class="text-center py-5 text-secondary">
                                    <i class="ti ti-ticket-off fs-1 text-muted d-block mb-2"></i>
                                    Chưa có mã giảm giá nào. Hãy tạo mã đầu tiên!
                                </td>
                            </tr>
                            <tr v-for="d in discounts" :key="d.id" class="align-middle">
                                <td>
                                    <div class="d-flex align-items-center gap-2">
                                        <div class="px-2 py-1 bg-danger-subtle text-danger border border-danger-subtle rounded font-monospace fw-bold fs-6 user-select-all">
                                            {{ d.code }}
                                        </div>
                                    </div>
                                    <div class="small text-dark fw-semibold mt-1">{{ d.title }}</div>
                                </td>
                                <td>
                                    <div class="fw-bold text-danger fs-5">
                                        {{ d.type_option === 'percentage' ? `-${d.value}%` : `-${formatCurrency(d.value)} ₫` }}
                                    </div>
                                    <div v-if="d.min_order_price > 0" class="text-muted small">
                                        Đơn tối thiểu: {{ formatCurrency(d.min_order_price) }} ₫
                                    </div>
                                </td>
                                <td>
                                    <div class="d-flex justify-content-between small text-muted mb-1">
                                        <span>Đã dùng: <strong>{{ d.total_used || 0 }}</strong></span>
                                        <span>Tối đa: <strong>{{ d.quantity ? d.quantity : 'Không giới hạn' }}</strong></span>
                                    </div>
                                    <div v-if="d.quantity" class="progress" style="height: 6px;">
                                        <div
                                            class="progress-bar bg-danger"
                                            :style="{ width: `${Math.min(100, Math.round(((d.total_used || 0) / d.quantity) * 100))}%` }"
                                        ></div>
                                    </div>
                                </td>
                                <td>
                                    <div class="small">
                                        <div class="text-muted">Bắt đầu: {{ formatDate(d.start_date) }}</div>
                                        <div :class="{ 'text-danger fw-bold': isExpired(d.end_date) }">
                                            Hết hạn: {{ d.end_date ? formatDate(d.end_date) : 'Vô thời hạn' }}
                                        </div>
                                    </div>
                                </td>
                                <td class="text-center">
                                    <span
                                        class="badge rounded-pill px-2 py-1"
                                        :class="!isExpired(d.end_date) ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'"
                                    >
                                        {{ !isExpired(d.end_date) ? 'Đang kích hoạt' : 'Đã hết hạn' }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <div class="mer-actions-wrapper">
                                        <button
                                            type="button"
                                            class="mer-btn-action text-danger bg-danger-subtle border-danger-subtle"
                                            title="Xóa coupon này"
                                            @click="deleteDiscount(d)"
                                        >
                                            <i class="ti ti-trash"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Tab 2: Danh Sách Flash Sales -->
            <div v-if="activeTab === 'flash_sales'" class="card-body p-4 bg-light-subtle">
                <div v-if="flashSales.length === 0" class="card p-5 text-center bg-white shadow-sm border-0">
                    <div class="text-muted mb-3"><i class="ti ti-bolt-off fs-1"></i></div>
                    <h4 class="fw-bold">Chưa có chiến dịch Flash Sale nào</h4>
                    <p class="text-secondary small">Chiến dịch Flash Sale áp dụng giảm giá giờ vàng theo khung giờ giới hạn.</p>
                </div>

                <div v-else class="row g-3">
                    <div v-for="fs in flashSales" :key="fs.id" class="col-12 col-md-6 col-xl-4">
                        <div class="card shadow-sm border-0 h-100 rounded-3 border-top border-4 border-warning bg-white">
                            <div class="card-body p-3">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <h5 class="fw-bold text-dark mb-0 d-flex align-items-center gap-1">
                                        <i class="ti ti-bolt text-warning fs-3"></i>
                                        <span>{{ fs.name }}</span>
                                    </h5>
                                    <span class="badge" :class="fs.status === 'published' ? 'bg-success' : 'bg-secondary'">
                                        {{ fs.status === 'published' ? 'Kích hoạt' : 'Bản nháp' }}
                                    </span>
                                </div>

                                <div class="p-2 rounded bg-light-subtle border small text-muted mb-3">
                                    <div><i class="ti ti-calendar me-1"></i>Hạn chót: <strong>{{ formatDate(fs.end_date) }}</strong></div>
                                    <div><i class="ti ti-package me-1"></i>Sản phẩm tham gia: <strong>{{ fs.products_count || 0 }} SP</strong></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Modal Tạo Mã Coupon Mới Chuẩn MER -->
        <div v-if="showModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px);">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content shadow-lg border-0 rounded-3">
                    <div class="modal-header border-bottom bg-light-subtle p-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-danger text-white p-2 rounded-2">
                                <i class="ti ti-ticket fs-4"></i>
                            </span>
                            <h5 class="modal-title fw-bold text-dark mb-0">Tạo Mã Giảm Giá Coupon Mới</h5>
                        </div>
                        <button type="button" class="btn-close" @click="showModal = false"></button>
                    </div>
                    <div class="modal-body p-4">
                        <form @submit.prevent="saveDiscount">
                            <div class="mb-3">
                                <label class="form-label required fw-bold small text-uppercase text-secondary">Tên Chiến Dịch Khuyến Mãi</label>
                                <input
                                    v-model="form.title"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ví dụ: Giảm giá ngày hội MER, Deal tri ân 20%..."
                                    required
                                />
                            </div>

                            <div class="mb-3">
                                <label class="form-label required fw-bold small text-uppercase text-secondary">Mã Coupon (Code Khách Nhập)</label>
                                <input
                                    v-model="form.code"
                                    type="text"
                                    class="form-control font-monospace text-uppercase fw-bold fs-5 text-danger"
                                    placeholder="MER10, FREESHIP, DISCOUNT50K..."
                                    required
                                />
                            </div>

                            <div class="row g-3 mb-3">
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Hình Thức Giảm</label>
                                    <select v-model="form.type_option" class="form-select">
                                        <option value="percentage">Phần Trăm (%)</option>
                                        <option value="amount">Số Tiền (VNĐ)</option>
                                    </select>
                                </div>
                                <div class="col-6">
                                    <label class="form-label required fw-bold small text-uppercase text-secondary">Mức Giảm</label>
                                    <input
                                        v-model.number="form.value"
                                        type="number"
                                        class="form-control"
                                        placeholder="10 hoặc 50000"
                                        required
                                        min="0"
                                    />
                                </div>
                            </div>

                            <div class="row g-3 mb-3">
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Đơn Hàng Tối Thiểu</label>
                                    <input
                                        v-model.number="form.min_order_price"
                                        type="number"
                                        class="form-control"
                                        placeholder="0 nếu không yêu cầu"
                                        min="0"
                                    />
                                </div>
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Giới Hạn Lượt Dùng</label>
                                    <input
                                        v-model.number="form.quantity"
                                        type="number"
                                        class="form-control"
                                        placeholder="Để trống nếu không giới hạn"
                                        min="1"
                                    />
                                </div>
                            </div>

                            <div class="row g-3 mb-3">
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Ngày Bắt Đầu</label>
                                    <input v-model="form.start_date" type="date" class="form-control" />
                                </div>
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Ngày Hết Hạn</label>
                                    <input v-model="form.end_date" type="date" class="form-control" />
                                </div>
                            </div>

                            <div class="d-flex justify-content-end gap-2 pt-3 border-top mt-4">
                                <button type="button" class="btn btn-secondary btn-sm px-3" @click="showModal = false">Hủy bỏ</button>
                                <button type="submit" class="btn btn-danger btn-sm text-white px-4 fw-semibold shadow-sm" :disabled="saving">
                                    <i v-if="saving" class="ti ti-loader ti-spin me-1"></i>Lưu Mã Giảm Giá
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';

interface DiscountItem {
    id: number;
    title: string;
    code: string;
    type_option: string;
    value: number;
    min_order_price?: number;
    quantity?: number;
    total_used?: number;
    start_date?: string;
    end_date?: string;
}

interface FlashSaleItem {
    id: number;
    name: string;
    status: string;
    end_date?: string;
    products_count?: number;
}

const props = defineProps<{
    meta?: Record<string, unknown>;
    data?: {
        discounts?: DiscountItem[];
        flash_sales?: FlashSaleItem[];
    };
}>();

const activeTab = ref<'coupons' | 'flash_sales'>('coupons');
const loading = ref(false);
const saving = ref(false);
const discounts = ref<DiscountItem[]>(props.data?.discounts || []);
const flashSales = ref<FlashSaleItem[]>(props.data?.flash_sales || []);

const showModal = ref(false);

const form = reactive({
    title: '',
    code: '',
    type_option: 'percentage',
    value: 10,
    min_order_price: 0,
    quantity: undefined as number | undefined,
    start_date: new Date().toISOString().slice(0, 10),
    end_date: '',
});

const activeCouponsCount = computed(() => {
    const now = new Date();
    return discounts.value.filter((d) => {
        if (d.end_date && new Date(d.end_date) < now) return false;
        if (d.quantity && (d.total_used || 0) >= d.quantity) return false;
        return true;
    }).length;
});

const totalUsedCoupons = computed(() =>
    discounts.value.reduce((acc, d) => acc + (d.total_used || 0), 0),
);

function formatCurrency(val: number) {
    return new Intl.NumberFormat('vi-VN').format(val || 0);
}

function formatDate(dateStr?: string) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('vi-VN');
}

function isExpired(dateStr?: string) {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
}

async function fetchData() {
    loading.value = true;
    try {
        const res = await fetch('/admin/mer/promotions/data', {
            headers: { Accept: 'application/json' },
        });
        const json = await res.json();
        if (!json.error && json.data) {
            discounts.value = json.data.discounts || [];
            flashSales.value = json.data.flash_sales || [];
        }
    } catch (e) {
        console.error('Lỗi nạp khuyến mãi:', e);
    } finally {
        loading.value = false;
    }
}

function openCreateModal() {
    form.title = '';
    form.code = '';
    form.type_option = 'percentage';
    form.value = 10;
    form.min_order_price = 0;
    form.quantity = undefined;
    form.start_date = new Date().toISOString().slice(0, 10);
    form.end_date = '';
    showModal.value = true;
}

async function saveDiscount() {
    saving.value = true;
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/mer/promotions/discount/store', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify(form),
        });
        const json = await res.json();
        if (!json.error) {
            showModal.value = false;
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi lưu mã giảm giá!');
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    } finally {
        saving.value = false;
    }
}

async function deleteDiscount(d: DiscountItem) {
    if (!confirm(`Bạn có chắc muốn xóa mã giảm giá "${d.code}"?`)) return;
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch(`/admin/mer/promotions/discount/${d.id}/delete`, {
            method: 'DELETE',
            headers: { Accept: 'application/json', 'X-CSRF-TOKEN': token },
        });
        const json = await res.json();
        if (!json.error) {
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi xóa!');
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    }
}

onMounted(() => {
    if (discounts.value.length === 0) {
        fetchData();
    }
});
</script>
