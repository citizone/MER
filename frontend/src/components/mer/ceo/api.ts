import { getCeoDashboard as fetchCeoDashboard } from "@/lib/mer/ceoDashboard";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { channelLabel } from "./format";
import type {
  CeoDashboardData,
  CeoDashboardQuery,
  CeoFilterOption,
} from "./types";

// Thin CEO-dashboard client over the shared MER API client
// (lib/mer/api.ts merApi pattern: envelope unwrapped, auth +
// correlation headers injected). Local to the CEO components; the
// coordinator dedupes with lib/mer/ceoDashboard.ts at integration.

export const ceoOrgId = (): string => getDefaultOrgId();

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

const numOrNull = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/**
 * Filter lists may arrive as plain strings or {id|value, name|label}
 * objects depending on the backend slice; normalize to options whose
 * value is sent back verbatim and whose label is safe to display
 * (branch names, channel business names — never raw ids as labels
 * when a name exists).
 */
function toOptions(raw: unknown, kind: "channel" | "branch"): CeoFilterOption[] {
  if (!Array.isArray(raw)) return [];
  const options: CeoFilterOption[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      if (item) {
        options.push({
          value: item,
          label: kind === "channel" ? channelLabel(item) : item,
        });
      }
      continue;
    }
    if (item && typeof item === "object") {
      const o = item as Record<string, unknown>;
      const value = str(o.id) || str(o.value) || str(o.channel) || str(o.code);
      const label =
        str(o.name) ||
        str(o.label) ||
        (kind === "channel" && value ? channelLabel(value) : value);
      if (value) options.push({ value, label: label || value });
    }
  }
  return options;
}

function normalize(raw: any): CeoDashboardData {
  const k = raw?.kpis ?? {};
  const d = k.deltas ?? {};
  const c = raw?.composition ?? {};
  const cost = raw?.costStructure ?? {};
  const summary = raw?.orderSummary ?? {};
  const queue = raw?.actionQueue ?? {};
  const ratios = raw?.ratios ?? {};
  return {
    range: { from: str(raw?.range?.from), to: str(raw?.range?.to) },
    previousRange: {
      from: str(raw?.previousRange?.from),
      to: str(raw?.previousRange?.to),
    },
    filters: {
      channels: toOptions(raw?.filters?.channels, "channel"),
      branches: toOptions(raw?.filters?.branches, "branch"),
    },
    kpis: {
      grossRevenue: num(k.grossRevenue),
      grossProfit: num(k.grossProfit),
      expenses: num(k.expenses),
      netRevenue: num(k.netRevenue),
      totalOrders: num(k.totalOrders),
      actualOrders: num(k.actualOrders),
      cancelledOrders: num(k.cancelledOrders),
      returnedOrders: num(k.returnedOrders),
      cancelRefundRate: num(k.cancelRefundRate),
      aov: num(k.aov),
      deltas: {
        grossRevenuePct: numOrNull(d.grossRevenuePct),
        grossProfitPct: numOrNull(d.grossProfitPct),
        expensesPct: numOrNull(d.expensesPct),
        netRevenuePct: numOrNull(d.netRevenuePct),
        cancelRefundRatePoints: numOrNull(d.cancelRefundRatePoints),
        totalOrdersPct: numOrNull(d.totalOrdersPct),
        actualOrdersPct: numOrNull(d.actualOrdersPct),
        cancelledOrdersPct: numOrNull(d.cancelledOrdersPct),
      },
    },
    composition: {
      netRevenue: num(c.netRevenue),
      cancelledRevenue: num(c.cancelledRevenue),
      refundAmount: num(c.refundAmount),
    },
    timeSeries: (Array.isArray(raw?.timeSeries) ? raw.timeSeries : []).map(
      (p: any) => ({
        date: str(p?.date),
        grossRevenue: num(p?.grossRevenue),
        orders: num(p?.orders),
      })
    ),
    byChannel: (Array.isArray(raw?.byChannel) ? raw.byChannel : []).map(
      (r: any) => ({
        channel: str(r?.channel),
        revenue: num(r?.revenue),
        orders: num(r?.orders),
        sharePct: num(r?.sharePct),
      })
    ),
    byStore: (Array.isArray(raw?.byStore) ? raw.byStore : []).map(
      (r: any) => ({
        store: str(r?.store),
        revenue: num(r?.revenue),
        orders: num(r?.orders),
        sharePct: num(r?.sharePct),
      })
    ),
    costStructure: {
      affiliateCommission: num(cost.affiliateCommission),
      platformFees: num(cost.platformFees),
      adsCost: num(cost.adsCost),
      cogs: num(cost.cogs),
      shippingCost: num(cost.shippingCost),
    },
    orderSummary: {
      total: num(summary.total),
      actual: num(summary.actual),
      cancelled: num(summary.cancelled),
      returned: num(summary.returned),
      aov: num(summary.aov),
    },
    actionQueue: {
      cancelledRevenue: num(queue.cancelledRevenue),
      cancelledOrders: num(queue.cancelledOrders),
      unsettledOrders: num(queue.unsettledOrders),
      skuMissingCost: num(queue.skuMissingCost),
      refundAmount: num(queue.refundAmount),
      adsUnassigned: num(queue.adsUnassigned),
    },
    ratios: {
      grossProfitOnNetPct: num(ratios.grossProfitOnNetPct),
      expensesOnNetPct: num(ratios.expensesOnNetPct),
      platformFeePct: num(ratios.platformFeePct),
      cancelRefundRate: num(ratios.cancelRefundRate),
      affiliatePct: num(ratios.affiliatePct),
      cogsPct: num(ratios.cogsPct),
    },
  };
}

export async function getCeoDashboard(
  orgId: string,
  query: CeoDashboardQuery
): Promise<CeoDashboardData> {
  const raw = await fetchCeoDashboard(orgId, {
    from: query.from,
    to: query.to,
    channel: query.channel,
    branchId: query.branchId,
  });
  return normalize(raw);
}
