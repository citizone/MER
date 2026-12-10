/**
 * Services & booking domain model (SVC).
 *
 * A service business sells time, not stock: an offering defines a
 * duration and a fee, and a booking reserves one provider (an HRM
 * employee) — and optionally one physical resource — for one slot.
 * The slot guard is the heart of the module: two active bookings for
 * the same provider or the same resource may never overlap.
 *
 * Completing a booking is where the module meets the rest of the ERP:
 * the fee is recognised as revenue through accounting and the visit is
 * recorded in the customer's CRM history, exactly like a POS sale but
 * with the booking as the source document.
 */

export interface ServiceOffering {
	id: string;
	tenantId: string;
	name: string;
	/** Length of one appointment, in minutes. */
	durationMinutes: number;
	/** Fee before VAT, integer VND. */
	price: number;
	/** VAT rate applied on top of the fee (0.1 = 10%). */
	vatRate: number;
	active: boolean;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export type BookingStatus =
	"booked" | "confirmed" | "done" | "cancelled" | "no-show";

export interface Booking {
	id: string;
	tenantId: string;
	/** Human-facing booking number, e.g. BK-0001. */
	number: string;
	serviceId: string;
	/** HRM employee who delivers the service. */
	employeeId: string;
	/** CRM customer, when the booking is not anonymous. */
	customerId?: string;
	/** Optional physical resource (room, chair) guarded like the provider. */
	resourceId?: string;
	/** Epoch milliseconds. */
	startsAt: number;
	endsAt: number;
	status: BookingStatus;
	/** Fee snapshot from the offering at booking time (VND before VAT). */
	price: number;
	vatRate: number;
	notes?: string;
	/** Accounting journal entry created when the booking completed. */
	journalEntryId?: string;
	completedAt?: number;
	createdAt: number;
	updatedAt: number;
}

export type ReminderStatus = "scheduled" | "sent" | "cancelled";

/**
 * A reminder is a record, not a transport: the module tracks what is
 * due to be sent and when it was marked sent; the actual SMS/Zalo/email
 * delivery belongs to the notifications layer.
 */
export interface BookingReminder {
	id: string;
	tenantId: string;
	bookingId: string;
	channel: string;
	/** Epoch milliseconds when the reminder becomes due. */
	scheduledFor: number;
	status: ReminderStatus;
	sentAt?: number;
	createdAt: number;
}

/** Liên kết/QR đặt lịch online 24/7 (SVC-UP26-P1). */
export interface BookingLink {
	id: string; tenantId: string; serviceId: string; employeeId?: string;
	token: string; active: boolean; createdAt: number;
}
/** Thẻ liệu trình: mua N buổi, mỗi lần dùng tự trừ 1 buổi. */
export interface TreatmentCard {
	id: string; tenantId: string; customerId: string; serviceId: string;
	totalSessions: number; usedSessions: number; price: number;
	expiresAt?: number; createdAt: number; updatedAt: number;
}
export interface ServiceReview {
	id: string; tenantId: string; bookingId: string; serviceId: string;
	employeeId: string; customerId?: string; score: number;
	comment?: string; createdAt: number;
}
