import type {
    Booking,
    BookingReminder,
    ServiceOffering,
} from "../domain/services-booking";

/**
 * Storage contract for the services-booking module. The same interface
 * is what a persistent (PostgreSQL) implementation must honour.
 */
export interface ServicesBookingStore {
    insertOffering(offering: ServiceOffering): void;
    updateOffering(offering: ServiceOffering): void;
    listOfferings(tenantId: string): ServiceOffering[];
    findOffering(
        tenantId: string,
        offeringId: string,
    ): ServiceOffering | undefined;
    insertBooking(booking: Booking): void;
    updateBooking(booking: Booking): void;
    listBookings(tenantId: string): Booking[];
    findBooking(tenantId: string, bookingId: string): Booking | undefined;
    insertReminder(reminder: BookingReminder): void;
    updateReminder(reminder: BookingReminder): void;
    listReminders(tenantId: string): BookingReminder[];
    /** Next per-tenant booking sequence (1-based). */
    nextBookingSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory ServicesBookingStore keyed by tenant. */
export class InMemoryServicesBookingStore implements ServicesBookingStore {
    private readonly offerings = new Map<string, ServiceOffering[]>();
    private readonly bookings = new Map<string, Booking[]>();
    private readonly reminders = new Map<string, BookingReminder[]>();
    private readonly sequences = new Map<string, number>();

    private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
        const key = tenantKey(tenantId);
        const list = map.get(key) ?? [];
        list.push(row);
        map.set(key, list);
    }

    private replace<T extends { id: string }>(
        map: Map<string, T[]>,
        tenantId: string,
        row: T,
    ): void {
        const list = map.get(tenantKey(tenantId)) ?? [];
        const index = list.findIndex((entry) => entry.id === row.id);
        if (index >= 0) list[index] = row;
    }

    private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
        return [...(map.get(tenantKey(tenantId)) ?? [])];
    }

    insertOffering(offering: ServiceOffering): void {
        this.push(this.offerings, offering.tenantId, offering);
    }
    updateOffering(offering: ServiceOffering): void {
        this.replace(this.offerings, offering.tenantId, offering);
    }
    listOfferings(tenantId: string): ServiceOffering[] {
        return this.all(this.offerings, tenantId);
    }
    findOffering(
        tenantId: string,
        offeringId: string,
    ): ServiceOffering | undefined {
        return this.listOfferings(tenantId).find(
            (offering) => offering.id === offeringId,
        );
    }

    insertBooking(booking: Booking): void {
        this.push(this.bookings, booking.tenantId, booking);
    }
    updateBooking(booking: Booking): void {
        this.replace(this.bookings, booking.tenantId, booking);
    }
    listBookings(tenantId: string): Booking[] {
        return this.all(this.bookings, tenantId);
    }
    findBooking(tenantId: string, bookingId: string): Booking | undefined {
        return this.listBookings(tenantId).find(
            (booking) => booking.id === bookingId,
        );
    }

    insertReminder(reminder: BookingReminder): void {
        this.push(this.reminders, reminder.tenantId, reminder);
    }
    updateReminder(reminder: BookingReminder): void {
        this.replace(this.reminders, reminder.tenantId, reminder);
    }
    listReminders(tenantId: string): BookingReminder[] {
        return this.all(this.reminders, tenantId);
    }

    nextBookingSequence(tenantId: string): number {
        const key = tenantKey(tenantId);
        const next = (this.sequences.get(key) ?? 0) + 1;
        this.sequences.set(key, next);
        return next;
    }
}
