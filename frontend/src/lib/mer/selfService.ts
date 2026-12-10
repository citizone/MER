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

export interface ServiceBookingLink {
  id: string;
  tenantId: string;
  customerId: string;
  accountId: string;
  bookingId: string;
  createdAt: number;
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

const CSA1 = "cs111111-1111-4111-8111-111111111111";
const USER1 = "ua333333-3333-4333-8333-333333333333";
const CUST1 = "cu111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

// ── Accounts ───────────────────────────────────────────────────────────────
export async function listSelfServiceAccounts(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<CustomerAccount>> {
    return pageOf<CustomerAccount>(`${base(orgId)}/accounts`, { page, pageSize });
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
    `${base(orgId)}/accounts/${accountId}/deactivate`,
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
    return pageOf<SelfServiceOrder>(`${base(orgId)}/orders`, {
    userId,
    page,
    pageSize,
  });
}

export async function getCustomerOrder(
  orgId: string,
  userId: string,
  source: SelfServiceOrderSource,
  orderId: string
): Promise<SelfServiceOrder> {
    return merGet<SelfServiceOrder>(`${base(orgId)}/orders/${source}/${orderId}`, {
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
    `${base(orgId)}/orders/${source}/${orderId}/tracking`,
    { params: { userId } }
  );
}

export async function listCustomerReturns(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<ReturnRequest>> {
    return pageOf<ReturnRequest>(`${base(orgId)}/returns`, {
    userId,
    page,
    pageSize,
  });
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
): Promise<PageResult<ServiceBookingLink>> {
    return pageOf<ServiceBookingLink>(`${base(orgId)}/bookings`, {
    userId,
    page,
    pageSize,
  });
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
): Promise<ServiceBookingLink> {
    return merPost<ServiceBookingLink>(`${base(orgId)}/bookings`, body);
}
