import { getAccessToken, MER_API_URL, merApi, merGet, merPost } from "./api";

// Dev Console API surface (platform operator): server status, REST
// route inventory, live request tail, plus a raw try-it sender that
// runs through the same authenticated client as every admin screen.

export interface DevConsoleStatus {
  status: string;
  environment: string;
  nodeVersion: string;
  uptimeSeconds: number;
  startedAt: number;
  memoryMb: { rss: number; heapUsed: number; heapTotal: number };
  routeCount: number;
  moduleCount: number;
  requestsSeen: number;
  healthPath: string;
}

export interface DevConsoleRoute {
  module: string;
  method: string;
  path: string;
  permission: string | null;
  publicRoute: boolean;
  pathParams: string[];
  queryParams: string[];
  hasBody: boolean;
  file: string;
}

export interface DevConsoleRequest {
  at: number;
  requestId: string;
  method: string;
  path: string;
  module?: string;
  orgId?: string;
  actorId?: string;
  status: number;
  durationMs: number;
}

export interface DevConsoleRequestStats {
  total: number;
  errors: number;
  errorRatePercent: number;
  avgDurationMs: number;
  p95DurationMs: number;
  byStatusClass: Record<string, number>;
  byMethod: Record<string, number>;
}

export async function getDevConsoleStatus(): Promise<DevConsoleStatus> {
  return merGet<DevConsoleStatus>(`/platform/dev-console/status`);
}

export async function listDevConsoleModules(): Promise<
  { module: string; routeCount: number }[]
> {
  return merGet(`/platform/dev-console/modules`);
}

export async function listDevConsoleRoutes(query: {
  search?: string;
  method?: string;
  module?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  items: DevConsoleRoute[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  return merGet(`/platform/dev-console/routes`, { params: { ...query } });
}

export async function listDevConsoleRequests(query: {
  limit?: number;
  method?: string;
  statusClass?: string;
  search?: string;
}): Promise<{ items: DevConsoleRequest[]; stats: DevConsoleRequestStats }> {
  return merGet(`/platform/dev-console/requests`, { params: { ...query } });
}

export async function clearDevConsoleRequests(): Promise<{ cleared: number }> {
  return merPost(`/platform/dev-console/requests/clear`, {});
}

export interface TryItResult {
  status: number;
  durationMs: number;
  body: unknown;
}

/**
 * Send one real request through the authenticated admin client.
 * Any HTTP status is a result (never throws for 4xx/5xx) so the
 * developer sees exactly what the API answered.
 */
export async function tryItRequest(input: {
  method: string;
  /** Path after /api/v1, e.g. /orgs/<id>/inventory/movements. */
  path: string;
  query?: Record<string, string>;
  body?: unknown;
}): Promise<TryItResult> {
  const startedAt = Date.now();
  try {
    const response = await merApi.request({
      method: input.method,
      url: input.path,
      params: input.query,
      data: input.body,
      validateStatus: () => true,
    });
    return {
      status: response.status,
      durationMs: Date.now() - startedAt,
      body: response.data,
    };
  } catch (error: any) {
    return {
      status: error?.status ?? 0,
      durationMs: Date.now() - startedAt,
      body: { error: error?.message ?? String(error) },
    };
  }
}

export interface DevConsoleInsights {
  throughput: { at: number; count: number; errors: number; avgDurationMs: number }[];
  topSlow: DevConsoleRequest[];
  topRoutes: {
    method: string;
    path: string;
    count: number;
    errors: number;
    avgDurationMs: number;
    p95DurationMs: number;
    maxDurationMs: number;
  }[];
  modules: {
    module: string;
    count: number;
    errors: number;
    errorRatePercent: number;
    avgDurationMs: number;
    p95DurationMs: number;
  }[];
  healthScore: number;
  requestsPerMinute: number;
  alerts: {
    kind: string;
    severity: "warning" | "critical";
    message: string;
    value: number;
    threshold: number;
  }[];
}

export async function getDevConsoleInsights(): Promise<DevConsoleInsights> {
  return merGet<DevConsoleInsights>(`/platform/dev-console/insights`);
}

/**
 * Real-time stream over WebSocket: every traced request plus a 1s
 * insights tick for the live chart. Falls back silently to polling
 * when the socket cannot connect (caller keeps its interval).
 */
export function connectDevConsoleStream(handlers: {
  onRequest: (entry: DevConsoleRequest) => void;
  onInsights: (insights: DevConsoleInsights) => void;
  onState?: (connected: boolean) => void;
}): () => void {
  const token = getAccessToken();
  if (!token) {
    handlers.onState?.(false);
    return () => undefined;
  }
  const base = MER_API_URL.replace(/^http/, "ws");
  const socket = new WebSocket(
    `${base}/platform/dev-console/stream?token=${encodeURIComponent(token)}`
  );
  socket.onopen = () => handlers.onState?.(true);
  socket.onclose = () => handlers.onState?.(false);
  socket.onerror = () => handlers.onState?.(false);
  socket.onmessage = event => {
    try {
      const message = JSON.parse(String(event.data));
      if (message.type === "request") handlers.onRequest(message.entry);
      if (message.type === "insights") handlers.onInsights(message.insights);
    } catch {
      // Ignore malformed frames; polling remains the safety net.
    }
  };
  return () => socket.close();
}

export async function exportDevConsoleRequests(
  format: "csv" | "json"
): Promise<{ format: string; content: string }> {
  return merGet(`/platform/dev-console/requests/export?format=${format}`);
}
