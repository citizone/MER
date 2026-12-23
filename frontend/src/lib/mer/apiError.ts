// Safe diagnostics for API failures (prodedit2-2312).
//
// A bare server-error banner is undiagnosable: the user (and
// support) cannot tell whether the primary product GET, the PATCH
// save, or a related panel call failed. Server/network errors
// therefore carry a short diagnostic suffix —
//   (HTTP 500 · PATCH /orgs/:orgId/products/:id · SOME_CODE)
// — built only from the HTTP method, a templated path and the error
// code. Real ids (org/product/variant UUIDs), query strings and any
// token-shaped segment are templated away before the path is stored
// on the error, so nothing sensitive can reach the UI or a screenshot.

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Long opaque segments (session ids, tokens, hashes, JWT parts).
const OPAQUE_RE = /^[A-Za-z0-9_-]{24,}$/;
const NUMERIC_ID_RE = /^\d+$/;
const SAFE_METHODS = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);
const SAFE_CODE_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

/**
 * Template a request path for display: drop origin, the /api/vN
 * prefix and the query string; replace the org id after "orgs" with
 * :orgId and every UUID / numeric / opaque / email segment with :id.
 * Readable route segments (products, taxonomy kinds, slugs) stay.
 */
export function templateApiPath(
  rawPath: string | undefined | null
): string | undefined {
  if (!rawPath) return undefined;
  let path = String(rawPath).trim();
  if (!path) return undefined;
  // Absolute URL: keep only the pathname (origin may carry a host the
  // user does not need, and credentials must never survive).
  const scheme = path.match(/^[a-z][a-z0-9+.-]*:\/\//i);
  if (scheme) {
    try {
      path = new URL(path).pathname;
    } catch {
      return undefined;
    }
  }
  path = path.split(/[?#]/)[0] ?? "";
  const segments = path.split("/").filter(Boolean);
  // Strip the versioned API prefix: /api/v1/orgs/... -> /orgs/...
  if (segments[0] === "api" && /^v\d+$/.test(segments[1] ?? "")) {
    segments.splice(0, 2);
  }
  if (segments.length === 0) return "/";
  const templated = segments.map((segment, index) => {
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      // Keep the raw segment; the checks below still template it if
      // it looks like an id.
    }
    if (segments[index - 1] === "orgs") return ":orgId";
    if (
      UUID_RE.test(decoded) ||
      NUMERIC_ID_RE.test(decoded) ||
      OPAQUE_RE.test(decoded) ||
      decoded.includes("@") ||
      (decoded.includes(".") && decoded.length > 24)
    ) {
      return ":id";
    }
    // Anything outside the plain route-word charset is not shown raw.
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(decoded)) return ":id";
    return decoded;
  });
  return `/${templated.join("/")}`;
}

/** Uppercase whitelisted HTTP method, or undefined. */
export function safeApiMethod(
  method: string | undefined | null
): string | undefined {
  if (!method) return undefined;
  const upper = String(method).trim().toUpperCase();
  return SAFE_METHODS.has(upper) ? upper : undefined;
}

export interface ApiErrorDiagnosticFields {
  status?: number;
  code?: string;
  method?: string;
  path?: string;
}

/**
 * Diagnostic suffix for server (>=500) and network failures, e.g.
 * "(HTTP 500 · PATCH /orgs/:orgId/products/:id · INTERNAL_ERROR)".
 * Returns "" when there is nothing safe/useful to add (4xx errors
 * already carry a specific user-facing message).
 */
export function apiErrorDiagnostic(
  e: ApiErrorDiagnosticFields | null | undefined
): string {
  if (!e) return "";
  const status = e.status;
  const isServer = status !== undefined && status >= 500;
  const isNetwork = status === 0 || e.code === "NETWORK_ERROR";
  if (!isServer && !isNetwork) return "";
  const parts: string[] = [isServer ? `HTTP ${status}` : "NETWORK"];
  const method = safeApiMethod(e.method);
  const path = templateApiPath(e.path);
  if (method && path) parts.push(`${method} ${path}`);
  else if (path) parts.push(path);
  if (e.code && SAFE_CODE_RE.test(e.code)) parts.push(e.code);
  return `(${parts.join(" · ")})`;
}

/** Append the diagnostic suffix to a user-facing message, once. */
export function withApiErrorDiagnostic(
  message: string,
  e: ApiErrorDiagnosticFields | null | undefined
): string {
  const diagnostic = apiErrorDiagnostic(e);
  if (!diagnostic || message.includes(diagnostic)) return message;
  return `${message} ${diagnostic}`;
}

/** Transient failure worth one immediate retry: 5xx or network. */
export function isTransientApiError(e: unknown): boolean {
  const err = e as ApiErrorDiagnosticFields | null;
  if (!err) return false;
  return (
    (err.status !== undefined && err.status >= 500) ||
    err.status === 0 ||
    err.code === "NETWORK_ERROR"
  );
}

/**
 * Run `fn`, retrying exactly once after a short pause when the first
 * attempt fails transiently (5xx/network). Non-transient failures
 * (4xx validation/permission) surface immediately — retrying them
 * only delays the real message. Used for the primary product GET so
 * a single blip never becomes a page-wide red banner.
 */
export async function retryOnceOnTransient<T>(
  fn: () => Promise<T>,
  delayMs = 400
): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!isTransientApiError(e)) throw e;
    if (delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
    return fn();
  }
}
