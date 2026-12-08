import { merGet, merPost, merPut, USE_MOCK, type PageResult } from "./api";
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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
const CSA1 = "cs111111-1111-4111-8111-111111111111";
const USER1 = "ua333333-3333-4333-8333-333333333333";
const CUST1 = "cu111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockAccounts: CustomerAccount[] = [
  {
    id: CSA1,
    tenantId: "mock",
    userId: USER1,
    customerId: CUST1,
    displayName: "Trần Khách Mới",
    email: "khach.moi@gmail.com",
    notificationPreferences: { order: ["push", "zalo"], promotion: ["email"] },
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

const mockOrders: SelfServiceOrder[] = [
  {
    source: "pos",
    id: "ord-1001",
    number: "HD-1001",
    status: "completed",
    lines: [
      { sku: "DT-XIAOMI-14", quantity: 1, unitPrice: 6490000, total: 6490000 },
    ],
    total: 6490000,
    createdAt: T0,
  },
];

let mockReturns: ReturnRequest[] = [
  {
    id: "rt1",
    tenantId: "mock",
    customerId: CUST1,
    accountId: CSA1,
    source: "pos",
    orderId: "ord-1001",
    lines: [
      { sku: "DT-XIAOMI-14", quantity: 1, unitPrice: 6490000, total: 6490000 },
    ],
    reason: "Máy lỗi màn hình",
    status: "requested",
    policyWindowDays: 30,
    policyWindowEndsAt: T0 + 30 * 86400000,
    correlationId: "corr-mock-return",
    createdAt: T0,
  },
];

let mockBookings: ServiceBookingLink[] = [
  {
    id: "bk1",
    tenantId: "mock",
    customerId: CUST1,
    accountId: CSA1,
    bookingId: "sb-2001",
    createdAt: T0,
  },
];

// ── Accounts ───────────────────────────────────────────────────────────────
export async function listSelfServiceAccounts(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<CustomerAccount>> {
  if (USE_MOCK) return mockDelay(mockPage(mockAccounts, page, pageSize));
  return pageOf<CustomerAccount>(`${base(orgId)}/accounts`, { page, pageSize });
}

export async function createSelfServiceAccount(
  orgId: string,
  body: { userId: string; customerId: string; displayName?: string; email?: string }
): Promise<CustomerAccount> {
  if (USE_MOCK) {
    const a: CustomerAccount = {
      id: `cs${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      notificationPreferences: {},
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...body,
    };
    mockAccounts = [a, ...mockAccounts];
    return mockDelay(a);
  }
  return merPost<CustomerAccount>(`${base(orgId)}/accounts`, body);
}

export async function deactivateSelfServiceAccount(
  orgId: string,
  accountId: string
): Promise<CustomerAccount> {
  if (USE_MOCK) {
    const a = mockAccounts.find(x => x.id === accountId) ?? mockAccounts[0];
    if (a) a.active = false;
    return mockDelay(a);
  }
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
  if (USE_MOCK) {
    const a = mockAccounts.find(x => x.userId === body.userId) ?? mockAccounts[0];
    if (a) a.notificationPreferences = body.preferences;
    return mockDelay(a);
  }
  return merPut<CustomerAccount>(`${base(orgId)}/notification-preferences`, body);
}

// ── Customer-scoped views (carry the caller's userId, CSS-01) ──────────────
export async function listCustomerOrders(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<SelfServiceOrder>> {
  if (USE_MOCK) return mockDelay(mockPage(mockOrders, page, pageSize));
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
  if (USE_MOCK) return mockDelay(mockOrders[0]);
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
  if (USE_MOCK) {
    return mockDelay({
      source,
      orderId,
      shipmentId: "sh-3001",
      shipmentNumber: "VD-3001",
      shipmentStatus: "in-transit",
      trackingCode: "MER3001VN",
      events: [
        { status: "picked-up", occurredAt: T0, note: "Đã lấy hàng tại kho chính" },
      ],
    });
  }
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
  if (USE_MOCK) return mockDelay(mockPage(mockReturns, page, pageSize));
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
  if (USE_MOCK) {
    const r: ReturnRequest = {
      id: `rt${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      customerId: CUST1,
      accountId: CSA1,
      source: body.source,
      orderId: body.orderId,
      lines: body.lines ?? [],
      reason: body.reason,
      status: "requested",
      policyWindowDays: 30,
      policyWindowEndsAt: Date.now() + 30 * 86400000,
      correlationId: "corr-mock",
      createdAt: Date.now(),
    };
    mockReturns = [r, ...mockReturns];
    return mockDelay(r);
  }
  return merPost<ReturnRequest>(`${base(orgId)}/returns`, body);
}

export async function getCustomerLoyalty(
  orgId: string,
  userId: string
): Promise<SelfServiceLoyalty> {
  if (USE_MOCK) {
    return mockDelay({
      customerId: CUST1,
      pointsBalance: 1250,
      pointsSpendable: 1100,
      pointsToVnd: 1,
      pointsTier: "silver",
      spendTier: "gold",
      effectiveTier: "gold",
      discountPercentByCategory: { "dien-thoai": 3 },
    });
  }
  return merGet<SelfServiceLoyalty>(`${base(orgId)}/loyalty`, {
    params: { userId },
  });
}

export async function listCustomerWarranty(
  orgId: string,
  userId: string
): Promise<SelfServiceWarrantyItem[]> {
  if (USE_MOCK) {
    return mockDelay([
      {
        serialId: "se1",
        serial: "XM14-000123",
        sku: "DT-XIAOMI-14",
        coverage: "in-warranty",
        warrantyExpiresAt: T0 + 365 * 86400000,
        claims: [],
      },
    ]);
  }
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
  if (USE_MOCK) return mockDelay(mockPage(mockBookings, page, pageSize));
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
  if (USE_MOCK) {
    const b: ServiceBookingLink = {
      id: `bk${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      customerId: CUST1,
      accountId: CSA1,
      bookingId: `sb-${Math.floor(Math.random() * 1e6)}`,
      createdAt: Date.now(),
    };
    mockBookings = [b, ...mockBookings];
    return mockDelay(b);
  }
  return merPost<ServiceBookingLink>(`${base(orgId)}/bookings`, body);
}
