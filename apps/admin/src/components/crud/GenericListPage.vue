<script>
/**
 * Trang danh sách CRUD dùng chung: search, filter, bảng, phân trang (10, 20, 30, 100, all).
 * Props: title, basePath, apiPath, fields (array { key, label }), perPageOptions
 */
import { MainLayout as Layout } from "@senci/ui-admin-main";
import { PageHeader } from "@senci/ui-admin-main";
import axios from "axios";
import { buildBackendUrl } from "@/composables/useAdminDataApi.js";

export default {
    components: { Layout, PageHeader },
    props: {
        title: { type: String, required: true },
        basePath: { type: String, required: true },
        apiPath: { type: String, required: true },
        fields: { type: Array, required: true },
        showCreate: { type: Boolean, default: true },
        perPageOptions: { type: Array, default: () => [10, 20, 30, 100] },
    },
    data() {
        return {
            searchQuery: "",
            list: [],
            loading: false,
            page: 1,
            perPage: 10,
            total: 0,
            };
    },
    mounted() {
        this.fetchList();
    },
    methods: {
        async fetchList() {
            this.loading = true;
            try {
                const { data } = await axios
                    .get(buildBackendUrl(this.apiPath), {
                        params: { page: this.page, limit: this.perPage, search: this.searchQuery || undefined },
                    })
                    .catch(() => ({ data: { data: [], total: 0 } }));
                this.list = data && data.data ? data.data : [];
                this.total = data && data.total != null ? data.total : this.list.length;
            } catch {
                this.list = [];
                this.total = 0;
            }
            this.loading = false;
        },
        onPerPageChange() {
            this.page = 1;
            this.fetchList();
        },
        goCreate() {
            this.$router.push(`${this.basePath}/create`);
        },
        goEdit(id) {
            this.$router.push(`${this.basePath}/edit/${id}`);
        },
        goDetail(id) {
            this.$router.push(`${this.basePath}/detail/${id}`);
        },
        async handleDelete(id) {
            if (!confirm("Bạn chắc chắn muốn xóa?")) return;
            try {
                await axios.delete(buildBackendUrl(`${this.apiPath}/${id}`));
                this.fetchList();
            } catch (e) {
                console.error(e);
            }
        },
    },
};
</script>

<template>
    <Layout>
        <PageHeader :title="title" />
        <BRow>
            <BCol cols="12">
                <BCard no-body>
                    <BCardHeader class="border-0 d-flex flex-wrap align-items-center gap-2">
                        <h5 class="card-title mb-0 flex-grow-1">{{ title }}</h5>
                        <BButton v-if="showCreate" variant="primary" @click="goCreate">Tạo mới</BButton>
                    </BCardHeader>
                    <BCardBody>
                        <div class="d-flex flex-wrap gap-2 mb-3">
                            <BFormInput v-model="searchQuery" placeholder="Tìm kiếm..." class="w-auto" style="min-width: 200px" @input="fetchList" />
                            <BFormSelect v-model="perPage" :options="perPageOptions.map((n) => ({ value: n, text: String(n) }))" class="w-auto" @change="onPerPageChange" />
                        </div>
                        <BTable
                            :items="list"
                            :fields="[...fields, { key: 'actions', label: '' }]"
                            striped
                            hover
                            responsive
                            :busy="loading"
                            show-empty
                        >
                            <template #cell(actions)="{ item }">
                                <BButton size="sm" variant="soft-info" class="me-1" @click="goDetail(item.id)">Xem</BButton>
                                <BButton size="sm" variant="soft-primary" class="me-1" @click="goEdit(item.id)">Sửa</BButton>
                                <BButton size="sm" variant="soft-danger" @click="handleDelete(item.id)">Xóa</BButton>
                            </template>
                            <template #table-busy>
                                <div class="text-center py-4"><BSpinner /></div>
                            </template>
                            <template #empty>
                                <div class="text-center text-muted py-4">Chưa có dữ liệu</div>
                            </template>
                        </BTable>
                        <div v-if="total > perPage" class="d-flex justify-content-between align-items-center mt-2">
                            <span class="text-muted">Hiển thị {{ (page - 1) * perPage + 1 }} - {{ Math.min(page * perPage, total) }} / {{ total }}</span>
                            <BPagination v-model="page" :total-rows="total" :per-page="perPage" size="sm" @change="fetchList" />
                        </div>
                    </BCardBody>
                </BCard>
            </BCol>
        </BRow>
    </Layout>
</template>
