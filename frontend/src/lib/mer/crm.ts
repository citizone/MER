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

function toPage<T>(data: any, page: number, pageSize: number): PageResult<T> {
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
  const data: any = await merGet<any>(`${base(orgId)}`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<Customer>(data, page, pageSize);
}

export async function getCustomer(
  orgId: string,
  customerId: string
): Promise<Customer> {
    return merGet<Customer>(`${base(orgId)}/${encodeURIComponent(customerId)}`);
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
    consent?: { channels: WinbackChannel[]; source?: string };
    audience?: CustomerAudience;
  }
): Promise<Customer> {
    return merPost<Customer>(`${base(orgId)}`, body);
}

export async function listPurchases(
  orgId: string,
  customerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseRecord>> {
  const data: any = await merGet<any>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/purchases`,
    { params: { page, pageSize } }
  );
  return toPage<PurchaseRecord>(data, page, pageSize);
}

// ── Points ledger & benefits ───────────────────────────────────────────────
export async function getPointsBalance(
  orgId: string,
  customerId: string
): Promise<PointsBalance> {
    return merGet<PointsBalance>(`${base(orgId)}/${encodeURIComponent(customerId)}/points`);
}

export async function listPointTransactions(
  orgId: string,
  customerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PointTransaction>> {
  const data: any = await merGet<any>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/points/transactions`,
    { params: { page, pageSize } }
  );
  return toPage<PointTransaction>(data, page, pageSize);
}

export interface AdjustPointsResult {
  transaction: PointTransaction;
  customer: Customer;
}

export async function adjustPoints(
  orgId: string,
  customerId: string,
  body: { points: number; reference: string; reason?: string }
): Promise<AdjustPointsResult> {
    return merPost<AdjustPointsResult>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/points/adjust`,
    body
  );
}

export async function getBenefits(
  orgId: string,
  customerId: string,
  categoryId?: string
): Promise<CustomerBenefits> {
    return merGet<CustomerBenefits>(`${base(orgId)}/${encodeURIComponent(customerId)}/benefits`, {
    params: categoryId ? { categoryId } : {},
  });
}

export async function getClv(
  orgId: string,
  customerId: string
): Promise<CustomerClv> {
    return merGet<CustomerClv>(`${base(orgId)}/${encodeURIComponent(customerId)}/clv`);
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
    return merPost<Customer>(`${base(orgId)}/${encodeURIComponent(customerId)}/segments`, {
    segmentId,
  });
}

// ── Merge ──────────────────────────────────────────────────────────────────
export interface MergeCustomersResult {
  primary: Customer;
  duplicate: Customer;
  movedPurchases: number;
  movedPoints: number;
}

export async function mergeCustomers(
  orgId: string,
  body: { primaryId: string; duplicateId: string }
): Promise<MergeCustomersResult> {
    return merPost<MergeCustomersResult>(`${base(orgId)}/merge`, body);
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

export interface WinbackRunResult {
  campaignId: string;
  targeted: number;
  sent: number;
  skippedAlreadyContacted: number;
  skippedNoConsent: number;
}

export async function runWinbackCampaign(
  orgId: string,
  campaignId: string
): Promise<WinbackRunResult> {
    return merPost<WinbackRunResult>(
    `${base(orgId)}/winback-campaigns/${encodeURIComponent(campaignId)}/run`,
    {}
  );
}

export async function listWinbackOutreaches(
  orgId: string,
  campaignId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<WinbackOutreach>> {
  const data: any = await merGet<any>(
    `${base(orgId)}/winback-campaigns/${encodeURIComponent(campaignId)}/outreaches`,
    { params: { page, pageSize } }
  );
  return toPage<WinbackOutreach>(data, page, pageSize);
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
    return merGet<ChainConfig>(`${base(orgId)}/chains/${encodeURIComponent(chainId)}`);
}

export async function getChainSettlement(
  orgId: string,
  chainId: string
): Promise<ChainSettlement> {
    return merGet<ChainSettlement>(`${base(orgId)}/chains/${encodeURIComponent(chainId)}/settlement`);
}

export async function listChainTransfers(
  orgId: string,
  chainId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ChainTransfer>> {
  const data: any = await merGet<any>(
    `${base(orgId)}/chains/${encodeURIComponent(chainId)}/transfers`,
    { params: { page, pageSize } }
  );
  return toPage<ChainTransfer>(data, page, pageSize);
}

export async function getChainPoints(
  orgId: string,
  customerId: string,
  chainId: string
): Promise<ChainPointsView> {
    return merGet<ChainPointsView>(`${base(orgId)}/${encodeURIComponent(customerId)}/chain-points`, {
    params: { chainId },
  });
}

export async function getVoucherWallet(
  orgId: string,
  customerId: string,
  chainId: string
): Promise<ChainVoucher[]> {
    const data: any = await merGet<any>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/voucher-wallet`,
    { params: { chainId } }
  );
  return Array.isArray(data) ? data : (data?.vouchers ?? data?.items ?? []);
}

/** Soft delete: archives the customer; history stays for audit. */
export async function deleteCustomer(
  orgId: string,
  customerId: string
): Promise<Customer> {
    return merDelete<Customer>(`${base(orgId)}/${encodeURIComponent(customerId)}`);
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
    return merPatch<Customer>(`${base(orgId)}/${encodeURIComponent(customerId)}`, body);
}

// ── At-risk, consent, birthday, points spend/expire ────────────────────────
export interface AtRiskCustomer {
  customerId: string;
  name: string;
  phone?: string;
  lastPurchaseAt: number;
  daysSinceLastPurchase: number;
  typicalCycleDays: number;
  overdueRatio: number;
  riskScore: number;
  riskLevel: "low" | "medium" | "high";
  orderCount: number;
  totalSpend: number;
}

export async function listAtRiskCustomers(
  orgId: string,
  filter: { minRiskScore?: number; limit?: number } = {}
): Promise<AtRiskCustomer[]> {
  return merGet<AtRiskCustomer[]>(`${base(orgId)}/at-risk`, {
    params: filter,
  });
}

export async function updateCustomerConsent(
  orgId: string,
  customerId: string,
  body: { channels: WinbackChannel[]; source?: string }
): Promise<Customer> {
  return merPatch<Customer>(`${base(orgId)}/${encodeURIComponent(customerId)}/consent`, body);
}

export interface BirthdayVoucher {
  id: string;
  tenantId: string;
  customerId: string;
  kind: "birthday-voucher";
  year: number;
  status: "issued";
  createdAt: number;
}

export async function claimBirthdayVoucher(
  orgId: string,
  customerId: string,
  year?: number
): Promise<BirthdayVoucher> {
  return merPost<BirthdayVoucher>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/benefits/birthday-voucher`,
    year === undefined ? {} : { year }
  );
}

export interface SpendPointsResult {
  transaction: PointTransaction;
  customer: Customer;
  vndValue: number;
}

export async function spendPoints(
  orgId: string,
  customerId: string,
  body: { points: number; reference: string }
): Promise<SpendPointsResult> {
  return merPost<SpendPointsResult>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/points/spend`,
    body
  );
}

export async function expirePoints(
  orgId: string,
  customerId: string
): Promise<{ expiredPoints: number; transactions: PointTransaction[] }> {
  return merPost<{ expiredPoints: number; transactions: PointTransaction[] }>(
    `${base(orgId)}/${customerId}/points/expire`,
    {}
  );
}

// ── Chain points transfer/spend + voucher issue/redeem ─────────────────────
export async function transferChainPoints(
  orgId: string,
  customerId: string,
  body: {
    chainId: string;
    toTenantId: string;
    points: number;
    reference: string;
  }
): Promise<{
  transfer: ChainTransfer;
  fromCustomer: Customer;
  toCustomer: Customer;
}> {
  return merPost<{
    transfer: ChainTransfer;
    fromCustomer: Customer;
    toCustomer: Customer;
  }>(`${base(orgId)}/${customerId}/chain-points/transfer`, body);
}

export async function spendChainPoints(
  orgId: string,
  customerId: string,
  body: { chainId: string; points: number; reference: string }
): Promise<SpendPointsResult & { transfers: ChainTransfer[] }> {
  return merPost<SpendPointsResult & { transfers: ChainTransfer[] }>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/chain-points/spend`,
    body
  );
}

export async function issueChainVoucher(
  orgId: string,
  customerId: string,
  body: { chainId: string; valueVnd: number }
): Promise<ChainVoucher> {
  return merPost<ChainVoucher>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/chain-vouchers`,
    body
  );
}

export async function redeemChainVoucher(
  orgId: string,
  customerId: string,
  voucherId: string,
  chainId: string
): Promise<ChainVoucher> {
  return merPost<ChainVoucher>(
    `${base(orgId)}/${encodeURIComponent(customerId)}/voucher-wallet/${encodeURIComponent(voucherId)}/redeem`,
    { chainId }
  );
}

// ── Leads (P0-3MANG: captured from public submissions) ────────────────────
export type CrmLeadPillar = "platform" | "tech" | "market";
export type CrmLeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "closed"
  | "cancelled";

export interface CrmLead {
  id: string;
  tenantId: string;
  customerId: string;
  submissionId: string;
  kind: string;
  pillar: CrmLeadPillar;
  sourcePath: string;
  channel: string;
  name: string;
  phone: string;
  email?: string;
  subject: string;
  message: string;
  status: CrmLeadStatus;
  note: string;
  history: { at: number; action: string; note?: string }[];
  createdAt: number;
  updatedAt: number;
}

export async function listCrmLeads(
  orgId: string,
  filter: { status?: string; pillar?: string; kind?: string; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<CrmLead>> {
  const data: any = await merGet<any>(`${base(orgId)}/leads`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<CrmLead>(data, page, pageSize);
}

export async function getCrmLead(
  orgId: string,
  leadId: string
): Promise<CrmLead> {
  return merGet<CrmLead>(`${base(orgId)}/leads/${encodeURIComponent(leadId)}`);
}

export async function updateCrmLead(
  orgId: string,
  leadId: string,
  body: { status?: CrmLeadStatus; note?: string }
): Promise<CrmLead> {
  return merPatch<CrmLead>(`${base(orgId)}/leads/${encodeURIComponent(leadId)}`, body);
}

// ── Lead charts (CRM dashboard: series by day/week/month/quarter/year) ─────
export interface LeadTimeSeries {
  granularity: "day" | "week" | "month" | "quarter" | "year";
  timezone: "UTC";
  range: { from: number; to: number };
  categories: { key: string; label: string; bucketStart: number }[];
  series: { key: string; unit: "count"; data: number[] }[];
  totals: {
    leads: number;
    closed: number;
    cancelled: number;
    conversionPercent: number;
  };
}

export interface LeadBreakdown {
  groupBy: "status" | "pillar" | "kind" | "channel";
  range: { from: number; to: number };
  labels: string[];
  series: number[];
  items: { key: string; value: number; percent: number }[];
  total: number;
}

export async function getLeadTimeSeries(
  orgId: string,
  query: {
    granularity?: LeadTimeSeries["granularity"];
    from?: string;
    to?: string;
    pillar?: string;
    status?: string;
    kind?: string;
  } = {}
): Promise<LeadTimeSeries> {
  return merGet<LeadTimeSeries>(`${base(orgId)}/leads/charts/time-series`, {
    params: { ...query },
  });
}

export async function getLeadBreakdown(
  orgId: string,
  query: {
    groupBy?: LeadBreakdown["groupBy"];
    from?: string;
    to?: string;
    pillar?: string;
  } = {}
): Promise<LeadBreakdown> {
  return merGet<LeadBreakdown>(`${base(orgId)}/leads/charts/breakdown`, {
    params: { ...query },
  });
}
