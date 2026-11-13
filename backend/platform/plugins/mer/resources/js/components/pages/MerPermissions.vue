<template>
    <div class="row row-cards">
        <div class="col-12">
            <div class="card shadow-sm border-0 mb-4">
                <div class="card-header bg-body d-flex justify-content-between align-items-center py-3">
                    <div class="d-flex align-items-center">
                        <span class="avatar bg-primary-subtle text-primary rounded-3 me-3"><i class="ti ti-key fs-2"></i></span>
                        <div>
                            <h3 class="card-title fw-bold m-0">{{ t('api_keys_management', 'Quản lý Khóa Truy Cập API (API Keys)') }}</h3>
                            <p class="text-secondary small mb-0">{{ t('api_keys_desc', 'Quản lý và cấp quyền các khóa kết nối MER RESTful API v2 cho ứng dụng di động, đối tác và POS') }}</p>
                        </div>
                    </div>
                    <MerButton variant="primary" icon="ti ti-plus" @click="showCreateModal = true">
                        {{ t('create_new_api_key', 'Tạo API Key mới') }}
                    </MerButton>
                </div>

                <MerTable :items="keys" :cols="8" :empty-text="t('no_api_keys', 'Chưa có API Key nào được cấp')" empty-icon="ti ti-key-off" container-class="">
                    <template #header>
                        <tr class="text-secondary small text-uppercase">
                            <th style="width: 180px;">{{ t('app_purpose', 'Ứng dụng / Mục đích') }}</th>
                            <th style="width: 250px;">API Key (Client ID)</th>
                            <th style="width: 260px;">Secret Key</th>
                            <th>{{ t('scopes', 'Phạm vi quyền (Scopes)') }}</th>
                            <th style="width: 130px;">{{ t('status', 'Trạng thái') }}</th>
                            <th style="width: 140px;">{{ t('last_used', 'Lần dùng cuối') }}</th>
                            <th style="width: 140px;">{{ t('created_date', 'Ngày cấp') }}</th>
                            <th class="text-end" style="width: 100px;">{{ t('actions', 'Hành động') }}</th>
                        </tr>
                    </template>
                    <template #row="{ item: key }">
                        <tr>
                            <td>
                                <div class="fw-bold text-dark fs-4">{{ key.name }}</div>
                                <div class="text-muted small">ID: #{{ key.id }}</div>
                            </td>
                            <td>
                                <div class="d-flex align-items-center justify-content-between bg-light-subtle border rounded px-2 py-1" style="max-width: 240px;">
                                    <code class="text-primary text-truncate font-monospace" style="font-size: 12px;" :title="key.key">{{ key.key }}</code>
                                    <button class="btn btn-sm btn-icon btn-ghost-primary ms-1" type="button" :title="t('copy_client_id', 'Sao chép Client ID')" @click="copy(key.key)">
                                        <i class="ti ti-copy"></i>
                                    </button>
                                </div>
                            </td>
                            <td>
                                <div class="d-flex align-items-center justify-content-between bg-light-subtle border rounded px-2 py-1" style="max-width: 250px;">
                                    <span class="text-truncate font-monospace" style="font-size: 12px;" :class="revealed.has(key.id) ? 'text-danger fw-bold' : 'text-secondary'">
                                        {{ revealed.has(key.id) ? key.secret : '••••••••••••••••' }}
                                    </span>
                                    <div class="d-flex align-items-center gap-1 ms-1">
                                        <button class="btn btn-sm btn-icon btn-ghost-secondary" type="button" :title="t('toggle_secret', 'Ẩn / Hiện Secret Key')" @click="toggleReveal(key.id)">
                                            <i :class="revealed.has(key.id) ? 'ti ti-eye-off' : 'ti ti-eye'"></i>
                                        </button>
                                        <button class="btn btn-sm btn-icon btn-ghost-primary" type="button" :title="t('copy_secret', 'Sao chép Secret Key')" @click="copy(key.secret)">
                                            <i class="ti ti-copy"></i>
                                        </button>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <div v-if="key.permissions && key.permissions.length" class="d-flex flex-wrap gap-1">
                                    <span v-for="perm in key.permissions" :key="perm" class="badge bg-blue-subtle text-blue border border-blue-subtle px-2 py-1 rounded-pill font-monospace" style="font-size: 11px;">{{ perm }}</span>
                                </div>
                                <span v-else class="badge bg-purple-subtle text-purple border border-purple-subtle px-2 py-1 rounded-pill" style="font-size: 11px;">
                                    <i class="ti ti-sparkles me-1"></i>{{ t('all_scopes', 'Toàn quyền (All Scopes)') }}
                                </span>
                            </td>
                            <td>
                                <span v-if="key.status === 'active'" class="badge bg-success-subtle text-success border border-success-subtle px-2 py-1 rounded-pill fw-semibold">
                                    <span class="status-dot status-dot-animated status-green me-1"></span>{{ t('active', 'Hoạt động') }}
                                </span>
                                <span v-else class="badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1 rounded-pill fw-semibold">
                                    <span class="status-dot me-1"></span>{{ t('paused', 'Tạm dừng') }}
                                </span>
                            </td>
                            <td class="text-secondary small">
                                <span v-if="key.last_used_at" :title="formatDate(key.last_used_at)"><i class="ti ti-clock me-1 text-muted"></i>{{ timeAgo(key.last_used_at) }}</span>
                                <span v-else class="text-muted fst-italic">{{ t('not_used_yet', 'Chưa sử dụng') }}</span>
                            </td>
                            <td class="text-secondary small">{{ formatDate(key.created_at) }}</td>
                            <td class="text-end text-nowrap">
                                <button type="button" class="mer-btn-action mer-btn-delete" :title="t('revoke_key', 'Thu hồi và xóa khóa này')" @click="destroy(key.id)">
                                    <i class="ti ti-trash"></i>
                                </button>
                            </td>
                        </tr>
                    </template>
                </MerTable>

                <MerPagination v-if="list" :list="list" @page="loadKeys($event, perPage)" @per-page="onPerPage" />
            </div>
        </div>

        <div class="col-12">
            <div class="card shadow-sm border-0">
                <div class="card-header bg-body py-3">
                    <div class="d-flex align-items-center">
                        <span class="avatar bg-indigo-subtle text-indigo rounded-3 me-3"><i class="ti ti-shield-check fs-2"></i></span>
                        <div>
                            <h3 class="card-title fw-bold m-0">{{ t('roles_and_scopes', 'Vai trò và Danh mục Phạm vi Phân quyền (Roles & Scopes)') }}</h3>
                            <p class="text-secondary small mb-0">{{ t('roles_and_scopes_desc', 'Bảng tra cứu các quyền được hỗ trợ bởi hệ sinh thái MER RESTful API v2') }}</p>
                        </div>
                    </div>
                </div>
                <MerTable :items="roles" :cols="4" :empty-text="t('no_roles', 'Chưa có vai trò nào')" container-class="">
                    <template #header>
                        <tr class="text-secondary small text-uppercase">
                            <th style="width: 220px;">{{ t('role', 'Vai trò (Role)') }}</th>
                            <th style="width: 140px;">{{ t('slug', 'Mã (Slug)') }}</th>
                            <th>{{ t('description', 'Mô tả chức năng') }}</th>
                            <th>{{ t('api_scopes', 'Danh mục Scopes API v2') }}</th>
                        </tr>
                    </template>
                    <template #row="{ item: role }">
                        <tr>
                            <td>
                                <div class="d-flex align-items-center">
                                    <span class="avatar avatar-sm rounded-2 me-2" :class="roleIcon(role.slug).color"><i :class="roleIcon(role.slug).icon"></i></span>
                                    <span class="fw-bold text-dark fs-4">{{ role.name }}</span>
                                </div>
                            </td>
                            <td><code class="px-2 py-1 bg-light rounded text-dark font-monospace">{{ role.slug }}</code></td>
                            <td class="text-secondary">{{ role.description }}</td>
                            <td>
                                <div class="d-flex flex-wrap gap-1">
                                    <span v-for="scope in role.scopes" :key="scope" class="badge bg-azure-subtle text-azure border border-azure-subtle px-2 py-1 rounded-pill font-monospace" style="font-size: 11px;">{{ scope }}</span>
                                </div>
                            </td>
                        </tr>
                    </template>
                </MerTable>
            </div>
        </div>

        <teleport to="body">
            <div v-if="showCreateModal" class="modal modal-blur fade show d-block" style="background: rgba(0,0,0,0.5);" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content border-0 shadow-lg">
                        <form @submit.prevent="createKey">
                            <div class="modal-header bg-light">
                                <div class="d-flex align-items-center">
                                    <span class="avatar bg-primary text-white rounded-2 me-2"><i class="ti ti-key"></i></span>
                                    <h5 class="modal-title fw-bold">{{ t('create_api_key_modal_title', 'Cấp Khóa API Key Mới') }}</h5>
                                </div>
                                <button type="button" class="btn-close" @click="showCreateModal = false"></button>
                            </div>
                            <div class="modal-body p-4">
                                <div class="mb-3">
                                    <label class="form-label required fw-bold">{{ t('app_name_purpose', 'Tên ứng dụng / Mục đích sử dụng') }}</label>
                                    <input v-model="newKeyName" type="text" class="form-control" placeholder="Mobile App, ERP System, Partner Integration..." required>
                                    <div class="form-hint text-muted">{{ t('app_name_hint', 'Đặt tên dễ nhớ để phân biệt các kết nối khác nhau.') }}</div>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-bold">{{ t('select_scopes', 'Chọn phạm vi cấp quyền (Scopes)') }}</label>
                                    <div class="p-3 border rounded-3 bg-light-subtle">
                                        <label v-for="scope in scopeOptions" :key="scope.value" class="form-check mb-2">
                                            <input v-model="newKeyScopes" class="form-check-input" type="checkbox" :value="scope.value">
                                            <span class="form-check-label">
                                                <code class="text-primary font-monospace">{{ scope.value }}</code> - {{ scope.label }}
                                            </span>
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div class="modal-footer bg-light">
                                <MerButton variant="outline-secondary" @click="showCreateModal = false">{{ t('cancel', 'Hủy bỏ') }}</MerButton>
                                <MerButton type="submit" variant="primary" icon="ti ti-check" :loading="creating" custom-class="ms-auto">
                                    {{ t('create_key_now', 'Tạo khóa ngay') }}
                                </MerButton>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </teleport>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import type { MerPageMeta, MerApiKey, MerRole, MerListResponse } from '../../types/mer-admin';
import { keysApi, copyToClipboard } from '../../services/merAdminClient';
import { notifySuccess, notifyError } from '../../services/notify';
import { t } from '../../services/i18n';
import MerPagination from '../MerPagination.vue';
import MerTable from '../MerTable.vue';
import MerButton from '../MerButton.vue';

const props = defineProps<{ meta: MerPageMeta; data: Record<string, unknown> }>();

const initialList = (props.data.keysList as MerListResponse<MerApiKey>) ?? null;
const initialKeys = ((props.data.keys ?? initialList?.data) as MerApiKey[]) ?? [];
const keys = ref<MerApiKey[]>(initialKeys);
const list = ref<MerListResponse<MerApiKey> | null>(initialList);
const roles = ref<MerRole[]>((props.data.roles as MerRole[]) ?? []);
const perPage = ref(Number((props.data.perPage as number) ?? 10));

const showCreateModal = ref(false);
const newKeyName = ref('');
const newKeyScopes = ref<string[]>(['dashboard:read', 'ecommerce:read']);
const creating = ref(false);
const revealed = reactive(new Set<number>());

const scopeOptions = computed(() => [
    { value: 'dashboard:read', label: t('scope_dashboard_read', 'Xem số liệu tổng quan Bảng điều khiển') },
    { value: 'ecommerce:read', label: t('scope_ecommerce_read', 'Đọc dữ liệu sản phẩm, danh mục, đơn hàng') },
    { value: 'ecommerce:write', label: t('scope_ecommerce_write', 'Tạo mới và cập nhật sản phẩm, đơn hàng') },
    { value: 'settings:manage', label: t('scope_settings_manage', 'Đọc và thay đổi cấu hình MER API v2') },
    { value: 'logs:manage', label: t('scope_logs_manage', 'Xem và dọn dẹp nhật ký Request API') },
]);

async function loadKeys(page = 1, limit = perPage.value): Promise<void> {
    const res = await keysApi.list({ page: String(page), per_page: String(limit) });
    if (!res.error && res.data) {
        keys.value = res.data.data;
        list.value = res.data;
        perPage.value = res.data.per_page;
    }
}

function onPerPage(n: number): void {
    perPage.value = n;
    void loadKeys(1, n);
}

async function createKey(): Promise<void> {
    creating.value = true;
    const fd = new FormData();
    fd.append('name', newKeyName.value);
    for (const s of newKeyScopes.value) {
        fd.append('permissions[]', s);
    }
    const res = await keysApi.store(fd);
    creating.value = false;

    if (res.error) {
        notifyError(res.message || 'Tạo API Key thất bại!');
        return;
    }
    notifySuccess(res.message || 'Tạo API Key thành công!');
    showCreateModal.value = false;
    newKeyName.value = '';
    newKeyScopes.value = ['dashboard:read', 'ecommerce:read'];
    await loadKeys(1, perPage.value);
}

async function destroy(id: number): Promise<void> {
    if (!window.confirm('Bạn có chắc chắn muốn thu hồi và xóa vĩnh viễn API Key này?')) {
        return;
    }
    const res = await keysApi.destroy(id);
    if (res.error) {
        notifyError(res.message || 'Xóa thất bại!');
        return;
    }
    notifySuccess(res.message || 'Đã thu hồi API Key!');
    await loadKeys(list.value?.current_page ?? 1, perPage.value);
}

function toggleReveal(id: number): void {
    if (revealed.has(id)) {
        revealed.delete(id);
    } else {
        revealed.add(id);
    }
}

function copy(value: string): void {
    copyToClipboard(value);
    notifySuccess('Đã sao chép vào bộ nhớ tạm!');
}

function roleIcon(slug: string): { icon: string; color: string } {
    const map: Record<string, { icon: string; color: string }> = {
        admin: { icon: 'ti ti-shield-lock', color: 'bg-danger-subtle text-danger' },
        manager: { icon: 'ti ti-user-cog', color: 'bg-primary-subtle text-primary' },
        viewer: { icon: 'ti ti-eye', color: 'bg-info-subtle text-info' },
    };
    return map[slug] ?? { icon: 'ti ti-user', color: 'bg-secondary-subtle text-secondary' };
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return 'N/A';
    }
    return new Date(iso).toLocaleString('vi-VN');
}

function timeAgo(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) {
        return 'Vừa xong';
    }
    if (mins < 60) {
        return `${mins} phút trước`;
    }
    const hours = Math.floor(mins / 60);
    if (hours < 24) {
        return `${hours} giờ trước`;
    }
    return `${Math.floor(hours / 24)} ngày trước`;
}

onMounted(() => {
    if (!keys.value.length) {
        void loadKeys(1, perPage.value);
    }
});
</script>
