import i18n from "i18next";
import { userFacingErrorText, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";
import { getOverview, type ExecutiveOverview } from "./executive";
import {
  getSalesTimeSeries,
  listAlertInstances,
  listMetrics,
  type AlertInstance,
  type MetricSnapshot,
  type SalesTimeSeries,
} from "./reporting";
import { getKpiValue, listKpis, type KpiValue } from "./bi";
import { listOrders, type PosOrder } from "./pos";
import { listBalancesPage, type StockBalance } from "./inventory";
import { seriesWindowStart } from "./dashboardSeries";

// ─────────────────────────────────────────────────────────────────────────────
// Overview dashboard data (frontend Phase 6 — FE-05; business-health
// rebuild in the admin professionalization sprint, workstream C).
//
// The admin home aggregates REAL cross-module figures — it invents
// nothing. Sources, all through the owning modules' ARCH-03 APIs:
//   * executive-workspace overview (revenue / orders / receivables /
//     low stock / OKR progress / pending approvals, each figure
//     carrying its source label; revenue & orders are the reporting
//     30-day window totals);
//   * reporting-alerts metric snapshots (30-day window) + open alerts;
//   * bi-budgeting KPI values for the tenant's KPI dictionary;
//   * reporting read-only sales time-series (GET
//     /reporting/metrics/time-series) — the 14-day revenue/orders
//     chart, computed server-side from POS orders with the same
//     returned-order rule as the sales metrics, writing nothing;
//   * pos-sales orders (newest first) — recent-orders table and top
//     products aggregated client-side in dashboardSeries.ts;
//   * catalog-inventory balances for the low-stock list.
// Every widget gets its own result so one failing source shows its own
// Vietnamese error instead of blanking the page or faking a number.
// Demo data is seeded into the database (pnpm db:seed).
// ─────────────────────────────────────────────────────────────────────────────

export interface WidgetResult<T> {
  data: T | null;
  /** Vietnamese, user-facing; null when the source loaded. */
  error: string | null;
}

export interface DashboardOrders {
  /** Newest orders, for the recent-orders table. */
  recent: PosOrder[];
  /** Every order fetched for the chart window (newest first). */
  window: PosOrder[];
  /** Total orders the tenant has, per the API. */
  total: number;
  /**
   * True when the fetch cap was hit before covering the whole chart
   * window, so chart/top-products may understate older days in it.
   */
  truncated: boolean;
}

export interface DashboardBalances {
  items: StockBalance[];
  total: number;
  /** True when more balances exist than were fetched. */
  truncated: boolean;
}

export interface DashboardData {
  overview: WidgetResult<ExecutiveOverview>;
  series: WidgetResult<SalesTimeSeries>;
  metrics: WidgetResult<MetricSnapshot[]>;
  alerts: WidgetResult<PageResult<AlertInstance>>;
  kpis: WidgetResult<{ key: string; name: string; value: KpiValue }[]>;
  orders: WidgetResult<DashboardOrders>;
  balances: WidgetResult<DashboardBalances>;
}

/** Chart window shown on the dashboard, in days including today. */
export const DASHBOARD_CHART_DAYS = 14;

// Backend parsePageQuery caps pageSize at 200. Five pages (1,000 rows)
// is the fetch budget per widget; beyond that the widget says so
// instead of silently presenting a partial figure as complete.
const PAGE_SIZE = 200;
const MAX_PAGES = 5;

export const overviewOrgId = (): string => getDefaultOrgId();

async function capture<T>(
  fallback: string,
  run: () => Promise<T>
): Promise<WidgetResult<T>> {
  try {
    return { data: await run(), error: null };
  } catch (e) {
    return { data: null, error: userFacingErrorText(e, fallback) };
  }
}

async function loadOrders(orgId: string): Promise<DashboardOrders> {
  const windowStart = seriesWindowStart(DASHBOARD_CHART_DAYS, Date.now());
  const window: PosOrder[] = [];
  let total = 0;
  let truncated = false;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await listOrders(orgId, {}, page, PAGE_SIZE);
    total = result.total;
    window.push(...result.items);
    const oldest = result.items[result.items.length - 1];
    // Orders come back newest first: once a page reaches past the
    // window start (or the list ends) the window is fully covered.
    if (!oldest || oldest.createdAt < windowStart || window.length >= total) {
      break;
    }
    if (page === MAX_PAGES) truncated = true;
  }
  return { recent: window.slice(0, 8), window, total, truncated };
}

async function loadBalances(orgId: string): Promise<DashboardBalances> {
  const first = await listBalancesPage(orgId, {}, 1, PAGE_SIZE);
  const items = [...first.items];
  const pagesNeeded = Math.min(
    MAX_PAGES,
    Math.ceil(first.total / PAGE_SIZE)
  );
  if (pagesNeeded > 1) {
    const rest = await Promise.all(
      Array.from({ length: pagesNeeded - 1 }, (_, i) =>
        listBalancesPage(orgId, {}, i + 2, PAGE_SIZE)
      )
    );
    for (const page of rest) items.push(...page.items);
  }
  return { items, total: first.total, truncated: items.length < first.total };
}

async function loadKpis(
  orgId: string
): Promise<{ key: string; name: string; value: KpiValue }[]> {
  const defs = await listKpis(orgId, 1, 4);
  const kpis: { key: string; name: string; value: KpiValue }[] = [];
  for (const def of defs.items.slice(0, 4)) {
    // One broken KPI definition must not blank the whole widget.
    try {
      kpis.push({ key: def.key, name: def.name, value: await getKpiValue(orgId, def.key) });
    } catch {
      // Skipped; the remaining KPIs still render.
    }
  }
  return kpis;
}

export async function loadDashboard(orgId: string): Promise<DashboardData> {
  const [overview, series, metrics, alerts, kpis, orders, balances] =
    await Promise.all([
      capture(i18n.t("mer.dashboard.loadExecutiveFailed"), () =>
        getOverview(orgId)
      ),
      capture(i18n.t("mer.dashboard.loadChartFailed"), () =>
        getSalesTimeSeries(orgId, DASHBOARD_CHART_DAYS)
      ),
      capture(i18n.t("mer.dashboard.loadMetricsFailed"), () => listMetrics(orgId)),
      capture(i18n.t("mer.dashboard.loadAlertsFailed"), () =>
        listAlertInstances(orgId, { status: "open" }, 1, 8)
      ),
      capture(i18n.t("mer.dashboard.loadKpisFailed"), () => loadKpis(orgId)),
      capture(i18n.t("mer.dashboard.loadOrdersFailed"), () => loadOrders(orgId)),
      capture(i18n.t("mer.dashboard.loadInventoryFailed"), () => loadBalances(orgId)),
    ]);
  return { overview, series, metrics, alerts, kpis, orders, balances };
}

// ── Backwards-compatible aggregate (pre-rebuild shape) ──────────────────────

export interface OverviewData {
  overview: ExecutiveOverview | null;
  metrics: MetricSnapshot[];
  openAlerts: number;
  kpis: { key: string; name: string; value: KpiValue }[];
  errors: string[];
}

export async function loadOverview(orgId: string): Promise<OverviewData> {
  const data = await loadDashboard(orgId);
  const errors = [
    data.overview.error,
    data.metrics.error,
    data.alerts.error,
    data.kpis.error,
  ].filter((e): e is string => e !== null);
  return {
    overview: data.overview.data,
    metrics: data.metrics.data ?? [],
    openAlerts: data.alerts.data?.total ?? 0,
    kpis: data.kpis.data ?? [],
    errors,
  };
}
