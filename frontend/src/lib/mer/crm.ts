import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type CustomerType = "individual" | "business";
export type MembershipTier = "standard" | "silver" | "gold" | "platinum";
export type CustomerStatus = "active" | "merged";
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
const MOCK_SEGMENTS: CustomerSegment[] = [
  { id: "11111111-1111-4111-8111-111111111111", tenantId: "mock", name: "Khách VIP", description: "Chi tiêu cao, ưu tiên chăm sóc riêng", createdAt: 1733000000000 },
  { id: "22222222-2222-4222-8222-222222222222", tenantId: "mock", name: "Sinh viên", description: "Đối tượng ưu đãi học sinh – sinh viên", createdAt: 1733000000000 },
];

let mockCustomers: Customer[] = [
  {
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    tenantId: "mock",
    type: "individual",
    name: "Nguyễn Văn An",
    phone: "0901234567",
    email: "an.nguyen@example.com",
    address: "Quận 1, TP.HCM",
    segmentIds: [MOCK_SEGMENTS[0].id],
    loyaltyPoints: 6200,
    tier: "gold",
    spendCurrentYear: 18500000,
    spendPreviousYear: 9200000,
    spendTier: "gold",
    birthDate: "1990-05-12",
    status: "active",
    isWalkIn: false,
    createdAt: 1733000000000,
    updatedAt: 1733465000000,
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    tenantId: "mock",
    type: "business",
    name: "Công ty TNHH Minh Phát",
    phone: "02839123456",
    email: "ketoan@minhphat.example.com",
    taxCode: "0312345678",
    address: "KCN Tân Bình, TP.HCM",
    segmentIds: [],
    loyaltyPoints: 850,
    tier: "standard",
    spendCurrentYear: 4200000,
    spendPreviousYear: 0,
    spendTier: "silver",
    status: "active",
    isWalkIn: false,
    createdAt: 1733100000000,
    updatedAt: 1733200000000,
  },
];

const MOCK_LOTS: PointLot[] = [
  { id: "lot-1", tenantId: "mock", customerId: mockCustomers[0].id, reference: "ORD-100231", pointsGranted: 2000, pointsRemaining: 2000, earnedAt: 1733440000000, expiresAt: 1764976000000 },
  { id: "lot-2", tenantId: "mock", customerId: mockCustomers[0].id, reference: "ORD-100240", pointsGranted: 4200, pointsRemaining: 4200, earnedAt: 1733465000000, expiresAt: 1765001000000 },
];

const MOCK_TRANSACTIONS: PointTransaction[] = [
  { id: "ptx-2", tenantId: "mock", customerId: mockCustomers[0].id, type: "earn", points: 4200, reference: "ORD-100240", createdAt: 1733465000000 },
  { id: "ptx-1", tenantId: "mock", customerId: mockCustomers[0].id, type: "earn", points: 2000, reference: "ORD-100231", createdAt: 1733440000000 },
];

const MOCK_PURCHASES: PurchaseRecord[] = [
  { id: "pur-2", tenantId: "mock", customerId: mockCustomers[0].id, orderId: "ORD-100240", total: 22236500, pointsEarned: 4200, occurredAt: 1733465000000 },
  { id: "pur-1", tenantId: "mock", customerId: mockCustomers[0].id, orderId: "ORD-100231", total: 10500000, pointsEarned: 2000, occurredAt: 1733440000000 },
];

let mockCampaigns: WinbackCampaign[] = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    tenantId: "mock",
    name: "Winback 90 ngày — SMS",
    inactiveDays: 90,
    channel: "sms",
    messageTemplate: "Chào {name}, đã {days} ngày chưa gặp lại bạn. Tặng bạn ưu đãi quay lại hôm nay!",
    active: true,
    createdAt: 1733300000000,
    updatedAt: 1733300000000,
  },
];

// ── Customers ──────────────────────────────────────────────────────────────
export async function listCustomers(
  orgId: string,
  filter: { segmentId?: string; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Customer>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockCustomers.filter(
          c =>
            (!filter.segmentId || c.segmentIds.includes(filter.segmentId)) &&
            (!filter.search ||
              c.name.toLowerCase().includes(filter.search.toLowerCase()) ||
              (c.phone ?? "").includes(filter.search))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Customer>(base(orgId), { ...filter, page, pageSize });
}

export async function getCustomer(
  orgId: string,
  customerId: string
): Promise<Customer> {
  if (USE_MOCK) {
    return mockDelay(mockCustomers.find(c => c.id === customerId) as Customer);
  }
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
  if (USE_MOCK) {
    const customer: Customer = {
      id: `99999999-9999-4999-8999-${String(mockCustomers.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      segmentIds: [],
      loyaltyPoints: 0,
      tier: "standard",
      spendCurrentYear: 0,
      spendPreviousYear: 0,
      spendTier: "standard",
      status: "active",
      isWalkIn: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockCustomers = [customer, ...mockCustomers];
    return mockDelay(customer);
  }
  return merPost<Customer>(base(orgId), body);
}

export async function listPurchases(
  orgId: string,
  customerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PurchaseRecord>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        MOCK_PURCHASES.filter(p => p.customerId === customerId),
        page,
        pageSize
      )
    );
  }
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
  if (USE_MOCK) {
    const customer = mockCustomers.find(c => c.id === customerId) as Customer;
    return mockDelay({
      customerId,
      balance: customer.loyaltyPoints,
      spendable: customer.loyaltyPoints,
      expiredPending: 0,
      pointsToVnd: 1,
      lots: MOCK_LOTS.filter(l => l.customerId === customerId),
    });
  }
  return merGet<PointsBalance>(`${base(orgId)}/${customerId}/points`);
}

export async function listPointTransactions(
  orgId: string,
  customerId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PointTransaction>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        MOCK_TRANSACTIONS.filter(t => t.customerId === customerId),
        page,
        pageSize
      )
    );
  }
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
  if (USE_MOCK) {
    const tx: PointTransaction = {
      id: `ptx-${Date.now()}`,
      tenantId: "mock",
      customerId,
      type: "adjust",
      createdAt: Date.now(),
      ...body,
    };
    mockCustomers = mockCustomers.map(c =>
      c.id === customerId
        ? { ...c, loyaltyPoints: c.loyaltyPoints + body.points }
        : c
    );
    return mockDelay(tx);
  }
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
  if (USE_MOCK) {
    const c = mockCustomers.find(x => x.id === customerId) as Customer;
    return mockDelay({
      customerId,
      pointsTier: c.tier,
      spendTier: c.spendTier,
      effectiveTier: "gold",
      spendCurrentYear: c.spendCurrentYear,
      spendPreviousYear: c.spendPreviousYear,
      spendTotal: c.spendCurrentYear + c.spendPreviousYear,
      discountPercentByCategory: { default: 2, phones: 3, accessories: 10 },
      birthdayVoucherEligible: true,
      birthdayVoucherClaimedThisYear: false,
    });
  }
  return merGet<CustomerBenefits>(`${base(orgId)}/${customerId}/benefits`, {
    params: categoryId ? { categoryId } : {},
  });
}

export async function getClv(
  orgId: string,
  customerId: string
): Promise<CustomerClv> {
  if (USE_MOCK) {
    return mockDelay({
      customerId,
      historicalValue: 32736500,
      grossValue: 32736500,
      orderCount: 2,
      returnCount: 0,
      averageOrderValue: 16368250,
      firstPurchaseAt: 1733440000000,
      lastPurchaseAt: 1733465000000,
      monthsObserved: 1,
      ordersPerMonth: 2,
      retentionFactor: 1,
      projectedNext12MonthsValue: 392838000,
      clv: 425574500,
      computedAt: Date.now(),
    });
  }
  return merGet<CustomerClv>(`${base(orgId)}/${customerId}/clv`);
}

// ── Segments (configuration) ───────────────────────────────────────────────
export async function listSegments(orgId: string): Promise<CustomerSegment[]> {
  if (USE_MOCK) return mockDelay([...MOCK_SEGMENTS]);
  const data: any = await merGet<any>(`${base(orgId)}/segments`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createSegment(
  orgId: string,
  body: { name: string; description?: string }
): Promise<CustomerSegment> {
  if (USE_MOCK) {
    const segment: CustomerSegment = {
      id: `44444444-4444-4444-8444-${String(MOCK_SEGMENTS.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      createdAt: Date.now(),
      ...body,
    };
    MOCK_SEGMENTS.push(segment);
    return mockDelay(segment);
  }
  return merPost<CustomerSegment>(`${base(orgId)}/segments`, body);
}

export async function assignSegment(
  orgId: string,
  customerId: string,
  segmentId: string
): Promise<Customer> {
  if (USE_MOCK) {
    mockCustomers = mockCustomers.map(c =>
      c.id === customerId && !c.segmentIds.includes(segmentId)
        ? { ...c, segmentIds: [...c.segmentIds, segmentId] }
        : c
    );
    return mockDelay(mockCustomers.find(c => c.id === customerId) as Customer);
  }
  return merPost<Customer>(`${base(orgId)}/${customerId}/segments`, {
    segmentId,
  });
}

// ── Merge ──────────────────────────────────────────────────────────────────
export async function mergeCustomers(
  orgId: string,
  body: { primaryId: string; duplicateId: string }
): Promise<Customer> {
  if (USE_MOCK) {
    mockCustomers = mockCustomers.map(c =>
      c.id === body.duplicateId
        ? { ...c, status: "merged" as CustomerStatus, mergedIntoId: body.primaryId }
        : c
    );
    return mockDelay(
      mockCustomers.find(c => c.id === body.primaryId) as Customer
    );
  }
  return merPost<Customer>(`${base(orgId)}/merge`, body);
}

// ── Winback campaigns ──────────────────────────────────────────────────────
export async function listWinbackCampaigns(
  orgId: string
): Promise<WinbackCampaign[]> {
  if (USE_MOCK) return mockDelay([...mockCampaigns]);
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
  if (USE_MOCK) {
    const campaign: WinbackCampaign = {
      id: `55555555-5555-4555-8555-${String(mockCampaigns.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      channel: "sms",
      ...body,
    };
    mockCampaigns = [campaign, ...mockCampaigns];
    return mockDelay(campaign);
  }
  return merPost<WinbackCampaign>(`${base(orgId)}/winback-campaigns`, body);
}

export async function runWinbackCampaign(
  orgId: string,
  campaignId: string
): Promise<WinbackOutreach[]> {
  if (USE_MOCK) return mockDelay([]);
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
  if (USE_MOCK) return mockDelay(mockPage([], page, pageSize));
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
  if (USE_MOCK) {
    return mockDelay({
      chainId: body.chainId,
      ownerTenantId: "mock",
      memberTenantIds: body.memberTenantIds,
      pointsToVnd: body.pointsToVnd ?? 1,
      enabled: body.enabled ?? true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }
  return merPost<ChainConfig>(`${base(orgId)}/chains`, body);
}

export async function getChain(
  orgId: string,
  chainId: string
): Promise<ChainConfig> {
  if (USE_MOCK) {
    return mockDelay({
      chainId,
      ownerTenantId: "mock",
      memberTenantIds: ["tenant-hcm", "tenant-hn"],
      pointsToVnd: 1,
      enabled: true,
      createdAt: 1733300000000,
      updatedAt: 1733300000000,
    });
  }
  return merGet<ChainConfig>(`${base(orgId)}/chains/${chainId}`);
}

export async function getChainSettlement(
  orgId: string,
  chainId: string
): Promise<ChainSettlement> {
  if (USE_MOCK) {
    return mockDelay({
      chainId,
      pointsToVnd: 1,
      stores: [
        { tenantId: "tenant-hcm", pointsIn: 1200, pointsOut: 300, netPoints: 900, pointsSettlementVnd: 900, vouchersIssuedValue: 500000, vouchersRedeemedValue: 200000, netSettlementVnd: 1200 },
        { tenantId: "tenant-hn", pointsIn: 300, pointsOut: 1200, netPoints: -900, pointsSettlementVnd: -900, vouchersIssuedValue: 0, vouchersRedeemedValue: 300000, netSettlementVnd: -1200 },
      ],
    });
  }
  return merGet<ChainSettlement>(`${base(orgId)}/chains/${chainId}/settlement`);
}

export async function listChainTransfers(
  orgId: string,
  chainId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ChainTransfer>> {
  if (USE_MOCK) return mockDelay(mockPage([], page, pageSize));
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
  if (USE_MOCK) {
    return mockDelay({
      chainId,
      chainCustomerKey: "0901234567",
      pointsToVnd: 1,
      stores: [
        { tenantId: "tenant-hcm", customerId, balance: 6200, spendable: 6200 },
        { tenantId: "tenant-hn", balance: 0, spendable: 0 },
      ],
      totalSpendable: 6200,
    });
  }
  return merGet<ChainPointsView>(`${base(orgId)}/${customerId}/chain-points`, {
    params: { chainId },
  });
}

export async function getVoucherWallet(
  orgId: string,
  customerId: string,
  chainId: string
): Promise<ChainVoucher[]> {
  if (USE_MOCK) return mockDelay([]);
  const data: any = await merGet<any>(
    `${base(orgId)}/${customerId}/voucher-wallet`,
    { params: { chainId } }
  );
  return Array.isArray(data) ? data : (data?.vouchers ?? data?.items ?? []);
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
  if (USE_MOCK) {
    mockCustomers = mockCustomers.map(c =>
      c.id === customerId ? { ...c, ...body, updatedAt: Date.now() } : c
    );
    return mockDelay(mockCustomers.find(c => c.id === customerId) as Customer);
  }
  return merPatch<Customer>(`${base(orgId)}/${customerId}`, body);
}
