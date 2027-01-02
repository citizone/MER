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
