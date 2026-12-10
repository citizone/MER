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

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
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

const DEF1 = "rd111111-1111-4111-8111-111111111111";
const RUN1 = "rr111111-1111-4111-8111-111111111111";
const SCH1 = "rs111111-1111-4111-8111-111111111111";
const RUL1 = "ra111111-1111-4111-8111-111111111111";
const INS1 = "ai111111-1111-4111-8111-111111111111";
const SUG1 = "ps111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── Definitions & runs ─────────────────────────────────────────────────────
export async function listDefinitions(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ReportDefinition>> {
    return pageOf<ReportDefinition>(`${base(orgId)}/definitions`, { page, pageSize });
}

export async function getDefinition(
  orgId: string,
  definitionId: string
): Promise<ReportDefinition> {
    return merGet<ReportDefinition>(`${base(orgId)}/definitions/${definitionId}`);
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
    `${base(orgId)}/definitions/${definitionId}`,
    body
  );
}

export async function deleteDefinition(
  orgId: string,
  definitionId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(
    `${base(orgId)}/definitions/${definitionId}`
  );
}

export async function runReport(
  orgId: string,
  definitionId: string,
  body: { from?: number; to?: number } = {}
): Promise<ReportRun> {
    return merPost<ReportRun>(`${base(orgId)}/reports/${definitionId}/run`, body);
}

export async function listRuns(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ReportRun>> {
    return pageOf<ReportRun>(`${base(orgId)}/runs`, { page, pageSize });
}

export async function getRun(orgId: string, runId: string): Promise<ReportRun> {
    return merGet<ReportRun>(`${base(orgId)}/runs/${runId}`);
}

export async function listMetrics(orgId: string): Promise<MetricSnapshot[]> {
    const data: any = await merGet<any>(`${base(orgId)}/metrics`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Schedules ──────────────────────────────────────────────────────────────
export async function listSchedules(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ScheduledReport>> {
    return pageOf<ScheduledReport>(`${base(orgId)}/schedules`, { page, pageSize });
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
    return merPatch<ScheduledReport>(`${base(orgId)}/schedules/${scheduleId}`, body);
}

export async function deleteSchedule(
  orgId: string,
  scheduleId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/schedules/${scheduleId}`);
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
  pageSize = 20
): Promise<PageResult<AlertRule>> {
    return pageOf<AlertRule>(`${base(orgId)}/alert-rules`, { page, pageSize });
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
    return merPatch<AlertRule>(`${base(orgId)}/alert-rules/${ruleId}`, body);
}

export async function deleteAlertRule(
  orgId: string,
  ruleId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/alert-rules/${ruleId}`);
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
    return pageOf<AlertInstance>(`${base(orgId)}/alerts/instances`, {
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
    `${base(orgId)}/alerts/instances/${instanceId}/${action}`,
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
    return pageOf<PurchaseSuggestion>(`${base(orgId)}/purchase-suggestions`, {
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
    `${base(orgId)}/purchase-suggestions/${suggestionId}/feedback`,
    body
  );
}

export async function getSuggestionQuality(
  orgId: string
): Promise<SuggestionQuality> {
    return merGet<SuggestionQuality>(`${base(orgId)}/suggestion-quality`);
}
