// ─────────────────────────────────────────────────────────────────────────────
// Pure dashboard aggregation helpers (no I/O, no imports) so they can be
// unit-tested from tests/contract/dashboard-series.test.ts.
//
// Why client-side aggregation: the reporting-alerts API exposes metric
// TOTALS for a window (GET /reporting/metrics, 30 days by default) and a
// by-day breakdown only inside a report RUN (POST .../reports/:id/run),
// which writes a run + audit row on every call — not something a
// dashboard page load should trigger. There is no read-only time-series
// endpoint yet. So the revenue/orders chart is aggregated here from the
// real POS order list (pos-sales API, newest first), which is exactly
// the source the backend sales.total / sales.orders metrics fold over
// (returned orders excluded, same rule as reporting computeMetric).
// Days are bucketed in the viewer's local timezone; the backend metric
// uses UTC day keys, so a chart total can differ from the 30-day KPI by
// orders near midnight — the page labels both windows honestly.
// ─────────────────────────────────────────────────────────────────────────────

export interface DashboardOrderLineLike {
  sku: string;
  name?: string;
  quantity: number;
  lineTotal: number;
}

export interface DashboardOrderLike {
  createdAt: number;
  total: number;
  status: string;
  lines: DashboardOrderLineLike[];
}

export interface DailySalesPoint {
  /** Local calendar day, yyyy-mm-dd. */
  dateKey: string;
  /** Short axis label, dd/MM. */
  label: string;
  revenue: number;
  orders: number;
}

const pad2 = (n: number): string => String(n).padStart(2, "0");

export const localDateKey = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

/** Start (local midnight) of the day `days - 1` days before `nowMs`'s day. */
export function seriesWindowStart(days: number, nowMs: number): number {
  const d = new Date(nowMs);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d.getTime();
}

/**
 * One point per local calendar day for the last `days` days ending today,
 * oldest first. Days with no orders are real zeros (the order list was
 * read; nothing sold), never interpolated. Returned orders are excluded
 * to match the backend sales metrics; partially-returned orders count at
 * their recorded total, also like the backend.
 */
export function buildDailySalesSeries(
  orders: DashboardOrderLike[],
  days: number,
  nowMs: number
): DailySalesPoint[] {
  const points: DailySalesPoint[] = [];
  const byKey = new Map<string, DailySalesPoint>();
  const start = new Date(seriesWindowStart(days, nowMs));
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const point: DailySalesPoint = {
      dateKey: localDateKey(d.getTime()),
      label: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`,
      revenue: 0,
      orders: 0,
    };
    points.push(point);
    byKey.set(point.dateKey, point);
  }
  for (const order of orders) {
    if (order.status === "returned") continue;
    const point = byKey.get(localDateKey(order.createdAt));
    if (!point) continue;
    point.revenue += order.total;
    point.orders += 1;
  }
  return points;
}

export interface TopProductRow {
  sku: string;
  name: string;
  quantity: number;
  revenue: number;
  orderCount: number;
}

/**
 * Best sellers by line revenue over the orders handed in (caller scopes
 * the window). Returned orders excluded, same rule as the chart.
 */
export function topProducts(
  orders: DashboardOrderLike[],
  limit: number,
  sinceMs: number
): TopProductRow[] {
  const bySku = new Map<string, TopProductRow>();
  for (const order of orders) {
    if (order.status === "returned" || order.createdAt < sinceMs) continue;
    const seenInOrder = new Set<string>();
    for (const line of order.lines) {
      let row = bySku.get(line.sku);
      if (!row) {
        row = {
          sku: line.sku,
          name: line.name?.trim() ? line.name : line.sku,
          quantity: 0,
          revenue: 0,
          orderCount: 0,
        };
        bySku.set(line.sku, row);
      }
      if (row.name === row.sku && line.name?.trim()) row.name = line.name;
      row.quantity += line.quantity;
      row.revenue += line.lineTotal;
      if (!seenInOrder.has(line.sku)) {
        row.orderCount += 1;
        seenInOrder.add(line.sku);
      }
    }
  }
  return [...bySku.values()]
    .sort((a, b) => b.revenue - a.revenue || a.sku.localeCompare(b.sku))
    .slice(0, limit);
}

export interface LowStockBalanceLike {
  warehouseId: string;
  sku: string;
  onHand: number;
  reserved: number;
  available: number;
  lowStockThreshold?: number;
}

/**
 * Balances at or under their configured threshold — the same predicate
 * the backend inventory.lowStockCount metric uses. SKUs without a
 * threshold are not "low", they are unconfigured, so they never appear.
 * Most urgent (deepest below threshold) first.
 */
export function lowStockRows<T extends LowStockBalanceLike>(
  balances: T[],
  limit: number
): T[] {
  return balances
    .filter(
      b =>
        b.lowStockThreshold !== undefined && b.available <= b.lowStockThreshold
    )
    .sort(
      (a, b) =>
        a.available -
          (a.lowStockThreshold ?? 0) -
          (b.available - (b.lowStockThreshold ?? 0)) ||
        a.sku.localeCompare(b.sku)
    )
    .slice(0, limit);
}

/** English fallback labels for reporting-alerts metric keys.
 * Render via t(metricLabelKey(metric), { defaultValue: metricLabel(metric) }). */
export const METRIC_LABELS: Record<string, string> = {
  "sales.total": "Revenue",
  "sales.orders": "Order count",
  "sales.vat": "Output VAT",
  "inventory.availableUnits": "Available stock (units)",
  "inventory.lowStockCount": "SKUs below stock threshold",
  "ledger.balance": "Ledger balance",
  "purchasing.openOrders": "Open purchase orders",
  "purchasing.openValue": "Open purchase order value",
};

export const metricLabel = (metric: string): string =>
  METRIC_LABELS[metric] ?? metric;

export const metricLabelKey = (metric: string): string =>
  `mer.dashboard.metric.${metric}`;

/** Metrics whose value is money (VND) rather than a count. */
export const isMoneyMetric = (metric: string): boolean =>
  metric === "sales.total" ||
  metric === "sales.vat" ||
  metric === "ledger.balance" ||
  metric === "purchasing.openValue";
