// ─────────────────────────────────────────────────────────────────────────────
// CEO dashboard contract types (main admin home).
//
// Mirrors GET /orgs/:orgId/executive/ceo-dashboard?from&to&channel&branchId
// implemented by the executive-workspace backend. Kept local to the CEO
// components so the dashboard does not depend on a shared client lib;
// the coordinator may dedupe these with lib/mer/ceoDashboard.ts at
// integration time. Every figure is real API data — nothing here is
// computed or invented on the frontend beyond presentation ratios of
// returned numbers.
// ─────────────────────────────────────────────────────────────────────────────

export interface CeoRange {
  /** ISO date (YYYY-MM-DD), inclusive. */
  from: string;
  /** ISO date (YYYY-MM-DD), inclusive. */
  to: string;
}

/** One selectable filter value; `value` is sent back to the API. */
export interface CeoFilterOption {
  value: string;
  label: string;
}

export interface CeoKpis {
  grossRevenue: number;
  grossProfit: number;
  expenses: number;
  netRevenue: number;
  totalOrders: number;
  actualOrders: number;
  cancelledOrders: number;
  returnedOrders: number;
  /** Percent, e.g. 4.2 means 4.2%. */
  cancelRefundRate: number;
  /** Average order value, VND. */
  aov: number;
  deltas: {
    /** Percent change vs the previous equivalent range; null = no base. */
    grossRevenuePct: number | null;
    grossProfitPct: number | null;
    expensesPct: number | null;
    netRevenuePct: number | null;
    /** Percentage-point change of the cancel/refund rate. */
    cancelRefundRatePoints: number | null;
    totalOrdersPct?: number | null;
    actualOrdersPct?: number | null;
    cancelledOrdersPct?: number | null;
  };
}

export interface CeoComposition {
  netRevenue: number;
  cancelledRevenue: number;
  refundAmount: number;
}

export interface CeoTimePoint {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  grossRevenue: number;
  orders: number;
}

export interface CeoChannelRow {
  channel: string;
  revenue: number;
  orders: number;
  sharePct: number;
}

export interface CeoStoreRow {
  store: string;
  revenue: number;
  orders: number;
  sharePct: number;
}

export interface CeoCostStructure {
  affiliateCommission: number;
  platformFees: number;
  adsCost: number;
  cogs: number;
  shippingCost: number;
}

export interface CeoOrderSummary {
  total: number;
  actual: number;
  cancelled: number;
  returned: number;
  aov: number;
}

export interface CeoActionQueue {
  /** Revenue tied up in cancelled orders, VND. */
  cancelledRevenue: number;
  cancelledOrders?: number;
  /** Orders not yet settled with the platform/carrier. */
  unsettledOrders: number;
  /** SKUs sold without a cost price. */
  skuMissingCost: number;
  /** Refund amount waiting to be processed, VND. */
  refundAmount: number;
  /** Ad spend not assigned to a campaign/product. */
  adsUnassigned: number;
}

export interface CeoRatios {
  grossProfitOnNetPct: number;
  expensesOnNetPct: number;
  platformFeePct: number;
  cancelRefundRate: number;
  affiliatePct: number;
  cogsPct: number;
}

export interface CeoDashboardData {
  range: CeoRange;
  previousRange: CeoRange;
  filters: {
    channels: CeoFilterOption[];
    branches: CeoFilterOption[];
  };
  kpis: CeoKpis;
  composition: CeoComposition;
  timeSeries: CeoTimePoint[];
  byChannel: CeoChannelRow[];
  byStore: CeoStoreRow[];
  costStructure: CeoCostStructure;
  orderSummary: CeoOrderSummary;
  actionQueue: CeoActionQueue;
  ratios: CeoRatios;
}

export interface CeoDashboardQuery {
  from: string;
  to: string;
  channel?: string;
  branchId?: string;
}
