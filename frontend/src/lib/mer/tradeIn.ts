import { merGet, merPost, merPut, USE_MOCK, type PageResult } from "./api";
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const VAL1 = "tv111111-1111-4111-8111-111111111111";
const SUB1 = "ts111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockConfig: TradeInConfig = {
  tenantId: "mock",
  conditionFactors: { A: 0.85, B: 0.7, C: 0.5, D: 0.3 },
  tierBonusCap: 500000,
  collectionWindowDays: 3,
  updatedAt: T0,
};

let mockSubsidies: TradeInSubsidyRule[] = [
  {
    id: SUB1,
    tenantId: "mock",
    targetModelPattern: "Xiaomi 14",
    subsidyAmount: 500000,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockValuations: TradeInValuation[] = [
  {
    id: VAL1,
    tenantId: "mock",
    customerId: "cu111111-1111-4111-8111-111111111111",
    deviceModel: "iPhone 12",
    deviceSerial: "IP12-000987",
    conditionGrade: "B",
    conditionFactor: 0.7,
    basePrice: 8000000,
    tradeInValue: 5600000,
    tier: "gold",
    tierBonusPercent: 3,
    tierBonusAmount: 168000,
    subsidyRuleId: SUB1,
    subsidyAmount: 500000,
    totalDeduction: 6268000,
    targetModel: "Xiaomi 14",
    usedSkuCode: "USED-IP12",
    status: "quoted",
    collectionDeadline: T0 + 3 * 86400000,
    correlationId: "corr-mock-tradein",
    createdAt: T0,
    updatedAt: T0,
  },
];

// ── Configuration: condition grades + subsidies ────────────────────────────
export async function getTradeInConfig(orgId: string): Promise<TradeInConfig> {
  if (USE_MOCK) return mockDelay({ ...mockConfig });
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
  if (USE_MOCK) {
    mockConfig = {
      ...mockConfig,
      conditionFactors: {
        ...mockConfig.conditionFactors,
        ...(body.conditionFactors ?? {}),
      },
      tierBonusCap: body.tierBonusCap ?? mockConfig.tierBonusCap,
      collectionWindowDays:
        body.collectionWindowDays ?? mockConfig.collectionWindowDays,
      updatedAt: Date.now(),
    };
    return mockDelay({ ...mockConfig });
  }
  return merPut<TradeInConfig>(`${base(orgId)}/condition-grades`, body);
}

export async function listSubsidies(orgId: string): Promise<TradeInSubsidyRule[]> {
  if (USE_MOCK) return mockDelay(mockSubsidies);
  const data: any = await merGet<any>(`${base(orgId)}/subsidies`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createSubsidy(
  orgId: string,
  body: { targetModelPattern: string; subsidyAmount: number }
): Promise<TradeInSubsidyRule> {
  if (USE_MOCK) {
    const s: TradeInSubsidyRule = {
      id: `ts${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockSubsidies = [s, ...mockSubsidies];
    return mockDelay(s);
  }
  return merPost<TradeInSubsidyRule>(`${base(orgId)}/subsidies`, body);
}

// ── Valuations ─────────────────────────────────────────────────────────────
export async function listValuations(
  orgId: string,
  filter: { status?: TradeInValuationStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<TradeInValuation>> {
  if (USE_MOCK) {
    const all = mockValuations.filter(
      v => !filter.status || v.status === filter.status
    );
    return mockDelay(mockPage(all, page, pageSize));
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockValuations.find(v => v.id === valuationId) ?? mockValuations[0]
    );
  }
  return merGet<TradeInValuation>(`${base(orgId)}/valuations/${valuationId}`);
}

export async function createValuation(
  orgId: string,
  body: ValuationBody
): Promise<TradeInValuation> {
  if (USE_MOCK) {
    const factor = mockConfig.conditionFactors[body.conditionGrade];
    const tradeInValue = Math.round(body.basePrice * factor);
    const subsidy =
      mockSubsidies.find(s =>
        (body.targetModel ?? "")
          .toLowerCase()
          .includes(s.targetModelPattern.toLowerCase())
      )?.subsidyAmount ?? 0;
    const v: TradeInValuation = {
      id: `tv${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      customerId: body.customerId,
      deviceModel: body.deviceModel,
      deviceSerial: body.deviceSerial,
      conditionGrade: body.conditionGrade,
      conditionFactor: factor,
      basePrice: body.basePrice,
      tradeInValue,
      tierBonusPercent: 0,
      tierBonusAmount: 0,
      subsidyAmount: subsidy,
      totalDeduction: tradeInValue + subsidy,
      targetModel: body.targetModel,
      orderReference: body.orderReference,
      salePrice: body.salePrice,
      amountDue:
        body.salePrice !== undefined
          ? Math.max(0, body.salePrice - (tradeInValue + subsidy))
          : undefined,
      usedSkuCode: body.usedSkuCode ?? `USED-${body.deviceModel}`,
      warehouseId: body.warehouseId,
      status: "quoted",
      collectionDeadline:
        Date.now() +
        (body.collectionWindowDays ?? mockConfig.collectionWindowDays) * 86400000,
      correlationId: "corr-mock",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockValuations = [v, ...mockValuations];
    return mockDelay(v);
  }
  return merPost<TradeInValuation>(`${base(orgId)}/valuations`, body);
}

export async function acceptValuation(
  orgId: string,
  valuationId: string,
  body: { orderReference?: string; salePrice?: number } = {}
): Promise<TradeInValuation> {
  if (USE_MOCK) {
    const v = mockValuations.find(x => x.id === valuationId) ?? mockValuations[0];
    if (v) {
      v.status = "accepted";
      v.orderReference = body.orderReference ?? v.orderReference;
      v.salePrice = body.salePrice ?? v.salePrice;
      v.amountDue =
        v.salePrice !== undefined
          ? Math.max(0, v.salePrice - v.totalDeduction)
          : v.amountDue;
    }
    return mockDelay(v);
  }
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
  if (USE_MOCK) {
    const v = mockValuations.find(x => x.id === valuationId) ?? mockValuations[0];
    if (v) {
      v.status = "collected";
      v.warehouseId = body.warehouseId ?? v.warehouseId;
      v.collectedMovementId = "mv-mock-collect";
    }
    return mockDelay(v);
  }
  return merPost<TradeInValuation>(
    `${base(orgId)}/valuations/${valuationId}/collect`,
    body
  );
}

export async function expireOverdueValuations(
  orgId: string,
  asOf?: number
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ expired: 0 });
  return merPost<Record<string, unknown>>(
    `${base(orgId)}/valuations/expire-overdue`,
    { asOf }
  );
}
