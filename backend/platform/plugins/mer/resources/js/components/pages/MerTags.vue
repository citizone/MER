<template>
    <div class="mer-tags-page">
        <!-- Header & Toolbar -->
        <div class="card shadow-sm border-0 mb-4 bg-body">
            <div class="card-body p-3 p-md-4">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div>
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <span class="badge bg-primary text-white p-2 rounded-2 shadow-sm">
                                <i class="ti ti-tags fs-3"></i>
                            </span>
                            <h3 class="mb-0 fw-bold text-dark">
                                {{ t('tags_page_title', 'Quản Lý & Đồng Bộ Từ Khóa (Product Tags) MER') }}
                            </h3>
                        </div>
                        <p class="text-secondary small mb-0 ms-1">
                            {{ t('tags_page_desc', 'Khai thác từ khóa sản phẩm để tối ưu hóa SEO nội bộ, gom nhóm bộ sưu tập thông minh và tăng tốc độ tìm kiếm khách hàng.') }}
                        </p>
                    </div>

                    <div class="d-flex flex-wrap align-items-center gap-2">
                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm shadow-sm"
                            :disabled="loading"
                            title="Làm mới"
                            @click="loadTags(1)"
                        >
                            <i class="ti ti-refresh" :class="{ 'ti-spin': loading }"></i>
                            <span class="ms-1">{{ t('refresh', 'Làm mới') }}</span>
                        </button>

                        <button
                            type="button"
                            class="btn btn-warning btn-sm shadow-sm fw-medium text-dark"
                            :disabled="syncing"
                            @click="triggerSyncTags"
                        >
                            <i class="ti ti-sparkles me-1" :class="{ 'ti-spin': syncing }"></i>
                            {{ syncing ? t('syncing', 'Đang phân tích...') : t('tags_btn_sync', 'Đồng Bộ Từ Khóa Tự Động') }}
                        </button>

                        <button
                            type="button"
                            class="btn btn-primary btn-sm shadow-sm fw-medium"
                            @click="openTagModal()"
                        >
                            <i class="ti ti-plus me-1"></i>{{ t('tags_btn_add', 'Thêm Tag Mới') }}
                        </button>

                        <button
                            type="button"
                            class="btn btn-outline-success btn-sm shadow-sm fw-medium"
                            @click="exportTagsExcel"
                        >
                            <i class="ti ti-file-spreadsheet me-1"></i>{{ t('export_excel', 'Xuất Excel') }}
                        </button>
                    </div>
                </div>

                <!-- Search bar -->
                <div class="d-flex align-items-center gap-2 pt-3 mt-2 border-top">
                    <div class="input-group input-group-sm" style="max-width: 380px;">
                        <span class="input-group-text bg-light"><i class="ti ti-search"></i></span>
                        <input
                            v-model="keyword"
                            type="text"
                            class="form-control"
                            placeholder="Tìm kiếm từ khóa theo tên, mô tả..."
                            @keyup.enter="loadTags(1)"
                        />
                        <button class="btn btn-primary" type="button" @click="loadTags(1)">Tìm kiếm</button>
                    </div>
                    <span class="text-secondary small ms-auto">
                        Tổng cộng: <strong>{{ formatNumber(total) }}</strong> từ khóa
                    </span>
                </div>
            </div>
        </div>

        <!-- KPI TỔNG QUAN -->
        <div class="row row-cards mb-4">
            <div class="col-sm-6 col-xl-4">
                <div class="card card-sm shadow-sm border-0 border-start border-primary border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">{{ t('tags_kpi_total', 'Tổng Số Từ Khóa (Tags)') }}</span>
                            <span class="avatar avatar-sm rounded bg-primary-lt text-primary">
                                <i class="ti ti-tags fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatNumber(stats.totalTags) }} <span class="fs-5 fw-normal text-secondary">tags</span>
                        </div>
                        <div class="small text-success fw-medium">
                            <i class="ti ti-check"></i> {{ stats.activeTags }} tags đang hoạt động công khai
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-4">
                <div class="card card-sm shadow-sm border-0 border-start border-azure border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">{{ t('tags_kpi_assigned', 'Sản Phẩm Đã Gắn Tag') }}</span>
                            <span class="avatar avatar-sm rounded bg-azure-lt text-azure">
                                <i class="ti ti-box-model-2 fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-dark mb-1">
                            {{ formatNumber(stats.assignedProducts) }} <span class="fs-5 fw-normal text-secondary">sản phẩm</span>
                        </div>
                        <div class="small text-secondary">
                            Đã liên kết vào danh mục từ khóa SEO
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-sm-6 col-xl-4">
                <div class="card card-sm shadow-sm border-0 border-start border-success border-4 h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="text-secondary small fw-bold text-uppercase">{{ t('tags_kpi_botble_sync', 'Đồng Bộ Botble Ecommerce') }}</span>
                            <span class="avatar avatar-sm rounded bg-success-lt text-success">
                                <i class="ti ti-checkup-list fs-3"></i>
                            </span>
                        </div>
                        <div class="fs-2 fw-bold text-success mb-1">
                            100% Khớp Nối
                        </div>
                        <div class="small text-secondary">
                            Đồng bộ 2 chiều với ec_product_tags
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- DANH SÁCH TAGS -->
        <div class="card shadow-sm border-0">
            <div class="card-body p-0">
                <div class="table-responsive">
                    <table class="table table-vcenter table-hover card-table">
                        <thead>
                            <tr class="text-secondary small text-uppercase bg-light">
                                <th style="width: 50px;">#</th>
                                <th>Từ Khóa (Tag Name)</th>
                                <th>Mô Tả Ngắn</th>
                                <th class="text-center">Số Sản Phẩm Gắn Kèm</th>
                                <th class="text-center">Trạng Thái</th>
                                <th>Ngày Tạo</th>
                                <th class="text-end" style="width: 130px;">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(tag, idx) in tags" :key="tag.id">
                                <td class="text-muted fw-bold">{{ (currentPage - 1) * perPage + idx + 1 }}</td>
                                <td>
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="badge bg-primary-lt text-primary px-2 py-1 fs-5 fw-bold font-monospace">
                                            #{{ tag.name }}
                                        </span>
                                    </div>
                                </td>
                                <td>
                                    <span class="text-secondary small text-truncate d-inline-block" style="max-width: 320px;">
                                        {{ tag.description || 'Chưa có mô tả' }}
                                    </span>
                                </td>
                                <td class="text-center">
                                    <span class="badge bg-light text-dark border fw-bold fs-6 px-2">
                                        {{ formatNumber(tag.products_count) }} sản phẩm
                                    </span>
                                </td>
                                <td class="text-center">
                                    <span class="badge" :class="tag.status === 'published' ? 'bg-success text-white' : 'bg-secondary text-white'">
                                        {{ tag.status === 'published' ? 'Công khai' : 'Bản nháp' }}
                                    </span>
                                </td>
                                <td class="text-muted small">{{ tag.created_at }}</td>
                                <td class="text-end">
                                    <div class="btn-group btn-group-sm">
                                        <button
                                            type="button"
                                            class="btn btn-outline-secondary btn-sm"
                                            title="Sửa từ khóa"
                                            @click="openTagModal(tag)"
                                        >
                                            <i class="ti ti-edit"></i>
                                        </button>
                                        <button
                                            type="button"
                                            class="btn btn-outline-danger btn-sm"
                                            title="Xóa từ khóa"
                                            @click="confirmDeleteTag(tag)"
                                        >
                                            <i class="ti ti-trash"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                            <tr v-if="tags.length === 0">
                                <td colspan="7" class="text-center py-5 text-secondary">
                                    Không tìm thấy từ khóa nào. Nhấn "Thêm Tag Mới" hoặc "Đồng Bộ Tự Động".
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Pagination -->
                <div v-if="total > perPage" class="d-flex justify-content-between align-items-center p-3 border-top">
                    <span class="small text-secondary">
                        Hiển thị trang <strong>{{ currentPage }}</strong> / <strong>{{ Math.ceil(total / perPage) }}</strong>
                    </span>
                    <div class="btn-group btn-group-sm">
                        <button
                            class="btn btn-outline-secondary"
                            :disabled="currentPage <= 1"
                            @click="loadTags(currentPage - 1)"
                        >
                            Trang trước
                        </button>
                        <button
                            class="btn btn-outline-secondary"
                            :disabled="currentPage * perPage >= total"
                            @click="loadTags(currentPage + 1)"
                        >
                            Trang tiếp
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- MODAL: THÊM / SỬA TAG -->
        <div v-if="showModal" class="modal-backdrop-custom d-flex align-items-center justify-content-center">
            <div class="modal-dialog bg-white rounded-3 shadow p-4" style="max-width: 480px; width: 100%;">
                <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                    <h5 class="modal-title fw-bold text-dark">
                        {{ editId ? 'Chỉnh Sửa Từ Khóa' : 'Thêm Từ Khóa Mới' }}
                    </h5>
                    <button type="button" class="btn-close" @click="showModal = false"></button>
                </div>
                <form @submit.prevent="submitTagForm">
                    <div class="mb-3">
                        <label class="form-label required">Tên Từ Khóa (Tag Name)</label>
                        <input
                            v-model="form.name"
                            type="text"
                            class="form-control"
                            required
                            placeholder="Ví dụ: Áo thun nam, Công nghệ 2026..."
                        />
                    </div>
                    <div class="mb-3">
                        <label class="form-label">Mô Tả Từ Khóa</label>
                        <textarea
                            v-model="form.description"
                            class="form-control"
                            rows="3"
                            placeholder="Mô tả nội dung để phục vụ SEO và tìm kiếm..."
                        ></textarea>
                    </div>
                    <div class="mb-3">
                        <label class="form-label">Trạng Thái</label>
                        <select v-model="form.status" class="form-select">
                            <option value="published">Công khai (Published)</option>
                            <option value="draft">Bản nháp (Draft)</option>
                        </select>
                    </div>
                    <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                        <button type="button" class="btn btn-light" @click="showModal = false">Hủy</button>
                        <button type="submit" class="btn btn-primary" :disabled="saving">
                            <i class="ti ti-check me-1"></i>{{ editId ? 'Lưu Thay Đổi' : 'Tạo Tag' }}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import type { MerPageMeta, MerProductTag } from '../../types/mer-admin';
import { tagsApi, formatNumber } from '../../services/merAdminClient';
import { exportToExcel } from '../../services/excelHelper';
import { t } from '../../services/i18n';
import tagsConfig from '../../../data/tags_config.json';

const props = defineProps<{
    meta: MerPageMeta;
    data: Record<string, any>;
}>();

const loading = ref(false);
const syncing = ref(false);
const keyword = ref('');
const currentPage = ref(1);
const perPage = ref(20);
const total = ref(0);

const stats = reactive({
    totalTags: 0,
    activeTags: 0,
    assignedProducts: 0,
});

const tags = ref<MerProductTag[]>([]);

// Modal
const showModal = ref(false);
const editId = ref<number | null>(null);
const saving = ref(false);
const form = reactive({
    name: '',
    description: '',
    status: 'published',
});

async function loadTags(page: number = 1) {
    loading.value = true;
    try {
        const res = await tagsApi.data({
            keyword: keyword.value,
            page,
            per_page: perPage.value,
        });
        if (!res.error && res.data) {
            currentPage.value = page;
            total.value = res.data.tags.total || 0;
            tags.value = res.data.tags.items || [];
            Object.assign(stats, res.data.stats || {});
        }
    } catch (e) {
        console.error(e);
    } finally {
        loading.value = false;
    }
}

function openTagModal(t?: MerProductTag) {
    if (t) {
        editId.value = t.id;
        form.name = t.name;
        form.description = t.description;
        form.status = t.status;
    } else {
        editId.value = null;
        form.name = '';
        form.description = '';
        form.status = 'published';
    }
    showModal.value = true;
}

async function submitTagForm() {
    saving.value = true;
    try {
        const res = editId.value
            ? await tagsApi.update(editId.value, form)
            : await tagsApi.store(form);

        if (!res.error) {
            showModal.value = false;
            void loadTags(currentPage.value);
        } else {
            alert(res.message || 'Lỗi khi lưu');
        }
    } catch (e: any) {
        alert(e.message);
    } finally {
        saving.value = false;
    }
}

async function confirmDeleteTag(t: MerProductTag) {
    if (confirm(`Bạn có chắc chắn muốn xóa từ khóa "#${t.name}"?`)) {
        try {
            const res = await tagsApi.destroy(t.id);
            if (!res.error) {
                void loadTags(currentPage.value);
            } else {
                alert(res.message || 'Không thể xóa');
            }
        } catch (e: any) {
            alert(e.message);
        }
    }
}

async function triggerSyncTags() {
    syncing.value = true;
    try {
        const res = await tagsApi.sync();
        if (!res.error) {
            alert(res.message || 'Đồng bộ từ khóa thành công!');
            void loadTags(1);
        } else {
            alert(res.message || 'Đồng bộ thất bại');
        }
    } catch (e: any) {
        alert(e.message);
    } finally {
        syncing.value = false;
    }
}

function exportTagsExcel() {
    const headers = ['ID', 'Tên Từ Khóa', 'Mô Tả', 'Số Lượng Sản Phẩm', 'Trạng Thái', 'Ngày Tạo'];
    const rows = tags.value.map((t) => [
        t.id,
        t.name,
        t.description,
        t.products_count,
        t.status,
        t.created_at,
    ]);
    exportToExcel('danh_sach_tu_khoa_mer', headers, rows);
}

onMounted(() => {
    if (props.data.tags) {
        tags.value = props.data.tags.items || [];
        total.value = props.data.tags.total || 0;
        Object.assign(stats, props.data.stats || {});
    } else {
        void loadTags(1);
    }
});
</script>

<style scoped>
.modal-backdrop-custom {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: rgba(0, 0, 0, 0.5);
    z-index: 1050;
}
</style>
