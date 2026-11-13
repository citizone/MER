<template>
    <div>
        <div class="row g-3 mb-4">
            <div class="col-12">
                <div class="card border-0 shadow-sm text-white" style="background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%) !important;">
                    <div class="card-body p-4">
                        <div class="row align-items-center">
                            <div class="col-lg-8">
                                <div class="d-flex align-items-center mb-2">
                                    <span class="badge bg-warning text-dark me-2 px-2 py-1 fw-bold fs-6"><i class="ti ti-sparkles me-1"></i>AI FAST POSTER</span>
                                    <h2 class="card-title text-white mb-0 fw-bold fs-2">{{ t('fast_import_header_title', 'Đăng Nhanh Sản Phẩm Chuẩn SEO Từ Ảnh & Dữ Liệu Thô') }}</h2>
                                </div>
                                <p class="text-white-50 mb-0 fs-5" style="max-width: 750px;">
                                    {{ t('fast_import_header_desc', 'Dán trực tiếp đoạn văn bản SEO từ AI/Content Writer và upload ảnh. Hệ thống tự động bóc tách Title, Permalink, Giá, Mô tả, Thông số kỹ thuật, nạp ảnh vào Media và tạo/cập nhật sản phẩm tức thì.') }}
                                </p>
                            </div>
                            <div class="col-lg-4 text-lg-end mt-3 mt-lg-0">
                                <MerButton variant="light" custom-class="text-primary fw-bold shadow-sm" icon="ti ti-clipboard-text" @click="loadSample">
                                    {{ t('paste_sample_dell', 'Dán Mẫu Thử Nghiệm (Dell 15)') }}
                                </MerButton>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="row g-3">
            <!-- Form -->
            <div class="col-12 col-xl-7">
                <div class="card border-0 shadow-sm">
                    <div class="card-header bg-body py-3 border-bottom d-flex align-items-center justify-content-between">
                        <h3 class="card-title mb-0 fw-bold d-flex align-items-center"><i class="ti ti-forms text-primary me-2 fs-3"></i>{{ t('input_product_data', 'Nhập Dữ Liệu Sản Phẩm') }}</h3>
                        <span class="text-muted small">{{ t('auto_detect_fields', 'Tự động nhận diện trường') }}</span>
                    </div>
                    <div class="card-body p-3 p-md-4">
                        <form ref="formEl" @submit.prevent="process">
                            <div class="mb-4">
                                <label class="form-label fw-bold d-flex align-items-center justify-content-between">
                                    <span><i class="ti ti-photo-plus text-primary me-1"></i>{{ t('upload_product_images', '1. Tải Lên Hình Ảnh Sản Phẩm (Nhiều ảnh)') }}</span>
                                    <span class="badge bg-secondary-subtle text-secondary small">{{ images.length }} {{ t('images_selected', 'ảnh được chọn') }}</span>
                                </label>
                                <div
                                    class="upload-dropzone p-3 p-md-4 text-center border border-2 border-dashed rounded-3 bg-light position-relative"
                                    style="cursor: pointer;"
                                    @click="fileEl?.click()"
                                    @dragover.prevent
                                    @drop.prevent="onDrop"
                                >
                                    <input ref="fileEl" type="file" name="images[]" multiple accept="image/*" class="position-absolute top-0 start-0 w-100 h-100 opacity-0" style="cursor: pointer;" @change="onFileChange">
                                    <div class="py-2">
                                        <i class="ti ti-cloud-upload fs-1 text-primary mb-2"></i>
                                        <div class="fw-semibold text-dark fs-5">{{ t('drag_drop_images', 'Kéo thả ảnh vào đây hoặc bấm để chọn ảnh từ máy tính') }}</div>
                                        <div class="text-muted small mt-1">{{ t('supported_image_types', 'Hỗ trợ JPG, PNG, WEBP, GIF. Ảnh đầu tiên là Ảnh đại diện, các ảnh sau vào Thư viện Gallery.') }}</div>
                                    </div>
                                </div>
                                <div v-if="previews.length" class="row g-2 mt-2">
                                    <div v-for="(src, i) in previews" :key="i" class="col-auto">
                                        <div class="preview-img-box">
                                            <img :src="src" alt="preview">
                                            <span v-if="i === 0" class="featured-tag">{{ t('featured_image', 'ĐẠI DIỆN') }}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="mb-4">
                                <label class="form-label fw-bold d-flex align-items-center"><i class="ti ti-target text-primary me-1"></i>{{ t('target_storage_goal', '2. Mục Tiêu Lưu Trữ (Cập nhật hoặc Tạo mới)') }}</label>
                                <div class="input-group">
                                    <span class="input-group-text bg-light text-muted"><i class="ti ti-link"></i></span>
                                    <input v-model="targetProduct" name="target_product" type="text" class="form-control" placeholder="Để trống để TẠO MỚI, hoặc dán link edit / ID (ví dụ: .../products/edit/464 hoặc 464)">
                                    <button type="button" class="btn btn-outline-secondary" :title="t('clear_target', 'Xóa mục tiêu')" @click="targetProduct = ''"><i class="ti ti-x"></i></button>
                                </div>
                                <div class="form-text text-muted">{{ t('target_product_hint', 'Nếu nhập ID hoặc link sản phẩm, hệ thống sẽ cập nhật đè nội dung, giá, SEO và nạp thêm ảnh vào sản phẩm đó.') }}</div>
                            </div>

                            <div class="mb-4">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <label class="form-label fw-bold mb-0"><i class="ti ti-file-text text-primary me-1"></i>{{ t('paste_raw_seo_text', '3. Dán Nội Dung Văn Bản Thô (Raw SEO Text)') }}</label>
                                    <button type="button" class="btn btn-sm btn-ghost-danger py-0 px-2" @click="rawText = ''"><i class="ti ti-trash me-1"></i>{{ t('clear_content', 'Xóa nội dung') }}</button>
                                </div>
                                <textarea v-model="rawText" name="raw_text" rows="12" class="form-control font-monospace" style="font-size: 13px; line-height: 1.6;" placeholder="Dán toàn bộ bài viết chứa SEO Title, SEO description, Permalink, Mô tả, Đặc điểm nổi bật, Bảng thông số kỹ thuật... vào đây..."></textarea>
                            </div>

                            <div class="d-flex flex-wrap align-items-center gap-2 pt-2 border-top">
                                <MerButton type="submit" variant="primary" icon="ti ti-bolt" custom-class="px-4 py-2 fw-bold shadow-sm" :loading="processing">
                                    <span>{{ t('post_product_seo_now', 'ĐĂNG SẢN PHẨM CHUẨN SEO NGAY') }}</span>
                                </MerButton>
                                <MerButton type="button" variant="outline-secondary" icon="ti ti-eye" custom-class="px-3 py-2 fw-semibold" :loading="previewing" @click="preview">
                                    {{ t('preview_extraction', 'Xem trước bóc tách') }}
                                </MerButton>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Result -->
            <div class="col-12 col-xl-5">
                <div class="card border-0 shadow-sm h-100">
                    <div class="card-header bg-body py-3 border-bottom d-flex align-items-center justify-content-between">
                        <h3 class="card-title mb-0 fw-bold d-flex align-items-center"><i class="ti ti-device-desktop-analytics text-success me-2 fs-3"></i>{{ t('result_and_seo_card', 'Kết Quả & Thẻ Sản Phẩm SEO') }}</h3>
                        <span v-if="result" class="badge fw-bold" :class="isPreview ? 'bg-warning-subtle text-warning' : 'bg-success-subtle text-success'">
                            {{ isPreview ? t('preview_badge', 'XEM TRƯỚC') : (result.is_new ? t('created_successfully', 'TẠO MỚI THÀNH CÔNG') : t('updated_successfully', 'CẬP NHẬT THÀNH CÔNG')) }}
                        </span>
                    </div>
                    <div class="card-body p-3 p-md-4">
                        <div v-if="!result" class="text-center py-5 text-muted">
                            <div class="mb-3"><span class="avatar avatar-xl bg-light text-secondary rounded-circle shadow-sm"><i class="ti ti-sparkles fs-1"></i></span></div>
                            <h4 class="fw-bold text-dark">{{ t('no_processed_data', 'Chưa có dữ liệu xử lý') }}</h4>
                            <p class="text-muted small mb-3" style="max-width: 320px; margin: 0 auto;">{{ t('no_processed_data_hint', 'Dán nội dung vào ô bên trái hoặc bấm "Dán Mẫu Thử Nghiệm" rồi nhấn nút Đăng Sản Phẩm.') }}</p>
                        </div>

                        <div v-else>
                            <div class="alert alert-success d-flex align-items-center justify-content-between p-3 rounded-3 mb-3 border-0 shadow-sm">
                                <div class="d-flex align-items-center">
                                    <i class="ti ti-circle-check-filled fs-2 text-success me-2"></i>
                                    <div>
                                        <strong class="d-block text-success">{{ isPreview ? t('preview_structure', 'Xem trước cấu trúc phân tích') : (result.is_new ? t('create_product_success', 'Tạo mới sản phẩm thành công!') : `${t('updated_product', 'Đã cập nhật vào Sản phẩm')} #${result.product_id}!`) }}</strong>
                                        <span class="small text-muted">{{ isPreview ? t('preview_explain', 'Dưới đây là cấu trúc sau khi AI bóc tách. Nhấn ĐĂNG NGAY để lưu vào CSDL.') : t('saved_metadata_explain', 'Dữ liệu, hình ảnh và SEO metadata đã được lưu hoàn tất.') }}</span>
                                    </div>
                                </div>
                                <div v-if="!isPreview" class="d-flex gap-1">
                                    <a :href="result.edit_url || '#'" target="_blank" class="btn btn-sm btn-success fw-bold shadow-sm"><i class="ti ti-edit me-1"></i>{{ t('edit', 'Chỉnh sửa') }} (#{{ result.product_id }})</a>
                                    <a :href="result.view_url || '#'" target="_blank" class="btn btn-sm btn-outline-success" :title="t('view_on_web', 'Xem ngoài web')"><i class="ti ti-external-link"></i></a>
                                </div>
                            </div>

                            <div class="card border rounded-3 overflow-hidden shadow-none mb-3">
                                <div class="row g-0">
                                    <div class="col-4 bg-light d-flex align-items-center justify-content-center p-2 border-end">
                                        <img :src="result.image || placeholderImg" class="img-fluid rounded" style="max-height: 130px; object-fit: contain;" alt="Ảnh">
                                    </div>
                                    <div class="col-8 p-3">
                                        <div class="d-flex align-items-center gap-1 mb-1">
                                            <span class="badge bg-blue-subtle text-blue">{{ result.sku || 'SKU' }}</span>
                                            <span class="badge bg-green-subtle text-green">Published</span>
                                        </div>
                                        <h4 class="fw-bold text-dark mb-1 line-clamp-2" style="font-size: 15px;">{{ result.name || t('unnamed', 'Chưa rõ tên') }}</h4>
                                        <div class="text-danger fw-bold fs-4 mb-1">{{ result.price_format || '0 đ' }}</div>
                                        <div class="text-muted small">{{ result.images_count || 0 }} {{ t('attached_images', 'ảnh đính kèm') }}</div>
                                    </div>
                                </div>
                            </div>

                            <div class="mb-3 p-3 rounded-3 bg-light border">
                                <div class="fw-bold text-primary mb-2 small text-uppercase"><i class="ti ti-search me-1"></i>{{ t('seo_google_snippet', 'Thẻ SEO Google Snippet') }}</div>
                                <div class="mb-2"><div class="small text-muted">SEO Title:</div><div class="fw-semibold text-primary" style="font-size: 13.5px;">{{ result.seo_title || result.name }}</div></div>
                                <div class="mb-2"><div class="small text-muted">{{ t('permalink', 'Đường dẫn tĩnh (Permalink):') }}</div><code class="text-dark bg-white px-2 py-1 rounded border d-inline-block small">{{ result.permalink }}</code></div>
                                <div><div class="small text-muted">SEO Description:</div><div class="small text-muted fst-italic">{{ result.seo_description }}</div></div>
                            </div>

                            <div class="mb-3">
                                <span class="fw-bold small text-secondary text-uppercase">{{ t('detailed_content_compiled', 'Nội dung chi tiết đã biên soạn:') }}</span>
                                <div class="p-3 bg-white border rounded-3 mt-2" style="max-height: 280px; overflow-y: auto; font-size: 13px;" v-html="result.rendered_content"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { MerPageMeta } from '../../types/mer-admin';
import { fastImportApi } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import { t } from '../../services/i18n';
import MerButton from '../MerButton.vue';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
void props;

const formEl = ref<HTMLFormElement | null>(null);
const fileEl = ref<HTMLInputElement | null>(null);
const rawText = ref('');
const targetProduct = ref('');
const images = ref<File[]>([]);
const previews = ref<string[]>([]);
const processing = ref(false);
const previewing = ref(false);
const isPreview = ref(false);

interface FastImportResult {
    is_new?: boolean;
    product_id?: number | string;
    name?: string;
    sku?: string;
    price_format?: string;
    image?: string | null;
    images_count?: number;
    permalink?: string;
    edit_url?: string;
    view_url?: string;
    seo_title?: string;
    seo_description?: string;
    rendered_content?: string;
}

const result = ref<FastImportResult | null>(null);

const placeholderImg = 'data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22120%22%20height%3D%22120%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22100%25%22%20height%3D%22100%25%22%20fill%3D%22%23eee%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20fill%3D%22%23aaa%22%20dy%3D%22.3em%22%20text-anchor%3D%22middle%22%3ENo%20Image%3C%2Ftext%3E%3C%2Fsvg%3E';

const sampleText = `SEO TitleLaptop Dell 15 DC15250 i5-1334U Chính Hãng, Giá Tốt (53 ký tự)
SEO descriptionMua laptop Dell 15 DC15250 (i5-1334U, 8GB DDR5, SSD 512GB, 15.6 inch FHD Touch, Win 11) chính hãng, giá 18.000.000đ, bảo hành 12 tháng tại Linh Kiện Anh Mập! (161 ký tự)
Permalinklaptop-dell-15-dc15250-i5-1334u
Index / NoindexIndex

Mô tả chi tiết sản phẩm (Dùng để đăng lên Website)
Laptop Dell 15 DC15250 là sự lựa chọn hoàn hảo cho học sinh, sinh viên và nhân viên văn phòng.

🌟 Đặc điểm nổi bật
Hiệu năng mạnh mẽ: Intel Core i5-1334U thế hệ mới kết hợp 8GB RAM DDR5 tốc độ cao.
Không gian lưu trữ rộng rãi: Ổ cứng SSD 512GB NVMe.
Màn hình cảm ứng 15.6 inch FHD Touch.
Hệ điều hành bản quyền: Windows 11.

📊 Thông số kỹ thuật chi tiết
Hạng mụcThông số kỹ thuật
Tên sản phẩmLaptop Dell 15 DC15250
Vi xử lý (CPU)Intel Core i5-1334U
Bộ nhớ (RAM)8GB DDR5
Ổ cứng (SSD)512GB NVMe SSD
Màn hình15.6 inch Full HD (FHD) Touch (Cảm ứng)
Hệ điều hànhWindows 11
Giá bán18.000.000đ
Bảo hành12 tháng`;

function loadSample(): void {
    rawText.value = sampleText;
    targetProduct.value = 'https://linhkienanhmap.shop/admin/ecommerce/products/edit/464';
    notifySuccess('Đã nạp mẫu bài viết Dell 15 & ID mục tiêu #464!');
}

function onFileChange(e: Event): void {
    const input = e.target as HTMLInputElement;
    setFiles(Array.from(input.files ?? []));
}

function onDrop(e: DragEvent): void {
    setFiles(Array.from(e.dataTransfer?.files ?? []));
}

function setFiles(files: File[]): void {
    images.value = files;
    previews.value = files.map(() => '');
    files.forEach((file, i) => {
        const reader = new FileReader();
        reader.onload = (evt) => {
            previews.value[i] = String(evt.target?.result ?? '');
        };
        reader.readAsDataURL(file);
    });
}

function syncFilesToForm(): void {
    const dt = new DataTransfer();
    for (const f of images.value) {
        dt.items.add(f);
    }
    const input = fileEl.value;
    if (input) {
        input.files = dt.files;
    }
}

async function preview(): Promise<void> {
    const text = rawText.value.trim();
    if (!text) {
        notifyError('Vui lòng dán văn bản nội dung trước khi xem trước!');
        return;
    }
    previewing.value = true;
    const res = await fastImportApi.preview(text);
    previewing.value = false;
    if (res.error) {
        notifyError(res.message || 'Lỗi bóc tách dữ liệu');
        return;
    }
    const d = (res.data ?? {}) as Record<string, unknown>;
    isPreview.value = true;
    result.value = {
        is_new: !targetProduct.value,
        product_id: targetProduct.value ? (targetProduct.value.match(/\d+$/)?.[0] ?? 'Mới') : 'Mới',
        name: String(d.product_name ?? ''),
        sku: 'LKAM-TỰ-ĐỘNG',
        price_format: `${new Intl.NumberFormat('vi-VN').format(Number(d.price ?? 0))} đ`,
        image: null,
        images_count: images.value.length,
        permalink: String(d.permalink ?? ''),
        seo_title: String(d.seo_title ?? ''),
        seo_description: String(d.seo_description ?? ''),
        rendered_content: String(d.rendered_content ?? ''),
    };
    notifySuccess('Đã bóc tách thành công! Xem thẻ kết quả bên phải.');
}

async function process(): Promise<void> {
    const text = rawText.value.trim();
    if (!text) {
        notifyError('Vui lòng dán nội dung bài viết trước khi thực hiện!');
        return;
    }

    const fd = new FormData();
    fd.append('raw_text', rawText.value);
    if (targetProduct.value.trim()) {
        fd.append('target_product', targetProduct.value.trim());
    }
    for (const f of images.value) {
        fd.append('images[]', f);
    }

    processing.value = true;
    const res = await fastImportApi.process(fd);
    processing.value = false;

    if (res.error) {
        notifyError(res.message || 'Có lỗi xảy ra khi nhập sản phẩm!');
        return;
    }
    isPreview.value = false;
    result.value = (res.data ?? {}) as FastImportResult;
    notifySuccess(res.message || 'Nhập sản phẩm thành công!');
}
</script>

<style scoped>
.upload-dropzone:hover {
    border-color: var(--tblr-primary) !important;
    background-color: rgba(var(--tblr-primary-rgb), 0.03) !important;
}
.line-clamp-2 {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
.preview-img-box {
    position: relative;
    width: 80px;
    height: 80px;
    border-radius: 8px;
    overflow: hidden;
    border: 2px solid #e2e8f0;
    background: #fff;
}
.preview-img-box img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.preview-img-box .featured-tag {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    background: rgba(32, 107, 196, 0.85);
    color: #fff;
    font-size: 9px;
    text-align: center;
    padding: 1px 0;
    font-weight: bold;
}
</style>
