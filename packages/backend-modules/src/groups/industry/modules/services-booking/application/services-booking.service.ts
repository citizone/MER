import { randomUUID } from "node:crypto";
import {
	applyRate,
	getNumberSetting,
	percentOf,
	ApiError,
	assertNonEmptyString,
	assertNumber as assertValidNumber,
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
	BookingLink,
	BookingReminder,
	BookingStatus,
	ServiceOffering,
	ServiceReview,
	TreatmentCard,
} from "../domain/services-booking";
import type { ServicesBookingStore } from "./services-booking-store";
import {
	calendarOverlaps,
	resolveCalendarRange,
	sortCalendarEvents,
	type CalendarFeed,
} from "../../../../../shared/calendar-feed";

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
		const vatRate = assertVatRate(input.vatRate ?? getNumberSetting(tenantId, "tax.defaultVatRate", 0.1));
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
			this.offeringSnapshot(offering),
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
			.sort((a, b) => b.createdAt - a.createdAt);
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
			this.offeringSnapshot(updated),
			this.offeringSnapshot(offering),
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
			this.audit(
				tenantId,
				options,
				"services-booking.booking-created",
				offering.id,
				{
					serviceId: offering.id,
					employeeId: input.employeeId,
					startsAt: input.startsAt,
					reasonCode: "OFFERING_INACTIVE",
				},
				this.offeringSnapshot(offering),
				"denied",
			);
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
		// A booking cannot start in the past (15-minute grace for walk-ins
		// booked at the counter while the slot is already beginning).
		if (startsAt < Date.now() - 15 * 60_000) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"startsAt must not be in the past",
				400,
				{
					fields: [
						{
							field: "startsAt",
							code: "IN_THE_PAST",
							message: "startsAt must not be in the past",
						},
					],
				},
			);
		}
		const endsAt = startsAt + offering.durationMinutes * 60_000;
		try {
			this.assertSlotFree(tenantId, {
				employeeId: input.employeeId,
				resourceId: input.resourceId,
				startsAt,
				endsAt,
			});
		} catch (error) {
			if (error instanceof ApiError) {
				this.audit(
					tenantId,
					options,
					"services-booking.booking-created",
					offering.id,
					{
						serviceId: offering.id,
						employeeId: input.employeeId,
						resourceId: input.resourceId,
						startsAt,
						endsAt,
						reasonCode: error.code,
					},
					this.offeringSnapshot(offering),
					"denied",
				);
			}
			throw error;
		}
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
			input.reminderOffsetMinutes ?? getNumberSetting(tenantId, "booking.reminderBeforeMinutes", DEFAULT_REMINDER_OFFSET_MINUTES);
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
			this.bookingSnapshot(booking),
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

	/**
	 * FullCalendar feed (template_admin calendar component): real
	 * bookings as timed events in the requested window, titled with
	 * the offering name + booking number. Read-only.
	 */
	getCalendarEvents(
		tenantId: string,
		input: {
			from?: string;
			to?: string;
			employeeId?: string;
			serviceId?: string;
			resourceId?: string;
			status?: string;
		} = {},
	): CalendarFeed {
		const range = resolveCalendarRange({ from: input.from, to: input.to });
		if (
			input.status !== undefined &&
			!(
				["booked", "confirmed", "done", "cancelled", "no-show"] as const
			).includes(input.status as BookingStatus)
		) {
			throw new ApiError(
				"INVALID_STATUS",
				"status must be one of booked|confirmed|done|cancelled|no-show",
				400,
			);
		}
		const offeringById = new Map(
			this.store.listOfferings(tenantId).map((o) => [o.id, o]),
		);
		const events = this.store
			.listBookings(tenantId)
			.filter((booking) => {
				if (input.employeeId && booking.employeeId !== input.employeeId) {
					return false;
				}
				if (input.serviceId && booking.serviceId !== input.serviceId) {
					return false;
				}
				if (input.resourceId && booking.resourceId !== input.resourceId) {
					return false;
				}
				if (input.status && booking.status !== input.status) return false;
				return calendarOverlaps(booking.startsAt, booking.endsAt, range);
			})
			.map((booking) => {
				const offering = offeringById.get(booking.serviceId);
				return {
					id: `booking:${booking.id}`,
					title: offering
						? `${offering.name} · ${booking.number}`
						: booking.number,
					start: new Date(booking.startsAt).toISOString(),
					end: new Date(booking.endsAt).toISOString(),
					allDay: false,
					category: "booking",
					className:
						booking.status === "done"
							? "bg-success"
							: booking.status === "cancelled" ||
								  booking.status === "no-show"
								? "bg-secondary"
								: booking.status === "confirmed"
									? "bg-primary"
									: "bg-info",
					description: booking.notes,
					extendedProps: {
						bookingId: booking.id,
						number: booking.number,
						serviceId: booking.serviceId,
						employeeId: booking.employeeId,
						customerId: booking.customerId,
						resourceId: booking.resourceId,
						status: booking.status,
						price: booking.price,
					},
				};
			});
		return { range, events: sortCalendarEvents(events) };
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
			this.auditDeniedBooking(
				tenantId,
				options,
				"services-booking.booking-confirmed",
				booking,
				"BOOKING_NOT_CONFIRMABLE",
			);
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
			this.bookingSnapshot(updated),
			this.bookingSnapshot(booking),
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
			this.auditDeniedBooking(
				tenantId,
				options,
				"services-booking.booking-completed",
				booking,
				"BOOKING_NOT_COMPLETABLE",
			);
			throw new ApiError(
				"BOOKING_NOT_COMPLETABLE",
				`Booking in status ${booking.status} cannot be completed`,
				409,
				{ bookingId, status: booking.status },
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const vatAmount = applyRate(booking.price, booking.vatRate);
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
				{ ...this.bookingSnapshot(updated), vatAmount },
				this.bookingSnapshot(booking),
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
			this.auditDeniedBooking(
				tenantId,
				options,
				"services-booking.booking-cancelled",
				booking,
				"BOOKING_NOT_CANCELLABLE",
			);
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
			this.bookingSnapshot(updated),
			this.bookingSnapshot(booking),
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
			this.auditDeniedBooking(
				tenantId,
				options,
				"services-booking.booking-no-show",
				booking,
				"BOOKING_NOT_MARKABLE",
			);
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
			this.bookingSnapshot(updated),
			this.bookingSnapshot(booking),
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
		const beforeReminders: Record<string, unknown>[] = [];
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
			beforeReminders.push({
				reminderId: reminder.id,
				bookingId: reminder.bookingId,
				status: reminder.status,
				channel: reminder.channel,
				scheduledFor: reminder.scheduledFor,
			});
			this.store.updateReminder(sent);
			dispatched.push(sent);
		}
		if (dispatched.length > 0) {
			this.audit(
				tenantId,
				options,
				"services-booking.reminders-dispatched",
				dispatched[0]!.bookingId,
				{
					count: dispatched.length,
					reminders: dispatched.map((reminder) => ({
						reminderId: reminder.id,
						bookingId: reminder.bookingId,
						status: reminder.status,
						channel: reminder.channel,
						scheduledFor: reminder.scheduledFor,
					})),
				},
				{ count: 0, reminders: beforeReminders },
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

	// ── SVC-UP26-P1 ────────────────────────────────────────────────────

	createBookingLink(
		tenantId: string,
		input: { serviceId: string; employeeId?: string },
		options: CallOptions = {},
	) {
		const offering = this.getOffering(tenantId, input.serviceId);
		const link: BookingLink = {
			id: randomUUID(),
			tenantId,
			serviceId: offering.id,
			employeeId: input.employeeId,
			token: randomUUID().replace(/-/g, ""),
			active: true,
			createdAt: Date.now(),
		};
		this.store.insertBookingLink(link);
		// Audit identifies the link by id/service only — never the token.
		this.audit(
			tenantId,
			options,
			"services-booking.booking-link-created",
			link.id,
			{
				serviceId: link.serviceId,
				employeeId: link.employeeId,
				active: link.active,
			},
		);
		const path = `/book/${link.token}`;
		return { ...link, path, qrPayload: path };
	}

	/** Online 24/7 booking via link/QR — shares the schedule-conflict guard. */
	bookViaLink(
		tenantId: string,
		token: string,
		input: {
			employeeId?: string;
			customerId?: string;
			startsAt: number;
			notes?: string;
		},
		options: CallOptions = {},
	) {
		const link = this.store
			.listBookingLinks(tenantId)
			.find((l) => l.token === token && l.active);
		if (!link)
			throw new ApiError(
				"BOOKING_LINK_NOT_FOUND",
				"Booking link is invalid",
				404,
			);
		const employeeId = input.employeeId ?? link.employeeId;
		if (!employeeId)
			throw new ApiError(
				"VALIDATION_FAILED",
				"Required: select a technician",
				400,
			);
		return this.createBooking(
			tenantId,
			{
				serviceId: link.serviceId,
				employeeId,
				customerId: input.customerId,
				startsAt: input.startsAt,
				notes: input.notes,
			},
			options,
		);
	}

	createTreatmentCard(
		tenantId: string,
		input: {
			customerId: string;
			serviceId: string;
			totalSessions: number;
			price: number;
			expiresAt?: number;
		},
		options: CallOptions = {},
	) {
		this.getOffering(tenantId, input.serviceId);
		const card: TreatmentCard = {
			id: randomUUID(),
			tenantId,
			customerId: assertNonEmptyString(input.customerId, "customerId"),
			serviceId: input.serviceId,
			totalSessions: assertPositiveInt(
				input.totalSessions,
				"totalSessions",
			),
			usedSessions: 0,
			price: assertMoney(input.price, "price"),
			expiresAt: input.expiresAt,
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.insertTreatmentCard(card);
		this.audit(
			tenantId,
			options,
			"services-booking.treatment-card-created",
			card.id,
			{
				customerId: card.customerId,
				serviceId: card.serviceId,
				totalSessions: card.totalSessions,
				usedSessions: card.usedSessions,
				price: card.price,
				expiresAt: card.expiresAt,
			},
		);
		return { ...card, remainingSessions: card.totalSessions };
	}

	redeemTreatmentSession(
		tenantId: string,
		cardId: string,
		options: CallOptions = {},
	) {
		const card = this.store.findTreatmentCard(tenantId, cardId);
		if (!card)
			throw new ApiError(
				"CARD_NOT_FOUND",
				"Treatment card not found",
				404,
			);
		const cardSnapshot = (row: TreatmentCard) => ({
			customerId: row.customerId,
			serviceId: row.serviceId,
			totalSessions: row.totalSessions,
			usedSessions: row.usedSessions,
			price: row.price,
			expiresAt: row.expiresAt,
		});
		if (card.expiresAt && card.expiresAt < Date.now()) {
			this.audit(
				tenantId,
				options,
				"services-booking.treatment-session-redeemed",
				card.id,
				{ ...cardSnapshot(card), reasonCode: "CARD_EXPIRED" },
				cardSnapshot(card),
				"denied",
			);
			throw new ApiError(
				"CARD_EXPIRED",
				"The treatment card has expired",
				409,
			);
		}
		if (card.usedSessions >= card.totalSessions) {
			this.audit(
				tenantId,
				options,
				"services-booking.treatment-session-redeemed",
				card.id,
				{ ...cardSnapshot(card), reasonCode: "CARD_EXHAUSTED" },
				cardSnapshot(card),
				"denied",
			);
			throw new ApiError(
				"CARD_EXHAUSTED",
				"The treatment card has no sessions left",
				409,
			);
		}
		const updated = {
			...card,
			usedSessions: card.usedSessions + 1,
			updatedAt: Date.now(),
		};
		this.store.updateTreatmentCard(updated);
		this.audit(
			tenantId,
			options,
			"services-booking.treatment-session-redeemed",
			card.id,
			cardSnapshot(updated),
			cardSnapshot(card),
		);
		return {
			...updated,
			remainingSessions: updated.totalSessions - updated.usedSessions,
		};
	}

	/** Customers view remaining sessions on their cards. */
	listCustomerTreatmentCards(tenantId: string, customerId: string) {
		return this.store
			.listTreatmentCards(tenantId)
			.filter((c) => c.customerId === customerId)
			.map((c) => ({
				...c,
				remainingSessions: c.totalSessions - c.usedSessions,
			}));
	}

	/** Technician commission auto-computed from completed bookings. */
	technicianCommissions(
		tenantId: string,
		input: { from?: number; to?: number; ratePct: number },
	) {
		const ratePct = assertValidNumber(input.ratePct, "ratePct", {
			min: 0,
			max: 100,
		});
		const byEmployee = new Map<
			string,
			{
				employeeId: string;
				bookings: number;
				revenue: number;
				commission: number;
			}
		>();
		for (const b of this.store.listBookings(tenantId)) {
			if (b.status !== "done") continue;
			const at = b.completedAt ?? b.startsAt;
			if (input.from && at < input.from) continue;
			if (input.to && at >= input.to) continue;
			const row = byEmployee.get(b.employeeId) ?? {
				employeeId: b.employeeId,
				bookings: 0,
				revenue: 0,
				commission: 0,
			};
			row.bookings += 1;
			row.revenue += b.price;
			row.commission += percentOf(b.price, ratePct);
			byEmployee.set(b.employeeId, row);
		}
		return {
			ratePct,
			rows: [...byEmployee.values()].sort(
				(a, b) => b.commission - a.commission,
			),
		};
	}

	createServiceReview(
		tenantId: string,
		bookingId: string,
		input: { score: number; comment?: string },
		options: CallOptions = {},
	): ServiceReview {
		const booking = this.getBooking(tenantId, bookingId);
		if (booking.status !== "done") {
			this.auditDeniedBooking(
				tenantId,
				options,
				"services-booking.service-review-created",
				booking,
				"BOOKING_NOT_DONE",
			);
			throw new ApiError(
				"BOOKING_NOT_DONE",
				"Reviews are only allowed after the service is completed",
				409,
			);
		}
		if (
			this.store
				.listReviews(tenantId)
				.some((r) => r.bookingId === bookingId)
		) {
			this.auditDeniedBooking(
				tenantId,
				options,
				"services-booking.service-review-created",
				booking,
				"REVIEW_EXISTS",
			);
			throw new ApiError(
				"REVIEW_EXISTS",
				"This booking has already been reviewed",
				409,
			);
		}
		const review: ServiceReview = {
			id: randomUUID(),
			tenantId,
			bookingId,
			serviceId: booking.serviceId,
			employeeId: booking.employeeId,
			customerId: booking.customerId,
			score: assertValidNumber(input.score, "score", {
				min: 1,
				max: 5,
				integer: true,
			}),
			comment: input.comment?.trim() || undefined,
			createdAt: Date.now(),
		};
		this.store.insertReview(review);
		this.audit(
			tenantId,
			options,
			"services-booking.service-review-created",
			review.id,
			{
				bookingId: review.bookingId,
				serviceId: review.serviceId,
				employeeId: review.employeeId,
				score: review.score,
			},
			this.bookingSnapshot(booking),
		);
		return review;
	}

	reviewSummary(tenantId: string) {
		const reviews = this.store.listReviews(tenantId);
		return {
			total: reviews.length,
			averageScore: reviews.length
				? Math.round(
						(reviews.reduce((a, r) => a + r.score, 0) /
							reviews.length) *
							100,
					) / 100
				: null,
			reviews,
		};
	}

	private offeringSnapshot(offering: ServiceOffering) {
		return {
			name: offering.name,
			durationMinutes: offering.durationMinutes,
			price: offering.price,
			vatRate: offering.vatRate,
			active: offering.active,
		};
	}

	/** Allowlist snapshot: never booking notes. */
	private bookingSnapshot(booking: Booking) {
		return {
			number: booking.number,
			serviceId: booking.serviceId,
			employeeId: booking.employeeId,
			customerId: booking.customerId,
			resourceId: booking.resourceId,
			startsAt: booking.startsAt,
			endsAt: booking.endsAt,
			status: booking.status,
			price: booking.price,
			vatRate: booking.vatRate,
			journalEntryId: booking.journalEntryId,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "services-booking",
			objectId,
			module: "services-booking",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private auditDeniedBooking(
		tenantId: string,
		options: CallOptions,
		action: string,
		booking: Booking,
		reasonCode: string,
	): void {
		this.audit(
			tenantId,
			options,
			action,
			booking.id,
			{ status: booking.status, reasonCode },
			this.bookingSnapshot(booking),
			"denied",
		);
	}
}
