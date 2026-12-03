import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../../../people/modules/hrm-payroll/public";
import { CustomerCrmService } from "../../../../sales/modules/customer-crm/public";
import { AccountingService } from "../../../../finance/modules/accounting/public";
import type { SalesPaymentMethod } from "../../../../finance/modules/accounting/public";
import type {
    Booking,
    BookingReminder,
    BookingStatus,
    ServiceOffering,
} from "../domain/services-booking";
import type { ServicesBookingStore } from "./services-booking-store";

export interface ServicesBookingServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    hrm: HrmPayrollService;
    crm: CustomerCrmService;
    accounting: AccountingService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

const DEFAULT_VAT_RATE = 0.1;
const DEFAULT_REMINDER_OFFSET_MINUTES = 60;
const ACTIVE_BOOKING_STATUSES: readonly BookingStatus[] = [
    "booked",
    "confirmed",
];

function assertMoney(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be a non-negative integer amount (VND)`,
            400,
        );
    }
    return value;
}

function assertPositiveInt(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new ApiError(
            "INVALID_QUANTITY",
            `${field} must be a positive integer`,
            400,
        );
    }
    return value;
}

function assertVatRate(value: unknown): number {
    if (typeof value !== "number" || !(value >= 0) || value > 1) {
        throw new ApiError(
            "INVALID_VAT_RATE",
            "vatRate must be between 0 and 1",
            400,
        );
    }
    return value;
}

function assertTimestamp(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
        throw new ApiError(
            "INVALID_TIMESTAMP",
            `${field} must be epoch milliseconds`,
            400,
        );
    }
    return value;
}

/**
 * Services & booking application service (SVC). Owns the offering
 * catalogue, the appointment book and its slot-conflict guard, and the
 * completion flow that turns a finished appointment into revenue: the
 * fee is posted through accounting's sales-revenue helper with the
 * booking id as the reference (so a retried completion can never post
 * twice) and the visit lands in the customer's CRM purchase history.
 * Reminders are tracked as records; sending them is a dispatch action
 * on those records, not a transport.
 */
export class ServicesBookingService {
    constructor(
        private readonly store: ServicesBookingStore,
        private readonly deps: ServicesBookingServiceDeps,
    ) {}

    // ── Offerings ───────────────────────────────────────────────────────

    createOffering(
        tenantId: string,
        input: {
            name: string;
            durationMinutes: number;
            price: number;
            vatRate?: number;
        },
        options: CallOptions = {},
    ): ServiceOffering {
        const name = assertNonEmptyString(input.name, "name");
        const durationMinutes = assertPositiveInt(
            input.durationMinutes,
            "durationMinutes",
        );
        const price = assertMoney(input.price, "price");
        const vatRate = assertVatRate(input.vatRate ?? DEFAULT_VAT_RATE);
        const now = Date.now();
        const offering: ServiceOffering = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            name,
            durationMinutes,
            price,
            vatRate,
            active: true,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertOffering(offering);
        this.audit(
            tenantId,
            options,
            "services-booking.offering-created",
            offering.id,
            {
                name,
                durationMinutes,
                price,
            },
        );
        return offering;
    }

    listOfferings(
        tenantId: string,
        filter: { active?: boolean } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<ServiceOffering> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listOfferings(tenantId)
            .filter(
                (offering) =>
                    filter.active === undefined ||
                    offering.active === filter.active,
            )
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getOffering(tenantId: string, offeringId: string): ServiceOffering {
        const offering = this.store.findOffering(tenantId, offeringId);
        if (!offering) {
            throw new ApiError(
                "OFFERING_NOT_FOUND",
                "Service offering not found",
                404,
            );
        }
        return offering;
    }

    updateOffering(
        tenantId: string,
        offeringId: string,
        patch: {
            name?: string;
            durationMinutes?: number;
            price?: number;
            vatRate?: number;
            active?: boolean;
        },
        options: CallOptions = {},
    ): ServiceOffering {
        const offering = this.getOffering(tenantId, offeringId);
        const updated: ServiceOffering = {
            ...offering,
            name:
                patch.name !== undefined
                    ? assertNonEmptyString(patch.name, "name")
                    : offering.name,
            durationMinutes:
                patch.durationMinutes !== undefined
                    ? assertPositiveInt(
                          patch.durationMinutes,
                          "durationMinutes",
                      )
                    : offering.durationMinutes,
            price:
                patch.price !== undefined
                    ? assertMoney(patch.price, "price")
                    : offering.price,
            vatRate:
                patch.vatRate !== undefined
                    ? assertVatRate(patch.vatRate)
                    : offering.vatRate,
            active: patch.active ?? offering.active,
            updatedAt: Date.now(),
        };
        this.store.updateOffering(updated);
        this.audit(
            tenantId,
            options,
            "services-booking.offering-updated",
            updated.id,
            {},
        );
        return updated;
    }

    // ── Bookings ────────────────────────────────────────────────────────

    createBooking(
        tenantId: string,
        input: {
            serviceId: string;
            employeeId: string;
            customerId?: string;
            resourceId?: string;
            startsAt: number;
            notes?: string;
            reminderOffsetMinutes?: number;
            reminderChannel?: string;
        },
        options: CallOptions = {},
    ): Booking {
        const offering = this.getOffering(tenantId, input.serviceId);
        if (!offering.active) {
            throw new ApiError(
                "OFFERING_INACTIVE",
                "Service offering is not bookable",
                409,
                { offeringId: offering.id },
            );
        }
        // The provider must be a real HRM employee of this tenant.
        this.deps.hrm.getEmployee(tenantId, input.employeeId);
        if (input.customerId) {
            this.deps.crm.resolveCustomer(tenantId, input.customerId);
        }
        const startsAt = assertTimestamp(input.startsAt, "startsAt");
        const endsAt = startsAt + offering.durationMinutes * 60_000;
        this.assertSlotFree(tenantId, {
            employeeId: input.employeeId,
            resourceId: input.resourceId,
            startsAt,
            endsAt,
        });
        const now = Date.now();
        const sequence = this.store.nextBookingSequence(tenantId);
        const booking: Booking = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            number: `BK-${String(sequence).padStart(4, "0")}`,
            serviceId: offering.id,
            employeeId: input.employeeId,
            customerId: input.customerId,
            resourceId: input.resourceId,
            startsAt,
            endsAt,
            status: "booked",
            price: offering.price,
            vatRate: offering.vatRate,
            notes: input.notes,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertBooking(booking);
        const offsetMinutes =
            input.reminderOffsetMinutes ?? DEFAULT_REMINDER_OFFSET_MINUTES;
        const reminder: BookingReminder = {
            id: randomUUID(),
            tenantId: booking.tenantId,
            bookingId: booking.id,
            channel: input.reminderChannel ?? "in-app",
            scheduledFor: startsAt - offsetMinutes * 60_000,
            status: "scheduled",
            createdAt: now,
        };
        this.store.insertReminder(reminder);
        this.audit(
            tenantId,
            options,
            "services-booking.booking-created",
            booking.id,
            {
                number: booking.number,
                serviceId: booking.serviceId,
                employeeId: booking.employeeId,
                startsAt,
                endsAt,
            },
        );
        return booking;
    }

    listBookings(
        tenantId: string,
        filter: {
            employeeId?: string;
            customerId?: string;
            status?: BookingStatus;
            from?: number;
            to?: number;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Booking> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listBookings(tenantId)
            .filter((booking) => {
                if (
                    filter.employeeId !== undefined &&
                    booking.employeeId !== filter.employeeId
                )
                    return false;
                if (
                    filter.customerId !== undefined &&
                    booking.customerId !== filter.customerId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    booking.status !== filter.status
                )
                    return false;
                if (filter.from !== undefined && booking.endsAt <= filter.from)
                    return false;
                if (filter.to !== undefined && booking.startsAt >= filter.to)
                    return false;
                return true;
            })
            .sort((a, b) => a.startsAt - b.startsAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getBooking(tenantId: string, bookingId: string): Booking {
        const booking = this.store.findBooking(tenantId, bookingId);
        if (!booking) {
            throw new ApiError("BOOKING_NOT_FOUND", "Booking not found", 404);
        }
        return booking;
    }

    confirmBooking(
        tenantId: string,
        bookingId: string,
        options: CallOptions = {},
    ): Booking {
        const booking = this.getBooking(tenantId, bookingId);
        if (booking.status !== "booked") {
            throw new ApiError(
                "BOOKING_NOT_CONFIRMABLE",
                `Booking in status ${booking.status} cannot be confirmed`,
                409,
                { bookingId, status: booking.status },
            );
        }
        const updated: Booking = {
            ...booking,
            status: "confirmed",
            updatedAt: Date.now(),
        };
        this.store.updateBooking(updated);
        this.audit(
            tenantId,
            options,
            "services-booking.booking-confirmed",
            updated.id,
            {},
        );
        return updated;
    }

    /**
     * Completion is the revenue moment and is idempotent: completing an
     * already-done booking returns it untouched, and the accounting
     * helper itself dedupes by the booking reference, so neither the
     * journal nor the CRM purchase can ever be recorded twice.
     */
    completeBooking(
        tenantId: string,
        bookingId: string,
        input: { paymentMethod?: SalesPaymentMethod } = {},
        options: CallOptions = {},
    ): Booking {
        const booking = this.getBooking(tenantId, bookingId);
        if (booking.status === "done") return booking;
        if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
            throw new ApiError(
                "BOOKING_NOT_COMPLETABLE",
                `Booking in status ${booking.status} cannot be completed`,
                409,
                { bookingId, status: booking.status },
            );
        }
        const correlationId = options.correlationId ?? createCorrelationId();
        const vatAmount = Math.round(booking.price * booking.vatRate);
        let journalEntryId = booking.journalEntryId;
        if (booking.price > 0) {
            const entry = this.deps.accounting.postSalesRevenue(
                tenantId,
                {
                    orderId: booking.id,
                    paymentMethod: input.paymentMethod ?? "cash",
                    goodsAmount: booking.price,
                    vatAmount,
                },
                { actorId: options.actorId, correlationId },
            );
            journalEntryId = entry.id;
        }
        if (booking.customerId) {
            this.deps.crm.recordPurchase(
                tenantId,
                {
                    customerId: booking.customerId,
                    orderId: booking.id,
                    total: booking.price + vatAmount,
                },
                {
                    actorId: options.actorId,
                    correlationId,
                    emitSideEffects: false,
                },
            );
        }
        const updated: Booking = {
            ...booking,
            status: "done",
            journalEntryId,
            completedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateBooking(updated);
        if (options.emitSideEffects !== false) {
            this.audit(
                tenantId,
                options,
                "services-booking.booking-completed",
                updated.id,
                {
                    price: updated.price,
                    vatAmount,
                    journalEntryId,
                },
            );
            this.deps.outbox?.append({
                eventId: `svc.booking-completed:${updated.id}`,
                type: "svc.booking-completed",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    bookingId: updated.id,
                    serviceId: updated.serviceId,
                    employeeId: updated.employeeId,
                    customerId: updated.customerId,
                    total: updated.price + vatAmount,
                    vatAmount,
                },
            });
        }
        return updated;
    }

    cancelBooking(
        tenantId: string,
        bookingId: string,
        options: CallOptions = {},
    ): Booking {
        const booking = this.getBooking(tenantId, bookingId);
        if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
            throw new ApiError(
                "BOOKING_NOT_CANCELLABLE",
                `Booking in status ${booking.status} cannot be cancelled`,
                409,
                { bookingId, status: booking.status },
            );
        }
        const updated: Booking = {
            ...booking,
            status: "cancelled",
            updatedAt: Date.now(),
        };
        this.store.updateBooking(updated);
        for (const reminder of this.store.listReminders(tenantId)) {
            if (
                reminder.bookingId === booking.id &&
                reminder.status === "scheduled"
            ) {
                this.store.updateReminder({
                    ...reminder,
                    status: "cancelled",
                });
            }
        }
        this.audit(
            tenantId,
            options,
            "services-booking.booking-cancelled",
            updated.id,
            {},
        );
        return updated;
    }

    markNoShow(
        tenantId: string,
        bookingId: string,
        options: CallOptions = {},
    ): Booking {
        const booking = this.getBooking(tenantId, bookingId);
        if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
            throw new ApiError(
                "BOOKING_NOT_MARKABLE",
                `Booking in status ${booking.status} cannot be marked no-show`,
                409,
                { bookingId, status: booking.status },
            );
        }
        const updated: Booking = {
            ...booking,
            status: "no-show",
            updatedAt: Date.now(),
        };
        this.store.updateBooking(updated);
        this.audit(
            tenantId,
            options,
            "services-booking.booking-no-show",
            updated.id,
            {},
        );
        return updated;
    }

    // ── Reminders ───────────────────────────────────────────────────────

    listReminders(
        tenantId: string,
        filter: { status?: BookingReminder["status"]; bookingId?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<BookingReminder> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listReminders(tenantId)
            .filter((reminder) => {
                if (
                    filter.status !== undefined &&
                    reminder.status !== filter.status
                )
                    return false;
                if (
                    filter.bookingId !== undefined &&
                    reminder.bookingId !== filter.bookingId
                )
                    return false;
                return true;
            })
            .sort((a, b) => a.scheduledFor - b.scheduledFor);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /**
     * Marks every due reminder (scheduled time reached, booking still
     * active) as sent and returns the dispatched records. Running it
     * twice is safe: sent reminders are never re-dispatched.
     */
    dispatchReminders(
        tenantId: string,
        input: { at?: number } = {},
        options: CallOptions = {},
    ): BookingReminder[] {
        const at = input.at ?? Date.now();
        const dispatched: BookingReminder[] = [];
        for (const reminder of this.store.listReminders(tenantId)) {
            if (reminder.status !== "scheduled" || reminder.scheduledFor > at) {
                continue;
            }
            const booking = this.store.findBooking(
                tenantId,
                reminder.bookingId,
            );
            if (!booking || !ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
                continue;
            }
            const sent: BookingReminder = {
                ...reminder,
                status: "sent",
                sentAt: at,
            };
            this.store.updateReminder(sent);
            dispatched.push(sent);
        }
        if (dispatched.length > 0) {
            this.audit(
                tenantId,
                options,
                "services-booking.reminders-dispatched",
                dispatched[0]!.bookingId,
                { count: dispatched.length },
            );
        }
        return dispatched;
    }

    // ── Internals ───────────────────────────────────────────────────────

    private assertSlotFree(
        tenantId: string,
        slot: {
            employeeId: string;
            resourceId?: string;
            startsAt: number;
            endsAt: number;
            excludeBookingId?: string;
        },
    ): void {
        for (const other of this.store.listBookings(tenantId)) {
            if (other.id === slot.excludeBookingId) continue;
            if (!ACTIVE_BOOKING_STATUSES.includes(other.status)) continue;
            const overlaps =
                slot.startsAt < other.endsAt && other.startsAt < slot.endsAt;
            if (!overlaps) continue;
            if (other.employeeId === slot.employeeId) {
                throw new ApiError(
                    "BOOKING_CONFLICT",
                    "The provider already has a booking in this slot",
                    409,
                    {
                        employeeId: slot.employeeId,
                        conflictingBookingId: other.id,
                    },
                );
            }
            if (
                slot.resourceId !== undefined &&
                other.resourceId === slot.resourceId
            ) {
                throw new ApiError(
                    "BOOKING_CONFLICT",
                    "The resource already has a booking in this slot",
                    409,
                    {
                        resourceId: slot.resourceId,
                        conflictingBookingId: other.id,
                    },
                );
            }
        }
    }

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "services-booking",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
