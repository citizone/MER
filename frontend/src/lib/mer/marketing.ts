import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// marketing-automation API surface (frontend Phase 5 — FE-14 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/sales/modules/
// marketing-automation/domain/marketing-automation.ts): campaigns
// carry promotion rules (percent / fixed / gift / bundle / payment
// method) evaluated deterministically — priority order, stackable
// flag, budget cap — by one evaluator shared with POS and B2B.
// Vouchers are single-purpose discount codes with usage limits;
// flash-sale items hold quota with reserve → confirm/release;
// abandoned carts are tracked per channel with bounded reminders.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type CampaignType = "promotion" | "flash-sale";
export type CampaignStatus = "draft" | "active" | "paused" | "ended";

export type PromoRuleKind =
  | "percent"
  | "fixed"
  | "gift"
  | "bundle"
  | "payment-method";

export interface PromoRule {
  kind: PromoRuleKind;
  percentOff?: number;
  fixedOff?: number;
  maxDiscount?: number;
  minSubtotal?: number;
  productSkus?: string[];
  giftSku?: string;
  giftQuantity?: number;
  bundleSkus?: string[];
  paymentMethod?: string;
  segmentId?: string;
}

export interface PromoCampaign {
  id: string;
  tenantId: string;
  name: string;
  type: CampaignType;
  status: CampaignStatus;
  channels: string[];
  startsAt: number;
  endsAt: number;
  priority: number;
  stackable: boolean;
  budgetCap?: number;
  budgetSpent: number;
  budgetExhaustedAt?: number;
  rules: PromoRule[];
  createdAt: number;
  updatedAt: number;
}

export type DiscountKind = "percent" | "fixed";
export type VoucherStatus = "active" | "disabled";

export interface Voucher {
  id: string;
  tenantId: string;
  code: string;
  campaignId?: string;
  discountKind: DiscountKind;
  percentOff?: number;
  fixedOff?: number;
  maxDiscount?: number;
  minSubtotal?: number;
  maxUses: number;
  usedCount: number;
  perCustomerLimit: number;
  startsAt?: number;
  endsAt?: number;
  status: VoucherStatus;
  createdAt: number;
  updatedAt: number;
}

export interface VoucherRedemption {
  id: string;
  tenantId: string;
  voucherId: string;
  customerId?: string;
  orderReference: string;
  discount: number;
  redeemedAt: number;
}

export interface FlashSaleItem {
  id: string;
  tenantId: string;
  campaignId: string;
  sku: string;
  campaignPrice: number;
  quota: number;
  reserved: number;
  sold: number;
  soldOutNotified: boolean;
  createdAt: number;
  updatedAt: number;
}

export type FlashReservationStatus = "reserved" | "confirmed" | "released";

export interface FlashReservation {
  id: string;
  tenantId: string;
  itemId: string;
  quantity: number;
  orderReference: string;
  status: FlashReservationStatus;
  createdAt: number;
  updatedAt: number;
}

export interface BasketLine {
  sku: string;
  quantity: number;
  unitPrice: number;
}

export type CartStatus = "open" | "converted" | "expired";

export interface CartSession {
  id: string;
  tenantId: string;
  customerId?: string;
  channel: string;
  externalCartId?: string;
  lines: BasketLine[];
  total: number;
  status: CartStatus;
  reminderCount: number;
  lastActivityAt: number;
  lastReminderAt?: number;
  convertedOrderReference?: string;
  createdAt: number;
  updatedAt: number;
}

export interface DiscountLine {
  campaignId: string;
  campaignName: string;
  ruleKind: PromoRuleKind;
  amount: number;
  voucherCode?: string;
}

export interface GiftLine {
  campaignId: string;
  sku: string;
  quantity: number;
}

export interface PromotionEvaluation {
  subtotal: number;
  discounts: DiscountLine[];
  gifts: GiftLine[];
  totalDiscount: number;
  payable: number;
}

export interface PromotionUsage {
  id: string;
  tenantId: string;
  campaignId: string;
  orderReference: string;
  amount: number;
  recordedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/marketing`;

export const marketingOrgId = (): string => getDefaultOrgId();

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
const CAMP1 = "mc111111-1111-4111-8111-111111111111";
const CAMP2 = "mc222222-2222-4222-8222-222222222222";
const VOU1 = "mv111111-1111-4111-8111-111111111111";
const FLS1 = "mf111111-1111-4111-8111-111111111111";
const CART1 = "mk111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockCampaigns: PromoCampaign[] = [
  {
    id: CAMP1,
    tenantId: "mock",
    name: "Giảm 10% đơn từ 2 triệu (POS)",
    type: "promotion",
    status: "active",
    channels: ["pos"],
    startsAt: T0 - 86400000,
    endsAt: T0 + 30 * 86400000,
    priority: 10,
    stackable: false,
    budgetCap: 50000000,
    budgetSpent: 3200000,
    rules: [{ kind: "percent", percentOff: 10, minSubtotal: 2000000, maxDiscount: 500000 }],
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: CAMP2,
    tenantId: "mock",
    name: "Flash sale cuối tuần — tai nghe",
    type: "flash-sale",
    status: "active",
    channels: ["online"],
    startsAt: T0 - 3600000,
    endsAt: T0 + 2 * 86400000,
    priority: 20,
    stackable: false,
    budgetSpent: 0,
    rules: [],
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockVouchers: Voucher[] = [
  {
    id: VOU1,
    tenantId: "mock",
    code: "TET2026",
    campaignId: CAMP1,
    discountKind: "percent",
    percentOff: 15,
    maxDiscount: 300000,
    minSubtotal: 1000000,
    maxUses: 500,
    usedCount: 37,
    perCustomerLimit: 1,
    startsAt: T0 - 86400000,
    endsAt: T0 + 45 * 86400000,
    status: "active",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockRedemptions: VoucherRedemption[] = [
  {
    id: "mr111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    voucherId: VOU1,
    customerId: "c1111111-1111-4111-8111-111111111111",
    orderReference: "POS-2026-000123",
    discount: 150000,
    redeemedAt: T0,
  },
];

let mockFlashItems: FlashSaleItem[] = [
  {
    id: FLS1,
    tenantId: "mock",
    campaignId: CAMP2,
    sku: "TAI-NGHE-X9",
    campaignPrice: 890000,
    quota: 50,
    reserved: 3,
    sold: 21,
    soldOutNotified: false,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockReservations: FlashReservation[] = [];

let mockCarts: CartSession[] = [
  {
    id: CART1,
    tenantId: "mock",
    customerId: "c2222222-2222-4222-8222-222222222222",
    channel: "online",
    externalCartId: "web-cart-8812",
    lines: [{ sku: "TAI-NGHE-X9", quantity: 1, unitPrice: 1290000 }],
    total: 1290000,
    status: "open",
    reminderCount: 1,
    lastActivityAt: T0 - 5 * 3600000,
    lastReminderAt: T0 - 3600000,
    createdAt: T0 - 6 * 3600000,
    updatedAt: T0 - 3600000,
  },
];

let mockUsages: PromotionUsage[] = [];

// ── Campaigns ──────────────────────────────────────────────────────────────
export interface CampaignBody {
  name: string;
  type?: CampaignType;
  channels?: string[];
  startsAt: number;
  endsAt: number;
  priority?: number;
  stackable?: boolean;
  budgetCap?: number;
  rules: PromoRule[];
}

export async function listCampaigns(
  orgId: string,
  filter: { status?: CampaignStatus; type?: CampaignType; channel?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PromoCampaign>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockCampaigns.filter(
          c =>
            (!filter.status || c.status === filter.status) &&
            (!filter.type || c.type === filter.type) &&
            (!filter.channel || c.channels.includes(filter.channel))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<PromoCampaign>(`${base(orgId)}/campaigns`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getCampaign(
  orgId: string,
  campaignId: string
): Promise<PromoCampaign> {
  if (USE_MOCK) {
    return mockDelay(mockCampaigns.find(c => c.id === campaignId) as PromoCampaign);
  }
  return merGet<PromoCampaign>(`${base(orgId)}/campaigns/${campaignId}`);
}

export async function createCampaign(
  orgId: string,
  body: CampaignBody
): Promise<PromoCampaign> {
  if (USE_MOCK) {
    const campaign: PromoCampaign = {
      id: `mc000000-0000-4000-8000-${String(mockCampaigns.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      name: body.name,
      type: body.type ?? "promotion",
      status: "draft",
      channels: body.channels ?? [],
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      priority: body.priority ?? 0,
      stackable: body.stackable ?? false,
      budgetCap: body.budgetCap,
      budgetSpent: 0,
      rules: body.rules,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCampaigns = [...mockCampaigns, campaign];
    return mockDelay(campaign);
  }
  return merPost<PromoCampaign>(`${base(orgId)}/campaigns`, body);
}

export async function updateCampaign(
  orgId: string,
  campaignId: string,
  body: Partial<CampaignBody>
): Promise<PromoCampaign> {
  if (USE_MOCK) {
    mockCampaigns = mockCampaigns.map(c =>
      c.id === campaignId ? { ...c, ...body, updatedAt: Date.now() } : c
    );
    return mockDelay(mockCampaigns.find(c => c.id === campaignId) as PromoCampaign);
  }
  return merPatch<PromoCampaign>(`${base(orgId)}/campaigns/${campaignId}`, body);
}

async function campaignAction(
  orgId: string,
  campaignId: string,
  action: "activate" | "pause" | "end",
  next: CampaignStatus
): Promise<PromoCampaign> {
  if (USE_MOCK) {
    mockCampaigns = mockCampaigns.map(c =>
      c.id === campaignId ? { ...c, status: next, updatedAt: Date.now() } : c
    );
    return mockDelay(mockCampaigns.find(c => c.id === campaignId) as PromoCampaign);
  }
  return merPost<PromoCampaign>(`${base(orgId)}/campaigns/${campaignId}/${action}`, {});
}

export const activateCampaign = (orgId: string, campaignId: string) =>
  campaignAction(orgId, campaignId, "activate", "active");
export const pauseCampaign = (orgId: string, campaignId: string) =>
  campaignAction(orgId, campaignId, "pause", "paused");
export const endCampaign = (orgId: string, campaignId: string) =>
  campaignAction(orgId, campaignId, "end", "ended");

export async function getCampaignBudgetLog(
  orgId: string,
  campaignId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PromotionUsage>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(mockUsages.filter(u => u.campaignId === campaignId), page, pageSize)
    );
  }
  return pageOf<PromotionUsage>(`${base(orgId)}/campaigns/${campaignId}/budget-log`, {
    page,
    pageSize,
  });
}

export async function recordUsage(
  orgId: string,
  body: { orderReference: string; usages: { campaignId: string; amount: number }[] }
): Promise<PromotionUsage[]> {
  if (USE_MOCK) {
    const recorded = body.usages.map((u, i) => ({
      id: `mu000000-0000-4000-8000-${String(mockUsages.length + i + 1).padStart(12, "0")}`,
      tenantId: "mock",
      campaignId: u.campaignId,
      orderReference: body.orderReference,
      amount: u.amount,
      recordedAt: Date.now(),
    }));
    mockUsages = [...mockUsages, ...recorded];
    mockCampaigns = mockCampaigns.map(c => {
      const used = recorded
        .filter(r => r.campaignId === c.id)
        .reduce((s, r) => s + r.amount, 0);
      return used > 0 ? { ...c, budgetSpent: c.budgetSpent + used } : c;
    });
    return mockDelay(recorded);
  }
  return merPost<PromotionUsage[]>(`${base(orgId)}/record-usage`, body);
}

// ── Evaluate (promotion preview, shared with POS/B2B) ─────────────────────
export interface EvaluateBody {
  lines: BasketLine[];
  channel?: string;
  paymentMethod?: string;
  customerId?: string;
  customerSegmentIds?: string[];
  voucherCode?: string;
  at?: number;
}

export async function evaluatePromotions(
  orgId: string,
  body: EvaluateBody
): Promise<PromotionEvaluation> {
  if (USE_MOCK) {
    const subtotal = body.lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
    const discounts: DiscountLine[] = [];
    const now = body.at ?? Date.now();
    for (const campaign of mockCampaigns) {
      if (campaign.status !== "active") continue;
      if (now < campaign.startsAt || now > campaign.endsAt) continue;
      if (
        campaign.budgetCap !== undefined &&
        campaign.budgetSpent >= campaign.budgetCap
      )
        continue;
      for (const rule of campaign.rules) {
        if (rule.kind !== "percent" && rule.kind !== "fixed") continue;
        if (rule.minSubtotal !== undefined && subtotal < rule.minSubtotal) continue;
        let amount =
          rule.kind === "percent"
            ? Math.floor((subtotal * (rule.percentOff ?? 0)) / 100)
            : (rule.fixedOff ?? 0);
        if (rule.maxDiscount !== undefined) amount = Math.min(amount, rule.maxDiscount);
        if (amount > 0) {
          discounts.push({
            campaignId: campaign.id,
            campaignName: campaign.name,
            ruleKind: rule.kind,
            amount,
          });
          if (!campaign.stackable) break;
        }
      }
    }
    const totalDiscount = discounts.reduce((s, d) => s + d.amount, 0);
    return mockDelay({
      subtotal,
      discounts,
      gifts: [],
      totalDiscount,
      payable: subtotal - totalDiscount,
    });
  }
  return merPost<PromotionEvaluation>(`${base(orgId)}/evaluate`, body);
}

// ── Vouchers ───────────────────────────────────────────────────────────────
export interface VoucherBody {
  code: string;
  campaignId?: string;
  discountKind: DiscountKind;
  percentOff?: number;
  fixedOff?: number;
  maxDiscount?: number;
  minSubtotal?: number;
  maxUses: number;
  perCustomerLimit?: number;
  startsAt?: number;
  endsAt?: number;
}

export async function listVouchers(
  orgId: string,
  filter: { status?: VoucherStatus; campaignId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Voucher>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockVouchers.filter(
          v =>
            (!filter.status || v.status === filter.status) &&
            (!filter.campaignId || v.campaignId === filter.campaignId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Voucher>(`${base(orgId)}/vouchers`, { ...filter, page, pageSize });
}

export async function createVoucher(
  orgId: string,
  body: VoucherBody
): Promise<Voucher> {
  if (USE_MOCK) {
    const voucher: Voucher = {
      id: `mv000000-0000-4000-8000-${String(mockVouchers.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      usedCount: 0,
      perCustomerLimit: body.perCustomerLimit ?? 1,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockVouchers = [...mockVouchers, voucher];
    return mockDelay(voucher);
  }
  return merPost<Voucher>(`${base(orgId)}/vouchers`, body);
}

export async function disableVoucher(
  orgId: string,
  voucherId: string
): Promise<Voucher> {
  if (USE_MOCK) {
    mockVouchers = mockVouchers.map(v =>
      v.id === voucherId ? { ...v, status: "disabled" as const, updatedAt: Date.now() } : v
    );
    return mockDelay(mockVouchers.find(v => v.id === voucherId) as Voucher);
  }
  return merPost<Voucher>(`${base(orgId)}/vouchers/${voucherId}/disable`, {});
}

export async function redeemVoucher(
  orgId: string,
  body: { code: string; customerId?: string; orderReference: string; discount: number; at?: number }
): Promise<VoucherRedemption> {
  if (USE_MOCK) {
    const voucher = mockVouchers.find(v => v.code === body.code) as Voucher;
    const redemption: VoucherRedemption = {
      id: `mr000000-0000-4000-8000-${String(mockRedemptions.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      voucherId: voucher.id,
      customerId: body.customerId,
      orderReference: body.orderReference,
      discount: body.discount,
      redeemedAt: body.at ?? Date.now(),
    };
    mockRedemptions = [...mockRedemptions, redemption];
    mockVouchers = mockVouchers.map(v =>
      v.id === voucher.id ? { ...v, usedCount: v.usedCount + 1 } : v
    );
    return mockDelay(redemption);
  }
  return merPost<VoucherRedemption>(`${base(orgId)}/vouchers/redeem`, body);
}

export async function listRedemptions(
  orgId: string,
  filter: { voucherId?: string; customerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<VoucherRedemption>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockRedemptions.filter(
          r =>
            (!filter.voucherId || r.voucherId === filter.voucherId) &&
            (!filter.customerId || r.customerId === filter.customerId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<VoucherRedemption>(`${base(orgId)}/voucher-redemptions`, {
    ...filter,
    page,
    pageSize,
  });
}

// ── Flash sales ────────────────────────────────────────────────────────────
export async function listFlashItems(
  orgId: string,
  campaignId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<FlashSaleItem>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(mockFlashItems.filter(i => i.campaignId === campaignId), page, pageSize)
    );
  }
  return pageOf<FlashSaleItem>(`${base(orgId)}/campaigns/${campaignId}/flash-items`, {
    page,
    pageSize,
  });
}

export async function createFlashItem(
  orgId: string,
  campaignId: string,
  body: { sku: string; campaignPrice: number; quota: number }
): Promise<FlashSaleItem> {
  if (USE_MOCK) {
    const item: FlashSaleItem = {
      id: `mf000000-0000-4000-8000-${String(mockFlashItems.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      campaignId,
      sku: body.sku,
      campaignPrice: body.campaignPrice,
      quota: body.quota,
      reserved: 0,
      sold: 0,
      soldOutNotified: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockFlashItems = [...mockFlashItems, item];
    return mockDelay(item);
  }
  return merPost<FlashSaleItem>(`${base(orgId)}/campaigns/${campaignId}/flash-items`, body);
}

export async function reserveFlashItem(
  orgId: string,
  itemId: string,
  body: { quantity: number; orderReference: string }
): Promise<FlashReservation> {
  if (USE_MOCK) {
    const reservation: FlashReservation = {
      id: `mz000000-0000-4000-8000-${String(mockReservations.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      itemId,
      quantity: body.quantity,
      orderReference: body.orderReference,
      status: "reserved",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockReservations = [...mockReservations, reservation];
    mockFlashItems = mockFlashItems.map(i =>
      i.id === itemId ? { ...i, reserved: i.reserved + body.quantity } : i
    );
    return mockDelay(reservation);
  }
  return merPost<FlashReservation>(`${base(orgId)}/flash-items/${itemId}/reserve`, body);
}

export async function listReservations(
  orgId: string,
  filter: { itemId?: string; status?: FlashReservationStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FlashReservation>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockReservations.filter(
          r =>
            (!filter.itemId || r.itemId === filter.itemId) &&
            (!filter.status || r.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<FlashReservation>(`${base(orgId)}/flash-reservations`, {
    ...filter,
    page,
    pageSize,
  });
}

async function reservationAction(
  orgId: string,
  reservationId: string,
  action: "confirm" | "release",
  next: FlashReservationStatus
): Promise<FlashReservation> {
  if (USE_MOCK) {
    mockReservations = mockReservations.map(r =>
      r.id === reservationId ? { ...r, status: next, updatedAt: Date.now() } : r
    );
    return mockDelay(
      mockReservations.find(r => r.id === reservationId) as FlashReservation
    );
  }
  return merPost<FlashReservation>(
    `${base(orgId)}/flash-reservations/${reservationId}/${action}`,
    {}
  );
}

export const confirmReservation = (orgId: string, reservationId: string) =>
  reservationAction(orgId, reservationId, "confirm", "confirmed");
export const releaseReservation = (orgId: string, reservationId: string) =>
  reservationAction(orgId, reservationId, "release", "released");

// ── Abandoned carts ────────────────────────────────────────────────────────
export async function listCarts(
  orgId: string,
  filter: { status?: CartStatus; customerId?: string; channel?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CartSession>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockCarts.filter(
          c =>
            (!filter.status || c.status === filter.status) &&
            (!filter.customerId || c.customerId === filter.customerId) &&
            (!filter.channel || c.channel === filter.channel)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<CartSession>(`${base(orgId)}/carts`, { ...filter, page, pageSize });
}

export async function recordCartActivity(
  orgId: string,
  body: {
    customerId?: string;
    channel: string;
    externalCartId?: string;
    lines: BasketLine[];
    at?: number;
  }
): Promise<CartSession> {
  if (USE_MOCK) {
    const total = body.lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
    const existing = mockCarts.find(
      c =>
        c.channel === body.channel &&
        c.externalCartId === body.externalCartId &&
        c.status === "open"
    );
    if (existing) {
      const updated: CartSession = {
        ...existing,
        lines: body.lines,
        total,
        lastActivityAt: body.at ?? Date.now(),
        updatedAt: Date.now(),
      };
      mockCarts = mockCarts.map(c => (c.id === existing.id ? updated : c));
      return mockDelay(updated);
    }
    const cart: CartSession = {
      id: `mk000000-0000-4000-8000-${String(mockCarts.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      customerId: body.customerId,
      channel: body.channel,
      externalCartId: body.externalCartId,
      lines: body.lines,
      total,
      status: "open",
      reminderCount: 0,
      lastActivityAt: body.at ?? Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCarts = [...mockCarts, cart];
    return mockDelay(cart);
  }
  return merPost<CartSession>(`${base(orgId)}/carts/activity`, body);
}

export async function runCartReminders(
  orgId: string,
  body: { at?: number; idleMs?: number; maxReminders?: number; minIntervalMs?: number } = {}
): Promise<CartSession[]> {
  if (USE_MOCK) {
    const now = body.at ?? Date.now();
    const idleMs = body.idleMs ?? 3600000;
    const reminded = mockCarts.filter(
      c => c.status === "open" && now - c.lastActivityAt >= idleMs
    );
    mockCarts = mockCarts.map(c =>
      reminded.some(r => r.id === c.id)
        ? { ...c, reminderCount: c.reminderCount + 1, lastReminderAt: now, updatedAt: now }
        : c
    );
    return mockDelay(reminded);
  }
  return merPost<CartSession[]>(`${base(orgId)}/carts/run-reminders`, body);
}
