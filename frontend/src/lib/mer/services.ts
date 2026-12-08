import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// services-booking API surface (frontend Phase 5 — Industry, FE-13 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/industry/modules/services-booking/
// domain/services-booking.ts): a service business sells time — an
// offering defines duration + fee, a booking reserves one provider
// (HRM employee) and optionally one resource for one slot, and the
// backend slot guard rejects overlaps. Completing a booking recognises
// the fee through accounting and records the visit in CRM; the admin
// screens below drive exactly that surface.
//
// Reminders are records, not a transport: the module tracks what is
// due and when it was marked sent; SMS/Zalo/email delivery belongs to
// the notifications layer (stated on the reminders screen).
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export interface ServiceOffering {
  id: string;
  tenantId: string;
  name: string;
  durationMinutes: number;
  price: number;
  vatRate: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type BookingStatus =
  | "booked"
  | "confirmed"
  | "done"
  | "cancelled"
  | "no-show";

export interface Booking {
  id: string;
  tenantId: string;
  number: string;
  serviceId: string;
  employeeId: string;
  customerId?: string;
  resourceId?: string;
  startsAt: number;
  endsAt: number;
  status: BookingStatus;
  price: number;
  vatRate: number;
  notes?: string;
  journalEntryId?: string;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type ReminderStatus = "scheduled" | "sent" | "cancelled";

export interface BookingReminder {
  id: string;
  tenantId: string;
  bookingId: string;
  channel: string;
  scheduledFor: number;
  status: ReminderStatus;
  sentAt?: number;
  createdAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/services`;

export const servicesOrgId = (): string => getDefaultOrgId();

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
const EMP = "e1111111-1111-4111-8111-111111111111";
const CUST = "c1111111-1111-4111-8111-111111111111";
const OFF1 = "51111111-1111-4111-8111-111111111111";
const OFF2 = "52222222-2222-4222-8222-222222222222";
const BK1 = "b1111111-1111-4111-8111-111111111111";
const BK2 = "b2222222-2222-4222-8222-222222222222";
const T0 = 1733500000000;

let mockOfferings: ServiceOffering[] = [
  {
    id: OFF1,
    tenantId: "mock",
    name: "Cắt tóc & gội đầu",
    durationMinutes: 60,
    price: 250000,
    vatRate: 0.1,
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: OFF2,
    tenantId: "mock",
    name: "Khám tổng quát",
    durationMinutes: 30,
    price: 500000,
    vatRate: 0,
    active: true,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockBookings: Booking[] = [
  {
    id: BK1,
    tenantId: "mock",
    number: "BK-0001",
    serviceId: OFF1,
    employeeId: EMP,
    customerId: CUST,
    startsAt: T0 + 86400000,
    endsAt: T0 + 86400000 + 3600000,
    status: "confirmed",
    price: 250000,
    vatRate: 0.1,
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: BK2,
    tenantId: "mock",
    number: "BK-0002",
    serviceId: OFF2,
    employeeId: EMP,
    startsAt: T0 + 90000000,
    endsAt: T0 + 90000000 + 1800000,
    status: "booked",
    price: 500000,
    vatRate: 0,
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockReminders: BookingReminder[] = [
  {
    id: "r1111111-1111-4111-8111-111111111111",
    tenantId: "mock",
    bookingId: BK1,
    channel: "zalo",
    scheduledFor: T0 + 82800000,
    status: "scheduled",
    createdAt: T0,
  },
  {
    id: "r2222222-2222-4222-8222-222222222222",
    tenantId: "mock",
    bookingId: BK2,
    channel: "sms",
    scheduledFor: T0 + 3600000,
    status: "sent",
    sentAt: T0 + 3600000,
    createdAt: T0,
  },
];

// ── Offerings (configuration) ──────────────────────────────────────────────
export interface OfferingBody {
  name: string;
  durationMinutes: number;
  price: number;
  vatRate?: number;
}

export async function listOfferings(
  orgId: string,
  filter: { active?: boolean } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ServiceOffering>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockOfferings.filter(
          o => filter.active === undefined || o.active === filter.active
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<ServiceOffering>(`${base(orgId)}/offerings`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function getOffering(
  orgId: string,
  offeringId: string
): Promise<ServiceOffering> {
  if (USE_MOCK) {
    return mockDelay(mockOfferings.find(o => o.id === offeringId) as ServiceOffering);
  }
  return merGet<ServiceOffering>(`${base(orgId)}/offerings/${offeringId}`);
}

export async function createOffering(
  orgId: string,
  body: OfferingBody
): Promise<ServiceOffering> {
  if (USE_MOCK) {
    const offering: ServiceOffering = {
      id: `50000000-0000-4000-8000-${String(mockOfferings.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      name: body.name,
      durationMinutes: body.durationMinutes,
      price: body.price,
      vatRate: body.vatRate ?? 0,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockOfferings = [...mockOfferings, offering];
    return mockDelay(offering);
  }
  return merPost<ServiceOffering>(`${base(orgId)}/offerings`, body);
}

export async function updateOffering(
  orgId: string,
  offeringId: string,
  body: Partial<OfferingBody> & { active?: boolean }
): Promise<ServiceOffering> {
  if (USE_MOCK) {
    mockOfferings = mockOfferings.map(o =>
      o.id === offeringId ? { ...o, ...body, updatedAt: Date.now() } : o
    );
    return mockDelay(mockOfferings.find(o => o.id === offeringId) as ServiceOffering);
  }
  return merPatch<ServiceOffering>(`${base(orgId)}/offerings/${offeringId}`, body);
}

// ── Bookings ───────────────────────────────────────────────────────────────
export interface BookingBody {
  serviceId: string;
  employeeId: string;
  customerId?: string;
  resourceId?: string;
  startsAt: number;
  notes?: string;
  reminderOffsetMinutes?: number;
  reminderChannel?: string;
}

export async function listBookings(
  orgId: string,
  filter: {
    employeeId?: string;
    customerId?: string;
    status?: BookingStatus;
    from?: number;
    to?: number;
  } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Booking>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockBookings.filter(
          b =>
            (!filter.employeeId || b.employeeId === filter.employeeId) &&
            (!filter.customerId || b.customerId === filter.customerId) &&
            (!filter.status || b.status === filter.status) &&
            (filter.from === undefined || b.startsAt >= filter.from) &&
            (filter.to === undefined || b.startsAt <= filter.to)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Booking>(`${base(orgId)}/bookings`, { ...filter, page, pageSize });
}

export async function getBooking(orgId: string, bookingId: string): Promise<Booking> {
  if (USE_MOCK) {
    return mockDelay(mockBookings.find(b => b.id === bookingId) as Booking);
  }
  return merGet<Booking>(`${base(orgId)}/bookings/${bookingId}`);
}

export async function createBooking(
  orgId: string,
  body: BookingBody
): Promise<Booking> {
  if (USE_MOCK) {
    const offering = mockOfferings.find(o => o.id === body.serviceId);
    const booking: Booking = {
      id: `b0000000-0000-4000-8000-${String(mockBookings.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      number: `BK-${String(mockBookings.length + 1).padStart(4, "0")}`,
      serviceId: body.serviceId,
      employeeId: body.employeeId,
      customerId: body.customerId,
      resourceId: body.resourceId,
      startsAt: body.startsAt,
      endsAt: body.startsAt + (offering?.durationMinutes ?? 60) * 60000,
      status: "booked",
      price: offering?.price ?? 0,
      vatRate: offering?.vatRate ?? 0,
      notes: body.notes,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockBookings = [...mockBookings, booking];
    if (body.reminderOffsetMinutes !== undefined) {
      mockReminders = [
        ...mockReminders,
        {
          id: `r0000000-0000-4000-8000-${String(mockReminders.length + 1).padStart(12, "0")}`,
          tenantId: "mock",
          bookingId: booking.id,
          channel: body.reminderChannel ?? "sms",
          scheduledFor: body.startsAt - body.reminderOffsetMinutes * 60000,
          status: "scheduled",
          createdAt: Date.now(),
        },
      ];
    }
    return mockDelay(booking);
  }
  return merPost<Booking>(`${base(orgId)}/bookings`, body);
}

async function bookingAction(
  orgId: string,
  bookingId: string,
  action: "confirm" | "cancel" | "no-show",
  next: BookingStatus
): Promise<Booking> {
  if (USE_MOCK) {
    mockBookings = mockBookings.map(b =>
      b.id === bookingId ? { ...b, status: next, updatedAt: Date.now() } : b
    );
    return mockDelay(mockBookings.find(b => b.id === bookingId) as Booking);
  }
  return merPost<Booking>(`${base(orgId)}/bookings/${bookingId}/${action}`, {});
}

export const confirmBooking = (orgId: string, bookingId: string) =>
  bookingAction(orgId, bookingId, "confirm", "confirmed");
export const cancelBooking = (orgId: string, bookingId: string) =>
  bookingAction(orgId, bookingId, "cancel", "cancelled");
export const markBookingNoShow = (orgId: string, bookingId: string) =>
  bookingAction(orgId, bookingId, "no-show", "no-show");

export async function completeBooking(
  orgId: string,
  bookingId: string,
  paymentMethod?: string
): Promise<Booking> {
  if (USE_MOCK) {
    mockBookings = mockBookings.map(b =>
      b.id === bookingId
        ? {
            ...b,
            status: "done" as const,
            completedAt: Date.now(),
            journalEntryId: "je-mock-0001",
            updatedAt: Date.now(),
          }
        : b
    );
    return mockDelay(mockBookings.find(b => b.id === bookingId) as Booking);
  }
  return merPost<Booking>(`${base(orgId)}/bookings/${bookingId}/complete`, {
    paymentMethod,
  });
}

// ── Reminders (configuration) ──────────────────────────────────────────────
export async function listReminders(
  orgId: string,
  filter: { status?: ReminderStatus; bookingId?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<BookingReminder>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockReminders.filter(
          r =>
            (!filter.status || r.status === filter.status) &&
            (!filter.bookingId || r.bookingId === filter.bookingId)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<BookingReminder>(`${base(orgId)}/reminders`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function dispatchReminders(
  orgId: string,
  at?: number
): Promise<BookingReminder[]> {
  if (USE_MOCK) {
    const now = at ?? Date.now();
    const due = mockReminders.filter(
      r => r.status === "scheduled" && r.scheduledFor <= now
    );
    mockReminders = mockReminders.map(r =>
      due.some(d => d.id === r.id)
        ? { ...r, status: "sent" as const, sentAt: now }
        : r
    );
    return mockDelay(due.map(r => ({ ...r, status: "sent" as const, sentAt: now })));
  }
  return merPost<BookingReminder[]>(`${base(orgId)}/reminders/dispatch`, { at });
}
