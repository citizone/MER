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
  action: "activate" | "pause" | "end"
): Promise<PromoCampaign> {
    return merPost<PromoCampaign>(`${base(orgId)}/campaigns/${campaignId}/${action}`, {});
}

export const activateCampaign = (orgId: string, campaignId: string) =>
  campaignAction(orgId, campaignId, "activate");
export const pauseCampaign = (orgId: string, campaignId: string) =>
  campaignAction(orgId, campaignId, "pause");
export const endCampaign = (orgId: string, campaignId: string) =>
  campaignAction(orgId, campaignId, "end");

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
    return merPost<PromotionUsage[]>(`${base(orgId)}/campaigns/record-usage`, body);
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
    return pageOf<VoucherRedemption>(`${base(orgId)}/redemptions`, {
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
    return pageOf<FlashSaleItem>(`${base(orgId)}/flash-sales`, {
    campaignId: campaignId || undefined,
    page,
    pageSize,
  });
}

export async function createFlashItem(
  orgId: string,
  campaignId: string,
  body: { sku: string; campaignPrice: number; quota: number }
): Promise<FlashSaleItem> {
    return merPost<FlashSaleItem>(`${base(orgId)}/flash-sales`, { campaignId, ...body });
}

export async function reserveFlashItem(
  orgId: string,
  itemId: string,
  body: { quantity: number; orderReference: string }
): Promise<FlashReservation> {
    return merPost<FlashReservation>(`${base(orgId)}/flash-sales/${itemId}/reserve`, body);
}

async function reservationAction(
  orgId: string,
  reservationId: string,
  action: "confirm" | "release"
): Promise<FlashReservation> {
    return merPost<FlashReservation>(
    `${base(orgId)}/flash-sales/reservations/${reservationId}/${action}`,
    {}
  );
}

export const confirmReservation = (orgId: string, reservationId: string) =>
  reservationAction(orgId, reservationId, "confirm");
export const releaseReservation = (orgId: string, reservationId: string) =>
  reservationAction(orgId, reservationId, "release");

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

// ── Journeys / outbound messages / personal offers (automation) ───────────
// Sending is a provider seam: queued messages stay
// "awaiting-messaging-provider" until a messaging provider is connected.
export type JourneyTrigger =
  | "cart-abandoned"
  | "first-purchase"
  | "inactive-30d"
  | "birthday"
  | "order-delivered";
export type MessageChannel = "sms" | "email" | "zalo" | "push";

export interface JourneyStep {
  delayHours: number;
  channel: MessageChannel;
  template: string;
}
export interface Journey {
  id: string;
  tenantId: string;
  name: string;
  trigger: JourneyTrigger;
  steps: JourneyStep[];
  status: "active" | "paused";
  createdAt: number;
}
export interface OutboundMessage {
  id: string;
  tenantId: string;
  customerId: string;
  channel: MessageChannel;
  content: string;
  status:
    | "awaiting-messaging-provider"
    | "skipped-no-consent"
    | "duplicate"
    | "sent"
    | "failed";
  createdAt: number;
}
export interface PersonalOffer {
  id: string;
  tenantId: string;
  customerId: string;
  voucherCode: string;
  baselineRevenue: number;
  attributedRevenue: number;
  discountGranted: number;
  incrementalRevenue: number;
  netIncremental: number;
  createdAt: number;
}

async function listOf<T>(path: string): Promise<T[]> {
  const data: any = await merGet<any>(path);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export const listJourneys = (orgId: string) =>
  listOf<Journey>(`${base(orgId)}/journeys`);
export const createJourney = (
  orgId: string,
  body: { name: string; trigger: JourneyTrigger; steps: JourneyStep[] }
) => merPost<Journey>(`${base(orgId)}/journeys`, body);
export const runDueJourneys = (orgId: string) =>
  merPost<{ processed: number; queued: number; skippedNoConsent: number }>(
    `${base(orgId)}/journeys/run-due`,
    {}
  );
export const listOutboundMessages = (orgId: string) =>
  listOf<OutboundMessage>(`${base(orgId)}/messages`);
export const dispatchMessage = (
  orgId: string,
  body: {
    customerId: string;
    channels: MessageChannel[];
    content: string;
    dedupeKey: string;
    consents?: Partial<Record<MessageChannel, boolean>>;
  }
) =>
  merPost<{ customerId: string; messages: OutboundMessage[] }>(
    `${base(orgId)}/messages/dispatch`,
    body
  );
export const listPersonalOffers = (orgId: string) =>
  listOf<PersonalOffer>(`${base(orgId)}/personal-offers`);
export const createPersonalOffer = (
  orgId: string,
  body: {
    customerId: string;
    percentOff: number;
    maxDiscount?: number;
    baselineRevenue?: number;
    validDays?: number;
  }
) =>
  merPost<{ offer: PersonalOffer; voucher: Voucher }>(
    `${base(orgId)}/personal-offers`,
    body
  );
