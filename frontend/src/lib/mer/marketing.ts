import {
  merGet,
  merPatch,
  merPost,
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

const CAMP1 = "mc111111-1111-4111-8111-111111111111";
const CAMP2 = "mc222222-2222-4222-8222-222222222222";
const VOU1 = "mv111111-1111-4111-8111-111111111111";
const FLS1 = "mf111111-1111-4111-8111-111111111111";
const CART1 = "mk111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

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
    return merGet<PromoCampaign>(`${base(orgId)}/campaigns/${campaignId}`);
}

export async function createCampaign(
  orgId: string,
  body: CampaignBody
): Promise<PromoCampaign> {
    return merPost<PromoCampaign>(`${base(orgId)}/campaigns`, body);
}

export async function updateCampaign(
  orgId: string,
  campaignId: string,
  body: Partial<CampaignBody>
): Promise<PromoCampaign> {
    return merPatch<PromoCampaign>(`${base(orgId)}/campaigns/${campaignId}`, body);
}

async function campaignAction(
  orgId: string,
  campaignId: string,
  action: "activate" | "pause" | "end",
  next: CampaignStatus
): Promise<PromoCampaign> {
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
    return pageOf<PromotionUsage>(`${base(orgId)}/campaigns/${campaignId}/budget-log`, {
    page,
    pageSize,
  });
}

export async function recordUsage(
  orgId: string,
  body: { orderReference: string; usages: { campaignId: string; amount: number }[] }
): Promise<PromotionUsage[]> {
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
    return pageOf<Voucher>(`${base(orgId)}/vouchers`, { ...filter, page, pageSize });
}

export async function createVoucher(
  orgId: string,
  body: VoucherBody
): Promise<Voucher> {
    return merPost<Voucher>(`${base(orgId)}/vouchers`, body);
}

export async function disableVoucher(
  orgId: string,
  voucherId: string
): Promise<Voucher> {
    return merPost<Voucher>(`${base(orgId)}/vouchers/${voucherId}/disable`, {});
}

export async function redeemVoucher(
  orgId: string,
  body: { code: string; customerId?: string; orderReference: string; discount: number; at?: number }
): Promise<VoucherRedemption> {
    return merPost<VoucherRedemption>(`${base(orgId)}/vouchers/redeem`, body);
}

export async function listRedemptions(
  orgId: string,
  filter: { voucherId?: string; customerId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<VoucherRedemption>> {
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
    return merPost<FlashSaleItem>(`${base(orgId)}/campaigns/${campaignId}/flash-items`, body);
}

export async function reserveFlashItem(
  orgId: string,
  itemId: string,
  body: { quantity: number; orderReference: string }
): Promise<FlashReservation> {
    return merPost<FlashReservation>(`${base(orgId)}/flash-items/${itemId}/reserve`, body);
}

export async function listReservations(
  orgId: string,
  filter: { itemId?: string; status?: FlashReservationStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<FlashReservation>> {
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
    return merPost<CartSession>(`${base(orgId)}/carts/activity`, body);
}

export async function runCartReminders(
  orgId: string,
  body: { at?: number; idleMs?: number; maxReminders?: number; minIntervalMs?: number } = {}
): Promise<CartSession[]> {
    return merPost<CartSession[]>(`${base(orgId)}/carts/run-reminders`, body);
}
