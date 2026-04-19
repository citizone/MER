import axios from "axios";

const GLOBAL_SETTINGS_STORAGE_KEY = "admin-main-global-settings";
const DEFAULT_API_PREFIX = "/api/v1";

function trimTrailingSlash(value = "") {
  return String(value).replace(/\/+$/, "");
}

function normalizeApiPrefix(prefixValue = "") {
  const rawPrefix = String(prefixValue || "").trim();

  if (!rawPrefix) {
    return DEFAULT_API_PREFIX;
  }

  const normalized = `/${rawPrefix.replace(/^\/+|\/+$/g, "")}`;

  return normalized === "/" ? DEFAULT_API_PREFIX : normalized;
}

function resolveApiPrefix() {
  return normalizeApiPrefix(
    import.meta.env.VITE_API_PREFIX ||
      import.meta.env.VITE_API_PATH ||
      DEFAULT_API_PREFIX
  );
}

function readFrontendApiBaseSetting() {
  if (typeof window === "undefined") {
    return "";
  }

  try {
    const rawSettings = localStorage.getItem(GLOBAL_SETTINGS_STORAGE_KEY);
    const parsedSettings = rawSettings ? JSON.parse(rawSettings) : null;
    const frontendApiBase = parsedSettings?.frontendApiBase;

    return typeof frontendApiBase === "string" ? frontendApiBase : "";
  } catch {
    return "";
  }
}

function ensureApiBase(urlValue) {
  const normalized = trimTrailingSlash(urlValue || "");

  if (!normalized) {
    return "";
  }

  const apiPrefix = resolveApiPrefix();

  if (normalized.toLowerCase().endsWith(apiPrefix.toLowerCase())) {
    return normalized;
  }

  if (/\/api(\/v\d+)?$/i.test(normalized)) {
    return normalized;
  }

  return `${normalized}${apiPrefix}`;
}

function stripApiSuffix(urlValue = "") {
  const normalized = trimTrailingSlash(urlValue || "");

  if (!normalized) {
    return "";
  }

  const apiPrefix = resolveApiPrefix();

  if (normalized.toLowerCase().endsWith(apiPrefix.toLowerCase())) {
    return normalized.slice(0, normalized.length - apiPrefix.length);
  }

  return normalized.replace(/\/api(\/v\d+)?$/i, "");
}

export function resolveApiBaseUrl() {
  const envApi = import.meta.env.VITE_API_URL || import.meta.env.VITE_APP_API_URL;
  const envBackendBase = import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_BASE_URL;
  const envAppUrl = import.meta.env.VITE_APP_URL;
  const adminSettingApiBase = readFrontendApiBaseSetting();
  const browserOrigin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    ensureApiBase(envApi) ||
    ensureApiBase(envBackendBase) ||
    ensureApiBase(adminSettingApiBase) ||
    ensureApiBase(envAppUrl) ||
    ensureApiBase(browserOrigin) ||
    resolveApiPrefix()
  );
}

export function resolveBackendBaseUrl() {
  const envApi = import.meta.env.VITE_API_URL || import.meta.env.VITE_APP_API_URL;
  const envBackendBase = import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_BASE_URL;
  const envAppUrl = import.meta.env.VITE_APP_URL;
  const adminSettingApiBase = readFrontendApiBaseSetting();
  const browserOrigin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    stripApiSuffix(envApi) ||
    stripApiSuffix(envBackendBase) ||
    stripApiSuffix(adminSettingApiBase) ||
    stripApiSuffix(envAppUrl) ||
    stripApiSuffix(browserOrigin) ||
    ""
  );
}

function stripRedundantApiPrefix(pathValue = "") {
  const normalizedPath = `/${String(pathValue || "").replace(/^\/+/, "")}`;
  const apiPrefix = resolveApiPrefix().replace(/\/+$/, "");
  const escapedApiPrefix = apiPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const apiPrefixRegex = new RegExp(`^${escapedApiPrefix}(?=\\/|$)`, "i");

  if (apiPrefix && apiPrefix !== "/" && apiPrefixRegex.test(normalizedPath)) {
    return normalizedPath.replace(apiPrefixRegex, "") || "/";
  }

  if (/^\/api(?=\/|$)/i.test(normalizedPath)) {
    return normalizedPath.replace(/^\/api/i, "") || "/";
  }

  return normalizedPath;
}

function resolveBackendOrigin() {
  const backendBaseUrl = resolveBackendBaseUrl();

  if (!backendBaseUrl) {
    return "";
  }

  try {
    return new URL(backendBaseUrl).origin;
  } catch {
    return "";
  }
}

export function normalizeApiPath(pathValue = "") {
  if (!pathValue) {
    return "";
  }

  if (/^https?:\/\//i.test(pathValue)) {
    try {
      const absoluteUrl = new URL(pathValue);
      const backendOrigin = resolveBackendOrigin();

      if (backendOrigin && absoluteUrl.origin === backendOrigin) {
        const normalizedPath = stripRedundantApiPrefix(absoluteUrl.pathname);
        return `${normalizedPath}${absoluteUrl.search || ""}`;
      }
    } catch {
      return pathValue;
    }

    return pathValue;
  }

  return stripRedundantApiPrefix(pathValue);
}

export function buildApiUrl(pathValue = "") {
  if (/^https?:\/\//i.test(pathValue)) {
    return pathValue;
  }

  const base = resolveApiBaseUrl();
  const path = normalizeApiPath(pathValue);
  return `${base}${path}`;
}

export function buildBackendUrl(pathValue = "") {
  if (/^https?:\/\//i.test(pathValue)) {
    return pathValue;
  }

  const base = resolveBackendBaseUrl();

  if (!pathValue) {
    return base;
  }

  const path = normalizeApiPath(pathValue);
  return `${base}${path}`;
}

function readStorageValue(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return "";
  }
}

function readStoredUser() {
  try {
    return JSON.parse(readStorageValue("user") || "null") || {};
  } catch {
    return {};
  }
}

export function getRequestHeaders(extraHeaders = {}) {
  const user = readStoredUser();
  const jwt = readStorageValue("jwt");

  const token = user?.token || jwt || "";
  const apiKey =
    readStorageValue("x_api_key") ||
    readStorageValue("x-api-key") ||
    import.meta.env.VITE_APP_APIKEY ||
    import.meta.env.VITE_X_API_KEY ||
    import.meta.env.VITE_API_KEY ||
    "";

  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(apiKey ? { "X-API-KEY": apiKey } : {}),
    ...extraHeaders,
  };
}

function coerceNumber(value, fallbackValue = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallbackValue;
}

function normalizeMaxPerPage(value, fallbackValue = 100) {
  const parsed = Math.round(coerceNumber(value, fallbackValue));

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallbackValue;
  }

  return parsed;
}

function normalizeSortKey(sortKey = "") {
  const primaryKey = String(sortKey).split("|")[0]?.trim() || "";
  const normalized = primaryKey.split(".").pop()?.trim() || "";

  if (!normalized) {
    return "";
  }

  if (!/^[A-Za-z0-9_]+$/.test(normalized)) {
    return "";
  }

  return normalized;
}

function parsePathOptions(pathExpression = "") {
  return String(pathExpression)
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readObjectPath(target, pathExpression) {
  if (!pathExpression) {
    return undefined;
  }

  const segments = String(pathExpression)
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .filter(Boolean);

  let current = target;

  for (const segment of segments) {
    if (current === null || current === undefined) {
      return undefined;
    }

    if (typeof current === "string") {
      const trimmed = current.trim();

      if (
        (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
        (trimmed.startsWith("[") && trimmed.endsWith("]"))
      ) {
        try {
          current = JSON.parse(trimmed);
        } catch {
          // Keep original string when JSON parse fails.
        }
      }
    }

    if (Array.isArray(current) && /^\d+$/.test(segment)) {
      current = current[Number(segment)];
      continue;
    }

    current = current[segment];
  }

  return current;
}

function normalizeObjectDisplayValue(value) {
  if (!value || typeof value !== "object") {
    return value;
  }

  const candidateKeys = ["name", "title", "label", "slug", "code", "id"];

  for (const key of candidateKeys) {
    if (value[key] !== undefined && value[key] !== null && value[key] !== "") {
      return value[key];
    }
  }

  return JSON.stringify(value);
}

export function getValueByPath(record, pathExpression, fallbackValue = "-") {
  const options = parsePathOptions(pathExpression);

  for (const pathOption of options) {
    const value = readObjectPath(record, pathOption);

    if (value === undefined || value === null) {
      continue;
    }

    if (Array.isArray(value)) {
      if (!value.length) {
        continue;
      }

      return value
        .map((entry) => normalizeObjectDisplayValue(entry))
        .filter((entry) => entry !== undefined && entry !== null && entry !== "")
        .join(", ");
    }

    if (typeof value === "object") {
      const normalized = normalizeObjectDisplayValue(value);
      if (normalized !== undefined && normalized !== null && normalized !== "") {
        return normalized;
      }
      continue;
    }

    if (value === "") {
      continue;
    }

    return value;
  }

  return fallbackValue;
}

export function resolveRecordId(record, moduleConfig, index = 0) {
  const rawId = getValueByPath(record, moduleConfig?.idKey || "id|_id|uuid|slug", "");

  if (rawId !== "" && rawId !== "-") {
    return String(rawId);
  }

  return `row-${index + 1}`;
}

export function formatNumberValue(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return value ?? "-";
  }

  return new Intl.NumberFormat("vi-VN").format(numeric);
}

export function formatCurrencyValue(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return value ?? "-";
  }

  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(numeric);
}

export function formatDateTimeValue(value) {
  if (!value) {
    return "-";
  }

  const dateObject = new Date(value);

  if (Number.isNaN(dateObject.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("vi-VN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dateObject);
}

export function parseBooleanLike(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    if (value === 1) {
      return true;
    }

    if (value === 0) {
      return false;
    }
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();

    if (["1", "true", "yes", "on", "active", "published", "in_stock"].includes(normalized)) {
      return true;
    }

    if (["0", "false", "no", "off", "inactive", "draft", "out_of_stock"].includes(normalized)) {
      return false;
    }
  }

  return null;
}

export function formatBooleanValue(value) {
  if (value === undefined || value === null || value === "") {
    return "-";
  }

  const normalizedBoolean = parseBooleanLike(value);

  if (normalizedBoolean !== null) {
    return normalizedBoolean ? "Có" : "Không";
  }

  return String(value);
}

export function formatCellValue(value, type) {
  if (value === undefined || value === null || value === "") {
    return "-";
  }

  if (type === "currency") {
    return formatCurrencyValue(value);
  }

  if (type === "number") {
    return formatNumberValue(value);
  }

  if (type === "datetime" || type === "date") {
    return formatDateTimeValue(value);
  }

  if (type === "boolean") {
    return formatBooleanValue(value);
  }

  return value;
}

function findArrayPayload(payload) {
  const candidates = [
    payload?.data?.items,
    payload?.data?.records,
    payload?.data?.data,
    payload?.data,
    payload?.items,
    payload?.records,
    payload,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
}

function findPaginationPayload(payload) {
  return (
    payload?.data?.pagination ||
    payload?.data?.meta ||
    payload?.pagination ||
    payload?.meta ||
    {}
  );
}

export function normalizeListPayload(payload) {
  const records = findArrayPayload(payload);
  const pagination = findPaginationPayload(payload);

  const total = coerceNumber(
    payload?.data?.total ??
      payload?.total ??
      pagination?.total ??
      payload?.data?.meta?.total ??
      payload?.data?.pagination?.total ??
      records.length,
    records.length
  );

  const page = coerceNumber(
    payload?.data?.page ?? payload?.page ?? pagination?.page ?? pagination?.current_page ?? 1,
    1
  );

  const perPage = coerceNumber(
    payload?.data?.per_page ??
      payload?.per_page ??
      payload?.limit ??
      pagination?.per_page ??
      pagination?.limit ??
      records.length,
    records.length || 1
  );

  return {
    records,
    total,
    page,
    perPage,
    pagination,
  };
}

export function normalizeDetailPayload(payload) {
  if (payload === null || payload === undefined) {
    return null;
  }

  if (Array.isArray(payload)) {
    return payload[0] || null;
  }

  if (payload?.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
    if (payload.data.data && typeof payload.data.data === "object") {
      return payload.data.data;
    }

    return payload.data;
  }

  if (payload?.data && Array.isArray(payload.data)) {
    return payload.data[0] || null;
  }

  if (typeof payload === "object") {
    return payload;
  }

  return null;
}

function normalizeHttpMethod(method, fallbackMethod = "put") {
  const normalized = String(method || "").trim().toLowerCase();
  return ["patch", "put", "post"].includes(normalized) ? normalized : fallbackMethod;
}

function shouldFallbackUpdateMethod(error) {
  const status = Number(error?.response?.status || 0);
  const message = String(
    error?.response?.data?.message || error?.message || ""
  ).toLowerCase();

  if ([404, 405, 501].includes(status)) {
    return true;
  }

  return (
    (message.includes("method") && message.includes("not supported")) ||
    message.includes("methodnotallowedhttp")
  );
}

function sanitizePayload(payload = {}) {
  return Object.entries(payload).reduce((accumulator, [key, value]) => {
    if (value !== undefined) {
      accumulator[key] = value;
    }
    return accumulator;
  }, {});
}

function buildUpdateMethodOrder(preferredMethod = "put") {
  const primaryMethod = normalizeHttpMethod(preferredMethod, "put");

  if (primaryMethod === "patch") {
    return ["patch", "put", "post"];
  }

  if (primaryMethod === "post") {
    return ["post", "put", "patch"];
  }

  return ["put", "patch", "post"];
}

async function requestUpdateByMethod(method, url, payload, headers, methodOverride = "") {
  if (method === "patch") {
    return axios.patch(url, payload, { headers });
  }

  if (method === "put") {
    return axios.put(url, payload, { headers });
  }

  if (method === "post") {
    const postPayload = methodOverride ? { ...payload, _method: methodOverride } : payload;
    const postHeaders = methodOverride
      ? { ...headers, "X-HTTP-Method-Override": methodOverride }
      : headers;

    return axios.post(url, postPayload, { headers: postHeaders });
  }

  return axios.put(url, payload, { headers });
}

function templatePath(pathValue, id) {
  if (!pathValue) {
    return "";
  }

  const normalizedPath = normalizeApiPath(pathValue);

  if (normalizedPath.includes("{id}")) {
    return normalizedPath.replaceAll("{id}", encodeURIComponent(String(id)));
  }

  return `${normalizedPath}/${encodeURIComponent(String(id))}`;
}

function resolveResourcePath(moduleConfig, id, customPath) {
  if (customPath) {
    return templatePath(customPath, id);
  }

  const basePath = moduleConfig?.resourcePath || moduleConfig?.apiPath;
  return templatePath(basePath, id);
}

function buildListParams({
  page = 1,
  limit = 10,
  search = "",
  status = "",
  filters = {},
  sort = {},
  maxPerPage = 100,
} = {}) {
  const normalizedMaxPerPage = normalizeMaxPerPage(maxPerPage, 100);
  const rawLimit = limit === "all" ? normalizedMaxPerPage : coerceNumber(limit, 10);
  const normalizedLimit = Math.min(normalizedMaxPerPage, Math.max(1, Math.round(rawLimit || 10)));
  const normalizedSortKey = normalizeSortKey(sort?.key || "");

  return Object.entries({
    page,
    limit: normalizedLimit,
    per_page: normalizedLimit,
    search: search || undefined,
    keyword: search || undefined,
    q: search || undefined,
    status: status && status !== "all" ? status : undefined,
    sort_by: normalizedSortKey || undefined,
    sort_order: sort?.direction || undefined,
    ...filters,
  }).reduce((accumulator, [key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      accumulator[key] = value;
    }

    return accumulator;
  }, {});
}

export async function fetchModuleList(
  moduleConfig,
  { page = 1, limit = 10, search = "", status = "", filters = {}, sort = {} } = {}
) {
  const maxPerPage = normalizeMaxPerPage(moduleConfig?.maxPerPage, 100);

  const response = await axios.get(buildApiUrl(moduleConfig.apiPath), {
    headers: getRequestHeaders(),
    params: buildListParams({ page, limit, search, status, filters, sort, maxPerPage }),
  });

  return {
    ...normalizeListPayload(response.data),
    raw: response.data,
  };
}

export async function fetchModuleDetail(moduleConfig, id) {
  const response = await axios.get(
    buildApiUrl(resolveResourcePath(moduleConfig, id, moduleConfig?.detailPath)),
    {
      headers: getRequestHeaders(),
    }
  );

  const data = normalizeDetailPayload(response.data);
  if (!data) {
    return null;
  }

  return data;
}

export async function createModuleRecord(moduleConfig, payload) {
  const createPath = normalizeApiPath(moduleConfig?.createPath || moduleConfig?.apiPath);
  const response = await axios.post(buildApiUrl(createPath), sanitizePayload(payload), {
    headers: getRequestHeaders(),
  });

  return response.data;
}

export async function updateModuleRecord(moduleConfig, id, payload) {
  const url = buildApiUrl(resolveResourcePath(moduleConfig, id, moduleConfig?.updatePath));
  const sanitizedPayload = sanitizePayload(payload);
  const headers = getRequestHeaders();
  const methodOrder = buildUpdateMethodOrder(moduleConfig?.updateMethod);
  const preferredMethod = methodOrder[0] || "put";
  let lastError = null;

  for (const method of methodOrder) {
    const shouldSendMethodOverride = method === "post" && preferredMethod !== "post";
    const methodOverride = shouldSendMethodOverride ? preferredMethod.toUpperCase() : "";

    try {
      const response = await requestUpdateByMethod(
        method,
        url,
        sanitizedPayload,
        headers,
        methodOverride
      );

      return response.data;
    } catch (error) {
      lastError = error;

      if (!shouldFallbackUpdateMethod(error)) {
        throw error;
      }

      if (method === "post" && methodOverride) {
        try {
          const plainPostResponse = await requestUpdateByMethod(
            "post",
            url,
            sanitizedPayload,
            headers
          );

          return plainPostResponse.data;
        } catch (postError) {
          lastError = postError;

          if (!shouldFallbackUpdateMethod(postError)) {
            throw postError;
          }
        }
      }
    }
  }

  throw lastError || new Error("Unable to update module record");
}

export async function deleteModuleRecord(moduleConfig, id) {
  const url = buildApiUrl(resolveResourcePath(moduleConfig, id, moduleConfig?.deletePath));
  const response = await axios.delete(url, { headers: getRequestHeaders() });
  return response.data;
}

export async function updateModuleRecordStatus(moduleConfig, id, statusValue) {
  const statusPayload = { status: statusValue };

  const endpointCandidates = [
    moduleConfig?.statusUpdatePath ? templatePath(moduleConfig.statusUpdatePath, id) : "",
    resolveResourcePath(moduleConfig, id),
  ].filter(Boolean);

  let lastError = null;

  for (const endpoint of endpointCandidates) {
    const url = buildApiUrl(endpoint);

    try {
      const response = await axios.patch(url, statusPayload, {
        headers: getRequestHeaders(),
      });
      return response.data;
    } catch (patchError) {
      lastError = patchError;
      try {
        const response = await axios.put(url, statusPayload, {
          headers: getRequestHeaders(),
        });
        return response.data;
      } catch (putError) {
        lastError = putError;
      }
    }
  }

  throw lastError || new Error("Unable to update status");
}

export async function fetchModuleLogs(moduleConfig, limit = 20) {
  if (!moduleConfig?.logsApiPath) {
    return [];
  }

  const response = await axios.get(buildApiUrl(moduleConfig.logsApiPath), {
    headers: getRequestHeaders(),
    params: {
      limit,
      per_page: limit,
      page: 1,
    },
  });

  const normalized = normalizeListPayload(response.data);
  return normalized.records;
}

function extractDataPayload(payload) {
  if (payload && typeof payload === "object" && !Array.isArray(payload) && payload.data !== undefined) {
    return payload.data;
  }

  return payload || {};
}

export async function fetchAdminHubOverview({ recentLimit = 20 } = {}) {
  const response = await axios.get(buildApiUrl("/senci/admin-hub/overview"), {
    headers: getRequestHeaders(),
    params: {
      recent_limit: Math.max(1, Math.min(100, Number(recentLimit) || 20)),
    },
  });

  const payload = extractDataPayload(response.data);

  return {
    stats: payload?.stats || {},
    reports: payload?.reports || {},
    recentActivity: payload?.recent_activity || payload?.recentActivity || {},
    raw: response.data,
  };
}

export async function fetchAdminHubRecentActivity({
  limit = 30,
  page = 1,
  type = "all",
  search = "",
  status = "",
  sources = [],
  fromDate = "",
  toDate = "",
} = {}) {
  const normalizedLimit = Math.max(1, Math.min(200, Number(limit) || 30));
  const normalizedPage = Math.max(1, Number(page) || 1);
  const sourceParam = Array.isArray(sources) ? sources.filter(Boolean).join(",") : String(sources || "");

  const response = await axios.get(buildApiUrl("/senci/admin-hub/recent-activity"), {
    headers: getRequestHeaders(),
    params: {
      page: normalizedPage,
      limit: normalizedLimit,
      per_page: normalizedLimit,
      type: type || "all",
      search: search || undefined,
      keyword: search || undefined,
      q: search || undefined,
      status: status || undefined,
      sources: sourceParam || undefined,
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
    },
  });

  const payload = response.data;
  const normalized = normalizeListPayload(payload);
  const dataPayload = extractDataPayload(payload);

  return {
    records: normalized.records,
    total: normalized.total,
    page: normalized.page,
    perPage: normalized.perPage,
    summary: dataPayload?.summary || {},
    filters: dataPayload?.filters || {},
    raw: payload,
  };
}

export async function fetchAffiliateDashboard({
  fromDate = "",
  toDate = "",
  search = "",
  orderId = "",
  customerId = "",
  productId = "",
  beneficiaryId = "",
  referrerId = "",
  linkId = "",
  orderStatus = "",
  paymentStatus = "",
  orderCommissionStatus = "",
  commissionRecordStatus = "",
} = {}) {
  const normalizeId = (value) => {
    const parsed = Number.parseInt(String(value || "").trim(), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  };

  const normalizedOrderIdentifier = String(orderId || "").trim();
  const normalizedSearch = String(search || "").trim();
  const normalizedParams = {
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
    order_id: normalizedOrderIdentifier || undefined,
    order: normalizedOrderIdentifier || undefined,
    customer_id: normalizeId(customerId),
    customer: normalizeId(customerId),
    product_id: normalizeId(productId),
    product: normalizeId(productId),
    beneficiary_id: normalizeId(beneficiaryId),
    beneficiary: normalizeId(beneficiaryId),
    affiliate_referrer_id: normalizeId(referrerId),
    referrer_id: normalizeId(referrerId),
    affiliate_link_id: normalizeId(linkId),
    link_id: normalizeId(linkId),
    order_status: orderStatus || undefined,
    payment_status: paymentStatus || undefined,
    order_commission_status: orderCommissionStatus || undefined,
    commission_record_status: commissionRecordStatus || undefined,
    search: normalizedSearch || undefined,
    keyword: normalizedSearch || undefined,
    q: normalizedSearch || undefined,
  };

  const response = await axios.get(buildApiUrl("/senci/affiliate/dashboard"), {
    headers: getRequestHeaders(),
    params: normalizedParams,
  });

  const payload = extractDataPayload(response.data);

  const normalizeSegment = (segment, fallbackName) => {
    const source = segment && typeof segment === "object" ? segment : {};
    const sourceSummary = source?.summary && typeof source.summary === "object" ? source.summary : {};

    const totalOrders = coerceNumber(sourceSummary.total_orders, coerceNumber(source.total_orders, 0));
    const totalUsers = coerceNumber(sourceSummary.total_users, coerceNumber(source.total_users, 0));
    const totalAmount = coerceNumber(
      sourceSummary.total_amount,
      coerceNumber(source.total_amount, coerceNumber(source.total_order_amount, 0))
    );
    const paidOrders = coerceNumber(sourceSummary.paid_orders, coerceNumber(source.paid_orders, 0));
    const unpaidOrders = coerceNumber(sourceSummary.unpaid_orders, coerceNumber(source.unpaid_orders, 0));
    const paidAmount = coerceNumber(
      sourceSummary.paid_amount,
      coerceNumber(source.paid_amount, coerceNumber(source.paid_order_amount, 0))
    );
    const unpaidAmount = coerceNumber(
      sourceSummary.unpaid_amount,
      coerceNumber(source.unpaid_amount, coerceNumber(source.unpaid_order_amount, 0))
    );

    return {
      ...source,
      segment: source.segment || fallbackName,
      total_orders: totalOrders,
      total_users: totalUsers,
      total_amount: totalAmount,
      paid_orders: paidOrders,
      unpaid_orders: unpaidOrders,
      paid_amount: paidAmount,
      unpaid_amount: unpaidAmount,
      summary: {
        ...sourceSummary,
        total_orders: totalOrders,
        total_users: totalUsers,
        total_amount: totalAmount,
        paid_orders: paidOrders,
        unpaid_orders: unpaidOrders,
        paid_amount: paidAmount,
        unpaid_amount: unpaidAmount,
      },
    };
  };

  const normalizeFilterOptionList = (items = []) => {
    if (!Array.isArray(items)) {
      return [];
    }

    return items
      .map((item) => {
        const idValue = Number.parseInt(String(item?.id || ""), 10);
        if (!Number.isFinite(idValue) || idValue <= 0) {
          return null;
        }

        const label = String(item?.label || item?.name || item?.full_name || "").trim();
        const email = String(item?.email || "").trim();
        const referralCode = String(item?.referral_code || "").trim();
        const sku = String(item?.sku || "").trim();

        return {
          id: idValue,
          label: label || `#${idValue}`,
          email,
          referralCode,
          sku,
        };
      })
      .filter(Boolean);
  };

  const filterOptionsSource = payload?.filter_options || payload?.filterOptions || {};
  const filterOptions = {
    customers: normalizeFilterOptionList(filterOptionsSource?.customers || []),
    products: normalizeFilterOptionList(filterOptionsSource?.products || []),
  };

  return {
    filters: payload?.filters || {},
    filterOptions,
    overall: normalizeSegment(payload?.overall, "overall"),
    direct: normalizeSegment(payload?.direct, "direct"),
    indirect: normalizeSegment(payload?.indirect, "indirect"),
    raw: response.data,
  };
}

export async function fetchFieldOptions(optionSource, { search = "" } = {}) {
  if (!optionSource?.apiPath) {
    return [];
  }

  const fallbackLimit = coerceNumber(optionSource?.limit, 200);
  const configuredPerPage = coerceNumber(optionSource?.query?.per_page, fallbackLimit);
  const limit = Math.max(1, configuredPerPage || fallbackLimit || 200);

  const params = {
    page: 1,
    limit,
    per_page: limit,
    ...optionSource.query,
  };

  if (search) {
    params.search = search;
    params.keyword = search;
    params.q = search;
  }

  const response = await axios.get(buildApiUrl(optionSource.apiPath), {
    headers: getRequestHeaders(),
    params,
  });

  const normalized = normalizeListPayload(response.data);
  const records = Array.isArray(normalized.records) ? normalized.records : [];
  const valuePath = optionSource.valueKey || optionSource.valuePath || "id|value|code";
  const labelPath = optionSource.labelKey || optionSource.labelPath || "name|title|label|slug|code|id";

  const options = records
    .map((record) => {
      const value = getValueByPath(record, valuePath, "");
      const text = getValueByPath(record, labelPath, "");

      return {
        value,
        text: text !== "" ? String(text) : String(value ?? ""),
      };
    })
    .filter((option) => option.value !== "" && option.value !== "-" && option.value !== undefined && option.value !== null);

  const dedupMap = new Map();

  for (const option of options) {
    const dedupKey = String(option.value);
    if (!dedupMap.has(dedupKey)) {
      dedupMap.set(dedupKey, option);
    }
  }

  return Array.from(dedupMap.values());
}

export function getErrorMessage(error, fallbackMessage = "Có lỗi xảy ra khi kết nối API.") {
  const validationErrors = error?.response?.data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    for (const [fieldName, fieldErrors] of Object.entries(validationErrors)) {
      if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
        return `${fieldName}: ${fieldErrors[0]}`;
      }
    }
  }

  const baseMessage =
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallbackMessage;

  const statusCode = error?.response?.status;

  if (statusCode && !String(baseMessage).includes(`HTTP ${statusCode}`)) {
    return `${baseMessage} (HTTP ${statusCode})`;
  }

  return baseMessage;
}
