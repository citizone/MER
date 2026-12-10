import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
} from "axios";
import Cookies from "js-cookie";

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

export const MER_API_URL =
  process.env.NEXT_PUBLIC_MER_API_URL || "http://localhost:3001/api/v1";

export interface MerApiErrorShape {
  code: string;
  message: string;
  details?: unknown;
  correlationId?: string;
}

export class MerApiError extends Error implements MerApiErrorShape {
  status: number;
  code: string;
  details?: unknown;
  correlationId?: string;

  constructor(status: number, shape: MerApiErrorShape) {
    super(shape.message);
    this.name = "MerApiError";
    this.status = status;
    this.code = shape.code;
    this.details = shape.details;
    this.correlationId = shape.correlationId;
  }
}

/**
 * User-facing Vietnamese text for an API failure. Backend messages are
 * English (e.g. Nest's bare "Forbidden"); the admin must never render
 * them raw. Known statuses/codes map to Vietnamese, messages already
 * in Vietnamese pass through, anything else falls back.
 */
export function userFacingErrorText(
  e: unknown,
  fallback: string = "Đã xảy ra lỗi, vui lòng thử lại."
): string {
  const err = e as { status?: number; code?: string; message?: string } | null;
  const status = err?.status;
  const code = err?.code ?? "";
  const message = err?.message ?? "";
  if (status === 403 || code === "FORBIDDEN" || message === "Forbidden") {
    return "Bạn chưa có quyền truy cập dữ liệu này.";
  }
  if (status === 401 || message === "Unauthorized") {
    return "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.";
  }
  if (status === 404 || message === "Not Found") {
    return "Không tìm thấy dữ liệu yêu cầu.";
  }
  if (status === 409 || message === "Conflict") {
    return "Dữ liệu đã thay đổi hoặc bị trùng, vui lòng tải lại trang.";
  }
  if (status === 429) {
    return "Bạn thao tác quá nhanh, vui lòng chờ một lát rồi thử lại.";
  }
  if (status !== undefined && status >= 500) {
    return "Máy chủ gặp sự cố, vui lòng thử lại sau.";
  }
  // Messages already written in Vietnamese (frontend-raised errors)
  // pass through; raw English backend text never reaches the screen.
  if (message && /[àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(message)) {
    return message;
  }
  return fallback;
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
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const getAccessToken = (): string | null => {
  const session = getStoredSession();
  if (!session) return null;
  return session.token || session.sessionId || session.id || null;
};

export const clearSessionAndRedirectToLogin = () => {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem("authUser");
  Cookies.remove("authUser");
  if (!window.location.pathname.startsWith("/login")) {
    window.location.assign("/login");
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
}

export const merApi: AxiosInstance = axios.create({
  baseURL: MER_API_URL,
  headers: { "Content-Type": "application/json" },
});

merApi.interceptors.request.use(config => {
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
    const shape: MerApiErrorShape = body?.error ?? {
      code: status ? `HTTP_${status}` : "NETWORK_ERROR",
      message:
        body?.message ||
        error.message ||
        "Không kết nối được tới máy chủ MER.",
    };
    if (status === 401) {
      // Session expired or revoked — the route guard sends the user back
      // to the login screen (FE-04).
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
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const response = await merApi.get(path, {
    params: { ...params, page, pageSize },
  });
  const meta: any = (response as any).meta ?? {};
  const pagination = meta.pagination ?? meta;
  const items: T[] = Array.isArray(response.data) ? response.data : [];
  const total = pagination.total ?? items.length;
  return {
    items,
    total,
    page: pagination.page ?? page,
    pageSize: pagination.pageSize ?? pageSize,
    totalPages:
      pagination.totalPages ??
      (total > 0 ? Math.ceil(total / (pagination.pageSize ?? pageSize)) : 0),
  };
}

export default merApi;
