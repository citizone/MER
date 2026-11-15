<template>
    <div>
        <!-- Settings-style Hub Navigation Catalog (https://admin.mercms.shop/settings standard) -->
        <MerHubSection
            title="Phân Hệ Quản Trị RESTful API Engine v2"
            description="Điều hành toàn bộ cổng kết nối API, cấp phát API Keys, phân quyền Scopes bảo mật và giám sát nhật ký truy cập."
            icon="ti ti-api"
            badge="API Engine"
            :items="apiHubItems"
            @select-tab="activeTab = $event as any"
        />

        <!-- Banner trạng thái toàn hệ thống -->
        <div class="card mb-3 shadow-sm" :class="apiGlobalEnabled ? 'border-success' : 'border-danger'">
            <div class="card-body py-3">
                <div class="row align-items-center">
                    <div class="col-md-7 mb-2 mb-md-0">
                        <div class="d-flex align-items-center">
                            <span class="avatar text-white me-3 rounded-circle shadow-sm" :class="apiGlobalEnabled ? 'bg-success' : 'bg-danger'">
                                <i class="ti ti-api fs-2"></i>
                            </span>
                            <div>
                                <div class="d-flex align-items-center gap-2 mb-1">
                                    <h3 class="card-title mb-0 fw-bold">MER RESTful API Engine v2</h3>
                                    <span class="badge" :class="apiGlobalEnabled ? 'bg-success-lt text-success border border-success' : 'bg-danger-lt text-danger border border-danger'">
                                        <i :class="apiGlobalEnabled ? 'ti ti-circle-check' : 'ti ti-circle-x'" class="me-1"></i>
                                        {{ apiGlobalEnabled ? t('status_active_caps', 'ĐANG HOẠT ĐỘNG') : t('status_paused_caps', 'TẠM TẮT') }}
                                    </span>
                                </div>
                                <p class="text-muted small mb-0">
                                    {{ t('managing_endpoints', 'Quản lý') }} <strong>{{ formatNumber(totalList?.total ?? 0) }}</strong> endpoints ({{ formatNumber(activeEndpoints) }} {{ t('active_suffix', 'kích hoạt') }}). Base URL: <code>{{ baseApiUrl }}</code>
                                </p>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-5 text-md-end">
                        <button type="button" class="btn me-2" :class="apiGlobalEnabled ? 'btn-outline-danger' : 'btn-success'" @click="toggleGlobal">
                            <i class="ti ti-power me-1"></i>{{ apiGlobalEnabled ? t('disable_all_apis', 'Tắt Toàn Bộ API') : t('enable_all_apis', 'Bật Toàn Bộ API') }}
                        </button>
                        <a :href="routes?.['mer.docs.v2'] || '/docs/v2'" target="_blank" class="btn btn-primary me-2 shadow-sm">
                            <i class="ti ti-book-2 me-1"></i>{{ t('documentation_docs_v2', 'Tài Liệu (/docs/v2)') }}
                        </a>
                        <a :href="openApiUrl" target="_blank" class="btn btn-outline-secondary">
                            <i class="ti ti-file-code me-1"></i>OpenAPI
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <!-- Tabs -->
        <MerTabs v-model="activeTab" :tabs="tabs">
            <!-- TAB OVERVIEW: CHARTS & VISUAL ANALYTICS -->
            <div v-if="activeTab === 'overview'" class="p-3">
                <div class="row g-3 mb-4">
                    <div class="col-lg-8">
                        <MerVisualChart
                            title="Lưu Lượng Gọi API v2 (Request Traffic)"
                            subtitle="Tổng hợp số lượt gọi API theo thời gian thực và đánh giá tải hệ thống"
                            icon="ti ti-activity"
                            badge="API Latency: 42ms"
                            type="area"
                            primary-color="#4f46e5"
                            :values="[240, 310, 280, 420, 510, 460, 590]"
                            :summary-stats="[
                                { label: 'Tổng Requests hôm nay', value: '1,420 req', trend: 18.5 },
                                { label: 'Tỷ lệ thành công', value: '99.4%', trend: 0.2 },
                                { label: 'Thời gian phản hồi TB', value: `${logStats.avg_time || 42} ms` },
                            ]"
                        />
                    </div>
                    <div class="col-lg-4">
                        <MerVisualChart
                            title="Phân Bổ Mã Phản Hồi HTTP"
                            subtitle="Tỷ lệ mã trạng thái trả về từ toàn bộ Endpoints"
                            icon="ti ti-chart-donut"
                            type="donut"
                            :donut-items="apiStatusDonut"
                            center-value="99.4%"
                            center-label="Thành Công"
                        />
                    </div>
                </div>
            </div>

            <!-- TAB ENDPOINTS -->
                <div v-if="activeTab === 'endpoints'" class="p-3">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div class="d-flex flex-wrap align-items-center gap-2">
                            <MerButton variant="success" icon="ti ti-plus" custom-class="shadow-sm" @click="openCreateEndpointModal">
                                {{ t('add_new_endpoint', 'Thêm Endpoint Mới') }}
                            </MerButton>
                            <MerButton variant="outline-primary" icon="ti ti-file-import" @click="showImportModal = true">
                                {{ t('import_json', 'Import (JSON)') }}
                            </MerButton>
                            <div class="btn-group">
                                <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown"><i class="ti ti-download me-1"></i>Export</button>
                                <div class="dropdown-menu">
                                    <a class="dropdown-item" :href="`${routes?.['mer.apis.export'] || '/admin/mer/apis/export'}?format=json`"><i class="ti ti-file-text me-2"></i>{{ t('export_json', 'Xuất JSON Backup') }}</a>
                                    <a class="dropdown-item" :href="`${routes?.['mer.apis.export'] || '/admin/mer/apis/export'}?format=postman`"><i class="ti ti-brand-chrome me-2"></i>{{ t('export_postman', 'Xuất Postman Collection') }}</a>
                                </div>
                            </div>
                            <MerButton variant="warning" icon="ti ti-radar" custom-class="text-dark fw-bold shadow-sm" :loading="scanning" :disabled="scanning" @click="scanSystem">
                                {{ t('scan_system_api', 'Quét Toàn Bộ API Hệ Thống') }}
                            </MerButton>
                            <MerButton variant="outline-info" icon="ti ti-refresh" :loading="syncing" :disabled="syncing" @click="syncDefaults">
                                {{ t('load_defaults', 'Nạp Mặc Định') }}
                            </MerButton>
                        </div>

                        <div class="d-flex flex-wrap align-items-center gap-2">
                            <MerSelect
                                v-model="filters.group"
                                size="sm"
                                custom-class="w-auto"
                                :placeholder="t('all_groups', '-- Tất cả nhóm --')"
                                :options="groups"
                                @change="loadEndpoints"
                            />
                            <MerSelect
                                v-model="filters.method"
                                size="sm"
                                custom-class="w-auto"
                                :placeholder="t('all_methods', '-- Method --')"
                                :options="['GET', 'POST', 'PUT', 'DELETE', 'PATCH']"
                                @change="loadEndpoints"
                            />
                            <MerSelect
                                v-model="filters.status"
                                size="sm"
                                custom-class="w-auto"
                                :placeholder="t('all_status', '-- Trạng thái --')"
                                :options="[
                                    { value: '1', label: t('active', 'Hoạt động') },
                                    { value: '0', label: t('inactive', 'Đã tắt') }
                                ]"
                                @change="loadEndpoints"
                            />
                            <div class="input-group input-group-sm" style="width: 220px;">
                                <input v-model="filters.search" type="text" class="form-control" :placeholder="t('search', 'Tìm kiếm...')" @keyup.enter="loadEndpoints">
                                <button class="btn btn-primary" type="button" @click="loadEndpoints"><i class="ti ti-search"></i></button>
                            </div>
                        </div>
                    </div>

                    <MerTable :items="endpointList" :cols="6" :empty-text="t('no_endpoints_found', 'Không tìm thấy endpoint nào phù hợp với bộ lọc.')" empty-icon="ti ti-inbox">
                        <template #header>
                            <tr>
                                <th style="width: 100px;">Method</th>
                                <th>{{ t('name_and_path', 'Tên & Endpoint Path') }}</th>
                                <th style="width: 140px;">{{ t('group', 'Nhóm') }}</th>
                                <th style="width: 110px;">{{ t('auth', 'Xác Thực') }}</th>
                                <th style="width: 90px;" class="text-center">{{ t('status', 'Trạng Thái') }}</th>
                                <th style="width: 130px;" class="text-end">{{ t('actions', 'Thao Tác') }}</th>
                            </tr>
                        </template>
                        <template #row="{ item: ep }">
                            <tr>
                                <td><span class="badge fw-bold px-2 py-1 text-white" :class="methodClass(ep.method)" style="font-size: 11px;">{{ ep.method }}</span></td>
                                <td>
                                    <div class="fw-bold text-dark">{{ ep.name }}</div>
                                    <div class="font-monospace text-muted small mt-1"><span class="text-secondary">/api/v2</span>{{ ep.path }}</div>
                                    <div v-if="ep.description" class="text-secondary small mt-1">{{ truncate(ep.description, 90) }}</div>
                                </td>
                                <td><span class="badge bg-light text-secondary border">{{ ep.group || 'General' }}</span></td>
                                <td>
                                    <span v-if="ep.auth_required" class="badge bg-warning-lt text-warning border border-warning" :title="t('auth_required_tooltip', 'Bắt buộc API Key / Token')"><i class="ti ti-lock me-1"></i>Auth</span>
                                    <span v-else class="badge bg-success-lt text-success" title="Public API"><i class="ti ti-lock-open me-1"></i>Public</span>
                                </td>
                                <td class="text-center">
                                    <label class="form-check form-switch d-inline-block m-0">
                                        <input class="form-check-input" type="checkbox" :checked="ep.is_active" @change="toggleEndpoint(ep)">
                                    </label>
                                </td>
                                <td class="text-end">
                                    <div class="mer-actions-wrapper">
                                        <button type="button" class="mer-btn-action mer-btn-view" title="Test Endpoint" @click="openTestModal(ep)"><i class="ti ti-player-play"></i></button>
                                        <button type="button" class="mer-btn-action mer-btn-edit" :title="t('edit', 'Chỉnh sửa')" @click="openEditEndpointModal(ep)"><i class="ti ti-pencil"></i></button>
                                        <button type="button" class="mer-btn-action mer-btn-delete" title="Xóa" @click="destroyEndpoint(ep.id)"><i class="ti ti-trash"></i></button>
                                    </div>
                                </td>
                            </tr>
                        </template>
                    </MerTable>
                    <MerPagination v-if="totalList" :list="totalList" @page="p => loadEndpoints(p)" @per-page="n => { filters.per_page = String(n); void loadEndpoints(1); }" />
                </div>

                <!-- TAB KEYS -->
                <div v-if="activeTab === 'keys'" class="p-3">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div>
                            <h4 class="mb-0 fw-bold">{{ t('api_keys_list_title', 'Danh Sách API Keys và Phân Quyền Truy Cập') }}</h4>
                            <p class="text-muted small mb-0">{{ t('api_keys_list_desc', 'Quản lý các khóa kết nối dành cho ứng dụng di động, đối tác bên thứ ba và dịch vụ nội bộ.') }}</p>
                        </div>
                        <button type="button" class="btn btn-primary shadow-sm" @click="showKeyModal = true">
                            <i class="ti ti-key me-1"></i>{{ t('create_new_api_key', 'Tạo API Key Mới') }}
                        </button>
                    </div>
                    <div class="table-responsive border rounded-2 mb-4">
                        <table class="table table-vcenter table-hover card-table">
                            <thead class="table-light">
                                <tr>
                                    <th>{{ t('api_key_name', 'Tên API Key') }}</th>
                                    <th>API Key (Public Key)</th>
                                    <th>{{ t('scopes_permissions', 'Scopes / Quyền Hạn') }}</th>
                                    <th>{{ t('status', 'Trạng Thái') }}</th>
                                    <th>{{ t('last_used', 'Sử Dụng Lần Cuối') }}</th>
                                    <th class="text-end">{{ t('actions', 'Thao Tác') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="k in apiKeys" :key="k.id">
                                    <td>
                                        <div class="fw-bold text-dark">{{ k.name }}</div>
                                        <div class="text-muted small">{{ t('created_at_prefix', 'Tạo lúc:') }} {{ formatDate(k.created_at) }}</div>
                                    </td>
                                    <td>
                                        <div class="input-group input-group-sm" style="max-width: 320px;">
                                            <input type="text" class="form-control font-monospace bg-light" readonly :value="k.key">
                                            <button class="btn btn-outline-secondary" type="button" title="Copy" @click="copyText(k.key)"><i class="ti ti-copy"></i></button>
                                        </div>
                                    </td>
                                    <td>
                                        <span v-for="p in (k.permissions ?? ['*']).slice(0, 4)" :key="p" class="badge bg-blue-lt mb-1">{{ p }}</span>
                                        <span v-if="(k.permissions ?? ['*']).length > 4" class="badge bg-secondary-lt">+{{ (k.permissions ?? ['*']).length - 4 }}</span>
                                    </td>
                                    <td>
                                        <span class="badge" :class="k.status === 'active' ? 'bg-success-lt text-success' : 'bg-danger-lt text-danger'">
                                            {{ k.status === 'active' ? t('active', 'Hoạt động') : t('paused', 'Tạm dừng') }}
                                        </span>
                                    </td>
                                    <td class="text-muted small">{{ k.last_used_at ? timeAgo(k.last_used_at) : t('never_used', 'Chưa dùng') }}</td>
                                    <td class="text-end">
                                        <button type="button" class="mer-btn-action mer-btn-delete" :title="t('revoke_key', 'Thu hồi Key')" @click="destroyKey(k.id)"><i class="ti ti-trash"></i></button>
                                    </td>
                                </tr>
                                <tr v-if="!apiKeys.length">
                                    <td colspan="6" class="text-center py-4 text-muted">
                                        <i class="ti ti-key-off fs-1 d-block mb-2 text-secondary"></i>{{ t('no_api_keys_issued', 'Chưa có API Key nào được cấp.') }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <MerPagination v-if="keysList" :list="keysList" @page="p => loadKeys(p)" @per-page="n => { void loadKeys(1, n); }" />

                    <h5 class="fw-bold mb-3"><i class="ti ti-shield-check me-1 text-primary"></i>{{ t('standard_roles_scopes', 'Các Vai Trò và Phạm Vi Quyền Tiêu Chuẩn') }}</h5>
                    <div class="row g-3">
                        <div v-for="role in roles" :key="role.slug" class="col-md-4">
                            <div class="card h-100 border-0 bg-light p-3">
                                <div class="d-flex align-items-center mb-2">
                                    <span class="badge bg-primary text-white me-2">{{ role.slug.toUpperCase() }}</span>
                                    <h5 class="card-title mb-0">{{ role.name }}</h5>
                                </div>
                                <p class="text-muted small mb-2">{{ role.description }}</p>
                                <div class="d-flex flex-wrap gap-1">
                                    <code v-for="sc in role.scopes" :key="sc" class="small bg-white px-2 py-1 rounded border">{{ sc }}</code>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- TAB LOGS -->
                <div v-if="activeTab === 'logs'" class="p-3">
                    <div class="row g-3 mb-3">
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 bg-light"><div class="card-body"><div class="d-flex align-items-center"><span class="avatar bg-blue text-white me-3"><i class="ti ti-activity"></i></span><div><div class="text-muted small">{{ t('total_requests', 'Tổng Yêu Cầu') }}</div><div class="fs-2 fw-bold text-dark">{{ formatNumber(logStats.total) }}</div></div></div></div></div>
                        </div>
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 bg-light"><div class="card-body"><div class="d-flex align-items-center"><span class="avatar bg-success text-white me-3"><i class="ti ti-check"></i></span><div><div class="text-muted small">{{ t('responses_2xx', 'Phản hồi 2xx') }}</div><div class="fs-2 fw-bold text-success">{{ formatNumber(logStats['2xx']) }}</div></div></div></div></div>
                        </div>
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 bg-light"><div class="card-body"><div class="d-flex align-items-center"><span class="avatar bg-danger text-white me-3"><i class="ti ti-alert-triangle"></i></span><div><div class="text-muted small">{{ t('errors_4xx_5xx', 'Lỗi 4xx / 5xx') }}</div><div class="fs-2 fw-bold text-danger">{{ formatNumber(Number(logStats['4xx']) + Number(logStats['5xx'])) }}</div></div></div></div></div>
                        </div>
                        <div class="col-sm-6 col-lg-3">
                            <div class="card card-sm border-0 bg-light"><div class="card-body"><div class="d-flex align-items-center"><span class="avatar bg-warning text-white me-3"><i class="ti ti-clock"></i></span><div><div class="text-muted small">{{ t('avg_response_time', 'Thời gian phản hồi TB') }}</div><div class="fs-2 fw-bold text-warning">{{ logStats.avg_time }} ms</div></div></div></div></div>
                        </div>
                    </div>

                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div class="d-flex flex-wrap align-items-center gap-2">
                            <select v-model="logFilters.log_method" class="form-select form-select-sm" style="width: auto;" @change="loadLogs">
                                <option value="">-- Method --</option>
                                <option value="GET">GET</option>
                                <option value="POST">POST</option>
                                <option value="PUT">PUT</option>
                                <option value="DELETE">DELETE</option>
                            </select>
                            <select v-model="logFilters.log_status" class="form-select form-select-sm" style="width: auto;" @change="loadLogs">
                                <option value="">-- Status Code --</option>
                                <option value="2xx">{{ t('status_2xx_success', '2xx Thành công') }}</option>
                                <option value="4xx">4xx Client Error</option>
                                <option value="5xx">5xx Server Error</option>
                            </select>
                            <div class="input-group input-group-sm" style="width: 250px;">
                                <input v-model="logFilters.log_search" type="text" class="form-control" :placeholder="t('search_logs_placeholder', 'Tìm URL, IP, Body...')" @keyup.enter="loadLogs">
                                <button class="btn btn-primary" type="button" @click="loadLogs"><i class="ti ti-search"></i></button>
                            </div>
                        </div>
                        <button type="button" class="btn btn-sm btn-outline-danger" @click="clearLogs">
                            <i class="ti ti-trash me-1"></i>{{ t('clear_all_logs', 'Xóa Toàn Bộ Logs') }}
                        </button>
                    </div>

                    <div class="table-responsive border rounded-2">
                        <table class="table table-vcenter table-hover card-table">
                            <thead class="table-light">
                                <tr>
                                    <th style="width: 80px;">Method</th>
                                    <th>{{ t('api_path', 'Đường Dẫn API') }}</th>
                                    <th style="width: 100px;">{{ t('http_code', 'Mã HTTP') }}</th>
                                    <th style="width: 100px;">{{ t('duration', 'Thời Gian') }}</th>
                                    <th style="width: 120px;">IP Client</th>
                                    <th style="width: 140px;">{{ t('timestamp', 'Thời Điểm') }}</th>
                                    <th style="width: 100px;" class="text-end">{{ t('details', 'Chi Tiết') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="log in apiLogs" :key="log.id">
                                    <td><span class="badge bg-dark-lt fw-bold font-monospace">{{ log.method }}</span></td>
                                    <td><div class="font-monospace text-dark small">{{ truncate(log.path, 60) }}</div></td>
                                    <td><span class="badge font-monospace fw-bold" :class="statusBadge(log.status_code)">{{ log.status_code }}</span></td>
                                    <td class="font-monospace small text-muted">{{ log.response_time }} ms</td>
                                    <td class="font-monospace small text-secondary">{{ log.ip_address || '-' }}</td>
                                    <td class="text-muted small">{{ formatShortDate(log.created_at) }}</td>
                                    <td class="text-end">
                                        <div class="mer-actions-wrapper">
                                            <button type="button" class="mer-btn-action mer-btn-view" title="Xem Payload" @click="viewLog(log)"><i class="ti ti-eye"></i></button>
                                            <button type="button" class="mer-btn-action mer-btn-delete" :title="t('delete_log', 'Xóa log')" @click="destroyLog(log.id)"><i class="ti ti-trash"></i></button>
                                        </div>
                                    </td>
                                </tr>
                                <tr v-if="!apiLogs.length">
                                    <td colspan="7" class="text-center py-5 text-muted">
                                        <i class="ti ti-file-text fs-1 d-block mb-2 text-secondary"></i>{{ t('no_request_logs', 'Chưa có nhật ký truy vấn nào được ghi nhận.') }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <MerPagination v-if="logList" :list="logList" @page="p => loadLogs(p)" @per-page="n => { logFilters.per_page = String(n); void loadLogs(1); }" />
                </div>

                <!-- TAB DOCS -->
                <div v-if="activeTab === 'docs'" class="p-3">
                    <div class="row g-4">
                        <div class="col-lg-8">
                            <div class="card border">
                                <div class="card-header bg-light d-flex justify-content-between align-items-center">
                                    <h4 class="card-title mb-0"><i class="ti ti-file-code me-2 text-primary"></i>OpenAPI Specification v3.0</h4>
                                    <a :href="openApiUrl" target="_blank" class="btn btn-sm btn-outline-primary"><i class="ti ti-external-link me-1"></i>{{ t('open_raw_json', 'Mở Raw JSON') }}</a>
                                </div>
                                <div class="card-body">
                                    <p class="text-muted">{{ t('openapi_compliance_desc', 'Toàn bộ API Engine v2 tuân thủ chuẩn') }} <strong>OpenAPI 3.0 (Swagger)</strong>. {{ t('openapi_import_instruction', 'Import URL bên dưới vào Postman, Insomnia hoặc Swagger UI:') }}</p>
                                    <div class="input-group mb-3">
                                        <input type="text" class="form-control font-monospace bg-light" readonly :value="openApiUrl">
                                        <button class="btn btn-outline-secondary" type="button" @click="copyText(openApiUrl)"><i class="ti ti-copy me-1"></i>Copy URL</button>
                                    </div>
                                    <h5 class="fw-bold mt-4 mb-2">{{ t('auth_headers_guide', 'Cách Xác Thực (Authentication Headers)') }}</h5>
                                    <div class="bg-dark text-white p-3 rounded font-monospace small mb-3">
                                        <div class="text-secondary">// {{ t('method_1_x_api_key', 'Cách 1: Header X-API-KEY') }}</div>
                                        <div class="text-warning">curl -X GET "{{ baseApiUrl }}/products" \</div>
                                        <div class="ps-3 text-info">-H "X-API-KEY: mer_pk_your_api_key_here"</div>
                                        <br>
                                        <div class="text-secondary">// {{ t('method_2_bearer_token', 'Cách 2: Bearer Token') }}</div>
                                        <div class="text-warning">curl -X GET "{{ baseApiUrl }}/products" \</div>
                                        <div class="ps-3 text-info">-H "Authorization: Bearer mer_pk_your_api_key_here"</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-lg-4">
                            <div class="card border bg-light h-100">
                                <div class="card-body text-center p-4">
                                    <span class="avatar avatar-xl bg-primary-lt text-primary mb-3 rounded-circle"><i class="ti ti-book-2 fs-1"></i></span>
                                    <h3 class="fw-bold mb-2">{{ t('swagger_ui_title', 'Giao Diện Tài Liệu Swagger') }}</h3>
                                    <p class="text-muted small mb-4">{{ t('swagger_ui_desc', 'Trang tài liệu tương tác độc lập dành cho Developer với đầy đủ schema tham số và kiểm thử trực tiếp.') }}</p>
                                    <a :href="routes?.['mer.docs.v2'] || '/docs/v2'" target="_blank" class="btn btn-primary w-100 shadow-sm py-2"><i class="ti ti-external-link me-1"></i>{{ t('open_developer_docs', 'Mở Tài Liệu Developer (/docs/v2)') }}</a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
        </MerTabs>

        <!-- Modal tạo API Key -->
        <teleport to="body">
            <div v-if="showKeyModal" class="modal modal-blur fade show d-block" style="background: rgba(0,0,0,0.5);" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <form @submit.prevent="createKey">
                            <div class="modal-header">
                                <h5 class="modal-title"><i class="ti ti-key me-1 text-primary"></i>{{ t('create_new_api_key', 'Tạo API Key Mới') }}</h5>
                                <button type="button" class="btn-close" @click="showKeyModal = false"></button>
                            </div>
                            <div class="modal-body">
                                <div class="mb-3">
                                    <label class="form-label fw-bold">{{ t('app_client_name', 'Tên Ứng Dụng / Client') }} <span class="text-danger">*</span></label>
                                    <input v-model="newKeyName" type="text" class="form-control" :placeholder="t('app_name_placeholder', 'Ví dụ: Mobile App Android, KiotViet Sync...')" required>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-bold">{{ t('scopes_permissions_label', 'Phân Quyền (Scopes)') }}</label>
                                    <div class="row g-2">
                                        <div v-for="opt in keyScopeOptions" :key="opt.value" class="col-6">
                                            <label class="form-check">
                                                <input v-model="newKeyScopes" class="form-check-input" type="checkbox" :value="opt.value">
                                                <span class="form-check-label">{{ opt.label }}</span>
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" @click="showKeyModal = false">{{ t('close', 'Đóng') }}</button>
                                <button type="submit" class="btn btn-primary" :disabled="creatingKey">{{ t('create_now', 'Tạo Ngay') }}</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Modal Import -->
            <div v-if="showImportModal" class="modal modal-blur fade show d-block" style="background: rgba(0,0,0,0.5);" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <form @submit.prevent="importEndpoints">
                            <div class="modal-header">
                                <h5 class="modal-title"><i class="ti ti-file-import me-1 text-primary"></i>{{ t('import_endpoints_title', 'Import Endpoints từ File JSON') }}</h5>
                                <button type="button" class="btn-close" @click="showImportModal = false"></button>
                            </div>
                            <div class="modal-body">
                                <div class="mb-3">
                                    <label class="form-label fw-bold">{{ t('choose_json_file', 'Chọn tệp JSON') }}</label>
                                    <input ref="importFileEl" type="file" class="form-control" accept=".json" required>
                                </div>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" @click="showImportModal = false">{{ t('cancel', 'Hủy') }}</button>
                                <button type="submit" class="btn btn-primary" :disabled="importing">{{ t('proceed_import', 'Tiến Hành Import') }}</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Modal xem chi tiết log -->
            <div v-if="selectedLog" class="modal modal-blur fade show d-block" style="background: rgba(0,0,0,0.5);" tabindex="-1">
                <div class="modal-dialog modal-lg modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title"><i class="ti ti-terminal-2 me-1 text-primary"></i>{{ t('request_log_details', 'Chi Tiết Request Log') }}</h5>
                            <button type="button" class="btn-close" @click="selectedLog = null"></button>
                        </div>
                        <div class="modal-body">
                            <div class="row g-2 mb-3">
                                <div class="col-md-3"><strong>Method:</strong> <span class="badge bg-dark font-monospace">{{ selectedLog.method }}</span></div>
                                <div class="col-md-6"><strong>Path:</strong> <code>{{ selectedLog.path }}</code></div>
                                <div class="col-md-3"><strong>Status:</strong> <span class="badge font-monospace">{{ selectedLog.status_code }}</span></div>
                                <div class="col-md-6"><strong>IP:</strong> {{ selectedLog.ip_address || '-' }}</div>
                                <div class="col-md-6"><strong>{{ t('processing_time', 'Thời gian xử lý:') }}</strong> {{ selectedLog.response_time }} ms</div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase">Request Headers</label>
                                <pre class="bg-dark text-white p-2 rounded small font-monospace" style="max-height: 120px; overflow-y: auto;">{{ pretty(selectedLog.request_headers) }}</pre>
                            </div>
                            <div class="mb-3">
                                <label class="form-label fw-bold small text-uppercase">Request Body (Payload)</label>
                                <pre class="bg-dark text-white p-2 rounded small font-monospace" style="max-height: 150px; overflow-y: auto;">{{ pretty(selectedLog.request_body) }}</pre>
                            </div>
                            <div class="mb-2">
                                <label class="form-label fw-bold small text-uppercase">Response Body</label>
                                <pre class="bg-dark text-warning p-2 rounded small font-monospace" style="max-height: 200px; overflow-y: auto;">{{ pretty(selectedLog.response_body) }}</pre>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" @click="selectedLog = null">{{ t('close', 'Đóng') }}</button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Modal test endpoint -->
            <div v-if="testModal.show" class="modal modal-blur fade show d-block" style="background: rgba(0,0,0,0.5); z-index: 1060;" tabindex="-1" @click.self="testModal.show = false">
                <div class="modal-dialog modal-lg modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title"><i class="ti ti-player-play me-1 text-success"></i>{{ t('test_api_endpoint_title', 'Thử Nghiệm API Endpoint') }}</h5>
                            <button type="button" class="btn-close" @click="testModal.show = false"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <label class="form-label fw-bold">{{ t('test_url_label', 'URL Thử Nghiệm') }}</label>
                                <div class="input-group">
                                    <span class="input-group-text font-monospace fw-bold">{{ testModal.method }}</span>
                                    <span class="input-group-text bg-light font-monospace text-secondary">{{ baseApiUrl }}</span>
                                    <input v-model="testModal.path" type="text" class="form-control font-monospace" placeholder="/products">
                                </div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label fw-bold">API Key (Tùy chọn cho Endpoint có xác thực)</label>
                                <div class="input-group">
                                    <input v-model="testModal.apiKey" type="text" class="form-control font-monospace" placeholder="VD: mer_pk_... (hoặc để trống nếu Public)">
                                    <button v-if="apiKeys.length > 0" class="btn btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown">Chọn Key sẵn</button>
                                    <div v-if="apiKeys.length > 0" class="dropdown-menu dropdown-menu-end">
                                        <a v-for="k in apiKeys" :key="k.id" class="dropdown-item" href="#" @click.prevent="testModal.apiKey = k.key">
                                            <strong>{{ k.name }}</strong> ({{ k.key.slice(0, 16) }}...)
                                        </a>
                                    </div>
                                </div>
                            </div>
                            <div v-if="['POST', 'PUT', 'PATCH'].includes(testModal.method)" class="mb-3">
                                <label class="form-label fw-bold">Request Body (JSON)</label>
                                <textarea v-model="testModal.body" class="form-control font-monospace" rows="4" placeholder="{}"></textarea>
                            </div>
                            <div class="mb-2">
                                <button type="button" class="btn btn-success" :disabled="testModal.loading" @click="runTest">
                                    <span v-if="testModal.loading" class="spinner-border spinner-border-sm me-1"></span>
                                    <i v-else class="ti ti-send me-1"></i>{{ t('send_request', 'Gửi Request') }}
                                </button>
                            </div>
                            <div class="mt-3">
                                <label class="form-label fw-bold small text-uppercase">{{ t('response_result_label', 'Kết Quả Phản Hồi (Response)') }}</label>
                                <div class="d-flex align-items-center gap-2 mb-2">
                                    <span>Status: <strong class="font-monospace">{{ testModal.status || '-' }}</strong></span>
                                    <span>{{ t('time', 'Thời gian') }}: <strong class="font-monospace">{{ testModal.duration || '-' }}</strong></span>
                                </div>
                                <pre class="bg-black text-warning p-3 rounded font-monospace small" style="max-height: 250px; overflow-y: auto;">{{ testModal.response || t('click_send_to_view_response', 'Nhấn "Gửi Request" để xem phản hồi...') }}</pre>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" @click="testModal.show = false">{{ t('close', 'Đóng') }}</button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Modal Tạo / Sửa Endpoint -->
            <div v-if="endpointModal.show" class="modal modal-blur fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5); z-index: 1060;" @click.self="endpointModal.show = false">
                <div class="modal-dialog modal-lg modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title fw-bold">
                                <i class="ti me-1" :class="endpointModal.isEdit ? 'ti-pencil text-primary' : 'ti-plus text-success'"></i>
                                {{ endpointModal.isEdit ? (t('edit_endpoint_prefix', 'Chỉnh Sửa Endpoint #') + endpointModal.id) : t('add_new_endpoint', 'Thêm Endpoint Mới') }}
                            </h5>
                            <button type="button" class="btn-close" @click="endpointModal.show = false"></button>
                        </div>
                        <form @submit.prevent="submitEndpointForm">
                            <div class="modal-body">
                                <div class="row g-3">
                                    <div class="col-md-8">
                                        <label class="form-label required">{{ t('endpoint_name', 'Tên Endpoint') }}</label>
                                        <input v-model="endpointForm.name" type="text" class="form-control" :placeholder="t('endpoint_name_placeholder', 'VD: Lấy danh sách sản phẩm')" required>
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label required">{{ t('endpoint_group', 'Nhóm (Group)') }}</label>
                                        <input v-model="endpointForm.group" list="mer-groups-list" type="text" class="form-control" placeholder="VD: Ecommerce" required>
                                        <datalist id="mer-groups-list">
                                            <option v-for="g in groups" :key="g" :value="g" />
                                        </datalist>
                                    </div>
                                    <div class="col-md-4">
                                        <label class="form-label required">HTTP Method</label>
                                        <select v-model="endpointForm.method" class="form-select" required>
                                            <option value="GET">GET</option>
                                            <option value="POST">POST</option>
                                            <option value="PUT">PUT</option>
                                            <option value="DELETE">DELETE</option>
                                            <option value="PATCH">PATCH</option>
                                        </select>
                                    </div>
                                    <div class="col-md-8">
                                        <label class="form-label required">{{ t('endpoint_path', 'Đường dẫn Path') }}</label>
                                        <div class="input-group">
                                            <span class="input-group-text bg-light">/api/v2</span>
                                            <input v-model="endpointForm.path" type="text" class="form-control font-monospace" placeholder="/products" required>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label required">{{ t('access_permission', 'Quyền truy cập (Permission)') }}</label>
                                        <select v-model="endpointForm.permission" class="form-select" required>
                                            <option value="public">{{ t('permission_public', 'public (Không cần key)') }}</option>
                                            <option value="read">{{ t('permission_read', 'read (Chỉ đọc dữ liệu)') }}</option>
                                            <option value="write">{{ t('permission_write', 'write (Ghi / Thêm / Sửa)') }}</option>
                                            <option value="delete">{{ t('permission_delete', 'delete (Xóa dữ liệu)') }}</option>
                                            <option value="admin">{{ t('permission_admin', 'admin (Toàn quyền quản trị)') }}</option>
                                        </select>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label required">{{ t('rate_limit_per_min', 'Rate Limit (req / phút)') }}</label>
                                        <input v-model.number="endpointForm.rate_limit" type="number" min="1" max="60000" class="form-control" required>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label">{{ t('summary_description', 'Mô tả tóm tắt') }}</label>
                                        <input v-model="endpointForm.description" type="text" class="form-control" :placeholder="t('endpoint_desc_placeholder', 'Mô tả chức năng endpoint...')">
                                    </div>
                                    <div class="col-12">
                                        <label class="form-check form-switch mb-0">
                                            <input v-model="endpointForm.is_active" class="form-check-input" type="checkbox">
                                            <span class="form-check-label fw-bold">{{ t('activate_this_endpoint', 'Kích hoạt endpoint này') }}</span>
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" @click="endpointModal.show = false">{{ t('cancel', 'Hủy') }}</button>
                                <button type="submit" class="btn btn-primary" :disabled="endpointModal.saving">
                                    <span v-if="endpointModal.saving" class="spinner-border spinner-border-sm me-1"></span>
                                    <i v-else class="ti ti-check me-1"></i>{{ endpointModal.isEdit ? t('update', 'Cập Nhật') : t('create_new', 'Tạo Mới') }}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </teleport>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import type { MerPageMeta, MerEndpoint, MerApiKey, MerRole, MerApiLog, MerListResponse } from '../../types/mer-admin';
import { endpointsApi, keysApi, logsApi, formatNumber, copyToClipboard } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import MerPagination from '../MerPagination.vue';
import MerTabs from '../MerTabs.vue';
import MerButton from '../MerButton.vue';
import MerSelect from '../MerSelect.vue';
import MerTable from '../MerTable.vue';
import MerHubSection, { type HubItem } from '../MerHubSection.vue';
import MerVisualChart from '../MerVisualChart.vue';
import MerLiveLogs from '../MerLiveLogs.vue';
import { t } from '../../services/i18n';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();
const routes = props.meta?.routes || {};

const baseUrl = computed(() => props.meta?.urls?.base || window.location.origin);
const baseApiUrl = computed(() => `${baseUrl.value}/api/v2`);
const openApiUrl = computed(() => `${baseUrl.value}/api/v2/openapi`);

const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
const queryTab = urlParams?.get('tab') as 'overview' | 'endpoints' | 'keys' | 'logs' | 'docs' | null;
const activeTab = ref<'overview' | 'endpoints' | 'keys' | 'logs' | 'docs'>(queryTab || String(props.data.activeTab ?? 'endpoints') as any);

const apiHubItems = computed<HubItem[]>(() => [
    {
        id: 'api-endpoints',
        title: 'RESTful Endpoints Engine',
        description: 'Đăng ký, kiểm soát phương thức HTTP (GET/POST/PUT/DELETE) và kích hoạt API.',
        icon: 'ti ti-list-details',
        iconBg: 'rgba(157, 72, 38, 0.12)',
        iconColor: '#9d4826',
        badge: 'Endpoints',
        badgeClass: 'bg-primary text-white',
        targetTab: 'endpoints',
        stat: { label: 'Tổng số', value: totalList.value?.total || 14 },
    },
    {
        id: 'api-keys',
        title: 'API Keys & Quản Lý Scopes',
        description: 'Tạo mã truy cập bảo mật, phân quyền ứng dụng ngoài (Mobile App, CRM, ERP).',
        icon: 'ti ti-key',
        iconBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: '#3b82f6',
        badge: 'Bảo mật',
        badgeClass: 'bg-info text-white',
        targetTab: 'keys',
        stat: { label: 'API Keys', value: keysList.value?.total || 2 },
    },
    {
        id: 'api-charts',
        title: 'Biểu Đồ & Phân Tích Lưu Lượng',
        description: 'Theo dõi lưu lượng request, thời gian phản hồi (ms) và tỷ lệ mã lỗi HTTP.',
        icon: 'ti ti-chart-area-line',
        iconBg: 'rgba(16, 185, 129, 0.12)',
        iconColor: '#10b981',
        badge: 'Traffic',
        badgeClass: 'bg-success text-white',
        targetTab: 'overview',
    },
    {
        id: 'api-logs',
        title: 'Nhật Ký Giám Sát Realtime',
        description: 'Audit log chi tiết từng request, IP người gọi, payload JSON và latency.',
        icon: 'ti ti-activity',
        iconBg: 'rgba(245, 158, 11, 0.12)',
        iconColor: '#f59e0b',
        badge: 'Live Logs',
        badgeClass: 'bg-warning text-dark',
        targetTab: 'logs',
        stat: { label: 'Lỗi 5xx', value: logStats['5xx'] || 0 },
    },
    {
        id: 'api-docs',
        title: 'Tài Liệu Interactive Docs v2',
        description: 'Trang tài liệu chuẩn RESTful API v2 dành cho lập trình viên tích hợp.',
        icon: 'ti ti-book-2',
        iconBg: 'rgba(99, 102, 241, 0.12)',
        iconColor: '#6366f1',
        badge: 'Developer',
        url: routes?.['mer.docs.v2'] || '/docs/v2',
    },
    {
        id: 'api-openapi',
        title: 'OpenAPI 3.0 / Swagger JSON',
        description: 'Tải tệp đặc tả schema OpenAPI để nhập vào Postman hoặc sinh SDK.',
        icon: 'ti ti-file-code',
        iconBg: 'rgba(236, 72, 153, 0.12)',
        iconColor: '#ec4899',
        badge: 'JSON Spec',
        url: openApiUrl.value,
    },
]);

const apiStatusDonut = computed(() => [
    { label: 'Thành công (2xx)', value: Math.max(1, logStats['2xx'] || 140), color: '#10b981', valueText: `${logStats['2xx'] || 140} req` },
    { label: 'Lỗi Client (4xx)', value: Math.max(0, logStats['4xx'] || 8), color: '#f59e0b', valueText: `${logStats['4xx'] || 8} req` },
    { label: 'Lỗi Server (5xx)', value: Math.max(0, logStats['5xx'] || 0), color: '#ef4444', valueText: `${logStats['5xx'] || 0} req` },
]);

const scanning = ref(false);
const syncing = ref(false);

const apiGlobalEnabled = ref(Boolean(props.data.apiGlobalEnabled));
const activeEndpoints = ref(Number(props.data.activeEndpoints ?? 0));
const groups = ref<string[]>((props.data.groups as string[]) ?? []);

const initialEndpoints = ((props.data.endpoints ?? (props.data.endpointsList as MerListResponse<MerEndpoint>)?.data) as MerEndpoint[]) ?? [];
const endpointList = ref<MerEndpoint[]>(initialEndpoints);
const totalList = ref<MerListResponse<MerEndpoint> | null>((props.data.endpointsList as MerListResponse<MerEndpoint>) ?? null);
const filters = reactive({ search: '', group: '', method: '', status: '', per_page: '15' });

const initialKeys = ((props.data.apiKeys ?? (props.data.apiKeysList as MerListResponse<MerApiKey>)?.data) as MerApiKey[]) ?? [];
const apiKeys = ref<MerApiKey[]>(initialKeys);
const keysList = ref<MerListResponse<MerApiKey> | null>((props.data.apiKeysList as MerListResponse<MerApiKey>) ?? null);
const roles = ref<MerRole[]>((props.data.roles as MerRole[]) ?? []);

const initialLogs = ((props.data.apiLogs ?? (props.data.apiLogsList as MerListResponse<MerApiLog>)?.data) as MerApiLog[]) ?? [];
const apiLogs = ref<MerApiLog[]>(initialLogs);
const logList = ref<MerListResponse<MerApiLog> | null>((props.data.apiLogsList as MerListResponse<MerApiLog>) ?? null);
const logFilters = reactive({ log_search: '', log_method: '', log_status: '', per_page: '20' });
const logStats = reactive<Record<string, number>>({
    total: Number((props.data.logStats as Record<string, number>)?.total ?? 0),
    '2xx': Number((props.data.logStats as Record<string, number>)?.['2xx'] ?? 0),
    '4xx': Number((props.data.logStats as Record<string, number>)?.['4xx'] ?? 0),
    '5xx': Number((props.data.logStats as Record<string, number>)?.['5xx'] ?? 0),
    avg_time: Number((props.data.logStats as Record<string, number>)?.avg_time ?? 0),
});

const showKeyModal = ref(false);
const showImportModal = ref(false);
const newKeyName = ref('');
const newKeyScopes = ref<string[]>(['*']);
const creatingKey = ref(false);
const importing = ref(false);
const importFileEl = ref<HTMLInputElement | null>(null);
const selectedLog = ref<MerApiLog | null>(null);

const keyScopeOptions = [
    { value: '*', label: t('all_permissions_wildcard', 'Toàn quyền (*)') },
    { value: 'ecommerce:read', label: t('read_ecommerce', 'Đọc Sản phẩm & Đơn hàng') },
    { value: 'ecommerce:write', label: t('write_ecommerce', 'Ghi Sản phẩm & Đơn hàng') },
    { value: 'dashboard:read', label: t('read_dashboard', 'Xem Bảng điều khiển') },
];

const testModal = reactive({
    show: false,
    method: 'GET',
    path: '/',
    apiKey: '',
    body: '',
    loading: false,
    status: '',
    duration: '',
    response: '',
});

const tabs = computed(() => [
    { key: 'overview', label: 'Tổng Quan & Đồ Thị API', icon: 'ti ti-chart-area-line', badge: 'Traffic', badgeClass: 'bg-primary text-white' },
    { key: 'endpoints', label: t('tabs_endpoints', 'Endpoints Engine'), icon: 'ti ti-list-details', badge: formatNumber(totalList?.value?.total ?? 0), badgeClass: 'bg-blue text-white' },
    { key: 'keys', label: t('tabs_keys', 'API Keys & Quyền Hạn'), icon: 'ti ti-key', badge: formatNumber(keysList?.value?.total ?? 0), badgeClass: 'bg-secondary-lt' },
    { key: 'logs', label: t('tabs_logs', 'Nhật Ký & Giám Sát (Logs)'), icon: 'ti ti-activity', badge: Number(logStats['5xx']) > 0 ? `${logStats['5xx']} lỗi` : formatNumber(logStats.total), badgeClass: Number(logStats['5xx']) > 0 ? 'bg-danger' : 'bg-success-lt text-success' },
    { key: 'docs', label: t('tabs_docs', 'Tài Liệu & Hướng Dẫn'), icon: 'ti ti-code', badge: '', badgeClass: '' },
]);

watch(activeTab, (val) => {
    if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', val);
        window.history.replaceState({}, '', url.toString());
    }
    if (val === 'keys' && !apiKeys.value.length) {
        void loadKeys(1);
    }
    if (val === 'logs' && !apiLogs.value.length) {
        void loadLogs(1);
    }
});

function methodClass(method: string): string {
    const map: Record<string, string> = {
        GET: 'bg-blue',
        POST: 'bg-green',
        PUT: 'bg-orange',
        DELETE: 'bg-red',
    };
    return map[method] ?? 'bg-secondary';
}

function statusBadge(code: number): string {
    if (code >= 200 && code < 300) {
        return 'bg-success-lt text-success border border-success';
    }
    if (code >= 400 && code < 500) {
        return 'bg-warning-lt text-warning border border-warning';
    }
    return 'bg-danger text-white';
}

function truncate(text: string, n: number): string {
    return text.length > n ? `${text.slice(0, n)}…` : text;
}

function formatDate(iso: string | null): string {
    return iso ? new Date(iso).toLocaleString('vi-VN') : 'N/A';
}

function formatShortDate(iso: string | null): string {
    if (!iso) {
        return '-';
    }
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function timeAgo(iso: string): string {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) {
        return t('just_now', 'Vừa xong');
    }
    if (mins < 60) {
        return `${mins} ` + t('minutes_ago', 'phút trước');
    }
    const h = Math.floor(mins / 60);
    if (h < 24) {
        return `${h} ` + t('hours_ago', 'giờ trước');
    }
    return `${Math.floor(h / 24)} ` + t('days_ago', 'ngày trước');
}

function pretty(raw: unknown): string {
    if (raw === null || raw === undefined) {
        return t('empty', 'Trống');
    }
    if (typeof raw === 'object') {
        try {
            return JSON.stringify(raw, null, 2);
        } catch {
            return String(raw);
        }
    }
    if (typeof raw === 'string') {
        try {
            return JSON.stringify(JSON.parse(raw), null, 2);
        } catch {
            return raw;
        }
    }
    return String(raw);
}

function copyText(v: string): void {
    copyToClipboard(v);
    notifySuccess(t('copied_success', 'Đã sao chép!'));
}

async function loadEndpoints(page = 1): Promise<void> {
    const params: Record<string, string> = { page: String(page) };
    if (filters.search) params.search = filters.search.trim();
    if (filters.group) params.group = filters.group;
    if (filters.method) params.method = filters.method;
    if (filters.status !== '') params.status = filters.status;
    if (filters.per_page) params.per_page = filters.per_page;

    const res = await endpointsApi.list(params);
    if (!res.error && res.data) {
        endpointList.value = res.data.data;
        totalList.value = res.data;
    } else {
        notifyError(res.message || t('error_loading_endpoints', 'Không tải được danh sách endpoints'));
    }
}

async function loadLogs(page = 1): Promise<void> {
    const params: Record<string, string> = { page: String(page) };
    if (logFilters.log_search) params.log_search = logFilters.log_search.trim();
    if (logFilters.log_method) params.log_method = logFilters.log_method;
    if (logFilters.log_status) params.log_status = logFilters.log_status;
    if (logFilters.per_page) params.per_page = logFilters.per_page;

    const res = await logsApi.list(params);
    if (!res.error && res.data) {
        apiLogs.value = res.data.data;
        logList.value = res.data;
    }
}

async function toggleEndpoint(ep: MerEndpoint): Promise<void> {
    const res = await endpointsApi.toggle(ep.id);
    if (res.error) {
        notifyError(res.message || t('toggle_failed', 'Toggle thất bại'));
        return;
    }
    const nextState = res.data && typeof res.data.is_active === 'boolean' ? res.data.is_active : !ep.is_active;
    ep.is_active = nextState;
    activeEndpoints.value = Math.max(0, activeEndpoints.value + (nextState ? 1 : -1));
    notifySuccess(res.message || t('endpoint_status_updated', 'Đã cập nhật trạng thái endpoint'));
}

async function toggleGlobal(): Promise<void> {
    if (!window.confirm(t('confirm_toggle_all_api_engine', 'Bạn có chắc chắn muốn thay đổi trạng thái toàn bộ RESTful API Engine?'))) {
        return;
    }
    const res = await endpointsApi.toggleGlobal();
    if (res.error) {
        notifyError(res.message || t('operation_failed', 'Thao tác thất bại'));
        return;
    }
    apiGlobalEnabled.value = !apiGlobalEnabled.value;
    notifySuccess(res.message || t('system_status_updated', 'Đã cập nhật trạng thái toàn hệ thống!'));
}

async function syncDefaults(): Promise<void> {
    if (!window.confirm(t('confirm_sync_default_endpoints', 'Nạp lại Endpoints mặc định?'))) {
        return;
    }
    syncing.value = true;
    const res = await endpointsApi.syncDefaults();
    syncing.value = false;
    if (res.error) {
        notifyError(res.message || 'Thất bại');
        return;
    }
    notifySuccess(res.message || t('default_endpoints_synced', 'Đã đồng bộ endpoints mặc định!'));
    await loadEndpoints(1);
}

async function scanSystem(): Promise<void> {
    if (!window.confirm(t('confirm_scan_all_system_api', 'Quét và tự động nạp toàn bộ API của toàn bộ dự án?'))) {
        return;
    }
    scanning.value = true;
    const res = await endpointsApi.scanSystem();
    scanning.value = false;
    if (res.error) {
        notifyError(res.message || 'Thất bại');
        return;
    }
    notifySuccess(res.message || t('system_scanned_success', 'Đã quét hệ thống!'));
    await loadEndpoints(1);
}

async function destroyEndpoint(id: number): Promise<void> {
    if (!window.confirm(t('confirm_delete_endpoint', 'Bạn có chắc chắn muốn xóa endpoint này?'))) {
        return;
    }
    const target = endpointList.value.find(e => e.id === id);
    const res = await endpointsApi.destroy(id);
    if (res.error) {
        notifyError(res.message || t('delete_failed', 'Xóa thất bại'));
        return;
    }
    if (target?.is_active) {
        activeEndpoints.value = Math.max(0, activeEndpoints.value - 1);
    }
    notifySuccess(res.message || t('endpoint_deleted_success', 'Đã xóa endpoint!'));
    await loadEndpoints(totalList.value?.current_page ?? 1);
}

function openTestModal(ep: MerEndpoint): void {
    testModal.show = true;
    testModal.method = ep.method;
    testModal.path = ep.path;
    if (!apiKeys.value.length) {
        void loadKeys(1);
    }
    if (ep.auth_required && apiKeys.value.length > 0) {
        const activeKey = apiKeys.value.find(k => k.status === 'active') || apiKeys.value[0];
        testModal.apiKey = activeKey?.key || '';
    } else {
        testModal.apiKey = '';
    }
    if (ep.response_sample) {
        testModal.body = typeof ep.response_sample === 'string'
            ? ep.response_sample
            : JSON.stringify(ep.response_sample, null, 2);
    } else {
        testModal.body = '';
    }
    testModal.status = '';
    testModal.duration = '';
    testModal.response = '';
}

async function runTest(): Promise<void> {
    testModal.loading = true;
    testModal.response = '';
    const cleanPath = testModal.path.startsWith('/') ? testModal.path : `/${testModal.path}`;
    const started = performance.now();
    const res = await endpointsApi.test(cleanPath, testModal.method, testModal.apiKey, testModal.body);
    const elapsed = Math.round(performance.now() - started);
    testModal.loading = false;

    const data = (res.data ?? {}) as Record<string, unknown>;
    const statusVal = data.status ?? data.status_code;
    testModal.status = statusVal !== undefined && statusVal !== null ? `${statusVal}` : (res.error ? 'Error' : '200 OK');
    testModal.duration = data.duration_ms ? `${data.duration_ms} ms` : `${elapsed} ms`;

    if (res.error) {
        testModal.response = pretty(data.body ?? data.error ?? data.message ?? res.message);
    } else {
        testModal.response = pretty(data.body ?? data.data ?? data);
    }
}

const endpointModal = reactive({
    show: false,
    isEdit: false,
    id: 0,
    saving: false,
});

const endpointForm = reactive({
    name: '',
    group: 'Ecommerce',
    method: 'GET',
    path: '',
    permission: 'read',
    rate_limit: 60,
    description: '',
    is_active: true,
});

function openCreateEndpointModal(): void {
    endpointModal.isEdit = false;
    endpointModal.id = 0;
    endpointForm.name = '';
    endpointForm.group = groups.value[0] || 'Ecommerce';
    endpointForm.method = 'GET';
    endpointForm.path = '';
    endpointForm.permission = 'read';
    endpointForm.rate_limit = 60;
    endpointForm.description = '';
    endpointForm.is_active = true;
    endpointModal.show = true;
}

function openEditEndpointModal(ep: MerEndpoint): void {
    endpointModal.isEdit = true;
    endpointModal.id = ep.id;
    endpointForm.name = ep.name;
    endpointForm.group = ep.group;
    endpointForm.method = ep.method;
    endpointForm.path = ep.path;
    endpointForm.permission = ep.permission || 'read';
    endpointForm.rate_limit = ep.rate_limit || 60;
    endpointForm.description = ep.description || '';
    endpointForm.is_active = Boolean(ep.is_active);
    endpointModal.show = true;
}

async function submitEndpointForm(): Promise<void> {
    endpointModal.saving = true;
    const fd = new FormData();
    fd.append('name', endpointForm.name);
    fd.append('group', endpointForm.group);
    fd.append('method', endpointForm.method);
    fd.append('path', endpointForm.path);
    fd.append('permission', endpointForm.permission);
    fd.append('rate_limit', String(endpointForm.rate_limit));
    fd.append('description', endpointForm.description);
    fd.append('is_active', endpointForm.is_active ? '1' : '0');

    const res = endpointModal.isEdit
        ? await endpointsApi.update(endpointModal.id, fd)
        : await endpointsApi.store(fd);

    endpointModal.saving = false;
    if (res.error) {
        notifyError(res.message || t('save_endpoint_failed', 'Lưu endpoint thất bại'));
        return;
    }
    if (endpointForm.group && !groups.value.includes(endpointForm.group)) {
        groups.value.push(endpointForm.group);
    }
    notifySuccess(res.message || (endpointModal.isEdit ? t('endpoint_updated_success', 'Đã cập nhật endpoint!') : t('endpoint_created_success', 'Đã tạo endpoint!')));
    endpointModal.show = false;
    await loadEndpoints(totalList.value?.current_page ?? 1);
}

async function createKey(): Promise<void> {
    creatingKey.value = true;
    const fd = new FormData();
    fd.append('name', newKeyName.value);
    for (const s of newKeyScopes.value) {
        fd.append('permissions[]', s);
    }
    const res = await keysApi.store(fd);
    creatingKey.value = false;
    if (res.error) {
        notifyError(res.message || t('create_failed', 'Tạo thất bại'));
        return;
    }
    notifySuccess(res.message || t('create_api_key_success', 'Tạo API Key thành công!'));
    showKeyModal.value = false;
    newKeyName.value = '';
    await loadKeys(1);
}

async function loadKeys(page = 1, perPage?: number): Promise<void> {
    const params: Record<string, string> = { page: String(page) };
    if (perPage) {
        params.per_page = String(perPage);
    }
    const res = await keysApi.list(params);
    if (!res.error && res.data) {
        apiKeys.value = res.data.data;
        keysList.value = res.data;
    }
}

async function destroyKey(id: number): Promise<void> {
    if (!window.confirm(t('confirm_revoke_delete_api_key', 'Bạn có chắc chắn muốn thu hồi và xóa API Key này?'))) {
        return;
    }
    const res = await keysApi.destroy(id);
    if (res.error) {
        notifyError(res.message || 'Xóa thất bại');
        return;
    }
    notifySuccess(res.message || t('api_key_revoked_success', 'Đã thu hồi API Key!'));
    await loadKeys(keysList.value?.current_page ?? 1);
}

async function importEndpoints(): Promise<void> {
    const file = importFileEl.value?.files?.[0];
    if (!file) {
        return;
    }
    importing.value = true;
    const fd = new FormData();
    fd.append('file', file);
    const res = await endpointsApi.import(fd);
    importing.value = false;
    if (res.error) {
        notifyError(res.message || t('import_failed', 'Import thất bại'));
        return;
    }
    notifySuccess(res.message || t('import_success', 'Import thành công!'));
    showImportModal.value = false;
    if (importFileEl.value) {
        importFileEl.value.value = '';
    }
    await loadEndpoints(1);
}

function viewLog(log: MerApiLog): void {
    selectedLog.value = log;
}

async function destroyLog(id: number): Promise<void> {
    if (!window.confirm(t('confirm_delete_log_record', 'Xóa bản ghi log này?'))) {
        return;
    }
    const res = await logsApi.destroy(id);
    if (res.error) {
        notifyError(res.message || 'Xóa thất bại');
        return;
    }
    await loadLogs(logList.value?.current_page ?? 1);
}

async function clearLogs(): Promise<void> {
    if (!window.confirm(t('confirm_clear_all_api_logs', 'Bạn có chắc chắn muốn xóa toàn bộ lịch sử nhật ký API?'))) {
        return;
    }
    const res = await logsApi.clearAll();
    if (res.error) {
        notifyError(res.message || 'Xóa thất bại');
        return;
    }
    notifySuccess(res.message || t('all_logs_cleared_success', 'Đã xóa toàn bộ nhật ký!'));
    await loadLogs(1);
}

onMounted(() => {
    if (!endpointList.value.length) {
        void loadEndpoints(1);
    }
    if (!apiKeys.value.length && activeTab.value === 'keys') {
        void loadKeys(1);
    }
    if (!apiLogs.value.length && activeTab.value === 'logs') {
        void loadLogs(1);
    }
});
</script>
