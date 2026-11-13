<template>
    <div class="container-xl">
        <div class="page-header mb-4">
            <div class="row align-items-center">
                <div class="col">
                    <h2 class="page-title">
                        <i class="me-2 text-primary" :class="isEdit ? 'ti ti-pencil' : 'ti ti-plus'"></i>
                        {{ isEdit ? `${t('edit_source', 'Sửa Source')}: ${source?.name}` : t('add_scrape_source', 'Thêm Scrape Source') }}
                    </h2>
                </div>
                <div class="col-auto">
                    <a :href="routes['mer.scraper.index']" class="btn btn-secondary"><i class="ti ti-arrow-left me-1"></i>{{ t('back', 'Quay lại') }}</a>
                </div>
            </div>
        </div>

        <form @submit.prevent="submit">
            <div class="row">
                <div class="col-12 col-lg-8">
                    <div class="card shadow-sm mb-4">
                        <div class="card-header"><h3 class="card-title">{{ t('basic_info', 'Thông tin cơ bản') }}</h3></div>
                        <div class="card-body">
                            <div class="mb-3">
                                <label class="form-label required">{{ t('source_name', 'Tên nguồn') }}</label>
                                <input v-model="form.name" type="text" class="form-control" placeholder="VD: Genk.vn Công nghệ" required>
                            </div>
                            <div class="mb-3">
                                <label class="form-label required">{{ t('article_list_url', 'URL trang danh sách bài viết') }}</label>
                                <div class="input-group">
                                    <span class="input-group-text"><i class="ti ti-link"></i></span>
                                    <input v-model="form.url" type="url" class="form-control" placeholder="https://genk.vn/cong-nghe.html" required>
                                </div>
                                <div class="form-hint">{{ t('article_list_url_hint', 'URL của trang chứa danh sách bài viết (trang chủ, danh mục...)') }}</div>
                            </div>
                        </div>
                    </div>

                    <div class="card shadow-sm mb-4">
                        <div class="card-header">
                            <h3 class="card-title">CSS Selectors</h3>
                            <div class="card-options">
                                <MerButton size="sm" variant="outline-info" icon="ti ti-flask" :loading="testing" @click="testSelectors">
                                    {{ t('test_selectors', 'Test Selectors') }}
                                </MerButton>
                            </div>
                        </div>
                        <div class="card-body">
                            <div class="alert alert-info mb-4">
                                <i class="ti ti-info-circle me-1"></i>
                                {{ t('css_selector_hint', 'Dùng CSS selector chuẩn (vd: h1.article-title, .detail-content, .list-news a). Để trống nếu muốn dùng giá trị mặc định.') }}
                            </div>
                            <div class="row g-3">
                                <div class="col-12">
                                    <label class="form-label">{{ t('selector_list', 'Selector danh sách bài viết') }} <span class="text-danger">*</span></label>
                                    <input v-model="form.selector_list" type="text" class="form-control font-monospace" placeholder=".list-news h3 a, article.post h2 a">
                                    <div class="form-hint">{{ t('selector_list_hint', 'Selector để lấy các link bài viết từ trang danh sách') }}</div>
                                </div>
                                <div class="col-md-6"><label class="form-label">{{ t('selector_title', 'Selector tiêu đề') }}</label><input v-model="form.selector_title" type="text" class="form-control font-monospace" placeholder="h1, h1.article-title"></div>
                                <div class="col-md-6"><label class="form-label">{{ t('selector_desc', 'Selector mô tả ngắn') }}</label><input v-model="form.selector_description" type="text" class="form-control font-monospace" placeholder=".article-sapo, .description"></div>
                                <div class="col-md-6"><label class="form-label">{{ t('selector_content', 'Selector nội dung bài') }}</label><input v-model="form.selector_content" type="text" class="form-control font-monospace" placeholder=".detail-content, article .content"></div>
                                <div class="col-md-6"><label class="form-label">{{ t('selector_image', 'Selector hình ảnh') }}</label><input v-model="form.selector_image" type="text" class="form-control font-monospace" placeholder=".detail-content img, .article-img img"></div>
                            </div>

                            <div v-if="testResult" class="mt-4">
                                <hr>
                                <h5>{{ t('test_result', 'Kết quả Test') }}</h5>
                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <div class="card p-3" :class="testResult.status === 'success' ? 'bg-success-lt' : 'bg-danger-lt'">
                                            <div class="fw-bold mb-1">Status</div>
                                            <span class="badge" :class="testResult.status === 'success' ? 'bg-success' : 'bg-danger'">{{ testResult.status }}</span>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <div class="card bg-blue-lt p-3">
                                            <div class="fw-bold mb-1">{{ t('links_found', 'Links tìm thấy') }}</div>
                                            <span class="fs-3">{{ testResult.links_found ?? 0 }}</span>
                                        </div>
                                    </div>
                                    <div class="col-12"><strong>{{ t('title', 'Tiêu đề') }}:</strong> {{ testResult.title || t('not_found', 'Không tìm thấy') }}</div>
                                    <div class="col-12"><strong>{{ t('description', 'Mô tả') }}:</strong> {{ testResult.description || t('none', 'Không có') }}</div>
                                    <div class="col-md-6"><strong>{{ t('images_count', 'Số ảnh') }}:</strong> {{ testResult.images_found ?? 0 }}</div>
                                    <div class="col-md-6"><strong>{{ t('content_length', 'Độ dài content') }}:</strong> {{ testResult.content_length ?? 0 }} chars</div>
                                    <div v-if="testResult.images && testResult.images.length" class="col-12">
                                        <strong>{{ t('preview_image', 'Preview ảnh') }}:</strong>
                                        <div class="d-flex gap-2 mt-2">
                                            <img v-for="(img, i) in testResult.images" :key="i" :src="img" style="height: 80px; object-fit: cover; border-radius: 4px;" @error="($event.target as HTMLImageElement).remove()">
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-lg-4">
                    <div class="card shadow-sm mb-4">
                        <div class="card-header"><h3 class="card-title">{{ t('configuration', 'Cấu hình') }}</h3></div>
                        <div class="card-body">
                            <div class="mb-3">
                                <label class="form-check form-switch">
                                    <input v-model="form.is_active" type="checkbox" class="form-check-input">
                                    <span class="form-check-label fw-bold">{{ t('activate', 'Kích hoạt') }}</span>
                                </label>
                                <div class="form-hint">{{ t('activate_hint', 'Bật để cron tự động scrape') }}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label required">{{ t('scrape_interval', 'Chu kỳ quét (phút)') }}</label>
                                <div class="input-group">
                                    <input v-model.number="form.scrape_interval_minutes" type="number" class="form-control" min="1" max="10080" required>
                                    <span class="input-group-text">{{ t('minutes', 'phút') }}</span>
                                </div>
                                <div class="form-hint mt-1">{{ t('scrape_interval_hint', 'Tùy chỉnh thời gian chạy tự động (VD: 1 = mỗi phút, 60 = 1 giờ)') }}</div>
                                <div class="btn-group btn-group-sm mt-2 w-100 flex-wrap" role="group">
                                    <button v-for="m in [1, 5, 15, 30, 60, 360]" :key="m" type="button" class="btn" :class="form.scrape_interval_minutes === m ? 'btn-primary' : 'btn-outline-secondary'" @click="form.scrape_interval_minutes = m">{{ m === 60 ? ('1 ' + t('hours', 'giờ')) : m === 360 ? ('6 ' + t('hours', 'giờ')) : `${m} ${t('minutes', 'phút')}` }}</button>
                                </div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label required">{{ t('max_posts_per_run', 'Tối đa bài/lần chạy') }}</label>
                                <input v-model.number="form.max_posts_per_run" type="number" class="form-control" min="1" max="50" required>
                                <div class="form-hint">{{ t('max_posts_hint', 'Giới hạn số bài mỗi lần cron chạy (1-50)') }}</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label">{{ t('blog_category', 'Danh mục Blog của dự án') }}</label>
                                <MerSelect v-model="form.category_id" :options="categoryOptions" />
                                <div class="form-hint">{{ t('blog_category_hint', 'Bài viết cào về sẽ luôn được gán vào danh mục này') }}</div>
                            </div>
                        </div>
                    </div>

                    <div class="d-grid gap-2">
                        <MerButton type="submit" variant="primary" size="lg" icon="ti ti-device-floppy" :loading="saving">
                            {{ isEdit ? t('update', 'Cập nhật') : t('create_source', 'Tạo Source') }}
                        </MerButton>
                        <a :href="routes['mer.scraper.index']" class="btn btn-secondary">{{ t('cancel', 'Hủy') }}</a>
                    </div>
                </div>
            </div>
        </form>
    </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import type { MerPageMeta, MerScrapeSource, MerBlogCategory, MerScrapeTestResult } from '../../types/mer-admin';
import { scraperApi } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import { t } from '../../services/i18n';
import MerButton from '../MerButton.vue';
import MerSelect from '../MerSelect.vue';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta.routes;

const isEdit = Boolean(props.data.isEdit);
const source = (props.data.source as MerScrapeSource) ?? null;
const categories = (props.data.categories as MerBlogCategory[]) ?? [];

const categoryOptions = computed(() => [
    { value: '', label: t('default_category', '-- Danh mục mặc định của dự án --') },
    ...categories.map(c => ({ value: c.id, label: c.name })),
]);

const form = reactive({
    name: source?.name ?? '',
    url: source?.url ?? '',
    selector_list: source?.selector_list ?? '',
    selector_title: source?.selector_title ?? '',
    selector_description: source?.selector_description ?? '',
    selector_content: source?.selector_content ?? '',
    selector_image: source?.selector_image ?? '',
    category_id: (source?.category_id ?? '') as number | string,
    scrape_interval_minutes: source?.scrape_interval_minutes ?? 60,
    max_posts_per_run: source?.max_posts_per_run ?? 10,
    is_active: source?.is_active ?? true,
});

const testing = ref(false);
const saving = ref(false);
const testResult = ref<MerScrapeTestResult | null>(null);

const pageMeta = computed(() => props.meta);

function buildPayload(): Record<string, string> {
    return {
        name: form.name,
        url: form.url,
        selector_list: form.selector_list,
        selector_title: form.selector_title,
        selector_content: form.selector_content,
        selector_image: form.selector_image,
        selector_description: form.selector_description,
    };
}

async function testSelectors(): Promise<void> {
    if (!form.url) {
        notifyError(t('please_enter_url_first', 'Vui lòng nhập URL trước'));
        return;
    }
    testing.value = true;
    const res = await scraperApi.test(buildPayload());
    testing.value = false;
    if (res.error) {
        notifyError(res.message || t('error_testing_selectors', 'Lỗi khi test selectors'));
        return;
    }
    testResult.value = res.data ?? null;
}

function toFormData(): FormData {
    const fd = new FormData();
    fd.append('name', form.name);
    fd.append('url', form.url);
    fd.append('selector_list', form.selector_list);
    fd.append('selector_title', form.selector_title);
    fd.append('selector_description', form.selector_description);
    fd.append('selector_content', form.selector_content);
    fd.append('selector_image', form.selector_image);
    if (form.category_id !== '') {
        fd.append('category_id', String(form.category_id));
    }
    fd.append('scrape_interval_minutes', String(form.scrape_interval_minutes));
    fd.append('max_posts_per_run', String(form.max_posts_per_run));
    if (form.is_active) {
        fd.append('is_active', '1');
    }
    return fd;
}

async function submit(): Promise<void> {
    saving.value = true;
    const fd = toFormData();
    const res = isEdit
        ? await scraperApi.update(Number(props.data.sourceId), fd)
        : await scraperApi.store(fd);
    saving.value = false;

    if (res.error) {
        notifyError(res.message || t('save_failed', 'Lưu thất bại'));
        return;
    }
    notifySuccess(res.message || (isEdit ? t('update_success', 'Cập nhật thành công!') : t('create_source_success', 'Tạo source thành công!')));
    window.location.href = pageMeta.value.routes['mer.scraper.index'];
}
</script>
