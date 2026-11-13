<template>
    <div class="mer-categories-page">
        <!-- Top Stats Row chuẩn MER Style -->
        <div class="row g-3 mb-4">
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-primary border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Tổng Danh Mục</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold">{{ totalCategories }}</h3>
                        <span class="badge bg-primary-subtle text-primary p-2 rounded-circle">
                            <i class="ti ti-folders fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-success border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Danh Mục Gốc (Root)</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-success">{{ treeData.length }}</h3>
                        <span class="badge bg-success-subtle text-success p-2 rounded-circle">
                            <i class="ti ti-folder-check fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-info border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Sản Phẩm Đang Gán</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-info">{{ totalLinkedProducts }}</h3>
                        <span class="badge bg-info-subtle text-info p-2 rounded-circle">
                            <i class="ti ti-box fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-warning border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Độ Sâu Phân Cấp</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-warning">{{ maxDepth }} Cấp</h3>
                        <span class="badge bg-warning-subtle text-warning p-2 rounded-circle">
                            <i class="ti ti-sitemap fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Main Card Cây Danh Mục -->
        <div class="card mb-4 border-0 shadow-sm">
            <div class="card-header bg-white border-bottom p-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div class="d-flex align-items-center gap-2">
                    <span class="badge bg-primary text-white p-2 rounded-2">
                        <i class="ti ti-category-2 fs-3"></i>
                    </span>
                    <div>
                        <h4 class="mb-0 fw-bold text-dark">Cây Danh Mục Hàng Hóa MER</h4>
                        <div class="text-muted small">Cấu trúc phân cấp đa cấp phục vụ hiển thị Menu & Lọc Frontend</div>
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
                    <button
                        type="button"
                        class="btn btn-primary btn-sm px-3 shadow-sm d-flex align-items-center gap-1"
                        @click="openCreateModal(0)"
                    >
                        <i class="ti ti-plus fs-4"></i>
                        <span>Thêm Danh Mục Gốc</span>
                    </button>
                </div>
            </div>

            <!-- Thanh Tìm Kiếm & Công Cụ Lọc Nhanh -->
            <div class="card-body border-bottom bg-light-subtle p-3">
                <div class="row g-2 align-items-center justify-content-between">
                    <div class="col-12 col-md-5">
                        <div class="input-group input-group-sm">
                            <span class="input-group-text bg-white border-end-0 text-muted">
                                <i class="ti ti-search"></i>
                            </span>
                            <input
                                v-model="searchQuery"
                                type="text"
                                class="form-control border-start-0 bg-white"
                                placeholder="Tìm nhanh theo tên danh mục, đường dẫn slug..."
                            />
                            <button
                                v-if="searchQuery"
                                class="btn btn-outline-secondary border-start-0 bg-white"
                                type="button"
                                @click="searchQuery = ''"
                            >
                                <i class="ti ti-x"></i>
                            </button>
                        </div>
                    </div>

                    <div class="col-12 col-md-auto d-flex align-items-center gap-2">
                        <span class="small text-muted">
                            Hiển thị: <strong>{{ filteredRows.length }}</strong> / {{ flattenedRows.length }} danh mục
                        </span>
                    </div>
                </div>
            </div>

            <!-- Bảng Dữ Liệu Cây Danh Mục -->
            <div class="table-responsive">
                <table class="table table-vcenter table-hover table-striped mb-0">
                    <thead class="table-light text-secondary small text-uppercase">
                        <tr>
                            <th style="min-width: 320px;">Tên Danh Mục & Phân Cấp</th>
                            <th style="width: 200px;">Đường Dẫn Slug</th>
                            <th class="text-center" style="width: 120px;">Sản Phẩm</th>
                            <th class="text-center" style="width: 100px;">Thứ Tự</th>
                            <th class="text-center" style="width: 120px;">Trạng Thái</th>
                            <th class="text-end" style="width: 160px;">Thao Tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="loading && flattenedRows.length === 0">
                            <td colspan="6" class="text-center py-5 text-secondary">
                                <i class="ti ti-loader ti-spin fs-2 text-primary d-block mb-2"></i>
                                Đang tải và cấu trúc dữ liệu danh mục...
                            </td>
                        </tr>
                        <tr v-else-if="filteredRows.length === 0">
                            <td colspan="6" class="text-center py-5 text-secondary">
                                <i class="ti ti-folder-off fs-1 text-muted d-block mb-2"></i>
                                Không tìm thấy danh mục nào phù hợp.
                            </td>
                        </tr>
                        <tr v-for="cat in filteredRows" :key="cat.id" class="align-middle">
                            <!-- Cột Tên & Phân Cấp có Tree connector lines -->
                            <td>
                                <div class="d-flex align-items-center" :style="{ paddingLeft: `${cat.level * 24}px` }">
                                    <!-- Nhánh cây trực quan -->
                                    <span v-if="cat.level > 0" class="text-muted me-2 font-monospace user-select-none" style="opacity: 0.6;">
                                        └──
                                    </span>

                                    <!-- Badge Cấp Độ -->
                                    <span
                                        class="badge badge-sm me-2 rounded-1 fw-bold text-uppercase"
                                        :class="cat.level === 0 ? 'bg-primary-subtle text-primary border border-primary-subtle' : 'bg-secondary-subtle text-secondary'"
                                        style="font-size: 10px; min-width: 50px; text-align: center;"
                                    >
                                        {{ cat.level === 0 ? 'Gốc' : `Cấp ${cat.level + 1}` }}
                                    </span>

                                    <!-- Icon Danh Mục -->
                                    <span class="p-1 rounded bg-light border me-2 text-primary d-inline-flex align-items-center justify-content-center" style="width: 28px; height: 28px;">
                                        <i :class="cat.icon || 'ti ti-folder'" class="fs-4"></i>
                                    </span>

                                    <!-- Tên Danh Mục -->
                                    <div>
                                        <span class="fw-bold text-dark">{{ cat.name }}</span>
                                        <span v-if="cat.childrenCount > 0" class="badge bg-light text-muted ms-2 rounded-pill small border" title="Danh mục con trực tiếp">
                                            {{ cat.childrenCount }} nhánh con
                                        </span>
                                    </div>
                                </div>
                            </td>

                            <!-- Cột Slug -->
                            <td>
                                <span class="badge bg-light text-secondary border font-monospace px-2 py-1" style="font-size: 11px;">
                                    /{{ cat.slug }}
                                </span>
                            </td>

                            <!-- Cột Số Lượng Sản Phẩm -->
                            <td class="text-center">
                                <span class="badge bg-indigo-subtle text-indigo rounded-pill px-2 py-1 fw-bold">
                                    <i class="ti ti-package me-1"></i>{{ cat.products_count || 0 }} SP
                                </span>
                            </td>

                            <!-- Cột Thứ Tự Hiển Thị -->
                            <td class="text-center">
                                <span class="badge bg-light text-dark border font-monospace">#{{ cat.order || 0 }}</span>
                            </td>

                            <!-- Cột Trạng Thái -->
                            <td class="text-center">
                                <span
                                    class="badge rounded-pill px-2 py-1"
                                    :class="cat.status === 'published' ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'"
                                >
                                    <i :class="cat.status === 'published' ? 'ti ti-circle-check' : 'ti ti-circle-dashed'" class="me-1"></i>
                                    {{ cat.status === 'published' ? 'Xuất bản' : 'Bản nháp' }}
                                </span>
                            </td>

                            <!-- Cột Thao Tác Chuẩn MER Action Wrapper -->
                            <td class="text-end">
                                <div class="mer-actions-wrapper">
                                    <button
                                        type="button"
                                        class="mer-btn-action text-success bg-success-subtle border-success-subtle"
                                        title="Thêm danh mục con cấp dưới"
                                        @click="openCreateModal(cat.id)"
                                    >
                                        <i class="ti ti-plus"></i>
                                    </button>
                                    <button
                                        type="button"
                                        class="mer-btn-action text-primary bg-primary-subtle border-primary-subtle"
                                        title="Chỉnh sửa danh mục"
                                        @click="openEditModal(cat)"
                                    >
                                        <i class="ti ti-edit"></i>
                                    </button>
                                    <button
                                        type="button"
                                        class="mer-btn-action text-danger bg-danger-subtle border-danger-subtle"
                                        title="Xóa danh mục"
                                        @click="deleteCategory(cat)"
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

        <!-- Modal Thêm / Chỉnh Sửa Danh Mục Cao Cấp -->
        <div v-if="showModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px);">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content shadow-lg border-0 rounded-3">
                    <div class="modal-header border-bottom bg-light-subtle p-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-primary text-white p-2 rounded-2">
                                <i :class="isEditing ? 'ti ti-edit' : 'ti ti-folder-plus'" class="fs-4"></i>
                            </span>
                            <h5 class="modal-title fw-bold text-dark mb-0">
                                {{ isEditing ? `Chỉnh Sửa Danh Mục: ${form.name}` : 'Tạo Danh Mục Sản Phẩm Mới' }}
                            </h5>
                        </div>
                        <button type="button" class="btn-close" @click="closeModal"></button>
                    </div>
                    <div class="modal-body p-4">
                        <form @submit.prevent="saveCategory">
                            <div class="mb-3">
                                <label class="form-label required fw-bold small text-uppercase text-secondary">Tên Danh Mục</label>
                                <input
                                    v-model="form.name"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ví dụ: Thiết bị mạng, Router Wifi, Phụ kiện..."
                                    required
                                />
                            </div>

                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase text-secondary">Danh Mục Cha (Đa Cấp)</label>
                                <select v-model="form.parent_id" class="form-select">
                                    <option :value="0">-- [Là Danh Mục Gốc Cao Nhất] --</option>
                                    <option
                                        v-for="cat in flatCategories"
                                        :key="cat.id"
                                        :value="cat.id"
                                        :disabled="isEditing && form.id === cat.id"
                                    >
                                        {{ cat.name }} (ID: {{ cat.id }})
                                    </option>
                                </select>
                                <div class="form-text small">Chọn danh mục cấp trên để tạo nhánh cây phân cấp con.</div>
                            </div>

                            <div class="row g-3 mb-3">
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Biểu Tượng (Tabler Icon)</label>
                                    <div class="input-group input-group-sm">
                                        <span class="input-group-text bg-light"><i :class="form.icon || 'ti ti-folder'"></i></span>
                                        <input
                                            v-model="form.icon"
                                            type="text"
                                            class="form-control font-monospace"
                                            placeholder="ti ti-wifi..."
                                        />
                                    </div>
                                </div>
                                <div class="col-6">
                                    <label class="form-label fw-bold small text-uppercase text-secondary">Thứ Tự Sắp Xếp</label>
                                    <input
                                        v-model.number="form.order"
                                        type="number"
                                        class="form-control form-control-sm font-monospace"
                                        min="0"
                                    />
                                </div>
                            </div>

                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase text-secondary">Trạng Thái Hiển Thị</label>
                                <select v-model="form.status" class="form-select">
                                    <option value="published">Xuất bản (Hiển thị ra ngoài Frontend)</option>
                                    <option value="draft">Bản nháp (Tạm thời ẩn)</option>
                                </select>
                            </div>

                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase text-secondary">Mô Tả Danh Mục</label>
                                <textarea
                                    v-model="form.description"
                                    class="form-control"
                                    rows="2"
                                    placeholder="Mô tả thông tin chi tiết hỗ trợ SEO và tìm kiếm..."
                                ></textarea>
                            </div>

                            <div class="d-flex justify-content-end gap-2 pt-3 border-top mt-4">
                                <button type="button" class="btn btn-secondary btn-sm px-3" @click="closeModal">Hủy bỏ</button>
                                <button type="submit" class="btn btn-primary btn-sm px-4 fw-semibold shadow-sm" :disabled="saving">
                                    <i v-if="saving" class="ti ti-loader ti-spin me-1"></i>
                                    {{ isEditing ? 'Cập Nhật Thay Đổi' : 'Lưu Danh Mục' }}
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

interface CategoryNode {
    id: number;
    name: string;
    slug: string;
    parent_id: number;
    status: string;
    order: number;
    icon?: string;
    image?: string;
    description?: string;
    products_count?: number;
    children?: CategoryNode[];
}

interface FlattenedCategory extends CategoryNode {
    level: number;
    childrenCount: number;
}

const props = defineProps<{
    meta?: Record<string, unknown>;
    data?: {
        tree?: CategoryNode[];
        flat?: Array<{ id: number; name: string; parent_id: number }>;
        total?: number;
    };
}>();

const loading = ref(false);
const saving = ref(false);
const searchQuery = ref('');
const treeData = ref<CategoryNode[]>(props.data?.tree || []);
const flatCategories = ref<Array<{ id: number; name: string; parent_id: number }>>(props.data?.flat || []);

const showModal = ref(false);
const isEditing = ref(false);

const form = reactive({
    id: 0,
    name: '',
    parent_id: 0,
    icon: 'ti ti-folder',
    order: 0,
    status: 'published',
    description: '',
});

function flattenTree(nodes: CategoryNode[], level = 0): FlattenedCategory[] {
    const list: FlattenedCategory[] = [];
    for (const node of nodes) {
        const children = node.children || [];
        list.push({
            ...node,
            level,
            childrenCount: children.length,
        });
        if (children.length > 0) {
            list.push(...flattenTree(children, level + 1));
        }
    }
    return list;
}

const flattenedRows = computed(() => flattenTree(treeData.value));

const filteredRows = computed(() => {
    if (!searchQuery.value.trim()) return flattenedRows.value;
    const q = searchQuery.value.toLowerCase().trim();
    return flattenedRows.value.filter(
        (c) => c.name.toLowerCase().includes(q) || (c.slug && c.slug.toLowerCase().includes(q)),
    );
});

const totalCategories = computed(() => flattenedRows.value.length);

const totalLinkedProducts = computed(() =>
    flattenedRows.value.reduce((acc, c) => acc + (c.products_count || 0), 0),
);

const maxDepth = computed(() => {
    if (flattenedRows.value.length === 0) return 0;
    return Math.max(...flattenedRows.value.map((c) => c.level)) + 1;
});

async function fetchData() {
    loading.value = true;
    try {
        const res = await fetch('/admin/mer/categories/data', {
            headers: { Accept: 'application/json' },
        });
        const json = await res.json();
        if (!json.error && json.data) {
            treeData.value = json.data.tree || [];
            flatCategories.value = json.data.flat || [];
        }
    } catch (e) {
        console.error('Lỗi nạp danh mục:', e);
    } finally {
        loading.value = false;
    }
}

function openCreateModal(parentId = 0) {
    isEditing.value = false;
    form.id = 0;
    form.name = '';
    form.parent_id = parentId;
    form.icon = 'ti ti-folder';
    form.order = 0;
    form.status = 'published';
    form.description = '';
    showModal.value = true;
}

function openEditModal(cat: FlattenedCategory) {
    isEditing.value = true;
    form.id = cat.id;
    form.name = cat.name;
    form.parent_id = cat.parent_id || 0;
    form.icon = cat.icon || 'ti ti-folder';
    form.order = cat.order || 0;
    form.status = cat.status || 'published';
    form.description = cat.description || '';
    showModal.value = true;
}

function closeModal() {
    showModal.value = false;
}

async function saveCategory() {
    saving.value = true;
    try {
        const url = isEditing.value
            ? `/admin/mer/categories/${form.id}/update`
            : '/admin/mer/categories/store';
        const method = isEditing.value ? 'PUT' : 'POST';

        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';

        const res = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify(form),
        });

        const json = await res.json();
        if (!json.error) {
            closeModal();
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi lưu danh mục!');
        }
    } catch (e) {
        alert('Lỗi hệ thống: ' + String(e));
    } finally {
        saving.value = false;
    }
}

async function deleteCategory(cat: FlattenedCategory) {
    if (!confirm(`Bạn có chắc muốn xóa danh mục "${cat.name}"? Danh mục con sẽ được chuyển lên cấp cha.`)) {
        return;
    }

    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch(`/admin/mer/categories/${cat.id}/delete`, {
            method: 'DELETE',
            headers: {
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
        });
        const json = await res.json();
        if (!json.error) {
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi xóa danh mục!');
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    }
}

onMounted(() => {
    if (treeData.value.length === 0) {
        fetchData();
    }
});
</script>
