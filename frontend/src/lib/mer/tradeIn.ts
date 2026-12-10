import { merGet, merPost, merPut, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// trade-in API surface (frontend Phase 6 — FEA-12).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/sales/modules/trade-in/
// domain/trade-in.ts, GAP-03): a valuation grades the customer's old
// device (A like-new → D poor), prices it off a base price times the
// grade factor, adds a loyalty-tier bonus (capped) and a target-model
// subsidy: totalDeduction = tradeInValue + tierBonus + subsidy, and
// amountDue = salePrice − totalDeduction. The flow is
// buy-first-collect-later: accept against a sale, collect the device
// within the window (default 3 days), and it enters stock as a used
// unit through the inventory ledger under its used SKU.
//
// ─────────────────────────────────────────────────────────────────────────────

export type TradeInConditionGrade = "A" | "B" | "C" | "D";

export const TRADE_IN_GRADES: TradeInConditionGrade[] = ["A", "B", "C", "D"];

export interface TradeInConfig {
  tenantId: string;
  conditionFactors: Record<TradeInConditionGrade, number>;
  tierBonusCap: number;
  collectionWindowDays: number;
  updatedAt: number;
}

export interface TradeInSubsidyRule {
  id: string;
  tenantId: string;
  targetModelPattern: string;
  subsidyAmount: number;
  createdAt: number;
  updatedAt: number;
}

export type TradeInValuationStatus =
  | "quoted"
  | "accepted"
  | "collected"
  | "expired"
  | "cancelled";

export interface TradeInValuation {
  id: string;
  tenantId: string;
  customerId?: string;
  deviceModel: string;
  deviceSerial?: string;
  conditionGrade: TradeInConditionGrade;
  conditionFactor: number;
  basePrice: number;
  tradeInValue: number;
  tier?: string;
  tierBonusPercent: number;
  tierBonusAmount: number;
  subsidyRuleId?: string;
  subsidyAmount: number;
  totalDeduction: number;
  targetModel?: string;
  orderReference?: string;
  salePrice?: number;
  amountDue?: number;
  usedSkuCode: string;
  warehouseId?: string;
  status: TradeInValuationStatus;
  collectionDeadline: number;
  collectedMovementId?: string;
  actorId?: string;
  correlationId: string;
  createdAt: number;
  updatedAt: number;
}

export interface ValuationBody {
  customerId?: string;
  deviceModel: string;
  deviceSerial?: string;
  conditionGrade: TradeInConditionGrade;
  basePrice: number;
  targetModel?: string;
  orderReference?: string;
  salePrice?: number;
  warehouseId?: string;
  usedSkuCode?: string;
  collectionWindowDays?: number;
}

const base = (orgId: string) => `/orgs/${orgId}/trade-in`;

export const tradeInOrgId = (): string => getDefaultOrgId();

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

const VAL1 = "tv111111-1111-4111-8111-111111111111";
const SUB1 = "ts111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── Configuration: condition grades + subsidies ────────────────────────────
export async function getTradeInConfig(orgId: string): Promise<TradeInConfig> {
    return merGet<TradeInConfig>(`${base(orgId)}/condition-grades`);
}

export async function updateTradeInConfig(
  orgId: string,
  body: {
    conditionFactors?: Partial<Record<TradeInConditionGrade, number>>;
    tierBonusCap?: number;
    collectionWindowDays?: number;
  }
): Promise<TradeInConfig> {
    return merPut<TradeInConfig>(`${base(orgId)}/condition-grades`, body);
}

export async function listSubsidies(orgId: string): Promise<TradeInSubsidyRule[]> {
    const data: any = await merGet<any>(`${base(orgId)}/subsidies`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createSubsidy(
  orgId: string,
  body: { targetModelPattern: string; subsidyAmount: number }
): Promise<TradeInSubsidyRule> {
    return merPost<TradeInSubsidyRule>(`${base(orgId)}/subsidies`, body);
}

// ── Valuations ─────────────────────────────────────────────────────────────
export async function listValuations(
  orgId: string,
  filter: { status?: TradeInValuationStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<TradeInValuation>> {
    return pageOf<TradeInValuation>(`${base(orgId)}/valuations`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getValuation(
  orgId: string,
  valuationId: string
): Promise<TradeInValuation> {
    return merGet<TradeInValuation>(`${base(orgId)}/valuations/${valuationId}`);
}

export async function createValuation(
  orgId: string,
  body: ValuationBody
): Promise<TradeInValuation> {
    return merPost<TradeInValuation>(`${base(orgId)}/valuations`, body);
}

export async function acceptValuation(
  orgId: string,
  valuationId: string,
  body: { orderReference?: string; salePrice?: number } = {}
): Promise<TradeInValuation> {
    return merPost<TradeInValuation>(
    `${base(orgId)}/valuations/${valuationId}/accept`,
    body
  );
}

export async function collectValuation(
  orgId: string,
  valuationId: string,
  body: { warehouseId?: string } = {}
): Promise<TradeInValuation> {
    return merPost<TradeInValuation>(
    `${base(orgId)}/valuations/${valuationId}/collect`,
    body
  );
}

export async function expireOverdueValuations(
  orgId: string,
  asOf?: number
): Promise<Record<string, unknown>> {
    return merPost<Record<string, unknown>>(
    `${base(orgId)}/valuations/expire-overdue`,
    { asOf }
  );
}
