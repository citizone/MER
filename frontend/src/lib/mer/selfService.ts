import { merGet, merPost, merPut, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// customer-self-service API surface (frontend Phase 6 — FE-15).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/sales/modules/
// customer-self-service/domain/customer-self-service.ts). Isolation
// is the core invariant (CSS-01/CSS-09): a self-service account links
// exactly one login user to exactly one CRM customer, and every read
// or write is scoped by that link — the customer id is never accepted
// from the client; customer-facing calls carry the caller's userId
// and the service scopes them. These admin screens manage the
// accounts and inspect the same scoped views the customer sees.
//
// ─────────────────────────────────────────────────────────────────────────────

export type NotificationChannel = "push" | "sms" | "email" | "zalo";
export type NotificationTopic = "order" | "promotion" | "warranty" | "loyalty";

export interface CustomerAccount {
  id: string;
  tenantId: string;
  userId: string;
  customerId: string;
  displayName?: string;
  email?: string;
  notificationPreferences: Partial<
    Record<NotificationTopic, NotificationChannel[]>
  >;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type SelfServiceOrderSource = "pos" | "omnichannel" | "b2b";

export interface SelfServiceOrderLine {
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface SelfServiceOrder {
  source: SelfServiceOrderSource;
  id: string;
  number?: string;
  status: string;
  lines: SelfServiceOrderLine[];
  total: number;
  createdAt: number;
}

export interface SelfServiceOrderTracking {
  source: SelfServiceOrderSource;
  orderId: string;
  shipmentId: string | null;
  shipmentNumber?: string;
  shipmentStatus?: string;
  trackingCode?: string;
  events: { status: string; occurredAt: number; note?: string }[];
}

export type ReturnRequestStatus = "requested" | "cancelled";

export interface ReturnRequest {
  id: string;
  tenantId: string;
  customerId: string;
  accountId: string;
  source: SelfServiceOrderSource;
  orderId: string;
  lines: SelfServiceOrderLine[];
  reason: string;
  status: ReturnRequestStatus;
  policyWindowDays: number;
  policyWindowEndsAt: number;
  correlationId: string;
  createdAt: number;
}

export interface SelfServiceBooking {
  id: string;
  tenantId: string;
  number: string;
  serviceId: string;
  employeeId: string;
  customerId?: string;
  resourceId?: string;
  startsAt: number;
  endsAt: number;
  status: string;
  price: number;
  vatRate: number;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SelfServiceLoyalty {
  customerId: string;
  pointsBalance: number;
  pointsSpendable: number;
  pointsToVnd: number;
  pointsTier: string;
  spendTier: string;
  effectiveTier: string;
  discountPercentByCategory: Record<string, number>;
}

export interface SelfServiceWarrantyItem {
  serialId: string;
  serial: string;
  sku: string;
  coverage: string;
  warrantyExpiresAt: number;
  claims: { id: string; number: string; status: string; issue: string }[];
}

const base = (orgId: string) => `/orgs/${orgId}/self-service`;

export const selfServiceOrgId = (): string => getDefaultOrgId();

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

// ── Accounts ───────────────────────────────────────────────────────────────
export async function listSelfServiceAccounts(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<CustomerAccount>> {
  const data: any = await merGet<any>(`${base(orgId)}/accounts`, {
    params: { page, pageSize },
  });
  return toPage<CustomerAccount>(data, page, pageSize);
}

export async function createSelfServiceAccount(
  orgId: string,
  body: { userId: string; customerId: string; displayName?: string; email?: string }
): Promise<CustomerAccount> {
    return merPost<CustomerAccount>(`${base(orgId)}/accounts`, body);
}

export async function deactivateSelfServiceAccount(
  orgId: string,
  accountId: string
): Promise<CustomerAccount> {
    return merPost<CustomerAccount>(
    `${base(orgId)}/accounts/${encodeURIComponent(accountId)}/deactivate`,
    {}
  );
}

export async function updateNotificationPreferences(
  orgId: string,
  body: {
    userId: string;
    preferences: Partial<Record<NotificationTopic, NotificationChannel[]>>;
  }
): Promise<CustomerAccount> {
    return merPut<CustomerAccount>(`${base(orgId)}/notification-preferences`, body);
}

// ── Customer-scoped views (carry the caller's userId, CSS-01) ──────────────
export async function listCustomerOrders(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SelfServiceOrder>> {
  const data: any = await merGet<any>(`${base(orgId)}/orders`, {
    params: { userId, page, pageSize },
  });
  return toPage<SelfServiceOrder>(data, page, pageSize);
}

export async function getCustomerOrder(
  orgId: string,
  userId: string,
  source: SelfServiceOrderSource,
  orderId: string
): Promise<SelfServiceOrder> {
    return merGet<SelfServiceOrder>(`${base(orgId)}/orders/${encodeURIComponent(source)}/${encodeURIComponent(orderId)}`, {
    params: { userId },
  });
}

export async function getOrderTracking(
  orgId: string,
  userId: string,
  source: SelfServiceOrderSource,
  orderId: string
): Promise<SelfServiceOrderTracking> {
    return merGet<SelfServiceOrderTracking>(
    `${base(orgId)}/orders/${encodeURIComponent(source)}/${encodeURIComponent(orderId)}/tracking`,
    { params: { userId } }
  );
}

export async function listCustomerReturns(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ReturnRequest>> {
  const data: any = await merGet<any>(`${base(orgId)}/returns`, {
    params: { userId, page, pageSize },
  });
  return toPage<ReturnRequest>(data, page, pageSize);
}

export async function createReturnRequest(
  orgId: string,
  body: {
    userId: string;
    source: SelfServiceOrderSource;
    orderId: string;
    lines?: SelfServiceOrderLine[];
    reason: string;
  }
): Promise<ReturnRequest> {
    return merPost<ReturnRequest>(`${base(orgId)}/returns`, body);
}

export async function getCustomerLoyalty(
  orgId: string,
  userId: string
): Promise<SelfServiceLoyalty> {
    return merGet<SelfServiceLoyalty>(`${base(orgId)}/loyalty`, {
    params: { userId },
  });
}

export async function listCustomerWarranty(
  orgId: string,
  userId: string
): Promise<SelfServiceWarrantyItem[]> {
    const data: any = await merGet<any>(`${base(orgId)}/warranty`, {
    params: { userId },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function listCustomerBookings(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SelfServiceBooking>> {
  const data: any = await merGet<any>(`${base(orgId)}/bookings`, {
    params: { userId, page, pageSize },
  });
  return toPage<SelfServiceBooking>(data, page, pageSize);
}

export async function createCustomerBooking(
  orgId: string,
  body: {
    userId: string;
    serviceId: string;
    employeeId: string;
    startsAt: number;
    resourceId?: string;
    notes?: string;
  }
): Promise<SelfServiceBooking> {
    return merPost<SelfServiceBooking>(`${base(orgId)}/bookings`, body);
}

// ── Portal summary, reorder, benefit wallet (CSS-UP26) ─────────────────────
export interface PortalSummary {
  customerId: string;
  displayName?: string;
  loyalty: SelfServiceLoyalty;
  recentOrders: SelfServiceOrder[];
  totalOrders: number;
  warranty: {
    total: number;
    inWarranty: number;
    items: SelfServiceWarrantyItem[];
  };
  upcomingBookings: SelfServiceBooking[];
  recentReturns: ReturnRequest[];
  wallet: BenefitWallet;
}

export async function getPortalSummary(
  orgId: string,
  userId: string
): Promise<PortalSummary> {
  return merGet<PortalSummary>(`${base(orgId)}/portal-summary`, {
    params: { userId },
  });
}

export interface ReorderDraft {
  id: string;
  tenantId: string;
  customerId: string;
  source: SelfServiceOrderSource;
  sourceOrderId: string;
  lines: SelfServiceOrderLine[];
  estimatedTotal: number;
  status: "draft" | "confirmed" | "cancelled";
  createdAt: number;
  confirmedAt?: number;
}

export async function createReorder(
  orgId: string,
  userId: string,
  source: SelfServiceOrderSource,
  orderId: string
): Promise<ReorderDraft> {
  return merPost<ReorderDraft>(
    `${base(orgId)}/orders/${encodeURIComponent(source)}/${encodeURIComponent(orderId)}/reorder`,
    { userId }
  );
}

export async function listReorders(
  orgId: string,
  userId: string
): Promise<ReorderDraft[]> {
  return merGet<ReorderDraft[]>(`${base(orgId)}/reorders`, {
    params: { userId },
  });
}

export async function confirmReorder(
  orgId: string,
  userId: string,
  reorderId: string
): Promise<ReorderDraft> {
  return merPost<ReorderDraft>(
    `${base(orgId)}/reorders/${encodeURIComponent(reorderId)}/confirm`,
    { userId }
  );
}

export type BenefitKind = "prepaid" | "voucher" | "treatment";

export interface BenefitBalance {
  id: string;
  tenantId: string;
  customerId: string;
  kind: BenefitKind;
  label: string;
  balanceAmount?: number;
  sessionsTotal?: number;
  sessionsUsed?: number;
  sessionsRemaining?: number;
  expiresAt?: number;
  status: "active" | "exhausted" | "expired";
  createdAt: number;
  updatedAt: number;
}

export interface BenefitWallet {
  items: BenefitBalance[];
  totalPrepaidBalance: number;
  treatmentSessionsRemaining: number;
}

export interface CustomerWallet extends BenefitWallet {
  customerId: string;
  loyalty: SelfServiceLoyalty;
}

export async function getCustomerWallet(
  orgId: string,
  userId: string
): Promise<CustomerWallet> {
  return merGet<CustomerWallet>(`${base(orgId)}/wallet`, {
    params: { userId },
  });
}

export async function issueBenefit(
  orgId: string,
  body: {
    customerId: string;
    kind: BenefitKind;
    label: string;
    balanceAmount?: number;
    sessionsTotal?: number;
    expiresAt?: number;
  }
): Promise<BenefitBalance> {
  return merPost<BenefitBalance>(`${base(orgId)}/wallet/balances`, body);
}

export interface BenefitUse {
  id: string;
  tenantId: string;
  balanceId: string;
  customerId: string;
  amount?: number;
  sessions?: number;
  idempotencyKey: string;
  createdAt: number;
}

export async function useBenefit(
  orgId: string,
  userId: string,
  balanceId: string,
  body: { amount?: number; sessions?: number; idempotencyKey: string }
): Promise<{ balance: BenefitBalance; use: BenefitUse }> {
  return merPost<{ balance: BenefitBalance; use: BenefitUse }>(
    `${base(orgId)}/wallet/balances/${balanceId}/use`,
    { userId, ...body }
  );
}
