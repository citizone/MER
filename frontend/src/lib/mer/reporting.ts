import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// reporting-alerts API surface (frontend Phase 6 — FE-15).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// reporting-alerts/domain/reporting-alerts.ts): the module owns no
// business data — report definitions, runs, scheduled deliveries,
// alert rules/instances, metric snapshots and purchase suggestions
// are computed on demand through the owning modules' public services,
// and every artefact keeps its source references for drill-back.
//
// ─────────────────────────────────────────────────────────────────────────────

export type MetricKey =
  | "sales.total"
  | "sales.orders"
  | "sales.vat"
  | "inventory.availableUnits"
  | "inventory.lowStockCount"
  | "ledger.balance"
  | "purchasing.openOrders"
  | "purchasing.openValue";

export const METRIC_KEYS: MetricKey[] = [
  "sales.total",
  "sales.orders",
  "sales.vat",
  "inventory.availableUnits",
  "inventory.lowStockCount",
  "ledger.balance",
  "purchasing.openOrders",
  "purchasing.openValue",
];

export interface ReportDefinition {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  /** Locale key for system-seeded names; absent for user names. */
  nameKey?: string;
  category: string;
  metric: MetricKey;
  warehouseId?: string;
  accountCode?: string;
  windowDays: number;
  dashboard: boolean;
  active: boolean;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReportBreakdownRow {
  key: string;
  value: number;
}

export interface ReportRun {
  id: string;
  tenantId: string;
  definitionId: string;
  metric: MetricKey;
  from: number;
  to: number;
  value: number;
  breakdown: ReportBreakdownRow[];
  sourceRefs: string[];
  csv: string;
  correlationId: string;
  createdBy?: string;
  createdAt: number;
}

export type ReportChannel = "in-app" | "email" | "sms" | "zalo";
export type ScheduleFrequency = "daily" | "weekly";

export interface ScheduleDelivery {
  runId: string;
  at: number;
  delivered: boolean;
  detail?: string;
}

export interface ScheduledReport {
  id: string;
  tenantId: string;
  definitionId: string;
  name: string;
  /** Locale key for system-seeded names; absent for user names. */
  nameKey?: string;
  frequency: ScheduleFrequency;
  channel: ReportChannel;
  recipients: string[];
  nextRunAt: number;
  lastRunId?: string;
  lastDeliveredAt?: number;
  deliveryLog: ScheduleDelivery[];
  active: boolean;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export type AlertOperator = "gt" | "gte" | "lt" | "lte";
export type AlertSeverity = "info" | "warning" | "critical";
export type AlertMode = "threshold" | "anomaly";

export interface AlertRule {
  id: string;
  tenantId: string;
  name: string;
  /** Locale key for system-seeded names; absent for user names. */
  nameKey?: string;
  metric: MetricKey;
  warehouseId?: string;
  accountCode?: string;
  windowDays: number;
  mode: AlertMode;
  operator: AlertOperator;
  threshold: number;
  baselineWindowDays?: number;
  deviationPct?: number;
  severity: AlertSeverity;
  channel: ReportChannel;
  recipients: string[];
  cooldownMinutes: number;
  active: boolean;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export type AlertStatus = "open" | "acknowledged" | "escalated" | "resolved";

export interface AlertHistoryEntry {
  at: number;
  action: string;
  actorId?: string;
  note?: string;
}

export interface AlertInstance {
  id: string;
  tenantId: string;
  ruleId: string;
  dedupeKey: string;
  metric: MetricKey;
  value: number;
  limit: number;
  status: AlertStatus;
  severity: AlertSeverity;
  occurrenceCount: number;
  firstSeenAt: number;
  lastSeenAt: number;
  lastTriggeredAt: number;
  reopenedCount: number;
  assigneeId?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: number;
  escalationLevel: number;
  escalatedAt?: number;
  resolvedAt?: number;
  sourceRefs: string[];
  history: AlertHistoryEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface MetricSnapshot {
  id: string;
  tenantId: string;
  metric: MetricKey;
  warehouseId?: string;
  accountCode?: string;
  from: number;
  to: number;
  value: number;
  computedAt: number;
}

export type PurchaseSuggestionStatus = "open" | "accepted" | "rejected";

export interface PurchaseSuggestion {
  id: string;
  tenantId: string;
  sku: string;
  warehouseId?: string;
  demandUnits: number;
  windowDays: number;
  onHand: number;
  inTransitOnTime: number;
  inTransitLate: number;
  safetyStock: number;
  suggestedQuantity: number;
  explanation: string;
  status: PurchaseSuggestionStatus;
  feedbackNote?: string;
  actualOrderedQuantity?: number;
  decidedBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SuggestionQuality {
  total: number;
  open: number;
  accepted: number;
  rejected: number;
  acceptanceRate: number;
  meanDeviationPct: number;
}

const base = (orgId: string) => `/orgs/${orgId}/reporting`;

export const reportingOrgId = (): string => getDefaultOrgId();

function toPage<T>(
  data: any,
  params: Record<string, unknown> = {}
): PageResult<T> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

// ── Definitions & runs ─────────────────────────────────────────────────────
export async function listDefinitions(
  orgId: string,
  page = 1,
  pageSize = 20,
  q = ""
): Promise<PageResult<ReportDefinition>> {
  return toPage<ReportDefinition>(await merGet<any>(`${base(orgId)}/definitions`, { params: {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  } }), {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  });
}

export async function getDefinition(
  orgId: string,
  definitionId: string
): Promise<ReportDefinition> {
    return merGet<ReportDefinition>(`${base(orgId)}/definitions/${encodeURIComponent(definitionId)}`);
}

export async function createDefinition(
  orgId: string,
  body: Partial<ReportDefinition> & { code: string; name: string; metric: MetricKey }
): Promise<ReportDefinition> {
    return merPost<ReportDefinition>(`${base(orgId)}/definitions`, body);
}

export async function updateDefinition(
  orgId: string,
  definitionId: string,
  body: Partial<ReportDefinition>
): Promise<ReportDefinition> {
    return merPatch<ReportDefinition>(
    `${base(orgId)}/definitions/${encodeURIComponent(definitionId)}`,
    body
  );
}

export async function deleteDefinition(
  orgId: string,
  definitionId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(
    `${base(orgId)}/definitions/${encodeURIComponent(definitionId)}`
  );
}

export async function runReport(
  orgId: string,
  definitionId: string,
  body: { from?: number; to?: number } = {}
): Promise<ReportRun> {
    return merPost<ReportRun>(`${base(orgId)}/reports/${encodeURIComponent(definitionId)}/run`, body);
}

export async function listRuns(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ReportRun>> {
    return toPage<ReportRun>(await merGet<any>(`${base(orgId)}/runs`, { params: { page, pageSize } }), { page, pageSize });
}

export async function getRun(orgId: string, runId: string): Promise<ReportRun> {
    return merGet<ReportRun>(`${base(orgId)}/runs/${encodeURIComponent(runId)}`);
}

export async function listMetrics(orgId: string): Promise<MetricSnapshot[]> {
  const data: any = await merGet<any>(`${base(orgId)}/metrics`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export interface SalesTimeSeriesPoint {
  /** UTC day key, yyyy-mm-dd. */
  date: string;
  revenue: number;
  orders: number;
}

export interface SalesTimeSeries {
  days: number;
  from: number;
  to: number;
  points: SalesTimeSeriesPoint[];
  totalRevenue: number;
  totalOrders: number;
}

/**
 * Read-only daily sales series (reporting metrics/time-series): one
 * point per UTC day, oldest first, returned orders excluded. Writes
 * nothing server-side, so dashboard loads can call it freely.
 */
export async function getSalesTimeSeries(
  orgId: string,
  days = 14
): Promise<SalesTimeSeries> {
  return merGet<SalesTimeSeries>(`${base(orgId)}/metrics/time-series`, {
    params: { days },
  });
}

// ── Chart feed (template_admin report/dashboard components) ────────────────
// categories+series feed ApexCharts line/bar/area/sparkline/heatmap
// directly (options.xaxis.categories + series[{name,data}]);
// labels+series feed donut/pie/radial; kpis feed KPI widgets.

export type ChartGranularity = "day" | "week" | "month" | "quarter" | "year";
export type ChartCompare = "none" | "previous" | "previousYear";
export type ChartMetricKey = "sales.total" | "sales.orders" | "sales.vat";

export interface ChartQuery {
  metrics?: ChartMetricKey[];
  granularity?: ChartGranularity;
  /** yyyy-mm-dd (to inclusive), ISO datetime, or epoch ms. */
  from?: string;
  to?: string;
  compare?: ChartCompare;
  warehouseId?: string;
}

export interface ChartCategory {
  key: string;
  label: string;
  bucketStart: number;
}

export interface ChartSeries {
  key: ChartMetricKey;
  nameKey: string;
  unit: "VND" | "count";
  data: number[];
  compareData: number[] | null;
}

export interface ChartTimeSeries {
  granularity: ChartGranularity;
  timezone: "UTC";
  range: { from: number; to: number };
  compareRange: { from: number; to: number } | null;
  categories: ChartCategory[];
  series: ChartSeries[];
  totals: Partial<
    Record<
      ChartMetricKey,
      {
        value: number;
        compareValue: number | null;
        delta: number | null;
        deltaPercent: number | null;
      }
    >
  >;
}

export async function getChartTimeSeries(
  orgId: string,
  query: ChartQuery = {}
): Promise<ChartTimeSeries> {
  return merGet<ChartTimeSeries>(`${base(orgId)}/charts/time-series`, {
    params: { ...query, metrics: query.metrics?.join(",") },
  });
}

export interface ChartBreakdown {
  metric: ChartMetricKey;
  groupBy: "paymentMethod" | "warehouse" | "status";
  unit: "VND" | "count";
  range: { from: number; to: number };
  compareRange: { from: number; to: number } | null;
  labels: string[];
  series: number[];
  total: number;
  items: {
    key: string;
    value: number;
    percent: number;
    compareValue: number | null;
    deltaPercent: number | null;
  }[];
}

export async function getChartBreakdown(
  orgId: string,
  query: Omit<ChartQuery, "metrics" | "granularity"> & {
    metric?: ChartMetricKey;
    groupBy?: ChartBreakdown["groupBy"];
    limit?: number;
  } = {}
): Promise<ChartBreakdown> {
  return merGet<ChartBreakdown>(`${base(orgId)}/charts/breakdown`, {
    params: { ...query },
  });
}

export interface ChartKpis {
  granularity: ChartGranularity;
  timezone: "UTC";
  range: { from: number; to: number };
  compareRange: { from: number; to: number } | null;
  categories: ChartCategory[];
  items: {
    key: ChartMetricKey;
    nameKey: string;
    unit: "VND" | "count";
    value: number;
    compareValue: number | null;
    delta: number | null;
    deltaPercent: number | null;
    sparkline: number[];
  }[];
}

export async function getChartKpis(
  orgId: string,
  query: ChartQuery = {}
): Promise<ChartKpis> {
  return merGet<ChartKpis>(`${base(orgId)}/charts/kpis`, {
    params: { ...query, metrics: query.metrics?.join(",") },
  });
}

// ── Schedules ──────────────────────────────────────────────────────────────
export async function listSchedules(
  orgId: string,
  page = 1,
  pageSize = 20,
  q = ""
): Promise<PageResult<ScheduledReport>> {
  return toPage<ScheduledReport>(await merGet<any>(`${base(orgId)}/schedules`, { params: {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  } }), {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  });
}

export async function createSchedule(
  orgId: string,
  body: Partial<ScheduledReport> & { definitionId: string; name: string }
): Promise<ScheduledReport> {
    return merPost<ScheduledReport>(`${base(orgId)}/schedules`, body);
}

export async function updateSchedule(
  orgId: string,
  scheduleId: string,
  body: Partial<ScheduledReport>
): Promise<ScheduledReport> {
    return merPatch<ScheduledReport>(`${base(orgId)}/schedules/${encodeURIComponent(scheduleId)}`, body);
}

export async function deleteSchedule(
  orgId: string,
  scheduleId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/schedules/${encodeURIComponent(scheduleId)}`);
}

export async function runDueSchedules(
  orgId: string
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/schedules/run-due`, {});
}

// ── Alert rules & instances ────────────────────────────────────────────────
export async function listAlertRules(
  orgId: string,
  page = 1,
  pageSize = 20,
  q = ""
): Promise<PageResult<AlertRule>> {
  return toPage<AlertRule>(await merGet<any>(`${base(orgId)}/alert-rules`, { params: {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  } }), {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  });
}

export async function createAlertRule(
  orgId: string,
  body: Partial<AlertRule> & { name: string; metric: MetricKey }
): Promise<AlertRule> {
    return merPost<AlertRule>(`${base(orgId)}/alert-rules`, body);
}

export async function updateAlertRule(
  orgId: string,
  ruleId: string,
  body: Partial<AlertRule>
): Promise<AlertRule> {
    return merPatch<AlertRule>(`${base(orgId)}/alert-rules/${encodeURIComponent(ruleId)}`, body);
}

export async function deleteAlertRule(
  orgId: string,
  ruleId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/alert-rules/${encodeURIComponent(ruleId)}`);
}

export async function evaluateAlerts(
  orgId: string
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(`${base(orgId)}/alerts/evaluate`, {});
}

export async function listAlertInstances(
  orgId: string,
  filter: { status?: AlertStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AlertInstance>> {
    return toPage<AlertInstance>(await merGet<any>(`${base(orgId)}/alerts/instances`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

async function instanceAction(
  orgId: string,
  instanceId: string,
  action: "acknowledge" | "escalate" | "resolve",
  body: { assigneeId?: string; note?: string }
): Promise<AlertInstance> {
    return merPost<AlertInstance>(
    `${base(orgId)}/alerts/instances/${encodeURIComponent(instanceId)}/${encodeURIComponent(action)}`,
    body
  );
}

export const acknowledgeAlert = (
  orgId: string,
  instanceId: string,
  body: { assigneeId?: string; note?: string } = {}
) => instanceAction(orgId, instanceId, "acknowledge", body);
export const escalateAlert = (
  orgId: string,
  instanceId: string,
  body: { note?: string } = {}
) => instanceAction(orgId, instanceId, "escalate", body);
export const resolveAlert = (
  orgId: string,
  instanceId: string,
  body: { note?: string } = {}
) => instanceAction(orgId, instanceId, "resolve", body);

// ── Purchase suggestions ───────────────────────────────────────────────────
export async function listPurchaseSuggestions(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseSuggestion>> {
    return toPage<PurchaseSuggestion>(await merGet<any>(`${base(orgId)}/purchase-suggestions`, { params: {
    page,
    pageSize,
  } }), {
    page,
    pageSize,
  });
}

export async function suggestionFeedback(
  orgId: string,
  suggestionId: string,
  body: {
    status: "accepted" | "rejected";
    note?: string;
    actualOrderedQuantity?: number;
  }
): Promise<PurchaseSuggestion> {
    return merPost<PurchaseSuggestion>(
    `${base(orgId)}/purchase-suggestions/${encodeURIComponent(suggestionId)}/feedback`,
    {
      decision: body.status,
      note: body.note,
      actualOrderedQuantity: body.actualOrderedQuantity,
    }
  );
}

export async function getSuggestionQuality(
  orgId: string
): Promise<SuggestionQuality> {
  return merGet<SuggestionQuality>(`${base(orgId)}/suggestion-quality`);
}

// ── Digests, alert tasks, revenue root-cause ───────────────────────────────

export interface ReportDigest {
  id: string;
  tenantId: string;
  windowDays: number;
  channel: ReportChannel;
  recipients: string[];
  deliveryStatus: "in-app-ready" | "queued";
  subject: string;
  subjectKey?: string;
  subjectParams?: Record<string, string | number>;
  body: string;
  bodyLines?: { key: string; params: Record<string, string | number>; text: string }[];
  metrics: { metric: string; value: number }[];
  openAlerts: number;
  criticalAlerts: number;
  createdAt: number;
}

export async function listDigests(orgId: string): Promise<ReportDigest[]> {
  const data: any = await merGet<any>(`${base(orgId)}/digests`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function runDigest(
  orgId: string,
  body: { windowDays?: number; channel?: ReportChannel; recipients?: string[] } = {}
): Promise<ReportDigest> {
  return merPost<ReportDigest>(`${base(orgId)}/digests/run`, body);
}

export type AlertTaskStatus = "open" | "done" | "overdue";

export interface AlertTask {
  id: string;
  tenantId: string;
  alertInstanceId: string;
  assigneeId: string;
  dueAt: number;
  status: AlertTaskStatus;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export async function listAlertTasks(
  orgId: string,
  filter: { status?: AlertTaskStatus } = {}
): Promise<AlertTask[]> {
  const data: any = await merGet<any>(`${base(orgId)}/alert-tasks`, {
    params: filter,
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function assignAlertTask(
  orgId: string,
  instanceId: string,
  body: { assigneeId: string; dueAt: number; note?: string }
): Promise<{ task: AlertTask; alert: AlertInstance }> {
  return merPost<{ task: AlertTask; alert: AlertInstance }>(
    `${base(orgId)}/alerts/instances/${instanceId}/assign`,
    body
  );
}

export async function completeAlertTask(
  orgId: string,
  taskId: string
): Promise<AlertTask> {
  return merPost<AlertTask>(`${base(orgId)}/alert-tasks/${encodeURIComponent(taskId)}/complete`, {});
}

export interface RevenueWindow {
  from: number;
  to: number;
  revenue: number;
  orders: number;
  averageOrderValue: number;
}

export interface RevenueDimensionRow {
  key: string;
  current: number;
  previous: number;
  delta: number;
  contributionPct: number;
}

export interface RevenueRootCause {
  windowDays: number;
  current: RevenueWindow;
  previous: RevenueWindow;
  delta: number;
  deltaPct: number | null;
  direction: "up" | "down" | "flat";
  topDriver?: { dimension: string } & RevenueDimensionRow;
  dimensions: { dimension: string; rows: RevenueDimensionRow[] }[];
  generatedAt: number;
}

export async function getRevenueRootCause(
  orgId: string,
  windowDays = 7
): Promise<RevenueRootCause> {
  return merGet<RevenueRootCause>(`${base(orgId)}/revenue/root-cause`, {
    params: { windowDays },
  });
}
