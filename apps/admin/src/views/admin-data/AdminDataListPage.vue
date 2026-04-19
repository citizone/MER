<script setup>
  import axios from "axios";
  import { computed, onMounted, ref, watch } from "vue";
  import { useRouter } from "vue-router";
  import { MainLayout as Layout } from "@senci/ui-admin-main";
  import { PageHeader } from "@senci/ui-admin-main";
  import Swal from "sweetalert2";
  import { toast } from "vue-sonner";
  import { getAdminDataModule } from "@/constants/admin-data.modules.js";
  import {
    deleteModuleRecord,
    buildApiUrl,
    fetchModuleList,
    fetchModuleLogs,
    formatCellValue,
    getErrorMessage,
    getRequestHeaders,
    getValueByPath,
    normalizeListPayload,
    resolveApiBaseUrl,
    resolveRecordId,
    updateModuleRecordStatus,
  } from "@/composables/useAdminDataApi.js";
  import { localizeAdminText, localizeStatusText } from "@/utils/adminViText.js";
  import AdminDataBulkPayoutModal from "@/views/admin-data/components/AdminDataBulkPayoutModal.vue";
  import {
    IMAGE_FALLBACK_PLACEHOLDER,
    createDefaultBulkPayoutFilters,
  } from "@/views/admin-data/composables/useAdminDataListDefaults.js";

  const props = defineProps({
    moduleKey: {
      type: String,
      required: true,
    },
  });

  const router = useRouter();
  const moduleConfig = computed(() => getAdminDataModule(props.moduleKey));
  const backendOrigin = computed(() => {
    try {
      return new URL(resolveApiBaseUrl()).origin;
    } catch {
      return typeof window !== "undefined" ? window.location.origin : "";
    }
  });

  const loading = ref(false);
  const remoteLogsLoading = ref(false);
  const apiError = ref("");
  const infoMessage = ref("");
  const records = ref([]);
  const serverTotal = ref(0);
  const lastFetchedAt = ref("");

  const searchQuery = ref("");
  const statusFilter = ref("all");
  const attributeField = ref("");
  const attributeValue = ref("");

  const sortKey = ref("");
  const sortDirection = ref("asc");

  const page = ref(1);
  const perPage = ref(10);
  const bulkStatus = ref("");
  const selectedIds = ref([]);

  const actionLogs = ref([]);
  const remoteLogs = ref([]);
  const selectAllCheckboxRef = ref(null);

  const activeTab = ref(0);
  const isAffiliatePayoutModule = computed(() => moduleConfig.value?.key === "affiliate-payouts");

  const bulkPayoutModalVisible = ref(false);
  const bulkPayoutLoading = ref(false);
  const bulkPayoutCreating = ref(false);
  const bulkPayoutHasSearched = ref(false);
  const bulkPayoutCandidates = ref([]);
  const bulkPayoutCandidatesTotal = ref(0);
  const bulkPayoutSelectedIds = ref([]);
  const bulkPayoutListTab = ref("eligible");
  const bulkPayoutFilters = ref(createDefaultBulkPayoutFilters());

  const tableSettings = ref({
    pageTitle: "",
    metaDescription: "",
    defaultPerPage: 10,
    fetchSize: 100,
    apiPathOverride: "",
    visibleColumns: [],
  });

  let debounceTimer = null;

  const tableSettingsKey = computed(() => `admin-data-settings:${props.moduleKey}`);
  const tableLogsKey = computed(() => `admin-data-action-logs:${props.moduleKey}`);

  const displayPageTitle = computed(() => {
    if (!moduleConfig.value) {
      return localizeAdminText("Data Module");
    }

    return localizeAdminText(tableSettings.value.pageTitle || moduleConfig.value.title);
  });

  const createButtonLabel = computed(() => {
    if (moduleConfig.value?.key === "customers") {
      return "Thêm KH";
    }

    return localizeAdminText("Thêm mới");
  });

  const effectiveApiPath = computed(() => {
    if (!moduleConfig.value) {
      return "";
    }

    return tableSettings.value.apiPathOverride?.trim() || moduleConfig.value.apiPath;
  });

  const effectiveModuleConfig = computed(() => {
    if (!moduleConfig.value) {
      return null;
    }

    return {
      ...moduleConfig.value,
      apiPath: effectiveApiPath.value,
    };
  });

  const visibleColumns = computed(() => {
    if (!moduleConfig.value) {
      return [];
    }

    const defaultColumns = moduleConfig.value.columns || [];
    const visibleSet = new Set(tableSettings.value.visibleColumns || []);

    if (!visibleSet.size) {
      return defaultColumns.map((column) => ({
        ...column,
        label: localizeAdminText(column.label),
      }));
    }

    return defaultColumns
      .filter((column) => visibleSet.has(column.key))
      .map((column) => ({
        ...column,
        label: localizeAdminText(column.label),
      }));
  });

  const perPageOptions = computed(() => {
    if (!moduleConfig.value) {
      return [10, 20, 30, 50, 100, "all"];
    }

    return moduleConfig.value.perPageOptions || [10, 20, 30, 50, 100, "all"];
  });

  const maxFetchSize = computed(() => {
    const configuredMax = Number(moduleConfig.value?.maxPerPage ?? 100);

    if (!Number.isFinite(configuredMax) || configuredMax <= 0) {
      return 100;
    }

    return Math.max(10, Math.round(configuredMax));
  });

  const statusOptions = computed(() => {
    if (!moduleConfig.value) {
      return ["all"];
    }

    const statusSet = new Set(moduleConfig.value.statusOptions || []);
    const statusPath = moduleConfig.value.statusKey || "status";

    for (const row of records.value) {
      const statusValue = String(getValueByPath(row, statusPath, "")).trim();
      if (statusValue && statusValue !== "-") {
        statusSet.add(statusValue);
      }
    }

    return ["all", ...Array.from(statusSet)];
  });

  const bulkStatusOptions = computed(() => {
    const options = statusOptions.value.filter((item) => item !== "all");

    if (!isAffiliatePayoutModule.value) {
      return options;
    }

    const allowed = new Set(["approved", "paid"]);
    return options.filter((item) => allowed.has(String(item || "").toLowerCase()));
  });

  const attributeFieldOptions = computed(() => {
    return visibleColumns.value.map((column) => ({
      value: column.key,
      text: column.label,
    }));
  });

  const filteredRecords = computed(() => {
    const keyword = searchQuery.value.trim().toLowerCase();
    const statusValue = statusFilter.value;
    const attributeKey = attributeField.value;
    const attributeKeyword = attributeValue.value.trim().toLowerCase();
    const statusPath = moduleConfig.value?.statusKey || "status";

    return records.value.filter((record) => {
      const haystack = JSON.stringify(record, (_, value) => {
        if (value === null || value === undefined) {
          return "";
        }
        return value;
      }).toLowerCase();

      if (keyword && !haystack.includes(keyword)) {
        return false;
      }

      if (statusValue !== "all") {
        const currentStatus = String(getValueByPath(record, statusPath, "")).toLowerCase();
        if (currentStatus !== statusValue.toLowerCase()) {
          return false;
        }
      }

      if (attributeKey && attributeKeyword) {
        const rawValue = String(getValueByPath(record, attributeKey, "")).toLowerCase();
        if (!rawValue.includes(attributeKeyword)) {
          return false;
        }
      }

      return true;
    });
  });

  function compareValues(leftValue, rightValue) {
    const leftNumber = Number(leftValue);
    const rightNumber = Number(rightValue);

    if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
      return leftNumber - rightNumber;
    }

    const leftDate = new Date(leftValue).getTime();
    const rightDate = new Date(rightValue).getTime();

    if (!Number.isNaN(leftDate) && !Number.isNaN(rightDate)) {
      return leftDate - rightDate;
    }

    return String(leftValue).localeCompare(String(rightValue), "vi", { sensitivity: "base" });
  }

  const sortedRecords = computed(() => {
    if (!sortKey.value) {
      return [...filteredRecords.value];
    }

    const cloned = [...filteredRecords.value];
    cloned.sort((leftRow, rightRow) => {
      const leftValue = getValueByPath(leftRow, sortKey.value, "");
      const rightValue = getValueByPath(rightRow, sortKey.value, "");
      const compareResult = compareValues(leftValue, rightValue);

      return sortDirection.value === "asc" ? compareResult : -compareResult;
    });

    return cloned;
  });

  const totalFilteredRows = computed(() => sortedRecords.value.length);

  const totalPages = computed(() => {
    if (perPage.value === "all") {
      return 1;
    }

    const size = Number(perPage.value) || 10;
    return Math.max(1, Math.ceil(totalFilteredRows.value / size));
  });

  const pagedRecords = computed(() => {
    if (perPage.value === "all") {
      return sortedRecords.value;
    }

    const size = Number(perPage.value) || 10;
    const from = (page.value - 1) * size;
    const to = from + size;
    return sortedRecords.value.slice(from, to);
  });

  const pageRecordIds = computed(() => {
    return pagedRecords.value.map((row, index) => resolveRecordId(row, effectiveModuleConfig.value, index));
  });

  const allCurrentPageSelected = computed(() => {
    if (!pageRecordIds.value.length) {
      return false;
    }

    return pageRecordIds.value.every((id) => selectedIds.value.includes(id));
  });

  const someCurrentPageSelected = computed(() => {
    if (!pageRecordIds.value.length) {
      return false;
    }

    const selectedInCurrentPage = pageRecordIds.value.filter((id) => selectedIds.value.includes(id)).length;
    return selectedInCurrentPage > 0 && selectedInCurrentPage < pageRecordIds.value.length;
  });

  const selectedCount = computed(() => selectedIds.value.length);

  const showingFrom = computed(() => {
    if (!totalFilteredRows.value) {
      return 0;
    }

    if (perPage.value === "all") {
      return 1;
    }

    const size = Number(perPage.value) || 10;
    return (page.value - 1) * size + 1;
  });

  const showingTo = computed(() => {
    if (!totalFilteredRows.value) {
      return 0;
    }

    if (perPage.value === "all") {
      return totalFilteredRows.value;
    }

    const size = Number(perPage.value) || 10;
    return Math.min(page.value * size, totalFilteredRows.value);
  });

  const isPartialDataset = computed(() => serverTotal.value > records.value.length);

  const statusSummary = computed(() => {
    const statusPath = moduleConfig.value?.statusKey || "status";
    const summary = {};

    for (const row of filteredRecords.value) {
      const rawStatus = String(getValueByPath(row, statusPath, "unknown")).toLowerCase() || "unknown";
      summary[rawStatus] = (summary[rawStatus] || 0) + 1;
    }

    return Object.entries(summary)
      .map(([status, total]) => ({
        status,
        total,
        ratio: totalFilteredRows.value ? Math.round((total / totalFilteredRows.value) * 100) : 0,
      }))
      .sort((left, right) => right.total - left.total);
  });

  const combinedLogs = computed(() => {
    const localLogs = actionLogs.value.map((entry) => ({
      id: entry.id,
      source: "Nội bộ",
      action: localizeAdminText(String(entry.action || "").replaceAll("_", " ")),
      message: entry.message,
      createdAt: entry.createdAt,
    }));

    const externalLogs = remoteLogs.value.map((entry, index) => {
      const action = getValueByPath(entry, "action|type|level|event", "remote");
      const message = getValueByPath(entry, "message|description|content|title", JSON.stringify(entry));
      const createdAt = getValueByPath(entry, "created_at|createdAt|timestamp|date", "");

      return {
        id: `remote-${index}-${createdAt}`,
        source: "API",
        action: localizeAdminText(String(action || "").replaceAll("_", " ")),
        message,
        createdAt,
      };
    });

    return [...localLogs, ...externalLogs]
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
      .slice(0, 50);
  });

  const bulkPayoutSelectedCount = computed(() => bulkPayoutSelectedIds.value.length);

  const eligibleBulkPayoutCandidates = computed(() =>
    bulkPayoutCandidates.value.filter((row) => Boolean(row?.eligible_for_payout))
  );

  const ineligibleBulkPayoutCandidates = computed(() =>
    bulkPayoutCandidates.value.filter((row) => !row?.eligible_for_payout)
  );

  const bulkPayoutDisplayRows = computed(() =>
    bulkPayoutListTab.value === "ineligible"
      ? ineligibleBulkPayoutCandidates.value
      : eligibleBulkPayoutCandidates.value
  );

  const bulkPayoutCandidateIds = computed(() =>
    eligibleBulkPayoutCandidates.value.map((row) => String(row?.id ?? ""))
  );

  const bulkPayoutAllSelected = computed(() => {
    if (!bulkPayoutCandidateIds.value.length) {
      return false;
    }

    return bulkPayoutCandidateIds.value.every((id) => bulkPayoutSelectedIds.value.includes(id));
  });

  const bulkPayoutSomeSelected = computed(() => {
    if (!bulkPayoutCandidateIds.value.length) {
      return false;
    }

    const selected = bulkPayoutCandidateIds.value.filter((id) =>
      bulkPayoutSelectedIds.value.includes(id)
    ).length;

    return selected > 0 && selected < bulkPayoutCandidateIds.value.length;
  });

  function notify(message, variant = "success") {
    const normalizedMessage = String(message || "");

    if (variant === "danger") {
      toast.error(normalizedMessage);
      return;
    }

    if (variant === "warning") {
      toast.warning(normalizedMessage);
      return;
    }

    toast.success(normalizedMessage);
  }

  function normalizePerPageValue(value) {
    const normalizedRaw = String(value).toLowerCase();
    const options = Array.isArray(perPageOptions.value) ? perPageOptions.value : [];
    const hasAllOption = options.some((option) => String(option).toLowerCase() === "all");
    const numericOptions = options
      .map((option) => Number(option))
      .filter((option) => Number.isFinite(option) && option > 0)
      .map((option) => Math.round(option));

    if (normalizedRaw === "all" && hasAllOption) {
      return "all";
    }

    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      return numericOptions[0] || 10;
    }

    const normalizedNumeric = Math.round(numeric);

    if (!numericOptions.length) {
      return normalizedNumeric;
    }

    if (numericOptions.includes(normalizedNumeric)) {
      return normalizedNumeric;
    }

    const minOption = Math.min(...numericOptions);
    const maxOption = Math.max(...numericOptions);

    if (normalizedNumeric < minOption) {
      return minOption;
    }

    if (normalizedNumeric > maxOption) {
      return maxOption;
    }

    return normalizedNumeric;
  }

  function normalizeFetchSizeValue(value) {
    const maxValue = maxFetchSize.value;
    const fallbackValue = Math.min(100, maxValue);
    const numeric = Number(value);

    if (!Number.isFinite(numeric) || numeric <= 0) {
      return fallbackValue;
    }

    return Math.min(maxValue, Math.max(10, Math.round(numeric)));
  }

  function createDefaultTableSettings() {
    const module = moduleConfig.value;
    const columns = module?.columns || [];

    return {
      pageTitle: localizeAdminText(module?.title || "Data Module"),
      metaDescription: module?.description || "",
      defaultPerPage: 10,
      fetchSize: Math.min(100, maxFetchSize.value),
      apiPathOverride: "",
      visibleColumns: columns.map((column) => column.key),
    };
  }

  function loadTableSettings() {
    const defaults = createDefaultTableSettings();
    const moduleColumns = moduleConfig.value?.columns || [];
    const validColumnKeys = new Set(moduleColumns.map((column) => column.key));
    const currentModuleKey = moduleConfig.value?.key || "";

    try {
      const storedValue = localStorage.getItem(tableSettingsKey.value);
      const parsedValue = storedValue ? JSON.parse(storedValue) : {};

      tableSettings.value = {
        ...defaults,
        ...parsedValue,
      };

      if (!Array.isArray(tableSettings.value.visibleColumns) || !tableSettings.value.visibleColumns.length) {
        tableSettings.value.visibleColumns = defaults.visibleColumns;
      } else {
        const originalColumns = [...tableSettings.value.visibleColumns];
        let normalizedColumns = originalColumns.filter((key) => validColumnKeys.has(key));

        if (currentModuleKey === "products") {
          const legacyPriceKey = "price|final_price|sale_price";
          const legacyStockKey = "stock|quantity|inventory.quantity";
          const nextProductColumns = [];

          for (const key of normalizedColumns) {
            if (key !== legacyPriceKey && key !== legacyStockKey) {
              nextProductColumns.push(key);
            }
          }

          if (originalColumns.includes(legacyPriceKey)) {
            nextProductColumns.push("price.original|original_price|price");
            nextProductColumns.push("price.sale|sale_price");
            nextProductColumns.push("price.final|final_price|sale_price|price");
          }

          if (originalColumns.includes(legacyStockKey)) {
            nextProductColumns.push("stock.quantity|quantity|inventory.quantity|stock");
            nextProductColumns.push("stock.in_stock|in_stock");
          }

          normalizedColumns = nextProductColumns.filter((key) => validColumnKeys.has(key));
        }

        tableSettings.value.visibleColumns = Array.from(new Set(normalizedColumns));

        if (!tableSettings.value.visibleColumns.length) {
          tableSettings.value.visibleColumns = defaults.visibleColumns;
        }
      }
    } catch {
      tableSettings.value = defaults;
    }

    tableSettings.value.fetchSize = normalizeFetchSizeValue(tableSettings.value.fetchSize);
    perPage.value = normalizePerPageValue(tableSettings.value.defaultPerPage);
  }

  function saveTableSettings() {
    tableSettings.value.defaultPerPage = normalizePerPageValue(tableSettings.value.defaultPerPage);
    tableSettings.value.fetchSize = normalizeFetchSizeValue(tableSettings.value.fetchSize);

    localStorage.setItem(tableSettingsKey.value, JSON.stringify(tableSettings.value));
    perPage.value = tableSettings.value.defaultPerPage;
    page.value = 1;
    applyMetaDescription();
    pushActionLog("settings", "Đã cập nhật cấu hình bảng", "success");
    infoMessage.value = "Đã lưu cài đặt bảng.";
    notify("Đã lưu cài đặt bảng.", "success");
    fetchRecords();
  }

  function resetTableSettings() {
    tableSettings.value = createDefaultTableSettings();
    saveTableSettings();
  }

  function loadActionLogs() {
    try {
      const storedLogs = localStorage.getItem(tableLogsKey.value);
      actionLogs.value = storedLogs ? JSON.parse(storedLogs) : [];
    } catch {
      actionLogs.value = [];
    }
  }

  function pushActionLog(action, message, variant = "info") {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      action,
      message,
      variant,
      createdAt: new Date().toISOString(),
    };

    actionLogs.value = [entry, ...actionLogs.value].slice(0, 80);
    localStorage.setItem(tableLogsKey.value, JSON.stringify(actionLogs.value));
  }

  function applyMetaDescription() {
    const metaContent = tableSettings.value.metaDescription || moduleConfig.value?.description || "";

    if (!metaContent) {
      return;
    }

    let descriptionTag = document.querySelector("meta[name='description']");

    if (!descriptionTag) {
      descriptionTag = document.createElement("meta");
      descriptionTag.setAttribute("name", "description");
      document.head.appendChild(descriptionTag);
    }

    descriptionTag.setAttribute("content", metaContent);
  }

  function buildApiFilters() {
    if (!attributeField.value || !attributeValue.value.trim()) {
      return {};
    }

    const primaryField = attributeField.value.split("|")[0] || "";
    const apiFilterKey = primaryField.split(".").pop() || primaryField;

    if (!apiFilterKey) {
      return {};
    }

    return {
      [apiFilterKey]: attributeValue.value.trim(),
    };
  }

  function triggerDebouncedFetch() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      fetchRecords({ silent: true });
    }, 350);
  }

  async function fetchRecords({ silent = false } = {}) {
    if (!effectiveModuleConfig.value) {
      return;
    }

    if (!silent) {
      loading.value = true;
    }

    apiError.value = "";

    try {
      const limit = normalizeFetchSizeValue(tableSettings.value.fetchSize);

      const result = await fetchModuleList(effectiveModuleConfig.value, {
        page: 1,
        limit,
        search: searchQuery.value.trim(),
        status: statusFilter.value,
        filters: buildApiFilters(),
        sort: {
          key: sortKey.value,
          direction: sortDirection.value,
        },
      });

      records.value = Array.isArray(result.records) ? result.records : [];
      serverTotal.value = Number(result.total) || records.value.length;
      lastFetchedAt.value = new Date().toISOString();

      if (!silent) {
        pushActionLog(
          "fetch",
          `Tải dữ liệu thành công: ${records.value.length}/${serverTotal.value} bản ghi từ ${effectiveApiPath.value}`,
          "success"
        );
      }
    } catch (error) {
      records.value = [];
      serverTotal.value = 0;
      apiError.value = getErrorMessage(error);

      if (!silent) {
        pushActionLog("fetch_failed", apiError.value, "danger");
        notify(apiError.value, "danger");
      }
    } finally {
      loading.value = false;
    }
  }

  async function fetchRemoteDataLogs() {
    remoteLogsLoading.value = true;

    try {
      if (!effectiveModuleConfig.value?.logsApiPath) {
        remoteLogs.value = [];
        return;
      }

      remoteLogs.value = await fetchModuleLogs(effectiveModuleConfig.value, 25);
    } catch (error) {
      pushActionLog("logs", getErrorMessage(error, "Không tải được nhật ký từ API"), "warning");
      remoteLogs.value = [];
      notify(getErrorMessage(error, "Không tải được nhật ký từ API"), "warning");
    } finally {
      remoteLogsLoading.value = false;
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

  function resolveCellValue(record, column) {
    const rawValue = getValueByPath(record, column.key, "-");

    if (column?.key === "payment_method" && String(rawValue).toLowerCase() === "bank_transfer") {
      return "Chuyển khoản";
    }

    return formatCellValue(rawValue, column.type);
  }

  function formatAccountStatus(value) {
    const normalized = String(value || "").toLowerCase();
    if (normalized === "active") {
      return "Đang hoạt động";
    }
    if (normalized === "inactive") {
      return "Ngưng hoạt động";
    }
    return value || "-";
  }

  function formatAffiliateStatus(value) {
    const normalized = String(value || "").toLowerCase();
    if (normalized === "active") {
      return "Đang hoạt động";
    }
    if (normalized === "pending") {
      return "Chờ duyệt";
    }
    if (normalized === "inactive") {
      return "Không hoạt động";
    }
    if (normalized === "rejected") {
      return "Từ chối";
    }
    return value || "-";
  }

  function formatAffiliateRole(value) {
    const normalized = String(value || "").toLowerCase();
    if (normalized === "affiliate") {
      return "Cộng tác viên";
    }
    if (normalized === "admin") {
      return "Quản trị";
    }
    if (normalized === "customer") {
      return "Khách hàng";
    }
    return value || "-";
  }

  function normalizeBackendAssetPath(pathValue = "") {
    const normalized = String(pathValue || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");

    if (!normalized) {
      return "";
    }

    if (normalized.startsWith("public/storage/")) {
      return normalized.replace(/^public\/storage\//, "storage/");
    }

    if (normalized.startsWith("senci-media/")) {
      return `storage/${normalized}`;
    }

    return normalized;
  }

  function toBackendAssetUrl(pathValue = "") {
    const normalizedPath = normalizeBackendAssetPath(pathValue);

    if (!normalizedPath) {
      return "";
    }

    return `${backendOrigin.value}/${normalizedPath}`;
  }

  function normalizeImageUrl(value) {
    if (value === undefined || value === null) {
      return "";
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const normalizedItem = normalizeImageUrl(item);
        if (normalizedItem) {
          return normalizedItem;
        }
      }

      return "";
    }

    if (typeof value === "object") {
      const candidateKeys = ["url", "src", "image", "thumbnail", "featured_image", "main", "path"];

      for (const candidateKey of candidateKeys) {
        if (value[candidateKey] !== undefined && value[candidateKey] !== null && value[candidateKey] !== "") {
          const normalizedItem = normalizeImageUrl(value[candidateKey]);
          if (normalizedItem) {
            return normalizedItem;
          }
        }
      }

      return "";
    }

    const stringValue = String(value).trim();

    if (!stringValue || stringValue === "-") {
      return "";
    }

    if (stringValue.includes(",")) {
      const firstItem = stringValue
        .split(",")
        .map((item) => item.trim())
        .find(Boolean);

      if (firstItem) {
        return normalizeImageUrl(firstItem);
      }
    }

    if (
      (stringValue.startsWith("{") && stringValue.endsWith("}")) ||
      (stringValue.startsWith("[") && stringValue.endsWith("]"))
    ) {
      try {
        return normalizeImageUrl(JSON.parse(stringValue));
      } catch {
        return "";
      }
    }

    if (/^https?:\/\//i.test(stringValue)) {
      try {
        const parsedUrl = new URL(stringValue);
        const currentBackendHost = backendOrigin.value ? new URL(backendOrigin.value).host : "";

        if (currentBackendHost && parsedUrl.host === currentBackendHost) {
          return toBackendAssetUrl(parsedUrl.pathname || "");
        }
      } catch {
        return stringValue;
      }

      return stringValue;
    }

    if (stringValue.startsWith("//")) {
      return `${window.location.protocol}${stringValue}`;
    }

    if (stringValue.startsWith("/")) {
      return toBackendAssetUrl(stringValue);
    }

    return toBackendAssetUrl(stringValue);
  }

  function resolveImageUrl(record, column) {
    const rawValue = getValueByPath(record, column.key, "");
    return normalizeImageUrl(rawValue);
  }

  function resolveImageDisplayUrl(record, column) {
    return resolveImageUrl(record, column) || IMAGE_FALLBACK_PLACEHOLDER;
  }

  function handleImageLoadError(event) {
    const target = event?.target;

    if (!target || typeof target !== "object") {
      return;
    }

    if (target.dataset?.fallbackApplied === "1") {
      return;
    }

    target.dataset.fallbackApplied = "1";
    target.src = IMAGE_FALLBACK_PLACEHOLDER;
  }

  function resolveRowId(row, index) {
    return resolveRecordId(row, effectiveModuleConfig.value, index);
  }

  function isSelectedRow(row, index) {
    return selectedIds.value.includes(resolveRowId(row, index));
  }

  function toggleRowSelection(row, index, checked) {
    const rowId = resolveRowId(row, index);

    if (checked) {
      if (!selectedIds.value.includes(rowId)) {
        selectedIds.value = [...selectedIds.value, rowId];
      }
    } else {
      selectedIds.value = selectedIds.value.filter((id) => id !== rowId);
    }
  }

  function toggleCurrentPageSelection(checked) {
    if (checked) {
      const merged = new Set([...selectedIds.value, ...pageRecordIds.value]);
      selectedIds.value = Array.from(merged);
    } else {
      selectedIds.value = selectedIds.value.filter((id) => !pageRecordIds.value.includes(id));
    }
  }

  function clearSelection() {
    selectedIds.value = [];
  }

  function onSort(columnKey) {
    if (sortKey.value === columnKey) {
      sortDirection.value = sortDirection.value === "asc" ? "desc" : "asc";
    } else {
      sortKey.value = columnKey;
      sortDirection.value = "asc";
    }
  }

  function sortIndicator(columnKey) {
    if (sortKey.value !== columnKey) {
      return "ri-expand-up-down-line";
    }

    return sortDirection.value === "asc" ? "ri-sort-asc" : "ri-sort-desc";
  }

  function openCreate() {
    if (!moduleConfig.value) {
      return;
    }

    router.push(`${moduleConfig.value.basePath}/add`);
  }

  function openEdit(row, index) {
    if (!moduleConfig.value) {
      return;
    }

    const rowId = resolveRowId(row, index);
    router.push(`${moduleConfig.value.basePath}/edit/${encodeURIComponent(rowId)}`);
  }

  function openDetail(row, index) {
    if (!moduleConfig.value || moduleConfig.value.canView === false) {
      return;
    }

    const rowId = resolveRowId(row, index);
    router.push(`${moduleConfig.value.basePath}/view/${encodeURIComponent(rowId)}`);
  }

  async function removeSingle(row, index) {
    if (!effectiveModuleConfig.value?.canDelete) {
      return;
    }

    const rowId = resolveRowId(row, index);

    const result = await Swal.fire({
      title: "Xác nhận xóa",
      text: `Bạn có chắc muốn xóa bản ghi ${rowId}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Xóa",
      cancelButtonText: "Hủy",
      reverseButtons: true,
    });

    if (!result.isConfirmed) {
      return;
    }

    try {
      await deleteModuleRecord(effectiveModuleConfig.value, rowId);
      pushActionLog("delete", `Đã xóa bản ghi ${rowId}`, "success");
      notify(`Đã xóa bản ghi ${rowId}.`, "success");
      await fetchRecords();
    } catch (error) {
      pushActionLog("delete_failed", getErrorMessage(error), "danger");
      apiError.value = getErrorMessage(error);
      notify(apiError.value, "danger");
    }
  }

  async function handleBulkDelete() {
    if (!effectiveModuleConfig.value?.canBulkDelete || !selectedIds.value.length) {
      return;
    }

    const result = await Swal.fire({
      title: "Xác nhận xóa hàng loạt",
      text: `Bạn có chắc muốn xóa ${selectedIds.value.length} bản ghi đã chọn?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Xóa tất cả",
      cancelButtonText: "Hủy",
      reverseButtons: true,
    });

    if (!result.isConfirmed) {
      return;
    }

    loading.value = true;

    const results = await Promise.allSettled(
      selectedIds.value.map((recordId) => deleteModuleRecord(effectiveModuleConfig.value, recordId))
    );

    const successCount = results.filter((result) => result.status === "fulfilled").length;
    const failedCount = results.length - successCount;

    pushActionLog(
      "bulk_delete",
      `Xóa hàng loạt hoàn tất: thành công ${successCount}, lỗi ${failedCount}`,
      failedCount ? "warning" : "success"
    );
    notify(
      `Xóa hàng loạt: thành công ${successCount}, lỗi ${failedCount}`,
      failedCount ? "warning" : "success"
    );

    clearSelection();
    loading.value = false;
    await fetchRecords({ silent: failedCount > 0 });
  }

  async function handleBulkStatusUpdate() {
    if (!effectiveModuleConfig.value?.canBulkUpdate || !selectedIds.value.length || !bulkStatus.value) {
      return;
    }

    loading.value = true;

    let targetRecordIds = [...selectedIds.value];
    let skippedCount = 0;

    if (isAffiliatePayoutModule.value) {
      const normalizedBulkStatus = String(bulkStatus.value || "").toLowerCase();
      if (!["approved", "paid"].includes(normalizedBulkStatus)) {
        loading.value = false;
        notify("Module chi trả affiliate chỉ cho phép chuyển sang Đã duyệt hoặc Đã thanh toán.", "warning");
        return;
      }

      const statusPath = moduleConfig.value?.statusKey || "status";
      const selectedIdSet = new Set(selectedIds.value.map((id) => String(id)));
      const updatableRecordIds = [];
      const allowedCurrentStatuses =
        normalizedBulkStatus === "paid" ? new Set(["pending", "approved"]) : new Set(["pending"]);

      for (let rowIndex = 0; rowIndex < records.value.length; rowIndex += 1) {
        const row = records.value[rowIndex];
        const recordId = resolveRecordId(row, effectiveModuleConfig.value, rowIndex);
        if (!selectedIdSet.has(String(recordId))) {
          continue;
        }

        const currentStatus = String(getValueByPath(row, statusPath, "")).trim().toLowerCase();
        if (allowedCurrentStatuses.has(currentStatus)) {
          updatableRecordIds.push(recordId);
        }
      }

      targetRecordIds = updatableRecordIds;
      skippedCount = selectedIds.value.length - targetRecordIds.length;

      if (!targetRecordIds.length) {
        loading.value = false;
        notify(
          normalizedBulkStatus === "paid"
            ? "Không có dòng nào ở trạng thái Chờ thanh toán hoặc Đã duyệt để chuyển sang Đã thanh toán."
            : "Không có dòng nào ở trạng thái Chờ thanh toán (pending) để cập nhật.",
          "warning"
        );
        return;
      }
    }

    const results = await Promise.allSettled(
      targetRecordIds.map((recordId) =>
        updateModuleRecordStatus(effectiveModuleConfig.value, recordId, bulkStatus.value)
      )
    );

    const successCount = results.filter((result) => result.status === "fulfilled").length;
    const failedCount = results.length - successCount;

    pushActionLog(
      "bulk_status",
      `Cập nhật trạng thái '${bulkStatus.value}' cho ${targetRecordIds.length} bản ghi: thành công ${successCount}, lỗi ${failedCount}${skippedCount ? `, bỏ qua ${skippedCount}` : ""}`,
      failedCount ? "warning" : "success"
    );
    notify(
      `Cập nhật trạng thái: thành công ${successCount}, lỗi ${failedCount}`,
      failedCount ? "warning" : "success"
    );

    loading.value = false;
    bulkStatus.value = "";
    clearSelection();
    await fetchRecords({ silent: failedCount > 0 });
  }

  function normalizeBulkBooleanFilter(value) {
    const normalized = String(value ?? "").trim().toLowerCase();

    if (["1", "true", "yes", "on"].includes(normalized)) {
      return true;
    }

    if (["0", "false", "no", "off"].includes(normalized)) {
      return false;
    }

    return undefined;
  }

  function resetBulkPayoutSelection() {
    bulkPayoutSelectedIds.value = [];
  }

  async function openBulkPayoutModal() {
    if (!isAffiliatePayoutModule.value) {
      return;
    }

    bulkPayoutModalVisible.value = true;
    bulkPayoutFilters.value = createDefaultBulkPayoutFilters();
    bulkPayoutHasSearched.value = false;
    bulkPayoutCandidates.value = [];
    bulkPayoutCandidatesTotal.value = 0;
    bulkPayoutListTab.value = "eligible";
    resetBulkPayoutSelection();
    await searchBulkPayoutCandidates();
  }

  async function searchBulkPayoutCandidates() {
    if (!isAffiliatePayoutModule.value) {
      return;
    }

    bulkPayoutLoading.value = true;
    bulkPayoutHasSearched.value = true;

    const filters = bulkPayoutFilters.value;
    const minBalance = filters.min_balance === "" ? undefined : Number(filters.min_balance);
    const maxBalance = filters.max_balance === "" ? undefined : Number(filters.max_balance);
    const onlyEligible = typeof filters.only_eligible === "boolean" ? filters.only_eligible : true;

    const params = {
      search: filters.search?.trim() || undefined,
      affiliate_status: filters.affiliate_status || undefined,
      start_date: filters.start_date || undefined,
      end_date: filters.end_date || undefined,
      min_balance: Number.isFinite(minBalance) ? minBalance : undefined,
      max_balance: Number.isFinite(maxBalance) ? maxBalance : undefined,
      has_bank_account: normalizeBulkBooleanFilter(filters.has_bank_account),
      has_pending_payout: normalizeBulkBooleanFilter(filters.has_pending_payout),
      only_eligible: onlyEligible,
      sort_by: filters.sort_by || "commission_balance",
      sort_order: filters.sort_order || "desc",
      per_page: Math.max(10, Math.min(200, Number(filters.per_page) || 100)),
      limit: Math.max(10, Math.min(200, Number(filters.per_page) || 100)),
      page: 1,
    };

    try {
      const response = await axios.get(buildApiUrl("/senci/affiliate/payouts/batch-candidates"), {
        headers: getRequestHeaders(),
        params,
      });

      const normalized = normalizeListPayload(response.data);
      bulkPayoutCandidates.value = Array.isArray(normalized.records) ? normalized.records : [];
      bulkPayoutCandidatesTotal.value =
        Number(normalized.total) || bulkPayoutCandidates.value.length;
      bulkPayoutListTab.value = "eligible";
      resetBulkPayoutSelection();

      pushActionLog(
        "payout_batch_candidates",
        `Tải ${bulkPayoutCandidates.value.length}/${bulkPayoutCandidatesTotal.value} ứng viên tạo payout`,
        "success"
      );
    } catch (error) {
      bulkPayoutCandidates.value = [];
      bulkPayoutCandidatesTotal.value = 0;
      resetBulkPayoutSelection();
      const message = getErrorMessage(error, "Không tải được danh sách ứng viên chi trả.");
      notify(message, "danger");
      pushActionLog("payout_batch_candidates_failed", message, "danger");
    } finally {
      bulkPayoutLoading.value = false;
    }
  }

  function toggleBulkPayoutRowSelection(row, checked) {
    const rowId = String(row?.id ?? "");
    if (!rowId) {
      return;
    }

    if (checked) {
      if (!bulkPayoutSelectedIds.value.includes(rowId)) {
        bulkPayoutSelectedIds.value = [...bulkPayoutSelectedIds.value, rowId];
      }
      return;
    }

    bulkPayoutSelectedIds.value = bulkPayoutSelectedIds.value.filter((id) => id !== rowId);
  }

  function toggleAllBulkPayoutRows(checked) {
    if (checked) {
      bulkPayoutSelectedIds.value = [...bulkPayoutCandidateIds.value];
      return;
    }

    resetBulkPayoutSelection();
  }

  async function submitBulkPayoutCreation() {
    if (!isAffiliatePayoutModule.value || !bulkPayoutSelectedCount.value) {
      return;
    }

    bulkPayoutCreating.value = true;

    const selectedRows = bulkPayoutCandidates.value.filter((row) =>
      bulkPayoutSelectedIds.value.includes(String(row?.id ?? ""))
    );

    const payload = {
      default_payment_method: bulkPayoutFilters.value.payment_method || "bank_transfer",
      default_note: bulkPayoutFilters.value.note?.trim() || undefined,
      stop_on_error: false,
      items: selectedRows.map((row) => ({
        customer_id: Number(row?.id),
        amount: Number(row?.recommended_payout_amount || row?.commission_balance || 0),
      })),
    };

    try {
      const response = await axios.post(buildApiUrl("/senci/affiliate/payouts/batch"), payload, {
        headers: getRequestHeaders(),
      });

      const responseData = response?.data?.data || response?.data || {};
      const summary = responseData?.summary || {};
      const created = Number(summary.created) || 0;
      const failed = Number(summary.failed) || 0;

      notify(`Tạo payout hàng loạt: thành công ${created}, lỗi ${failed}.`, failed ? "warning" : "success");
      pushActionLog(
        "payout_batch_create",
        `Tạo payout hàng loạt: thành công ${created}, lỗi ${failed}`,
        failed ? "warning" : "success"
      );

      bulkPayoutModalVisible.value = false;
      activeTab.value = 0;
      searchQuery.value = "";
      statusFilter.value = "all";
      attributeField.value = "";
      attributeValue.value = "";
      page.value = 1;
      await fetchRecords();
    } catch (error) {
      const message = getErrorMessage(error, "Không thể tạo payout hàng loạt.");
      notify(message, "danger");
      pushActionLog("payout_batch_create_failed", message, "danger");
    } finally {
      bulkPayoutCreating.value = false;
    }
  }

  watch(
    () => [allCurrentPageSelected.value, someCurrentPageSelected.value],
    () => {
      if (selectAllCheckboxRef.value) {
        selectAllCheckboxRef.value.indeterminate = someCurrentPageSelected.value;
      }
    }
  );

  watch([searchQuery, statusFilter, attributeField, attributeValue], () => {
    page.value = 1;
    triggerDebouncedFetch();
  });

  watch(
    () => perPage.value,
    (value) => {
      perPage.value = normalizePerPageValue(value);
      page.value = 1;
    }
  );

  watch(
    () => [totalFilteredRows.value, totalPages.value],
    () => {
      if (page.value > totalPages.value) {
        page.value = totalPages.value;
      }
    }
  );

  watch(
    () => activeTab.value,
    (tabIndex) => {
      if (tabIndex === 2 && !remoteLogs.value.length && !remoteLogsLoading.value) {
        fetchRemoteDataLogs();
      }
    }
  );

  watch(
    () => props.moduleKey,
    () => {
      const module = moduleConfig.value;
      if (!module) {
        return;
      }

      sortKey.value = "";
      sortDirection.value = "asc";
      searchQuery.value = "";
      statusFilter.value = "all";
      attributeField.value = "";
      attributeValue.value = "";
      selectedIds.value = [];
      bulkStatus.value = "";
      page.value = 1;
      bulkPayoutModalVisible.value = false;
      bulkPayoutHasSearched.value = false;
      bulkPayoutCandidates.value = [];
      bulkPayoutCandidatesTotal.value = 0;
      resetBulkPayoutSelection();

      loadTableSettings();
      loadActionLogs();
      applyMetaDescription();
      fetchRecords();
      fetchRemoteDataLogs();
    },
    { immediate: true }
  );

  onMounted(() => {
    loadActionLogs();
  });
</script>

<template>
  <Layout>
    <PageHeader :title="displayPageTitle" :pageTitle="localizeAdminText(moduleConfig?.pageTitle || 'Admin')" />

    <BAlert v-if="apiError" variant="danger" show dismissible @dismissed="apiError = ''">
      {{ apiError }}
    </BAlert>

    <BAlert v-if="infoMessage" variant="success" show dismissible @dismissed="infoMessage = ''">
      {{ infoMessage }}
    </BAlert>

    <BRow class="mb-3">
      <BCol xl="3" md="6">
        <BCard no-body class="h-100 border-0 shadow-sm">
          <BCardBody>
            <p class="text-muted mb-1">Tổng bản ghi</p>
            <h3 class="mb-0">{{ serverTotal }}</h3>
          </BCardBody>
        </BCard>
      </BCol>
      <BCol xl="3" md="6">
        <BCard no-body class="h-100 border-0 shadow-sm">
          <BCardBody>
            <p class="text-muted mb-1">Sau lọc</p>
            <h3 class="mb-0">{{ totalFilteredRows }}</h3>
          </BCardBody>
        </BCard>
      </BCol>
      <BCol xl="3" md="6">
        <BCard no-body class="h-100 border-0 shadow-sm">
          <BCardBody>
            <p class="text-muted mb-1">Đang chọn</p>
            <h3 class="mb-0">{{ selectedCount }}</h3>
          </BCardBody>
        </BCard>
      </BCol>
      <BCol xl="3" md="6">
        <BCard no-body class="h-100 border-0 shadow-sm">
          <BCardBody>
            <p class="text-muted mb-1">Lần đồng bộ</p>
            <h6 class="mb-0">{{ lastFetchedAt ? formatCellValue(lastFetchedAt, 'datetime') : '-' }}</h6>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>

    <BCard no-body>
      <BCardHeader class="border-0 d-flex flex-wrap align-items-start gap-3">
        <div class="flex-grow-1">
          <h5 class="card-title mb-1">{{ localizeAdminText(moduleConfig?.title || '') }}</h5>
          <p class="text-muted mb-0">{{ localizeAdminText(moduleConfig?.description || '') }}</p>
        </div>
        <div class="d-flex align-items-center gap-2">
          <BButton variant="light" :disabled="loading" @click="fetchRecords">
            <i class="ri-refresh-line me-1" /> Làm mới
          </BButton>
          <BButton v-if="isAffiliatePayoutModule" variant="primary" @click="openBulkPayoutModal">
            <i class="ri-stack-line me-1" /> Tạo chi trả hàng loạt
          </BButton>
          <BButton v-if="moduleConfig?.canCreate" variant="primary" @click="openCreate">
            <i class="ri-add-line me-1" /> {{ createButtonLabel }}
          </BButton>
        </div>
      </BCardHeader>

      <BCardBody>
        <BTabs v-model="activeTab" nav-class="nav-tabs-custom nav-success mb-3" content-class="pt-1">
          <BTab title="Bảng dữ liệu">
            <BRow class="g-2 align-items-end mb-3">
              <BCol md="4">
                <label class="form-label mb-1">Tìm kiếm thông minh</label>
                <BFormInput v-model="searchQuery" placeholder="Tìm theo bất kỳ từ khóa nào..." autocomplete="off" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Trạng thái</label>
                <BFormSelect v-model="statusFilter">
                  <option v-for="option in statusOptions" :key="option" :value="option">
                    {{ option === 'all' ? 'Tất cả' : localizeStatusText(option) }}
                  </option>
                </BFormSelect>
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Trường lọc</label>
                <BFormSelect v-model="attributeField">
                  <option value="">Không chọn</option>
                  <option v-for="option in attributeFieldOptions" :key="option.value" :value="option.value">
                    {{ option.text }}
                  </option>
                </BFormSelect>
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Giá trị lọc</label>
                <BFormInput v-model="attributeValue" placeholder="Nhập giá trị" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Mỗi trang</label>
                <BFormSelect v-model="perPage">
                  <option v-for="option in perPageOptions" :key="String(option)" :value="option">
                    {{ option === 'all' ? 'Tất cả' : option }}
                  </option>
                </BFormSelect>
              </BCol>
            </BRow>

            <div v-if="selectedCount > 0"
              class="d-flex flex-wrap align-items-center gap-2 p-2 bg-light rounded border mb-3">
              <span class="fw-semibold">Đã chọn {{ selectedCount }} bản ghi</span>
              <BFormSelect v-if="moduleConfig?.canBulkUpdate" v-model="bulkStatus" class="w-auto"
                style="min-width: 180px">
                <option value="">Chọn trạng thái cập nhật</option>
                <option v-for="option in bulkStatusOptions" :key="option" :value="option">
                  {{ localizeStatusText(option) }}
                </option>
              </BFormSelect>
              <BButton v-if="moduleConfig?.canBulkUpdate" variant="warning" size="sm" :disabled="!bulkStatus"
                @click="handleBulkStatusUpdate">
                Cập nhật trạng thái
              </BButton>
              <BButton v-if="moduleConfig?.canBulkDelete" variant="danger" size="sm" @click="handleBulkDelete">
                Xóa đã chọn
              </BButton>
              <BButton variant="light" size="sm" @click="clearSelection">Bỏ chọn</BButton>
            </div>

            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th style="width: 38px">
                      <input ref="selectAllCheckboxRef" class="form-check-input" type="checkbox"
                        :checked="allCurrentPageSelected" @change="toggleCurrentPageSelection($event.target.checked)">
                    </th>
                    <th v-for="column in visibleColumns" :key="column.key">
                      <button class="btn btn-link btn-sm text-decoration-none p-0 fw-semibold"
                        :disabled="!column.sortable" @click="column.sortable ? onSort(column.key) : null">
                        {{ column.label }}
                        <i v-if="column.sortable" :class="`${sortIndicator(column.key)} ms-1`" />
                      </button>
                    </th>
                    <th class="text-end" style="min-width: 170px">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="loading">
                    <td :colspan="visibleColumns.length + 2" class="text-center py-4">
                      <BSpinner small class="me-2" /> Đang tải dữ liệu...
                    </td>
                  </tr>
                  <tr v-else-if="!pagedRecords.length">
                    <td :colspan="visibleColumns.length + 2" class="text-center text-muted py-4">
                      {{
                        searchQuery || statusFilter !== 'all' || (attributeField && attributeValue.trim())
                          ? 'Không tìm thấy dữ liệu phù hợp với bộ lọc hiện tại.'
                          : 'Hiện tại chưa có dữ liệu để hiển thị.'
                      }}
                    </td>
                  </tr>
                  <tr v-for="(row, index) in pagedRecords" :key="resolveRowId(row, index)">
                    <td>
                      <input class="form-check-input" type="checkbox" :checked="isSelectedRow(row, index)"
                        @change="toggleRowSelection(row, index, $event.target.checked)">
                    </td>
                    <td v-for="column in visibleColumns" :key="column.key">
                      <template v-if="column.type === 'status'">
                        <BBadge :variant="statusVariant(getValueByPath(row, column.key, '-'))">
                          {{ localizeStatusText(getValueByPath(row, column.key, '-')) }}
                        </BBadge>
                      </template>
                      <template v-else-if="column.type === 'image'">
                        <img :src="resolveImageDisplayUrl(row, column)"
                          :alt="`product-image-${resolveRowId(row, index)}`"
                          style="width: 42px; height: 42px; object-fit: cover; border-radius: 8px; border: 1px solid #e9ebec;"
                          loading="lazy" @error="handleImageLoadError">
                      </template>
                      <template v-else>
                        {{ resolveCellValue(row, column) }}
                      </template>
                    </td>
                    <td class="text-end">
                      <div class="d-flex justify-content-end gap-2">
                        <BButton v-if="moduleConfig?.canView !== false" size="sm" variant="soft-info"
                          @click="openDetail(row, index)">
                          Xem
                        </BButton>
                        <BButton v-if="moduleConfig?.canEdit" size="sm" variant="soft-primary"
                          @click="openEdit(row, index)">
                          Sửa
                        </BButton>
                        <BButton v-if="moduleConfig?.canDelete" size="sm" variant="soft-danger"
                          @click="removeSingle(row, index)">
                          Xóa
                        </BButton>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
              <div class="text-muted">
                Hiển thị {{ showingFrom }} - {{ showingTo }} / {{ totalFilteredRows }} bản ghi
                <span v-if="isPartialDataset" class="text-warning">
                  (API báo tổng {{ serverTotal }}, đang lấy mẫu {{ records.length }})
                </span>
              </div>
              <BPagination v-if="perPage !== 'all'" v-model="page" :total-rows="totalFilteredRows"
                :per-page="Number(perPage) || 10" size="sm" class="mb-0" />
            </div>
          </BTab>

          <BTab title="Báo cáo và thống kê">
            <BRow class="g-3 mb-3">
              <BCol md="4">
                <BCard no-body class="h-100 border-0 bg-light-subtle">
                  <BCardBody>
                    <p class="text-muted mb-1">Tổng trạng thái khác nhau</p>
                    <h3 class="mb-0">{{ statusSummary.length }}</h3>
                  </BCardBody>
                </BCard>
              </BCol>
              <BCol md="4">
                <BCard no-body class="h-100 border-0 bg-light-subtle">
                  <BCardBody>
                    <p class="text-muted mb-1">Bản ghi sau lọc</p>
                    <h3 class="mb-0">{{ totalFilteredRows }}</h3>
                  </BCardBody>
                </BCard>
              </BCol>
              <BCol md="4">
                <BCard no-body class="h-100 border-0 bg-light-subtle">
                  <BCardBody>
                    <p class="text-muted mb-1">Bản ghi đã chọn</p>
                    <h3 class="mb-0">{{ selectedCount }}</h3>
                  </BCardBody>
                </BCard>
              </BCol>
            </BRow>

            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Trạng thái</th>
                    <th class="text-end">Số lượng</th>
                    <th class="text-end">Tỷ lệ</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in statusSummary" :key="item.status">
                    <td>
                      <BBadge :variant="statusVariant(item.status)">{{ localizeStatusText(item.status) }}</BBadge>
                    </td>
                    <td class="text-end">{{ item.total }}</td>
                    <td class="text-end">{{ item.ratio }}%</td>
                  </tr>
                  <tr v-if="!statusSummary.length">
                    <td colspan="3" class="text-center text-muted py-3">Chưa đủ dữ liệu để phân tích.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BTab>

          <BTab title="Nhật ký">
            <div class="d-flex justify-content-end mb-2">
              <BButton size="sm" variant="light" :disabled="remoteLogsLoading" @click="fetchRemoteDataLogs">
                <i class="ri-refresh-line me-1" /> Tải nhật ký API
              </BButton>
            </div>

            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Thời gian</th>
                    <th>Nguồn</th>
                    <th>Hành động</th>
                    <th>Nội dung</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="log in combinedLogs" :key="log.id">
                    <td>{{ formatCellValue(log.createdAt, 'datetime') }}</td>
                    <td>
                      <BBadge :variant="log.source === 'API' ? 'primary' : 'secondary'">{{ log.source }}</BBadge>
                    </td>
                    <td>{{ log.action }}</td>
                    <td class="text-break">{{ log.message }}</td>
                  </tr>
                  <tr v-if="!combinedLogs.length && !remoteLogsLoading">
                    <td colspan="4" class="text-center text-muted py-3">Chưa có log.</td>
                  </tr>
                  <tr v-if="remoteLogsLoading">
                    <td colspan="4" class="text-center py-3">
                      <BSpinner small class="me-1" /> Đang tải nhật ký...
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BTab>

          <BTab title="Cài đặt bảng">
            <BRow class="g-3">
              <BCol md="6">
                <label class="form-label">Tiêu đề trang</label>
                <BFormInput v-model="tableSettings.pageTitle" placeholder="Ví dụ: Quản lý đơn hàng" />
              </BCol>
              <BCol md="6">
                <label class="form-label">Mô tả meta</label>
                <BFormInput v-model="tableSettings.metaDescription" placeholder="Mô tả trang cho quản trị..." />
              </BCol>

              <BCol md="4">
                <label class="form-label">Phân trang mặc định</label>
                <BFormSelect v-model="tableSettings.defaultPerPage">
                  <option v-for="option in perPageOptions" :key="`default-${String(option)}`" :value="option">
                    {{ option === 'all' ? 'Tất cả' : option }}
                  </option>
                </BFormSelect>
              </BCol>
              <BCol md="4">
                <label class="form-label">Số bản ghi lấy từ API</label>
                <BFormInput v-model.number="tableSettings.fetchSize" type="number" min="10" :max="maxFetchSize"
                  step="10" />
              </BCol>
              <BCol md="4">
                <label class="form-label">Ghi đè đường dẫn API</label>
                <BFormInput v-model="tableSettings.apiPathOverride" placeholder="/senci/orders" />
              </BCol>

              <BCol cols="12">
                <label class="form-label">Hiển thị cột</label>
                <div class="d-flex flex-wrap gap-3">
                  <BFormCheckbox v-for="column in moduleConfig?.columns || []" :key="`column-${column.key}`"
                    v-model="tableSettings.visibleColumns" :value="column.key">
                    {{ localizeAdminText(column.label) }}
                  </BFormCheckbox>
                </div>
              </BCol>
            </BRow>

            <div class="d-flex gap-2 mt-4">
              <BButton variant="primary" @click="saveTableSettings">Lưu cài đặt</BButton>
              <BButton variant="light" @click="resetTableSettings">Khôi phục mặc định</BButton>
            </div>
          </BTab>
        </BTabs>
      </BCardBody>

      <BCardFooter class="bg-light-subtle d-flex flex-wrap align-items-center justify-content-between gap-2">
        <span class="text-muted">Mỗi trang mặc định: <strong>{{ tableSettings.defaultPerPage }}</strong></span>
      </BCardFooter>
    </BCard>

    <AdminDataBulkPayoutModal
      v-model="bulkPayoutModalVisible"
      v-model:bulk-payout-list-tab="bulkPayoutListTab"
      :bulk-payout-filters="bulkPayoutFilters"
      :bulk-payout-loading="bulkPayoutLoading"
      :bulk-payout-creating="bulkPayoutCreating"
      :bulk-payout-has-searched="bulkPayoutHasSearched"
      :bulk-payout-candidates="bulkPayoutCandidates"
      :bulk-payout-candidates-total="bulkPayoutCandidatesTotal"
      :eligible-bulk-payout-candidates="eligibleBulkPayoutCandidates"
      :ineligible-bulk-payout-candidates="ineligibleBulkPayoutCandidates"
      :bulk-payout-display-rows="bulkPayoutDisplayRows"
      :bulk-payout-selected-ids="bulkPayoutSelectedIds"
      :bulk-payout-selected-count="bulkPayoutSelectedCount"
      :bulk-payout-all-selected="bulkPayoutAllSelected"
      :bulk-payout-some-selected="bulkPayoutSomeSelected"
      :search-bulk-payout-candidates="searchBulkPayoutCandidates"
      :reset-bulk-payout-selection="resetBulkPayoutSelection"
      :toggle-all-bulk-payout-rows="toggleAllBulkPayoutRows"
      :toggle-bulk-payout-row-selection="toggleBulkPayoutRowSelection"
      :submit-bulk-payout-creation="submitBulkPayoutCreation"
      :format-account-status="formatAccountStatus"
      :format-affiliate-role="formatAffiliateRole"
      :format-affiliate-status="formatAffiliateStatus"
      :format-cell-value="formatCellValue"
    />
  </Layout>
</template>

<style scoped>
:deep(.bulk-payout-modal .modal-dialog) {
  max-width: min(96vw, 1680px);
}

:deep(.bulk-payout-modal .bulk-payout-table) {
  min-width: 1900px;
}
</style>
