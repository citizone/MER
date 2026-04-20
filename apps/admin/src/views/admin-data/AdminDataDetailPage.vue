<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { MainLayout as Layout } from "@senci/ui-admin-main";
import { PageHeader } from "@senci/ui-admin-main";
import Swal from "sweetalert2";
import { toast } from "vue-sonner";
import { getAdminDataModule } from "@/constants/admin-data.modules.js";
import {
  deleteModuleRecord,
  fetchModuleDetail,
  fetchModuleLogs,
  formatCellValue,
  getErrorMessage,
  getValueByPath,
  resolveRecordId,
} from "@/composables/useAdminDataApi.js";
import { localizeAdminText, localizeStatusText } from "@/utils/adminViText.js";

const props = defineProps({
  moduleKey: {
    type: String,
    required: true,
  },
  id: {
    type: String,
    required: true,
  },
});

const router = useRouter();
const moduleConfig = computed(() => getAdminDataModule(props.moduleKey));

const loading = ref(false);
const deleting = ref(false);
const remoteLogsLoading = ref(false);
const alertMessage = ref("");
const alertVariant = ref("danger");
const detailRecord = ref(null);
const remoteLogs = ref([]);

const pageTitle = computed(() => {
  if (!moduleConfig.value) {
    return localizeAdminText("Detail");
  }

  return `${localizeAdminText(moduleConfig.value.title)} - ${localizeAdminText("Detail")} ${props.id}`;
});

const isAffiliateSettingsDetail = computed(() => props.moduleKey === "affiliate-settings");

function isPlainObject(value) {
  return Object.prototype.toString.call(value) === "[object Object]";
}

function parseSettingSource(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    return null;
  }

  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();

    if (!trimmed) {
      return "";
    }

    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return rawValue;
      }
    }

    return rawValue;
  }

  return rawValue;
}

function toSettingDisplayValue(value) {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "boolean") {
    return value ? "Có" : "Không";
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function humanizeSettingPath(path = "") {
  const normalized = String(path || "")
    .replace(/\[(\d+)\]/g, " $1 ")
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    return "Giá trị";
  }

  return normalized.replace(/\b\w/g, (character) => character.toUpperCase());
}

function pushSettingEntry(collection, path, rawValue) {
  const displayValue = toSettingDisplayValue(rawValue);
  collection.push({
    key: path || "value",
    label: localizeAdminText(humanizeSettingPath(path)),
    value: displayValue,
    multiline:
      typeof displayValue === "string" &&
      (displayValue.includes("\n") || displayValue.length > 90),
  });
}

function flattenSettingEntries(source, prefix = "", collection = []) {
  if (Array.isArray(source)) {
    if (!source.length) {
      pushSettingEntry(collection, prefix, []);
      return collection;
    }

    source.forEach((item, index) => {
      const nextPath = prefix ? `${prefix}[${index}]` : `[${index}]`;
      if (Array.isArray(item) || isPlainObject(item)) {
        flattenSettingEntries(item, nextPath, collection);
      } else {
        pushSettingEntry(collection, nextPath, item);
      }
    });

    return collection;
  }

  if (isPlainObject(source)) {
    const entries = Object.entries(source);

    if (!entries.length) {
      pushSettingEntry(collection, prefix, {});
      return collection;
    }

    for (const [key, value] of entries) {
      const nextPath = prefix ? `${prefix}.${key}` : key;

      if (Array.isArray(value) || isPlainObject(value)) {
        flattenSettingEntries(value, nextPath, collection);
      } else {
        pushSettingEntry(collection, nextPath, value);
      }
    }

    return collection;
  }

  pushSettingEntry(collection, prefix, source);
  return collection;
}

const affiliateSettingEntries = computed(() => {
  if (!isAffiliateSettingsDetail.value || !detailRecord.value) {
    return [];
  }

  const parsedValue = parseSettingSource(detailRecord.value?.value);

  if (parsedValue === null || parsedValue === undefined || parsedValue === "") {
    return [];
  }

  return flattenSettingEntries(parsedValue);
});

const detailEntries = computed(() => {
  if (!moduleConfig.value || !detailRecord.value) {
    return [];
  }

  const columns = (moduleConfig.value.columns || []).filter((column) => {
    if (!isAffiliateSettingsDetail.value) {
      return true;
    }

    return String(column?.key || "").trim() !== "value";
  });

  return columns.map((column) => {
      const rawValue = getValueByPath(detailRecord.value, column.key, "-");
      return {
        label: localizeAdminText(column.label),
        value: formatCellValue(rawValue, column.type),
        type: column.type,
        rawValue,
      };
    });
});

const resolvedRecordId = computed(() => {
  if (!moduleConfig.value || !detailRecord.value) {
    return props.id;
  }

  return resolveRecordId(detailRecord.value, moduleConfig.value, 0);
});

function notify(message, variant = "danger") {
  alertMessage.value = message;
  alertVariant.value = variant;

  if (variant === "danger") {
    toast.error(String(message || ""));
    return;
  }

  if (variant === "warning") {
    toast.warning(String(message || ""));
    return;
  }

  toast.success(String(message || ""));
}

async function loadDetail() {
  if (!moduleConfig.value) {
    return;
  }

  loading.value = true;
  alertMessage.value = "";

  try {
    detailRecord.value = await fetchModuleDetail(moduleConfig.value, props.id);
  } catch (error) {
    notify(getErrorMessage(error, "Không tải được dữ liệu chi tiết."), "danger");
  } finally {
    loading.value = false;
  }
}

async function loadRemoteLogs() {
  if (!moduleConfig.value?.logsApiPath) {
    remoteLogs.value = [];
    return;
  }

  remoteLogsLoading.value = true;

  try {
    remoteLogs.value = await fetchModuleLogs(moduleConfig.value, 20);
  } catch (error) {
    notify(getErrorMessage(error, "Không tải được nhật ký liên quan."), "warning");
    remoteLogs.value = [];
  } finally {
    remoteLogsLoading.value = false;
  }
}

function backToList() {
  if (!moduleConfig.value) {
    return;
  }

  router.push(moduleConfig.value.basePath);
}

function openEdit() {
  if (!moduleConfig.value || !moduleConfig.value.canEdit) {
    return;
  }

  router.push(`${moduleConfig.value.basePath}/edit/${encodeURIComponent(resolvedRecordId.value)}`);
}

async function removeRecord() {
  if (!moduleConfig.value?.canDelete) {
    return;
  }

  const result = await Swal.fire({
    title: "Xác nhận xóa",
    text: `Bạn có chắc muốn xóa bản ghi ${resolvedRecordId.value}?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Xóa",
    cancelButtonText: "Hủy",
    reverseButtons: true,
  });

  if (!result.isConfirmed) {
    return;
  }

  deleting.value = true;

  try {
    await deleteModuleRecord(moduleConfig.value, resolvedRecordId.value);
    notify("Xóa bản ghi thành công.", "success");

    setTimeout(() => {
      backToList();
    }, 500);
  } catch (error) {
    notify(getErrorMessage(error, "Xóa dữ liệu thất bại."), "danger");
  } finally {
    deleting.value = false;
  }
}

function statusVariant(statusValue) {
  const normalized = String(statusValue || "").toLowerCase();

  if (["paid", "completed", "active", "published", "approved", "resolved", "success"].includes(normalized)) {
    return "success";
  }

  if (["pending", "processing", "draft", "in_progress", "queued"].includes(normalized)) {
    return "warning";
  }

  if (["failed", "cancelled", "rejected", "inactive", "blocked", "closed"].includes(normalized)) {
    return "danger";
  }

  return "secondary";
}

onMounted(() => {
  if (moduleConfig.value?.canView === false) {
    notify("Module này không hỗ trợ màn hình chi tiết.", "warning");
    setTimeout(() => {
      backToList();
    }, 500);
    return;
  }

  loadDetail();
  loadRemoteLogs();
});
</script>

<template>
  <Layout>
    <PageHeader :title="pageTitle" :pageTitle="localizeAdminText(moduleConfig?.pageTitle || 'Admin Data Center')" />

    <BAlert v-if="alertMessage" :variant="alertVariant" show dismissible @dismissed="alertMessage = ''">
      {{ alertMessage }}
    </BAlert>

    <BCard no-body>
      <BCardHeader class="border-0 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <h5 class="card-title mb-1">{{ localizeAdminText(moduleConfig?.title || '') }} {{ localizeAdminText('Detail') }}</h5>
          <p class="text-muted mb-0">Mã: <code>{{ resolvedRecordId }}</code></p>
        </div>
        <div class="d-flex gap-2">
          <BButton variant="light" @click="backToList">Danh sách</BButton>
          <BButton v-if="moduleConfig?.canEdit" variant="soft-primary" @click="openEdit">Sửa</BButton>
          <BButton
            v-if="moduleConfig?.canDelete"
            variant="soft-danger"
            :disabled="deleting"
            @click="removeRecord"
          >
            <BSpinner v-if="deleting" small class="me-2" />
            Xóa
          </BButton>
        </div>
      </BCardHeader>

      <BCardBody>
        <BTabs nav-class="nav-tabs-custom nav-success mb-3" content-class="pt-2">
          <BTab title="Tổng quan" active>
            <div v-if="loading" class="text-center py-4">
              <BSpinner class="me-2" /> Đang tải dữ liệu chi tiết...
            </div>

            <div v-else>
              <BCard v-if="affiliateSettingEntries.length" no-body class="mb-3 border">
                <BCardHeader class="py-2">
                  <h6 class="mb-0">Affiliate Program Settings</h6>
                </BCardHeader>
                <BCardBody>
                  <BRow class="g-3">
                    <BCol
                      v-for="entry in affiliateSettingEntries"
                      :key="`affiliate-setting-${entry.key}`"
                      :md="entry.multiline ? 12 : 6"
                    >
                      <label class="form-label mb-1 text-muted small">{{ entry.label }}</label>
                      <BFormTextarea
                        v-if="entry.multiline"
                        :model-value="entry.value"
                        rows="3"
                        readonly
                      />
                      <BFormInput
                        v-else
                        :model-value="entry.value"
                        readonly
                      />
                    </BCol>
                  </BRow>
                </BCardBody>
              </BCard>

              <div class="table-responsive">
                <table class="table table-sm align-middle mb-0">
                  <tbody>
                    <tr v-for="entry in detailEntries" :key="entry.label">
                      <th class="text-muted" style="width: 220px">{{ entry.label }}</th>
                      <td>
                        <template v-if="entry.type === 'status'">
                          <BBadge :variant="statusVariant(entry.rawValue)">{{ localizeStatusText(entry.rawValue) }}</BBadge>
                        </template>
                        <template v-else>
                          {{ entry.value }}
                        </template>
                      </td>
                    </tr>
                    <tr v-if="!detailEntries.length">
                      <td colspan="2" class="text-center text-muted py-3">Không có dữ liệu chi tiết.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </BTab>

          <BTab title="Nhật ký">
            <div v-if="remoteLogsLoading" class="text-center py-3">
              <BSpinner small class="me-2" /> Đang tải nhật ký...
            </div>

            <div v-else class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Thời gian</th>
                    <th>Sự kiện</th>
                    <th>Nội dung</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(log, index) in remoteLogs" :key="`log-${index}`">
                    <td>{{ formatCellValue(getValueByPath(log, 'created_at|createdAt|timestamp|date', '-'), 'datetime') }}</td>
                    <td>{{ localizeAdminText(getValueByPath(log, 'action|event|type|level', '-')) }}</td>
                    <td class="text-break">{{ getValueByPath(log, 'message|description|content|title', '-') }}</td>
                  </tr>
                  <tr v-if="!remoteLogs.length">
                    <td colspan="3" class="text-center text-muted py-3">Không có log hiển thị.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BTab>
        </BTabs>
      </BCardBody>
    </BCard>
  </Layout>
</template>
