import { merGet } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// CEO dashboard aggregate API client.
//
// GET /orgs/:orgId/executive/ceo-dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD
//     [&channel=<channel>][&branchId=<warehouseId>]
//
// The backend aggregates ALL of the tenant's POS, omnichannel and B2B
// orders in range server-side (permission executive.read). Formula
// definitions live in the backend domain file
// (executive-workspace/domain/ceo-dashboard.ts); this client mirrors
// the response shape 1:1 and never recomputes figures.
// ─────────────────────────────────────────────────────────────────────────────

export interface CeoDashboardParams {
  /** Inclusive start date, YYYY-MM-DD. */
  from: string;
  /** Inclusive end date, YYYY-MM-DD. */
  to: string;
  channel?: string;
  branchId?: string;
}

export interface CeoDashboard {
  range: { from: string; to: string };
  previousRange: { from: string; to: string };
  filters: {
    channels: string[];
    branches: { id: string; name: string }[];
  };
  kpis: {
    grossRevenue: number;
    grossProfit: number;
    expenses: number;
    netRevenue: number;
    totalOrders: number;
    actualOrders: number;
    cancelledOrders: number;
    returnedOrders: number;
    cancelRefundRate: number;
    aov: number;
    deltas: {
      grossRevenuePct: number;
      grossProfitPct: number;
      expensesPct: number;
      netRevenuePct: number;
      cancelRefundRatePoints: number;
    };
  };
  composition: {
    netRevenue: number;
    cancelledRevenue: number;
    refundAmount: number;
  };
  timeSeries: { date: string; grossRevenue: number; orders: number }[];
  byChannel: {
    channel: string;
    revenue: number;
    orders: number;
    sharePct: number;
  }[];
  byStore: {
    store: string;
    revenue: number;
    orders: number;
    sharePct: number;
  }[];
  costStructure: {
    affiliateCommission: number;
    platformFees: number;
    adsCost: number;
    cogs: number;
    shippingCost: number;
  };
  orderSummary: {
    total: number;
    actual: number;
    cancelled: number;
    returned: number;
    aov: number;
  };
  actionQueue: {
    cancelledRevenue: number;
    unsettledOrders: number;
    skuMissingCost: number;
    refundAmount: number;
    adsUnassigned: number;
  };
  ratios: {
    grossProfitOnNetPct: number;
    expensesOnNetPct: number;
    platformFeePct: number;
    cancelRefundRate: number;
    affiliatePct: number;
    cogsPct: number;
  };
}

export async function getCeoDashboard(
  orgId: string,
  params: CeoDashboardParams
): Promise<CeoDashboard> {
  const search = new URLSearchParams({ from: params.from, to: params.to });
  if (params.channel) search.set("channel", params.channel);
  if (params.branchId) search.set("branchId", params.branchId);
  const query = `?${search.toString()}`;
  return merGet<CeoDashboard>(`/orgs/${encodeURIComponent(orgId)}/executive/ceo-dashboard${query}`);
}
