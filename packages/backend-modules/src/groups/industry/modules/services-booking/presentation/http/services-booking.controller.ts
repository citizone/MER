import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ServicesBookingService } from "../../application/services-booking.service";
import type {
	BookingStatus,
	ReminderStatus,
} from "../../domain/services-booking";
import type { SalesPaymentMethod } from "../../../../../finance/modules/accounting/public";
import { SERVICES_BOOKING_PERMISSION } from "./permission";

interface OfferingBody {
	name: string;
	durationMinutes: number;
	price: number;
	vatRate?: number;
	actorId?: string;
}

interface BookingBody {
	serviceId: string;
	employeeId: string;
	customerId?: string;
	resourceId?: string;
	startsAt: number;
	notes?: string;
	reminderOffsetMinutes?: number;
	reminderChannel?: string;
	actorId?: string;
}

/**
 * Services & booking API (SVC): offerings, the appointment book with
 * its slot-conflict guard, and reminder dispatch.
 */
@Controller({ path: "orgs/:orgId/services", version: "1" })
export class ServicesBookingController {
	constructor(
		@Inject(ServicesBookingService)
		private readonly services: ServicesBookingService,
	) {}

	@Post("offerings")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async createOffering(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: OfferingBody,
	) {
		return {
			data: this.services.createOffering(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("offerings")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async listOfferings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("active") active?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.services.listOfferings(
				orgId,
				{
					active:
						active === undefined ? undefined : active === "true",
				},
				{ page, pageSize },
			),
		};
	}

	@Get("offerings/:offeringId")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async getOffering(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("offeringId", new ParseUUIDPipe()) offeringId: string,
	) {
		return { data: this.services.getOffering(orgId, offeringId) };
	}

	@Patch("offerings/:offeringId")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async updateOffering(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("offeringId", new ParseUUIDPipe()) offeringId: string,
		@Body() body: Partial<OfferingBody>,
	) {
		return {
			data: this.services.updateOffering(orgId, offeringId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("bookings")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async createBooking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BookingBody,
	) {
		return {
			data: this.services.createBooking(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("bookings")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async listBookings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("employeeId") employeeId?: string,
		@Query("customerId") customerId?: string,
		@Query("status") status?: BookingStatus,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.services.listBookings(
				orgId,
				{
					employeeId,
					customerId,
					status,
					from: from === undefined ? undefined : Number(from),
					to: to === undefined ? undefined : Number(to),
				},
				{ page, pageSize },
			),
		};
	}

	/** FullCalendar feed: bookings as timed events in the window. */
	@Get("calendar/events")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async getCalendarEvents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("employeeId") employeeId?: string,
		@Query("serviceId") serviceId?: string,
		@Query("resourceId") resourceId?: string,
		@Query("status") status?: string,
	) {
		return {
			data: this.services.getCalendarEvents(orgId, {
				from,
				to,
				employeeId,
				serviceId,
				resourceId,
				status,
			}),
		};
	}

	@Get("bookings/:bookingId")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async getBooking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("bookingId", new ParseUUIDPipe()) bookingId: string,
	) {
		return { data: this.services.getBooking(orgId, bookingId) };
	}

	@Post("bookings/:bookingId/confirm")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async confirmBooking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("bookingId", new ParseUUIDPipe()) bookingId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.services.confirmBooking(orgId, bookingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("bookings/:bookingId/complete")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async completeBooking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("bookingId", new ParseUUIDPipe()) bookingId: string,
		@Body()
		body: { paymentMethod?: SalesPaymentMethod; actorId?: string },
	) {
		return {
			data: this.services.completeBooking(
				orgId,
				bookingId,
				{ paymentMethod: body?.paymentMethod },
				{ actorId: body?.actorId },
			),
		};
	}

	@Post("bookings/:bookingId/cancel")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async cancelBooking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("bookingId", new ParseUUIDPipe()) bookingId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.services.cancelBooking(orgId, bookingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("bookings/:bookingId/no-show")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async markNoShow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("bookingId", new ParseUUIDPipe()) bookingId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.services.markNoShow(orgId, bookingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("reminders")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async listReminders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: ReminderStatus,
		@Query("bookingId") bookingId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.services.listReminders(
				orgId,
				{ status, bookingId },
				{ page, pageSize },
			),
		};
	}

	@Post("reminders/dispatch")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async dispatchReminders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { at?: number; actorId?: string },
	) {
		return {
			data: this.services.dispatchReminders(
				orgId,
				{ at: body?.at },
				{ actorId: body?.actorId },
			),
		};
	}

	@Post("booking-links")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async createBookingLink(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { serviceId: string; employeeId?: string }) {
		return { data: this.services.createBookingLink(orgId, body) };
	}

	@Post("booking-links/:token/book")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async bookViaLink(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("token") token: string,
		@Body() body: { employeeId?: string; customerId?: string; startsAt: number; notes?: string }) {
		return { data: this.services.bookViaLink(orgId, token, body) };
	}

	@Post("treatment-cards")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async createTreatmentCard(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { customerId: string; serviceId: string; totalSessions: number; price: number; expiresAt?: number }) {
		return { data: this.services.createTreatmentCard(orgId, body) };
	}

	@Post("treatment-cards/:cardId/redeem")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async redeem(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cardId", new ParseUUIDPipe()) cardId: string) {
		return { data: this.services.redeemTreatmentSession(orgId, cardId) };
	}

	@Get("treatment-cards")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async customerCards(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId: string) {
		return { data: this.services.listCustomerTreatmentCards(orgId, customerId) };
	}

	@Get("commissions")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async commissions(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("ratePct") ratePct: string, @Query("from") from?: string, @Query("to") to?: string) {
		return { data: this.services.technicianCommissions(orgId,
			{ ratePct: Number(ratePct), from: from ? Number(from) : undefined, to: to ? Number(to) : undefined }) };
	}

	@Post("bookings/:bookingId/review")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.manage")
	async review(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("bookingId", new ParseUUIDPipe()) bookingId: string,
		@Body() body: { score: number; comment?: string }) {
		return { data: this.services.createServiceReview(orgId, bookingId, body) };
	}

	@Get("reviews/summary")
	@SetMetadata(SERVICES_BOOKING_PERMISSION, "services-booking.read")
	async reviewSummary(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.services.reviewSummary(orgId) };
	}
}
