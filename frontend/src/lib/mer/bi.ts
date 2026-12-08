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
// bi-budgeting API surface (frontend Phase 6 — FE-15).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// bi-budgeting/domain/bi-budgeting.ts): the KPI dictionary, budgets
// with versions and live variance, what-if scenarios and role
// dashboard widgets. Actuals are never copied into this module —
// variance and KPI values are computed live through the accounting
// ledger and POS services, and every KPI value carries its data
// quality block (freshness / coverage / reconciliation, BI-08).
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type BudgetStatus = "draft" | "active" | "closed";

export interface Budget {
  id: string;
  tenantId: string;
  name: string;
  period: string;
  version: number;
  status: BudgetStatus;
  varianceThresholdPct: number;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BudgetLine {
  id: string;
  tenantId: string;
  budgetId: string;
  accountCode: string;
  category?: string;
  amount: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BudgetWithLines extends Budget {
  lines: BudgetLine[];
}

export interface BudgetVarianceLine {
  accountCode: string;
  category?: string;
  budgetAmount: number;
  actualAmount: number;
  variance: number;
  variancePct: number | null;
  breached: boolean;
}

export interface BudgetVariance {
  budgetId: string;
  period: string;
  lines: BudgetVarianceLine[];
  totalBudget: number;
  totalActual: number;
  totalVariance: number;
  evaluatedAt: number;
}

export interface ScenarioAdjustment {
  accountCode: string;
  deltaPct: number;
}

export interface Scenario {
  id: string;
  tenantId: string;
  budgetId: string;
  name: string;
  revenueGrowthPct: number;
  costGrowthPct: number;
  accountAdjustments: ScenarioAdjustment[];
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export type ScenarioLineBasis = "revenue" | "cost" | "adjustment" | "flat";

export interface ScenarioProjectionLine {
  accountCode: string;
  category?: string;
  baseAmount: number;
  projectedAmount: number;
  appliedPct: number;
  basis: ScenarioLineBasis;
}

export interface ScenarioProjection {
  scenarioId: string;
  budgetId: string;
  period: string;
  lines: ScenarioProjectionLine[];
  totalBase: number;
  totalProjected: number;
  projectedAt: number;
}

export type KpiKind =
  | "ledger.balance"
  | "sales.total"
  | "sales.orders"
  | "inventory.lowStockCount";

export const KPI_KINDS: KpiKind[] = [
  "ledger.balance",
  "sales.total",
  "sales.orders",
  "inventory.lowStockCount",
];

export interface KpiDefinition {
  id: string;
  tenantId: string;
  key: string;
  name: string;
  kind: KpiKind;
  accountCode?: string;
  unit: "VND" | "count";
  target?: number;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface KpiSourceQuality {
  name: string;
  value: number;
  status: "ok" | "unavailable";
}

export interface KpiQuality {
  computedAt: number;
  freshnessMinutes: number;
  coveragePct: number;
  sources: KpiSourceQuality[];
  reconciliation?: {
    sourceValue: number;
    ledgerValue: number;
    difference: number;
    reconciled: boolean;
  };
}

export interface KpiValue {
  key: string;
  period: string;
  value: number;
  previousPeriod: string;
  previousValue: number;
  deltaPct: number | null;
  target?: number;
  quality: KpiQuality;
}

export type DashboardWidgetType = "kpi" | "chart" | "table";

export interface DashboardWidget {
  id: string;
  tenantId: string;
  role: string;
  type: DashboardWidgetType;
  title: string;
  kpiKey?: string;
  budgetId?: string;
  config?: Record<string, unknown>;
  position: number;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/bi`;

export const biOrgId = (): string => getDefaultOrgId();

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
const BGT1 = "bg111111-1111-4111-8111-111111111111";
const SCN1 = "sc111111-1111-4111-8111-111111111111";
const KPI1 = "kp111111-1111-4111-8111-111111111111";
const WDG1 = "wg111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockBudgets: BudgetWithLines[] = [
  {
    id: BGT1,
    tenantId: "mock",
    name: "Ngân sách tháng 12/2026",
    period: "2026-12",
    version: 1,
    status: "active",
    varianceThresholdPct: 10,
    createdAt: T0,
    updatedAt: T0,
    lines: [
      {
        id: "bl1",
        tenantId: "mock",
        budgetId: BGT1,
        accountCode: "511",
        category: "revenue",
        amount: 900000000,
        createdAt: T0,
        updatedAt: T0,
      },
      {
        id: "bl2",
        tenantId: "mock",
        budgetId: BGT1,
        accountCode: "632",
        category: "cost",
        amount: 540000000,
        createdAt: T0,
        updatedAt: T0,
      },
    ],
  },
];

let mockScenarios: Scenario[] = [
  {
    id: SCN1,
    tenantId: "mock",
    budgetId: BGT1,
    name: "Tăng trưởng lạc quan",
    revenueGrowthPct: 15,
    costGrowthPct: 8,
    accountAdjustments: [],
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockKpis: KpiDefinition[] = [
  {
    id: KPI1,
    tenantId: "mock",
    key: "revenue",
    name: "Doanh thu tháng",
    kind: "sales.total",
    unit: "VND",
    target: 900000000,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockWidgets: DashboardWidget[] = [
  {
    id: WDG1,
    tenantId: "mock",
    role: "owner",
    type: "kpi",
    title: "Doanh thu tháng",
    kpiKey: "revenue",
    position: 1,
    createdAt: T0,
    updatedAt: T0,
  },
];

// ── Budgets ────────────────────────────────────────────────────────────────
export async function listBudgets(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<Budget>> {
  if (USE_MOCK) return mockDelay(mockPage(mockBudgets, page, pageSize));
  return pageOf<Budget>(`${base(orgId)}/budgets`, { page, pageSize });
}

export async function getBudget(
  orgId: string,
  budgetId: string
): Promise<BudgetWithLines> {
  if (USE_MOCK) {
    return mockDelay(mockBudgets.find(b => b.id === budgetId) ?? mockBudgets[0]);
  }
  return merGet<BudgetWithLines>(`${base(orgId)}/budgets/${budgetId}`);
}

export async function createBudget(
  orgId: string,
  body: { name: string; period: string; varianceThresholdPct?: number }
): Promise<Budget> {
  if (USE_MOCK) {
    const b: BudgetWithLines = {
      id: `bg${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      name: body.name,
      period: body.period,
      version: 1,
      status: "draft",
      varianceThresholdPct: body.varianceThresholdPct ?? 10,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      lines: [],
    };
    mockBudgets = [b, ...mockBudgets];
    return mockDelay(b);
  }
  return merPost<Budget>(`${base(orgId)}/budgets`, body);
}

export async function updateBudget(
  orgId: string,
  budgetId: string,
  body: Partial<Budget>
): Promise<Budget> {
  if (USE_MOCK) {
    const b = mockBudgets.find(x => x.id === budgetId) ?? mockBudgets[0];
    Object.assign(b, body, { updatedAt: Date.now() });
    return mockDelay(b);
  }
  return merPatch<Budget>(`${base(orgId)}/budgets/${budgetId}`, body);
}

export async function deleteBudget(
  orgId: string,
  budgetId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockBudgets = mockBudgets.filter(b => b.id !== budgetId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/budgets/${budgetId}`);
}

export async function addBudgetLine(
  orgId: string,
  budgetId: string,
  body: { accountCode: string; amount: number; category?: string; note?: string }
): Promise<BudgetLine> {
  if (USE_MOCK) {
    const line: BudgetLine = {
      id: `bl${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      budgetId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    const b = mockBudgets.find(x => x.id === budgetId);
    if (b) b.lines = [...b.lines, line];
    return mockDelay(line);
  }
  return merPost<BudgetLine>(`${base(orgId)}/budgets/${budgetId}/lines`, body);
}

export async function getBudgetVariance(
  orgId: string,
  budgetId: string
): Promise<BudgetVariance> {
  if (USE_MOCK) {
    const b = mockBudgets.find(x => x.id === budgetId) ?? mockBudgets[0];
    const lines: BudgetVarianceLine[] = b.lines.map(l => {
      const actual = Math.round(l.amount * 0.93);
      return {
        accountCode: l.accountCode,
        category: l.category,
        budgetAmount: l.amount,
        actualAmount: actual,
        variance: actual - l.amount,
        variancePct: Math.round(((actual - l.amount) / l.amount) * 1000) / 10,
        breached: false,
      };
    });
    return mockDelay({
      budgetId: b.id,
      period: b.period,
      lines,
      totalBudget: lines.reduce((n, l) => n + l.budgetAmount, 0),
      totalActual: lines.reduce((n, l) => n + l.actualAmount, 0),
      totalVariance: lines.reduce((n, l) => n + l.variance, 0),
      evaluatedAt: Date.now(),
    });
  }
  return merGet<BudgetVariance>(`${base(orgId)}/budgets/${budgetId}/variance`);
}

// ── Scenarios ──────────────────────────────────────────────────────────────
export async function listScenarios(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<Scenario>> {
  if (USE_MOCK) return mockDelay(mockPage(mockScenarios, page, pageSize));
  return pageOf<Scenario>(`${base(orgId)}/scenarios`, { page, pageSize });
}

export async function getScenario(
  orgId: string,
  scenarioId: string
): Promise<Scenario> {
  if (USE_MOCK) {
    return mockDelay(mockScenarios.find(s => s.id === scenarioId) ?? mockScenarios[0]);
  }
  return merGet<Scenario>(`${base(orgId)}/scenarios/${scenarioId}`);
}

export async function createScenario(
  orgId: string,
  body: Partial<Scenario> & { budgetId: string; name: string }
): Promise<Scenario> {
  if (USE_MOCK) {
    const s: Scenario = {
      id: `sc${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      revenueGrowthPct: 0,
      costGrowthPct: 0,
      accountAdjustments: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as Scenario;
    mockScenarios = [s, ...mockScenarios];
    return mockDelay(s);
  }
  return merPost<Scenario>(`${base(orgId)}/scenarios`, body);
}

export async function deleteScenario(
  orgId: string,
  scenarioId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockScenarios = mockScenarios.filter(s => s.id !== scenarioId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/scenarios/${scenarioId}`);
}

export async function projectScenario(
  orgId: string,
  scenarioId: string
): Promise<ScenarioProjection> {
  if (USE_MOCK) {
    const s = mockScenarios.find(x => x.id === scenarioId) ?? mockScenarios[0];
    const b = mockBudgets.find(x => x.id === s.budgetId) ?? mockBudgets[0];
    const lines: ScenarioProjectionLine[] = b.lines.map(l => {
      const revenue = l.accountCode.startsWith("5") || l.accountCode.startsWith("7");
      const pct = revenue ? s.revenueGrowthPct : s.costGrowthPct;
      return {
        accountCode: l.accountCode,
        category: l.category,
        baseAmount: l.amount,
        projectedAmount: Math.round(l.amount * (1 + pct / 100)),
        appliedPct: pct,
        basis: revenue ? "revenue" : "cost",
      };
    });
    return mockDelay({
      scenarioId: s.id,
      budgetId: b.id,
      period: b.period,
      lines,
      totalBase: lines.reduce((n, l) => n + l.baseAmount, 0),
      totalProjected: lines.reduce((n, l) => n + l.projectedAmount, 0),
      projectedAt: Date.now(),
    });
  }
  return merPost<ScenarioProjection>(
    `${base(orgId)}/scenarios/${scenarioId}/project`,
    {}
  );
}

// ── KPI dictionary ─────────────────────────────────────────────────────────
export async function listKpis(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<KpiDefinition>> {
  if (USE_MOCK) return mockDelay(mockPage(mockKpis, page, pageSize));
  return pageOf<KpiDefinition>(`${base(orgId)}/kpis`, { page, pageSize });
}

export async function createKpi(
  orgId: string,
  body: Partial<KpiDefinition> & { key: string; name: string; kind: KpiKind }
): Promise<KpiDefinition> {
  if (USE_MOCK) {
    const k: KpiDefinition = {
      id: `kp${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      unit: "VND",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as KpiDefinition;
    mockKpis = [k, ...mockKpis];
    return mockDelay(k);
  }
  return merPost<KpiDefinition>(`${base(orgId)}/kpis`, body);
}

export async function deleteKpi(
  orgId: string,
  key: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockKpis = mockKpis.filter(k => k.key !== key);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/kpis/${key}`);
}

export async function getKpiValue(
  orgId: string,
  key: string,
  period?: string
): Promise<KpiValue> {
  if (USE_MOCK) {
    return mockDelay({
      key,
      period: period ?? "2026-12",
      value: 836000000,
      previousPeriod: "2026-11",
      previousValue: 792000000,
      deltaPct: 5.6,
      target: 900000000,
      quality: {
        computedAt: Date.now(),
        freshnessMinutes: 0,
        coveragePct: 100,
        sources: [{ name: "pos-sales", value: 836000000, status: "ok" }],
      },
    });
  }
  return merGet<KpiValue>(`${base(orgId)}/kpis/${key}/value`, {
    params: period ? { period } : {},
  });
}

// ── Dashboard widgets ──────────────────────────────────────────────────────
export async function listWidgets(
  orgId: string,
  filter: { role?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DashboardWidget>> {
  if (USE_MOCK) {
    const all = mockWidgets.filter(w => !filter.role || w.role === filter.role);
    return mockDelay(mockPage(all, page, pageSize));
  }
  return pageOf<DashboardWidget>(`${base(orgId)}/widgets`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createWidget(
  orgId: string,
  body: Partial<DashboardWidget> & { role: string; title: string }
): Promise<DashboardWidget> {
  if (USE_MOCK) {
    const w: DashboardWidget = {
      id: `wg${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      type: "kpi",
      position: mockWidgets.length + 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    } as DashboardWidget;
    mockWidgets = [w, ...mockWidgets];
    return mockDelay(w);
  }
  return merPost<DashboardWidget>(`${base(orgId)}/widgets`, body);
}

export async function updateWidget(
  orgId: string,
  widgetId: string,
  body: Partial<DashboardWidget>
): Promise<DashboardWidget> {
  if (USE_MOCK) {
    const w = mockWidgets.find(x => x.id === widgetId) ?? mockWidgets[0];
    Object.assign(w, body, { updatedAt: Date.now() });
    return mockDelay(w);
  }
  return merPatch<DashboardWidget>(`${base(orgId)}/widgets/${widgetId}`, body);
}

export async function deleteWidget(
  orgId: string,
  widgetId: string
): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    mockWidgets = mockWidgets.filter(w => w.id !== widgetId);
    return mockDelay({ deleted: true });
  }
  return merDelete<{ deleted: boolean }>(`${base(orgId)}/widgets/${widgetId}`);
}
