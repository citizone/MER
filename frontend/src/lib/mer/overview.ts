import { USE_MOCK } from "./api";
import { getDefaultOrgId } from "./auth";
import {
  getOverview,
  type ExecutiveOverview,
} from "./executive";
import {
  listAlertInstances,
  listMetrics,
  type MetricSnapshot,
} from "./reporting";
import { getKpiValue, listKpis, type KpiValue } from "./bi";

// ─────────────────────────────────────────────────────────────────────────────
// Overview dashboard data (frontend Phase 6 — FE-05).
//
// The admin home aggregates REAL cross-module summary figures — it
// invents nothing. Sources, all through the owning modules' ARCH-03
// APIs:
//   * executive-workspace overview (revenue / orders / receivables /
//     low stock / OKR progress / pending approvals, each figure
//     carrying its source label);
//   * reporting-alerts metric snapshots + open alert instances;
//   * bi-budgeting KPI values for the tenant's KPI dictionary.
// When the API is unreachable the widgets show their error state
// instead of fake numbers; in NEXT_PUBLIC_USE_MOCK mode the composed
// fixtures of those same libs are used, and the page says so.
//
// ─────────────────────────────────────────────────────────────────────────────

export interface OverviewData {
  overview: ExecutiveOverview | null;
  metrics: MetricSnapshot[];
  openAlerts: number;
  kpis: { key: string; name: string; value: KpiValue }[];
  errors: string[];
}

export const overviewOrgId = (): string => getDefaultOrgId();

export async function loadOverview(orgId: string): Promise<OverviewData> {
  const errors: string[] = [];
  const capture = async <T,>(label: string, run: () => Promise<T>): Promise<T | null> => {
    try {
      return await run();
    } catch (e: any) {
      errors.push(`${label}: ${e?.message || "không tải được"}`);
      return null;
    }
  };

  const [overview, metrics, alerts, kpiDefs] = await Promise.all([
    capture("executive/overview", () => getOverview(orgId)),
    capture("reporting/metrics", () => listMetrics(orgId)),
    capture("reporting/alerts", () =>
      listAlertInstances(orgId, { status: "open" }, 1, 1)
    ),
    capture("bi/kpis", () => listKpis(orgId, 1, 4)),
  ]);

  const kpis: OverviewData["kpis"] = [];
  if (kpiDefs) {
    for (const def of kpiDefs.items.slice(0, 4)) {
      const value = await capture(`bi/kpis/${def.key}`, () =>
        getKpiValue(orgId, def.key)
      );
      if (value) kpis.push({ key: def.key, name: def.name, value });
    }
  }

  return {
    overview,
    metrics: metrics ?? [],
    openAlerts: alerts?.total ?? 0,
    kpis,
    errors,
  };
}

export { USE_MOCK };
