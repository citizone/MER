<template>
    <div class="mer-products-page">
        <!-- Top Stats Row chuẩn MER Style -->
        <div class="row g-3 mb-4">
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-primary border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Tổng Số Sản Phẩm</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold">{{ pagination.total || 0 }}</h3>
                        <span class="badge bg-primary-subtle text-primary p-2 rounded-circle">
                            <i class="ti ti-building-store fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-success border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Còn Hàng Sẵn Sàng</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-success">{{ inStockCount }}</h3>
                        <span class="badge bg-success-subtle text-success p-2 rounded-circle">
                            <i class="ti ti-circle-check fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-danger border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Hết Kho / Cảnh Báo</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-danger">{{ outOfStockCount }}</h3>
                        <span class="badge bg-danger-subtle text-danger p-2 rounded-circle">
                            <i class="ti ti-alert-triangle fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-indigo border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Có Biến Thể Đa Cấu Hình</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-indigo">{{ variationsProductCount }}</h3>
                        <span class="badge bg-indigo-subtle text-indigo p-2 rounded-circle">
                            <i class="ti ti-versions fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Main Card Quản Lý Sản Phẩm -->
        <div class="card mb-4 border-0 shadow-sm">
            <div class="card-header bg-white border-bottom p-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div class="d-flex align-items-center gap-2">
                    <span class="badge bg-primary text-white p-2 rounded-2">
                        <i class="ti ti-packages fs-3"></i>
                    </span>
                    <div>
                        <h4 class="mb-0 fw-bold text-dark">Trung Tâm Quản Lý Sản Phẩm MER Hub</h4>
                        <div class="text-muted small">Cập nhật nhanh giá niêm yết, khuyến mãi, tồn kho và trạng thái bán</div>
                    </div>
                </div>

                <div class="d-flex align-items-center gap-2">
                    <button
                        type="button"
                        class="btn btn-outline-secondary btn-sm"
                        @click="fetchData"
                        :disabled="loading"
                    >
                        <i class="ti ti-refresh me-1" :class="{ 'ti-spin': loading }"></i>Làm mới
                    </button>
                    <a href="/admin/mer/fast-import" class="btn btn-outline-primary btn-sm d-flex align-items-center gap-1">
                        <i class="ti ti-sparkles"></i>
                        <span>Đăng Nhanh AI</span>
                    </a>
                    <a href="/admin/ecommerce/products/create" class="btn btn-primary btn-sm px-3 shadow-sm d-flex align-items-center gap-1">
                        <i class="ti ti-plus fs-4"></i>
                        <span>Thêm Sản Phẩm Mới</span>
                    </a>
                </div>
            </div>

            <!-- Bộ Lọc Nhanh Thông Minh -->
            <div class="card-body border-bottom bg-light-subtle p-3">
                <div class="row g-2 align-items-center">
                    <div class="col-12 col-md-5">
                        <div class="input-group input-group-sm">
                            <span class="input-group-text bg-white border-end-0 text-muted">
                                <i class="ti ti-search"></i>
                            </span>
                            <input
                                v-model="filter.keyword"
                                @keyup.enter="fetchData"
                                type="text"
                                class="form-control border-start-0 bg-white"
                                placeholder="Tìm kiếm theo tên sản phẩm, mã SKU..."
                            />
                            <button
                                v-if="filter.keyword"
                                class="btn btn-outline-secondary border-start-0 bg-white"
                                type="button"
                                @click="filter.keyword = ''; fetchData()"
                            >
                                <i class="ti ti-x"></i>
                            </button>
                        </div>
                    </div>

                    <div class="col-6 col-md-4">
                        <select v-model="filter.category_id" @change="fetchData" class="form-select form-select-sm bg-white">
                            <option :value="0">-- Lọc theo tất cả danh mục --</option>
                            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                                {{ cat.name }}
                            </option>
                        </select>
                    </div>

                    <div class="col-6 col-md-3">
                        <select v-model="filter.stock_status" @change="fetchData" class="form-select form-select-sm bg-white">
                            <option value="">-- Tất cả tồn kho --</option>
                            <option value="in_stock">Còn hàng trong kho</option>
                            <option value="out_of_stock">Đã hết kho</option>
                        </select>
                    </div>
                </div>
            </div>

            <!-- Bảng Dữ Liệu Sản Phẩm -->
            <div class="table-responsive">
                <table class="table table-vcenter table-hover table-striped mb-0">
                    <thead class="table-light text-secondary small text-uppercase">
                        <tr>
                            <th style="width: 70px;">Hình Ảnh</th>
                            <th style="min-width: 280px;">Sản Phẩm & SKU</th>
                            <th style="width: 180px;">Danh Mục</th>
                            <th style="width: 190px;">Giá Bán & Khuyến Mãi</th>
                            <th class="text-center" style="width: 120px;">Tồn Kho</th>
                            <th class="text-center" style="width: 120px;">Trạng Thái</th>
                            <th class="text-end" style="width: 110px;">Thao Tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="loading">
                            <td colspan="7" class="text-center py-5 text-secondary">
                                <i class="ti ti-loader ti-spin fs-2 text-primary d-block mb-2"></i>
                                Đang tải danh sách sản phẩm...
                            </td>
                        </tr>
                        <tr v-else-if="products.length === 0">
                            <td colspan="7" class="text-center py-5 text-secondary">
                                <i class="ti ti-package-off fs-1 text-muted d-block mb-2"></i>
                                Không tìm thấy sản phẩm nào phù hợp với bộ lọc.
                            </td>
                        </tr>
                        <tr v-for="p in products" :key="p.id" class="align-middle">
                            <!-- Ảnh Sản Phẩm -->
                            <td>
                                <img
                                    :src="p.image || '/vendor/core/core/base/images/placeholder.png'"
                                    alt="thumb"
                                    class="rounded-2 border shadow-sm"
                                    style="width: 48px; height: 48px; object-fit: cover;"
                                />
                            </td>

                            <!-- Tên Sản Phẩm & SKU -->
                            <td>
                                <div class="fw-bold text-dark fs-6">{{ p.name }}</div>
                                <div class="small text-secondary font-monospace d-flex align-items-center flex-wrap gap-1 mt-1">
                                    <span class="badge bg-light text-secondary border font-monospace" style="font-size: 11px;">
                                        ID: #{{ p.id }}
                                    </span>
                                    <span v-if="p.uuid" class="badge bg-blue-subtle text-blue font-monospace" :title="'UUID: ' + p.uuid" style="font-size: 10px;">
                                        UUID: {{ p.uuid.slice(0, 8) }}...
                                    </span>
                                    <span class="badge bg-light text-secondary border font-monospace" style="font-size: 11px;">
                                        SKU: {{ p.sku || 'N/A' }}
                                    </span>
                                    <span v-if="p.variations_count > 0" class="badge bg-indigo-subtle text-indigo rounded-pill">
                                        <i class="ti ti-versions me-1"></i>{{ p.variations_count }} biến thể
                                    </span>
                                </div>
                            </td>

                            <!-- Danh Mục -->
                            <td>
                                <div v-if="p.categories && p.categories.length > 0">
                                    <span
                                        v-for="c in p.categories"
                                        :key="c.id"
                                        class="badge bg-light text-secondary border me-1 mb-1"
                                    >
                                        {{ c.name }}
                                    </span>
                                </div>
                                <span v-else class="text-muted small fst-italic">Chưa gán</span>
                            </td>

                            <!-- Giá Bán & Khuyến Mãi -->
                            <td>
                                <div class="fw-bold text-primary fs-6">{{ formatCurrency(p.price) }} ₫</div>
                                <div v-if="p.sale_price && p.sale_price < p.price" class="small d-flex align-items-center gap-1 mt-1">
                                    <span class="text-danger fw-semibold">{{ formatCurrency(p.sale_price) }} ₫</span>
                                    <span class="badge bg-danger-subtle text-danger" style="font-size: 10px;">
                                        -{{ Math.round(((p.price - p.sale_price) / p.price) * 100) }}%
                                    </span>
                                </div>
                            </td>

                            <!-- Tồn Kho -->
                            <td class="text-center">
                                <span
                                    class="badge rounded-pill px-2 py-1 font-monospace"
                                    :class="p.quantity > 0 ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'"
                                    style="font-size: 11.5px;"
                                >
                                    {{ p.quantity > 0 ? `${p.quantity} cái` : 'Hết hàng' }}
                                </span>
                            </td>

                            <!-- Trạng Thái Bán -->
                            <td class="text-center">
                                <span
                                    class="badge rounded-pill px-2 py-1"
                                    :class="p.status === 'published' ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'"
                                >
                                    {{ p.status === 'published' ? 'Đang bán' : 'Bản nháp' }}
                                </span>
                            </td>

                            <!-- Thao Tác Chuẩn MER -->
                            <td class="text-end">
                                <div class="mer-actions-wrapper">
                                    <a
                                        :href="'/admin/mer/seo-tracking?id=' + p.id + '&type=product'"
                                        class="mer-btn-action text-warning bg-warning-subtle border-warning-subtle"
                                        title="Soi Meta Box SEO, OpenGraph & Schema Ads"
                                    >
                                        <i class="ti ti-ad-2"></i>
                                    </a>
                                    <button
                                        type="button"
                                        class="mer-btn-action text-primary bg-primary-subtle border-primary-subtle"
                                        title="Sửa nhanh giá & kho"
                                        @click="openEditModal(p)"
                                    >
                                        <i class="ti ti-edit"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Phân Trang Chuẩn MER -->
            <div v-if="pagination.last_page > 1" class="card-footer bg-white border-top p-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span class="small text-muted">
                    Trang <strong>{{ pagination.current_page }}</strong> / {{ pagination.last_page }} (Tổng cộng {{ pagination.total }} sản phẩm)
                </span>
                <div class="btn-group btn-group-sm">
                    <button
                        type="button"
                        class="btn btn-outline-secondary"
                        :disabled="pagination.current_page <= 1"
                        @click="changePage(pagination.current_page - 1)"
                    >
                        <i class="ti ti-chevron-left me-1"></i>Trang trước
                    </button>
                    <button
                        type="button"
                        class="btn btn-outline-secondary"
                        :disabled="pagination.current_page >= pagination.last_page"
                        @click="changePage(pagination.current_page + 1)"
                    >
                        Trang sau<i class="ti ti-chevron-right ms-1"></i>
                    </button>
                </div>
            </div>
        </div>

        <!-- Modal Sửa Nhanh Sản Phẩm Cao Cấp -->
        <div v-if="showModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px);">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content shadow-lg border-0 rounded-3">
                    <div class="modal-header border-bottom bg-light-subtle p-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-primary text-white p-2 rounded-2">
                                <i class="ti ti-edit fs-4"></i>
                            </span>
                            <h5 class="modal-title fw-bold text-dark mb-0">Sửa Nhanh Sản Phẩm #{{ editForm.id }}</h5>
                        </div>
                        <button type="button" class="btn-close" @click="showModal = false"></button>
                    </div>
                    <div class="modal-body p-4">
                        <form @submit.prevent="saveQuickUpdate">
                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase text-secondary">Tên Sản Phẩm</label>
                                <div class="p-2 bg-light rounded text-dark fw-semibold small border">{{ editForm.name }}</div>
                            </div>

                            <div class="row g-3 mb-3">
                                <div class="col-6">
                                    <label class="form-label required fw-bold small text-uppercase text-secondary">Mã SKU</label>
                                    <input v-model="editForm.sku" type="text" class="form-control font-monospace" />
                                </div>
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Số Lượng Kho</label>
                                    <input v-model.number="editForm.quantity" type="number" class="form-control font-monospace" min="0" />
                                </div>
                            </div>

                            <div class="row g-3 mb-3">
                                <div class="col-6">
                                    <label class="form-label required fw-bold small text-uppercase text-secondary">Giá Niêm Yết (VNĐ)</label>
                                    <input v-model.number="editForm.price" type="number" class="form-control font-monospace" min="0" required />
                                </div>
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Giá Khuyến Mãi (VNĐ)</label>
                                    <input v-model="editForm.sale_price" type="number" class="form-control font-monospace" min="0" placeholder="Để trống nếu không sale" />
                                </div>
                            </div>

                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase text-secondary">Trạng Thái Bán Hàng</label>
                                <select v-model="editForm.status" class="form-select">
                                    <option value="published">Xuất bản (Bán ngay trên Web)</option>
                                    <option value="draft">Bản nháp (Tạm ngừng hiển thị)</option>
                                </select>
                            </div>

                            <div class="d-flex justify-content-end gap-2 pt-3 border-top mt-4">
                                <button type="button" class="btn btn-secondary btn-sm px-3" @click="showModal = false">Hủy bỏ</button>
                                <button type="submit" class="btn btn-primary btn-sm px-4 fw-semibold shadow-sm" :disabled="saving">
                                    <i v-if="saving" class="ti ti-loader ti-spin me-1"></i>Lưu Thay Đổi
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

interface ProductItem {
    id: number;
    uuid?: string;
    name: string;
    sku?: string;
    price: number;
    sale_price?: number;
    quantity: number;
    image?: string;
    status: string;
    variations_count: number;
    categories?: Array<{ id: number; name: string }>;
}

const props = defineProps<{
    meta?: Record<string, unknown>;
    data?: {
        products?: {
            data: ProductItem[];
            total: number;
            current_page: number;
            last_page: number;
        };
        categories?: Array<{ id: number; name: string }>;
    };
}>();

const loading = ref(false);
const saving = ref(false);
const products = ref<ProductItem[]>(props.data?.products?.data || []);
const categories = ref<Array<{ id: number; name: string }>>(props.data?.categories || []);

const pagination = reactive({
    current_page: props.data?.products?.current_page || 1,
    last_page: props.data?.products?.last_page || 1,
    total: props.data?.products?.total || 0,
});

const filter = reactive({
    keyword: '',
    category_id: 0,
    stock_status: '',
    page: 1,
});

const showModal = ref(false);
const editForm = reactive({
    id: 0,
    name: '',
    sku: '',
    price: 0,
    sale_price: '' as string | number,
    quantity: 0,
    status: 'published',
});

const inStockCount = computed(() =>
    products.value.filter((p) => p.quantity > 0).length,
);

const outOfStockCount = computed(() =>
    products.value.filter((p) => p.quantity <= 0).length,
);

const variationsProductCount = computed(() =>
    products.value.filter((p) => (p.variations_count || 0) > 0).length,
);

function formatCurrency(val?: number) {
    return new Intl.NumberFormat('vi-VN').format(val || 0);
}

async function fetchData() {
    loading.value = true;
    try {
        const query = new URLSearchParams({
            page: String(filter.page),
            keyword: filter.keyword,
            category_id: String(filter.category_id),
            stock_status: filter.stock_status,
        });

        const res = await fetch(`/admin/mer/products/data?${query.toString()}`, {
            headers: { Accept: 'application/json' },
        });
        const json = await res.json();
        if (!json.error && json.data) {
            products.value = json.data.products?.data || [];
            categories.value = json.data.categories || [];
            pagination.current_page = json.data.products?.current_page || 1;
            pagination.last_page = json.data.products?.last_page || 1;
            pagination.total = json.data.products?.total || 0;
        }
    } catch (e) {
        console.error('Lỗi tải sản phẩm:', e);
    } finally {
        loading.value = false;
    }
}

function changePage(p: number) {
    filter.page = p;
    fetchData();
}

function openEditModal(p: ProductItem) {
    editForm.id = p.id;
    editForm.name = p.name;
    editForm.sku = p.sku || '';
    editForm.price = p.price;
    editForm.sale_price = p.sale_price !== null && p.sale_price !== undefined ? p.sale_price : '';
    editForm.quantity = p.quantity;
    editForm.status = p.status;
    showModal.value = true;
}

async function saveQuickUpdate() {
    saving.value = true;
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch(`/admin/mer/products/${editForm.id}/quick-update`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify({
                price: editForm.price,
                sale_price: editForm.sale_price,
                sku: editForm.sku,
                quantity: editForm.quantity,
                status: editForm.status,
            }),
        });

        const json = await res.json();
        if (!json.error) {
            showModal.value = false;
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi cập nhật!');
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    } finally {
        saving.value = false;
    }
}

onMounted(() => {
    if (products.value.length === 0) {
        fetchData();
    }
});
</script>
