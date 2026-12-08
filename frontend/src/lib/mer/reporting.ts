import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const DEF1 = "rd111111-1111-4111-8111-111111111111";
const RUN1 = "rr111111-1111-4111-8111-111111111111";
const SCH1 = "rs111111-1111-4111-8111-111111111111";
const RUL1 = "ra111111-1111-4111-8111-111111111111";
const INS1 = "ai111111-1111-4111-8111-111111111111";
const SUG1 = "ps111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockDefinitions: ReportDefinition[] = [
  {
    id: DEF1,
    tenantId: "mock",
    code: "RPT-SALES-DAILY",
    name: "Doanh thu theo ngày",
    category: "sales",
    metric: "sales.total",
    windowDays: 7,
    dashboard: true,
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockRuns: ReportRun[] = [
  {
    id: RUN1,
    tenantId: "mock",
    definitionId: DEF1,
    metric: "sales.total",
    from: T0 - 7 * 86400000,
    to: T0,
    value: 482500000,
    breakdown: [
      { key: "2026-12-02", value: 65200000 },
      { key: "2026-12-03", value: 71800000 },
      { key: "2026-12-04", value: 69400000 },
    ],
    sourceRefs: ["order-1001", "order-1002"],
    csv: "key,value\n2026-12-02,65200000",
    correlationId: "corr-mock-run",
    createdAt: T0,
  },
];

let mockSchedules: ScheduledReport[] = [
  {
    id: SCH1,
    tenantId: "mock",
    definitionId: DEF1,
    name: "Gửi doanh thu mỗi sáng",
    frequency: "daily",
    channel: "email",
    recipients: ["chu.cuahang@mer.shop"],
    nextRunAt: T0 + 86400000,
    deliveryLog: [],
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockRules: AlertRule[] = [
  {
    id: RUL1,
    tenantId: "mock",
    name: "Tồn kho sắp hết",
    metric: "inventory.lowStockCount",
    windowDays: 1,
    mode: "threshold",
    operator: "gt",
    threshold: 10,
    severity: "warning",
    channel: "in-app",
    recipients: [],
    cooldownMinutes: 240,
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockInstances: AlertInstance[] = [
  {
    id: INS1,
    tenantId: "mock",
    ruleId: RUL1,
    dedupeKey: `${RUL1}:inventory.lowStockCount`,
    metric: "inventory.lowStockCount",
    value: 14,
    limit: 10,
    status: "open",
    severity: "warning",
    occurrenceCount: 3,
    firstSeenAt: T0 - 86400000,
    lastSeenAt: T0,
    lastTriggeredAt: T0,
    reopenedCount: 0,
    escalationLevel: 0,
    sourceRefs: ["balance-DT-XIAOMI-14"],
    history: [{ at: T0, action: "triggered" }],
    createdAt: T0 - 86400000,
    updatedAt: T0,
  },
];

let mockSuggestions: PurchaseSuggestion[] = [
  {
    id: SUG1,
    tenantId: "mock",
    sku: "DT-XIAOMI-14",
    demandUnits: 42,
    windowDays: 14,
    onHand: 8,
    inTransitOnTime: 10,
    inTransitLate: 0,
    safetyStock: 6,
    suggestedQuantity: 30,
    explanation: "Nhu cầu 42 − tồn 8 − đang về đúng hạn 10 + an toàn 6 = 30.",
    status: "open",
    createdAt: T0,
    updatedAt: T0,
  },
];

const mockMetrics: MetricSnapshot[] = METRIC_KEYS.map((metric, i) => ({
  id: `ms-${metric}`,
  tenantId: "mock",
  metric,
  from: T0 - 86400000,
  to: T0,
  value: [482500000, 137, 44200000, 12840, 14, 1250000000, 5, 96400000][i],
  computedAt: T0,
}));

// ── Definitions & runs ─────────────────────────────────────────────────────
export async function listDefinitions(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ReportDefinition>> {
  if (USE_MOCK) return mockDelay(mockPage(mockDefinitions, page, pageSize));
  return pageOf<ReportDefinition>(`${base(orgId)}/definitions`, { page, pageSize });
}

export async function getDefinition(
  orgId: string,
  definitionId: string
): Promise<ReportDefinition> {
  if (USE_MOCK) {
    return mockDelay(
      mockDefinitions.find(d => d.id === definitionId) ?? mockDefinitions[0]
    );
  }
  return merGet<ReportDefinition>(`${base(orgId)}/definitions/${definitionId}`);
}

export async function createDefinition(
  orgId: string,
  body: Partial<ReportDefinition> & { code: string; name: string; metric: MetricKey }
): Promise<ReportDefinition> {
  if (USE_MOCK) {
    const d: ReportDefinition = {
      id: `rd${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      category: "sales",
      windowDays: 7,
      dashboard: false,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as ReportDefinition;
    mockDefinitions = [d, ...mockDefinitions];
    return mockDelay(d);
  }
  return merPost<ReportDefinition>(`${base(orgId)}/definitions`, body);
}

export async function updateDefinition(
  orgId: string,
  definitionId: string,
  body: Partial<ReportDefinition>
): Promise<ReportDefinition> {
  if (USE_MOCK) {
    const d = mockDefinitions.find(x => x.id === definitionId) ?? mockDefinitions[0];
    Object.assign(d, body, { updatedAt: Date.now() });
    return mockDelay(d);
  }
  return merPatch<ReportDefinition>(
    `${base(orgId)}/definitions/${definitionId}`,
    body
  );
}

export async function deleteDefinition(
  orgId: string,
  definitionId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockDefinitions = mockDefinitions.filter(d => d.id !== definitionId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(
    `${base(orgId)}/definitions/${definitionId}`
  );
}

export async function runReport(
  orgId: string,
  definitionId: string,
  body: { from?: number; to?: number } = {}
): Promise<ReportRun> {
  if (USE_MOCK) {
    const run: ReportRun = {
      ...mockRuns[0],
      id: `rr${Math.floor(Math.random() * 1e6)}`,
      definitionId,
      createdAt: Date.now(),
    };
    mockRuns = [run, ...mockRuns];
    return mockDelay(run);
  }
  return merPost<ReportRun>(`${base(orgId)}/reports/${definitionId}/run`, body);
}

export async function listRuns(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ReportRun>> {
  if (USE_MOCK) return mockDelay(mockPage(mockRuns, page, pageSize));
  return pageOf<ReportRun>(`${base(orgId)}/runs`, { page, pageSize });
}

export async function getRun(orgId: string, runId: string): Promise<ReportRun> {
  if (USE_MOCK) {
    return mockDelay(mockRuns.find(r => r.id === runId) ?? mockRuns[0]);
  }
  return merGet<ReportRun>(`${base(orgId)}/runs/${runId}`);
}

export async function listMetrics(orgId: string): Promise<MetricSnapshot[]> {
  if (USE_MOCK) return mockDelay(mockMetrics);
  const data: any = await merGet<any>(`${base(orgId)}/metrics`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

// ── Schedules ──────────────────────────────────────────────────────────────
export async function listSchedules(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ScheduledReport>> {
  if (USE_MOCK) return mockDelay(mockPage(mockSchedules, page, pageSize));
  return pageOf<ScheduledReport>(`${base(orgId)}/schedules`, { page, pageSize });
}

export async function createSchedule(
  orgId: string,
  body: Partial<ScheduledReport> & { definitionId: string; name: string }
): Promise<ScheduledReport> {
  if (USE_MOCK) {
    const s: ScheduledReport = {
      id: `rs${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      frequency: "daily",
      channel: "email",
      recipients: [],
      nextRunAt: Date.now() + 86400000,
      deliveryLog: [],
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as ScheduledReport;
    mockSchedules = [s, ...mockSchedules];
    return mockDelay(s);
  }
  return merPost<ScheduledReport>(`${base(orgId)}/schedules`, body);
}

export async function updateSchedule(
  orgId: string,
  scheduleId: string,
  body: Partial<ScheduledReport>
): Promise<ScheduledReport> {
  if (USE_MOCK) {
    const s = mockSchedules.find(x => x.id === scheduleId) ?? mockSchedules[0];
    Object.assign(s, body, { updatedAt: Date.now() });
    return mockDelay(s);
  }
  return merPatch<ScheduledReport>(`${base(orgId)}/schedules/${scheduleId}`, body);
}

export async function deleteSchedule(
  orgId: string,
  scheduleId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockSchedules = mockSchedules.filter(s => s.id !== scheduleId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/schedules/${scheduleId}`);
}

export async function runDueSchedules(
  orgId: string
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ processed: 1 });
  return merPost<Record<string, unknown>>(`${base(orgId)}/schedules/run-due`, {});
}

// ── Alert rules & instances ────────────────────────────────────────────────
export async function listAlertRules(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AlertRule>> {
  if (USE_MOCK) return mockDelay(mockPage(mockRules, page, pageSize));
  return pageOf<AlertRule>(`${base(orgId)}/alert-rules`, { page, pageSize });
}

export async function createAlertRule(
  orgId: string,
  body: Partial<AlertRule> & { name: string; metric: MetricKey }
): Promise<AlertRule> {
  if (USE_MOCK) {
    const r: AlertRule = {
      id: `ra${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      windowDays: 1,
      mode: "threshold",
      operator: "gt",
      threshold: 0,
      severity: "warning",
      channel: "in-app",
      recipients: [],
      cooldownMinutes: 60,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as AlertRule;
    mockRules = [r, ...mockRules];
    return mockDelay(r);
  }
  return merPost<AlertRule>(`${base(orgId)}/alert-rules`, body);
}

export async function updateAlertRule(
  orgId: string,
  ruleId: string,
  body: Partial<AlertRule>
): Promise<AlertRule> {
  if (USE_MOCK) {
    const r = mockRules.find(x => x.id === ruleId) ?? mockRules[0];
    Object.assign(r, body, { updatedAt: Date.now() });
    return mockDelay(r);
  }
  return merPatch<AlertRule>(`${base(orgId)}/alert-rules/${ruleId}`, body);
}

export async function deleteAlertRule(
  orgId: string,
  ruleId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockRules = mockRules.filter(r => r.id !== ruleId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/alert-rules/${ruleId}`);
}

export async function evaluateAlerts(
  orgId: string
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ evaluated: mockRules.length, triggered: 1 });
  return merPost<Record<string, unknown>>(`${base(orgId)}/alerts/evaluate`, {});
}

export async function listAlertInstances(
  orgId: string,
  filter: { status?: AlertStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AlertInstance>> {
  if (USE_MOCK) {
    const all = mockInstances.filter(
      i => !filter.status || i.status === filter.status
    );
    return mockDelay(mockPage(all, page, pageSize));
  }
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
  if (USE_MOCK) {
    const i = mockInstances.find(x => x.id === instanceId) ?? mockInstances[0];
    if (i) {
      i.status =
        action === "acknowledge"
          ? "acknowledged"
          : action === "escalate"
            ? "escalated"
            : "resolved";
      i.history = [...i.history, { at: Date.now(), action }];
    }
    return mockDelay(i);
  }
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
  if (USE_MOCK) return mockDelay(mockPage(mockSuggestions, page, pageSize));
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
  if (USE_MOCK) {
    const s = mockSuggestions.find(x => x.id === suggestionId) ?? mockSuggestions[0];
    if (s) {
      s.status = body.status;
      s.feedbackNote = body.note;
      s.actualOrderedQuantity = body.actualOrderedQuantity;
    }
    return mockDelay(s);
  }
  return merPost<PurchaseSuggestion>(
    `${base(orgId)}/purchase-suggestions/${suggestionId}/feedback`,
    body
  );
}

export async function getSuggestionQuality(
  orgId: string
): Promise<SuggestionQuality> {
  if (USE_MOCK) {
    return mockDelay({
      total: 12,
      open: 5,
      accepted: 5,
      rejected: 2,
      acceptanceRate: 5 / 7,
      meanDeviationPct: 8.4,
    });
  }
  return merGet<SuggestionQuality>(`${base(orgId)}/suggestion-quality`);
}
