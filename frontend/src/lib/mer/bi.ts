import {
  merDelete,
  merGet,
  merPatch,
  merPost,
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
// ─────────────────────────────────────────────────────────────────────────────

export type BudgetStatus = "draft" | "active" | "closed";

export interface Budget {
  id: string;
  tenantId: string;
  name: string;
  /** Locale key for system-seeded names; absent for user data. */
  nameKey?: string;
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
  /** Locale key for system-seeded categorys; absent for user data. */
  categoryKey?: string;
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
  /** Locale key for system-seeded categorys; absent for user data. */
  categoryKey?: string;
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
  /** Locale key for system-seeded names; absent for user data. */
  nameKey?: string;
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
  /** Locale key for system-seeded categorys; absent for user data. */
  categoryKey?: string;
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
  /** Locale key for system-seeded names; absent for user data. */
  nameKey?: string;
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
  /** Locale key for system-seeded titles; absent for user data. */
  titleKey?: string;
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

// ── Budgets ────────────────────────────────────────────────────────────────
export async function listBudgets(
  orgId: string,
  page = 1,
  pageSize = 20,
  q = ""
): Promise<PageResult<BudgetWithLines>> {
  return toPage<BudgetWithLines>(await merGet<any>(`${base(orgId)}/budgets`, { params: {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  } }), {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  });
}

export async function getBudget(
  orgId: string,
  budgetId: string
): Promise<BudgetWithLines> {
    return merGet<BudgetWithLines>(`${base(orgId)}/budgets/${encodeURIComponent(budgetId)}`);
}

export async function createBudget(
  orgId: string,
  body: { name: string; period: string; varianceThresholdPct?: number }
): Promise<Budget> {
    return merPost<Budget>(`${base(orgId)}/budgets`, body);
}

export async function updateBudget(
  orgId: string,
  budgetId: string,
  body: Partial<Budget>
): Promise<Budget> {
    return merPatch<Budget>(`${base(orgId)}/budgets/${encodeURIComponent(budgetId)}`, body);
}

export async function deleteBudget(
  orgId: string,
  budgetId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/budgets/${encodeURIComponent(budgetId)}`);
}

export async function addBudgetLine(
  orgId: string,
  budgetId: string,
  body: { accountCode: string; amount: number; category?: string; note?: string }
): Promise<BudgetLine> {
    return merPost<BudgetLine>(`${base(orgId)}/budgets/${encodeURIComponent(budgetId)}/lines`, body);
}

export async function getBudgetVariance(
  orgId: string,
  budgetId: string
): Promise<BudgetVariance> {
    return merGet<BudgetVariance>(`${base(orgId)}/budgets/${encodeURIComponent(budgetId)}/variance`);
}

// ── Scenarios ──────────────────────────────────────────────────────────────
export async function listScenarios(
  orgId: string,
  page = 1,
  pageSize = 20,
  q = ""
): Promise<PageResult<Scenario>> {
  return toPage<Scenario>(await merGet<any>(`${base(orgId)}/scenarios`, { params: {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  } }), {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  });
}

export async function updateScenario(
  orgId: string,
  scenarioId: string,
  body: Partial<Scenario>
): Promise<Scenario> {
  return merPatch<Scenario>(`${base(orgId)}/scenarios/${encodeURIComponent(scenarioId)}`, body);
}

export async function getScenario(
  orgId: string,
  scenarioId: string
): Promise<Scenario> {
    return merGet<Scenario>(`${base(orgId)}/scenarios/${encodeURIComponent(scenarioId)}`);
}

export async function createScenario(
  orgId: string,
  body: Partial<Scenario> & { budgetId: string; name: string }
): Promise<Scenario> {
    return merPost<Scenario>(`${base(orgId)}/scenarios`, body);
}

export async function deleteScenario(
  orgId: string,
  scenarioId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/scenarios/${encodeURIComponent(scenarioId)}`);
}

export async function projectScenario(
  orgId: string,
  scenarioId: string
): Promise<ScenarioProjection> {
    return merPost<ScenarioProjection>(
    `${base(orgId)}/scenarios/${encodeURIComponent(scenarioId)}/project`,
    {}
  );
}

// ── KPI dictionary ─────────────────────────────────────────────────────────
export async function listKpis(
  orgId: string,
  page = 1,
  pageSize = 20,
  q = ""
): Promise<PageResult<KpiDefinition>> {
  return toPage<KpiDefinition>(await merGet<any>(`${base(orgId)}/kpis`, { params: {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  } }), {
    page,
    pageSize,
    ...(q.trim() ? { q: q.trim().replace(/\s+/g, " ") } : {}),
  });
}

export async function updateKpi(
  orgId: string,
  key: string,
  body: Partial<KpiDefinition>
): Promise<KpiDefinition> {
  return merPatch<KpiDefinition>(`${base(orgId)}/kpis/${encodeURIComponent(key)}`, body);
}

export async function createKpi(
  orgId: string,
  body: Partial<KpiDefinition> & { key: string; name: string; kind: KpiKind }
): Promise<KpiDefinition> {
    return merPost<KpiDefinition>(`${base(orgId)}/kpis`, body);
}

export async function deleteKpi(
  orgId: string,
  key: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/kpis/${encodeURIComponent(key)}`);
}

export async function getKpiValue(
  orgId: string,
  key: string,
  period?: string
): Promise<KpiValue> {
    return merGet<KpiValue>(`${base(orgId)}/kpis/${encodeURIComponent(key)}/value`, {
    params: period ? { period } : {},
  });
}

// ── Dashboard widgets ──────────────────────────────────────────────────────
export async function listWidgets(
  orgId: string,
  filter: { role?: string; q?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<DashboardWidget>> {
  return toPage<DashboardWidget>(await merGet<any>(`${base(orgId)}/widgets`, { params: {
    ...filter,
    page,
    pageSize,
  } }), {
    ...filter,
    page,
    pageSize,
  });
}

export async function createWidget(
  orgId: string,
  body: Partial<DashboardWidget> & { role: string; title: string }
): Promise<DashboardWidget> {
    return merPost<DashboardWidget>(`${base(orgId)}/widgets`, body);
}

export async function updateWidget(
  orgId: string,
  widgetId: string,
  body: Partial<DashboardWidget>
): Promise<DashboardWidget> {
    return merPatch<DashboardWidget>(`${base(orgId)}/widgets/${encodeURIComponent(widgetId)}`, body);
}

export async function deleteWidget(
  orgId: string,
  widgetId: string
): Promise<{ deleted: boolean }> {
    return merDelete<{ deleted: boolean }>(`${base(orgId)}/widgets/${encodeURIComponent(widgetId)}`);
}

// ── Three-scenario forecast ────────────────────────────────────────────────

export interface ForecastScenarioResult {
  name: "pessimistic" | "base" | "optimistic";
  assumptions: { revenueGrowthPct: number; costGrowthPct: number };
  monthly: {
    period: string;
    revenue: number;
    cost: number;
    netCashFlow: number;
    cumulativeCash: number;
  }[];
  totalRevenue: number;
  totalCost: number;
  endingCash: number;
  minimumCash: number;
}

export interface ThreeScenarioForecast {
  budgetId: string;
  basePeriod: string;
  baseRevenue: number;
  baseCost: number;
  openingCash: number;
  months: number;
  scenarios: ForecastScenarioResult[];
  generatedAt: number;
}

export async function runThreeScenarioForecast(
  orgId: string,
  body: { budgetId: string; months?: number; openingCash?: number }
): Promise<ThreeScenarioForecast> {
  return merPost<ThreeScenarioForecast>(
    `${base(orgId)}/forecasts/three-scenarios`,
    body
  );
}

export interface OrgUnitVariance {
  budgetId: string;
  [key: string]: unknown;
}

export async function getOrgUnitVariance(
  orgId: string,
  budgetId: string,
  alertThresholdPct?: number
): Promise<OrgUnitVariance> {
  return merGet<OrgUnitVariance>(
    `${base(orgId)}/budgets/${encodeURIComponent(budgetId)}/org-unit-variance`,
    { params: alertThresholdPct === undefined ? {} : { alertThresholdPct } }
  );
}

export interface KpiConfidence {
  key: string;
  [key: string]: unknown;
}

export async function getKpiConfidence(
  orgId: string,
  key: string,
  period?: string
): Promise<KpiConfidence> {
  return merGet<KpiConfidence>(`${base(orgId)}/kpis/${encodeURIComponent(key)}/confidence`, {
    params: period ? { period } : {},
  });
}
