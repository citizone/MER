<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { MainLayout as Layout } from "@senci/ui-admin-main";
import { PageHeader } from "@senci/ui-admin-main";
import StatCard from "@/components/dashboard/StatCard.vue";
import { getAdminDataModules } from "@/constants/admin-data.modules.js";
import {
  fetchAffiliateDashboard,
  fetchAdminHubOverview,
  fetchAdminHubRecentActivity,
  fetchModuleList,
  fetchModuleLogs,
  formatCellValue,
  formatCurrencyValue,
  formatNumberValue,
  getErrorMessage,
  getValueByPath,
} from "@/composables/useAdminDataApi.js";

const router = useRouter();
const title = "Dashboard Admin";
const modules = getAdminDataModules();

const loading = ref(false);
const dashboardError = ref("");
const moduleStats = ref([]);
const recentLogs = ref([]);
const moduleStatsLoading = ref(false);
const overviewStats = ref({});
const overviewReports = ref({});
const affiliateDashboardLoading = ref(false);
const affiliateDashboardError = ref("");
const affiliateDashboard = ref({
  overall: {},
  direct: {},
  indirect: {},
  filters: {},
});
const affiliateFilterOptions = ref({
  customers: [],
  products: [],
});
const affiliateFilters = reactive({
  fromDate: "",
  toDate: "",
  search: "",
  orderId: "",
  customerId: "",
  productId: "",
  paymentStatus: "",
});

const DASHBOARD_CACHE_TTL_MS = 30 * 1000;
const DASHBOARD_PRIMARY_TIMEOUT_MS = 8 * 1000;
const DASHBOARD_MODULE_TIMEOUT_MS = 6 * 1000;
const MODULE_STATS_SAMPLE_LIMIT = 8;
const MODULE_STATS_CONCURRENCY = 6;
const dashboardCache = ref(null);
const dashboardRequestId = ref(0);
const recentSourceLabels = {
  order: "Orders",
  payment: "Payments",
  customer: "Customers",
  product: "Products",
  category: "Categories",
  product_category: "Product Categories",
  affiliate: "Affiliate",
};

function withTimeout(promise, timeoutMs, timeoutMessage) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutMessage || "Dashboard request timed out."));
    }, Math.max(500, Number(timeoutMs) || 0));

    promise
      .then(resolve)
      .catch(reject)
      .finally(() => clearTimeout(timer));
  });
}

function isPositiveStatus(statusValue) {
  const normalized = String(statusValue || "").toLowerCase();
  return ["active", "published", "paid", "completed", "approved", "resolved", "success"].includes(normalized);
}

function isNegativeStatus(statusValue) {
  const normalized = String(statusValue || "").toLowerCase();
  return ["failed", "cancelled", "canceled", "blocked", "rejected", "inactive", "closed", "error"].includes(
    normalized
  );
}

const totalRecords = computed(() => {
  return moduleStats.value.reduce((total, item) => total + (item.total || 0), 0);
});

const totalHealthy = computed(() => {
  return moduleStats.value.reduce((total, item) => total + (item.healthy || 0), 0);
});

const totalWarnings = computed(() => {
  return moduleStats.value.reduce((total, item) => total + (item.warning || 0), 0);
});

const topStats = computed(() => {
  const stats = overviewStats.value || {};
  const hasOverview = Object.keys(stats).length > 0;

  if (hasOverview) {
    return [
      {
        title: "Tổng modules",
        value: modules.length,
        icon: "ri-layout-grid-line",
        badge: String(modules.length),
      },
      {
        title: "Tổng đơn hàng",
        value: formatNumberValue(stats.orders_total || 0),
        icon: "ri-shopping-bag-3-line",
        badge: String(stats.orders_total || 0),
      },
      {
        title: "Tổng khách hàng",
        value: formatNumberValue(stats.customers_total || 0),
        icon: "ri-user-3-line",
        badge: String(stats.customers_total || 0),
      },
      {
        title: "Doanh thu hoàn tất",
        value: formatCurrencyValue(Number(stats.revenue_completed || 0)),
        icon: "ri-money-dollar-circle-line",
        badge: "",
      },
    ];
  }

  return [
    {
      title: "Tổng modules",
      value: modules.length,
      icon: "ri-layout-grid-line",
      badge: String(modules.length),
    },
    {
      title: "Tổng bản ghi",
      value: totalRecords.value,
      icon: "ri-database-2-line",
      badge: String(totalRecords.value),
    },
    {
      title: "Healthy records",
      value: totalHealthy.value,
      icon: "ri-checkbox-circle-line",
      badge: String(totalHealthy.value),
    },
    {
      title: "Warning records",
      value: totalWarnings.value,
      icon: "ri-alert-line",
      badge: String(totalWarnings.value),
    },
  ];
});

function openModule(moduleKey) {
  const moduleItem = modules.find((item) => item.key === moduleKey);

  if (!moduleItem?.basePath) {
    return;
  }

  router.push(moduleItem.basePath);
}

function openDashboard() {
  loadDashboard(true);
}

function resolveSourceLabel(sourceValue) {
  const normalized = String(sourceValue || "").trim().toLowerCase();
  return recentSourceLabels[normalized] || normalized || "Unknown";
}

function normalizeRecentActivityRows(items = []) {
  return (Array.isArray(items) ? items : [])
    .map((logItem, index) => {
      const createdAt = getValueByPath(logItem, "created_at|createdAt|timestamp|date", "");
      const action = getValueByPath(logItem, "action|event|type|level", "event");
      const message = getValueByPath(logItem, "message|description|content|title", "");
      const reference = getValueByPath(logItem, "reference|ref|entity_id|id", "");
      const source = getValueByPath(logItem, "source|module|type", "");
      const moduleTitle = resolveSourceLabel(source);

      const normalizedMessage =
        String(message || "").trim() ||
        `${String(action || "event").replaceAll("_", " ")}${reference ? ` (${reference})` : ""}`;

      return {
        id: String(logItem?.id || `${source || "activity"}-${createdAt || index}`),
        moduleKey: String(source || "activity"),
        moduleTitle,
        action,
        message: normalizedMessage,
        createdAt,
      };
    })
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, 30);
}

async function mapWithConcurrency(items, worker, concurrency = 6) {
  if (!Array.isArray(items) || !items.length) {
    return [];
  }

  const normalizedConcurrency = Math.max(1, Math.min(Number(concurrency) || 1, items.length));
  const queue = items.map((item, index) => ({ item, index }));
  const results = new Array(items.length);

  async function runWorker() {
    while (queue.length) {
      const next = queue.shift();
      if (!next) {
        break;
      }

      results[next.index] = await worker(next.item);
    }
  }

  await Promise.all(Array.from({ length: normalizedConcurrency }, () => runWorker()));

  return results.filter(Boolean);
}

function applyDashboardCache(cached) {
  if (!cached || typeof cached !== "object") {
    return;
  }

  moduleStats.value = Array.isArray(cached.moduleStats) ? cached.moduleStats : [];
  recentLogs.value = Array.isArray(cached.recentLogs) ? cached.recentLogs : [];
  overviewStats.value = cached.overviewStats || {};
  overviewReports.value = cached.overviewReports || {};
  affiliateDashboard.value = cached.affiliateDashboard || {
    overall: {},
    direct: {},
    indirect: {},
    filters: {},
  };
  affiliateFilterOptions.value = affiliateDashboard.value?.filterOptions || {
    customers: [],
    products: [],
  };
}

function saveDashboardCache() {
  dashboardCache.value = {
    ts: Date.now(),
    moduleStats: moduleStats.value,
    recentLogs: recentLogs.value,
    overviewStats: overviewStats.value,
    overviewReports: overviewReports.value,
    affiliateDashboard: affiliateDashboard.value,
  };
}

function normalizeAffiliateSegment(segment, fallbackName) {
  const source = segment && typeof segment === "object" ? segment : {};

  return {
    segment: source.segment || fallbackName,
    totalOrders: Number(source.total_orders || source.summary?.total_orders || 0),
    totalUsers: Number(source.total_users || source.summary?.total_users || 0),
    totalAmount: Number(source.total_amount || source.total_order_amount || source.summary?.total_amount || 0),
    paidOrders: Number(source.paid_orders || source.summary?.paid_orders || 0),
    unpaidOrders: Number(source.unpaid_orders || source.summary?.unpaid_orders || 0),
    paidAmount: Number(source.paid_amount || source.paid_order_amount || source.summary?.paid_amount || 0),
    unpaidAmount: Number(source.unpaid_amount || source.unpaid_order_amount || source.summary?.unpaid_amount || 0),
  };
}

function buildAffiliateFilterOptionLabel(item, type) {
  const id = Number.parseInt(String(item?.id || ""), 10);
  const fallbackId = Number.isFinite(id) && id > 0 ? `#${id}` : "#";
  const baseLabel = String(item?.label || "").trim() || fallbackId;

  if (type === "customer") {
    const email = String(item?.email || "").trim();
    const referralCode = String(item?.referralCode || item?.referral_code || "").trim();
    const trailing = [email, referralCode ? `Ref: ${referralCode}` : ""].filter(Boolean).join(" | ");
    return trailing ? `${baseLabel} (${trailing})` : baseLabel;
  }

  const sku = String(item?.sku || "").trim();
  return sku ? `${baseLabel} (SKU: ${sku})` : baseLabel;
}

const affiliateCustomerOptions = computed(() => {
  const items = Array.isArray(affiliateFilterOptions.value?.customers) ? affiliateFilterOptions.value.customers : [];

  return [
    { value: "", text: "Tất cả khách hàng" },
    ...items.map((item) => ({
      value: String(item.id),
      text: buildAffiliateFilterOptionLabel(item, "customer"),
    })),
  ];
});

const affiliateProductOptions = computed(() => {
  const items = Array.isArray(affiliateFilterOptions.value?.products) ? affiliateFilterOptions.value.products : [];

  return [
    { value: "", text: "Tất cả sản phẩm" },
    ...items.map((item) => ({
      value: String(item.id),
      text: buildAffiliateFilterOptionLabel(item, "product"),
    })),
  ];
});

const affiliateSegmentCards = computed(() => {
  const payload = affiliateDashboard.value || {};

  return [
    {
      key: "overall",
      title: "Tổng",
      data: normalizeAffiliateSegment(payload.overall, "overall"),
    },
    {
      key: "direct",
      title: "Trực tiếp",
      data: normalizeAffiliateSegment(payload.direct, "direct"),
    },
    {
      key: "indirect",
      title: "Gián tiếp",
      data: normalizeAffiliateSegment(payload.indirect, "indirect"),
    },
  ];
});

async function loadAffiliateDashboard(requestId, { silent = false } = {}) {
  if (!silent) {
    affiliateDashboardLoading.value = true;
  }

  affiliateDashboardError.value = "";

  try {
    const payload = await withTimeout(
      fetchAffiliateDashboard({
        fromDate: affiliateFilters.fromDate,
        toDate: affiliateFilters.toDate,
        search: affiliateFilters.search,
        orderId: affiliateFilters.orderId,
        customerId: affiliateFilters.customerId,
        productId: affiliateFilters.productId,
        paymentStatus: affiliateFilters.paymentStatus,
      }),
      DASHBOARD_PRIMARY_TIMEOUT_MS,
      "Không thể tải Affiliate dashboard do quá thời gian chờ."
    );

    if (requestId !== dashboardRequestId.value) {
      return;
    }

    affiliateDashboard.value = payload;
    affiliateFilterOptions.value = payload.filterOptions || { customers: [], products: [] };
    saveDashboardCache();
  } catch (error) {
    if (requestId === dashboardRequestId.value) {
      affiliateDashboardError.value = getErrorMessage(error, "Không thể tải Affiliate dashboard.");
    }
  } finally {
    if (!silent && requestId === dashboardRequestId.value) {
      affiliateDashboardLoading.value = false;
    }
  }
}

function refreshAffiliateDashboard() {
  const requestId = ++dashboardRequestId.value;
  loadAffiliateDashboard(requestId, { silent: false });
}

function resetAffiliateFilters() {
  affiliateFilters.fromDate = "";
  affiliateFilters.toDate = "";
  affiliateFilters.search = "";
  affiliateFilters.orderId = "";
  affiliateFilters.customerId = "";
  affiliateFilters.productId = "";
  affiliateFilters.paymentStatus = "";
  refreshAffiliateDashboard();
}

async function loadOverview(requestId) {
  const overview = await withTimeout(
    fetchAdminHubOverview({ recentLimit: 30 }),
    DASHBOARD_PRIMARY_TIMEOUT_MS,
    "Không thể tải overview do quá thời gian chờ."
  );

  if (requestId !== dashboardRequestId.value) {
    return false;
  }

  overviewStats.value = overview.stats || {};
  overviewReports.value = overview.reports || {};

  const overviewRecent = normalizeRecentActivityRows(
    overview.recentActivity?.items || overview.recentActivity?.data || []
  );

  if (overviewRecent.length) {
    recentLogs.value = overviewRecent;
  }

  return overviewRecent.length > 0;
}

async function loadModuleStats(requestId) {
  moduleStatsLoading.value = true;
  try {
    const stats = await mapWithConcurrency(
      modules,
      async (moduleItem) => {
        try {
          const result = await withTimeout(
            fetchModuleList(moduleItem, {
              page: 1,
              limit: MODULE_STATS_SAMPLE_LIMIT,
            }),
            DASHBOARD_MODULE_TIMEOUT_MS,
            `Module ${moduleItem.key} timeout`
          );

          const statusPath = moduleItem.statusKey || "status";
          const sampleSize = result.records.length;
          const total = Number(result.total) || sampleSize;

          const sampleHealthy = result.records.filter((record) => {
            const statusValue = getValueByPath(record, statusPath, "");
            return isPositiveStatus(statusValue);
          }).length;

          const sampleWarning = result.records.filter((record) => {
            const statusValue = getValueByPath(record, statusPath, "");
            return isNegativeStatus(statusValue);
          }).length;

          const factor = sampleSize > 0 && total > sampleSize ? total / sampleSize : 1;

          const healthy = Math.min(total, Math.round(sampleHealthy * factor));
          const warning = Math.min(total, Math.round(sampleWarning * factor));

          return {
            key: moduleItem.key,
            title: moduleItem.title,
            icon: moduleItem.icon,
            apiPath: moduleItem.apiPath,
            total,
            healthy,
            warning,
            syncedAt: new Date().toISOString(),
            error: "",
          };
        } catch (error) {
          return {
            key: moduleItem.key,
            title: moduleItem.title,
            icon: moduleItem.icon,
            apiPath: moduleItem.apiPath,
            total: 0,
            healthy: 0,
            warning: 0,
            syncedAt: new Date().toISOString(),
            error: getErrorMessage(error),
          };
        }
      },
      MODULE_STATS_CONCURRENCY
    );

    if (requestId !== dashboardRequestId.value) {
      return;
    }

    moduleStats.value = stats;
    saveDashboardCache();
  } finally {
    if (requestId === dashboardRequestId.value) {
      moduleStatsLoading.value = false;
    }
  }
}

async function loadRecentLogsFallback() {
  const logsByModule = await Promise.all(
    modules
      .filter((moduleItem) => moduleItem.logsApiPath)
      .slice(0, 8)
      .map(async (moduleItem) => {
        try {
          const logs = await fetchModuleLogs(moduleItem, 4);
          return logs.map((logItem, index) => ({
            id: `${moduleItem.key}-${index}-${getValueByPath(logItem, "created_at|createdAt|timestamp|date", "")}`,
            moduleKey: moduleItem.key,
            moduleTitle: moduleItem.title,
            action: getValueByPath(logItem, "action|event|type|level", "event"),
            message: getValueByPath(logItem, "message|description|content|title", "-"),
            createdAt: getValueByPath(logItem, "created_at|createdAt|timestamp|date", ""),
          }));
        } catch {
          return [];
        }
      })
  );

  return logsByModule
    .flat()
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, 30);
}

async function loadRecentActivity(requestId, { force = false } = {}) {
  if (!force && recentLogs.value.length > 0) {
    return true;
  }

  try {
    const recent = await withTimeout(
      fetchAdminHubRecentActivity({ limit: 30, type: "all" }),
      DASHBOARD_PRIMARY_TIMEOUT_MS,
      "Không thể tải recent activity do quá thời gian chờ."
    );

    if (requestId !== dashboardRequestId.value) {
      return false;
    }

    const normalized = normalizeRecentActivityRows(recent.records || []);
    if (normalized.length) {
      recentLogs.value = normalized;
      return true;
    }
  } catch {
    // fallback to legacy flow below
  }

  if (requestId !== dashboardRequestId.value) {
    return false;
  }

  recentLogs.value = await loadRecentLogsFallback();
  return recentLogs.value.length > 0;
}

async function loadDashboard(force = false) {
  const requestId = ++dashboardRequestId.value;
  dashboardError.value = "";

  const cache = dashboardCache.value;
  if (!force && cache && Date.now() - Number(cache.ts || 0) < DASHBOARD_CACHE_TTL_MS) {
    applyDashboardCache(cache);
    return;
  }

  loading.value = true;

  try {
    const primaryResults = await Promise.allSettled([
      loadOverview(requestId),
      loadAffiliateDashboard(requestId, { silent: true }),
    ]);

    if (requestId !== dashboardRequestId.value) {
      return;
    }

    const overviewHasRecent = primaryResults[0].status === "fulfilled" ? primaryResults[0].value === true : false;

    if (!overviewHasRecent) {
      await loadRecentActivity(requestId, { force: true });
    }

    if (requestId !== dashboardRequestId.value) {
      return;
    }

    const firstRejected = primaryResults.find((result) => result.status === "rejected");
    if (firstRejected && firstRejected.status === "rejected") {
      dashboardError.value = getErrorMessage(firstRejected.reason, "Không thể tải đầy đủ dashboard tổng hợp.");
    }

    saveDashboardCache();
    void loadModuleStats(requestId).catch((error) => {
      if (requestId === dashboardRequestId.value && !dashboardError.value) {
        dashboardError.value = getErrorMessage(error, "Không thể đồng bộ số liệu modules.");
      }
    });
  } catch (error) {
    if (requestId === dashboardRequestId.value) {
      dashboardError.value = getErrorMessage(error, "Không thể tải dashboard tổng hợp.");
    }
  } finally {
    if (requestId === dashboardRequestId.value) {
      loading.value = false;
    }
  }
}

onMounted(() => {
  loadDashboard(false);
});
</script>

<template>
  <Layout>
    <PageHeader :title="title" pageTitle="Admin Control" />

    <BAlert v-if="dashboardError" show variant="danger" dismissible @dismissed="dashboardError = ''">
      {{ dashboardError }}
    </BAlert>

    <div class="d-flex justify-content-end mb-3">
      <BButton variant="light" :disabled="loading" @click="openDashboard">
        <BSpinner v-if="loading" small class="me-2" />
        Làm mới dashboard
      </BButton>
    </div>

    <BRow class="g-3 mb-4">
      <BCol v-for="card in topStats" :key="card.title" xxl="3" xl="6" md="6">
        <StatCard :title="card.title" :value="card.value" :icon="card.icon" :badge="card.badge" />
      </BCol>
    </BRow>

    <BCard no-body class="mb-3 affiliate-filter-panel">
      <BCardHeader class="border-0 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-2 affiliate-filter-header">
        <h5 class="card-title mb-0">Affiliate Dashboard (Tổng / Trực tiếp / Gián tiếp)</h5>
        <div class="d-flex flex-wrap align-items-center gap-2 affiliate-filter-actions">
          <BButton variant="light" size="sm" :disabled="affiliateDashboardLoading" @click="resetAffiliateFilters">
            Reset filter
          </BButton>
          <BButton variant="primary" size="sm" :disabled="affiliateDashboardLoading" @click="refreshAffiliateDashboard">
            <BSpinner v-if="affiliateDashboardLoading" small class="me-1" />
            Lọc dữ liệu
          </BButton>
        </div>
      </BCardHeader>
      <BCardBody>
        <BAlert v-if="affiliateDashboardError" show variant="danger" class="mb-3" dismissible @dismissed="affiliateDashboardError = ''">
          {{ affiliateDashboardError }}
        </BAlert>

        <BRow class="g-3 align-items-start mb-3">
          <BCol xxl="2" xl="3" lg="4" md="6">
            <label class="form-label mb-1">Từ ngày</label>
            <BFormInput v-model="affiliateFilters.fromDate" type="date" />
          </BCol>
          <BCol xxl="2" xl="3" lg="4" md="6">
            <label class="form-label mb-1">Đến ngày</label>
            <BFormInput v-model="affiliateFilters.toDate" type="date" />
          </BCol>
          <BCol xxl="3" xl="6" lg="8" md="12">
            <label class="form-label mb-1">Search</label>
            <BFormInput
              v-model="affiliateFilters.search"
              placeholder="Tên, email, referral, order code..."
              @keyup.enter="refreshAffiliateDashboard"
            />
          </BCol>
          <BCol xxl="2" xl="3" lg="4" md="6">
            <label class="form-label mb-1">Order</label>
            <BFormInput v-model="affiliateFilters.orderId" placeholder="Order ID / code" @keyup.enter="refreshAffiliateDashboard" />
            <small class="filter-help text-muted">Nhập mã đơn hoặc ID.</small>
          </BCol>
          <BCol xxl="3" xl="6" lg="6" md="12">
            <label class="form-label mb-1">Customer</label>
            <BFormSelect v-model="affiliateFilters.customerId" :options="affiliateCustomerOptions" />
            <small class="filter-help text-muted">Chọn theo tên thay vì nhớ ID.</small>
          </BCol>
          <BCol xxl="3" xl="6" lg="6" md="12">
            <label class="form-label mb-1">Product</label>
            <BFormSelect v-model="affiliateFilters.productId" :options="affiliateProductOptions" />
            <small class="filter-help text-muted">Chọn theo tên sản phẩm.</small>
          </BCol>
          <BCol xxl="2" xl="3" lg="4" md="6">
            <label class="form-label mb-1">Payment</label>
            <BFormSelect v-model="affiliateFilters.paymentStatus">
              <option value="">All</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="refunded">Refunded</option>
            </BFormSelect>
          </BCol>
        </BRow>

        <BRow class="g-3">
          <BCol v-for="segment in affiliateSegmentCards" :key="segment.key" xl="4" md="6">
            <BCard no-body class="h-100 border shadow-sm">
              <BCardHeader class="bg-light-subtle border-0 py-2">
                <h6 class="mb-0">{{ segment.title }}</h6>
              </BCardHeader>
              <BCardBody>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Tổng đơn</span>
                  <strong>{{ formatNumberValue(segment.data.totalOrders) }}</strong>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Tổng users</span>
                  <strong>{{ formatNumberValue(segment.data.totalUsers) }}</strong>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Tổng tiền</span>
                  <strong>{{ formatCurrencyValue(segment.data.totalAmount) }}</strong>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-success">Đã thanh toán (đơn)</span>
                  <span class="fw-semibold text-success">{{ formatNumberValue(segment.data.paidOrders) }}</span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-danger">Chưa thanh toán (đơn)</span>
                  <span class="fw-semibold text-danger">{{ formatNumberValue(segment.data.unpaidOrders) }}</span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-success">Đã thanh toán (tiền)</span>
                  <span class="fw-semibold text-success">{{ formatCurrencyValue(segment.data.paidAmount) }}</span>
                </div>
                <div class="d-flex justify-content-between">
                  <span class="text-danger">Chưa thanh toán (tiền)</span>
                  <span class="fw-semibold text-danger">{{ formatCurrencyValue(segment.data.unpaidAmount) }}</span>
                </div>
              </BCardBody>
            </BCard>
          </BCol>
        </BRow>
      </BCardBody>
    </BCard>

    <BRow class="g-3 mb-3">
      <BCol v-for="moduleItem in moduleStats" :key="moduleItem.key" xl="3" md="6">
        <BCard no-body class="h-100 border-0 shadow-sm">
          <BCardBody>
            <div class="d-flex align-items-center justify-content-between mb-2">
              <h6 class="mb-0">{{ moduleItem.title }}</h6>
              <i :class="`${moduleItem.icon} fs-4 text-primary`" />
            </div>
            <div class="d-flex justify-content-between mb-2">
              <span class="text-muted">Total</span>
              <strong>{{ moduleItem.total }}</strong>
            </div>
            <div class="d-flex justify-content-between mb-2">
              <span class="text-muted">Healthy</span>
              <span class="text-success fw-semibold">{{ moduleItem.healthy }}</span>
            </div>
            <div class="d-flex justify-content-between mb-3">
              <span class="text-muted">Warnings</span>
              <span class="text-danger fw-semibold">{{ moduleItem.warning }}</span>
            </div>
            <BButton variant="soft-primary" size="sm" class="w-100" @click="openModule(moduleItem.key)">
              Mở bảng {{ moduleItem.title }}
            </BButton>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>

    <BRow>
      <BCol xl="8">
        <BCard no-body>
          <BCardHeader class="border-0">
            <h5 class="card-title mb-0">Báo cáo theo module</h5>
            <small class="text-muted">Đã ẩn API path để giao diện tập trung vào chỉ số vận hành.</small>
          </BCardHeader>
          <BCardBody>
            <div v-if="moduleStatsLoading" class="text-muted small mb-2">
              Đang đồng bộ số liệu modules...
            </div>
            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Module</th>
                    <th class="text-end">Total</th>
                    <th class="text-end">Healthy</th>
                    <th class="text-end">Warnings</th>
                    <th>Sync</th>
                    <th class="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="moduleItem in moduleStats" :key="`report-${moduleItem.key}`">
                    <td>
                      <div class="fw-semibold">{{ moduleItem.title }}</div>
                      <small v-if="moduleItem.error" class="text-danger">{{ moduleItem.error }}</small>
                    </td>
                    <td class="text-end">{{ moduleItem.total }}</td>
                    <td class="text-end text-success">{{ moduleItem.healthy }}</td>
                    <td class="text-end text-danger">{{ moduleItem.warning }}</td>
                    <td>{{ formatCellValue(moduleItem.syncedAt, "datetime") }}</td>
                    <td class="text-end">
                      <BButton size="sm" variant="soft-info" @click="openModule(moduleItem.key)">View</BButton>
                    </td>
                  </tr>
                  <tr v-if="!moduleStats.length">
                    <td colspan="6" class="text-center text-muted py-3">Chưa có dữ liệu báo cáo.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BCardBody>
        </BCard>
      </BCol>

      <BCol xl="4">
        <BCard no-body>
          <BCardHeader class="border-0">
            <h5 class="card-title mb-0">Recent Activity</h5>
          </BCardHeader>
          <BCardBody>
            <div class="table-responsive" style="max-height: 520px; overflow: auto;">
              <table class="table table-sm align-middle mb-0">
                <thead class="table-light" style="position: sticky; top: 0; z-index: 1;">
                  <tr>
                    <th>Time</th>
                    <th>Module</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="log in recentLogs" :key="log.id">
                    <td class="text-nowrap">{{ formatCellValue(log.createdAt, "datetime") }}</td>
                    <td>
                      <div class="fw-semibold">{{ log.moduleTitle }}</div>
                      <small class="text-muted">{{ log.action }}</small>
                    </td>
                    <td class="text-break">{{ log.message }}</td>
                  </tr>
                  <tr v-if="!recentLogs.length">
                    <td colspan="3" class="text-center text-muted py-3">Không có logs mới.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>
  </Layout>
</template>

<style scoped>
.affiliate-filter-panel :deep(.form-control),
.affiliate-filter-panel :deep(.form-select) {
  min-height: 42px;
  border-radius: 0.5rem;
}

.affiliate-filter-panel .form-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--bs-secondary-color);
}

.filter-help {
  display: block;
  min-height: 1rem;
  margin-top: 0.35rem;
  line-height: 1.2;
  font-size: 0.73rem;
}

.affiliate-filter-actions {
  width: 100%;
  justify-content: flex-start;
}

@media (min-width: 992px) {
  .affiliate-filter-actions {
    width: auto;
    justify-content: flex-end;
  }
}

@media (max-width: 575.98px) {
  .affiliate-filter-panel :deep(.form-control),
  .affiliate-filter-panel :deep(.form-select) {
    min-height: 40px;
  }
}
</style>
