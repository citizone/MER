import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// customer-crm API surface (frontend Phase 2 — Sales core wave).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/sales/modules/customer-crm/
// domain/customer.ts): one customer record per tenant shared by every
// sales channel; loyalty points live in an append-only ledger of lots
// (GAP-06); the benefit-facing tier is the higher of the points tier
// and the spend tier (GAP-05).
//
// ─────────────────────────────────────────────────────────────────────────────

export type CustomerType = "individual" | "business";
export type MembershipTier = "standard" | "silver" | "gold" | "platinum";
export type CustomerStatus = "active" | "merged" | "archived";
export type WinbackChannel = "sms" | "email" | "zalo" | "in-app";
export type WinbackOutreachStatus = "sent" | "reactivated";
export type ChainVoucherStatus = "active" | "redeemed";

export interface CustomerAudience {
  kind: "student" | "teacher";
  verified: boolean;
}

export interface Customer {
  id: string;
  tenantId: string;
  type: CustomerType;
  name: string;
  phone?: string;
  email?: string;
  taxCode?: string;
  address?: string;
  segmentIds: string[];
  loyaltyPoints: number;
  tier: MembershipTier;
  spendCurrentYear: number;
  spendPreviousYear: number;
  spendTier: MembershipTier;
  birthDate?: string;
  audience?: CustomerAudience;
  status: CustomerStatus;
  mergedIntoId?: string;
  isWalkIn: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CustomerSegment {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  createdAt: number;
}

export interface PurchaseRecord {
  id: string;
  tenantId: string;
  customerId: string;
  orderId: string;
  total: number;
  pointsEarned: number;
  occurredAt: number;
  correlationId?: string;
}

export interface PointLot {
  id: string;
  tenantId: string;
  customerId: string;
  reference: string;
  pointsGranted: number;
  pointsRemaining: number;
  earnedAt: number;
  expiresAt: number;
}

export type PointTransactionType = "earn" | "spend" | "expire" | "adjust";

export interface PointTransaction {
  id: string;
  tenantId: string;
  customerId: string;
  type: PointTransactionType;
  points: number;
  reference: string;
  lotAllocations?: { lotId: string; points: number }[];
  vndValue?: number;
  reason?: string;
  createdAt: number;
  correlationId?: string;
}

export interface PointsBalance {
  customerId: string;
  balance: number;
  spendable: number;
  expiredPending: number;
  pointsToVnd: number;
  lots: PointLot[];
}

export interface CustomerBenefits {
  customerId: string;
  pointsTier: MembershipTier;
  spendTier: MembershipTier;
  effectiveTier: MembershipTier;
  spendCurrentYear: number;
  spendPreviousYear: number;
  spendTotal: number;
  discountPercentByCategory: Record<string, number>;
  discountPercent?: number;
  birthdayVoucherEligible: boolean;
  birthdayVoucherClaimedThisYear: boolean;
  audience?: CustomerAudience;
}

export interface CustomerClv {
  customerId: string;
  historicalValue: number;
  grossValue: number;
  orderCount: number;
  returnCount: number;
  averageOrderValue: number;
  firstPurchaseAt: number | null;
  lastPurchaseAt: number | null;
  monthsObserved: number;
  ordersPerMonth: number;
  retentionFactor: number;
  projectedNext12MonthsValue: number;
  clv: number;
  computedAt: number;
}

export interface WinbackCampaign {
  id: string;
  tenantId: string;
  name: string;
  inactiveDays: number;
  channel: WinbackChannel;
  messageTemplate: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WinbackOutreach {
  id: string;
  tenantId: string;
  campaignId: string;
  customerId: string;
  channel: WinbackChannel;
  message: string;
  daysSinceLastPurchase: number;
  status: WinbackOutreachStatus;
  sentAt: number;
  reactivatedAt?: number;
  correlationId: string;
}

export interface ChainConfig {
  chainId: string;
  ownerTenantId: string;
  memberTenantIds: string[];
  pointsToVnd: number;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ChainTransfer {
  id: string;
  chainId: string;
  fromTenantId: string;
  toTenantId: string;
  fromCustomerId: string;
  toCustomerId: string;
  chainCustomerKey: string;
  points: number;
  reference: string;
  createdAt: number;
  correlationId?: string;
}

export interface ChainSettlement {
  chainId: string;
  pointsToVnd: number;
  stores: {
    tenantId: string;
    pointsIn: number;
    pointsOut: number;
    netPoints: number;
    pointsSettlementVnd: number;
    vouchersIssuedValue: number;
    vouchersRedeemedValue: number;
    netSettlementVnd: number;
  }[];
}

export interface ChainPointsView {
  chainId: string;
  chainCustomerKey: string;
  pointsToVnd: number;
  stores: {
    tenantId: string;
    customerId?: string;
    balance: number;
    spendable: number;
  }[];
  totalSpendable: number;
}

export interface ChainVoucher {
  id: string;
  chainId: string;
  chainCustomerKey: string;
  issuedTenantId: string;
  issuedCustomerId: string;
  valueVnd: number;
  status: ChainVoucherStatus;
  redeemedTenantId?: string;
  redeemedAt?: number;
  createdAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/customers`;

export const crmOrgId = (): string => getDefaultOrgId();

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

// ── Customers ──────────────────────────────────────────────────────────────
export async function listCustomers(
  orgId: string,
  filter: { segmentId?: string; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Customer>> {
    return pageOf<Customer>(base(orgId), { ...filter, page, pageSize });
}

export async function getCustomer(
  orgId: string,
  customerId: string
): Promise<Customer> {
    return merGet<Customer>(`${base(orgId)}/${customerId}`);
}

export async function createCustomer(
  orgId: string,
  body: {
    type: CustomerType;
    name: string;
    phone?: string;
    email?: string;
    taxCode?: string;
    address?: string;
    birthDate?: string;
  }
): Promise<Customer> {
    return merPost<Customer>(base(orgId), body);
}

export async function listPurchases(
  orgId: string,
  customerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseRecord>> {
    return pageOf<PurchaseRecord>(`${base(orgId)}/${customerId}/purchases`, {
    page,
    pageSize,
  });
}

// ── Points ledger & benefits ───────────────────────────────────────────────
export async function getPointsBalance(
  orgId: string,
  customerId: string
): Promise<PointsBalance> {
    return merGet<PointsBalance>(`${base(orgId)}/${customerId}/points`);
}

export async function listPointTransactions(
  orgId: string,
  customerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PointTransaction>> {
    return pageOf<PointTransaction>(
    `${base(orgId)}/${customerId}/points/transactions`,
    { page, pageSize }
  );
}

export async function adjustPoints(
  orgId: string,
  customerId: string,
  body: { points: number; reference: string; reason?: string }
): Promise<PointTransaction> {
    return merPost<PointTransaction>(
    `${base(orgId)}/${customerId}/points/adjust`,
    body
  );
}

export async function getBenefits(
  orgId: string,
  customerId: string,
  categoryId?: string
): Promise<CustomerBenefits> {
    return merGet<CustomerBenefits>(`${base(orgId)}/${customerId}/benefits`, {
    params: categoryId ? { categoryId } : {},
  });
}

export async function getClv(
  orgId: string,
  customerId: string
): Promise<CustomerClv> {
    return merGet<CustomerClv>(`${base(orgId)}/${customerId}/clv`);
}

// ── Segments (configuration) ───────────────────────────────────────────────
export async function listSegments(orgId: string): Promise<CustomerSegment[]> {
    const data: any = await merGet<any>(`${base(orgId)}/segments`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createSegment(
  orgId: string,
  body: { name: string; description?: string }
): Promise<CustomerSegment> {
    return merPost<CustomerSegment>(`${base(orgId)}/segments`, body);
}

export async function assignSegment(
  orgId: string,
  customerId: string,
  segmentId: string
): Promise<Customer> {
    return merPost<Customer>(`${base(orgId)}/${customerId}/segments`, {
    segmentId,
  });
}

// ── Merge ──────────────────────────────────────────────────────────────────
export async function mergeCustomers(
  orgId: string,
  body: { primaryId: string; duplicateId: string }
): Promise<Customer> {
    return merPost<Customer>(`${base(orgId)}/merge`, body);
}

// ── Winback campaigns ──────────────────────────────────────────────────────
export async function listWinbackCampaigns(
  orgId: string
): Promise<WinbackCampaign[]> {
    const data: any = await merGet<any>(`${base(orgId)}/winback-campaigns`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createWinbackCampaign(
  orgId: string,
  body: {
    name: string;
    inactiveDays: number;
    channel?: WinbackChannel;
    messageTemplate: string;
  }
): Promise<WinbackCampaign> {
    return merPost<WinbackCampaign>(`${base(orgId)}/winback-campaigns`, body);
}

export async function runWinbackCampaign(
  orgId: string,
  campaignId: string
): Promise<WinbackOutreach[]> {
    const data: any = await merPost<any>(
    `${base(orgId)}/winback-campaigns/${campaignId}/run`,
    {}
  );
  return Array.isArray(data) ? data : (data?.outreaches ?? data?.items ?? []);
}

export async function listWinbackOutreaches(
  orgId: string,
  campaignId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WinbackOutreach>> {
    return pageOf<WinbackOutreach>(
    `${base(orgId)}/winback-campaigns/${campaignId}/outreaches`,
    { page, pageSize }
  );
}

// ── Chains (GAP-17) ────────────────────────────────────────────────────────
export async function configureChain(
  orgId: string,
  body: {
    chainId: string;
    memberTenantIds: string[];
    pointsToVnd?: number;
    enabled?: boolean;
  }
): Promise<ChainConfig> {
    return merPost<ChainConfig>(`${base(orgId)}/chains`, body);
}

export async function getChain(
  orgId: string,
  chainId: string
): Promise<ChainConfig> {
    return merGet<ChainConfig>(`${base(orgId)}/chains/${chainId}`);
}

export async function getChainSettlement(
  orgId: string,
  chainId: string
): Promise<ChainSettlement> {
    return merGet<ChainSettlement>(`${base(orgId)}/chains/${chainId}/settlement`);
}

export async function listChainTransfers(
  orgId: string,
  chainId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ChainTransfer>> {
    return pageOf<ChainTransfer>(`${base(orgId)}/chains/${chainId}/transfers`, {
    page,
    pageSize,
  });
}

export async function getChainPoints(
  orgId: string,
  customerId: string,
  chainId: string
): Promise<ChainPointsView> {
    return merGet<ChainPointsView>(`${base(orgId)}/${customerId}/chain-points`, {
    params: { chainId },
  });
}

export async function getVoucherWallet(
  orgId: string,
  customerId: string,
  chainId: string
): Promise<ChainVoucher[]> {
    const data: any = await merGet<any>(
    `${base(orgId)}/${customerId}/voucher-wallet`,
    { params: { chainId } }
  );
  return Array.isArray(data) ? data : (data?.vouchers ?? data?.items ?? []);
}

/** Soft delete: archives the customer; history stays for audit. */
export async function deleteCustomer(
  orgId: string,
  customerId: string
): Promise<Customer> {
    return merDelete<Customer>(`${base(orgId)}/${customerId}`);
}

// Re-exported so screens can patch a customer through the same surface.
export async function updateCustomer(
  orgId: string,
  customerId: string,
  body: Partial<{
    name: string;
    phone: string;
    email: string;
    taxCode: string;
    address: string;
    birthDate: string;
  }>
): Promise<Customer> {
    return merPatch<Customer>(`${base(orgId)}/${customerId}`, body);
}
