import {
  getAccessToken,
  MER_API_URL,
  merApi,
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
} from "./api";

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
  memory?: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
  traceBuffer?: { size: number; capacity: number };
  eventLoopLagMs?: number;
  database?: {
    configured: boolean;
    connected: boolean;
    persistedTraces: number | null;
    ok: boolean;
    latencyMs: number | null;
    error: string | null;
  };
  routeCount: number;
  moduleCount: number;
  requestsSeen: number;
  healthPath: string;
  restart?: {
    allowed: boolean;
    cooldownMs: number;
    cooldownRemainingMs: number;
    lastRequestedAt: number | null;
  };
  alertSettings?: {
    source: "database" | "default";
    settings: DevConsoleAlertSettings;
  };
  retention?: {
    days: number;
    lastCleanupAt: number | null;
    lastDeleted: number | null;
    batchLimit: number;
  };
}

export interface DevConsoleRestartResult {
  restarting: boolean;
  requestedAt: number;
  delayMs: number;
  cooldownMs: number;
  uptimeSeconds: number;
}

/** Restart the API service (platform manage; explicit confirm). */
export async function restartDevConsoleService(): Promise<DevConsoleRestartResult> {
  return merPost(`/platform/dev-console/restart`, { confirm: true });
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
  // Smart-insights enrichment (absent on WebSocket ticks, which only
  // carry the live rollups above).
  windowHours?: number;
  granularity?: "minute" | "hour" | "day";
  source?: "database" | "memory";
  generatedAt?: number;
  sampleSize?: number;
  history?: {
    bucketStart: number;
    total: number;
    errors: number;
    avgMs: number;
    p95Ms: number;
  }[];
  routeHealth?: {
    method: string;
    path: string;
    module: string | null;
    count: number;
    errors: number;
    errorRatePercent: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
    lastStatus: number;
    lastAt: number;
  }[];
  diagnostics?: {
    errorClusters: {
      method: string;
      path: string;
      status: number;
      count: number;
      lastAt: number;
    }[];
    unusedRoutes: {
      count: number;
      sample: { method: string; path: string; module: string }[];
    };
    publicRoutes: {
      count: number;
      sample: { method: string; path: string; module: string }[];
    };
    duplicateRoutes?: {
      count: number;
      sample: { method: string; path: string; count: number; modules: string[] }[];
    };
    permissionlessRoutes?: {
      count: number;
      sample: { method: string; path: string; module: string }[];
    };
    routesByMethod?: Record<string, number>;
    statusFacets?: {
      classes: Record<string, number>;
      topStatuses: { status: number; count: number }[];
    };
    crudCoverage: { module: string; present: string[]; missing: string[] }[];
    slowRegressions: {
      method: string;
      path: string;
      previousP95Ms: number;
      recentP95Ms: number;
      deltaPercent: number;
      previousCount: number;
      recentCount: number;
    }[];
  };
}

export async function getDevConsoleInsights(
  windowHours = 24
): Promise<DevConsoleInsights> {
  return merGet<DevConsoleInsights>(`/platform/dev-console/insights`, {
    params: { windowHours },
  });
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

// ── Saved collections (dev-console own database) ────────────────────

export interface DevConsoleSavedRequest {
  name: string;
  method: string;
  path: string;
  query: string;
  body: unknown;
  expectedStatus: number | null;
  pathValues: Record<string, string>;
}

export interface DevConsoleCollection {
  id: string;
  name: string;
  requests: DevConsoleSavedRequest[];
  createdAt: string;
  updatedAt: string;
}

export async function listDevConsoleCollections(): Promise<{
  items: DevConsoleCollection[];
  total: number;
}> {
  return merGet(`/platform/dev-console/collections`);
}

export async function createDevConsoleCollection(input: {
  name: string;
  requests: DevConsoleSavedRequest[];
}): Promise<DevConsoleCollection> {
  return merPost(`/platform/dev-console/collections`, input);
}

export async function replaceDevConsoleCollection(
  id: string,
  input: { name: string; requests: DevConsoleSavedRequest[] }
): Promise<DevConsoleCollection> {
  return merPut(`/platform/dev-console/collections/${id}`, input);
}

export async function patchDevConsoleCollection(
  id: string,
  input: { name?: string; requests?: DevConsoleSavedRequest[] }
): Promise<DevConsoleCollection> {
  return merPatch(`/platform/dev-console/collections/${id}`, input);
}

export async function deleteDevConsoleCollection(
  id: string
): Promise<{ deleted: boolean; id: string }> {
  return merDelete(`/platform/dev-console/collections/${id}`);
}

// ── Audit trail (tenant-scoped; orgId required) ─────────────────────

export interface DevConsoleAuditItem {
  id: string;
  timestamp: number;
  actorId: string;
  actorName: string | null;
  action: string;
  module: string | null;
  objectType: string;
  objectId: string;
  objectName: string | null;
  source: string | null;
  result: string | null;
  requestId: string | null;
  changedFields: string[];
}

export async function listDevConsoleAudit(query: {
  orgId: string;
  module?: string;
  action?: string;
  from?: string;
  to?: string;
  requestId?: string;
  limit?: number;
}): Promise<{
  orgId: string;
  total: number;
  items: DevConsoleAuditItem[];
  trace: DevConsoleRequest | null;
}> {
  return merGet(`/platform/dev-console/audit`, { params: { ...query } });
}

// ── Alert settings + trace retention (own database) ─────────────────

export interface DevConsoleAlertSettings {
  errorRateWarnPercent: number;
  errorRateCriticalPercent: number;
  p95WarnMs: number;
  p95CriticalMs: number;
  routeFailRatePercent: number;
  trafficSpikeMultiplier: number;
  minRequests: number;
  retentionDays: number;
  enabled: {
    errorRate: boolean;
    latency: boolean;
    failingRoute: boolean;
    trafficSpike: boolean;
  };
}

export interface DevConsoleAlertSettingsResult {
  settings: DevConsoleAlertSettings;
  source: "database" | "default";
  defaults?: DevConsoleAlertSettings;
  reset?: boolean;
}

export async function getDevConsoleAlertSettings(): Promise<DevConsoleAlertSettingsResult> {
  return merGet(`/platform/dev-console/alert-settings`);
}

export async function replaceDevConsoleAlertSettings(
  settings: DevConsoleAlertSettings
): Promise<DevConsoleAlertSettingsResult> {
  return merPut(`/platform/dev-console/alert-settings`, settings);
}

export async function resetDevConsoleAlertSettings(): Promise<DevConsoleAlertSettingsResult> {
  return merDelete(`/platform/dev-console/alert-settings`);
}

export interface DevConsoleCleanupResult {
  dryRun: boolean;
  retentionDays: number;
  cutoffAt: number;
  wouldDelete: number;
  deleted: number;
  remaining: number;
  batchLimit: number;
}

export async function cleanupDevConsoleTraces(input: {
  dryRun: boolean;
  retentionDays?: number;
}): Promise<DevConsoleCleanupResult> {
  return merPost(`/platform/dev-console/traces/cleanup`, input);
}
