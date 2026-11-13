<template>
    <div class="mer-attributes-page">
        <!-- Top Stats Row chuẩn MER Style -->
        <div class="row g-3 mb-4">
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-indigo border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Tổng Bộ Thuộc Tính</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-indigo">{{ sets.length }}</h3>
                        <span class="badge bg-indigo-subtle text-indigo p-2 rounded-circle">
                            <i class="ti ti-adjustments fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-success border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Tổng Giá Trị Biến Thể</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-success">{{ totalValuesCount }}</h3>
                        <span class="badge bg-success-subtle text-success p-2 rounded-circle">
                            <i class="ti ti-tags fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-primary border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Hiển Thị Visual (Swatch)</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-primary">{{ visualSetsCount }}</h3>
                        <span class="badge bg-primary-subtle text-primary p-2 rounded-circle">
                            <i class="ti ti-palette fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
            <div class="col-sm-6 col-lg-3">
                <div class="mer-stat-card border-start border-warning border-4 p-3 bg-white rounded shadow-sm">
                    <div class="text-muted small text-uppercase fw-bold">Có Bộ Lọc Tìm Kiếm</div>
                    <div class="d-flex align-items-center justify-content-between mt-2">
                        <h3 class="mb-0 fw-bold text-warning">{{ searchableSetsCount }}</h3>
                        <span class="badge bg-warning-subtle text-warning p-2 rounded-circle">
                            <i class="ti ti-filter fs-3"></i>
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Main Card Header -->
        <div class="card mb-4 border-0 shadow-sm">
            <div class="card-header bg-white border-bottom p-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div class="d-flex align-items-center gap-2">
                    <span class="badge bg-indigo text-white p-2 rounded-2">
                        <i class="ti ti-adjustments-alt fs-3"></i>
                    </span>
                    <div>
                        <h4 class="mb-0 fw-bold text-dark">Thuộc Tính & Tùy Chọn Biến Thể Sản Phẩm</h4>
                        <div class="text-muted small">Cấu hình Màu Sắc, Dung Lượng, Cấu Hình Phần Cứng, Tình Trạng Máy</div>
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
                        class="btn btn-indigo btn-sm text-white px-3 shadow-sm d-flex align-items-center gap-1"
                        @click="openCreateSetModal"
                    >
                        <i class="ti ti-plus fs-4"></i>
                        <span>Tạo Bộ Thuộc Tính Mới</span>
                    </button>
                </div>
            </div>

            <div class="card-body p-4 bg-light-subtle">
                <!-- Loading State -->
                <div v-if="loading && sets.length === 0" class="text-center py-5">
                    <i class="ti ti-loader ti-spin fs-2 text-indigo me-2"></i>
                    <div class="text-muted mt-2">Đang tải danh sách bộ thuộc tính...</div>
                </div>

                <!-- Empty State -->
                <div v-else-if="sets.length === 0" class="card p-5 text-center border-dashed bg-white shadow-sm">
                    <div class="text-muted mb-3"><i class="ti ti-playlist-add fs-1"></i></div>
                    <h4 class="fw-bold">Chưa có bộ thuộc tính nào trong hệ thống</h4>
                    <p class="text-secondary small">Hãy tạo nhóm đầu tiên (Ví dụ: Màu Sắc, Dung Lượng, Tình Trạng máy...)</p>
                    <div>
                        <button type="button" class="btn btn-indigo btn-sm text-white px-3" @click="openCreateSetModal">
                            <i class="ti ti-plus me-1"></i>Tạo ngay bộ thuộc tính
                        </button>
                    </div>
                </div>

                <!-- Grid Card Bộ Thuộc Tính -->
                <div v-else class="row g-3">
                    <div v-for="set in sets" :key="set.id" class="col-12 col-lg-6">
                        <div class="card shadow-sm border-0 h-100 rounded-3 overflow-hidden border-top border-4 border-indigo">
                            <div class="card-header bg-white p-3 d-flex align-items-center justify-content-between border-bottom">
                                <div class="d-flex align-items-center gap-2">
                                    <span class="badge bg-indigo text-white fw-bold">#{{ set.id }}</span>
                                    <h4 class="mb-0 fw-bold text-dark">{{ set.title }}</h4>
                                    <span class="badge bg-light text-secondary border font-monospace small">/{{ set.slug }}</span>
                                </div>
                                <div class="mer-actions-wrapper">
                                    <button
                                        type="button"
                                        class="mer-btn-action text-primary bg-primary-subtle border-primary-subtle"
                                        title="Thêm giá trị cho bộ này"
                                        @click="openAddValueModal(set)"
                                    >
                                        <i class="ti ti-plus"></i>
                                    </button>
                                    <button
                                        type="button"
                                        class="mer-btn-action text-danger bg-danger-subtle border-danger-subtle"
                                        title="Xóa bộ thuộc tính"
                                        @click="deleteSet(set)"
                                    >
                                        <i class="ti ti-trash"></i>
                                    </button>
                                </div>
                            </div>

                            <div class="card-body p-3 bg-white">
                                <div class="d-flex flex-wrap align-items-center gap-3 mb-3 small text-secondary">
                                    <span class="badge bg-light text-dark border px-2 py-1">
                                        <i class="ti ti-layout-grid me-1 text-primary"></i>Kiểu: <strong>{{ set.display_layout || 'visual' }}</strong>
                                    </span>
                                    <span class="badge bg-light text-dark border px-2 py-1">
                                        <i class="ti ti-search me-1 text-info"></i>Lọc: <strong>{{ set.is_searchable ? 'Có' : 'Không' }}</strong>
                                    </span>
                                </div>

                                <!-- Box Danh Sách Giá Trị Con -->
                                <div class="p-3 bg-light-subtle rounded-2 border">
                                    <div class="d-flex align-items-center justify-content-between mb-2">
                                        <span class="small fw-bold text-uppercase text-secondary" style="font-size: 11px;">
                                            Giá Trị Đã Cấu Hình ({{ (set.attributes || []).length }})
                                        </span>
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-link p-0 text-decoration-none text-primary fw-semibold"
                                            style="font-size: 11px;"
                                            @click="openAddValueModal(set)"
                                        >
                                            + Thêm giá trị
                                        </button>
                                    </div>

                                    <div v-if="!set.attributes || set.attributes.length === 0" class="text-secondary small fst-italic py-2">
                                        Chưa có giá trị nào. Bấm vào nút "+ Thêm giá trị" ở trên để bổ sung.
                                    </div>

                                    <div v-else class="d-flex flex-wrap gap-2">
                                        <div
                                            v-for="val in set.attributes"
                                            :key="val.id"
                                            class="badge bg-white text-dark border px-2 py-2 d-inline-flex align-items-center gap-2 shadow-sm rounded-2 position-relative"
                                            style="font-size: 12.5px; transition: all 0.2s ease;"
                                        >
                                            <!-- Swatch Màu Sắc Nổi Bật -->
                                            <span
                                                v-if="val.color"
                                                class="d-inline-block rounded-circle border shadow-sm"
                                                :style="{ width: '16px', height: '16px', backgroundColor: val.color }"
                                                :title="val.color"
                                            ></span>

                                            <span class="fw-semibold">{{ val.title }}</span>

                                            <!-- Nút Xóa Giá Trị -->
                                            <button
                                                type="button"
                                                class="btn-close ms-1 p-1"
                                                style="font-size: 9px;"
                                                title="Xóa giá trị này"
                                                @click="deleteValue(val)"
                                            ></button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Modal Tạo Bộ Thuộc Tính Mới -->
        <div v-if="showSetModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px);">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content shadow-lg border-0 rounded-3">
                    <div class="modal-header border-bottom bg-light-subtle p-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-indigo text-white p-2 rounded-2">
                                <i class="ti ti-plus fs-4"></i>
                            </span>
                            <h5 class="modal-title fw-bold text-dark mb-0">Tạo Bộ Thuộc Tính Sản Phẩm Mới</h5>
                        </div>
                        <button type="button" class="btn-close" @click="showSetModal = false"></button>
                    </div>
                    <div class="modal-body p-4">
                        <form @submit.prevent="saveSet">
                            <div class="mb-3">
                                <label class="form-label required fw-bold small text-uppercase text-secondary">Tên Bộ Thuộc Tính</label>
                                <input
                                    v-model="setForm.title"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ví dụ: Màu Sắc, Dung Lượng, Tình Trạng, Cấu Hình..."
                                    required
                                />
                            </div>

                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase text-secondary">Kiểu Hiển Thị (Display Layout)</label>
                                <select v-model="setForm.display_layout" class="form-select">
                                    <option value="visual">Visual (Màu sắc / Hình ảnh Swatch)</option>
                                    <option value="text">Text (Nút bấm chọn chữ)</option>
                                    <option value="dropdown">Dropdown (Hộp thả danh sách)</option>
                                </select>
                            </div>

                            <div class="form-check form-switch mb-3 p-3 bg-light rounded-2 border">
                                <input
                                    v-model="setForm.is_searchable"
                                    class="form-check-input ms-0 me-2"
                                    type="checkbox"
                                    id="setSearchable"
                                />
                                <label class="form-check-label small fw-bold" for="setSearchable">
                                    Cho phép người mua lọc thuộc tính này ở trang danh sách Frontend
                                </label>
                            </div>

                            <div class="d-flex justify-content-end gap-2 pt-3 border-top mt-4">
                                <button type="button" class="btn btn-secondary btn-sm px-3" @click="showSetModal = false">Hủy bỏ</button>
                                <button type="submit" class="btn btn-indigo btn-sm text-white px-4 fw-semibold shadow-sm" :disabled="saving">
                                    <i v-if="saving" class="ti ti-loader ti-spin me-1"></i>Lưu Bộ Thuộc Tính
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>

        <!-- Modal Thêm Giá Trị Thuộc Tính -->
        <div v-if="showValModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px);">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content shadow-lg border-0 rounded-3">
                    <div class="modal-header border-bottom bg-light-subtle p-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-primary text-white p-2 rounded-2">
                                <i class="ti ti-tag fs-4"></i>
                            </span>
                            <h5 class="modal-title fw-bold text-dark mb-0">Thêm Giá Trị Vào [{{ currentSet?.title }}]</h5>
                        </div>
                        <button type="button" class="btn-close" @click="showValModal = false"></button>
                    </div>
                    <div class="modal-body p-4">
                        <form @submit.prevent="saveValue">
                            <div class="mb-3">
                                <label class="form-label required fw-bold small text-uppercase text-secondary">Tên Giá Trị Thuộc Tính</label>
                                <input
                                    v-model="valForm.title"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ví dụ: Đen, Trắng, Titan Tự Nhiên, 128GB, Mới 100%..."
                                    required
                                />
                            </div>

                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase text-secondary">Mã Màu Swatch (Nếu áp dụng)</label>
                                <div class="input-group">
                                    <input
                                        v-model="valForm.color"
                                        type="color"
                                        class="form-control form-control-color p-1"
                                        style="max-width: 50px;"
                                    />
                                    <input
                                        v-model="valForm.color"
                                        type="text"
                                        class="form-control font-monospace"
                                        placeholder="#000000, #ffffff..."
                                    />
                                </div>
                            </div>

                            <div class="d-flex justify-content-end gap-2 pt-3 border-top mt-4">
                                <button type="button" class="btn btn-secondary btn-sm px-3" @click="showValModal = false">Hủy</button>
                                <button type="submit" class="btn btn-primary btn-sm px-4 fw-semibold shadow-sm" :disabled="saving">
                                    <i v-if="saving" class="ti ti-loader ti-spin me-1"></i>Thêm Giá Trị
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

interface AttributeValue {
    id: number;
    title: string;
    slug: string;
    color?: string;
    image?: string;
}

interface AttributeSet {
    id: number;
    title: string;
    slug: string;
    display_layout: string;
    is_searchable: boolean;
    attributes?: AttributeValue[];
}

const props = defineProps<{
    meta?: Record<string, unknown>;
    data?: {
        attribute_sets?: AttributeSet[];
        total?: number;
    };
}>();

const loading = ref(false);
const saving = ref(false);
const sets = ref<AttributeSet[]>(props.data?.attribute_sets || []);

const showSetModal = ref(false);
const showValModal = ref(false);
const currentSet = ref<AttributeSet | null>(null);

const setForm = reactive({
    title: '',
    display_layout: 'visual',
    is_searchable: true,
});

const valForm = reactive({
    attribute_set_id: 0,
    title: '',
    color: '#000000',
});

const totalValuesCount = computed(() =>
    sets.value.reduce((acc, s) => acc + (s.attributes?.length || 0), 0),
);

const visualSetsCount = computed(() =>
    sets.value.filter((s) => s.display_layout === 'visual').length,
);

const searchableSetsCount = computed(() =>
    sets.value.filter((s) => s.is_searchable).length,
);

async function fetchData() {
    loading.value = true;
    try {
        const res = await fetch('/admin/mer/attributes/data', {
            headers: { Accept: 'application/json' },
        });
        const json = await res.json();
        if (!json.error && json.data) {
            sets.value = json.data.attribute_sets || [];
        }
    } catch (e) {
        console.error('Lỗi tải thuộc tính:', e);
    } finally {
        loading.value = false;
    }
}

function openCreateSetModal() {
    setForm.title = '';
    setForm.display_layout = 'visual';
    setForm.is_searchable = true;
    showSetModal.value = true;
}

function openAddValueModal(set: AttributeSet) {
    currentSet.value = set;
    valForm.attribute_set_id = set.id;
    valForm.title = '';
    valForm.color = '#000000';
    showValModal.value = true;
}

async function saveSet() {
    saving.value = true;
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/mer/attributes/set/store', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify(setForm),
        });
        const json = await res.json();
        if (!json.error) {
            showSetModal.value = false;
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi tạo bộ thuộc tính!');
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    } finally {
        saving.value = false;
    }
}

async function saveValue() {
    saving.value = true;
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/mer/attributes/value/store', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': token,
            },
            body: JSON.stringify(valForm),
        });
        const json = await res.json();
        if (!json.error) {
            showValModal.value = false;
            await fetchData();
        } else {
            alert(json.message || 'Lỗi khi thêm giá trị!');
        }
    } catch (e) {
        alert('Lỗi: ' + String(e));
    } finally {
        saving.value = false;
    }
}

async function deleteSet(set: AttributeSet) {
    if (!confirm(`Bạn có chắc muốn xóa bộ thuộc tính "${set.title}" và toàn bộ giá trị bên trong?`)) {
        return;
    }
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch(`/admin/mer/attributes/set/${set.id}/delete`, {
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

async function deleteValue(val: AttributeValue) {
    if (!confirm(`Xóa giá trị "${val.title}"?`)) return;
    try {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch(`/admin/mer/attributes/value/${val.id}/delete`, {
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
    if (sets.value.length === 0) {
        fetchData();
    }
});
</script>
