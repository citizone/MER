<template>
    <div class="docs-root">
        <aside class="sidebar p-3 d-flex flex-column">
            <div class="d-flex align-items-center mb-4 pb-3 border-bottom border-secondary">
                <span class="avatar bg-primary text-white me-2"><i class="ti ti-cpu fs-2"></i></span>
                <div>
                    <h3 class="h4 text-white mb-0">MER API v2</h3>
                    <span class="badge bg-success-lt fs-7">Developer Portal</span>
                </div>
            </div>

            <div class="mb-3">
                <input v-model="search" type="text" class="form-control form-control-sm bg-dark border-secondary text-white" :placeholder="t('quick_search_endpoint', 'Tìm nhanh endpoint...')">
            </div>

            <div class="flex-grow-1 overflow-auto">
                <div class="text-uppercase text-secondary fw-bold fs-7 mb-2 px-2">{{ t('getting_started', 'Bắt Đầu') }}</div>
                <ul class="nav flex-column mb-3">
                    <li class="nav-item"><a href="#intro" class="nav-link"><i class="ti ti-info-circle me-2"></i>{{ t('overview', 'Tổng quan') }}</a></li>
                    <li class="nav-item"><a href="#auth" class="nav-link"><i class="ti ti-key me-2"></i>{{ t('auth_and_api_key', 'Xác thực & API Key') }}</a></li>
                    <li class="nav-item"><a href="#interactive-console" class="nav-link text-warning"><i class="ti ti-terminal me-2"></i>Interactive Tester</a></li>
                    <li class="nav-item"><a href="#errors" class="nav-link"><i class="ti ti-alert-triangle me-2"></i>{{ t('http_error_codes', 'Mã lỗi HTTP') }}</a></li>
                </ul>

                <div class="text-uppercase text-secondary fw-bold fs-7 mb-2 px-2">{{ t('endpoint_groups', 'Nhóm Endpoints') }}</div>
                <div v-for="(items, groupName) in filteredGroups" :key="groupName" class="mb-2">
                    <div class="fw-semibold text-white px-2 py-1 fs-6 d-flex align-items-center justify-content-between">
                        <span>{{ groupName }}</span>
                        <span class="badge bg-secondary-lt fs-7">{{ items.length }}</span>
                    </div>
                    <ul class="nav flex-column">
                        <li v-for="item in items" :key="item.id" class="nav-item">
                            <a :href="`#ep-${item.id}`" class="nav-link py-1 d-flex align-items-center">
                                <span class="badge me-2" :class="methodClass(item.method)" style="font-size: 10px; padding: 2px 5px;">{{ item.method }}</span>
                                <span class="text-truncate">{{ item.path }}</span>
                            </a>
                        </li>
                    </ul>
                </div>
            </div>

            <div class="pt-3 border-top border-secondary text-center small text-muted">
                Linh Kiện Anh Mập &copy; {{ new Date().getFullYear() }}
            </div>
        </aside>

        <main class="main-content">
            <section id="intro" class="mb-5">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <h1 class="text-white fw-bold display-6 mb-0">{{ t('api_docs_title', 'Tài Liệu MER RESTful API v2') }}</h1>
                    <a :href="`${payload.baseUrl}/openapi`" target="_blank" class="btn btn-sm btn-outline-info"><i class="ti ti-download me-1"></i>{{ t('download_openapi_spec', 'Tải OpenAPI Spec') }}</a>
                </div>
                <p class="fs-5 text-secondary">
                    {{ t('api_docs_intro', 'Hệ thống API RESTful chuẩn mực cho phép các đối tác, ứng dụng di động, vi dịch vụ và hệ thống bên ngoài kết nối, truy vấn dữ liệu sản phẩm, danh mục chuẩn SEO, kích hoạt crawler và quản lý vi dịch vụ.') }}
                </p>
                <div class="card bg-dark border-secondary mb-4">
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-md-6">
                                <label class="form-label text-muted">{{ t('official_api_base_url', 'API Base URL chính thức:') }}</label>
                                <div class="input-group">
                                    <input type="text" class="form-control font-monospace bg-black text-info border-secondary" readonly :value="payload.baseUrl">
                                    <button class="btn btn-outline-secondary" @click="copyText(payload.baseUrl)"><i class="ti ti-copy"></i></button>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label text-muted">{{ t('data_format', 'Định dạng dữ liệu:') }}</label>
                                <div class="form-control font-monospace bg-black text-success border-secondary">Content-Type: application/json; charset=utf-8</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section id="auth" class="mb-5">
                <h2 class="text-white border-bottom border-secondary pb-2 mb-3"><i class="ti ti-lock me-2 text-warning"></i>{{ t('auth_and_permissions', 'Xác Thực & Phân Quyền') }}</h2>
                <p>{{ t('auth_header_explain', 'Mọi yêu cầu tới endpoint có yêu cầu quyền (read, write, delete, admin) bắt buộc truyền Header X-API-KEY:') }}</p>
                <div class="code-block p-3 mb-3">
                    <pre class="text-info mb-0"><code># Header xác thực chuẩn:
X-API-KEY: your_mer_api_key_here

# Hoặc truyền qua Query Parameter:
{{ payload.baseUrl }}?api_key=your_mer_api_key_here</code></pre>
                </div>
                <div class="table-responsive">
                    <table class="table table-dark table-bordered">
                        <thead><tr><th>{{ t('permission_col', 'Phân quyền') }}</th><th>{{ t('scope_description_col', 'Mô tả phạm vi truy cập') }}</th></tr></thead>
                        <tbody>
                            <tr><td><span class="badge bg-green-lt">PUBLIC</span></td><td>Endpoint công khai, không cần API Key.</td></tr>
                            <tr><td><span class="badge bg-blue-lt">READ</span></td><td>Truy vấn và lấy danh sách dữ liệu.</td></tr>
                            <tr><td><span class="badge bg-yellow-lt">WRITE</span></td><td>Tạo mới dữ liệu, kích hoạt cào dữ liệu.</td></tr>
                            <tr><td><span class="badge bg-orange-lt">DELETE</span></td><td>Xóa bản ghi nguồn cào hoặc dữ liệu scraper.</td></tr>
                            <tr><td><span class="badge bg-red-lt">ADMIN</span></td><td>Toàn quyền: cập nhật tồn kho hàng loạt, cron jobs, logs, cấu hình.</td></tr>
                        </tbody>
                    </table>
                </div>
            </section>

            <section id="interactive-console" class="mb-5">
                <div class="console-box p-4 shadow">
                    <div class="d-flex align-items-center justify-content-between mb-3">
                        <h2 class="text-warning h3 mb-0"><i class="ti ti-terminal me-2"></i>{{ t('live_tester', 'Trình Kiểm Tra Trực Tiếp') }}</h2>
                        <span class="badge bg-warning-lt">Live Tester</span>
                    </div>
                    <div class="row g-2 mb-3">
                        <div class="col-md-2">
                            <select v-model="console.method" class="form-select bg-dark text-white border-secondary fw-bold">
                                <option>GET</option><option>POST</option><option>PUT</option><option>DELETE</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <div class="input-group">
                                <span class="input-group-text bg-dark border-secondary text-secondary">/api/v2</span>
                                <input v-model="console.path" type="text" class="form-control bg-dark text-white border-secondary font-monospace" placeholder="/products">
                            </div>
                        </div>
                        <div class="col-md-4">
                            <input v-model="console.key" type="text" class="form-control bg-dark text-white border-secondary font-monospace" placeholder="X-API-KEY (nếu có)">
                        </div>
                    </div>
                    <div v-if="console.method !== 'GET' && console.method !== 'DELETE'" class="mb-3">
                        <label class="form-label text-muted small">Request Body (JSON format):</label>
                        <textarea v-model="console.body" class="form-control bg-dark text-white border-secondary font-monospace" rows="3" placeholder='{"name": "test"}'></textarea>
                    </div>
                    <div class="d-flex justify-content-between align-items-center mb-3">
                        <MerButton variant="warning" icon="ti ti-send" custom-class="px-4" :loading="console.loading" @click="runConsole">
                            {{ t('send_request', 'Gửi Yêu Cầu') }} (Send Request)
                        </MerButton>
                        <div>
                            <span class="badge" :class="console.statusClass">Status: {{ console.status || '---' }}</span>
                            <span class="badge bg-dark text-info">{{ console.time }}</span>
                        </div>
                    </div>
                    <div class="code-block p-3">
                        <div class="text-muted small mb-1">{{ t('response_output', 'Kết quả trả về') }} (Response JSON):</div>
                        <pre class="text-success mb-0 font-monospace" style="max-height: 350px; overflow-y: auto;">{{ console.output }}</pre>
                    </div>
                </div>
            </section>

            <section id="endpoints-list" class="mb-5">
                <h2 class="text-white border-bottom border-secondary pb-2 mb-4"><i class="ti ti-list me-2 text-primary"></i>{{ t('api_endpoints_detail_list', 'Chi Tiết Danh Sách RESTful API Endpoints') }}</h2>

                <div v-for="ep in endpoints" :key="ep.id" class="endpoint-card p-4" :id="`ep-${ep.id}`">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge fs-6 fw-bold px-3 py-1" :class="methodClass(ep.method)">{{ ep.method }}</span>
                            <span class="fs-5 font-monospace text-white fw-bold">/api/v2{{ ep.path }}</span>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-secondary-lt">{{ ep.group }}</span>
                            <span class="badge bg-primary-lt">{{ t('permission', 'Quyền') }}: {{ String(ep.permission).toUpperCase() }}</span>
                            <button type="button" class="btn btn-sm btn-outline-warning" @click="fillTester(ep)">
                                <i class="ti ti-terminal me-1"></i>{{ t('test_now', 'Test Ngay') }}
                            </button>
                        </div>
                    </div>

                    <h4 class="text-white mb-2">{{ ep.name }}</h4>
                    <p class="text-secondary mb-3">{{ ep.description }}</p>

                    <div v-if="ep.parameters && ep.parameters.length" class="mb-3">
                        <div class="text-muted small fw-bold mb-1">{{ t('parameters_body', 'Tham số (Parameters / Body):') }}</div>
                        <div class="table-responsive">
                            <table class="table table-sm table-dark table-bordered mb-0">
                                <thead><tr class="text-secondary"><th>{{ t('name', 'Tên') }}</th><th>{{ t('data_type', 'Kiểu dữ liệu') }}</th><th>{{ t('required', 'Bắt buộc') }}</th><th>{{ t('description', 'Mô tả') }}</th></tr></thead>
                                <tbody>
                                    <tr v-for="(param, i) in ep.parameters" :key="i">
                                        <td><code>{{ param.name }}</code></td>
                                        <td><span class="text-info">{{ param.type || 'string' }}</span></td>
                                        <td><span v-if="param.required" class="text-danger fw-bold">{{ t('required', 'Bắt buộc') }}</span><span v-else class="text-muted">{{ t('optional', 'Tùy chọn') }}</span></td>
                                        <td class="text-secondary">{{ param.description }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div class="mb-3">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <div class="text-muted small fw-bold">{{ t('sample_code', 'Code Mẫu Gọi API:') }}</div>
                            <div class="btn-group btn-group-sm">
                                <button v-for="lang in ['curl', 'js', 'php', 'python']" :key="lang" type="button" class="btn btn-outline-secondary" :class="{ active: snippetLangs[ep.id] === lang }" @click="snippetLangs[ep.id] = lang">{{ lang === 'js' ? 'JS Fetch' : lang.toUpperCase() }}</button>
                            </div>
                        </div>
                        <div class="code-block p-3">
                            <button class="btn btn-sm btn-outline-light position-absolute top-0 end-0 m-2" type="button" :title="t('copy_code', 'Sao chép code')" @click="copyText(snippet(ep))">
                                <i class="ti ti-copy"></i>
                            </button>
                            <pre class="mb-0 text-info font-monospace fs-7"><code>{{ snippet(ep) }}</code></pre>
                        </div>
                    </div>

                    <div v-if="ep.response_sample">
                        <div class="text-muted small fw-bold mb-1">{{ t('response_sample_title', 'Mẫu Phản Hồi Trả Về (200 OK):') }}</div>
                        <div class="code-block p-3">
                            <pre class="text-success mb-0 font-monospace fs-7"><code>{{ pretty(ep.response_sample) }}</code></pre>
                        </div>
                    </div>
                </div>
            </section>

            <section id="errors" class="mb-5">
                <h2 class="text-white border-bottom border-secondary pb-2 mb-3"><i class="ti ti-alert-triangle me-2 text-danger"></i>{{ t('http_status_codes_table', 'Bảng Mã Trạng Thái & Xử Lý Lỗi') }}</h2>
                <div class="table-responsive">
                    <table class="table table-dark table-bordered">
                        <thead><tr><th style="width: 120px;">{{ t('http_code', 'Mã HTTP') }}</th><th>{{ t('meaning', 'Ý nghĩa') }}</th><th>{{ t('cause_and_solution', 'Nguyên nhân & Hướng dẫn xử lý') }}</th></tr></thead>
                        <tbody>
                            <tr><td><span class="badge bg-success">200 OK</span></td><td>{{ t('success', 'Thành công') }}</td><td>{{ t('error_200_desc', 'Yêu cầu đã được xử lý và trả về dữ liệu mong đợi.') }}</td></tr>
                            <tr><td><span class="badge bg-warning text-dark">400 Bad Request</span></td><td>{{ t('bad_request', 'Dữ liệu không hợp lệ') }}</td><td>{{ t('error_400_desc', 'Thiếu tham số bắt buộc hoặc định dạng JSON sai.') }}</td></tr>
                            <tr><td><span class="badge bg-danger">401 Unauthorized</span></td><td>{{ t('unauthorized', 'Chưa xác thực') }}</td><td>{{ t('error_401_desc', 'Thiếu Header X-API-KEY hoặc API Key không tồn tại.') }}</td></tr>
                            <tr><td><span class="badge bg-danger">403 Forbidden</span></td><td>{{ t('forbidden', 'Không có quyền / Bị tắt') }}</td><td>{{ t('error_403_desc', 'Endpoint bị tắt hoặc API Key không đủ scope.') }}</td></tr>
                            <tr><td><span class="badge bg-secondary">404 Not Found</span></td><td>{{ t('not_found', 'Không tìm thấy') }}</td><td>{{ t('error_404_desc', 'Bản ghi ID hoặc đường dẫn endpoint không tồn tại.') }}</td></tr>
                            <tr><td><span class="badge bg-warning text-dark">429 Too Many Requests</span></td><td>{{ t('rate_limited', 'Vượt giới hạn tần suất') }}</td><td>{{ t('error_429_desc', 'Vượt quá số lượng request cho phép mỗi phút.') }}</td></tr>
                            <tr><td><span class="badge bg-danger">503 Service Unavailable</span></td><td>{{ t('service_unavailable', 'API đang tạm dừng') }}</td><td>{{ t('error_503_desc', 'Toàn bộ hệ thống MER RESTful API v2 đang bảo trì hoặc bị tắt.') }}</td></tr>
                        </tbody>
                    </table>
                </div>
            </section>
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import type { MerDocsPageData, MerDocEndpoint } from '../../types/mer-admin';
import { copyToClipboard } from '../../services/merAdminClient';
import { t } from '../../services/i18n';
import MerButton from '../MerButton.vue';

const props = defineProps<{ data: MerDocsPageData }>();

const payload = reactive({ baseUrl: props.data.baseUrl });
const search = ref('');
const snippetLangs = reactive<Record<number, string>>({});

const console_ = reactive({
    method: 'GET',
    path: '/products',
    key: '',
    body: '',
    loading: false,
    status: '',
    statusClass: 'badge bg-secondary',
    time: '0ms',
    output: 'Nhấn "Gửi Yêu Cầu" để kiểm tra kết quả trả về từ máy chủ...',
});
const console = console_;

const filteredGroups = computed<Record<string, MerDocEndpoint[]>>(() => {
    const q = search.value.toLowerCase().trim();
    const out: Record<string, MerDocEndpoint[]> = {};
    for (const [group, items] of Object.entries(props.data.grouped ?? {})) {
        const filtered = items.filter((item) => {
            if (!q) {
                return true;
            }
            return `${item.name} ${item.path} ${item.method}`.toLowerCase().includes(q);
        });
        if (filtered.length) {
            out[group] = filtered;
        }
    }
    return out;
});

const endpoints = computed<MerDocEndpoint[]>(() => Object.values(filteredGroups.value).flat());

function methodClass(method: string): string {
    return `method-${String(method).toLowerCase()}`;
}

function pretty(value: unknown): string {
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

function snippet(ep: MerDocEndpoint): string {
    const lang = snippetLangs[ep.id] ?? 'curl';
    const url = `${payload.baseUrl}${ep.path}`;
    switch (lang) {
        case 'js':
            return `fetch("${url}", {\n  method: "${ep.method}",\n  headers: {\n    "Accept": "application/json",\n    "X-API-KEY": "YOUR_API_KEY"\n  }\n})\n.then(response => response.json())\n.then(data => console.log(data))\n.catch(error => console.error("Error:", error));`;
        case 'php':
            return `<?php\n$ch = curl_init("${url}");\ncurl_setopt($ch, CURLOPT_CUSTOMREQUEST, "${ep.method}");\ncurl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\ncurl_setopt($ch, CURLOPT_HTTPHEADER, [\n    "Accept: application/json",\n    "X-API-KEY: YOUR_API_KEY"\n]);\n$response = curl_exec($ch);\ncurl_close($ch);\n$data = json_decode($response, true);`;
        case 'python':
            return `import requests\n\nurl = "${url}"\nheaders = {\n    "Accept": "application/json",\n    "X-API-KEY": "YOUR_API_KEY"\n}\nresponse = requests.${String(ep.method).toLowerCase()}(url, headers=headers)\nprint(response.json())`;
        default:
            return `curl -X ${ep.method} "${url}" \\\n  -H "Accept: application/json" \\\n  -H "X-API-KEY: YOUR_API_KEY"`;
    }
}

function fillTester(ep: MerDocEndpoint): void {
    console_.method = ep.method;
    console_.path = ep.path;
    document.getElementById('interactive-console')?.scrollIntoView({ behavior: 'smooth' });
}

function copyText(value: string): void {
    copyToClipboard(value);
}

async function runConsole(): Promise<void> {
    const path = console_.path.startsWith('/') ? console_.path : `/${console_.path}`;
    const target = `${payload.baseUrl}${path}`;
    console_.loading = true;
    console_.output = `⏳ Đang kết nối tới ${target}...`;

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (console_.key.trim()) {
        headers['X-API-KEY'] = console_.key.trim();
    }
    const options: RequestInit = { method: console_.method, headers };
    if (console_.method !== 'GET' && console_.method !== 'HEAD' && console_.body.trim()) {
        headers['Content-Type'] = 'application/json';
        options.body = console_.body.trim();
    }

    const started = performance.now();
    try {
        const res = await fetch(target, options);
        console_.time = `${Math.round(performance.now() - started)}ms`;
        console_.status = `${res.status} ${res.statusText}`;
        console_.statusClass = res.status >= 200 && res.status < 300 ? 'badge bg-success' : 'badge bg-danger';
        const text = await res.text();
        try {
            console_.output = JSON.stringify(JSON.parse(text), null, 2);
        } catch {
            console_.output = text || 'Empty response';
        }
    } catch (e) {
        console_.status = 'Network Error';
        console_.statusClass = 'badge bg-danger';
        console_.output = `Lỗi kết nối / CORS: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
        console_.loading = false;
    }
}
</script>

<style>
.docs-root { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
.docs-root code, .docs-root pre, .docs-root .font-mono { font-family: 'Fira Code', monospace; }
.sidebar { width: 300px; height: 100vh; position: fixed; top: 0; left: 0; background: #0f172a; border-right: 1px solid #1e293b; overflow-y: auto; z-index: 100; }
.main-content { margin-left: 300px; padding: 40px; min-height: 100vh; }
.endpoint-card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; margin-bottom: 30px; transition: all 0.2s ease; }
.endpoint-card:hover { border-color: #475569; box-shadow: 0 4px 20px rgba(0,0,0,0.3); }
.code-block { background: #090d16; border-radius: 8px; border: 1px solid #1e293b; position: relative; }
.method-get { background: rgba(16, 185, 129, 0.2); color: #10b981; border: 1px solid #10b981; }
.method-post { background: rgba(59, 130, 246, 0.2); color: #3b82f6; border: 1px solid #3b82f6; }
.method-put { background: rgba(245, 158, 11, 0.2); color: #f59e0b; border: 1px solid #f59e0b; }
.method-delete { background: rgba(239, 68, 68, 0.2); color: #ef4444; border: 1px solid #ef4444; }
.nav-link { color: #94a3b8; padding: 6px 16px; border-radius: 6px; font-size: 13px; }
.nav-link:hover, .nav-link.active { color: #38bdf8; background: rgba(56, 189, 248, 0.1); }
.console-box { background: #030712; border: 1px solid #1f2937; border-radius: 12px; }
@media (max-width: 992px) {
    .sidebar { position: relative; width: 100%; height: auto; }
    .main-content { margin-left: 0; padding: 20px; }
}
</style>
