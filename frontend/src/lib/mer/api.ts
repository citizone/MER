import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
} from "axios";
import Cookies from "js-cookie";
import i18n from "i18next";
import {
  cleanApiParams,
  normalizeApiPath,
  normalizePageParams,
  serializeApiParams,
} from "./apiParams";
import {
  safeApiMethod,
  templateApiPath,
  withApiErrorDiagnostic,
} from "./apiError";

export {
  apiErrorDiagnostic,
  isTransientApiError,
  retryOnceOnTransient,
  templateApiPath,
} from "./apiError";

export {
  cleanApiParams,
  normalizeApiPath,
  normalizePageParams,
  serializeApiParams,
} from "./apiParams";

// ─────────────────────────────────────────────────────────────────────────────
// MER API client (FE-03).
//
// Talks to the MER backend (NestJS, ARCH-03 standard):
//   base URL   NEXT_PUBLIC_MER_API_URL (default http://localhost:3001/api/v1)
//   envelope   success: { data, meta? } · error: { error: { code, message } }
//   headers    Authorization: Bearer <session id> (from the stored session),
//              X-Correlation-Id on every request, Idempotency-Key when the
//              caller supplies one for a mutating request.
//
// There is no mock/fake mode: the admin always talks to the real API
// and shows honest empty/error states. Demo data comes from the
// database seeder (pnpm db:seed), not from frontend fixtures.
// ─────────────────────────────────────────────────────────────────────────────

export const MER_API_URL = (
  process.env.NEXT_PUBLIC_MER_API_URL || "http://localhost:3001/api/v1"
).replace(/\/+$/, "");

export interface MerApiErrorShape {
  code: string;
  message: string;
  details?: unknown;
  correlationId?: string;
  /** HTTP method of the failed request (diagnostics only). */
  method?: string;
  /**
   * Templated request path for diagnostics, e.g.
   * /orgs/:orgId/products/:id — real ids/tokens are stripped in the
   * MerApiError constructor, so callers may pass the raw path.
   */
  path?: string;
}

export class MerApiError extends Error implements MerApiErrorShape {
  status: number;
  code: string;
  details?: unknown;
  correlationId?: string;
  method?: string;
  path?: string;

  constructor(status: number, shape: MerApiErrorShape) {
    super(shape.message);
    this.name = "MerApiError";
    this.status = status;
    this.code = shape.code;
    this.details = shape.details;
    this.correlationId = shape.correlationId;
    this.method = safeApiMethod(shape.method);
    this.path = templateApiPath(shape.path);
  }
}

/**
 * i18n key for an API failure, or null when the error carries a
 * ready-to-show message / needs the caller's fallback. Backend
 * messages are English (e.g. Nest's bare "Forbidden"); the admin must
 * never render them raw in either language.
 */
export function userFacingErrorKey(e: unknown): string | null {
  const err = e as { status?: number; code?: string; message?: string } | null;
  const status = err?.status;
  const code = err?.code ?? "";
  const message = err?.message ?? "";
  if (status === 403 || code === "FORBIDDEN" || message === "Forbidden") {
    return "mer.error.forbidden";
  }
  if (status === 401 || code === "UNAUTHORIZED" || message === "Unauthorized") {
    return "mer.error.unauthorized";
  }
  if (status === 404 || code === "NOT_FOUND" || message === "Not Found") {
    return "mer.error.notFound";
  }
  if (status === 409 || code === "CONFLICT" || message === "Conflict") {
    return "mer.error.conflict";
  }
  if (status === 429 || code === "RATE_LIMITED") {
    return "mer.error.rateLimited";
  }
  if (code === "NETWORK_ERROR" || status === 0) {
    return "mer.error.network";
  }
  if (status !== undefined && status >= 500) {
    return "mer.error.server";
  }
  return null;
}

const VIETNAMESE_TEXT =
  /[àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;

/**
 * User-facing text for an API failure in the current UI language
 * (mer.error.* keys). A message already written in the UI language
 * (frontend-raised errors) passes through; anything else falls back
 * to the caller's text, or the translated generic error.
 */
export function userFacingErrorText(e: unknown, fallback?: string): string {
  const key = userFacingErrorKey(e);
  if (key) {
    const text = i18n.isInitialized
      ? i18n.t(key)
      : key === "mer.error.network"
        ? "Could not connect to the MER server."
        : "Something went wrong, please try again.";
    // Server/network failures carry a safe diagnostic suffix
    // (HTTP status · method · templated path · code) so a banner or
    // panel warning identifies WHICH call failed — primary load,
    // save, or a related panel — without exposing real ids/tokens.
    return withApiErrorDiagnostic(
      text,
      e as { status?: number; code?: string; method?: string; path?: string }
    );
  }
  const message = (e as { message?: string } | null)?.message ?? "";
  const english = i18n.language?.startsWith("en") ?? false;
  // Frontend-raised messages pass through only in their own language:
  // Vietnamese text in vi mode, non-Vietnamese text in en mode.
  if (message && VIETNAMESE_TEXT.test(message) !== english) {
    return message;
  }
  if (fallback) return fallback;
  return i18n.isInitialized
    ? i18n.t("mer.error.generic")
    : "Something went wrong, please try again.";
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages?: number;
}

// The template persists the signed-in user in sessionStorage "authUser"
// (and mirrors it to the "authUser" cookie for middleware.ts). The MER
// session object stored there carries the backend session id, exposed as
// `token` so the legacy helpers keep working.
export const getStoredSession = (): any | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem("authUser");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // A corrupt/legacy shape must read as "no session", never crash
    // a screen or loop the route guard between /login and /dashboard.
    if (!parsed || typeof parsed !== "object") return null;
    if (!parsed.token && !parsed.sessionId && !parsed.id) return null;
    return parsed;
  } catch {
    return null;
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Read-only (viewer/demo) sessions — reform B permission model.
// Super admin (owner/admin, marker "user-accounts.manage") can CRUD
// everything in the tenant. A viewer/demo session carries only
// read-like permissions ("*.read" / "*.readonly" markers); the API
// guard refuses its writes with 403, and this client refuses them
// first with a clear bilingual message so the UI never fires a doomed
// request. Unknown permissions (legacy session) are NOT read-only:
// the guard remains the authority, a wrong lock is worse than a 403.
// ─────────────────────────────────────────────────────────────────────────────

export const SUPER_ADMIN_PERMISSION = "user-accounts.manage";
export const READONLY_MARKER_PERMISSIONS = [
  "demo.readonly",
  "viewer.readonly",
] as const;

export function isSuperAdminPermissions(
  permissions: readonly string[] | null | undefined
): boolean {
  return !!permissions?.includes(SUPER_ADMIN_PERMISSION);
}

export function isReadOnlyPermissions(
  permissions: readonly string[] | null | undefined
): boolean {
  if (!Array.isArray(permissions)) return false;
  if (isSuperAdminPermissions(permissions)) return false;
  if (permissions.some(p => READONLY_MARKER_PERMISSIONS.includes(p as never)))
    return true;
  // Viewer = known permission set with no write capability at all.
  return permissions.every(
    p => p.endsWith(".read") || p.endsWith(".readonly")
  );
}

export function getSessionPermissionsFromStorage(): string[] | null {
  const session = getStoredSession();
  return Array.isArray(session?.permissions) ? session.permissions : null;
}

export function isReadOnlySession(): boolean {
  return isReadOnlyPermissions(getSessionPermissionsFromStorage());
}

/** Bilingual, user-facing refusal for a blocked write. */
export function readOnlyError(): MerApiError {
  const message = i18n.isInitialized
    ? i18n.t("mer.permission.readOnly")
    : "Bạn không có quyền: tài khoản chỉ xem (viewer/demo) không thể tạo, sửa hoặc xóa dữ liệu. / You do not have permission: a viewer/demo account cannot create, edit or delete data.";
  return new MerApiError(403, { code: "FORBIDDEN", message });
}

/**
 * Writes a read-only session may still perform: signing in/out and
 * the pre-auth chain (a viewer must be able to log in as admin next),
 * plus revoking its own session. Everything else is data mutation.
 */
export function isReadOnlyExemptWrite(method: string, url: string): boolean {
  const path = (url || "").split("?")[0] ?? "";
  if (/\/auth\//.test(path)) return true;
  if (/\/user-accounts\/[^/]+\/sessions$/.test(path) && method === "POST")
    return true;
  if (
    /\/user-accounts\/[0-9a-f-]{36}\/sessions\/[0-9a-f-]{36}$/i.test(path) &&
    method === "DELETE"
  )
    return true;
  return false;
}

export const getAccessToken = (): string | null => {
  const session = getStoredSession();
  if (!session) return null;
  return session.token || session.sessionId || session.id || null;
};

export const clearSessionAndRedirectToLogin = () => {
  if (typeof window === "undefined") return;
  // Remember whether the dead session was the public demo BEFORE
  // clearing it: a demo visitor lands on the login screen with the
  // one-touch demo button ready (?demo=expired), an owner/staff
  // session lands on the plain login form. No auto-retry loop: the
  // visitor taps once, deliberately.
  const dead = getStoredSession();
  const wasDemo =
    dead?.orgId ===
      (process.env.NEXT_PUBLIC_MER_DEMO_ORG_ID ||
        "457d18c5-f962-5c77-b6c7-cc075302f3d8") ||
    (typeof dead?.email === "string" &&
      dead.email.trim().toLowerCase() ===
        (process.env.NEXT_PUBLIC_MER_DEMO_EMAIL || "demo@mercms.shop").toLowerCase());
  window.sessionStorage.removeItem("authUser");
  Cookies.remove("authUser", { path: "/" });
  if (!window.location.pathname.startsWith("/login")) {
    window.location.assign(wasDemo ? "/login?demo=expired" : "/login");
  }
};

const newCorrelationId = (): string => {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `mer-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
};

export interface MerRequestConfig extends AxiosRequestConfig {
  idempotencyKey?: string;
  /** Pre-auth calls (demo ticket/session) handle their own errors. */
  merSkipAuthRedirect?: boolean;
}

export const merApi: AxiosInstance = axios.create({
  baseURL: MER_API_URL,
  headers: { "Content-Type": "application/json" },
  // Backend query parsers read comma-joined arrays; axios' default
  // `key[]=` shape was silently ignored (filter not applied).
  paramsSerializer: params =>
    serializeApiParams(params as Record<string, unknown>),
});

merApi.interceptors.request.use(config => {
  // Encode path segments exactly once + collapse duplicate/trailing
  // slashes for EVERY call site: raw interpolation of slug/code ids
  // containing "/", "?" or "#" used to reshape the route and call the
  // wrong module (bugfix 2026-12-21). Empty filters are dropped so a
  // blank `status=` cannot filter a list down to nothing.
  if (config.url) config.url = normalizeApiPath(config.url);
  if (config.params && typeof config.params === "object") {
    config.params = cleanApiParams(
      config.params as Record<string, unknown>
    );
  }
  const method = (config.method ?? "get").toUpperCase();
  if (
    !["GET", "HEAD", "OPTIONS"].includes(method) &&
    isReadOnlySession() &&
    !isReadOnlyExemptWrite(method, config.url ?? "")
  ) {
    return Promise.reject(readOnlyError());
  }
  const token = getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (!config.headers["X-Correlation-Id"]) {
    config.headers["X-Correlation-Id"] = newCorrelationId();
  }
  const idempotencyKey = (config as MerRequestConfig).idempotencyKey;
  if (idempotencyKey) {
    config.headers["Idempotency-Key"] = idempotencyKey;
  }
  return config;
});

merApi.interceptors.response.use(
  (response: AxiosResponse) => {
    // Unwrap the ARCH-03 envelope: callers receive `data` directly and can
    // reach pagination info via (response as any).meta.
    const body: any = response.data;
    if (body && typeof body === "object" && "data" in body) {
      (response as any).meta = body.meta;
      response.data = body.data;
    }
    return response;
  },
  (error: AxiosError<any>) => {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    const shape: MerApiErrorShape = {
      ...(body?.error ?? {
        code: status ? `HTTP_${status}` : "NETWORK_ERROR",
        message:
          body?.message ||
          error.message ||
          "Could not connect to the MER server.",
      }),
      // Diagnostics: which call failed. The constructor templates
      // the path (org/product ids, query, tokens never survive).
      method: error.config?.method,
      path: error.config?.url,
    };
    if (
      status === 401 &&
      !(error.config as MerRequestConfig | undefined)?.merSkipAuthRedirect
    ) {
      // Session expired or revoked — the route guard sends the user back
      // to the login screen (FE-04). Pre-auth demo-entry calls opt
      // out above so their failure shows inline instead of bouncing.
      clearSessionAndRedirectToLogin();
    }
    return Promise.reject(new MerApiError(status, shape));
  }
);

export async function merGet<T>(
  path: string,
  config?: MerRequestConfig
): Promise<T> {
  const response = await merApi.get<T>(path, config);
  return response.data;
}

export async function merPost<T>(
  path: string,
  data?: unknown,
  config?: MerRequestConfig
): Promise<T> {
  const response = await merApi.post<T>(path, data, config);
  return response.data;
}

export async function merPatch<T>(
  path: string,
  data?: unknown,
  config?: MerRequestConfig
): Promise<T> {
  const response = await merApi.patch<T>(path, data, config);
  return response.data;
}

// Added in the frontend/ wave: several ARCH-03 endpoints are PUT
// (e.g. PUT /orgs/:orgId/inventory/thresholds); the client needs the
// matching verb helper.
export async function merPut<T>(
  path: string,
  data?: unknown,
  config?: MerRequestConfig
): Promise<T> {
  const response = await merApi.put<T>(path, data, config);
  return response.data;
}

export async function merDelete<T>(
  path: string,
  config?: MerRequestConfig
): Promise<T> {
  const response = await merApi.delete<T>(path, config);
  return response.data;
}

// Pagination helper for ARCH-03 list endpoints: the envelope meta carries
// { total, page, pageSize } (or a nested `pagination` object).
export async function merPage<T>(
  path: string,
  params: Record<string, unknown> & { page?: number; pageSize?: number } = {}
): Promise<PageResult<T>> {
  const { page, pageSize } = normalizePageParams(
    params.page ?? 1,
    params.pageSize ?? 20
  );
  const response = await merApi.get(path, {
    params: { ...params, page, pageSize },
  });
  const meta: any = (response as any).meta ?? {};
  const pagination = meta.pagination ?? meta;
  // Two list shapes exist: envelope meta + array data (ARCH-03), and
  // commerce-style data = { items, total, page, pageSize }.
  const raw: any = response.data;
  const items: T[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.items)
      ? raw.items
      : [];
  const total = pagination.total ?? raw?.total ?? items.length;
  return {
    items,
    total,
    page: pagination.page ?? raw?.page ?? page,
    pageSize: pagination.pageSize ?? raw?.pageSize ?? pageSize,
    totalPages:
      pagination.totalPages ??
      (total > 0 ? Math.ceil(total / (pagination.pageSize ?? pageSize)) : 0),
  };
}

export default merApi;
