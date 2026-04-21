<template>
  <div class="mer-page">
    <section class="mer-hero">
      <div class="mer-hero__top">
        <div>
          <h1 class="mer-hero__title">MER IAM Center</h1>
          <p class="mer-hero__subtitle">
            Quản trị quyền Customer MER theo mô hình Role/Permission. Admin MER quyết định toàn bộ phân quyền.
          </p>
        </div>
        <div class="mer-hero__actions">
          <el-button :icon="Refresh" @click="reloadAll">Làm mới</el-button>
        </div>
      </div>
    </section>

    <el-row :gutter="14">
      <el-col :lg="12" :xs="24">
        <el-card class="mer-panel" shadow="never">
          <template #header>
            <div class="mer-toolbar">
              <strong>Danh sách Customer MER</strong>
              <el-input
                v-model="query.search"
                :prefix-icon="Search"
                clearable
                style="width: 280px"
                placeholder="Tìm theo email, tên"
                @input="debouncedSearch"
              />
            </div>
          </template>

          <el-table
            v-loading="loadingCustomers"
            :data="customers"
            stripe
            border
            :row-class-name="rowClassName"
            @row-click="selectCustomer"
          >
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column label="Customer" min-width="260">
              <template #default="{ row }">
                <div class="cell-main">
                  <strong>{{ row.full_name || row.name || '-' }}</strong>
                  <small>{{ row.email }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="status" label="Status" width="120" />
            <el-table-column prop="role" label="Legacy role" width="150" />
          </el-table>

          <div class="table-pagination">
            <el-pagination
              v-model:current-page="pagination.page"
              v-model:page-size="pagination.per_page"
              :page-sizes="[10, 20, 50, 100]"
              :total="pagination.total"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="loadCustomers"
              @size-change="onSizeChange"
            />
          </div>
        </el-card>
      </el-col>

      <el-col :lg="12" :xs="24">
        <el-card class="mer-panel" shadow="never" v-loading="loadingAcl">
          <template #header>
            <strong v-if="selectedCustomer">
              Phân quyền: {{ selectedCustomer.full_name || selectedCustomer.name || selectedCustomer.email }}
            </strong>
            <strong v-else>Chọn 1 customer để phân quyền</strong>
          </template>

          <template v-if="selectedCustomer">
            <el-form label-position="top">
              <el-form-item label="Roles">
                <el-select
                  v-model="selectedRoleIds"
                  multiple
                  filterable
                  collapse-tags
                  collapse-tags-tooltip
                  style="width: 100%"
                >
                  <el-option
                    v-for="role in roleOptions"
                    :key="role.id"
                    :label="`${role.name} (${role.slug})`"
                    :value="role.id"
                  />
                </el-select>
                <div class="mer-actions">
                  <el-button type="primary" :loading="savingRoles" @click="saveRoles">Lưu Roles</el-button>
                </div>
              </el-form-item>

              <el-form-item label="Direct permissions">
                <el-select
                  v-model="selectedPermissionIds"
                  multiple
                  filterable
                  collapse-tags
                  collapse-tags-tooltip
                  style="width: 100%"
                >
                  <el-option
                    v-for="permission in permissionOptions"
                    :key="permission.id"
                    :label="`${permission.flag} - ${permission.name}`"
                    :value="permission.id"
                  />
                </el-select>
                <div class="mer-actions">
                  <el-button type="warning" :loading="savingPermissions" @click="savePermissions">
                    Lưu Direct Permissions
                  </el-button>
                </div>
              </el-form-item>
            </el-form>

            <el-divider />

            <h4 class="effective-title">Effective permissions</h4>
            <el-scrollbar max-height="260px">
              <div class="effective-wrap">
                <el-tag v-for="item in effectivePermissions" :key="item.id" type="info" effect="plain">
                  {{ item.flag }}
                </el-tag>
              </div>
            </el-scrollbar>
          </template>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { debounce } from 'lodash-es'
import { ElMessage } from 'element-plus'
import { customerApi } from '@/api/customers'
import { iamApi, type MerIamPermission, type MerIamRole } from '@/api/iam'
import type { Customer } from '@/types'

const loadingCustomers = ref(false)
const loadingAcl = ref(false)
const savingRoles = ref(false)
const savingPermissions = ref(false)

const customers = ref<Customer[]>([])
const roleOptions = ref<MerIamRole[]>([])
const permissionOptions = ref<MerIamPermission[]>([])
const effectivePermissions = ref<MerIamPermission[]>([])

const selectedCustomer = ref<Customer | null>(null)
const selectedRoleIds = ref<number[]>([])
const selectedPermissionIds = ref<number[]>([])

const query = reactive({
  search: '',
})

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
})

const loadCustomers = async () => {
  loadingCustomers.value = true

  try {
    const result = await customerApi.getAll({
      page: pagination.page,
      per_page: pagination.per_page,
      search: query.search,
    })

    customers.value = result.items
    pagination.page = result.page
    pagination.per_page = result.per_page
    pagination.total = result.total
    pagination.last_page = result.last_page
  } finally {
    loadingCustomers.value = false
  }
}

const loadIamOptions = async () => {
  const [roles, permissions] = await Promise.all([
    iamApi.getRoles({ page: 1, per_page: 200 }),
    iamApi.getPermissions({ page: 1, per_page: 300 }),
  ])

  roleOptions.value = roles.items
  permissionOptions.value = permissions.items
}

const loadCustomerAcl = async (customer: Customer) => {
  loadingAcl.value = true

  try {
    const payload = await iamApi.getUserEffectivePermissions(customer.id)
    selectedCustomer.value = customer
    selectedRoleIds.value = (payload.user?.roles || []).map((item) => Number(item.id))
    selectedPermissionIds.value = (payload.user?.permissions || []).map((item) => Number(item.id))
    effectivePermissions.value = payload.effective_permissions || []
  } finally {
    loadingAcl.value = false
  }
}

const selectCustomer = async (row: Customer) => {
  await loadCustomerAcl(row)
}

const saveRoles = async () => {
  if (!selectedCustomer.value) {
    return
  }

  savingRoles.value = true

  try {
    await iamApi.updateUserRoles(selectedCustomer.value.id, selectedRoleIds.value)
    ElMessage.success('Đã cập nhật roles cho customer.')
    await loadCustomerAcl(selectedCustomer.value)
  } finally {
    savingRoles.value = false
  }
}

const savePermissions = async () => {
  if (!selectedCustomer.value) {
    return
  }

  savingPermissions.value = true

  try {
    await iamApi.updateUserPermissions(selectedCustomer.value.id, selectedPermissionIds.value)
    ElMessage.success('Đã cập nhật direct permissions cho customer.')
    await loadCustomerAcl(selectedCustomer.value)
  } finally {
    savingPermissions.value = false
  }
}

const debouncedSearch = debounce(() => {
  pagination.page = 1
  loadCustomers()
}, 450)

const onSizeChange = () => {
  pagination.page = 1
  loadCustomers()
}

const rowClassName = ({ row }: { row: Customer }) => {
  if (selectedCustomer.value && Number(selectedCustomer.value.id) === Number(row.id)) {
    return 'is-active-row'
  }

  return ''
}

const reloadAll = async () => {
  await Promise.all([loadIamOptions(), loadCustomers()])

  if (selectedCustomer.value) {
    await loadCustomerAcl(selectedCustomer.value)
  }
}

onMounted(async () => {
  await reloadAll()
})
</script>

<style scoped>
.cell-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-main small {
  color: var(--mer-text-muted);
}

.mer-actions {
  margin-top: 10px;
}

.effective-title {
  margin: 0 0 10px;
  font-size: 14px;
}

.effective-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

:deep(.is-active-row td) {
  background: rgba(59, 130, 246, 0.08) !important;
}
</style>
