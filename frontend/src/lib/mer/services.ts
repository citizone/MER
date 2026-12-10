import {
  merGet,
  merPatch,
  merPost,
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

const EMP = "e1111111-1111-4111-8111-111111111111";
const CUST = "c1111111-1111-4111-8111-111111111111";
const OFF1 = "51111111-1111-4111-8111-111111111111";
const OFF2 = "52222222-2222-4222-8222-222222222222";
const BK1 = "b1111111-1111-4111-8111-111111111111";
const BK2 = "b2222222-2222-4222-8222-222222222222";
const T0 = 1733500000000;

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
    return merGet<ServiceOffering>(`${base(orgId)}/offerings/${offeringId}`);
}

export async function createOffering(
  orgId: string,
  body: OfferingBody
): Promise<ServiceOffering> {
    return merPost<ServiceOffering>(`${base(orgId)}/offerings`, body);
}

export async function updateOffering(
  orgId: string,
  offeringId: string,
  body: Partial<OfferingBody> & { active?: boolean }
): Promise<ServiceOffering> {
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
    return pageOf<Booking>(`${base(orgId)}/bookings`, { ...filter, page, pageSize });
}

export async function getBooking(orgId: string, bookingId: string): Promise<Booking> {
    return merGet<Booking>(`${base(orgId)}/bookings/${bookingId}`);
}

export async function createBooking(
  orgId: string,
  body: BookingBody
): Promise<Booking> {
    return merPost<Booking>(`${base(orgId)}/bookings`, body);
}

async function bookingAction(
  orgId: string,
  bookingId: string,
  action: "confirm" | "cancel" | "no-show",
  next: BookingStatus
): Promise<Booking> {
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
    return merPost<BookingReminder[]>(`${base(orgId)}/reminders/dispatch`, { at });
}
