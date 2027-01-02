// Pure mapping from MER chart API time-series payloads (reporting, CRM,
// finance, inventory, purchasing — all share categories[] + series[])
// to ApexCharts series. No I/O so tests/contract/chart-series.test.ts
// can pin the rules: net series render as a line over bars, mixed
// VND/count payloads get a second axis, all-zero payloads are empty.

export type ChartGranularity = "day" | "week" | "month" | "quarter" | "year";

export const CHART_GRANULARITIES: ChartGranularity[] = [
  "day",
  "week",
  "month",
  "quarter",
  "year",
];

export interface ApiChartSeries {
  key: string;
  unit: string;
  data: number[];
}

export interface ApiTimeSeries {
  categories: { key: string; label: string; bucketStart: number }[];
  series: ApiChartSeries[];
}

export interface ApexChartSeries {
  name: string;
  type: "bar" | "line";
  data: number[];
}

/** Net movement/cashflow reads as a trend line over the gross bars. */
export const isNetSeriesKey = (key: string): boolean =>
  key === "net" || key.toLowerCase().includes("net");

export function apexSeries(
  payload: ApiTimeSeries,
  labelForKey: (key: string) => string
): ApexChartSeries[] {
  return payload.series.map(s => ({
    name: labelForKey(s.key),
    type: isNetSeriesKey(s.key) ? "line" : "bar",
    data: s.data,
  }));
}

/** Distinct units in first-seen order; >1 means a dual-axis chart. */
export function axisUnits(payload: ApiTimeSeries): string[] {
  const units: string[] = [];
  for (const s of payload.series) {
    if (!units.includes(s.unit)) units.push(s.unit);
  }
  return units;
}

/** True when the API returned buckets but every value is zero. */
export function isEmptyTimeSeries(payload: ApiTimeSeries): boolean {
  return (
    payload.series.length === 0 ||
    payload.series.every(s => s.data.every(v => v === 0))
  );
}

// ── Breakdown (donut) + KPI sparkline payloads ───────────────────────────
// Reporting/CRM/finance/purchasing breakdown endpoints all return
// labels[] + series[] + items[{key,value,percent}] + total; reporting
// /charts/kpis returns items[{key,nameKey,unit,value,deltaPercent,
// sparkline}]. Same pure-mapping contract as the time-series helpers.

export interface ApiBreakdownItem {
  key: string;
  value: number;
  percent: number;
}

export interface ApiBreakdown {
  labels: string[];
  series: number[];
  items: ApiBreakdownItem[];
  total: number;
}

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  percent: number;
}

/**
 * Donut slices from a breakdown payload. A donut cannot render zero or
 * negative slices (e.g. net-negative finance directions), so those are
 * dropped; percent is recomputed over the rendered slices so the ring
 * always sums to 100. Labels prefer the caller's i18n mapping, then
 * the API label, then the raw key — never invented names.
 */
export function donutSlices(
  payload: ApiBreakdown,
  labelForKey: (key: string) => string | undefined = () => undefined
): DonutSlice[] {
  const positive = payload.items.filter(item => item.value > 0);
  const sum = positive.reduce((acc, item) => acc + item.value, 0);
  if (sum <= 0) return [];
  return positive.map(item => {
    const index = payload.items.indexOf(item);
    return {
      key: item.key,
      label: labelForKey(item.key) ?? payload.labels[index] ?? item.key,
      value: item.value,
      percent: (item.value / sum) * 100,
    };
  });
}

/** True when the breakdown has nothing a donut can honestly show. */
export function isEmptyBreakdown(payload: ApiBreakdown): boolean {
  return donutSlices(payload).length === 0;
}

export interface ApiKpiItem {
  key: string;
  nameKey: string;
  unit: string;
  value: number;
  compareValue: number | null;
  delta: number | null;
  deltaPercent: number | null;
  sparkline: number[];
}

export interface ApiKpis {
  items: ApiKpiItem[];
}

/** Delta badge direction; null when the API sent no comparison. */
export function kpiDeltaDirection(
  item: ApiKpiItem
): "up" | "down" | "flat" | null {
  if (item.deltaPercent === null || !Number.isFinite(item.deltaPercent)) {
    return null;
  }
  if (item.deltaPercent > 0) return "up";
  if (item.deltaPercent < 0) return "down";
  return "flat";
}

/** Sparkline series for ApexCharts; empty stays empty (honest blank). */
export function kpiSparkline(item: ApiKpiItem): { name: string; data: number[] }[] {
  return [{ name: item.key, data: item.sparkline.filter(Number.isFinite) }];
}
