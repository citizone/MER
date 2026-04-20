import { defineComponent, type PropType } from 'vue'

export interface BreadcrumbItem {
    label: string
    url?: string
}

export interface WorkspaceStatCard {
    label: string
    value: string
    note?: string
    tone?: string
    icon?: string
}

export const WorkspaceShell = defineComponent({
    name: 'WorkspaceShell',
    props: {
        isAuthenticated: {
            type: Boolean,
            required: true,
        },
        authLoading: {
            type: Boolean,
            default: false,
        },
        authError: {
            type: String,
            default: '',
        },
        adminLabel: {
            type: String,
            default: '',
        },
        loginForm: {
            type: Object as PropType<{ email: string; password: string }>,
            required: true,
        },
        sessionTitle: {
            type: String,
            default: 'MER Admin API Session',
        },
        sessionSubtitle: {
            type: String,
            default: '',
        },
        loginButtonLabel: {
            type: String,
            default: 'Đăng nhập MER Admin API',
        },
        loggingInLabel: {
            type: String,
            default: 'Đang đăng nhập...',
        },
        logoutButtonLabel: {
            type: String,
            default: 'Đăng xuất MER API',
        },
    },
    emits: ['login', 'logout'],
    template: `
        <div class="row g-3 mer-vue-shell">
            <div class="col-12">
                <div class="card">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                            <div>
                                <h4 class="card-title mb-1">{{ sessionTitle }}</h4>
                                <p class="text-muted mb-0">{{ sessionSubtitle }}</p>
                            </div>
                            <button
                                v-if="isAuthenticated"
                                class="btn btn-outline-danger btn-sm"
                                type="button"
                                @click="$emit('logout')"
                            >
                                {{ logoutButtonLabel }}
                            </button>
                        </div>

                        <div v-if="!isAuthenticated" class="row g-2 mt-2">
                            <div class="col-md-5">
                                <input
                                    v-model="loginForm.email"
                                    class="form-control"
                                    type="text"
                                    placeholder="Email hoặc số điện thoại admin"
                                />
                            </div>
                            <div class="col-md-4">
                                <input
                                    v-model="loginForm.password"
                                    class="form-control"
                                    type="password"
                                    placeholder="Mật khẩu"
                                />
                            </div>
                            <div class="col-md-3">
                                <button
                                    class="btn btn-primary w-100"
                                    type="button"
                                    :disabled="authLoading"
                                    @click="$emit('login')"
                                >
                                    {{ authLoading ? loggingInLabel : loginButtonLabel }}
                                </button>
                            </div>
                        </div>

                        <div v-else class="small text-muted mt-2">
                            Đã đăng nhập: <strong>{{ adminLabel }}</strong>
                        </div>
                        <div v-if="authError" class="alert alert-danger py-2 mt-2 mb-0">{{ authError }}</div>
                    </div>
                </div>
            </div>

            <template v-if="isAuthenticated">
                <slot />
            </template>
        </div>
    `,
})

export const StandardListPage = defineComponent({
    name: 'StandardListPage',
    props: {
        breadcrumbs: {
            type: Array as PropType<BreadcrumbItem[]>,
            default: () => [],
        },
        title: {
            type: String,
            required: true,
        },
        subtitle: {
            type: String,
            default: '',
        },
        note: {
            type: String,
            default: '',
        },
        kicker: {
            type: String,
            default: 'MER Admin Workspace',
        },
        kickerIcon: {
            type: String,
            default: 'ti ti-layout-dashboard',
        },
        stats: {
            type: Array as PropType<WorkspaceStatCard[]>,
            default: () => [],
        },
        workspaceTab: {
            type: String as PropType<'table' | 'overview' | 'selection'>,
            default: 'table',
        },
        selectedCount: {
            type: Number,
            default: 0,
        },
        pageError: {
            type: String,
            default: '',
        },
        pageMessage: {
            type: String,
            default: '',
        },
        createUrl: {
            type: String,
            default: '',
        },
        reportsUrl: {
            type: String,
            default: '',
        },
        canCreate: {
            type: Boolean,
            default: true,
        },
    },
    emits: ['update:workspace-tab'],
    template: `
        <div class="col-12">
            <nav aria-label="breadcrumb" class="mer-vue-breadcrumb" v-if="breadcrumbs.length > 0">
                <ol class="breadcrumb mb-0">
                    <li
                        v-for="(crumb, index) in breadcrumbs"
                        :key="crumb.label + '-' + index"
                        class="breadcrumb-item"
                        :class="{ active: index === breadcrumbs.length - 1 }"
                    >
                        <a v-if="crumb.url && index !== breadcrumbs.length - 1" :href="crumb.url">{{ crumb.label }}</a>
                        <span v-else>{{ crumb.label }}</span>
                    </li>
                </ol>
            </nav>

            <div class="mer-vue-hero">
                <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                    <div>
                        <div class="mer-vue-kicker">
                            <i :class="kickerIcon"></i>
                            {{ kicker }}
                        </div>
                        <h2 class="mer-vue-title">{{ title }}</h2>
                        <p class="mer-vue-subtitle">{{ subtitle }}</p>
                        <div class="mer-vue-note" v-if="note !== ''">
                            <i class="ti ti-sparkles"></i>
                            {{ note }}
                        </div>
                    </div>
                    <div class="d-flex flex-wrap gap-2">
                        <a v-if="reportsUrl !== ''" class="btn btn-outline-secondary btn-sm" :href="reportsUrl">Reports</a>
                        <a v-if="canCreate && createUrl !== ''" class="btn btn-primary btn-sm" :href="createUrl">Create</a>
                    </div>
                </div>
            </div>
        </div>

        <div class="col-12 col-md-6 col-xl-3" v-for="card in stats" :key="card.label">
            <div class="mer-vue-stat" :class="'is-' + (card.tone || 'primary')">
                <div class="mer-vue-stat-label">
                    <i v-if="card.icon" :class="card.icon"></i>
                    <span>{{ card.label }}</span>
                </div>
                <div class="mer-vue-stat-value">{{ card.value }}</div>
                <div class="mer-vue-stat-note">{{ card.note || '-' }}</div>
            </div>
        </div>

        <div class="col-12">
            <div class="mer-vue-tabs">
                <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'table' }" @click="$emit('update:workspace-tab', 'table')">
                    Table
                </button>
                <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'overview' }" @click="$emit('update:workspace-tab', 'overview')">
                    Overview
                </button>
                <button class="mer-vue-tab-btn" :class="{ active: workspaceTab === 'selection' }" @click="$emit('update:workspace-tab', 'selection')">
                    Selected ({{ selectedCount }})
                </button>
            </div>
        </div>

        <div class="col-12" v-if="pageError"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
        <div class="col-12" v-if="pageMessage"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>

        <template v-if="workspaceTab === 'table'">
            <slot name="table" />
        </template>
        <template v-if="workspaceTab === 'overview'">
            <slot name="overview" />
        </template>
        <template v-if="workspaceTab === 'selection'">
            <slot name="selection" />
        </template>
    `,
})

export const EntityEditorShell = defineComponent({
    name: 'EntityEditorShell',
    props: {
        title: {
            type: String,
            required: true,
        },
        subtitle: {
            type: String,
            default: '',
        },
        kicker: {
            type: String,
            default: 'MER Editor',
        },
        kickerIcon: {
            type: String,
            default: 'ti ti-edit',
        },
        reportsUrl: {
            type: String,
            default: '',
        },
        backUrl: {
            type: String,
            default: '#',
        },
        canDelete: {
            type: Boolean,
            default: false,
        },
        loading: {
            type: Boolean,
            default: false,
        },
        saving: {
            type: Boolean,
            default: false,
        },
        deleting: {
            type: Boolean,
            default: false,
        },
        pageError: {
            type: String,
            default: '',
        },
        pageMessage: {
            type: String,
            default: '',
        },
    },
    emits: ['save', 'save-back', 'delete'],
    template: `
        <div class="col-12">
            <div class="mer-vue-hero">
                <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                        <div class="mer-vue-kicker"><i :class="kickerIcon"></i> {{ kicker }}</div>
                        <h2 class="mer-vue-title">{{ title }}</h2>
                        <p class="mer-vue-subtitle">{{ subtitle }}</p>
                    </div>
                    <div class="d-flex gap-2 flex-wrap">
                        <a v-if="reportsUrl !== ''" class="btn btn-outline-secondary btn-sm" :href="reportsUrl">Reports</a>
                        <a class="btn btn-outline-secondary btn-sm" :href="backUrl">Back to list</a>
                    </div>
                </div>
            </div>
        </div>

        <div class="col-12 col-xl-8">
            <div class="card mer-vue-table-card">
                <div class="card-body">
                    <slot name="form" />
                </div>
            </div>
        </div>

        <div class="col-12 col-xl-4">
            <div class="card mer-vue-table-card">
                <div class="card-header"><h6 class="mb-0">Actions</h6></div>
                <div class="card-body d-grid gap-2">
                    <button class="btn btn-primary" :disabled="saving || loading || deleting" type="button" @click="$emit('save')">
                        {{ saving ? 'Đang lưu...' : 'Save' }}
                    </button>
                    <button class="btn btn-success" :disabled="saving || loading || deleting" type="button" @click="$emit('save-back')">
                        Save & Back
                    </button>
                    <button
                        v-if="canDelete"
                        class="btn btn-outline-danger"
                        :disabled="saving || loading || deleting"
                        type="button"
                        @click="$emit('delete')"
                    >
                        {{ deleting ? 'Đang xóa...' : 'Delete' }}
                    </button>
                    <a class="btn btn-outline-secondary" :href="backUrl">Back</a>
                </div>
            </div>

            <slot name="meta" />
        </div>

        <div v-if="pageMessage" class="col-12"><div class="alert alert-success mb-0">{{ pageMessage }}</div></div>
        <div v-if="pageError" class="col-12"><div class="alert alert-danger mb-0">{{ pageError }}</div></div>
    `,
})
